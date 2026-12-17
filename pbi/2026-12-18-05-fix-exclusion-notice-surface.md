# PBI: 除外通知の宛先 (surface) を recordType から分離する (NN05)

## ユーザーストーリー
yasumaro の利用者として、popup を開いて記録している最中に「Yasumaro ポップアップを開いて『それでも記録』を使ってください」という OS 通知を二重に出されたくない、なぜなら除外の理由は popup のインライン表示で既に読めており、オフライン再試行では同じ通知が最大 3 回繰り返されるため、通知は「今見ている画面」を指さない誤案内になるから。

## 優先度
- RICE スコア: 5.00 (Reach 5 × Impact 2 × Confidence 1.0 ÷ Effort 2)
  - Reach 5: 除外に当たるページの手動記録は日常的に起き、popup プレビューとオフライン再試行の両方が同じ経路を通る
  - Impact 2: 二重通知と誤案内の解消。除外結果そのものは変えないため 3 (実害の恒久解消) には届かない
  - Confidence 1.0: 通知の発火条件・recordType の実態・popup 側の表示・再試行回数をすべて実コードで確認済み
  - Effort 2: predicate 1 本 + SOURCE_POLICY 1 列 + テスト (単体表 / 統合 4 経路 / 残余 1 件) + CHANGELOG
- 実行順: NN05 (バッチ3 直列1)。NN02 (`src/background/pipeline/recordingOutcome.ts` の除外コード判定を表引き化) の完了後に着手する。同ファイルを書き換えるため並列不可
- 出所: [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) テーマ4

## 背景 (2026-12-18 調査)
- 通知を出す 2 ゲート: `src/background/pipeline/recordingOutcome.ts:239-245` (PrivatePageError 分岐、`context.data.recordType === 'manual'`) と `:310-314` (FATAL/RETRY 分岐、`recordType === 'manual' && EXCLUSION_GATE_ERRORS.has(error.message)`)。どちらも `notifyManualExclusion` (`:127-138`) を呼ぶ。`EXCLUSION_GATE_ERRORS` は `:104-107` の 2 値 (`DOMAIN_BLOCKED` / `DOMAIN_NOT_TRUSTED`)
- 通知本文: `src/background/notificationPolicy.ts:181-199` の `excludedRecordOptions` が「open the Yasumaro popup and use "Record anyway"」で固定。唯一の write point は `src/background/pipeline/resultBuilder.ts:118-126` の `notifyExclusionBlocked`
- `recordType` の実態: `src/background/recordRequestBuilder.ts:81-98` の `SOURCE_POLICY` で `manual` / `save` / `offline-retry` / `regenerate` がすべて `recordType: 'manual'`、`notification-confirm` / `valid-visit` が `'auto'` (`RecordType` は `src/utils/commonTypes.ts:16` の 2 値)
- popup のプレビューも `manual`: `src/background/handlers/recordingHandlers.ts:273-281` が PREVIEW_RECORD を `buildRecordRequest('manual', ...)` + `previewOnly: message.type === 'PREVIEW_RECORD'` で組み立てる。`src/background/pipeline/RecordingOrchestrator.ts:204` (`data.previewOnly` なら `preview()`)、`:302` (preview は `effectiveData = { ...data, previewOnly: true }`)、`:405` (previewBreakpoint で短絡) を通り、失敗は `:409` の `handleStepFailure` から recordingOutcome に落ちる
- プレビューでも 2 ゲート両方に届く: gate steps は `RecordingOrchestrator.ts:125-131` で FATAL、privacyPipeline は RETRY + previewBreakpoint (`:130`)。domain / trust 拒否は `:310-314`、private page は `:239-245` で通知される
- popup 側の表示: `src/popup/recordCurrentPage/recordSession.ts:467-477` が `PRIVATE_PAGE_DETECTED` をインライン表示し、`:199-211` の `setRecordAnywayButton` でボタンを「Record Anyway」に差し替える。つまりユーザーは既に popup を見ている
- popup 直送: `src/popup/recordCurrentPage/previewFlow.ts:88` で `PII_CONFIRMATION_UI` が false のときだけ MANUAL_RECORD を直送し (`:93-98`)、失敗は `recordSession.ts:600-602` から `fail` (`:642-656`) に落ちて画面内エラー + force 再試行が出る
- save / regenerate: save は preview 確認後の `recordingHandlers.ts:318`、regenerate は `recordingHandlers.ts:384` で、regenerate の失敗は dashboard の `src/dashboard/panels/asyncData/regenerateErrorConversion.ts` が画面内向けに変換する。どちらも通知は画面内表示との二重になる
- オフライン再試行: `src/background/queue/offlineQueueProcessor.ts:207` が `record(buildOfflineRetryRequest(payload))` を呼び、失敗すると `:211` で false を返す。`MAX_RETRY_COUNT = 3` (`src/background/queue/offlineNetworkQueue.ts:30`)、アラームは 5 分間隔 (`src/background/scheduling/alarmRegistry.ts:226`)。つまり同じ除外ページで最大 3 回通知が出る
- 3 つのエントリ (omnibox / Alt+Shift+Y / context menu) は `src/background/handlers/activeTabRecorder.ts:49-114` から force なしの MANUAL_RECORD を送る。`src/background/handlers/entryFrictionHandlers.ts:91-96` は失敗通知を「パイプラインの outcome policy が所有する」と明記して独自 UI を持たず、context menu は結果を無視する。エントリにとって通知が唯一の説明手段
- PBI 2026-12-09-06 は手動記録の除外をユーザーに知らせるためにこの通知を導入した。意図 (黙って落とさない) は維持する。壊れているのは宛先判定だけ
- 既存の def: `src/background/pipeline/__tests__/recordingExclusionEntries.test.ts:250-395` が fake notifier で「エントリは 1 回」「通常ページと force は 0 回」を固定している。notifier fake は `:170-182`

## ビジネス価値
- 画面内エラーと OS 通知の二重表示、および「開いている popup を開け」という誤案内が消える
- オフライン再試行で同じ通知が最大 3 回連続する状態が止まる (通知の信用低下を防ぐ)
- 宛先判定が 1 つの predicate に集約され、surface を足すときに `recordType` を流用する誘惑が型で塞がれる
- 測定方法: fake notifier の呼び出し回数 (プレビュー / save / regenerate / offline-retry = 0 回、エントリ = 1 回)、既存テストの期待値が無変更で緑、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: popup のプレビューで private page と判定されたページは OS 通知を出さない
  Given PII_CONFIRMATION_UI が既定 (有効) で popup が PREVIEW_RECORD を送っている
  And 対象ページが private page 判定に該当する
  When パイプラインが PrivatePageError を返す
  Then notifyExclusionBlocked は呼ばれない
  And popup はインラインに理由と Record Anyway ボタンを表示する

Scenario: popup のプレビューで除外ドメインに当たったページは OS 通知を出さない
  Given popup が PREVIEW_RECORD を送っている
  And 対象ドメインが domain filter で拒否される
  When domainFilter gate が FATAL で失敗する
  Then notifyExclusionBlocked も notifyError も呼ばれない
  And popup は画面内にエラーと force 再試行を表示する

Scenario: エントリからの記録では従来どおり除外通知が 1 回出る
  Given ユーザーが omnibox から現在のタブの記録を実行した
  And 対象ドメインが domain filter で拒否される
  When パイプラインが除外結果を返す
  Then notifyExclusionBlocked が 1 回だけ呼ばれる
  And 本文は理由と popup の "Record anyway" を案内する

Scenario: オフライン再試行では通知を出さない
  Given オフラインキューに full-pipeline 再試行ジョブが残っている
  And その URL が再試行時点で domain filter に拒否される
  When 5 分間隔のアラームが最大 3 回ジョブを処理する
  Then どの試行でも notifyExclusionBlocked は呼ばれない
  And ジョブの再試行回数と終了条件は変わらない

Scenario: save と regenerate の失敗は画面内だけで説明する
  Given popup の確認後 SAVE_RECORD が送られている、または dashboard から REGENERATE_SUMMARY が送られている
  And パイプラインが除外結果を返す
  When outcome policy が結果を確定する
  Then notifyExclusionBlocked は呼ばれない
  And 呼び出し元の画面がエラーを表示する
```

## 受け入れ基準
- [ ] 除外通知の可否を単一の predicate (例: `shouldNotifyExclusion(data)`) が決め、`recordingOutcome.ts` の 2 ゲートが同じ predicate を呼ぶ (`recordType === 'manual'` の直接比較が消える)
- [ ] popup プレビュー (`previewOnly`) では PrivatePageError 分岐・FATAL/RETRY 分岐のどちらでも `notifyExclusionBlocked` が呼ばれない
- [ ] save / regenerate / offline-retry でも通知が出ない (SOURCE_POLICY の per-surface フラグで表現し、呼び出し側に判断を複製しない)
- [ ] 3 つのエントリ (omnibox / Alt+Shift+Y / context menu) では従来どおり 1 回だけ通知が出る (`recordingExclusionEntries.test.ts` の既存期待値が無変更で緑)
- [ ] popup 直送 (PII_CONFIRMATION_UI 無効時の MANUAL_RECORD) の残余通知をどう扱うかが、実コードを根拠にコメントとテスト (documented residual) で固定される
- [ ] 通知本文キー `excludedRecordBlockedTitle` / `excludedRecordBlockedBody` の文言を変更しない (変更が必要になった場合のみ ja/en 両方を更新)
- [ ] 記録結果・保存・AI 送信・再試行条件の挙動が変わらない (既存テスト無変更で緑)
- [ ] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (OS 通知の抑制のみ。popup の画面内表示は既存経路で、DOM の変更を伴わない)

### 統合テスト
- 既存 `recordingExclusionEntries.test.ts` が無変更で緑 (エントリ 3 種の通知 1 回、通常ページと force の 0 回)
- 新規: previewOnly の private page / domain blocked で `notifyExclusionBlocked` 0 回 (現状は 1 回なので Red から確認する)
- 新規: save / regenerate / offline-retry の各 payload で 0 回。offline-retry は `buildOfflineRetryRequest` を通した payload で確認する
- 新規: popup 直送の残余通知 (manual + previewOnly false) が 1 回であることを documented residual として固定する

### 単体テスト
- predicate の表: `previewOnly` true / false と surface フラグ true / false / 未設定の組み合わせ。境界は「previewOnly true + フラグ true = 通知しない」「フラグ未設定 = 通知しない」
- `SOURCE_POLICY` の全 6 source が `exclusionNotice` を明示していること (新しい source 追加時に判断を強制する)
- 通知本文は不変 (`resultBuilder.test.ts:142-` の既存期待値)

## 実装アプローチ
- **Outside-In**: predicate の単体テストを Red で書き、次に popup プレビューの二重通知を再現する統合テストを Red で書いてから実装する
- **設計選択**: 案 (b)「既存の `previewOnly` + `SOURCE_POLICY` の per-surface フラグ」を採る
  - `SOURCE_POLICY` に `exclusionNotice: boolean` を足し、`buildRecordRequest` が `RecordingData` の同名 optional フィールドに materialize する
  - `recordingOutcome` に `shouldNotifyExclusion(data)` を新設し、判定は `data.previewOnly !== true && data.exclusionNotice === true` の 1 箇所だけにする
  - 案 (a)「各呼び出し側が明示フィールドを立てる」を採らない理由: 同じ判断が 4 surface に散り、surface 追加時にまた忘れる。`SOURCE_POLICY` は `recordType` / `force` / `skipDuplicateCheck` / `skipObsidianAppend` を既に持つ per-surface 固定ポリシーの SSOT で、`Record<RecordRequestSource, SourcePolicy>` 型が新 surface に列の記入を強制する
  - `previewOnly` を複製しない理由: 既に wire に載り、popup 経路を識別する唯一のフラグ。source はプレビューでも `manual` のままなので、policy の true を predicate の conjunct で打ち消す
- **NN02 との関係**: NN02 が `EXCLUSION_GATE_ERRORS` とラベル if/else を表引きに置き換える。本 PBI はその表を「除外か否か」の判定源として読み、集合やラベル分岐を再定義しない。ゲート条件に predicate を足すだけにする
- **文言**: 変更しない。抑制後に残る通知の宛先はエントリだけで、現行本文の「popup を開いて Record anyway」はそのまま正しい
- **残余経路の扱い (許容)**: popup 直送は source `manual` + `previewOnly` false のため通知が残る。判断根拠は (1) `PII_CONFIRMATION_UI` の既定が true (`src/utils/storage/defaults.ts:80`) なので既定経路では発生しない、(2) 発生時も popup が画面内エラーと force 再試行を出す (`recordSession.ts:600-602, 642-656`)、(3) その画面のボタンは domain 拒否時に「Record Anyway」になっている (`recordSession.ts:190-191`)。よって案内は冗長だが誤りではない。`sender.tab` の有無で分離する余地はある (エントリは `activeTabRecorder.ts:109-114` で sender を組み立て、popup は tab を持たない) が、sender 形状への暗黙依存を増やすため本 PBI では採らない。再検討トリガー = `ManualRecordMessage` または sender 契約を触る時

## 見積もり
2 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: NN02 の完了が前提 (同一ファイル)。他 PBI とのファイル重複なし
- 非機能要件: 権限・CSP・外部通信の変更なし。通知の表示条件だけが変わる
- privacy: 通知本文はサニタイズ済みページタイトルと理由ラベルのみ (`notificationPolicy.ts:186-197`)。抑制は送信・保存・AI 呼び出しを変えず、収集データも増やさない
- 互換性: `RecordingData` は wire メッセージ型ではなく `buildRecordRequest` が組み立てるパイプライン入力。optional フィールド追加は既存呼び出しを壊さない。本番で `recordType` を設定する箇所は builder のみ (grep で確認済み)
- 既知の限界: `manual` は「エントリ」と「popup 直送 (PII_CONFIRMATION_UI 無効時)」が共用で、`recordType` だけでは完全分離できない。`previewOnly` で最頻経路は消え、残る経路は上記のとおり許容する
- fake の再利用: `recordingExclusionEntries.test.ts:170-182` の `makeAdapters` と `noStepDelay` seam を使い、実時間待ちを入れない

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-18 時点で、NN02 の完了後にずれうる)
```bash
sed -n '100,140p' src/background/pipeline/recordingOutcome.ts    # EXCLUSION_GATE_ERRORS + notifyManualExclusion
sed -n '225,250p' src/background/pipeline/recordingOutcome.ts    # PrivatePageError 分岐のゲート
sed -n '300,320p' src/background/pipeline/recordingOutcome.ts    # FATAL/RETRY 分岐のゲート
sed -n '81,98p' src/background/recordRequestBuilder.ts           # SOURCE_POLICY の 6 surface
sed -n '181,199p' src/background/notificationPolicy.ts           # 通知本文 (固定文言)
sed -n '114,127p' src/background/pipeline/resultBuilder.ts       # 唯一の write point
sed -n '265,285p' src/background/handlers/recordingHandlers.ts   # PREVIEW_RECORD も source 'manual'
sed -n '298,306p' src/background/pipeline/RecordingOrchestrator.ts # preview の previewOnly 付与
sed -n '398,412p' src/background/pipeline/RecordingOrchestrator.ts # preview 短絡と handleStepFailure
sed -n '455,480p' src/popup/recordCurrentPage/recordSession.ts   # 画面内表示 + Record Anyway
sed -n '84,100p' src/popup/recordCurrentPage/previewFlow.ts      # PII UI 有効/無効の分岐
sed -n '595,660p' src/popup/recordCurrentPage/recordSession.ts   # 直送失敗の画面内エラー
sed -n '85,100p' src/background/handlers/entryFrictionHandlers.ts # 失敗通知を outcome policy に委譲
sed -n '200,215p' src/background/queue/offlineQueueProcessor.ts  # offline retry の record 呼び出し
grep -n "MAX_RETRY_COUNT" src/background/queue/offlineNetworkQueue.ts
sed -n '220,230p' src/background/scheduling/alarmRegistry.ts      # 5 分間隔の再試行アラーム
sed -n '160,190p' src/background/pipeline/__tests__/recordingExclusionEntries.test.ts # notifier fake
sed -n '250,395p' src/background/pipeline/__tests__/recordingExclusionEntries.test.ts # 既存の期待値
grep -rn "recordType:" src --include="*.ts" | grep -v __tests__ | grep -v recordRequestBuilder
```

### 実装手順
1. NN02 後の `recordingOutcome.ts` を読み、除外判定の表引きの現在形とラベル解決の所在を確認する (集合や if/else を復活させない)
2. `shouldNotifyExclusion` の単体テストを書き、Red を確認する
3. popup プレビューの private page / domain blocked で通知 0 回を期待する統合テストを書き、現状で Red を確認する
4. `SOURCE_POLICY` に `exclusionNotice` 列を足し、builder で `RecordingData` に materialize する
5. 2 ゲートを predicate 呼び出しに置き換える
6. save / regenerate / offline-retry の 0 回、エントリの 1 回 (既存)、popup 直送の documented residual を緑にする
7. `npm run validate` 全緑、`npm run build` で手動確認できる状態にする

### 落とし穴
- **通知を止めることが除外の黙殺にならないこと**: surface ごとに「誰が説明するか」が違う。(1) popup プレビュー / 直送 = 画面内の理由表示 + Record Anyway (`recordSession.ts:467-477, 642-656`)。(2) エントリ (omnibox / Alt+Shift+Y / context menu) = 独自 UI がなく通知が唯一の説明 (`entryFrictionHandlers.ts:91-96`、context menu は結果を無視)。ここを 0 回にしてはいけない。(3) auto (`valid-visit` / `notification-confirm`) は従来から `recordType: 'auto'` でサイレントで、valid-visit は privacy-confirm カードが説明する (`recordingOutcome.ts:235-238` のコメント)
- **previewOnly の打ち消しを忘れない**: プレビューも source は `manual`。policy の true だけで判定すると popup プレビューの通知が復活する
- **任意アダプタの fallback を消さない**: `notifyManualExclusion` は seam が無いとき `notifyError` に落ちる (`recordingOutcome.ts:127-138`)。抑制は「呼ばない」であって fallback の削除ではない
- **通知以外の期待値を動かさない**: 記録成功可否・AI 呼び出し回数・pending 登録・skip reason は不変。`recordingExclusionEntries.test.ts` の既存 expect を緩めない
- **オフライン再試行の戻り値を変えない**: 通知抑制は outcome の副作用だけ。`offlineQueueProcessor.ts:211` の false (再試行継続) の意味を変えるとジョブの終了条件が変わる

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] predicate の組み合わせ表と `SOURCE_POLICY` の全 6 surface が単体テストで固定される
- [ ] 既存 `recordingExclusionEntries.test.ts` の期待値が無変更で緑 (エントリの通知 1 回)
- [ ] documented residual (popup 直送) がテストで固定され、許容理由がコメントに残る
- [ ] 記録結果・保存・AI 送信・再試行条件の挙動変更なし
- [ ] ドキュメント更新: CHANGELOG [Unreleased]。check-docs-chars 緑
- [ ] npm run validate 緑
- [ ] コードレビュー完了
