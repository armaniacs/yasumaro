# 台帳: 大局的コード改善 round5 (2026-12-18)

2026-12-18 の大局的コード改善 (holistic-code-improvement) で確定した改善テーマの診断台帳。レビュー報告書全文はレビュー対話内 (リポジトリ外)。

## 診断方法と根拠

- 直近リリース (v6.9.87 = PBI 2026-12-09-01〜06) が持ち込んだ構造を差分スコープとして、4 観点 (DRY / SoC・境界 / 拡張性 / 堅牢性) を並列のサブエージェントで調査し、統合側が全 file:line を実コードで再検証した。サブエージェントの誤記は 0 件。1 件は対象ファイルが差分レンジ外である旨の自己申告があり、調査対象から除外した。
- round4 (2026-12-05、11 PBI) と archloop round (2026-12-06、5 PBI) の完了領域、および裁定済みの様子見 (sqliteHistoryModel / settingsExportImport の分割、chrome API リトライ統一、期間計算、リトライ回数の定数統一、パスワード確認フロー) は再指摘していない。
- 地図: 非テスト 799 ファイル / 約 13.9 万行、テスト 1,377 ファイル / 約 30.5 万行 (比率 2.2:1)。
- 検証で問題なしと確認できた領域: 層の責務違反ゼロ (dashboard から background の新規辺なし、offscreen 差分なし、notificationPolicy の純データ表 + 単一 write point 流儀は維持)、サマリ期間計算は単一 owner、リトライ状態は週/月の単一キー上書きで無制限成長なし、カウンタ更新は期間別 Mutex + SettingsRepository の CAS マージで直列化、暗号化の fail-closed は維持。
- 診断の主眼: 既存の「宣言と実装の乖離」は round4 でほぼ解消した。残る主峰は **新しく足した 1 本の機能が、既存の継ぎ目 (gate 表・結果契約・surface 区分) に乗らず、判定と語彙を呼び出し側に複製している** こと。

## 改善テーマ (5 件)

### テーマ1: 除外判定の「コード → UX 属性」が gate 表の外に三重化し、既に実ドリフトがある

- 発行元 `src/utils/recordingGateTable.ts:18-21` は `error?: string` としか型付けず、`:30` `DOMAIN_BLOCKED` / `:52` `DOMAIN_NOT_TRUSTED` / `:90,97,102` `PRIVATE_PAGE_DETECTED` を裸の文字列で返す。
- 並行する集合が 2 つ (`src/background/handlers/recordingHandlers.ts:87-91` `FORCE_OFFERABLE_ERRORS` 3 値、`src/background/pipeline/recordingOutcome.ts:104-107` `EXCLUSION_GATE_ERRORS` 2 値)、ラベル解決は非網羅 if/else (`:114-119`、else が `DOMAIN_NOT_TRUSTED` 固定)。
- 既存の実害: VALID_VISIT の信頼ドメイン拒否は `src/utils/captureOutcome.ts:39-45` が `DOMAIN_NOT_TRUSTED` をそのまま永続化し、`src/dashboard/captureFailureReasons.ts:45-67` の表に無いため「unlisted (内部エラー扱い)」で表示される。
- 新コード 1 つで必須 8 箇所 + 任意 4 箇所。うち 2 箇所 (集合追加・ラベル if) は型でもテストでも検出できない。

### テーマ2: レビューサマリ結果契約が dashboard で再定義され、3 つの表が型防護の外にある

- 型 owner は `src/messaging/types.ts:332-346` (8 値 union) と `:375` `ResponseForType<'GENERATE_REVIEW_SUMMARY'>`。`reason` が必須なので `generated: boolean` は判別子の重複。
- dashboard は `src/dashboard/reviewSummaryHandler.ts:27-36` `KNOWN_REASONS` (手書き Set)、`:39-66` `REASON_MESSAGES` (型が網羅強制)、`:69` `ERROR_REASONS` (手書き Set)、`:85-97` で `ResponseForType` を捨てて手書き形にキャスト。
- 兄弟 gateway は `ResponseForType` を使用 (`src/messaging/regenerateSummaryGateway.ts:29`)。この 1 箇所だけ流儀から外れている。
- 新 reason 追加時、`KNOWN_REASONS` を忘れると「一律 no-history」が再発、`ERROR_REASONS` を忘れると失敗が info 表示。3 表を参照するテストは 0 件。

### テーマ3: 週次ダイジェストの再試行上限が高コスト処理の後段にあり、「諦めた」を表現できない

- 上限判定 (`src/background/reviewSummaryGenerator.ts:438-444`) は 1 万行クエリ (`:411`) と全件 join (`:427-430`) の後。加算は AI 応答失敗のみ (`:455-456`) で、`downloadMarkdown` 失敗 (`:478-498`) とマーカー書込失敗は数えない。
- バッチの停止条件は完了マーカーだけ (`src/background/scheduling/digestBatchAlarm.ts:176-179`)。`publishDigest` は `generated` しか見ない (`:247`)。
- 結果、上限到達後も期間が変わるまで 5 分 tick ごとに「1 万行クエリ 2 回 + 全件再 fold + 約 1 万 id の checkpoint 書込 + WARN ログ 1 件」が続く。ログは `src/utils/logger/storageAdapter.ts:36-44` が 500 件配列全体を read/write するため、storage 書込も毎 tick 発生する。週あたり最大約 2,000 tick。
- `download-failed` 経路は上限が無く、従量課金 AI が 5 分間隔で無期限に呼ばれる。
- 併せて `:411` の `limit: 10000` はリテラル、`digestBatchAlarm.ts:190` は `MAX_QUERY_ROWS` 参照。同じ週を読む 2 経路で上限の出所が違う。

### テーマ4: 除外通知の宛先を `recordType === 'manual'` で代用しているため、popup で二重・誤案内になる

- `src/background/pipeline/recordingOutcome.ts:239-245` と `:310-314` の 2 ゲートが `recordType === 'manual'` で通知を出す。しかし `src/background/recordRequestBuilder.ts:80-95` は `manual` / `save` / `offline-retry` / `regenerate` をすべて `manual` にする。
- popup のプレビューは `src/background/pipeline/RecordingOrchestrator.ts:204,302,405` を通り同じ `decideStepOutcome` に落ちる。popup 側は `src/popup/recordCurrentPage/recordSession.ts:464-476` でインライン表示 + Record Anyway に差し替える。
- 実害: すでに開いている popup を開けという OS 通知が画面内エラーと二重に出る。オフライン再試行では最大 3 回通知される。

### テーマ5: 月次 alarm の arm 仕様が二重管理で、宣言と実装が乖離

- 同一手順のコピー: `src/background/scheduling/alarmRegistry.ts:190-191` (install) と `:243-244` (run の finally)。`getNextMonthFirstDayAt(9, 0)` のリテラルも 3 箇所 (`:185,191,244`)。
- re-arm は有効判定 (`:179-183`) を通らないため、無効化後も毎月 1 回空振りの起床が残る。
- 同じ `install` フックが週次・月次 2 行に付き (`:229,234`)、`installAll` (`:301-313`) は重複排除しない。この二重は 2026-10-03 から既存。
- `src/background/reviewSummaryGenerator.ts:531-533` は「生成器と alarm の再予約が同じ 'YYYY-MM' を導出する」と主張するが、alarm は `buildCompletedMonthPeriod` を import していない (事実誤認のコメント)。

## RICE 採点 (全 6 件)

RICE スコア = (Reach × Impact × Confidence) / Effort(SP)。全候補を同じ基準で相対比較。Reach は今後 1 年の保守関与頻度 (相対 1-10)、Impact は 3=実害解消 / 2=大きい / 1=中 / 0.5=小。

| NN | PBI | 元テーマ | R | I | C | E | スコア | 種別 |
|---|---|---|---:|---:|---:|---:|---:|---|
| 01 | encrypt-export-predicate | 様子見から昇格 | 5 | 2 | 1.0 | 1 | 10.00 | 🔧 |
| 02 | exclusion-code-ssot | テーマ1 | 7 | 3 | 1.0 | 3 | 7.00 | 🔧 |
| 03 | digest-retry-stop-contract | テーマ3 | 8 | 3 | 0.8 | 3 | 6.40 | 🔧 |
| 04 | review-summary-result-contract | テーマ2 | 6 | 2 | 1.0 | 2 | 6.00 | 🔧 |
| 05 | exclusion-notice-surface | テーマ4 | 5 | 2 | 1.0 | 2 | 5.00 | 🔧 |
| 06 | monthly-alarm-arm | テーマ5 | 4 | 1 | 1.0 | 1 | 4.00 | 🔧 |

- 01 が最高なのは Effort 1 に対する Impact 2 (平文エクスポート事故クラスの再発防止) のため。値の大きさではなく「1 SP で恒久的に効く」ことを評価した。
- 03 の Confidence 0.8 は「give-up を結果契約に足すかバッチ側の事前検査で止めるか」の設計判断が残るため。実装ではバッチ側の事前検査を採り、wire 契約は変えない (変更範囲を最小に保つ)。
- 04 は 03 と独立だが、03 が wire 契約を変えないと決めたため依存なし。

## 実行順と逸脱理由

RICE 降順のまま。逸脱なし。

- NN05 は NN02 と同じ `src/background/pipeline/recordingOutcome.ts` を書き換えるため、NN02 の後 (直列)。
- NN06 は `src/background/reviewSummaryGenerator.ts` のコメント 1 箇所だけを触るが、NN03 が同ファイルの本体を書き換えるため、NN06 を NN03 より前に置いた。
- NN01 と NN06、NN02 と NN03 と NN04 は触るファイルが互いに重ならない。

## 依存マップとバッチ計画

```
バッチ1 (並列2): NN01 (暗号化述語) + NN06 (月次 alarm)
バッチ2 (並列3): NN02 (除外コード SSOT) + NN03 (再試行停止契約) + NN04 (結果契約)
バッチ3 (直列1): NN05 (通知 surface)   <- NN02 の recordingOutcome 書き換えに依存
```

- バッチ内境界: 型検査 → lint → 変更領域のテスト (PBI 毎に parity/golden を含む)。
- 最終ゲート: `npm run validate` 全緑 + `npm run build` + `node scripts/check-docs-chars.mjs` 0 違反。
- コミットは PBI 毎。`git add` は対象ファイルを個別に指定する。

## 様子見リスト (本ラウンドでは PBI 化しない)

- サマリ期間種別の 3 値化 (`src/background/reviewSummaryGenerator.ts` の `kind === 'week'` else 倒れ 9 箇所): 3 種目追加で最低 20 箇所・11 ファイル。再検討トリガー = daily/quarterly の要件が承認された時、または当該領域の文言・filename を触る時。その時は全面 table 化の前に `assertNever` で網羅 switch 化だけを先に入れる。
- `notifyExclusionBlocked?` の任意アダプタ (`src/background/pipeline/recordingOutcome.ts:58-65,127-138`): 本番実装 1 つと fake 8 つが省略するためだけの継ぎ目。再検討トリガー = 次に `OutcomeNotifier` を触る時。fake を埋めて必須メソッド化する方が安い。
- `getNextMondayAt` の `|| 7` 非対称 (`src/background/scheduling/alarmRegistry.ts:195-204`): 月曜 08:00 時点で翌週になる既存挙動。週次は 5 分 tick のバッチが補完するため実害小。再検討トリガー = 週次 alarm の時刻仕様を変える時。

## 検証中に見つけた未解決事象 (次ラウンドの候補)

- マスターパスワード設定の E2E がまれに reencrypt abort で落ちる: PR #267 の初回 CI で `testDir/e2e/master-password-forgot-recovery.spec.ts` が `masterPasswordReencryptAborted` (`Could not decrypt obsidian_api_key`) により 1 件失敗し、同ジョブ再実行は全緑だった。本ラウンドの変更は当該経路に触れていない (`src/dashboard/masterPassword.ts` の変更はエクスポート時暗号化チェックボックスの表示述語のみ)。ローカルでは headless で拡張機能の service worker が起動せず当該 spec が fixme スキップになるため再現できていない。再検討トリガー = 同じ spec が再度 CI で落ちた時、または匿名 KEK の生成 (`getOrCreateEncryptionKey`) と設定マイグレーションの同時実行に触る時。その時は「平文シード + 設定有効化」で abort しうる経路 (既存 ciphertext が previous/next のどちらの KEK でも復号できない状態) を fake ストレージで再現するところから始める。
  - 2026-12-19 更新: 再検討トリガーに該当 (PR #275 の CI で同型の失敗が発生し、PR #276 の CI でも再現)。原因は `getOrCreateAnonymousSecretKey` の `Mutex` がコンテキスト単位で、設定画面と Service Worker が別々に匿名 salt + secret を生成し、後勝ちの storage と別の KEK で暗号化した API キーが `ReencryptionAbortedError` になっていたこと。Web Locks による初回生成の排他を PBI 2026-12-19-01 (`dev-docs/archived/pbi/2026-12-19-01-fix-anonymous-kek-cross-context-race.md`) として実装し、回帰テストを追加した。

## 成果物

- PBI 6 件: dev-docs/archived/pbi/2026-12-18-01-refactor-encrypt-export-predicate.md 〜 dev-docs/archived/pbi/2026-12-18-06-refactor-monthly-alarm-arm.md (全て完了・アーカイブ済み)
- 本台帳と pbi/00-INDEX.md の round5 セクション
- 実装 PR: #267 (batch1 = 01+06 並列、batch2 = 02+03+04 並列、batch3 = 05 直列。最終ゲートは validate 20029 tests + build 緑)
