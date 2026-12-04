# PBI: SqliteResult / CallResult の語彙 home を messaging 層へ移設

## ユーザーストーリー
yasumaro の保守担当者として、SqliteResult / CallResult の wire 語彙を中立 messaging 層から import できるようになることがほしい、なぜなら現在は dashboardGateway が background の offscreenGateway から型を上向き import しており、「messaging は中立 wire 層」宣言に対する例外 (実装モジュール直参照) が温存されて層ルールの実質が宣言と乖離するから。

## 優先度
- RICE スコア: 0.40 (Reach 2 × Impact 0.5 × Confidence 0.8 ÷ Effort 2)
  - Reach 2: sqlite wire 契約 (gateway / handler / dashboard service) を触る開発者
  - Impact 0.5: 実行時挙動の変化なし。層境界の例外解消と語彙の単一 home 化
  - Confidence 0.8: ByteStatsFields の同型問題を解決した前例 (PBI 2026-11-28-01) があり、移設手順は確立済み。型の同一性判断に判断余地が残る分の減点
  - Effort 2: 2 型の移設 + re-export シム + LAYERS.md 更新
- 出所: 2026-12-05 大局的コードレビュー round4 の Quick Win 群 (順位 9 / 全 11 件)。RICE 採点表は [2026-12-05-00-backlog-holistic-review.md](2026-12-05-00-backlog-holistic-review.md) を参照

## 背景 (2026-12-05 調査)
- `SqliteResult<T>` は background 側で定義されている: `src/background/sqlite/offscreenGateway.ts:31` (`{ success: true; data: T } | { success: false; error: SqliteError }`)。エラー arm の `SqliteError` 自体は既に中立層の `src/messaging/sqliteRpcClient.ts:30` 由来 (offscreenGateway.ts:10 で type import) であり、union の殻だけが background に置かれている
- 中立層からの上向き参照: `src/messaging/dashboardGateway.ts:22` が `import type { SqliteResult } from '../background/sqlite/offscreenGateway.js'` (:23 で再エクスポート)。dev-docs/LAYERS.md:159-167 は「src/messaging/ は中立 wire 層であり、background への runtime import は禁止 (`import type` と意図的な動的 import 2 件は例外)」と宣言する
- 例外の実態 (2026-12-05 grep 再確認): messaging から `../background/` を指す import type は 5 箇所あり、うち 4 箇所は background/messageTypes.ts への参照 (pendingRecordGateway.ts:19 / types.ts:172 / messageTransport.ts:8 / validators.ts:36)。messageTypes.ts は LAYERS.md:167 が「re-export シムである」と宣言する中立派生のため実質的に許容済み。残る 1 箇所が dashboardGateway.ts:22 で、こちらは背景の**実装モジュール** (offscreenGateway) 直参照であり、例外の中で唯一の実体参照
- 機械検査の穴: eslint.config.js:419-432 の messaging ブロック (`no-restricted-imports`、`allowTypeImports: true`) と src/messaging/__tests__/layer-boundary.test.ts:11 の `STATIC_RUNTIME_EDGE` 正規表現は、いずれも `import type` を意図的に素通しさせる (layer-boundary.test.ts:4 のコメント参照)。つまり dashboardGateway.ts:22 の type import は検査上「許される例外」であり、宣言 (中立 wire 層) と検査 (type なら通る) の乖離が固定化されている
- 同型の第二例: `CallResult`。offscreenGateway.ts:228 が `export type { SqliteRpcResult as CallResult } from '../../messaging/sqliteRpcClient.js'` という別名 re-export で、**元型は既に messaging 側** (sqliteRpcClient.ts:95-97) なのに語彙名の正規経路が background パスに置かれている。dailyPurgeHandler.ts:11 と handlers/dashboardSqlite/deps.ts:5 がこの background パス経由で import する (いずれも background 内同士なので層違反ではないが、中立層の語彙が背景パスを正規経路にしている)
- `SqliteResult<T>` (offscreenGateway.ts:31) と `SqliteRpcResult<T>` (sqliteRpcClient.ts:95-97) は構造的に同一 (同一の判別 union、同一の SqliteError)
- 前例 (解決済み同種問題): ByteStatsFields を neutral messaging 層に統一した PBI 2026-11-28-01 (dev-docs/archived/pbi/2026-11-28-01-refactor-byte-stats-fields-unification.md)。解決後の現在形が background/messageTypes.ts:26-32 のコメント「The field set itself is owned by the neutral messaging layer (ByteStatsFields, PBI 2026-11-28-01)」(定義は src/messaging/types.ts:60、messageTypes.ts:8 が messaging から type import)

## ビジネス価値
- sqlite wire 語彙の home が中立層に 1 箇所になり、次に messaging 側の gateway (例: PBI 2026-12-05-03/04 の webhookExport 中立化や dashboard→background ゲート) を触る際に「中立層から background を type import する」 second 例が生まれない
- LAYERS.md の宣言と実装・検査の乖離が 1 件減る (round4 の診断主眼「宣言と実装・検査の乖離」への直接対応)
- 測定方法: dashboardGateway.ts から `../background/` を指す import が 0 行になること、2 型の宣言箇所が messaging 側のみになること、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: wire 語彙の実体が中立層に 1 箇所だけ存在する
  Given src/messaging/ の新モジュールに SqliteResult と CallResult が定義されている
  When リポジトリで 2 型の宣言箇所を検索する
  Then 宣言は messaging 側のみで、offscreenGateway は re-export シムである (ローカル宣言は残らない)

Scenario: dashboardGateway の background 直参照 import が消える
  Given dashboardGateway.ts が SqliteResult を必要とする
  When dashboardGateway.ts の import 行を検査する
  Then import 先は messaging 内の兄弟モジュールであり、'../background/' を指す行は 0 行である

Scenario: 既存の import 経路は壊れない
  Given dailyPurgeHandler と dashboardSqlite/deps は CallResult を offscreenGateway 経由で import し、dashboardSqliteService は SqliteResult を dashboardGateway 経由で import している
  When 移設後に既存テスト群を実行する
  Then 全テストが無変更で通る (offscreenGateway と dashboardGateway の再エクスポートが互換を維持する)
```

## 受け入れ基準
- [ ] `src/messaging/` に新モジュール (例: sqliteResults.ts) が作られ、`SqliteResult<T>` と `CallResult<T>` の宣言 (type alias) がそこに置かれている
- [ ] offscreenGateway.ts:31 のローカル宣言は削除され、新モジュールからの re-export に置き換わっている (declare を二重に書かない)
- [ ] offscreenGateway.ts:228 の CallResult 別名 re-export も新モジュール経由に置き換わり、offscreenGateway からの export 名集合は不変 (既存 import 経路の互換)
- [ ] dashboardGateway.ts:22 の import 先が messaging 内の兄弟モジュールに変わり、dashboardGateway.ts から `../background/` を指す import が 0 行になる
- [ ] dashboardGateway.ts:23 の `export type { SqliteResult };` 再エクスポートは維持される (dashboardSqliteService.ts:24, 50 の互換)
- [ ] messaging から `../background/` への import (runtime + type) は background/messageTypes.js への 4 件のみになる (pin テストまたは grep 検証で凍結)
- [ ] dev-docs/LAYERS.md:159-167 の例外記述が更新されている (dashboardGateway の実装モジュール直参照の消滅を反映)
- [ ] npm run validate 緑 (既存テスト無変更)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (型の移設のみ、外部挙動不変)

### 統合テスト
- 既存 layer-boundary.test.ts / dashboardGateway.test.ts / dashboardSqliteService 系 / dailyPurgeHandler 系 / diagnosticsPanel 系テスト群が無変更で緑 (BDD シナリオ 3 はこの無変更通過で代替)
- (推奨) layer-boundary.test.ts に小 pin を追加: messaging の `../background/` import が messageTypes.js シムのみを許す正規表現 pin。dashboardGateway.ts:22 で固定化された「type なら何でも通る」穴へ、語彙単位の検査を追加する

### 単体テスト
- 型レベルの同一性は type-check 自体が担保するため新規ランタイムテストは不要。必要なら新モジュールから 2 型が export されることの type pin (compile-time) を 1 本追加できる

## 実装アプローチ
- **Outside-In**: まず dashboardGateway.ts:22 の import 先を messaging 兄弟モジュールへ向けたいという要求を起点に、その依存を満たすために語彙を移設する (語彙を先に動かしてから呼び出しを直すのではなく、例外を消すための移設として順序を切る)
- **Red-Green-Refactor**: 既存テスト無変更を pin として常に緑を維持。型の移設はコンパイル境界の変更のみで、実行時分岐は存在しない

## 見積もり
2 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (round4 推奨バッチ 1 の [01, 02, 05, 09, 11] で並列実施可)。PBI 2026-12-05-04 (dashboard→background ゲート) の前提整備として意味を持つが、直接的な依存はない
- 外部挙動: 完全に不変。`import type` と re-export のみで実行時バンドルに影響しない
- 構造的同一型の扱い: SqliteResult と SqliteRpcResult は構造的に同一。新モジュールでは `export type SqliteResult<T> = SqliteRpcResult<T>;` (type alias) とし、新規の構造宣言を書かない。構造を再度書くと構造的型付けにより tsc は 2 重宣言を検出できず、「2 つの home」が再生産される
- CallResult の位置: 元型 SqliteRpcResult は既に messaging (sqliteRpcClient.ts:95-97) にあるため、移設は「別名の home を messaging へ戻す」ことのみを意味する。sqliteRpcClient.ts 直から別名 re-export する案もあるが、wire 結果語彙を 1 モジュール (sqliteResults.ts) に寄せる方が後続の語彙追加の置き場所が明確になる
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点)
```bash
sed -n '28,34p' src/background/sqlite/offscreenGateway.ts    # SqliteResult 定義 (移設対象)
sed -n '226,230p' src/background/sqlite/offscreenGateway.ts  # CallResult 別名 re-export (移設対象)
sed -n '8,12p' src/background/sqlite/offscreenGateway.ts     # SqliteError は既に messaging 由来であることの確認
sed -n '20,24p' src/messaging/dashboardGateway.ts            # 中立層からの上向き type import (消す対象)
sed -n '90,98p' src/messaging/sqliteRpcClient.ts             # SqliteRpcResult (構造的に同一の元型)
sed -n '159,167p' dev-docs/LAYERS.md                          # 中立 wire 層宣言と例外記述 (更新対象)
sed -n '419,432p' eslint.config.js                            # messaging の no-restricted-imports (allowTypeImports)
sed -n '1,12p' src/messaging/__tests__/layer-boundary.test.ts # 機械検査が import type を素通しさせる箇所
grep -rn "from '\.\./background" src/messaging --include="*.ts" | grep -v __tests__   # messaging→background import の全数 (5 件)
sed -n '9,13p' src/background/scheduling/dailyPurgeHandler.ts # CallResult 利用側 1 (経路互換の確認対象)
sed -n '3,7p' src/background/handlers/dashboardSqlite/deps.ts # CallResult 利用側 2 (同上)
sed -n '22,26p' src/dashboard/dashboardSqliteService.ts       # SqliteResult 利用側 (messaging 経由、互換維持対象)
sed -n '26,32p' src/background/messageTypes.ts                # 前例 PBI 2026-11-28-01 のコメント (目標形)
```

### 実装手順
1. `src/messaging/sqliteResults.ts` を新設する: `import type { SqliteRpcResult } from './sqliteRpcClient.js';` のうえ、`export type SqliteResult<T> = SqliteRpcResult<T>;` と `export type CallResult<T> = SqliteRpcResult<T>;` を置く (type alias、構造の再宣言はしない)
2. offscreenGateway.ts:31 のローカル宣言を削除し、`export type { SqliteResult } from '../../messaging/sqliteResults.js';` に置き換える
3. offscreenGateway.ts:228 を `export type { CallResult } from '../../messaging/sqliteResults.js';` に置き換える (sqliteRpcClient 直参照から新モジュール経由へ。export 名は不変)
4. dashboardGateway.ts:22 を `import type { SqliteResult } from './sqliteResults.js';` に変更する (:23 の再エクスポートは維持)
5. `grep -rn "from '\.\./background" src/messaging --include="*.ts" | grep -v __tests__` で messageTypes.js への 4 件のみが残ることを確認する
6. (推奨) layer-boundary.test.ts に「messaging の background import は messageTypes.js シムのみ」の pin を追加する
7. dev-docs/LAYERS.md:159-167 の例外記述を更新する (実装モジュール直参照の消滅、残る例外は messageTypes シム 4 件と意図的な動的 import)
8. `npm run validate` 全緑

### 落とし穴
- **二重宣言を書かない**: 移設先に型の構造をコピーし、offscreenGateway にローカル宣言を残すと、構造的型付けにより tsc は黙って通し「2 つの home」が再生産される。実体は 1 箇所 (messaging) で、offscreenGateway は re-export のみ
- **interface で再宣言しない**: `export type X<T> = SqliteRpcResult<T>;` の type alias は実体を 1 箇所に保つが、`interface X<T> { ... }` での再宣言は別実体になる
- **layer-boundary.test.ts は移設を検証しない**: STATIC_RUNTIME_EDGE (:11) は import type を意図的に素通しさせるため、移設してもこのテストは「緑のまま何も変わらない」。移設の効果検証は grep と (追加する場合の) 新 pin で行う
- **export 名集合を壊さない**: offscreenGateway から SqliteResult / SqliteError / CallResult が export され続けること、dashboardGateway から SqliteResult が再エクスポートされ続けることが互換の条件。`export type` 宣言を値 export (`export { ... }`) に書き換えない
- **SqliteError は移設不要**: SqliteError 自体は既に messaging/sqliteRpcClient.ts:30 にある。offscreenGateway.ts:32 の `export type { SqliteError };` は現状維持でよい (sqliteRpcClient 直 re-export への整理は本 PBI の範囲外)
- **DepsResult 等の後続別名は触らない**: deps.ts:28 の `export type DepsResult<T> = CallResult<T>;` は使用箇所が background 内に収まるため、CallResult の home が変わるだけで型の同一性は不変。改名・整理はしない
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: SqliteResult / CallResult の messaging 移設 (type alias 化)、offscreenGateway の re-export 化、dashboardGateway import の向き修正、LAYERS.md の例外記述更新、(推奨) layer-boundary への語彙 pin
- 含めない: SqliteResult と SqliteRpcResult の名前統合 (呼び出し側の改名。互換のため別名は維持)、DepsResult / ServiceResult 等の後続別名の整理、messageTypes.ts シム経由の 4 件 type import の向き修正 (シム実体は messaging 側で既に中立)、sqliteRpcClient.ts の再構成、eslint 設定の変更 (検査強化は layer-boundary.test.ts 側で行う)

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする (シナリオ 1 は grep / 新 pin、シナリオ 2 は grep + layer-boundary 無変更通過、シナリオ 3 は既存テスト群の無変更通過で代替)
- [ ] カバレッジ: 型のみの変更のため既存カバレッジを維持 (低下時は PR で説明)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: LAYERS.md、CHANGELOG。check-docs-chars 緑
- [ ] npm run validate 緑

## 実装記録 (2026-12-05)

- 新規: `src/messaging/sqliteResults.ts` (type alias のみ、構造の再宣言禁止をコメントで固定)。`SqliteResult<T>` / `CallResult<T>` はいずれも `SqliteRpcResult<T>` の alias
- 変更: `offscreenGateway.ts` はローカル宣言を削除し import + `export type { SqliteResult }` のシム化 (export 名集合不変、`CallResult` の参照先も sqliteResults 経由へ統一) / `dashboardGateway.ts` の import 先を messaging 兄弟モジュールへ変更 (messaging → background の実装モジュール直参照が消滅)
- 追加 pin: `layer-boundary.test.ts` に「messageTypes.js シム以外の background type import は fail」を追加
- `LAYERS.md`: 解決済み逆辺節を実態に合わせ更新 (PBI 2026-12-05-09 として記録)
- テスト: layer-boundary 4/4、type-check 緑、対象 29 ファイル 395 テスト緑、oxlint 0、docs-chars 0。validate 全体 (19685 tests) は統合側で緑確認済み
- 逸脱: PBI 手順の単一 re-export 形ではなく `import type` + `export type` 形 (offscreenGateway 内部での多用によりローカルスコープが必要。前例 messageTypes.ts と同型)
