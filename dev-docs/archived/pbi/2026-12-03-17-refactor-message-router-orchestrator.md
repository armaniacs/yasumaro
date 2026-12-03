# PBI: MessageRouter と RecordingOrchestrator の統合

## ユーザーストーリー

保守担当者として、byte-identical の二重登録と mutex envelope の重複を 1 箇所に集めたい。なぜなら MANUAL / PREVIEW / SAVE のガードと envelope が手作業で同期されており、片方だけ直す事故が起きやすいから。メッセージ契約は 1 文字も変えない。

## 優先度

- RICE スコア: 5.0 (Reach 5 / Impact 1 / Confidence 1.0 / Effort 1人日)
- 根拠: byte-identical の二重登録と mutex envelope の重複を統合。メッセージ契約は不変。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: MANUAL_RECORD と PREVIEW_RECORD は同一のハンドラで応答する
  Given 拡張ページから MANUAL_RECORD と PREVIEW_RECORD が順に届く
  When ルーターがディスパッチする
  Then 変更前と同一のレスポンスが返る (skipAi / previewOnly の分岐を含む)

Scenario: 不安全 URL への応答は 3 経路で同一形状のまま
  Given MANUAL_RECORD / PREVIEW_RECORD / SAVE_RECORD の URL に http: が渡る
  When 各ハンドラが処理する
  Then いずれも { success: false, error: "Insecure URL protocol not allowed" } で応答する

Scenario: mutex envelope の順序は変わらない
  Given 同一 URL の記録要求が待ち行列に入り、待ちの間に同意が撤回された
  When mutex 取得後に consent が再読みされる
  Then privacy_consent_required で拒否され、settings 取得順も変更前と同一である
```

## 受け入れ基準

- [ ] MessageRouter が createManualRecordHandler を 1 度だけ呼び、その 1 インスタンスを MANUAL_RECORD と PREVIEW_RECORD の 2 キーに登録する
- [ ] registration テストで、message.type 分岐が Preview (skipAi = false / previewOnly = true) を正しく扱うことを pin する
- [ ] recordingHandlers.ts の isSecureUrl ガード + logWarn + 不安全 URL 応答が 1 つのガードヘルパーに集約される (ログラベルだけ引数化)
- [ ] RecordingOrchestrator.ts の record() / preview() の重複 envelope が private runUnderUrlLock(data, opts, fn) に集約される
- [ ] PBI 2026-11-08 / 2026-11-12 の mutex → consent → settings 取得順を文書化したコメントが移動先に保持される
- [ ] npm run validate が緑 (既存テスト無変更で通ることを原則とする)

## テスト戦略 (t_wadaスタイル)

- E2E: なし (メッセージ契約は不変のため既存の回帰で代替)
- 統合: MessageRouter.test.ts の registration (2 キー共有と message.type 分岐)。messageHandlers-recordSecurity.test.ts の VULN-004 URL scheme describe (:139, :194) が 3 経路で同一応答であることの pin
- 単体: recordingOrchestrator-settingsRefresh.test.ts / orchestrator-surface.test.ts / RecordingPipeline.test.ts の settings freshness と envelope 順序

## 実装アプローチ

- **Red-Green-Refactor**: 既存の registration テストと recordSecurity テストがそのまま pin になる。まず現行で緑を確認し、統合後に無変更で通す
- **挙動不変**: レスポンス形状・ログラベル・mutex 取得順・consent 再読み位置はすべて凍結。ヘルパーへの移動のみ
- **checkRecordingConsent の先例に従う**: post-mutex consent 再読みは既に private メソッド化されている (:240-249)。同型の切り出し

## 見積もり

2 ストーリーポイント (Effort 1人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)
- テスタビリティ: ルーター registration は既存 MessageRouter.test.ts の検査対象。orchestrator は settings 注入型テストが整備済み
- 非機能要件: 挙動不変 (レスポンス形状・trust level・admission・mutex 順は不変)。権限・CSP・manifest 変更なし。storage key 変更なし

## 変更点の概要

MessageRouter の同一 deps ハンドラ二重登録を 2 キー共有にし、recordingHandlers の URL スキームガードをヘルパー化し、RecordingOrchestrator の record / preview 重複 envelope を runUnderUrlLock に集約する。メッセージ契約とレスポンス形状は不変。

## 現状と問題 (file:line 付き)

- `src/background/handlers/MessageRouter.ts:220-231` ― MANUAL_RECORD (:220-225) と PREVIEW_RECORD (:226-231) が byte-identical な deps で createManualRecordHandler を 2 度呼ぶ。ハンドラは stateless ファクトリで、分岐は message.type 自身に基づく (recordingHandlers.ts:207 の skipAi、:261 の previewOnly)。per-key 状態は closure にないため、1 インスタンスの 2 キー登録で挙動は完全に一致する
- `src/background/handlers/recordingHandlers.ts:209-218` 対 `:289-298` ― MANUAL / PREVIEW と SAVE が isSecureUrl ゲート + logWarn + `{ success: false, error: 'Insecure URL protocol not allowed' }` 応答を重複 (差はログラベルのみ)。:288 のコメント自体が「same as MANUAL_RECORD」と同期を認めている
- `src/background/pipeline/RecordingOrchestrator.ts:216-229` 対 `:291-304` ― record() と preview() が mutex → consent 再読み → settings 取得 (注入済みなら caller-owned、未注入なら getSettingsWithCache) の envelope を重複。preview の差は :286 の previewOnly 付与のみ。PBI 2026-11-08-07(1) / 2026-11-12-01 の順序根拠コメント (:205-215, :287-290) が両側に複製されている

## 変更の理由

byte-identical な重複は同期漏れが起きたときにのみ差として顕在化し、それまでは読み手に「差があるはず」と誤解させる。統合は共通化の過度な抽象化ではなく、順序根拠のコメントを 1 箇所に集める効果もある。YAGNI フィルタ通過。

## 実装手順

1. MessageRouter.ts: createManualRecordHandler を 1 度だけ呼び、MANUAL_RECORD と PREVIEW_RECORD の 2 キーに同一インスタンスを登録
2. MessageRouter.test.ts に registration pin を追加 (2 キーが同一 handler 参照、message.type 分岐で Preview が previewOnly / skipAi を正しく受ける)
3. recordingHandlers.ts: ガードヘルパー (引数: ログラベル) を切り出し、3 経路から呼ぶ。応答形状とログラベルは現状のまま
4. RecordingOrchestrator.ts: private runUnderUrlLock(data, opts, fn) を導入し、record() / preview() の重複 envelope を集約。PBI 2026-11-08 / 11-12 の順序コメントを移動先に 1 箇所で保持
5. npm run type-check → npm run validate

### 落とし穴

- **envelope 統合と順序コメント**: PBI 2026-11-08 / 11-12 で確立した mutex → consent → freshness の順序コメントを移動先に保持する。コメント消しは過去判断の根拠を失わせる
- **2 キー共有の pin**: message.type 分岐が Preview を正しく扱うことを registration テストで pin する。将来 per-key 状態が必要になったとき、この pin が差分検出点になる
- **ガードヘルパーのログ引数**: ログラベル ('Blocked MANUAL_RECORD...' vs 'Blocked SAVE_RECORD...') を引数化するとき、既存テストのログ断言 (messageHandlers-recordSecurity.test.ts) を壊さない。DATA 部の { url, type } 有無の差 (:212 vs :292) も凍結対象
- **recovery claim 経路**: record() には recordWithRecoveryClaim 経由の再入 (:200-203) がある。envelope 集約で再入禁止の clear-before-delegate 契約 (:202) を壊さない
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲

- 含める: 2 キー共有 registration、URL スキームガードのヘルパー化、runUnderUrlLock 集約、順序コメントの移動、registration pin 追加
- 含めない: メッセージタイプ・レスポンス形状・trust level 表の変更、admission 前段の再設計、SAVE_RECORD と MANUAL の deps 統合 (deps は別物)、retryObsidianWrite (:316-319) の envelope 変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] createManualRecordHandler 呼び出しが 1 箇所になり、2 キー登録の pin が残っている
- [ ] URL スキームガードの直書きが recordingHandlers.ts 内で 1 箇所のみ
- [ ] record() / preview() の envelope 直書きが消え、順序コメントが移動先にある
- [ ] 既存テスト全通過 (MessageRouter / messageHandlers-recordSecurity / RecordingPipeline 系)
- [ ] npm run validate が緑
- [ ] ドキュメント更新済み (check-docs-chars 緑)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `f65c071`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: isSecureUrl gate の log data shape 差 ({url, type} vs {url}) を引数化して凍結契約を維持。recovery-claim 再入経路は byte 不変。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
