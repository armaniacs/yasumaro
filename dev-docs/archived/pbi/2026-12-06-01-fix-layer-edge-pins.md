# PBI: dashboard-offscreen 方向と background-test 逆辺の層ゲート拡張

## ユーザーストーリー
yasumaro の保守担当者として、dashboard から offscreen への runtime import と background テストから dashboard 本体への import が機械検査で検出されるようになることがほしい、なぜなら現行の dashboard-background-import-pin は background 方向の runtime 辺だけを検査し、offscreen 方向は無検査、background から dashboard への逆辺はテスト内に 4 件実在するのに `import type` と `__tests__` の除外で素通ししており、層宣言と検査の乖離が固定化しているから。

## 優先度
- RICE スコア: 3.00 (Reach 3 × Impact 2 × Confidence 1.0 ÷ Effort 2)
  - Reach 3: 層ゲートは毎 CI 実行で全開発者に効く
  - Impact 2: offscreen SQL 方言の dashboard 漏出と、background ロジックの dashboard view 依存を未然に止める
  - Confidence 1.0: コードで確定 (対象 import 行と pin の除外条件はいずれも実在を確認済み)
  - Effort 2: pin 拡張 2 件 + 中立層への hoist 1-2 件 + LAYERS.md 更新
- 出所: 2026-12-06 arch-delivery-loop Phase 0 診断 (候補 5)。RICE 採点表は [2026-12-06-00-backlog-archloop-1206.md](2026-12-06-00-backlog-archloop-1206.md) を参照

## 背景 (2026-12-06 調査)
- 宣言: `dev-docs/LAYERS.md:226,312-339` と `src/dashboard/__tests__/dashboard-background-import-pin.test.ts` は dashboard から background への runtime 辺を gate する
- 第一の穴 (offscreen 方向): `src/dashboard/panels/asyncData/__tests__/sqliteHistoryQuery.test.ts:17` が `import { tagMatchesFilter } from '../../../../offscreen/queryPlan.js'` を runtime import している (`src/offscreen/queryPlan.ts:177` が定義)。offscreen 方向の pin は存在しない
- 第二の穴 (type 辺): `src/dashboard/diagnoseDeficiencies.ts:10` が `import type { VfsStrategy } from '../offscreen/opfsCapabilities.js'` する。pin は `import type` を検査対象外にしているため通過する
- 第三の穴 (逆辺のテスト内実在): `src/background/ai/__tests__/providerCatalog.test.ts:21-22` (dashboard の customPromptManager / aiProviderCatalogView を import)、`src/background/__tests__/sessionReminderCandidates.test.ts:22-23` (sessionTimelineAggregate / sessionTimelinePanel)、`src/background/__tests__/markdownJoinSafety.test.ts:5` (markdownExport)、`src/background/__tests__/dashboardSqliteHandlers-append.test.ts:88` (obsidianFormatter)。LAYERS.md:225 は background から dashboard への依存を上向き依存として禁じるが、テストが逆辺を常態化させている
- 除外の根拠: `src/dashboard/__tests__/dashboard-background-import-pin.test.ts:277-314` の detector が `import type` と `__tests__` を明示的に skip するため、上記 3 パターンはいずれも gate を素通しする
- 前例: `tagLike.ts` / `collectionQueryV2.ts` の `src/utils/` hoist (中立層への寄せで辺を消す手順は確立済み)

## ビジネス価値
- 層宣言と検査の乖離が 2 方向分減る (round4 の診断主眼「宣言と実装・検査の乖離」への直接対応)
- offscreen SQL 方言 (queryPlan) が dashboard に漏出する経路を pin で塞ぐ
- 測定方法: 新規の dashboard→offscreen runtime import を追加すると pin が赤になること、background→dashboard のテスト内 import が pin の許可リスト外では赤になること、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: dashboard から offscreen への runtime import が検出される
  Given sqliteHistoryQuery.test.ts が offscreen/queryPlan を runtime import している
  When 層ゲート pin を実行する
  Then pin が失敗する (違反として報告される)

Scenario: hoist 後に既存テストが緑のまま通る
  Given tagMatchesFilter の利用側が src/utils/ の中立モジュール経由に変わっている
  When 影響するテスト群を実行する
  Then 全テストが無変更の期待値で通る (実行時挙動不変)

Scenario: background テストの dashboard 依存が可視化される
  Given background 配下のテストが dashboard 本体モジュールを import している
  When 新設の逆辺 pin を実行する
  Then 許可リストに無い import が違反として報告される (既存 4 件は許可リスト化か hoist で解消)
```

## 受け入れ基準
- [x] dashboard→offscreen の runtime import を検出する pin が存在する (新規テストまたは既存 pin の拡張)。`sqliteHistoryQuery.test.ts:17` の行が違反として検出されること
- [x] `tagMatchesFilter` の利用が `src/utils/` の中立モジュール経由になり、dashboard (テスト含む) から offscreen への runtime import が 0 行になる (grep で凍結)
- [x] `diagnoseDeficiencies.ts:10` の VfsStrategy 型辺が中立層経由になるか、type 辺の扱いが LAYERS.md に明記される (黙認で残さない)
- [x] background→dashboard のテスト内 import に対する pin が存在する (禁止 + 許可リスト、または正当化ヘッダ要求)。既存 4 件は許可リスト化・hoist・ヘッダのいずれかで整理される
- [x] `dev-docs/LAYERS.md` の gate 節が 3 方向 (→background, →offscreen, background→dashboard テスト) の検査範囲を記述する
- [x] npm run validate 緑 (既存テスト無変更、pin 追加分は新規 Red→Green を確認)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (層ゲートと import 向きの変更のみ、外部挙動不変)

### 統合テスト
- 既存 dashboard-background-import-pin.test.ts が緑 (拡張後も既存許可は維持)
- 新規 pin テストが Red (違反行あり) → Green (解消後) の順に確認される

### 単体テスト
- hoist した中立モジュールの既存テスト (tagMatchesFilter 系) が import 先変更後も無変更で緑
- 許可リスト pin の境界値: 許可リスト外の 1 行追加で赤になること

## 実装アプローチ
- **Outside-In**: pin の Red (違反検出の失敗例) から開始し、違反を 1 件ずつ解消して Green へ
- **Refactor parity pin**: 既存テスト群の無変更通過を parity とする。実行時挙動は変えない

## 見積もり
2 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。本ラウンドの先頭 (RICE 最高) で単独実施可
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし
- privacy: 閲覧履歴・記録データの移動なし。API キー handling の変更なし

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-06 時点)
```bash
sed -n '15,20p' src/dashboard/panels/asyncData/__tests__/sqliteHistoryQuery.test.ts  # offscreen runtime import
sed -n '175,180p' src/offscreen/queryPlan.ts                                        # tagMatchesFilter 定義
sed -n '8,12p' src/dashboard/diagnoseDeficiencies.ts                                 # offscreen type import
sed -n '19,24p' src/background/ai/__tests__/providerCatalog.test.ts                 # 逆辺 1
sed -n '20,25p' src/background/__tests__/sessionReminderCandidates.test.ts          # 逆辺 2
sed -n '1,8p' src/background/__tests__/markdownJoinSafety.test.ts                   # 逆辺 3
sed -n '85,90p' src/background/__tests__/dashboardSqliteHandlers-append.test.ts     # 逆辺 4
sed -n '277,314p' src/dashboard/__tests__/dashboard-background-import-pin.test.ts   # detector の除外条件
sed -n '220,230p' dev-docs/LAYERS.md                                                 # 上向き依存禁止の宣言
grep -rn "from.*offscreen/" src/dashboard --include="*.ts" | grep -v __tests__      # 本体側の offscreen 辺全数
grep -rn "from.*dashboard/" src/background --include="*.ts" | head -n 20            # 逆辺全数
```

### 実装手順
1. 既存 pin の detector を読む (除外条件の正確な位置を特定)
2. dashboard→offscreen runtime import 検出を追加し、sqliteHistoryQuery.test.ts:17 で Red を確認する
3. `tagMatchesFilter` (および VfsStrategy 型) を `src/utils/` 中立モジュールへ hoist し、利用側を付け替える (tagLike.ts 前例の手順)
4. background→dashboard テスト pin を新設し、既存 4 件を許可リスト化または hoist で Green にする
5. LAYERS.md の gate 節を 3 方向の記述に更新する
6. `npm run validate` 全緑

### 落とし穴
- **テスト内 import を「テストだから」で黙認しない**: 逆辺 pin の許可リストは 1 件ずつ理由付きで登録し、理由なしの追加は赤になる形にする
- **`import type` の扱いを文書化する**: 型辺を許すなら LAYERS.md に許容理由を書く。黙って素通しさせない
- **hoist 先に chrome 依存を持ち込まない**: 中立モジュールは Layer 0/1 の import 規則に従う (LAYERS.md の層表を確認)

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする
- [x] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: LAYERS.md、CHANGELOG。check-docs-chars 緑
- [x] npm run validate 緑

## 実装記録 (2026-12-06)

- 新規: `src/utils/tagCommaFilter.ts` (legacy comma-split 述語の中立 home。rowMatchesTagLike との統合は意味論が異なるため行わない旨をコメントで固定)、`src/dashboard/__tests__/dashboard-offscreen-import-pin.test.ts` (offscreen 方向ゲート。`__tests__` を含めて走査し、同 pin ファイル自身のみ収集対象外 + load-bearing guard)、`src/background/__tests__/background-dashboard-import-pin.test.ts` (逆方向ゲート。既存 4 ファイル 6 import を理由付き許可)
- 変更: `src/offscreen/queryPlan.ts` は re-export シム化 (import 経路互換)、`tagCorpusParity.test.ts` / `sqliteHistoryQuery.test.ts` の import 先を中立層へ付け替え、`diagnoseDeficiencies.ts:10` の VfsStrategy 型を utils 直参照に付け替え
- Red→Green: offscreen pin は Red (違反 1 件を検出) → hoist で Green。両 pin の detector 単体テストあり
- レビュー (実装者による事後レビュー): test weakening なし (削除された expect/skip なし)、exfiltration なし (src diff に API キー・fetch・送信系の追加なし)、宣言外の挙動変更なし (fail-closed・翻訳統一のような仕様変更なし)。全テスト無変更通過 + validate 19838 tests 全緑
- LAYERS.md: gate 節を 3 方向の記述に更新し、grep 例の陳腐化 (空出力前提) を pin 参照に修正。CHANGELOG [Unreleased] のリファクタリング節に追記
