# PBI: MessageRouter validator の網羅 pin と fail-closed dispatch 化

## ユーザーストーリー
yasumaro 拡張の保守担当者として、handler を追加したときに payload validator の登録漏れをテストが自動で検出し、未検査の payload が handler に届かない仕組みがほしい、なぜなら GENERATE_REVIEW_SUMMARY と LOG_FORWARD で実際に validator 未登録の payload が fail-open で handler に届いた同型事故が起きており (PBI 2026-10-21-02)、次に handler を追加しても同じ事故が静かに再発し得るから。

## 優先度
- 順位: 1 / 全 11 件 (台帳 pbi/2026-12-05-00-backlog-holistic-review.md の 01 番)
- RICE スコア: 1.60 (Reach 3 × Impact 2 × Confidence 0.8 ÷ Effort 3)
  - Reach 3: Service Worker の dispatch を通る全メッセージ型 (28 型)。以後の handler 追加のたびに効く
  - Impact 2: 過去 2 件の同型事故 (GENERATE_REVIEW_SUMMARY / LOG_FORWARD の validator 未登録通過) を機械的に止める
  - Confidence 0.8: 既存の handlers⇔registry pin (message-types-consistency.test.ts) と同じソース走査手法の延長で実装できる
  - Effort 3: pin 1 本 + TEST_AI 整合 + dispatch の fail-closed 化
- 出所: 2026-12-05 大局的コードレビュー round4 テーマ3 前半 (堅牢性観点)

## 背景 (2026-12-05 調査)
- dispatch の fail-open: `MessageRouter.ts:370-379` で `const validator = this.validators.get(type); if (validator) {...}` となっており、validator 未登録の型は payload 検査をスキップしてそのまま handler へ進む
- handler は `handlers Record` (MessageRouter.ts:224-293) で 28 型登録。validator 登録は 17 distinct 型 (setValidator 呼び出しは 17 件、MessageRouter.ts:309-330。grep のヒット 18 件のうち 1 件は private メソッド定義 :339)。MANUAL_RECORD / PREVIEW_RECORD / SAVE_RECORD の 3 型は同一の manualRecordValidator を共用。未登録 11 型のうち 10 型は NO_PAYLOAD_TYPES 登録済み (messageTypeRegistry.ts:90-105)、PAUSE_RECORDING のみ payload を持ち、handler 内の自己検証 (pauseHandlers.ts:41-45 の validatePauseMinutes) が唯一の防衛線
- 実態との drift: TEST_AI は NO_PAYLOAD_TYPES に登録されているが (messageTypeRegistry.ts:102)、handler はトップレベルの `message.runId` を validator 無しで読む (testingHandlers.ts:89)。TestAiMessage 型は `runId?: string` をトップレベルに持つ (messageTypes.ts:163-168) で、dashboard は実際に runId を生成して送る (connectionTests.ts:257-264、aiTestRunner.ts:195-226)。envelope shape ゲート (envelopePolicy.ts:201 → envelopeShape.ts) が検査するのは payload の有無だけで、runId の形はどこでも検査されない
- 同型事故の実績: MessageRouter.ts:326-328 のコメントに「GENERATE_REVIEW_SUMMARY / LOG_FORWARD had handlers but no registered validator, so dispatch's fail-open skip let invalid payloads reach them unexamined (PBI 2026-10-21-02)」と記録されている。事故は個別修正のみで構造的に止まっていない
- pin の欠落: `message-types-consistency.test.ts:111-132` は handlers⇔registry 対応を pin するが、handlers⇔validators 対応は pin 無し (`grep -rn "setValidator" src --include="*.test.ts"` が 0 件で裏付け)。新しい handler を validator 未登録で追加してもテストは一切赤にならない

## ビジネス価値
- validator 登録漏れという事故クラスが、人の注意ではなく CI で止まる。PBI 2026-10-21-02 と同じ手作業ベースの再発防止を機械化する
- 未検査 payload が handler に届く経路がなくなるため、拡張-only 信頼の型へ不正形式 payload が到達して副作用 (設定キャッシュ破棄、記録、エクスポート) を起こすリスクが下がる
- 測定方法: handlers⇔validators parity pin が緑であること、fail-closed dispatch の統合テストが全件緑であること

## BDD受け入れシナリオ

```gherkin
Scenario: validator 未登録の payload 型は handler に届く前に拒否される
  Given handler が登録されているが validator が未登録で、payload を持たない型にも自己検証の例外にも含まれないメッセージ型がある
  When その型の payload 付きメッセージが Service Worker の dispatch に届く
  Then dispatch は handler を実行せず success: false の応答を返す
  And 応答には validator が未登録である旨が含まれる

Scenario: 正当な payload 付きメッセージは従来どおり処理される
  Given validator が登録されたメッセージ型がある
  When その型の正当な payload 付きメッセージが dispatch に届く
  Then validator の検査を通過した handler が実行され、本 PBI 以前と同じ応答が返る

Scenario: payload を持たない型と自己検証する型は拒否されない
  Given TEST_CONNECTIONS は payload を持たない型として分類されており、PAUSE_RECORDING は handler 内の分数検証を持つ
  When それぞれの正当なメッセージが dispatch に届く
  Then 両方とも fail-closed 拒否の対象外として従来どおり処理される

Scenario: handler だけ追加して validator を忘れると整合性テストが赤になる
  Given MessageRouter の handler 表に新しいメッセージ型が validator 未登録で追加された
  When handlers と registry と validator の整合性テストが実行される
  Then テストはその型を名指して失敗する
  And 型を例外として扱う場合は理由の記載が無い限り失敗が解消されない

Scenario: TEST_AI の runId は検査を通って handler に届く
  Given Dashboard が進捗相関用の runId を付けて TEST_AI メッセージを送る
  When runId が文字列のメッセージが dispatch に届く
  Then handler はその runId を受け取り、本 PBI 以前と同じ進捗相関が働く
  When runId が文字列でない TEST_AI メッセージが届く
  Then dispatch は handler を実行せず拒否する
```

## 受け入れ基準
- [ ] handlers⇔validators parity pin が存在する: handlers Record の各キーは「validator 登録済み / payload を持たない型への分類含有 / 明示的理由付き例外リスト含有」のいずれかであることをソース走査で assert する (message-types-consistency.test.ts:111-132 と同じ手法)
- [ ] pin の例外リストは理由文字列必須で、現時点の例外は PAUSE_RECORDING のみ (理由: handler 内自己検証 pauseHandlers.ts:41-45 の validatePauseMinutes)
- [ ] TEST_AI に runIdValidator (省略可、文字列限定) が登録され、正当 runId / 省略 / 非文字列の 3 系統がテストされている
- [ ] dispatch が fail-closed: validator 未登録かつ payload を持たない型でなく例外リスト外の型は、handler 実行前に `sendResponse({ success: false, error: ... })` で拒否する
- [ ] 既存 17 validator 型 + payload 無し 10 型 + PAUSE_RECORDING の dispatch 挙動は本 PBI 以前と同一 (既存テストが緑。fail-open を暗黙前提にする既存テストがあれば仕様変更として更新し、その旨を CHANGELOG に記載)
- [ ] pin が赤くなる状況の再現テストが存在する (pin 抽出ロジックを純関数化し、drift したソースサンプルで失敗することを確認)
- [ ] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- 原則なし。本 PBI は Service Worker 内部の dispatch 契約が対象で、PBI 2026-12-03-01 の前例どおり統合テスト + 単体テストで代替する

### 統合テスト
- MessageRouter.validators.test.ts の dispatch seam 経由で: (1) validator 未登録かつ例外外の型が handler 実行前に拒否される、(2) 正当 payload 型は従来どおり通る、(3) payload 無し型 (TEST_CONNECTIONS 等) は通る、(4) PAUSE_RECORDING は通る
- pin の赤再現: pin 抽出ロジックを「ソース文字列を入力に違反一覧を返す純関数」にし、setValidator 呼び出しを 1 つ削った drift サンプルで失敗、現行の実ソースで合格することを単体検証する

### 単体テスト
- runIdValidator の 3 系統: `runId: 'run-123'` (通過) / `runId` 省略 (通過) / `runId: 123` や `runId: {}` (拒否)
- pin 抽出ロジックの境界: `this.setValidator('TYPE'` 形式の抽出が正しいこと、コメント内の setValidator 記述を誤って取り込まないこと

## 実装アプローチ
- **Outside-In**: まず「validator 未登録型の payload が handler に届かない」統合テストを Red で作り、dispatch の fail-closed 化で Green にする
- **Red-Green-Refactor**: parity pin はソース走査部分を純関数に抽出して Red (drift サンプル) → Green (現行ツリー) → fail-closed 実装と統合
- runIdValidator は messaging/validators.ts の既存枠組み (MessageValidator<T>) に沿って追加し、MessageRouter.ts:309-330 の並びに追加する

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。台帳の推奨バッチ [01, 02, 05, 09, 11] で PBI 02 と並列可
- テスタビリティ: pin 抽出は純関数 (ソース文字列 → 違反一覧)。fail-closed は dispatch seam 経由で MessageRouter.validators.test.ts の既存パターンで観測可能
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。本番挙動の変更は fail-closed 拒否 1 点のみ
- 台帳: pbi/2026-12-05-00-backlog-holistic-review.md の 01 行。完了時に当該行を更新

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 検証時点)
```bash
sed -n '370,384p' src/background/handlers/MessageRouter.ts   # dispatch の fail-open (validator あれば検査、無ければ素通り)
sed -n '224,293p' src/background/handlers/MessageRouter.ts   # handlers Record 28 型
sed -n '309,331p' src/background/handlers/MessageRouter.ts   # setValidator 17 呼び出し (17 distinct 型)
sed -n '326,330p' src/background/handlers/MessageRouter.ts   # 同型事故のコメント (PBI 2026-10-21-02)
sed -n '85,92p' src/background/handlers/testingHandlers.ts   # TEST_AI handler が message.runId を無検査で読む (89 行目)
sed -n '90,105p' src/messaging/messageTypeRegistry.ts        # NO_PAYLOAD_TYPES (102 行目に TEST_AI)
sed -n '163,168p' src/background/messageTypes.ts             # TestAiMessage (runId はトップレベル、payload ではない)
sed -n '257,265p' src/dashboard/generalSettings/connectionTests.ts   # dashboard が runId を送る
sed -n '195,226p' src/dashboard/aiTestRunner.ts              # runId 生成 → 進捗購読 → TEST_AI 送信
sed -n '111,147p' src/background/__tests__/message-types-consistency.test.ts   # handlers⇔registry pin (validators は pin 無し)
grep -rn "setValidator" src --include="*.test.ts"            # 0 件 = handlers⇔validators の pin が無い証拠
sed -n '38,48p' src/background/handlers/pauseHandlers.ts     # PAUSE_RECORDING の自己検証 (validatePauseMinutes、42 行目)
sed -n '195,205p' src/background/handlers/envelopePolicy.ts  # envelope shape ゲート (payload 形のみ、runId は対象外)
grep -c "setValidator(" src/background/handlers/MessageRouter.ts   # 18 (呼び出し 17 + private 定義 1、:339)
```

### 実装手順
1. parity pin の抽出ロジックを純関数として実装する: MessageRouter.ts のソース文字列から handlers Record のキー (`message-types-consistency.test.ts:118-124` と同じ正規表現) と `this.setValidator('TYPE'` の呼び出し型一覧を抽出し、各キーが「validator 登録済み / NO_PAYLOAD_TYPES 含有 / 例外リスト含有」のいずれかかを判定して違反一覧を返す。まず drift サンプル (setValidator 呼び出しを 1 つ削った文字列) で失敗する Red テストを書く
2. `message-types-consistency.test.ts` に pin テストを追加する (現行の実ソースで純関数が違反 0 を返すこと)。例外リストは `{ type: 'PAUSE_RECORDING', reason: '...' }` 形式で理由必須にする
3. runIdValidator を `src/messaging/validators.ts` に追加する: `runId` が存在すれば文字列、省略は許容。単体テスト 3 系統を先に Red で書く
4. MessageRouter.ts の setValidator 群 (309-330) に `setValidator('TEST_AI', runIdValidator)` を追加する
5. dispatch (MessageRouter.ts:370-379) を fail-closed 化する: validator 未登録かつ NO_PAYLOAD_TYPES 非所属かつ例外型でない場合は `sendResponse({ success: false, error: ... })` を返して handler を実行しない (validator 検査エラーと同じ同期応答パス)。NO_PAYLOAD_TYPES は `messageTypes.js` 経由で import 可能 (messageTypes.ts:365-370 が再エクスポート)
6. fail-open を暗黙前提にする既存テストがあれば仕様変更として更新し、CHANGELOG に「誤形式メッセージへの応答が変わる仕様変更」として明記する
7. `npm run validate` 全緑

### 落とし穴
- **fail-closed は仕様変更として明記する**: 以前は黙って handler に届いていた誤形式メッセージへの応答が `success: false` に変わる。送信側で成功応答を前提にする箇所の有無を確認し、CHANGELOG に明記する。pin と fail-closed は「同じ違反を pin は Red、dispatch は拒否で捕捉する」という多層構造にする
- **`message: any` は触らない**: MessageHandler の `message: any` (MessageRouter.ts:99-104、eslint-disable 付き) は round3 で対象外裁定済みの設計判断 (heterogeneous collection のため)。本 PBI は validator の網羅と fail-closed で被害面を塞ぐもので、ハンドラシグネチャの型付け変更には踏み込まない
- **PAUSE_RECORDING は例外リストで明示する**: handler 内自己検証 (pauseHandlers.ts:41-45 の validatePauseMinutes) が唯一の防衛線であることを pin の例外理由として記録する。理由なしの例外エントリは許さない (pin 自体が理由の欠落で失敗する設計にする)
- **pin の分岐は排他でない**: CHECK_DOMAIN と OW_PROBE_QUERY は NO_PAYLOAD_TYPES 所属かつ validator 登録済み (validators.ts:1033、:1116 のコメント参照)。pin は「いずれかを満たす」判定でよく、失敗メッセージは不足している分岐を列挙すると直しやすい
- **pin が赤くなる状況の再現テストを必ず入れる**: pin が実ソースの読み込みのみだと「pin 自体が壊れても常に緑」という逆事故が起きる。抽出ロジックをソース文字列を受け取る純関数にして、drift サンプルで失敗することを固定する
- **grep の数え間違いに注意**: `setValidator` の grep は 18 件ヒットするが、うち 1 件は private メソッド定義 (MessageRouter.ts:339)。pin の走査は呼び出し形式 (`this.setValidator('...`) で絞る
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: handlers⇔validators parity pin の追加、TEST_AI の runIdValidator 追加、dispatch の fail-closed 化、PAUSE_RECORDING 例外の明示、CHANGELOG 記載
- 含めない: `message: any` の型付け変更 (round3 対象外裁定済み)、TEST_AI の runId を payload へ移設する wire format 変更、trust level / senderTrust の変更、envelopePolicy (payload shape ゲート) の変更、NO_PAYLOAD_TYPES 所属 10 型への新 validator 追加 (現行分類を維持)、既存 validator 自体の検査内容変更

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする (E2E は本 PBI のとおり統合 + 単体テストで代替)
- [ ] 新規・変更コードがカバレッジ基準 (testDir/vitest.config.ts の thresholds: lines 80 / branches 80) を満たす
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: CHANGELOG への仕様変更記載、`node scripts/check-docs-chars.mjs` 0 違反
- [ ] npm run validate 緑
- [ ] 台帳 (pbi/2026-12-05-00-backlog-holistic-review.md) の 01 行を完了状態へ更新

## 実装記録 (2026-12-05)

### 変更ファイル
- `src/background/handlers/MessageRouter.ts`: 理由必須の例外テーブル `VALIDATOR_EXEMPT_TYPES` (PAUSE_RECORDING のみ) をエクスポートし、dispatch を fail-closed 化 (validator 未登録かつ NO_PAYLOAD_TYPES 非所属かつ例外外の型は handler 実行前に `success: false` / `No validator registered for <TYPE>` で同期応答して拒否)。`setValidator('TEST_AI', runIdValidator)` を追加。
- `src/messaging/validators.ts`: `RunIdValidator` と `runIdValidator` シングルトンを追加。TEST_AI のトップレベル `runId` は省略可・存在すれば文字列限定。payload の有無は envelope ゲート (envelopeShape / NO_PAYLOAD_TYPES) の担当のため本 validator では重複検査しない。
- `src/background/__tests__/message-types-consistency.test.ts`: handlers⇔validators parity pin を追加。抽出ロジックは純関数 `findValidatorParityViolations(routerSource, exemptions)` として実装し、drift 再現テスト (setValidator 呼び出し削除、コメント内 setValidator 記述の非取り込み、理由なし例外、handler 外型の例外) を同梱。例外テーブルは dispatch が参照する同一実体を runtime import して突き合わせるため、pin と dispatch の二重管理は発生しない。
- `src/background/handlers/__tests__/MessageRouter.validators.test.ts`: fail-closed 拒否 (private validators Map から DASHBOARD_SQLITE を削除して drift を再現、handler 未実行と error 文をアサート)、TEST_AI 3 系統 (文字列 runId 通過 / 省略通過 / 非文字列拒否)、TEST_CONNECTIONS (NO_PAYLOAD 通過)、PAUSE_RECORDING (例外経由で handler 到達、off-preset 分は handler 自身の INVALID_PAUSE_MINUTES 応答で証明) の統合テストを追加。beforeEach の aiService を vi.fn 化 (TEST_AI の runId 引き渡しアサート用。既存テストの挙動は不変)。
- `src/messaging/__tests__/validators.test.ts`: RunIdValidator の単体テスト (文字列通過 / 省略通過 / 非文字列拒否 / 誤 type 拒否 / protocolVersion 検査) を追加。
- `CHANGELOG.md`: `[Unreleased]` の 変更 セクションに fail-closed 化を「誤形式メッセージへの応答が変わる仕様変更」として明記。

### テスト結果
- 対象 6 ファイル (message-types-consistency / validators / MessageRouter.validators / MessageRouter / senderTrust / senderTrustCoverage): 245 テスト全緑
- 周辺 6 ファイル (service-worker / messageTypeRegistry-parity / messageContract-drift / validators-shared-checks-parity / envelopePolicy / messaging-types-uniformity): 260 テスト全緑
- `npm run type-check` 緑、`npx oxlint -c .oxlintrc.json src/` 緑 (無関係ファイルの既存 warning 1 件のみ)、`node scripts/check-docs-chars.mjs --list` 0 違反
- Red 確認済み: pin は例外テーブル空の状態で PAUSE_RECORDING を名指して赤、fail-closed 統合テストは実装前に fail-open 通過 (handled=true) で赤、RunIdValidator 単体テストは実装前に未定義シンボルで赤

### スコープ外に残したもの
- 台帳 (pbi/2026-12-05-00-backlog-holistic-review.md) の 01 行更新: PBI の 範囲 セクション外のため未実施 (統合側で更新)
- `npm run validate` 全体実行: 指示どおり統合側が実施
- `message: any` の型付け変更、TEST_AI の runId の payload 移設、trust level / senderTrust の変更、envelopePolicy の変更、他 NO_PAYLOAD 型への validator 追加、既存 validator の検査内容変更: 範囲指定どおり未着手
