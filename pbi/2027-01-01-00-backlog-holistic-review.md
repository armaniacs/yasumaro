# 台帳: 大局的コード改善 round6 (2027-01-01)

2027-01-01 の大局的コード改善 (holistic-code-improvement) で確定した改善テーマの診断台帳。レビュー報告書全文はレビュー対話内 (リポジトリ外)。

## 診断方法と根拠

- 対象: `/Users/yaar/Playground/yasumaro` のコードベース全体。直近の round4 (2026-12-05)・round5 (2026-12-18)・archloop round (2026-12-06) で完了したテーマと、裁定済みの様子見は再指摘しない差分スコープで確認した。
- 観点: DRY、SoC (モジュール設計)、拡張性、堅牢性・セキュリティ・リソース。
- 確認方法: 主要モジュールの直接購読、`dev-docs/ARCHITECTURE_MAP.md` / `dev-docs/LAYERS.md` の照合、`rg` による重複・呼び出し元・失敗経路の裏取り、既存テストの pin 確認。すべての file:line は実コードで再確認済み。
- 環境: branch `main`、HEAD `c3fc377f6`、作業開始時点でクリーン。検証コマンドは `npm run validate` / `npm run type-check` / `npm run lint` / `npm test` / `npm run build`、PBI 台帳は `pbi/`、アーカイブ先は `dev-docs/archived/pbi/`。
- 確認点の扱い: 本実行は継続セッションで自律的に最後まで閉じるため、候補リストと RICE 採点はこの台帳に記録し、ユーザーへの追加確認を待たずに着手した。判断の根拠と採点は下記に残す。

## 強み (確認できた良好な状態)

- レイヤー境界が機械検査されており、background から dashboard への新規 runtime import は検出される。dashboard のリマインダー集計と background の候補 provider が別実装なのも、層ルールを守るための既知の設計判断である。
- ストレージの重要更新は `withOptimisticLock()` / `StorageTransaction` を通る規律が保たれ、移行処理も Port 注入でテスト可能になっている。
- 削除・設定・移行の失敗を観測可能にするログ整備が進んでおり、空 catch の放置は少ない。
- PBI 台帳・アーカイブ・PBI ごとの回帰テストが充実しており、リファクタ時の parity pin が作りやすい。

## 改善テーマ TOP 5

### テーマ1: 任意機能のセッションストレージ失敗が記録本体へ伝播する [影響度: 高 | 難易度: 低]

- 背景と影響: ナビゲーション軌跡の `writeMap` は `chrome.storage.session.set` の失敗をそのまま投げ、`recordingHandlers.ts` が本体の `recordVisit` より前に await する。軌跡の保存失敗で VALID_VISIT の記録処理自体が止まりうる。`clearAllNavTrail` も fire-and-forget で未処理 rejection になりうる。読み取り側 (`readMap`) は既に失敗を握って空マップを返しており、非対称。
- 該当箇所: `src/background/navTrail/navTrailTracker.ts:51-66`、`:161-165`、`:192`、`src/background/handlers/recordingHandlers.ts:116-117`、`src/background/service-worker.ts:577`
- 改善案: 書き込み・削除の失敗を tracker 内で隔離して警告ログを出し、`onTabUrlChanged` / `onTabRemoved` / `clearAllNavTrail` を失敗で reject させない。失敗注入の回帰テストを追加する。

### テーマ2: 未使用の URL 検証実装が SSRF ルールを二重化している [影響度: 中 | 難易度: 低]

- 背景と影響: `recordingValidator.isValidFetchUrl` は本番呼び出しが 0 件で、テストだけが参照している。SSRF 判定は `utils/ssrfGuard.ts` の `validateUrl` が既に所有しており、`.local` / `.internal` の扱いなど細部も一致しない。使われない複製が残ると、将来の URL 検証変更で片方だけ更新される誤解を生む。
- 該当箇所: `src/background/recording/recordingValidator.ts:72-96`、`src/utils/ssrfGuard.ts:183`、`src/background/__tests__/recordingPipeline-impl.test.ts:262,302-365`、`src/background/__tests__/recordingPipeline-coverage.test.ts:3`
- 改善案: `isValidFetchUrl` と不要な import・テスト参照を削除し、`recordingValidator` は切り詰め責務だけに絞る。切り詰めの既存テストと SSRF テストは維持する。

### テーマ3: CSV/TSV の数式無効化ルールが二重実装で、コメントが複製を認めている [影響度: 中 | 難易度: 低]

- 背景と影響: CWE-1236 の先頭文字無効化が `escapeTsvField` と `escapeCsv` に別々にあり、トリガー集合も CSV だけ先頭タブ・CR を含む。現状は意図的な差としてテストで固定されているが、規則の所有者が 2 つあるため、将来のトリガー追加や修正が片方に漏れるリスクがある。
- 該当箇所: `src/dashboard/utils/auditLogTsv.ts:18-30`、`src/dashboard/exportLogsService.ts:134-149`
- 改善案: 形式別トリガーと先頭 `'` 付与を共通ヘルパーに集約し、各 caller は形式を指定して呼ぶ。引用符付けの形式差と既存の出力文字列は維持し、共通ヘルパーのテストで差を pin する。

### テーマ4: プロバイダー origin の grandfather 移行が同一骨格を 2 つ持つ [影響度: 中 | 難易度: 低]

- 背景と影響: loopback と custom の 2 つの移行が、done key の確認、Port 取得、`StorageTransaction.withLock('settings')`、`CONFIRMED_PROVIDER_ORIGINS` のコピー、既存 origin の重複判定、seeded 件数、done key 書き込みを複製している。差分は候補 URL の取得元と採用条件だけだが、骨格を直すときに片方だけ漏れる構造になっている。
- 該当箇所: `src/utils/storage/providerLoopbackMigration.ts:40-90`、`:106-148`
- 改善案: 共通骨格を内部ヘルパーに抽出し、差分 (DEFAULT_SETTINGS フォールバック、ループバック判定、未承認判定) を predicate/callback として注入する。公開関数名・done key 名・戻り値・ストレージ形式は不変にする。

### テーマ5: リマインダーのしきい値・上限・日次ゲートが層ごとに複製されている [影響度: 中 | 難易度: 中]

- 背景と影響: `UNREAD_SCROLL_RATIO = 0.9` と `REMINDER_MAX_CANDIDATES = 3` が dashboard と background に別名で重複し、テストで parity を pin している。日次ゲート `lastFiredDay === today` は dashboard、neutral の通知選択、background alarm の 3 箇所にあり、コメントで「dashboard 側の複製」と明記している。層ルール上 dashboard へ戻せないため、中立層に置くのが自然な共有先になる。
- 該当箇所: `src/dashboard/sessionTimelineAggregate.ts:47-50,100-120`、`src/background/scheduling/sessionReminderCandidates.ts:39-45,66-107`、`src/utils/sessionReminder/reminderNotify.ts:55-58`、`src/background/scheduling/sessionReminderAlarms.ts:160`
- 改善案: `src/utils/sessionReminder/reminderPolicy.ts` を新設し、しきい値・候補上限・日次ゲート関数を単一所有にする。既存の export 名と候補の並び順・型は互換エイリアスで維持する。

## RICE 採点 (全 5 件)

RICE スコア = (Reach × Impact × Confidence) / Effort(SP)。全候補を同じ基準で相対比較。Reach は今後 1 年の保守関与頻度 (相対 1-10)、Impact は 3=実害解消 / 2=大きい / 1=中 / 0.5=小。

| NN | PBI | 元テーマ | R | I | C | E | スコア | 種別 |
|---|---|---|---:|---:|---:|---:|---:|---|
| 01 | nav-trail-storage-failure-isolation | テーマ1 | 4 | 3 | 1.0 | 2 | 6.00 | fix |
| 02 | remove-dead-fetch-url-validator | テーマ2 | 4 | 1 | 1.0 | 1 | 4.00 | refactor |
| 03 | spreadsheet-formula-escape-ssot | テーマ3 | 4 | 1 | 1.0 | 1 | 4.00 | refactor |
| 04 | provider-migration-dedup | テーマ4 | 3 | 1 | 1.0 | 1 | 3.00 | refactor |
| 05 | reminder-policy-ssot | テーマ5 | 5 | 1 | 1.0 | 2 | 2.50 | refactor |

- 01 は RICE の Impact=3 (実害解消) を評価した。Effort 2 は回帰テストを 2 スイートに足すため。
- 02 と 03 は同点 4.00。リスク軽減効果 (SSRF 判定の重複解消) を優先して 02 を先にした。
- 05 は Reach=5 だが Effort 2 のため最下位。独立しており他 PBI の前提にならない。

## 実行順と逸脱理由

RICE 降順のまま。逸脱なし。全 5 件は触るファイル群が互いに重ならないため同一バッチで並列実行できるが、各件が小さいため統合側で順に実装し、バッチ境界で検証する。

## 依存マップとバッチ計画

```
バッチ1 (ファイル排他・並列可):
  NN01 nav-trail-tracker + recordingHandlers テスト
  NN02 recordingValidator + recordingPipeline テスト
  NN03 auditLogTsv / exportLogsService / 新 spreadsheet helper
  NN04 providerLoopbackMigration
  NN05 sessionTimelineAggregate / sessionReminderCandidates / reminderNotify / sessionReminderAlarms
```

- 共通ファイル: INDEX・台帳・CHANGELOG は統合側がバッチ境界で編集する。
- バッチ内境界: `type-check`、`lint`、各 PBI の対象テスト。
- 最終ゲート: `npm run validate` 全緑 + `npm run build` 緑 + `node scripts/check-docs-chars.mjs` 0 違反。

## 様子見リスト (本ラウンドでは PBI 化しない)

- セッションストレージの境界分散: `chrome.storage.session` の直接参照が約 26 ファイル 92 箇所にあり、失敗時の扱いも「握って空」「投げる」「ログして続行」が混在する。再検討トリガー = 新しいセッションストレージ所有者を追加する時、またはクォータ・コンテキスト間競合の不具合が出た時。その時は単一の bounded session-storage ポートを設計し、既存モジュールを段階移行する。
- 表示ロケールの完全統一: `revisitInsightsPanel.ts` の no-arg `toLocaleDateString()`、`connectionTests.ts:510` の `'ja-JP'`、`sessionTimelinePanel.ts:191` の `undefined` などが残る。`localeUtils.ts` は既存表示の byte 等価を保つため `undefined` を維持する設計で、正規化は表示文字列を変える。再検討トリガー = 表示ロケールの正規化が仕様として承認された時。その時は変更対象の画面ごとに golden を更新して意図的な表示変更として行う。
- dashboard の日時フォーマッタ (`sqliteHistoryPanelView.formatDate` など) の `localeUtils` への統合: 上記ロケール正規化と同じ前提が揃った時に再評価する。

## 成果物

- PBI 5 件: `pbi/2027-01-01-01` から `pbi/2027-01-01-05`
- 本台帳と `pbi/00-INDEX.md` の round6 セクション
