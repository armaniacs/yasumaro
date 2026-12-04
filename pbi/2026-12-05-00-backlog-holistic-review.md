# 台帳: 大局的コードレビュー round4 (2026-12-05)

2026-12-05 の大局的コードレビュー (holistic-code-review) で確定した改善テーマの診断台帳。報告書全文はレビュー対話内 (リポジトリ外)。

## 診断方法と根拠

- 観点ごとに 4 つのサブエージェント (DRY / SoC・境界 / 拡張性 / 堅牢性) で並列調査し、全テーマの file:line 証拠を統合側が実コードで再検証済み (サブエージェントの誤記 2 件を訂正: staging 双子の所在は `src/offscreen/opfsWorker/` 配下、MessageRouter validator は 17 呼び出し / 17 distinct 型 ― grep の 18 件ヒットには private メソッド定義が含まれる)。
- round3 (17 PBI、2026-12-03 マージ) の実装済み領域と対象外裁定済み領域 (日付整形散在、MessageRouter の `message: any`、crypto 空 catch 等) は除外。
- 地図: 非テスト 789 ファイル / 約 13.7 万行、テスト 1,356 ファイル / 約 29.9 万行 (比率 2.2:1)。
- 検証で問題なしと確認できた領域: composition root (service-worker.ts)、recordSession.ts、trustSettings.ts、sqliteHistoryModel reducer、validators.ts、SettingsRepository 統制、providerCatalog 三角形 (CSP/manifest 派生は実装済み)。無制限成長のデータ構造ゼロ、過剰抽象化ほぼゼロ。
- 診断の主眼: round3 でコードの重複は大きく減った。残る主峰は「宣言 (docs/コメント) と実装・検査の乖離」。

## RICE 採点 (全 11 件)

RICEスコア = (Reach × Impact × Confidence) / Effort(SP)。全候補を同じ基準で相対比較。

| NN | PBI | 元テーマ | R | I | C | E | スコア | 種別 |
|---|---|---|---:|---:|---:|---:|---:|---|
| 01 | messagerouter-validator-pin | テーマ3 前半 | 3 | 2 | 0.8 | 3 | 1.60 | 🔧 |
| 02 | raw-keys-audit-alias-detection | テーマ3 後半 | 2 | 1.5 | 0.8 | 2 | 1.20 | 🔧 |
| 03 | webhook-export-neutral-layer | テーマ1a | 3 | 2 | 0.8 | 5 | 0.96 | 🔧 |
| 04 | dashboard-background-layer-gate | テーマ1b | 3 | 1.5 | 0.8 | 3 | 1.20 | 🔧 |
| 05 | dead-url-path-helpers | Quick Win | 2 | 0.5 | 1.0 | 1 | 1.00 | 🔧 |
| 06 | settings-export-classification-ssot | テーマ2a | 3 | 2 | 0.8 | 5 | 0.96 | 🔧 |
| 07 | provider-addition-surface | テーマ2b | 2 | 1.5 | 0.8 | 3 | 0.80 | 🔧 |
| 08 | staging-registry-factory | テーマ4 | 2 | 2 | 0.8 | 5 | 0.64 | 🔧 |
| 09 | sqlite-result-vocabulary-home | Quick Win | 2 | 0.5 | 0.8 | 2 | 0.40 | 🔧 |
| 10 | concurrency-tier-registry | テーマ5 | 2 | 1.5 | 0.5 | 5 | 0.30 | 🔧 |
| 11 | panel-micro-infra | Quick Win | 2 | 0.5 | 0.8 | 3 | 0.27 | 🔧 |

採点の要点:
- 01 が最高スコア: 過去 2 件の同型事故 (GENERATE_REVIEW_SUMMARY / LOG_FORWARD の validator 未登録通過) を機械的に止め、難易度が低い (pin 1 本 + fail-closed 化)。
- 04 はスコア 1.20 だが 03 に依存 (ゲートを先に入れると既存逸脱で CI が落ちる) するため着手順は 03 の後。
- 05 は Impact 小だが Effort 1 で Confidence 1.0 (本番呼び出しゼロを実証済み) の Quick Win。
- 10 は Confidence 0.5: 構造の実害が prospective (次の鍵追加時) であるため。

## 依存関係と推奨実装順

- 03 (webhookExport 中立化) → 04 (dashboard→background ゲート): 同一領域。ゲートの初期許可リストは 03 の移設結果を見て決める。
- 02 (audit pin alias 強化) と 10 (tier 表) は同一テストファイル (raw-owned-keys-audit-pin.test.ts) を触りうるため、同時実装なら 02 を先に。
- 06 と 07 は設定/プロバイダの配線領域でファイルの重複が一部ある (settingsExportImport.ts) が、変更箇所は非重複のため並列可。
- バッチ並列の目安: [01, 02, 05, 09, 11] → [03] → [04, 06, 07] → [08, 10]。各バッチ境界で validate ゲート。
- 最終ゲート: `npm run validate` 全緑 + `node scripts/check-docs-chars.mjs` 0 違反。

## 様子見リスト (本レビューで判断し PBI 化しない)

- `sqliteHistoryModel.ts` (1,373 行) と `settingsExportImport.ts` (956 行) の分割候補: 変更理由の内訳は特定済み (Model 内に reducer/persist scheduler/pending/collection recall/fetch+cache/mutations、exportImport 内に形式契約/crypto envelope/署名/import 経路)。ただし round3 で手が入ったばかりで凝集も高く、次の「フィルタ軸追加」「export 形式変更」の Change が来た時に分割を再評価する。
- chrome API 向けリトライ/タイムアウトの統一: `SessionAlarmService.ts:27-28` の手書きループ (合計 300ms) と各キューの定数割れ (offlineNetworkQueue MAX_RETRY_COUNT=3 / pendingChromeStorageQueue maxRetryCount=5) は実在するが、HTTP 側の `decideRetryAndBackoff` (fetch.ts:477) 統一前の HTTP コードと同じ「サイトごと再発明」状態で、次に触るサイトが現れた時に統一するのが妥当。

## 成果物

- PBI 11 件: pbi/2026-12-05-01-fix-messagerouter-validator-pin.md 〜 pbi/2026-12-05-11-refactor-panel-micro-infra.md
- 本台帳と pbi/00-INDEX.md の round4 セクション
