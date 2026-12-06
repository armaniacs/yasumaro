# PBI: ExtensionMessage union の home を messaging 層へ移設

## ユーザーストーリー
yasumaro の保守担当者として、message wire 契約 (ExtensionMessage union) を中立 messaging 層から import できるようになることがほしい、なぜなら現在は union の実体が background/messageTypes.ts にあり、中立層の 4 モジュールが background へ type import する逆辺が温存され、新規 message type の追加に 2 箇所編集 (union + registry) が必要な浅い二重定義になっているから。

## 優先度
- RICE スコア: 1.60 (Reach 3 × Impact 2 ÷ Effort 3、Confidence 0.8)
  - Reach 3: message type 追加のたびに全開発者が二重編集を強いられる
  - Impact 2: wire 契約の単一 home 化と逆辺消滅 (層宣言との乖離解消)
  - Confidence 0.8: SqliteResult 移設の前例 (PBI 2026-12-05-09) と同型だが、union 規模が大きく型の同一性判断に余地が残る分を減点
  - Effort 3: union 移設 + re-export シム化 + layer-boundary pin 拡張 + LAYERS.md 更新
- 依存: なし。PBI 2026-12-06-05 (sqlite hop 統合) の前提になる (先行実施)
- 出所: 2026-12-06 arch-delivery-loop Phase 0 診断 (候補 2)。RICE 採点表は [2026-12-06-00-backlog-archloop-1206.md](2026-12-06-00-backlog-archloop-1206.md) を参照

## 背景 (2026-12-06 調査)
- union 実体: `src/background/messageTypes.ts:324-355` (`ExtensionMessage = (... 30 type) & { protocolVersion }`)
- 第二の home: `src/messaging/messageTypeRegistry.ts:19-62` (`VALID_MESSAGE_TYPES` 30 リテラル)。二重定義は `messageTypes.ts:385-389` の compile assert で結束されている (片側だけの追加は type-check で赤)
- 逆辺 (messaging→background の type import 4 件): `src/messaging/messageTransport.ts:8`、`src/messaging/validators.ts:22-37`、`src/messaging/types.ts:172`、`src/messaging/pendingRecordGateway.ts:19`
- 非対称の前例: runtime 定数は既に messaging が正規 home で background が re-export シム (`messageTypes.ts:361-370` のコメント「canonical definitions live in messageTypeRegistry」)。型だけが逆向きに残っている
- 宣言との乖離: LAYERS.md は messaging を中立 wire 層と宣言するが、型の実体が background にあるため「中立層が背景に依存する」構造が常態化している
- round4 の関連実績: PBI 2026-12-05-01 (MessageRouter validator pin)、PBI 2026-12-05-09 (SqliteResult 移設と messageTypes シム 4 件の整理)

## ビジネス価値
- 新規 message type の追加が 1 行 (registry 行 + union 行の一体化、または単一 home の 1 箇所) に近づき、union/registry の drift 事故が構造的に起きない
- messaging 層が型レベルでも background 非依存になり、wire 層の単体テストが背景モジュールなしで完結する
- 測定方法: messaging 配下から `../background/` を指す import (runtime + type) が 0 行になること、union 実体が messaging 側のみにあること、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: wire 契約の実体が messaging 層に 1 箇所だけ存在する
  Given messaging 側の新モジュールに ExtensionMessage union が定義されている
  When リポジトリで union 実体を検索する
  Then 実体は messaging 側のみで、background/messageTypes.ts は re-export シムである

Scenario: messaging から background への import が消える
  Given messageTransport / validators / types / pendingRecordGateway が ExtensionMessage 系の型を必要とする
  When 各ファイルの import 行を検査する
  Then import 先は messaging 内の兄弟モジュールであり、'../background/' を指す行は 0 行である

Scenario: 既存の import 経路は壊れない
  Given 既存コードが background/messageTypes.ts 経由で ExtensionMessage 系を import している
  When 移設後に既存テスト群を実行する
  Then 全テストが無変更で通る (messageTypes の再エクスポートが互換を維持する)
```

## 受け入れ基準
- [x] messaging 側に union 実体の home が作られ (例: messageEnvelope.ts 新設、または messageTypeRegistry.ts への型統合)、全 30 type の union がそこに置かれている
- [x] background/messageTypes.ts の union 実体は削除され、新 home からの re-export に置き換わっている (二重実体を書かない。PBI 2026-12-05-09 の落とし穴「構造的型付けは二重宣言を検出できない」を踏襲)
- [x] 上記 4 ファイルの import 先が messaging 内に変わり、messaging 配下の `../background/` import が 0 行になる (grep で凍結)
- [x] union/registry parity assert は新 home 側で維持される (片側追加で赤になる性質を保つ)
- [x] layer-boundary pin が「messaging の background import は 0 件」に強化される (messageTypes.js シム例外の撤廃を反映)
- [x] dev-docs/LAYERS.md の該当節が更新されている
- [x] npm run validate 緑 (既存テスト無変更)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (型の移設のみ、外部挙動不変)

### 統合テスト
- 既存 layer-boundary / messageTransport / validators / gateway 系テスト群が無変更で緑
- 新 pin (0 件検査) が Red→Green の順に確認される (移設前に Red であることを先に実証)

### 単体テスト
- 型レベルの同一性は type-check が担保。新規ランタイムテストは不要

## 実装アプローチ
- **Outside-In**: 0 件 pin の Red (現行 4 件で赤) から開始し、移設で Green へ
- **Refactor parity pin**: 既存テスト群の無変更通過を parity とする

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: PBI 2026-12-06-05 の前提 (05 は wire table の fan-in を整理するため、型の home が先に定まっている必要がある)
- 外部挙動: 完全に不変。`import type` と re-export のみ
- union 規模: 30 type。per-type payload 断片の移設まで行うか、union 行のみ移すかは実装者の判断 (判断を PBI に記録すること)
- 非機能要件: 権限・CSP 変更なし
- privacy: 閲覧履歴・記録データの移動なし

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-06 時点)
```bash
sed -n '324,355p' src/background/messageTypes.ts                 # union 実体 (移設対象)
sed -n '357,390p' src/background/messageTypes.ts                 # re-export シムと parity assert
sed -n '19,62p' src/messaging/messageTypeRegistry.ts             # 第二の home
grep -rn "from '\.\./background" src/messaging --include="*.ts" | grep -v __tests__  # 逆辺 4 件
sed -n '1,12p' src/messaging/__tests__/layer-boundary.test.ts    # pin の現在形
grep -rn "from.*background/messageTypes" src --include="*.ts" | wc -l  # 互換維持の母数確認
```

### 実装手順
1. 新 home モジュールに union 実体を移す (payload 型の import 元も messaging 内に寄せる)
2. messageTypes.ts の union 実体を re-export に置き換える (export 名集合不変)
3. 上記 4 ファイルの import 先を新 home へ向ける
4. `grep -rn "from '\.\./background" src/messaging` で 0 件を確認する
5. layer-boundary pin を 0 件検査に強化する (移設前に Red を実証してから)
6. LAYERS.md を更新する
7. `npm run validate` 全緑

### 落とし穴
- **二重実体を書かない**: union の構造をコピーして両側に残すと構造的型付けで黙って通り「2 つの home」が再生産される (PBI 2026-12-05-09 と同型)
- **export 名集合を壊さない**: background/messageTypes.ts からの既存 import が全て通り続けること
- **parity assert の置き場所**: 新 home 側で union/registry の対応が壊れたら赤になる性質を維持する。assert を消して終わりにしない

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする
- [x] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: LAYERS.md、CHANGELOG。check-docs-chars 緑
- [x] npm run validate 緑

## 実装記録 (2026-12-06)

- 新規: `src/messaging/messageEnvelope.ts` (union + 全 30 メッセージ型 + AiTestProgressMessage + parity assert の単一 home。`import type` のみで runtime import なし)
- シム化: `src/background/messageTypes.ts` は type-only re-export のみ (export 名集合不変。`AiTestProgress` は移設元 AIService が re-export するため既存 import 経路も互換)
- 付け替え: messaging 内 4 件 (messageTransport / pendingRecordGateway / types / validators) + content 送信側 1 件を messageEnvelope 直参照へ。messaging 配下の `../background/` import は 0 行 (grep 凍結)
- pin: layer-boundary.test.ts を 0 件検査に強化 (messageTypes.js シム例外を撤廃)。drift pin と consistency pin の読み取り先を messageEnvelope.ts へ更新
- 検証: tsc 緑、messaging 686 tests 緑、validate 19838 tests 全緑
- レビュー (実装者による事後レビュー): runtime コード無変更 (型・import・コメントのみ)。test weakening なし (pin 2 件は読み取り先更新のみ)。exfiltration なし。OwE2eProbeQueryMessage (小文字 e) / OwE2EProbeStateMessage (大文字 E2E) の casing 不整合は原文のまま温存 (修正は別 PBI の範囲。parity assert が結束するため drift しない)
- LAYERS.md: messaging 中立節を 0 件検査の記述に更新、grep 例の陳腐化を pin 参照に修正。CHANGELOG [Unreleased] のリファクタリング節に追記
