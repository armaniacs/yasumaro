# PBI Index

`pbi/` 配下のPBI実装状況一覧。新規PBI作成時・実装完了時はこの表を更新すること。

**`pbi/` には未完了のPBIだけを置く。** 完了したものは `dev-docs/archived/pbi/` へ移動し、
このINDEXの表からは削除して「アーカイブ履歴」に1行残す。

凡例: ⬜ 未着手 / 🔶 部分実装（一部基準のみ満たす）
難易度: 🟢低（1pt目安） / 🟡中（2pt目安） / 🔴高（3pt以上目安） ― 各PBI内「見積もり」セクションのポイントに基づく
副作用: 🔴あり（既存機能・既存ユーザーに実害の可能性） / 🟡軽微（コスト増や要検証点はあるが致命的でない） / 🟢なし（安全に対処可能）
種別: ✨機能追加（feat、ユーザーに見える新機能） / 🔧非機能追加（fix/refactor、バグ修正・内部改善・性能改善など機能追加を伴わないもの）

---

## 進行中 ⬜ 未着手 / 🔶 部分実装

### 2027-01-01 大局的コード改善 round7 (9件) ― ⬜ 未着手 🔧非機能追加

v6.11.1 後のコードベース全体を DRY / SoC / 拡張性 / 堅牢性の 4 観点で再レビューし、RICE 順に 9 件を起票した。台帳は [2027-01-01-00-backlog-holistic-review-b.md](2027-01-01-00-backlog-holistic-review-b.md)。全 9 件は依存なし・ファイル非重複で、3 波並列で実装する。

| NN | PBI | 種別 | RICE | SP | 難易度 | 副作用 |
|---|---|---|---:|---:|---|---|
| 22 | [HMAC 系シークレットのクロスコンテキスト排他](2027-01-01-22-fix-hmac-secret-cross-context-init.md) | fix | 6.00 | 2 | 🟡 | 🟢 |
| 23 | [navTrail 同意 watcher の SSOT 化](2027-01-01-23-fix-nav-trail-consent-ssot.md) | fix | 4.80 | 1 | 🟢 | 🟢 |
| 24 | [purge 検証規則の単一実装化](2027-01-01-24-refactor-purge-validation-ssot.md) | refactor | 4.00 | 2 | 🟡 | 🟢 |
| 25 | [内蔵 AI 可用性ポリシーの共通化](2027-01-01-25-refactor-built-in-ai-policy-ssot.md) | refactor | 4.00 | 1 | 🟢 | 🟢 |
| 26 | [ストレージキー生リテラルの SSOT 化](2027-01-01-26-refactor-storage-key-literal-ssot.md) | refactor | 4.00 | 1 | 🟢 | 🟢 |
| 27 | [クレンジング境界の hoist と層ゲート](2027-01-01-27-refactor-cleansing-offscreen-boundary.md) | refactor | 3.00 | 2 | 🟡 | 🟢 |
| 28 | [記録条件デフォルト値の SSOT 統一](2027-01-01-28-refactor-recording-defaults-ssot.md) | refactor | 3.00 | 1 | 🟢 | 🟢 |
| 29 | [validators から SQLite schema 検証を分離](2027-01-01-29-refactor-validators-sqlite-schema-split.md) | refactor | 2.00 | 2 | 🟡 | 🟢 |
| 30 | [researchSessionsPanel の actions 分離](2027-01-01-30-refactor-research-sessions-panel-actions.md) | refactor | 0.50 | 2 | 🟡 | 🟢 |

### 2026-12-22 v6.10.0 リリース前提 PBI (12件) ― ⬜ 未着手 / 🔶 部分実装 🔧非機能追加

v6.10.0 は stable の v6.8.21 から 2305 コミット後の大きなリリース。v6.10 を新 stable とし support/6.10 を切る方針 (support/6.8 は EOL、main は 6.11 系)。親 PBI [2026-12-20-02](2026-12-20-02-chore-release-6-10-0-prep.md) の最終ゲートの前提条件を A 方針 / B 互換性と品質 / C 公開物 / D 実行とリリース後に分けて起票した。残りの着手順: 02 → 04〜12 は並行 → 13〜16 (14 は 04 の結果待ち) → 17 → 親 PBI → 18 / 03。01・08・09・10・12 は 2027-01-01 に完了・アーカイブ済み。03 と 17 は主要部分を実施済みで、残りは将来日付 (EOL 当日) と人手レビュー。

| NN | PBI | SP | 難易度 | 副作用 |
|---|---|---:|---|---|
| 02 | [Go/No-Go 判定基準と blocker 台帳](2026-12-22-02-chore-go-no-go-criteria.md) | 2 | 🟢 | 🟢 |
| 🔶 03 | [support/6.8 の EOL 告知](2026-12-22-03-chore-support-6-8-eol-notice.md) | 1 | 🟢 | 🟢 |
| 04 | [6.8.21 から 6.10.0 への直接アップグレード検証](2026-12-22-04-test-direct-upgrade-6-8-21-to-6-10-0.md) | 3 | 🟡 | 🟢 |
| 06 | [issue #160 Firefox の Obsidian HTTPS 接続](2026-12-22-06-fix-issue-160-firefox-obsidian-https.md) | 2 | 🟡 | 🟢 |
| 07 | [Chrome / Edge 実機 smoke の環境整備](2026-12-22-07-test-chrome-edge-smoke-environment.md) | 3 | 🟡 | 🟢 |
| 11 | [アクセシビリティと i18n の最終確認](2026-12-22-11-test-a11y-i18n-final-check.md) | 3 | 🟡 | 🟡 |
| 13 | [v6.10.0 リリースノート](2026-12-22-13-docs-v6-10-0-release-notes.md) | 2 | 🟢 | 🟢 |
| 14 | [6.8 系からの移行ガイド](2026-12-22-14-docs-migration-guide-from-6-8.md) | 3 | 🟢 | 🟢 |
| 15 | [ストア掲載情報の更新](2026-12-22-15-docs-store-listings-6-10.md) | 3 | 🟡 | 🟢 |
| 16 | [公開サイトと告知ブログ](2026-12-22-16-docs-site-and-blog-6-10.md) | 3 | 🟢 | 🟢 |
| 🔶 17 | [hotfix とロールバックの手順書](2026-12-22-17-docs-hotfix-rollback-runbook.md) | 3 | 🟡 | 🟢 |
| 18 | [v6.10.0 リリース後の作業](2026-12-22-18-chore-post-release-6-10-0.md) | 3 | 🟡 | 🟡 |

### 2026-12-20 v6.10.0 リリース準備 (1件) ― 🔶 部分実装 (コードフリーズ宣言・v6.9.88 リリース完了、v6.10.0 最終ゲート待ち) 🔧非機能追加

変更量が増えたため、2026-12-20 から v6.10.0 のリリースまで新機能の追加を凍結し、安定化とリリース準備を進める。2026-12-20 に `6.9.88` へ版上げし、タグ・GitHub Release・3 ストア提出まで完了 (コードフリーズは v6.10.0 まで継続)。凍結の正本は [docs/RELEASE_POLICY.md](../docs/RELEASE_POLICY.md)。

| NN | PBI | 種別 | SP | 難易度 | 副作用 |
|---|---|---|---:|---|---|
| 02 | [v6.10.0 リリース準備とコードフリーズの運用](2026-12-20-02-chore-release-6-10-0-prep.md) | 🔧非機能追加 | 2 | 🟡 | 🟢 |

### 2026-12-09 利用者向けドキュメント刷新で見つかった不具合と未確認事項 (7件) ― 🔶 部分実装 (01〜06完了・アーカイブ済み、07は実機確認待ち) 🔧非機能追加

文書をコードと照合して見つけた不具合の修正と、未確認点の確認。表の順が推奨着手順。02 → 03 は同じファイルを触るため直列。01 の既定値は暗号化オン、06 は除外に当たれば記録せず通知する方針で確定。07 は修正後に実施する。

| NN | PBI | SP | 難易度 | 副作用 |
|---|---|---:|---|---|
| ~~01~~ | [エクスポート時に暗号化の反映](../dev-docs/archived/pbi/2026-12-09-01-fix-encrypt-on-export-wiring.md) | 2 | 🟡 | 🔴 |
| ~~02~~ | [月次サマリの対象期間](../dev-docs/archived/pbi/2026-12-09-02-fix-monthly-summary-period.md) | 2 | 🟡 | 🟡 |
| ~~03~~ | [サマリの理由表示と再試行](../dev-docs/archived/pbi/2026-12-09-03-fix-summary-skip-reason-and-retry.md) | 3 | 🔴 | 🟡 |
| ~~04~~ | [パスワード忘れの文言の多言語化](../dev-docs/archived/pbi/2026-12-09-04-fix-forgot-password-i18n.md) | 1 | 🟢 | 🟢 |
| ~~05~~ | [サイトの翻訳同期スクリプト](../dev-docs/archived/pbi/2026-12-09-05-fix-docs-translation-sync.md) | 1 | 🟢 | 🟢 |
| ~~06~~ | [ショートカット等の記録と除外設定](../dev-docs/archived/pbi/2026-12-09-06-fix-explicit-entry-recording-policy.md) | 3 | 🔴 | 🔴 |
| 🔶 07 | [刷新で未確認だった点の確認](2026-12-09-07-fix-verify-docs-refresh-gaps.md) | 3 | 🔴 | 🟢 |

### 2026-12-06 arch-delivery-loop round (5件) ― ✅ 5件完了・アーカイブ済み 🔧非機能追加

2026-12-06 のアーキテクチャ診断 (arch-delivery-loop Phase 0。codebase-design 語彙 + 設計約束との乖離) で確定した改善候補の PBI セット。診断の主眼は「round3 でコードの重複は大きく減り、round4 (11 PBI) で宣言と実装・検査の乖離の主峰を潰した。残る主峰は wire 層の中立性を巡る二重定義と層ゲートの未検査方向」。診断報告書は `/tmp/architecture-review-2026-12-06.md`。RICE 採点表・依存関係・様子見リストは [2026-12-06-00-backlog-archloop-1206.md](2026-12-06-00-backlog-archloop-1206.md) を参照。計画は [2026-12-06-archloop-1206-plan.md](../dev-docs/plans/2026-12-06-archloop-1206-plan.md)。

| NN | PBI | 診断候補 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-12-06-01-fix-layer-edge-pins.md](../dev-docs/archived/pbi/2026-12-06-01-fix-layer-edge-pins.md) | 候補5 未検査方向 | 3.00 | 2 | 実装済み (validate 19838 tests 全緑)。tagCommaFilter 中立 hoist + offscreen/逆方向の 2 pin 新設 + VfsStrategy 型付け替え + LAYERS.md/CHANGELOG 更新。Red→Green 実証済み |
| ~~02~~ | [2026-12-06-02-refactor-message-envelope-home.md](../dev-docs/archived/pbi/2026-12-06-02-refactor-message-envelope-home.md) | 候補2 union 二重定義 | 1.60 | 3 | 実装済み (validate 19838 tests 全緑)。messageEnvelope.ts 新設 + shim 化 + 5 件付け替え + pin 0 件強化。Red→Green 不要の移設 (既存 pin 群が無変更通過で parity を証明) |
| ~~03~~ | [2026-12-06-03-refactor-provider-catalog-neutral.md](../dev-docs/archived/pbi/2026-12-06-03-refactor-provider-catalog-neutral.md) | 候補1 catalog fan-out | 1.28 | 5 | 実装済み (validate 19837 tests 全緑)。providerCatalogData 新設 + aiModelKey 帰還 + shim 化 + 10 件付け替え + pin 許可撤廃。Red→Green 不要の移設 (既存 pin 群が無変更通過で parity を証明) |
| ~~04~~ | [2026-12-06-04-refactor-ask-report-response-seam.md](../dev-docs/archived/pbi/2026-12-06-04-refactor-ask-report-response-seam.md) | 候補3 調査先行 | 0.20 | 5 | 調査完了、裁定は集約しない (現状維持)。responseSeamDirections pin 新設で分散を凍結 (validate 19840 tests 全緑) |
| ~~05~~ | [2026-12-06-05-refactor-sqlite-hop-codec-unify.md](../dev-docs/archived/pbi/2026-12-06-05-refactor-sqlite-hop-codec-unify.md) | 候補4 4-hop Epic | 0.19 | 8 | ✅ 完了 (Wave 0-3 の4 PR: #246 基盤+parity、#247 gateway dumb executor、#248 archive adapter、#249 flag 凍結+docs。validate・test 全緑)。全面実施の裁定通り、6 条件を DoD に格上げして実施 |

### 2026-12-04 ローカル Markdown 書き出しフォルダの保存時バリデーション (1件) ― ✅ 1件完了・アーカイブ済み 🔧非機能追加
2026-12-04 のユーザー指摘 (書き出しフォルダに `../Yasumaro` を入れるとどうなるか) から起票した 1 件。保存時バリデーションが存在せず、実行時に `resolveSafeExportDir` が `..` を検出して**無音で既定フォルダにフォールバック**する不整合 (保存は通るのに書き出しは別場所) を、デイリーノート堅牢化 (PBI 2026-12-03-01) と同型の保存時バリデーションで構造的に排除する。セキュリティ問題ではない (Chrome downloads API が `..`・絶対パスを拒否するためダウンロードフォルダ外には出られない)。絶対パス受付はサンドボックス制約により不可能。付随して `v1.2` 等の「保存できたが実際には無音フォールバックしていた」値も保存拒否に統一 (仕様変更として CHANGELOG 記載)。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-12-04-01-fix-export-folder-save-validation.md](../dev-docs/archived/pbi/2026-12-04-01-fix-export-folder-save-validation.md) | 🔧非機能追加 | 1.6 | 3 | 実装済み (ブランチ feat/export-folder-save-validation、コミット 9dbd4fa。validate / check-i18n / build 全緑)。fieldDescriptor 行追加 + SSOT 述語 (pathSanitizer.isSafeExportDir) 新設 + HTML エラー要素 + ja/en i18n + import 経路の該当キー除外。実行時フォールバックは多層防御として維持。残: PR マージ後の実環境での保存・書き出し確認とアーカイブ |

### 2026-12-03 Daily Note パスの堅牢化とファイル名テンプレート (issue #226) issue226 (2件) ― ✅ 2件完了・アーカイブ済み ✨機能追加 🔧非機能追加

GitHub issue #226 (Obsidian デイリーノートのファイル名カスタマイズ、2026-11-28) の評価対話 (2026-12-03) から起票した 2 件。フォルダ欄は YYYY/MM/DD プレースホルダー対応済みで、非対応の正体は ENDPOINTS.dailyNote の buildDailyNotePath('') ハードコード (obsidianClient.ts:93)。対話で確定した方針: 設定は 2 欄分離 (Obsidian 本家 Daily Notes と同構造) で既存欄のセマンティクスは凍結、記法は既存トークン (YYYY/MM/DD) の再利用のみ、拡張子なしなら .md を自動付与、そして「危険な文字列はそもそも設定できない」(保存時バリデーション + サニタイザのデコード後再検査)。01 (バリデーション+堅牢化) が 02 (ファイル名テンプレート+プレビュー+プリセット) の前提で、台帳の dailyNotePath %2e%2e 項目 (2026-09-05-00-backlog-future.md:83) は 01 で解消する。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-12-03-01-fix-daily-path-input-validation.md](../dev-docs/archived/pbi/2026-12-03-01-fix-daily-path-input-validation.md) | 🔧非機能追加 | 1.8 | 3 | 実装済み (PR #232 マージ、issue #226 クローズ済み。E2E は PBI 許容のとおり統合テストで代替)。obsidian_daily_path の blur/保存時バリデーション + sanitizePathComponent のデコード後再検査 (%2e 台帳項目は解消済み)。%2e 素通し pin テスト 2 箇所を仕様変更として更新済み。import 値検査 (unsafe_daily_note_path) も追加。残: リリース後の実環境での記録確認 (リファクタリング完了) |
| ~~02~~ | [2026-12-03-02-feat-daily-note-filename-template.md](../dev-docs/archived/pbi/2026-12-03-02-feat-daily-note-filename-template.md) | ✨機能追加 | 1.8 | 5 | 実装済み (PR #232 マージ、issue #226 クローズ済み)。obsidian_daily_filename 新設 (5 箇所配線+エクスポート additive 許可)、resolveDailyNoteFilename (SSOT、.md 付与は 1 箇所のみ)、ENDPOINTS.dailyNote の .md ハードコード撤去、2 欄 UI+ライブプレビュー+プリセット、診断表示。既存 URL 不変 (無変更で通過した既存断言 + utils pin)。E2E は統合テストで代替。残: リリース後の実環境での記録確認 (リファクタリング完了) |

### 2026-12-02 AI モデルの復旧導線 (issue #221) issue221 (1件) ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

GitHub issue #221 (Gemini の既定モデルが古い) の調査 (2026-12-02) から起票した 1 件。既定は v6.3.2 から gemini-3.1-flash-lite で、報告の 1.5 は旧保存値。空欄保存ガード (settingsPipeline) のため UI から保存済みモデルを未設定 (既定追従) に戻す手段がなく、Gemini API の not found エラーだけでは復旧できないのが実害。動的モデル取得 (ListModels) は選択ポリシーが定数と同じく腐るため不採用とし、「推奨モデルに戻す」ボタンと接続テストの復旧案内で閉じる。併せて未設定フォールバックの SSOT 整合を行う (openai / openai2 のカタログ既定 gpt-3.5-turbo は実効既定 URL の Groq で不通)。既定値の世代更新 (Gemini 4 Hydrogen は現行既定比 5〜6 倍) は四半期レビュー (2027-01) の管轄で変えない。PBI は [2026-12-02-04-fix-ai-model-reset-guidance.md](../dev-docs/archived/pbi/2026-12-02-04-fix-ai-model-reset-guidance.md) を参照。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~04~~ | [2026-12-02-04-fix-ai-model-reset-guidance.md](../dev-docs/archived/pbi/2026-12-02-04-fix-ai-model-reset-guidance.md) | 🔧非機能追加 | 1.6 | 3 | 実装済み (PR #231 マージ、issue #221 クローズ済み)。モデル欄の「推奨モデルに戻す」と接続テストのモデル不在エラー復旧案内。SSOT 整合 (openai/openai2 を defaults.ts 値へ) と保存ガード調整込み。残: リリース後の実 API 手動確認 |

### 2026-12-02 Issue #214 残差 (.db エクスポートの 64MiB 上限) issue214 (1件) ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

GitHub issue #214 の残差分析 (2026-12-02) から起票した 1 件。報告の本体 (backup 応答の number[] 増幅、~8x) は v6.9.81 で修正済みだが、エクスポート経路は単一メッセージ転送のままなので DB 約 48MiB 超 (base64 4/3 増幅に対する chrome 1 メッセージ上限 64MiB から算出。サポート内のインポート 10 万行で到達しうる帯域、フルフィデリティ 50,000 行 = 27.8MB 実測ピンあり) で同じエラーが再現する。復元ホップ (v6.9.79) と対称の staging チャンク転送で閉じる方針。fallback/IDB 経路はバイナリバックアップ非対応 (BINARY_BACKUP_UNSUPPORTED_ERROR) で fail-closed 済み、対応不要を確認済み。PBI は [2026-12-02-03-fix-db-export-chunked-transfer.md](../dev-docs/archived/pbi/2026-12-02-03-fix-db-export-chunked-transfer.md) を参照。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~03~~ | [2026-12-02-03-fix-db-export-chunked-transfer.md](../dev-docs/archived/pbi/2026-12-02-03-fix-db-export-chunked-transfer.md) | 🔧非機能追加 | 0.7 | 5 | ✅ 完了 (PR #242 マージ。staging チャンク転送 + 空チャンク修正 03e1fc1。validate 19877 tests 全緑、CI 全緑)。暗号化バックアップ (同一 exportDb 経路) も同時に治る |

### 2026-12-02 夜間型負債返済フォローアップ followup-1202 (2件) ― ✅ 2件完了・アーカイブ済み 🔧非機能追加

夜間自律ループでテストコードの型エラー baseline を 437 → 1 まで返済した (7 バッチ、全 CI 緑) あとのなぜなぜ分析 30×3 から、根本対策 2 件を PBI 化したラウンド。02 は Option A 採用 (expectTypeOf で optional cleanseMode を pin、実行時断言不変) で baseline 1 → 0。01 は `makeMessageRouterDeps` (satisfies MessageRouterDeps + pin テスト 3 件) を新設し hotspot 7 ファイルの deps 組み立てを置換、二段キャスト 5 件 + never キャスト約 30 件を排除。validate 全緑 (19,504 tests)。台帳は [2026-12-02-00-backlog-followup-1202.md](../dev-docs/archived/pbi/2026-12-02-00-backlog-followup-1202.md) を参照。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-12-02-01-refactor-port-mock-factories.md](../dev-docs/archived/pbi/2026-12-02-01-refactor-port-mock-factories.md) | 🔧非機能追加 | 1.3 | 5 | ✅ 完了。MessageRouterDeps ファクトリ新設 + 7 ファイル置換。残り deps 自前組み立ては継続候補 (置換は任意) |
| ~~02~~ | [2026-12-02-02-fix-uniformity-pin-get-content.md](../dev-docs/archived/pbi/2026-12-02-02-fix-uniformity-pin-get-content.md) | 🔧非機能追加 | 2.0 | 2 | ✅ 完了。Option A。GET_CONTENT pin を optional cleanseMode に整合し baseline 1 → 0 |

### 2026-11-28 holistic 改善ラウンド holistic-1128a (4件) ― 🔶 部分実装 (01/02/03/04 全件完了・アーカイブ済み) 🔧非機能追加

holistic-code-review (plans/2026-11-28-0145-holistic-review-1128a.md、未レビュー領域重点: pipeline / content / utils 粒度 / cli Rust / entrypoints 配線) の改善テーマ TOP 5 から得た 4 候補 (テーマ 5+2 を同一変更セットで統合) を PBI 化したラウンド。01/02 は 2026-11-28 に実装し PR #225 で main へ反映済み (CHANGELOG 追記済み)。03 は 2026-12-01 に実装 (独立ブランチ refactor/background-cluster-1128a、PR #228、シム Sunset 裁定は台帳参照)。04 は 2026-12-01 に実装 (独立ブランチ refactor/encryption-session-1128a、facade 化で消費者無変更)。台帳は [2026-11-28-00-backlog-holistic-1128a.md](2026-11-28-00-backlog-holistic-1128a.md) を参照。ブランチ: 1128a。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-28-01-refactor-byte-stats-fields-unification.md](../dev-docs/archived/pbi/2026-11-28-01-refactor-byte-stats-fields-unification.md) | 🔧非機能追加 | 5.0 | 2 | ✅ 完了（2026-12-01 アーカイブ済み）。Quick Win。ByteStatsFields を messaging 中立層に統一 (cleansedReason ユニオン化)。実装コミット 58c4b3227 |
| ~~02~~ | [2026-11-28-02-refactor-content-kernel-disposers.md](../dev-docs/archived/pbi/2026-11-28-02-refactor-content-kernel-disposers.md) | 🔧非機能追加 | 4.0 | 3 | ✅ 完了（2026-12-01 アーカイブ済み）。contentKernel teardown 対称化 + SpaNavigationMonitor 切り出し (テーマ 5+2 統合) |
| ~~03~~ | [2026-11-28-03-refactor-background-cluster-reorg.md](../dev-docs/archived/pbi/2026-11-28-03-refactor-background-cluster-reorg.md) | 🔧非機能追加 | 2.0 | 5 | ✅ 完了（2026-12-01 アーカイブ済み）。background/ フラット 67 → 41 ファイル (recording/scheduling/queue クラスタ化、実装コミット 9378be0)。シム Sunset 裁定: シム廃止 (台帳参照) |
| ~~04~~ | [2026-11-28-04-refactor-encryption-session-split.md](../dev-docs/archived/pbi/2026-11-28-04-refactor-encryption-session-split.md) | 🔧非機能追加 | 2.4 | 8 | ✅ 完了（2026-12-01 アーカイブ済み、実装 ef7c57a）。encryptionSession 1,128 行を核+3 責務へ分割 (facade 化・golden pin 先行) |

### 2026-12-01 CLI Beta 整備ラウンド cli-beta (5件) ― ✅ 5件完了・アーカイブ済み 🔧非機能追加 🧪テスト

Rust CLI を Beta として整備したラウンド: CI に cli ジョブ追加、crates.io 公開の停止、仕様の Rust 一元化、拡張機能 DB スキーマとの契約テスト、main.rs 分割。全 5 件を PR #227 で実装 (最終レビュー指摘の修正込み、`npm run validate` + cli ジョブ全緑)。PBI 01 は初回 CI 実行でピン留めツールチェーン (1.98.1, minimal) に rustfmt が無く失敗し、6a09107 で `rustup component add` を追加して解消。ブランチ: feature/cli-beta-hardening。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-12-01-01-fix-cli-ci-job.md](../dev-docs/archived/pbi/2026-12-01-01-fix-cli-ci-job.md) | 🔧非機能追加 | ― | 2 | ✅ 完了（2026-12-01 アーカイブ済み）。ci.yml に cli ジョブ (fmt/clippy/test、`cli/**` + ci.yml パスフィルタ)。CI 設定のみでユニットテストなしは仕様どおり |
| ~~02~~ | [2026-12-01-02-fix-cli-stop-crates-publish.md](../dev-docs/archived/pbi/2026-12-01-02-fix-cli-stop-crates-publish.md) | 🔧非機能追加 | ― | 1 | ✅ 完了（2026-12-01 アーカイブ済み）。cli/Cargo.toml に publish = false、release.yml から crates.io 公開を削除。cargo.mjs は正式版再開用に保持し冒頭で未使用の旨を記載。README は cargo install --path cli のみ案内 |
| ~~03~~ | [2026-12-01-03-fix-cli-rust-as-spec.md](../dev-docs/archived/pbi/2026-12-01-03-fix-cli-rust-as-spec.md) | 🔧非機能追加 | ― | 2 | ✅ 完了（2026-12-01 アーカイブ済み）。cli/ 内の JS 実装参照 (JS / tools/yasumaro-cli / parity) を 0 件化。crate 自身を仕様と明記、挙動変更なし |
| ~~04~~ | [2026-12-01-04-feat-cli-schema-contract-test.md](../dev-docs/archived/pbi/2026-12-01-04-feat-cli-schema-contract-test.md) | 🧪テスト | ― | 5 | ✅ 完了（2026-12-01 アーカイブ済み）。schema.ts から schema.sql fixture を生成 (gen-cli-schema-fixture.mjs) し drift テスト化。e2e.rs は fixture 読み込みに移行、cli-columns.txt で CLI が使う列を契約検査 |
| ~~05~~ | [2026-12-01-05-fix-cli-split-main.md](../dev-docs/archived/pbi/2026-12-01-05-fix-cli-split-main.md) | 🔧非機能追加 | ― | 3 | ✅ 完了（2026-12-01 アーカイブ済み）。main.rs 1,084 行 → 49 行 (cli.rs 339 + commands.rs 677)。--help 出力は不変、ARCHITECTURE_MAP に CLI の節を追記 |

### 2026-11-27 VulnHunter セキュリティ監査ラウンド vulnhunt-1127 (7件) ― ✅ 7件完了・アーカイブ済み fix ✨chore

VulnHunter セキュリティ監査 (yasumaro_VULNHUNT_RESULTS_2026-11-27-190000、GLM-5.3-Flash ユーザー指定継続) の発見 9 件 (CONFIRMED 脆弱性 6 + Code Quality 3) に対応する修正ラウンド。exploit tests 16/16 PASS が脆弱挙動を現行コードで再現済み (フェーズ0 再確認済み)。RICE 降順で 02 → 03/04/05/06/07 → 08。バッチ 1 (02/05/06/08 並列) → バッチ 2 (03/04/07 並列)。最終ゲート: `npm run validate` 全緑 (19,388 件) + build 緑。台帳は [2026-11-27-09-backlog-vulnhunt-1127.md](2026-11-27-09-backlog-vulnhunt-1127.md) を参照。ブランチ: 1128a。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~02~~ | [2026-11-27-02-fix-research-report-link-injection.md](../dev-docs/archived/pbi/2026-11-27-02-fix-research-report-link-injection.md) | fix | 12.0 | 2 | ✅ 完了（2026-11-27 アーカイブ済み）。VULN-004 (CWE-79 Medium)。1 行修正 (sanitizeForMarkdownLinkText) |
| ~~03~~ | [2026-11-27-03-fix-staging-registry-cap.md](../dev-docs/archived/pbi/2026-11-27-03-fix-staging-registry-cap.md) | fix | 6.0 | 2 | ✅ 完了（2026-11-27 アーカイブ済み）。VULN-001。staging registry に cap/TTL (MAX_CONFIRM_TOKENS 前例)。SSOT: MAX_ARCHIVE_STAGING_SESSIONS=16 / MAX_RESTORE=4 / TTL=300s |
| ~~04~~ | [2026-11-27-04-fix-backup-byte-budget.md](../dev-docs/archived/pbi/2026-11-27-04-fix-backup-byte-budget.md) | fix | 2.0 | 2 | ✅ 完了（2026-11-27 アーカイブ済み）。VULN-002。backup 経路の byte 予算 + Array.from 廃止 (base64 転送、~8x → ~1.33x) |
| ~~05~~ | [2026-11-27-05-fix-ublock-cache-digest.md](../dev-docs/archived/pbi/2026-11-27-05-fix-ublock-cache-digest.md) | fix | 2.0 | 2 | ✅ 完了（2026-11-26 アーカイブ済み）。VULN-003。FNV-1a キーを衝突耐性のあるフルテキストキーに (SHA-256 async 化は波及過大で不採用) |
| ~~06~~ | [2026-11-27-06-fix-webhook-mask-fail-closed.md](../dev-docs/archived/pbi/2026-11-27-06-fix-webhook-mask-fail-closed.md) | fix | 4.0 | 2 | ✅ 完了（2026-11-26 アーカイブ済み）。VULN-401。mask seam の size-rejection fail-closed 化 (意図的挙動変更) |
| ~~07~~ | [2026-11-27-07-fix-tranco-line-bound.md](../dev-docs/archived/pbi/2026-11-27-07-fix-tranco-line-bound.md) | fix | 2.0 | 2 | ✅ 完了（2026-11-26 アーカイブ済み）。VULN-060。split 先行実体化を tier limit 以前で止める (RSS 増幅 9.5x → 1.63x) |
| ~~08~~ | [2026-11-27-08-chore-defense-in-depth-hardening.md](../dev-docs/archived/pbi/2026-11-27-08-chore-defense-in-depth-hardening.md) | chore | 0.8 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。Code Quality 3 件の hardening (CWE-367 CAS 化、CWE-312 fallback window bound、CWE-862 は台帳記録のみ) |

### 2026-11-27 調査ラウンド (1件) ― ✅ 1件完了・アーカイブ済み 🔍調査

台帳送りした「stringify 最適化」を調査タスクとして PBI 化 (トリガー未達のため着手はせず、次回上限引き上げの前提条件を固める調査)。タグの確認日を進める際の鮮度ゲート整合は --confirm-date 制御 (PBI 18) で担保済み。出所: pbi/2026-11-26-00 の後続候補 + Ops/Tuning レビュー指摘。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-27-01-investigate-stringify-optimization.md](../dev-docs/archived/pbi/2026-11-27-01-investigate-stringify-optimization.md) | 🔍調査 | 3.2 | 2 | ✅ 完了（2026-11-27 アーカイブ済み）。**裁定: 現状維持** (手法 A 実証済み、トリガー達成時に着手 PBI 起案)。調査報告書 plans/2026-11-27-1330-stringify-investigation-report.md |

### 2026-11-26 後続候補ラウンド followup-1126（3件） ― ✅ 3件完了・アーカイブ済み ✨機能追加 🧪テスト 🔧非機能追加

holistic-1126 ラウンドで台帳送りした後続候補 3 件 (既知 a-d のうち着手可能なもの) を実装したラウンド。バッチ 1 (3 件並列、ファイル排他)。最終ゲート: test:perf 全緑 (json reporter)、check-docs-chars 0 違反、build 緑。台帳は [2026-11-26-15-backlog-followup-1126.md](2026-11-26-15-backlog-followup-1126.md) を参照。ブランチ: chore/holistic-followup-1126。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~16~~ | [2026-11-26-16-feat-local-markdown-100k.md](../dev-docs/archived/pbi/2026-11-26-16-feat-local-markdown-100k.md) | ✨機能追加 | 3.0 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。keyset ページングで 100k 件 (PBI 04 パターン踏襲、ASC cursor + dedup + 1ms stall 回避)。34/34 緑 |
| ~~17~~ | [2026-11-26-17-test-log-export-bench.md](../dev-docs/archived/pbi/2026-11-26-17-test-log-export-bench.md) | 🧪テスト | 3.2 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。f4-log-export bench (軽量 100k 往復 130ms / 8.0MB、フルフィデリティ 50k 往復 200ms / 27.8MB、peak RSS advisory 出力)。次回上限引き上げの前提条件を常設化 |
| ~~18~~ | [2026-11-26-18-refactor-dependings-common.md](../dev-docs/archived/pbi/2026-11-26-18-refactor-dependings-common.md) | 🔧非機能追加 | 1.2 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。dependingsCommon.mjs に共通知識集約、generate の「最終確認日」は --confirm-date でのみ更新 (再スタンプ停止)。byte-identical pin、isDirectInvocation 堅牢化 |

### 2026-11-26 holistic 改善ラウンド holistic-1126（6件） ― ✅ 6件完了・アーカイブ済み 🔧非機能追加

PR #218 (fix/encrypted-backup-large-capacity) の大局的コードレビュー (plans/2026-11-26-1113-holistic-review-...md、4 観点: DRY/SoC/拡張性/堅牢性) から得た改善テーマ 5 件と既知 (b) の実装ラウンド。RICE 降順で 09 → 10 → 11 を実装後、12/13 は 14 (単発 restore 削除) を先行させて実装。バッチ境界: 型検査 / lint 緑、担当テスト緑。最終ゲート: `npm run validate` 全緑 (1,377 ファイル / 19,371 件) + ビルド緑。台帳は [2026-11-26-08-backlog-holistic-1126.md](2026-11-26-08-backlog-holistic-1126.md) を参照。ブランチ: refactor/holistic-1126。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~09~~ | [2026-11-26-09-refactor-import-row-contract-layer0.md](../dev-docs/archived/pbi/2026-11-26-09-refactor-import-row-contract-layer0.md) | 🔧非機能追加 | 6.0 | 2 | ✅ 完了（2026-11-26 アーカイブ済み）。validateImportRow を utils/logImportContract.ts に移動し二重実装解消。golden pin 24 件 |
| ~~10~~ | [2026-11-26-10-refactor-restore-staging-transport.md](../dev-docs/archived/pbi/2026-11-26-10-refactor-restore-staging-transport.md) | 🔧非機能追加 | 5.0 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。Quick Win。archive 前例 (分離インターフェース + narrowing) の踏襲、fail-closed 文言同一 |
| ~~11~~ | [2026-11-26-11-refactor-split-shape-check.md](../dev-docs/archived/pbi/2026-11-26-11-refactor-split-shape-check.md) | 🔧非機能追加 | 1.5 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。checkSplitBackupShape 集約 (panel 4 箇所 + codec 1 箇所のルール統一) |
| ~~14~~ | [2026-11-26-14-chore-remove-single-shot-restore.md](../dev-docs/archived/pbi/2026-11-26-14-chore-remove-single-shot-restore.md) | 🔧非機能追加 | 4.0 | 5 | ✅ 完了（2026-11-26 アーカイブ済み）。既知 (b)。単発 restore 7 層削除 (-697 行)、grep 参照ゼロ |
| ~~12~~ | [2026-11-26-12-refactor-restore-swap-extraction.md](../dev-docs/archived/pbi/2026-11-26-12-refactor-restore-swap-extraction.md) | 🔧非機能追加 | 4.0 | 2 | ✅ 完了（2026-11-26 アーカイブ済み）。swapVerifiedStagingIntoLive 純粋手続き化、モックなしでテスト可能 |
| ~~13~~ | [2026-11-26-13-refactor-maintain-handler-table.md](../dev-docs/archived/pbi/2026-11-26-13-refactor-maintain-handler-table.md) | 🔧非機能追加 | 3.2 | 5 | ✅ 完了（2026-11-26 アーカイブ済み）。maintain ハンドラの wire-table 派生化 (新 op = 1 行 + runner 1 個を型で強制) |

### 2026-11-26 ログ移行の大容量対応（3件） ― ✅ 3件完了・アーカイブ済み ✨機能追加

LOG_EXPORT_IMPORT_GUIDE.md 記載の上限 (エクスポート 10,000 件、インポート 10 MiB / 100,000 行) を緩和したラウンド。エクスポートは keyset ページング (QUERY_CAPS.plain 据え置き) で 100,000 件に、インポートは 30 MiB に緩和し、「エクスポートしたものはインポートできる」往復不変条件を pin した。なぜなぜ分析 30 回 x 3 済み。最終ゲート: `npm run validate` 全緑 (19,371 件) + ビルド緑 + Playwright E2E 305 件緑。checking-team レビュー (9 観点) の指摘は Phase 5 で修正済み。台帳は [2026-11-26-07-backlog-log-migration-capacity.md](2026-11-26-07-backlog-log-migration-capacity.md) を参照。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~04~~ | [2026-11-26-04-feat-log-export-100k-paging.md](../dev-docs/archived/pbi/2026-11-26-04-feat-log-export-100k-paging.md) | ✨機能追加 | 8.0 | 5 | ✅ 完了（2026-11-26 アーカイブ済み）。keyset ページングで 100,000 件、MAX_EXPORT_ROWS SSOT 化。100k 往復 pin |
| ~~05~~ | [2026-11-26-05-feat-log-import-30mib.md](../dev-docs/archived/pbi/2026-11-26-05-feat-log-import-30mib.md) | ✨機能追加 | 10.0 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。30 MiB 緩和、上限値入り文言、フルフィデリティ往復 pin (27.8MB / 5万件) |
| ~~06~~ | [2026-11-26-06-doc-log-export-import-guide-limits.md](../dev-docs/archived/pbi/2026-11-26-06-doc-log-export-import-guide-limits.md) | 🔧非機能追加 (docs) | 4.0 | 1 | ✅ 完了（2026-11-26 アーカイブ済み）。ガイド (ja/en) 上限表と往復の説明、FAQ Q54 同期。check-docs-chars 緑 |

### 2026-11-26 暗号化バックアップ大容量対応（3件） ― ✅ 3件完了・アーカイブ済み 🔧非機能追加

復元ホップの隠れた実効上限 (restore_db 10M 文字 cap ≒ DB 実体 7.5MB) を分割輸送 (staging チャンク方式) で解消し、作成/復元のゲート整合とユーザーガイドの分割形式対応を閉じたラウンド。なぜなぜ分析 30 回 x 3 済み。RICE 降順 (依存尊重) で 01 → 02 → 03 の順に実装。checking-team レビュー (9 観点) の指摘は Phase 5 で修正済み (swap 退避/ロールバック、セッション全体上限、offset 進行検証、totalChunks 照合、multiple 属性)。台帳は [2026-11-26-00-backlog-encrypted-backup-capacity.md](2026-11-26-00-backlog-encrypted-backup-capacity.md) を参照。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-26-01-fix-encrypted-backup-restore-chunked.md](../dev-docs/archived/pbi/2026-11-26-01-fix-encrypted-backup-restore-chunked.md) | 🔧非機能追加 | 14.4 | 8 | ✅ 完了（2026-11-26 アーカイブ済み）。staging チャンク転送 (begin/chunk/commit/abort)、旧 restore_db 削除 |
| ~~02~~ | [2026-11-26-02-fix-encrypted-backup-split-gate-parity.md](../dev-docs/archived/pbi/2026-11-26-02-fix-encrypted-backup-split-gate-parity.md) | 🔧非機能追加 | 5.0 | 3 | ✅ 完了（2026-11-26 アーカイブ済み）。createSplitBackup に結合長ゲート追加 + 専用文言。parse 側無変更 |
| ~~03~~ | [2026-11-26-03-doc-encrypted-backup-guide-split.md](../dev-docs/archived/pbi/2026-11-26-03-doc-encrypted-backup-guide-split.md) | 🔧非機能追加 (docs) | 4.0 | 1 | ✅ 完了（2026-11-26 アーカイブ済み）。ガイド (ja/en) に分割形式と上限表、FAQ の 50MB 記述を現行に同期。check-docs-chars 緑 |

### 2026-11-24 正式版(GA)リリース準備・監査 run-3・実機スモーク（GA 必須全件完了・アーカイブ済み / 保留・将来 5 件） ― ✅ 完了 🔧非機能追加

GA リリース準備の 11-24 / 11-25 系 PBI 群は `v6.9.78` 公開・3 ストア提出・成果物検証確認まで全件完了しアーカイブ済み。09 は見送り裁定済み、10〜13 は GA 後の将来候補。台帳は [2026-11-24-00-backlog-ga-release.md](2026-11-24-00-backlog-ga-release.md) および [2026-11-24-14-backlog-security-audit-run3.md](2026-11-24-14-backlog-security-audit-run3.md) を参照。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ~~03~~ | [2026-11-24-03-release-artifact-provenance.md](../dev-docs/archived/pbi/2026-11-24-03-release-artifact-provenance.md) | 🔧非機能追加 | 6.4 | 1 | ✅ 完了（2026-11-26 アーカイブ済み）。v6.9.78 の 3 zip で `shasum`・`gh attestation verify` 通過、README/guides/DOCUMENTATION_GUIDE 配線済み |
| ⛔ 09 | [2026-11-24-09-fix-host-permissions-minimization.md](2026-11-24-09-fix-host-permissions-minimization.md) | 🔧非機能追加 | 1.6 | 5 | 2026-11-24 見送り裁定済み |
| ⬜ 10 | [2026-11-24-10-backlog-e2e-encrypted-device-sync.md](2026-11-24-10-backlog-e2e-encrypted-device-sync.md) | ✨機能追加 | 0.3 | 13 | 将来候補（GA 後に再検討） |
| ⬜ 11 | [2026-11-24-11-backlog-resummarize-past-records.md](2026-11-24-11-backlog-resummarize-past-records.md) | ✨機能追加 | 0.8 | 5 | 将来候補（GA 後に再検討） |
| ⬜ 12 | [2026-11-24-12-backlog-opt-in-anonymous-metrics.md](2026-11-24-12-backlog-opt-in-anonymous-metrics.md) | ✨機能追加 | 0.6 | 8 | 将来候補（GA 後に再検討） |
| ⬜ 13 | [2026-11-24-13-backlog-other-note-app-export.md](2026-11-24-13-backlog-other-note-app-export.md) | ✨機能追加 | 0.2 | 8 | 将来候補（GA 後に再検討） |

### 2026-11-21 DRY/KISS 重複コード解消（5 件） ― ✅ 5 件完了・アーカイブ済み 🔧非機能追加

コードベース全体の DRY/KISS 違反を共通ユーティリティへ集約し 5 件すべて完了・アーカイブ済み。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| ~~05~~ | [2026-11-21-05-refactor-settings-form-binding-adoption.md](../dev-docs/archived/pbi/2026-11-21-05-refactor-settings-form-binding-adoption.md) | 🔧非機能追加 | - | 5 | ✅ 完了（2026-11-26 アーカイブ済み）。`getChecked` / `getValue` を `settingsFormBinding.ts` に追加し対象 6 ファイルを移行、`npm run validate` 1,366 ファイル / 19,231 テスト緑 |

### 2026-11-20 大局的改善ラウンド holistic-1120（4件） ― ✅ 4件完了・アーカイブ済み 🔧非機能追加

RICE降順で実装。01 tab問い合わせ複製の解消とタイマ一元化 (Quick Win・parity12件・タイマ残留0) / 02 符号化所有の固定と順序回帰試験 (順序回帰20件・XSS系緑維持) / 03 PrivacyPipeline の純粋部切り出し (mock-free19件・parity14件) / 04 dashboard gateway の共通 seam 利用者化 (parity5件・wiring6件)。バッチ境界: 型検査緑・lint エラー0・軽量65ファイル1352件緑。最終ゲート: フル1342ファイル18911件緑・ビルド緑。台帳は [2026-11-20-00-backlog-holistic-1120.md](2026-11-20-00-backlog-holistic-1120.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-20-01-refactor-tab-fetch-unify.md](../dev-docs/archived/pbi/2026-11-20-01-refactor-tab-fetch-unify.md) | 🔧非機能追加 | 16.0 | S | ✅ 完了。askTab への統一、null契約・権限 ladder 不変。parity12件・タイマ残留0 |
| ~~02~~ | [2026-11-20-02-refactor-sanitize-ownership.md](../dev-docs/archived/pbi/2026-11-20-02-refactor-sanitize-ownership.md) | 🔧非機能追加 | 4.8 | M | ✅ 完了。prompt 直接置換の除去と適用順序の固定 + 順序回帰試験20件。XSS 系緑維持 |
| ~~03~~ | [2026-11-20-03-refactor-privacy-pipeline-split.md](../dev-docs/archived/pbi/2026-11-20-03-refactor-privacy-pipeline-split.md) | 🔧非機能追加 | 4.3 | M | ✅ 完了。buildPlan/applyMaskResult/formatCloudResult の純粋化 + mock-free 19件。executor は薄く |
| ~~04~~ | [2026-11-20-04-refactor-dashboard-gateway-seam.md](../dev-docs/archived/pbi/2026-11-20-04-refactor-dashboard-gateway-seam.md) | 🔧非機能追加 | 2.0 | M | ✅ 完了。confirmToken を pre-send hook、再試行を policy 引数に。parity5件+wiring6件 |

### 2026-11-19 テスト DOM 環境の wasm-quickjs-dom 移行評価（1件） ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-19-01-fix-vitest-dom-env-wasm-quickjs-dom.md](../dev-docs/archived/pbi/2026-11-19-01-fix-vitest-dom-env-wasm-quickjs-dom.md) | 🔧非機能追加 | 1.1 | 3 | ✅ 完了（2026-11-20 アーカイブ済み）。jsdom → wasm-quickjs-dom を 422 ファイルへ導入、フルスイート全パス、environment フェーズ半減、domFileCount(426)へ再定義。PR #212 でマージ済み |

### 2026-11-16 chrome-extensions 監査 1116b の積み残し（1件） ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~02~~ | [2026-11-16-02-backlog-omnibox-url-fallback.md](../dev-docs/archived/pbi/2026-11-16-02-backlog-omnibox-url-fallback.md) | 🔧非機能追加 | - | 1 | ✅ 完了。runner に任意 notifyNoUrl hook、omnibox のみ通知。keyboard 無言維持、tabs 権限追加なし |

### 2026-11-16 Release ストアアップロード失敗の復旧（1件） ― ✅ 1件完了・アーカイブ済み

Release 42908187378 (v6.9.75) の Chrome Web Store / Edge Add-ons アップロード失敗。再実行時の冪等性を両スクリプトに実装（テスト 49 件緑）し、v6.9.78 リリースで Chrome / Edge とも緑、再実行時の Chrome 冪等性も実機 CI で確認済み。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-16-01-release-store-upload-failure.md](../dev-docs/archived/pbi/2026-11-16-01-release-store-upload-failure.md) | 🔧非機能追加 | - | 1 | ✅ 完了（2026-11-26 アーカイブ済み）。Chrome 同版再アップロード成功扱い・Edge `InProgressSubmission` 再試行を実装し v6.9.78 で緑確認 |

### 2026-11-12 セキュリティ監査 NV-1 対応（1件） ― ✅ 1件完了・アーカイブ済み

監査 run-1 の needs_validation (同意TOCTOU) はダミー実験で firing 確定 (6/6) 後、mutex直後の同意再読ゲートで修正 (record/preview/retryObsidianWrite の全経路)。発火デモ probe は実execute経路の回帰ガードへ昇格 (5テスト)。バッチ境界: 型検査緑・lint エラー0・background 3766件緑。台帳は [2026-11-12-00-backlog-security-audit-run1.md](2026-11-12-00-backlog-security-audit-run1.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-12-01-fix-recording-consent-reread.md](../dev-docs/archived/pbi/2026-11-12-01-fix-recording-consent-reread.md) | 🔧非機能追加 | 8.0 | S | ✅ 完了。撤回時拒否・sink沈黙・回帰5テスト |

### 2026-11-11 大局的改善 Round 1 holistic-1111（3件） ― ✅ 3件完了・アーカイブ済み

SoC系3件をRICE降順で実装。01 AI要約カスケード (dedupeキーにcontent hash・fallback診断・監査可視化) / 02 View⇔配線循環解消 (共有SSOT+parity) / 03 ログ経路一本化 (seam委譲+console直書きlint)。バッチ境界: 型検査緑・lint エラー0・軽量1133件緑。台帳は [2026-11-11-00-backlog-holistic-1111.md](2026-11-11-00-backlog-holistic-1111.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-11-01-fix-ai-cascade-misrouting.md](../dev-docs/archived/pbi/2026-11-11-01-fix-ai-cascade-misrouting.md) | 🔧非機能追加 | 3.2 | M | ✅ 完了。内容違い分離+同一共有維持・Red4失敗→全緑 |
| ~~02~~ | [2026-11-11-02-refactor-view-wiring-cycle.md](../dev-docs/archived/pbi/2026-11-11-02-refactor-view-wiring-cycle.md) | 🔧非機能追加 | 3.0 | S | ✅ 完了。共有SSOT・循環ゼロ・832件緑 |
| ~~03~~ | [2026-11-11-03-refactor-log-path-unify.md](../dev-docs/archived/pbi/2026-11-11-03-refactor-log-path-unify.md) | 🔧非機能追加 | 2.0 | S | ✅ 完了。seam一本化+lint新設・625件緑 |

### 2026-11-11 大局的改善 Round 2 holistic-1111b（3件） ― ✅ 3件完了・アーカイブ済み

DRY系3件。04 selectビルダー集約 / 05 日時seam集約 (UTC表示1箇所は仕様変更のため送り) / 06 region骨格共通化 (04と同一viewに積み重ねて統合)。バッチ境界: 型検査緑・lint エラー0・軽量909件緑。台帳は [2026-11-11-00-backlog-holistic-1111b.md](2026-11-11-00-backlog-holistic-1111b.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~04~~ | [2026-11-11-04-refactor-collection-select-builder.md](../dev-docs/archived/pbi/2026-11-11-04-refactor-collection-select-builder.md) | 🔧非機能追加 | 2.0 | S | ✅ 完了。3箇所委譲・golden無修正緑 (view2件は06に同梱) |
| ~~05~~ | [2026-11-11-05-refactor-datetime-unify.md](../dev-docs/archived/pbi/2026-11-11-05-refactor-datetime-unify.md) | 🔧非機能追加 | 1.28 | M | ✅ 完了。seam集約・契約維持・426件緑 (UTC 1箇所送り) |
| ~~06~~ | [2026-11-11-06-refactor-region-action.md](../dev-docs/archived/pbi/2026-11-11-06-refactor-region-action.md) | 🔧非機能追加 | 0.8 | S | ✅ 完了。遷移一元化・856件緑 (tagsPanel不存在のため対象外) |

### 2026-11-11 大局的改善 Round 3 holistic-1111c（1件） ― ✅ 1件完了・アーカイブ済み

Model肥大テーマの段階着手 (ガード注入のみ・全面分割は送り)。台帳は [2026-11-11-00-backlog-holistic-1111c.md](2026-11-11-00-backlog-holistic-1111c.md) を参照。本ラウンド終了直前に最終ゲート (フルテスト+ビルド) を実施。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~07~~ | [2026-11-11-07-refactor-model-guard-inject.md](../dev-docs/archived/pbi/2026-11-11-07-refactor-model-guard-inject.md) | 🔧非機能追加 | 1.2 | S | ✅ 完了。注入化・既定不変・Red2失敗→全緑 |

### 2026-11-08 既定DoH配線 backlog-1108-18（1件） ― ⛔ 着手条件付き駐留

- [2026-11-08-18-backlog-default-doh.md](2026-11-08-18-backlog-default-doh.md)（⛔ **明示的な着手宣言があるまで実装しない**: PBI 2026-11-08-01でseam+opt-in配線まで実施済み。残りは既定DoH解決器の選定・配線とmanifest `host_permissions` 追加で、権限設計の判断と一体で着手する。M）

### 2026-11-08 adversarial-code-review adversarial-1108（17件） ― ✅ 17件完了・アーカイブ済み

レビュー所見171件を全件反証(74件却下)し生き残り97件を17候補へ集約・RICE降順でPBI化・実装。01 SSRFピン留め / 02 gating正確性 / 03 通知無害化 / 04 sessionStore耐久性 / 05 content連携 / 06 sqlite検証 / 07 pipeline回復 / 08 popup可視化 / 09 cleaner正確性 / 10 migration / 11 Mutex(07より先行) / 12 messaging seam / 13 配線起動(+tests.yml E2Eプローブenv・e2eTestState注記追補) / 14 i18n信頼性 / 15 privacy描画 / 16 定数集約 / 17 検証境界。4バッチ(6並列・5並列・3並列・単独)でworktree実装→mainへマージ。台帳は [2026-11-08-00-backlog-adversarial-1108.md](../dev-docs/archived/pbi/2026-11-08-00-backlog-adversarial-1108.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-08-01-fix-ssrf-dns-pinning.md](../dev-docs/archived/pbi/2026-11-08-01-fix-ssrf-dns-pinning.md) | 🔧非機能追加 | 240 | M | ✅ 完了。DNSピン留め+localhost既定拒否(既定DoH未配線はseam+opt-out方式で留保) |
| ~~02~~ | [2026-11-08-02-fix-visit-gating-correctness.md](../dev-docs/archived/pbi/2026-11-08-02-fix-visit-gating-correctness.md) | 🔧非機能追加 | 240 | M | ✅ 完了。SPA・しきい値・NaN・performance(共有setup revert+局所stubの回帰修正を含む) |
| ~~03~~ | [2026-11-08-03-fix-notification-title-sanitize.md](../dev-docs/archived/pbi/2026-11-08-03-fix-notification-title-sanitize.md) | 🔧非機能追加 | 240 | S | ✅ 完了。信頼UIへの文言注入を無害化 |
| ~~04~~ | [2026-11-08-04-fix-sessionstore-durability.md](../dev-docs/archived/pbi/2026-11-08-04-fix-sessionstore-durability.md) | 🔧非機能追加 | 160 | L | ✅ 完了。消失7件のfail-visible化 |
| ~~05~~ | [2026-11-08-05-fix-content-messaging-robustness.md](../dev-docs/archived/pbi/2026-11-08-05-fix-content-messaging-robustness.md) | 🔧非機能追加 | 120 | M | ✅ 完了。ハング・世代ずれ・無音失敗 |
| ~~06~~ | [2026-11-08-06-fix-dashboard-sqlite-validation.md](../dev-docs/archived/pbi/2026-11-08-06-fix-dashboard-sqlite-validation.md) | 🔧非機能追加 | 107 | M | ✅ 完了。行・値の検証追加 |
| ~~07~~ | [2026-11-08-07-fix-recording-pipeline.md](../dev-docs/archived/pbi/2026-11-08-07-fix-recording-pipeline.md) | 🔧非機能追加 | 107 | L | ✅ 完了。重複・回復漏れ防止 |
| ~~08~~ | [2026-11-08-08-fix-popup-error-handling.md](../dev-docs/archived/pbi/2026-11-08-08-fix-popup-error-handling.md) | 🔧非機能追加 | 107 | M | ✅ 完了。失敗可視化・二重実行防止 |
| ~~09~~ | [2026-11-08-09-fix-cleaner-privacy-accuracy.md](../dev-docs/archived/pbi/2026-11-08-09-fix-cleaner-privacy-accuracy.md) | 🔧非機能追加 | 80 | M | ✅ 完了。除去漏れ・誤判定の是正 |
| ~~10~~ | [2026-11-08-10-fix-migration-robustness.md](../dev-docs/archived/pbi/2026-11-08-10-fix-migration-robustness.md) | 🔧非機能追加 | 50 | M | ✅ 完了。再試行・状態検証 |
| ~~11~~ | [2026-11-08-11-fix-mutex-ownership.md](../dev-docs/archived/pbi/2026-11-08-11-fix-mutex-ownership.md) | 🔧非機能追加 | 40 | S | ✅ 完了。所有権・watchdog |
| ~~12~~ | [2026-11-08-12-fix-messaging-seam.md](../dev-docs/archived/pbi/2026-11-08-12-fix-messaging-seam.md) | 🔧非機能追加 | 32 | M | ✅ 完了。型境界・検証漏れ |
| ~~13~~ | [2026-11-08-13-fix-wiring-startup.md](../dev-docs/archived/pbi/2026-11-08-13-fix-wiring-startup.md) | 🔧非機能追加 | 32 | M | ✅ 完了。配線・起動の可視化 |
| ~~14~~ | [2026-11-08-14-fix-popup-dashboard-i18n-reliability.md](../dev-docs/archived/pbi/2026-11-08-14-fix-popup-dashboard-i18n-reliability.md) | 🔧非機能追加 | 30 | M | ✅ 完了。i18n漏れ・誤timeout等 |
| ~~15~~ | [2026-11-08-15-fix-privacy-renderer.md](../dev-docs/archived/pbi/2026-11-08-15-fix-privacy-renderer.md) | 🔧非機能追加 | 24 | S | ✅ 完了。構文対応・表示崩れ |
| ~~16~~ | [2026-11-08-16-refactor-config-consolidation.md](../dev-docs/archived/pbi/2026-11-08-16-refactor-config-consolidation.md) | 🔧非機能追加 | 16 | S | ✅ 完了。定数集約 |
| ~~17~~ | [2026-11-08-17-fix-validation-limits.md](../dev-docs/archived/pbi/2026-11-08-17-fix-validation-limits.md) | 🔧非機能追加 | 13 | S | ✅ 完了。境界・文言依存の是正 |

### 2026-11-08 arch-delivery-loop archloop-1108（9件） ― ✅ 9件完了・アーカイブ済み

診断ドメイン: messaging seam・offscreen query・MV3乖離。01 SW-let永続化 / 02 micro fold+dead削除 / 03 alias集約 / 04 innerHTML往復除去 / 05 backend parity+pin / 06 facade段階削除(02後) / 07 twin traversal統合 / 08 registry複製解消(03後) / 09 E2E肯定条件化。最終ゲート: make clean test。台帳は [2026-11-08-00-backlog-archloop-1108.md](2026-11-08-00-backlog-archloop-1108.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---|---:|---|
| ~~01~~ | [2026-11-08-01-fix-sw-module-let.md](../dev-docs/archived/pbi/2026-11-08-01-fix-sw-module-let.md) | 🔧非機能追加 | 12 | M | ✅ 完了。token・計数のsession永続化+singleton注入必須化 |
| ~~02~~ | [2026-11-08-02-refactor-micro-fold.md](../dev-docs/archived/pbi/2026-11-08-02-refactor-micro-fold.md) | 🔧非機能追加 | 10 | M | ✅ 完了。fts/normalize削除+planner集約 |
| ~~03~~ | [2026-11-08-03-refactor-messaging-alias.md](../dev-docs/archived/pbi/2026-11-08-03-refactor-messaging-alias.md) | 🔧非機能追加 | 7 | S | ✅ 完了。alias正本集約・層維持 |
| ~~04~~ | [2026-11-08-04-fix-connectiontests-innerhtml.md](../dev-docs/archived/pbi/2026-11-08-04-fix-connectiontests-innerhtml.md) | 🔧非機能追加 | 6.4 | S | ✅ 完了。往復除去+markup pin |
| ~~05~~ | [2026-11-08-05-refactor-search-parity.md](../dev-docs/archived/pbi/2026-11-08-05-refactor-search-parity.md) | 🔧非機能追加 | 4.8 | M | ✅ 完了。per-path統一+parity pin |
| ~~06~~ | [2026-11-08-06-refactor-queryplan-facade.md](../dev-docs/archived/pbi/2026-11-08-06-refactor-queryplan-facade.md) | 🔧非機能追加 | 4.0 | M | ✅ 完了。facadeにdeprecated+直import移行 |
| ~~07~~ | [2026-11-08-07-refactor-scope-traversal.md](../dev-docs/archived/pbi/2026-11-08-07-refactor-scope-traversal.md) | 🔧非機能追加 | 3.2 | S | ✅ 完了。単一codec+seam漏れ解消 |
| ~~08~~ | [2026-11-08-08-refactor-message-registry.md](../dev-docs/archived/pbi/2026-11-08-08-refactor-message-registry.md) | 🔧非機能追加 | 2.4 | S | ✅ 完了。loader共有定数+drift pin |
| ~~09~~ | [2026-11-08-09-test-e2e-wait.md](../dev-docs/archived/pbi/2026-11-08-09-test-e2e-wait.md) | 🔧非機能追加 | 1.6 | XS | ✅ 完了。固定待ち除去・肯定条件化 |

### 2026-11-07 arch-delivery-loop archloop-1107（5件） ― ✅ 5件完了・アーカイブ済み

診断ドメイン: モジュール深度・seam・約束事乖離(乖離なし)。15 taxonomy集約+pinテスト / 16 state単一所有者化 / 17 pending共有レンダラー / 18 v1 sunset+migrate-on-read / 19 claim取得集約(manual・previewのみ)。最終ゲート: make clean test。台帳は [2026-11-07-00-backlog-archloop-1107.md](2026-11-07-00-backlog-archloop-1107.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~15~~ | [2026-11-07-15-refactor-sqlite-taxonomy-owner.md](../dev-docs/archived/pbi/2026-11-07-15-refactor-sqlite-taxonomy-owner.md) | 🔧非機能追加 | 2.4 | M | ✅ 完了。分類集合約+pinテスト |
| ~~16~~ | [2026-11-07-16-refactor-screen-state-owner.md](../dev-docs/archived/pbi/2026-11-07-16-refactor-screen-state-owner.md) | 🔧非機能追加 | 0.8 | L | ✅ 完了。state単一所有者化 |
| ~~17~~ | [2026-11-07-17-refactor-pending-renderer.md](../dev-docs/archived/pbi/2026-11-07-17-refactor-pending-renderer.md) | 🔧非機能追加 | 0.64 | M | ✅ 完了。共有レンダラー+層登録 |
| ~~18~~ | [2026-11-07-18-refactor-collection-sunset.md](../dev-docs/archived/pbi/2026-11-07-18-refactor-collection-sunset.md) | 🔧非機能追加 | 0.3 | L | ✅ 完了。v1削除・集約 |
| ~~19~~ | [2026-11-07-19-refactor-claim-owner.md](../dev-docs/archived/pbi/2026-11-07-19-refactor-claim-owner.md) | 🔧非機能追加 | 0.3 | M | ✅ 完了。claim集約(manual系) |

### 2026-11-07 大局的改善ラウンド差分 holistic-1107b（5件） ― ✅ 5件完了・アーカイブ済み

差分レビュー(前回閉鎖テーマ除外)の5候補をRICE降順でPBI化・実装。10 settle集約+境界テスト2件 / 11 alias一本化 / 12 purge分離(845→741行)+ARCHITECTURE_MAP更新 / 13 ダイアログ群切り出し / 14 header追記。最終ゲート: 全vitest緑・build緑・各サブゲート緑。実機目視のみ未実施(移動のみdiff+743件緑で代替)。台帳は [2026-11-07-00-backlog-holistic-1107b.md](2026-11-07-00-backlog-holistic-1107b.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~10~~ | [2026-11-07-10-fix-outcome-settle.md](../dev-docs/archived/pbi/2026-11-07-10-fix-outcome-settle.md) | 🔧非機能追加 | 4.8 | S | ✅ 完了。settle集約+境界テスト |
| ~~11~~ | [2026-11-07-11-fix-validator-alias.md](../dev-docs/archived/pbi/2026-11-07-11-fix-validator-alias.md) | 🔧非機能追加 | 2.0 | S | ✅ 完了。alias一本化・循環なし |
| ~~12~~ | [2026-11-07-12-refactor-purge-split.md](../dev-docs/archived/pbi/2026-11-07-12-refactor-purge-split.md) | 🔧非機能追加 | 0.96 | M | ✅ 完了。purge分離・golden一致 |
| ~~13~~ | [2026-11-07-13-refactor-view-dialogs.md](../dev-docs/archived/pbi/2026-11-07-13-refactor-view-dialogs.md) | 🔧非機能追加 | 0.64 | M | ✅ 完了。移動のみ・import修正含む |
| ~~14~~ | [2026-11-07-14-docs-cleanser-headers.md](../dev-docs/archived/pbi/2026-11-07-14-docs-cleanser-headers.md) | 🔧非機能追加 | 0.5 | XS | ✅ 完了。header 2行のみ |

### 2026-11-07 大局的改善ラウンド holistic-1107（9件） ― ✅ 9件完了・アーカイブ済み

DRY/SoC/拡張性/堅牢性のレビュー所見をRICE採点し実行順にPBI化・実装。01 shim-import lint / 02 raw-storage lint / 03 shim付け替え+3削除 / 04 アダプタ委譲 / 05 ブランドpinテスト / 06 CLI対応表 / 07 queryPlan分割 / 08 validator裁定(同一・実施延期) / 09 gatewayファクトリ。最終ゲート: 全vitest 1257件・18189件緑、build緑、各サブゲート緑。test baseline超過(+4・既存branch条件)はdebt返済で446に復帰。台帳は [2026-11-07-00-backlog-holistic-1107.md](2026-11-07-00-backlog-holistic-1107.md) を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-07-01-refactor-shim-import-lint.md](../dev-docs/archived/pbi/2026-11-07-01-refactor-shim-import-lint.md) | 🔧非機能追加 | 6.0 | S | ✅ 完了。新規shim importをgateで拒否 |
| ~~02~~ | [2026-11-07-02-refactor-raw-storage-lint.md](../dev-docs/archived/pbi/2026-11-07-02-refactor-raw-storage-lint.md) | 🔧非機能追加 | 4.0 | S | ✅ 完了。no-raw-storageルール+既存台帳化 |
| ~~03~~ | [2026-11-07-03-refactor-shim-rewire-remove.md](../dev-docs/archived/pbi/2026-11-07-03-refactor-shim-rewire-remove.md) | 🔧非機能追加 | 1.67 | M | ✅ 完了。3 shim削除・残は grandfather |
| ~~04~~ | [2026-11-07-04-refactor-raw-storage-adapter.md](../dev-docs/archived/pbi/2026-11-07-04-refactor-raw-storage-adapter.md) | 🔧非機能追加 | 1.6 | M | ✅ 完了。5箇所をport委譲へ |
| ~~05~~ | [2026-11-07-05-refactor-brand-pin-test.md](../dev-docs/archived/pbi/2026-11-07-05-refactor-brand-pin-test.md) | 🔧非機能追加 | 1.2 | S | ✅ 完了。pinテスト14件 |
| ~~06~~ | [2026-11-07-06-docs-cli-parity-map.md](../dev-docs/archived/pbi/2026-11-07-06-docs-cli-parity-map.md) | 🔧非機能追加 | 1.0 | S | ✅ 完了。対応表コメントのみ |
| ~~07~~ | [2026-11-07-07-refactor-queryplan-split.md](../dev-docs/archived/pbi/2026-11-07-07-refactor-queryplan-split.md) | 🔧非機能追加 | 0.8 | L | ✅ 完了。909行→353行に純粋化 |
| ~~08~~ | [2026-11-07-08-investigate-validator-unify.md](../dev-docs/archived/pbi/2026-11-07-08-investigate-validator-unify.md) | 🔧非機能追加 | 0.75 | S | ✅ 裁定済み。同一・alias実施は延期 |
| ~~09~~ | [2026-11-07-09-refactor-gateway-factory.md](../dev-docs/archived/pbi/2026-11-07-09-refactor-gateway-factory.md) | 🔧非機能追加 | 0.64 | M | ✅ 完了。3 gateway委譲・定数集約 |

### 2026-11-07 AIモデル定期レビュー（1件） ― 🔶 初回分実施済み・四半期運用として継続

Groq のモデル退役サイクルに合わせた四半期点検プロセス (既定モデル ID・docs モデル名・接続テスト上限・プロバイダー数・CHANGELOG 記録)。初回分として FAQ.md と SETUP_GUIDE.md の死んだ `llama-3.3-70b-versatile` 参照 4 箇所を live モデルへ置換済み。RICE: 01(1.0)。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| 🔶 01 | [2026-11-07-backlog-ai-model-review.md](2026-11-07-backlog-ai-model-review.md) | 🔧非機能追加 | 1.0 | S | 🔶 初回分実施済み (docs 4 箇所置換・文字種 check 緑)。四半期チェック継続 |

### 2026-11-06 SVGエラー帰属調査（1件） ― ✅ 1件完了・アーカイブ済み

Edge実機で見つかった `preserveAspectRatio` コンソールエラーの投げ手特定。ブラウザ本体由来が有力で自コード由来ではないと確定し、対処不要として閉じた。RICE: ~~04(0.6・R3×I0.2×C1.0)~~。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~04~~ | [2026-11-06-04-backlog-svg-error-attribution.md](../dev-docs/archived/pbi/2026-11-06-04-backlog-svg-error-attribution.md) | 🔧非機能追加 | 0.6 | S | ✅ 完了。投げ手特定済み・対処不要。実機再確認手順を記録 |

### 2026-11-06 Edge→Chrome移行障害の是正（3件） ― ✅ 3件完了・アーカイブ済み RICE順: ~~01(24)~~ → ~~02(9.6)~~ → ~~03(9.6・02と同点だが暗号化経路の確定を先に)~~

Edge実機移行で発覚した3障害をRICE採点してPBI化。01はuBlock二重保持の解消で設定28MB→10KB級に。02は暗号化バックアップのenvelope上限とファイル上限の不整合解消（バックアップ専用50MiB上限を分離、汎用10MiBは不変）。03は公式の3ブラウザ間移行モード（明示確認ゲート付き移行経路、通常経路の拒否動作は不変、全9通りをunit+統合で検証、Playwright実ブラウザE2Eは未追加）。詳細は下の各PBIを参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-06-01-fix-ublock-cache-dedup.md](../dev-docs/archived/pbi/2026-11-06-01-fix-ublock-cache-dedup.md) | 🔧非機能追加 | 24 | M | ✅ 完了。設定28MB→10KB級。R8×I3×C1.0。`npm run validate`+両ブラウザbuild緑 |
| ~~02~~ | [2026-11-06-02-fix-encrypted-backup-cap.md](../dev-docs/archived/pbi/2026-11-06-02-fix-encrypted-backup-cap.md) | 🔧非機能追加 | 9.6 | M | ✅ 完了。R4×I3×C0.8。バックアップ専用上限分離。`npm run validate`+両ブラウザbuild緑 |
| ~~03~~ | [2026-11-06-03-feat-profile-migration.md](../dev-docs/archived/pbi/2026-11-06-03-feat-profile-migration.md) | ✨機能追加 | 9.6 | L | ✅ 完了。R6×I2×C0.8。全9通りをunit+統合で検証。Playwright実ブラウザE2Eは未追加 |

### 2026-11-05 logger flush合流フォロー（1件） ― ✅ 2件完了・アーカイブ済み RICE順: ~~01(1.5)~~ → ~~02(1.2)~~

B対応レビュー指摘 #2 のフォロー。`persistPending` の `isFlushing` ガードが同時完了時の一方を捨てる窓を合流させる。1分アラームが上限を保証し E2E は完了時flushで緑のため急ぎなし。詳細は [2026-11-05-01-fix-logger-flush-coalesce.md](../dev-docs/archived/pbi/2026-11-05-01-fix-logger-flush-coalesce.md)。02 は土台レビュー残件 9件の束。詳細は [2026-11-05-02-fix-review-residuals.md](../dev-docs/archived/pbi/2026-11-05-02-fix-review-residuals.md)。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-05-01-fix-logger-flush-coalesce.md](../dev-docs/archived/pbi/2026-11-05-01-fix-logger-flush-coalesce.md) | 🔧非機能追加 | 1.5 | 0.2 | ✅ 完了。再ドレインループで合流。never-flush配線＋並行recordのpinで検証 |
| ~~02~~ | [2026-11-05-02-fix-review-residuals.md](../dev-docs/archived/pbi/2026-11-05-02-fix-review-residuals.md) | 🔧非機能追加 | 1.2 | 0.25 | ✅ 完了。土台レビュー残件9件。文言2件は暫定で要owner確認 |

### 2026-11-02 A/B/D/E コレクション活用の配線（なぜなぜ90連、7件） ― ✅ 7件完了・アーカイブ済み RICE順: ~~01(1.44)~~ → ~~02(0.90)~~ → ~~03(0.72)~~ → ~~04(0.56)~~ → ~~05(0.42)~~ → ~~06(0.36)~~ → ~~07(0.28・延期可)~~

3視点 x 30連のなぜなぜ（内容は `pbi/2026-11-02-00-backlog-abde.md` に要約を転記。全文は gitignore 下の `.superpowers/sdd/2026-11-02-abde/`）をRICE採点してPBI化。検索スコープ転送の background 半分、ask/report の V2 対応、履歴→保存ハンドオフ、セッション変換、today プリセット、history-list multi 実行。05 は 02/04 と同時リリース、07 は延期可。詳細は [2026-11-02-00-backlog-abde.md](2026-11-02-00-backlog-abde.md)。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-02-01-bg-search-scope-background.md](../dev-docs/archived/pbi/2026-11-02-01-bg-search-scope-background.md) | 🔧非機能追加 | 1.44 | 0.33 | ✅ 完了。background 半分の開通。件数の正確化の前提 |
| ~~02~~ | [2026-11-02-02-feat-ask-collection-v2.md](../dev-docs/archived/pbi/2026-11-02-02-feat-ask-collection-v2.md) | ✨機能追加 | 0.90 | 0.5 | ✅ 完了。ask の fail-open 解消。tag 部分一致も統一 |
| ~~03~~ | [2026-11-02-03-feat-history-save-handoff.md](../dev-docs/archived/pbi/2026-11-02-03-feat-history-save-handoff.md) | ✨機能追加 | 0.72 | 0.5 | ✅ 完了。recall 規約 pin。PBI 2026-11-01-06 の決着を含む |
| ~~04~~ | [2026-11-02-04-feat-report-v2.md](../dev-docs/archived/pbi/2026-11-02-04-feat-report-v2.md) | ✨機能追加 | 0.56 | 0.75 | ✅ 完了。UNION 意味論で定義。先頭200件打ち切り |
| ~~05~~ | [2026-11-02-05-feat-session-to-collection.md](../dev-docs/archived/pbi/2026-11-02-05-feat-session-to-collection.md) | ✨機能追加 | 0.42 | 0.75 | ✅ 完了。単一セッション・ids 優先。E2E は手動手順で代替 |
| ~~06~~ | [2026-11-02-06-feat-today-preset.md](../dev-docs/archived/pbi/2026-11-02-06-feat-today-preset.md) | ✨機能追加 | 0.36 | 0.33 | ✅ 完了。草稿注入のみ |
| ~~07~~ | [2026-11-02-07-feat-history-multi-execution.md](../dev-docs/archived/pbi/2026-11-02-07-feat-history-multi-execution.md) | ✨機能追加 | 0.28 | 1 | ✅ 完了。合算 cap と一体 |

### 2026-11-01 履歴パネルの独立化（ブレスト、4件） ― ✅ 5件完了・アーカイブ済み（01-05＋06） RICE順: ~~01(0.64)~~ → ~~02(0.64)~~ → ~~03(0.42)~~ → ~~04(0.72・依存により最後)~~ → ~~05(0.56)~~ → ~~06(0.28・PBI 2026-11-02-03 に吸収)~~

設計書（docs/superpowers/specs/2026-11-01-history-panels-independence-design.md）のA案（リージョン移植）をRICE採点してPBI化。保存済みコレクション・履歴に聞く・調査レポート一発生成を履歴の直後に新設する3データパネルに切り出し、履歴は記録一覧と検索操作だけに絞る。04 は 01〜03 への依存によりスコア最上位でも最後に実施。詳細は [2026-11-01-00-backlog-history-panels.md](2026-11-01-00-backlog-history-panels.md)。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ~~01~~ | [2026-11-01-01-feat-saved-collections-panel.md](../dev-docs/archived/pbi/2026-11-01-01-feat-saved-collections-panel.md) | ✨機能追加 | 0.64 | 1 | ✅ 完了。分離の基盤（自動タグ規則含む）。02・03 が参照する置き場所を先に確定 |
| ~~02~~ | [2026-11-01-02-feat-ask-history-panel.md](../dev-docs/archived/pbi/2026-11-01-02-feat-ask-history-panel.md) | ✨機能追加 | 0.64 | 0.75 | ✅ 完了。01 と同点のため基盤側先行。一覧は新パネル側で直接読み込む |
| ~~03~~ | [2026-11-01-03-feat-research-report-panel.md](../dev-docs/archived/pbi/2026-11-01-03-feat-research-report-panel.md) | ✨機能追加 | 0.42 | 0.75 | ✅ 完了。対象解決の新規性が高く確信度を下げた。対象は保存済みコレクション選択 |
| ~~04~~ | [2026-11-01-04-fix-history-panel-slimming.md](../dev-docs/archived/pbi/2026-11-01-04-fix-history-panel-slimming.md) | 🔧非機能追加 | 0.72 | 0.5 | ✅ 完了。スコア最上位だが 01〜03 への依存により最後。履歴スリム化＋文書更新 |
| ~~05~~ | [2026-11-01-05-feat-saved-collections-first-condition.md](../dev-docs/archived/pbi/2026-11-01-05-feat-saved-collections-first-condition.md) | ✨機能追加 | 0.56 | 0.5 | ✅ 完了。初期利用者の初回作成導線。現配置に合わせパネル内完結の案内 |

### 2026-10-31 次フェーズやること/やらないこと（ブレスト、9件＋後発起票1件） ― ✅ 10件完了・アーカイブ済み（01-10）

ブレスト報告書（仕様ギャップ × ユーザージャーニー × 類似ツール比較、docs/superpowers/specs/2026-10-31-next-phase-do-dont-design.md）のやること候補9件をRICE採点してPBI化。10 は PBI 07 の着手前検証で発見した照合不整合の後発起票で、07 のレシピ前提を成立させるため 07 より先に実装した。詳細は [2026-10-31-00-backlog-next-phase-do-dont.md](2026-10-31-00-backlog-next-phase-do-dont.md)。実装記録は下の「アーカイブ履歴」を参照。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

### 2026-10-25 gateway理由保持 ― ✅ 1件完了・アーカイブ対象（12）

PBI 08 の AC4 から分離。admission拒否の `reason` が gateway 正規化で汎用文に置換される問題。handlerでの写し（union・gateway無変更）で解決。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---:|---:|---:|---|
| ✅ 12 | [2026-10-25-12-gateway-reason-fidelity.md](../dev-docs/archived/pbi/2026-10-25-12-gateway-reason-fidelity.md) | 🔧非機能追加 | - | - | ✅ 完了（2026-10-26: 単体＋gateway透過pin緑・3立場Why記録）。PBI 08 の AC4 を充足 |

### 2026-10-25 依存ゲート二層化 ― ✅ 1件完了・アーカイブ済み（11） 🔧非機能追加 RICE順: ~~11(4.8)~~

node-forge 受容（DEPENDINGS.md 第 6 章）を前提に、CI / release の監査スコープ差と validate の audit 欠落を直した単独 PBI。dev-only は warn＋到達可能性メモ、本番混入は fail の二層判定。実装記録は [2026-10-25-11-backlog-deps-gate-two-tier.md](../dev-docs/archived/pbi/2026-10-25-11-backlog-deps-gate-two-tier.md)。6.9.60。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ✅ 11 | [2026-10-25-11-backlog-deps-gate-two-tier.md](../dev-docs/archived/pbi/2026-10-25-11-backlog-deps-gate-two-tier.md) | 🔧非機能追加 | 4.8 | 1 | ✅ 完了。二層判定は check-deps.mjs、日常認知は validate 内 audit warn |

### 2026-10-24 建築改善ループ第3弾（improve-codebase-architecture、8件） ― ✅ 8件完了・アーカイブ済み（01-08） 🔧非機能追加 RICE順: ~~01(12)~~ → ~~02(8)~~ → ~~03(8)~~ → ~~04(6.4)~~ → ~~05(5.3)~~ → ~~06(4.8)~~ → ~~07(3.2)~~ → ~~08(3.2)~~

建築診断第3弾（永続化スライス＋AI/信頼/構成、HTMLレポート出力）+ pbi-backlog-prioritizer + autonomous-task-closer で自律実装・検証してアーカイブ。8 件すべて実装（バッチ1の4並列 → バッチ2の2並列 → バッチ3の2並列）。RICE 詳細・依存グラフは [2026-10-24-00-backlog-architecture-1024c.md](../dev-docs/archived/pbi/2026-10-24-00-backlog-architecture-1024c.md)。最終ゲート `npm run validate` 緑（1166ファイル・17255テスト）。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

### 2026-10-24 建築改善ループ第2弾（improve-codebase-architecture、8件） ― ✅ 8件完了・アーカイブ済み（01-08） 🔧非機能追加 RICE順: ~~01(16)~~ → ~~02(10)~~ → ~~03(7.5)~~ → ~~04(7.2)~~ → ~~05(5.8)~~ → ~~06(5.3)~~ → ~~07(4.3)~~ → ~~08(4)~~

建築診断第2弾（録画スライス＋popup/サービス群、HTMLレポート出力）+ pbi-backlog-prioritizer + autonomous-task-closer で自律実装・検証してアーカイブ。8 件すべて実装（バッチ1の4並列 → バッチ2の3並列 → バッチ3）。RICE 詳細・依存グラフは [2026-10-24-00-backlog-architecture-1024b.md](../dev-docs/archived/pbi/2026-10-24-00-backlog-architecture-1024b.md)。最終ゲート `npm run validate` 緑（1161ファイル・17149テスト）。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

### 2026-10-24 建築改善ループ（improve-codebase-architecture、8件） ― ✅ 8件完了・アーカイブ済み（01-08） 🔧非機能追加 RICE順: ~~01(12)~~ → ~~02(7.2)~~ → ~~03(6)~~ → ~~04(4.3)~~ → ~~05(4)~~ → ~~06(4)~~ → ~~07(4)~~ → ~~08(2.4)~~

建築診断（codebase-design 語彙、2領域の並列探索、HTMLレポート出力）+ pbi-backlog-prioritizer + autonomous-task-closer で自律実装・検証してアーカイブ。8 件すべて実装（バッチ1の4並列 → バッチ2 → バッチ3の2並列 → バッチ4）。RICE 詳細・依存グラフは [2026-10-24-00-backlog-architecture-1024.md](../dev-docs/archived/pbi/2026-10-24-00-backlog-architecture-1024.md)。最終ゲート `npm run validate` 緑（1155ファイル・17062テスト）。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

### 2026-10-23 adversarial-code-review 診断（round2 差分、11件） ― ✅ 11件完了・アーカイブ済み（01-11） 🔧非機能追加 RICE順: ~~01(24)~~ → ~~02(13.3)~~ → ~~03(10)~~ → ~~04(6.7)~~ → ~~05(6)~~ → ~~06(5.3)~~ → ~~07(5)~~ → ~~08(4.3)~~ → ~~09(4)~~ → ~~10(3.3)~~ → ~~11(2.1)~~

/adversarial-code-review 診断 + autonomous-task-closer で自律実装・検証してアーカイブ。11 件すべて実装（5 バッチ: A4並列 → B3並列 → C/D単独 → E1体2件）。RICE 詳細・依存グラフ・却下一覧は [2026-10-23-00-backlog-adversarial-1023.md](../dev-docs/archived/pbi/2026-10-23-00-backlog-adversarial-1023.md)。最終ゲート `npm run validate` 緑（1152ファイル・17033テスト）。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

### 2026-10-23 リファクタリング診断 round2（yasumaro-refactor、12件） ― ✅ 12件完了・アーカイブ済み（01-12） 🔧非機能追加 RICE順: ~~01(52)~~ → ~~02(36)~~ → ~~03(24)~~ → ~~04(18.7)~~ → ~~05(15)~~ → ~~06(13.3)~~ → ~~07(10.7)~~ → ~~08(9.6)~~ → ~~09(9.6)~~ → ~~10(5)~~ → ~~11(2.7)~~ → ~~12(2.7)~~

/yasumaro-refactor 診断 + arch-delivery-loop で自律実装・検証してアーカイブ。9 件実装 + 3 件判断 close（NN11・NN12 は現状維持、NN10 は inline 実施）。NN08 の行渡し統一で対象外 O1 も解消済み（複数行 pin 追加）。RICE 詳細・依存グラフ・対象外リスト・飽和根拠は [2026-10-23-00-backlog-refactor-round2.md](../dev-docs/archived/pbi/2026-10-23-00-backlog-refactor-round2.md)。最終ゲート `npm run validate` 緑（1151ファイル・16984テスト）。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

### 2026-10-23 新機能5候補(M6見送り) ― ✅ 4件完了（06/07/09/10）・🔶 1件部分実装（08: AC4とheaded E2E残）

新機能観点の棚卸し(M1〜M6)のうちM1/M2/M3/M4/M5をPBI化。M6は見送り。詳細は [2026-10-23-00-backlog-yasumaro-newfeat.md](2026-10-23-00-backlog-yasumaro-newfeat.md)。07/10は06と独立のため並列着手可。08/09は06確定後に着手する。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ✅ 06 | [2026-10-23-06-feat-saved-collections.md](../dev-docs/archived/pbi/2026-10-23-06-feat-saved-collections.md) | feat | 640 | 2.0人週相当 | ✅ 完了（2026-10-25: 改名・複製・自動タグ規則＋取消・フォールバック・M1/M3入力。E2E 9/9・単体50件超・レビュー指摘なし） |
| ✅ 07 | [2026-10-23-07-feat-entry-friction.md](../dev-docs/archived/pbi/2026-10-23-07-feat-entry-friction.md) | feat | 480 | 1.5人週相当 | ✅ 完了（2026-10-25: 一括スターE2E 15/15・レビュー指摘なし・SETUP_GUIDEに3入口追記。omnibox実UIはowner手動と併用） |
| ✅ 08 | [2026-10-23-08-feat-ask-history.md](../dev-docs/archived/pbi/2026-10-23-08-feat-ask-history.md) | feat | 448 | 2.5人週相当 | ✅ 完了（2026-10-30: コアQA経路＋FTS/LIKE実エンジン統合テスト＋P0/P1修正済み。AC4はPBI 12で解決済み。回答系headed E2E 2件は@interaction・owner手動） |
| ✅ 09 | [2026-10-23-09-feat-research-report.md](../dev-docs/archived/pbi/2026-10-23-09-feat-research-report.md) | feat | 400 | 2.0人週相当 | ✅ 完了（2026-10-25: 4節・引用・送達/再送・偽成功なし。E2E 4/4・レビュー修正済み・SETUP_GUIDE追記） |
| ✅ 10 | [2026-10-23-10-feat-domain-intel.md](../dev-docs/archived/pbi/2026-10-23-10-feat-domain-intel.md) | feat | 240 | 2.0人週相当 | ✅ 完了（2026-10-25: 偏り表示・提案適用/取消・縮退。E2E 6/6・レビュー済み・ANALYTICS_GUIDE日英追記） |

### 2026-10-23 yasumaro棚卸し第2弾5候補 ― ✅ 5件完了・アーカイブ済み（01-05）

2026-10-23の棚卸し第2弾(G〜LのうちG/H/I/J/K) をpbi-backlog-prioritizerでPBI化。Lは見送り。詳細は [2026-10-23-00-backlog-yasumaro-review2.md](2026-10-23-00-backlog-yasumaro-review2.md)。02/04/05は独立のため並列着手可。03は01の作法（policy SSOT）確定済み、これに従う。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ✅ 01 | [2026-10-23-01-feat-egress-ledger.md](../dev-docs/archived/pbi/2026-10-23-01-feat-egress-ledger.md) | feat | 1066 | 1.5人週相当 | ✅ 完了・アーカイブ済み（2026-10-30）。政策エンジン+UI+監査台帳最小形+3文書更新。validate exit 0（16727 tests） |
| ✅ 02 | [2026-10-23-02-feat-adaptive-recording.md](../dev-docs/archived/pbi/2026-10-23-02-feat-adaptive-recording.md) | feat | 576 | 2.5人週相当 | ✅ 完了（2026-10-26: 分類・ゲート・UI・NULL解消。レビュー指摘なし・RECORDING_CONDITIONS日英。動画通しはowner手動） |
| ✅ 03 | [2026-10-23-03-feat-ai-cascade.md](../dev-docs/archived/pbi/2026-10-23-03-feat-ai-cascade.md) | feat | 560 | 2.0人週相当 | ✅ 完了（2026-10-25レビュー済み。指摘なし。表示面の消費者は将来作業） |
| ✅ 04 | [2026-10-23-04-feat-portability-moat.md](../dev-docs/archived/pbi/2026-10-23-04-feat-portability-moat.md) | feat | 267 | 1.5人週相当 | ✅ 完了（2026-10-26: アーカイブE2E 5緑・CSV/JSON E2E 3/3・レビュー指摘なし・LOG_EXPORT_IMPORT_GUIDE日英に列定義） |
| ✅ 05 | [2026-10-23-05-refactor-sustainable-maintenance.md](../dev-docs/archived/pbi/2026-10-23-05-refactor-sustainable-maintenance.md) | refactor | 160 | 1.5人週相当 | ✅ 完了（2026-10-26: ダイジェスト・折りたたみ・提案往復E2E 9/9・レビュー指摘なし・SETUP_GUIDE日英に手順。削除物なしのためparity対象なし） |

### 2026-10-22 yasumaro棚卸し6候補 ― ✅ 2件完了（01/02）・🔶 4件部分実装（03類似クラスタ土台・04集計経路・05最小ペイロード・06失敗可視化の語彙完了）

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---:|---:|---:|---|
| ✅ 01 | [2026-10-22-01-refactor-storage-catalog-ssot.md](../dev-docs/archived/pbi/2026-10-22-01-refactor-storage-catalog-ssot.md) | refactor | 800 | 2.0人週相当 | ✅ 完了（2026-10-26: 三角形pin 9緑・Gist egress 3pin緑・レビュー指摘なし・ARCHITECTURE_MAPにSSOT行）。wa-sqlite削除はゲート後 |

2026-10-22の棚卸し応答(A〜F)をpbi-backlog-prioritizerでPBI化。詳細は [2026-10-22-00-backlog-yasumaro-review.md](2026-10-22-00-backlog-yasumaro-review.md)。02/04は01と独立のため並列着手可。03/05は01の作法確定後に着手する。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| ✅ 01 | ~~[2026-10-22-01-refactor-storage-catalog-ssot.md](../dev-docs/archived/pbi/2026-10-22-01-refactor-storage-catalog-ssot.md)~~ → ✅ 01完了（上段に記録） | refactor | 800 | 2.0人週相当 | 土台。A/Dが依存。wa-sqlite部分はゲート後 |
| ✅ 02 | [2026-10-22-02-feat-onboarding-light.md](../dev-docs/archived/pbi/2026-10-22-02-feat-onboarding-light.md) | feat | 480 | 1.0人週相当 | ✅ 完了（2026-10-26: バナーE2E 6/6・レビュー指摘なし・README日英＋OBSIDIAN_SETUP_GUIDEに前提追記） |
| ✅ 03 | [2026-10-22-03-feat-meta-summary-semantic-recall.md](../dev-docs/archived/pbi/2026-10-22-03-feat-meta-summary-semantic-recall.md) | feat | 427 | 3.0人週相当 | ✅ 完了（2026-10-30: クラスタ表示・週次バッチ・文字gram選定・RRF融合・15文書コーパス。第三者レビュー指摘修正済み（クラスタ境界制御・完了前週統一・単調性ガード）） |
| ✅ 04 | [2026-10-22-04-feat-session-timeline-reminders.md](../dev-docs/archived/pbi/2026-10-22-04-feat-session-timeline-reminders.md) | feat | 320 | 2.5人週相当 | ✅ 完了（2026-10-30: 再生モデル・SW配線・候補照会・TODO・E2E通し 3 pin。第三者レビュー指摘修正済み（masked_count・アラーム get-then-create・改行注入）） |
| ✅ 05 | [2026-10-22-05-feat-webhook-export.md](../dev-docs/archived/pbi/2026-10-22-05-feat-webhook-export.md) | feat | 320 | 1.0人週相当 | ✅ 完了（2026-10-30: mount配線・SW発火配線・送信路・オプション UI 29 パネル目。第三者レビュー指摘修正済み（PII マスキング・URL 冪等キー・fail-closed 判定）） |
| ✅ 06 | [2026-10-22-06-feat-capture-expansion.md](../dev-docs/archived/pbi/2026-10-22-06-feat-capture-expansion.md) | feat | 200 | 3.0人週相当 | ✅ 完了（2026-10-30: SPA再スキャン E2E 通し・診断配線。PDF は対象外を明記。第三者レビュー指摘修正済み（outcome 正規化・baseline 成功ゲート）） |

### 2026-10-21 対象外・owner 判断処理（なぜなぜ分析 43 回、fix/feat 12件） ― ✅ 12件完了・アーカイブ済み（01-12） / ⬜ 0件残 実施順: ~~01~~ → ~~02~~ → ~~03~~ → ~~04~~ → ~~05~~ → ~~06~~ → ~~07~~ → ~~08~~ → ~~09~~ → ~~10~~ → ~~11~~ → ~~12~~

### 2026-10-20 リファクタリング診断（yasumaro-refactor、24件） ― ✅ 24件完了・アーカイブ済み（01-06・08-11・13-24） / ⬜ 0件残 🔧非機能追加 RICE順: ~~01(76)~~ → ~~02(60)~~ → ~~03(58)~~ → ~~04(50)~~ → ~~05(48)~~ → ~~06(42)~~ → ~~07(38)~~ → ~~08(32)~~ → ~~09(30)~~ → ~~10(30)~~ → ~~11(24)~~ → ~~12(24)~~ → ~~13(20)~~ → ~~14(20)~~ → ~~15(20)~~ → ~~16(18)~~ → ~~17(18)~~ → ~~18(15)~~ → ~~19(14)~~ → ~~20(14)~~ → ~~21(13)~~ → ~~22(12)~~ → ~~23(12)~~ → ~~24(8)~~

`/yasumaro-refactor` による読み取り専用診断（7 レンズ、リポジトリ全体、4 パス: 9 体の走査 + 主スレッド横断）で約 190 件の発見を 24 PBI + 対象外 17 件へ統合。コード変更は一切行っていない。RICE 詳細・依存グラフ・対象外リスト・飽和根拠は [2026-10-20-00-backlog-refactor-scan.md](2026-10-20-00-backlog-refactor-scan.md)。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---|---:|---:|---|
| （すべて完了・アーカイブ済み。実装記録は [dev-docs/archived/pbi/](../dev-docs/archived/pbi/) を参照） | | | | | |

実行順の推奨: RICE 順。**02 と 03 は同じ catch ブロックを触ることが多いため 1 ブランチでの同時実施を推奨**。07（死にコード削除）を先にすると 08・21 が縮小する。対象外リスト（fix 型・17 件）と依存グラフは [2026-10-20-00-backlog-refactor-scan.md](2026-10-20-00-backlog-refactor-scan.md)。

### 2026-10-20 code-review・簡素化パス由来の発見（6件） ― ✅ 6件すべて完了（01〜06） 🔧非機能追加 RICE順: ~~01~~ → ~~02~~ → ~~03~~ → ~~04~~ → ~~05~~ → ~~06~~

2026-10-20 の code-simplifier パス（ブランチ 1020a、src/ 全体簡素化 29 ファイル + 新規 1 ファイル）と、その差分に対する code-review で出た Suggestions 3 件と未適用発見のうち PBI 化対象 3 件。RICE で採点し、ファイル名の NN を着手順とした。意図的判断の 2 件（encryptionSession.ts:274 の session-rescue、privacyConsent.ts:375 の docListener）は rejected として PBI 化せず。**6 件すべて 2026-10-20 に完了・アーカイブ済み（下のアーカイブ履歴を参照）。01-05 は 5 体並列実装、06 は単独実装。**

詳細と rejected 2 件: [2026-10-20-00-backlog-review-findings.md](2026-10-20-00-backlog-review-findings.md)

### 2026-10-19 PBI 05 の実装・独立レビュー由来の発見（12件） ― ✅ 13件すべて完了（01〜13） 🔧非機能追加 RICE順: ~~01~~ → ~~02~~ → ~~03(600)~~ → ~~10(480)~~ → ~~11(400)~~ → ~~04(400)~~ → ~~05(400)~~ → ~~06(320)~~ → ~~12(300)~~ → ~~07(160)~~ → ~~08(100)~~ → ~~09(67)~~ → ~~13(100)~~

PBI 2026-10-18-01 / 05 / 08 の実装と独立レビュー、およびその後の検証で見つかった **run-2 の 25 件には含まれない新規発見 9 件**（01〜09）。RICE で採点し、ファイル名の NN を着手順とした（同日中の起票なので、当初 01 / 02 として作った 2 件は採点し直して 03 / 06 に振り直した）。その後 **PBI 02 の独立レビューが同意ゲートの穴を 4 件実証**し、10・11 として追加起票、inventory 中に別途見つけた同意レコードのエクスポートを 12 として起票した（NN は起票順のため RICE 順とは一致しない。`10` は RICE 480 で 03 に次ぐ 2 番目、`11` は 400 で 04/05 と同点、`12` は 300）。

| NN | PBI | 種別 | RICE | SP | 根拠の要点 |
|---|---|---:|---:|---:|---|

進め方: **同意系（03 → 10 → 11 → 07）を先に**まとめると、同意の実効性（受付・実行時・表示）を 1 期で閉じられる。**redirect 系（04/05/06）は一括**が効率的（05 で宣言を 1 箇所に戻すと 06 の適用が各 1 行になり、04 の E2E が全経路を覆える）。01・02 は完了・アーカイブ済み（2026-10-19）。

### 2026-10-18 security-audit run-2（25件） ― ✅ コード作業は全件完了・アーカイブ済み / 残はowner手動観測のみ（自動化不能分） 🔧非機能追加（ブロッカー調査済・W0確定 2026-10-23）

security-audit run-2（source ref `d49d70a3`、リポジトリ全体、profile: standard）の needs_validation 25件を RICE 採点して PBI 化。**confirmed 0件**（OS-enforced sandbox 不在の source-only 実行のため confirmed は原理的に出ない）。rejected 4件はソース反証済みで PBI 化せず。

**2026-10-18 にブロッカー調査を完了**: 25件中 **18件は局所再現（vitest）で欠陥を実証**、3件（02/03/16）は仕様・公開情報でブロッカー解消、4件（01/08/17/25）は構造確定のうえブラウザ実機観測が残る。調査により Reach/Impact/Confidence が動いたため **RICE を再計算し、実行順が変わった**（下の表は初回採点時の順位で、ファイル名の NN もそのまま）。**改訂スコアと推奨実行順、owner アクション（`~/.npmrc` のクリーンアップ等）は [2026-10-18-00-backlog-security-audit-run2.md](2026-10-18-00-backlog-security-audit-run2.md) の「ブロッカー調査結果」を参照。** 各 PBI 末尾にも「調査結果（2026-10-18）」を追記済み。

**2026-10-19 に 01 / 08 / 05 を完了**: 01+08（AI 経路＋Obsidian 経路の `redirect:'error'` 統一、共通 seam `NO_REDIRECT_FETCH_POLICY`）は PR #180、05（同意撤回・拒否の保全）は完了記録参照。3件とも独立レビュー済み・`npm run validate` 緑でアーカイブ。残り 22件の実行順は下表／バックログのとおり。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ✅ 15 | [2026-10-18-15-fix-hmac-kek-fail-open.md](../dev-docs/archived/pbi/2026-10-18-15-fix-hmac-kek-fail-open.md) | fix | 750 | 2.0 | 選択肢2・3実装済み、選択肢1はowner裁定（追加UI不要）で完了・アーカイブ済み。残はeviction実機観測のみ（quota免除は6.9.52でe2e pin化済み） |
| ✅ 20 | [2026-10-18-20-fix-session-lock-fanout.md](../dev-docs/archived/pbi/2026-10-18-20-fix-session-lock-fanout.md) | fix | 400 | 1.0 | 選択肢2・3実装済み、宛先修正は10-21-12で完了・アーカイブ済み。残はowner実機観測のみ（受信側遷移は6.9.52でe2e pin化済み） |
| ✅ 25 | [2026-10-18-25-fix-gist-egress-csp-declare.md](../dev-docs/archived/pbi/2026-10-18-25-fix-gist-egress-csp-declare.md) | fix | 80 | 1.0 | ブロッカー解決済み・6.9.52でe2e 3pin化済み。残は実PAT認証のowner確認のみ（自動化不能） |

実行順（B1→B5）: B1 = ~~01/08/14/16~~(2026-10-19・20 完了)/~~23~~(完了) → B2 = ~~02/04/07/09/11/24~~ 完了 → B3 = ~~05/13/20/21/22~~ 完了（20の宛先修正は10-21-12で完了） → B4 = ~~03/06/10/12/15/17/19~~ 完了（15は選択肢2・3実装＋選択肢1裁定で完了） → B5 = ~~18/25~~(完了。25はe2e 3pin＋実PATのみowner残)。横断的な owner ブロッカー6件（MV3 sendMessage の自己配送 / storage.local の prefix セマンティクス / IDB eviction / npm ミラー / DownloadItem.id の持続性 / Obsidian の空白区切りリンク描画）は各PBIのブロッカー欄と backlog に記載。

TODO（起票済み 2026-10-20）: **fan-out 宛先修正**は [2026-10-20-feat-session-lock-fanout-destination.md](../dev-docs/archived/pbi/2026-10-20-feat-session-lock-fanout-destination.md) として起票し、[2026-10-21-12-feat-session-lock-fanout-destination.md](../dev-docs/archived/pbi/2026-10-21-12-feat-session-lock-fanout-destination.md) で実装・アーカイブ済み（6.9.52でe2e pin追加）。残はowner実機観測のみ。

### 2026-10-20 トリガー検証（外部ブロッカー再確認） ― 🔵 監視継続

- **TypeScript 7 移行**（2026-09-26-12）: PR #217 で oxlint 経路により TypeScript 7.0.2 へ移行完了（[アーカイブ済み](../dev-docs/archived/pbi/2026-09-26-12-backlog-typescript-7-adoption.md)）。残置ルートの監視は終了。
- **Stryker Vitest 5 runner**（2026-09-27-02）: [stryker-js#6210](https://github.com/stryker-mutator/stryker-js/issues/6210) は open のまま（2026-10-14 更新）。名前フィルタ問題の修正リリースは未発行。トリガー未発火を再確認。

### 2026-10-17 壁打ち（セッション一括削除＋自動保存の一時停止） ― ✅ 2件完了・アーカイブ済み ✨機能追加 RICE順: 01 → 02

壁打ちで2候補を確定し RICE 採点して PBI 化。依存なし・並列実装可だが着手順は RICE 順。採点・なぜなぜ分析の詳細は [2026-10-17-00-backlog-research-pause.md](../dev-docs/archived/pbi/2026-10-17-00-backlog-research-pause.md)（アーカイブ済み）。Subagent-Drivenで全13タスクを実装・レビューし、最終全体レビューの指摘2件（期限切れ表示・再開失敗分岐）を修正して最終validate緑（1094ファイル・16377テスト）でアーカイブ。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| ✅ 01 | [2026-10-17-01-feat-pause-autosave-temporarily.md](../dev-docs/archived/pbi/2026-10-17-01-feat-pause-autosave-temporarily.md) | feat | 128 | 5.0 | ✅ 完了。二層ゲート・Background所有アラーム・概算表示・ポップアップUI。最終validate緑 |
| ✅ 02 | [2026-10-17-02-feat-research-session-bulk-delete.md](../dev-docs/archived/pbi/2026-10-17-02-feat-research-session-bulk-delete.md) | feat | 32 | 5.0 | ✅ 完了。3階層チェック＋2段階確認＋再fetch再グループ。最終validate緑 |

実行順: 01 → 02（RICE順、依存なし）。残フォローアップ: popup init-skip耐性（別タスク化）・onChanged refreshテスト・fail-open系logDebug（いずれも非ブロッカー）。

### 2026-10-16 アーキテクチャ深掘りラウンド（arch-1016） ― ✅ 12件完了・アーカイブ済み 🔧非機能追加

improve-codebase-architecture の4領域並列探索で12候補（Strong 6・Worth 6）をRICE順に自律実装・検証してアーカイブ。B1（01/02/03/04）→B2（06/07/08/09）→B3（05/12＋11）→B4（10）の依存順バッチ。RICE詳細は [2026-10-16-00-backlog-arch-1016.md](../dev-docs/archived/pbi/2026-10-16-00-backlog-arch-1016.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| ✅ 01 | [2026-10-16-01-refactor-import-postprocess-seam.md](../dev-docs/archived/pbi/2026-10-16-01-refactor-import-postprocess-seam.md) | refactor | 64 | 2.0 | ✅ 完了。finalize集約＋repo/signer注入。105件緑 |
| ✅ 02 | [2026-10-16-02-refactor-archive-validate-singlesource.md](../dev-docs/archived/pbi/2026-10-16-02-refactor-archive-validate-singlesource.md) | refactor | 48 | 2.0 | ✅ 完了。wire validate撤去＋入口委譲。523件緑 |
| ✅ 03 | [2026-10-16-03-refactor-provider-factory-singleseam.md](../dev-docs/archived/pbi/2026-10-16-03-refactor-provider-factory-singleseam.md) | refactor | 48 | 2.0 | ✅ 完了。生成関数1本注入。399件緑 |
| ✅ 04 | [2026-10-16-04-refactor-recovery-owner-function.md](../dev-docs/archived/pbi/2026-10-16-04-refactor-recovery-owner-function.md) | refactor | 31.5 | 2.0 | ✅ 完了。decideRecoveryOwner＋StepFailureError。72件緑 |
| ✅ 05 | [2026-10-16-05-refactor-http-hooks-unify.md](../dev-docs/archived/pbi/2026-10-16-05-refactor-http-hooks-unify.md) | refactor | 21 | 3.0 | ✅ 完了。Hook1組化。425件緑 |
| ✅ 06 | [2026-10-16-06-refactor-encrypted-export-codec.md](../dev-docs/archived/pbi/2026-10-16-06-refactor-encrypted-export-codec.md) | refactor | 18.7 | 3.0 | ✅ 完了。codec別module＋表テスト29件 |
| ✅ 07 | [2026-10-16-07-refactor-gate-decision-shim.md](../dev-docs/archived/pbi/2026-10-16-07-refactor-gate-decision-shim.md) | refactor | 12 | 1.0 | ✅ 完了。shim撤去＋表駆動pin。484件緑 |
| ✅ 08 | [2026-10-16-08-refactor-op-enumeration-derived.md](../dev-docs/archived/pbi/2026-10-16-08-refactor-op-enumeration-derived.md) | refactor | 11.7 | 3.0 | ✅ 完了。2層ループ化＋表駆動48件。worker-switchはSTAGED |
| ✅ 09 | [2026-10-16-09-refactor-retry-savephase-unify.md](../dev-docs/archived/pbi/2026-10-16-09-refactor-retry-savephase-unify.md) | refactor | 10 | 3.0 | ✅ 完了。saveRetry＋RetryContext。493件緑 |
| ✅ 10 | [2026-10-16-10-refactor-ai-settings-valueobject.md](../dev-docs/archived/pbi/2026-10-16-10-refactor-ai-settings-valueobject.md) | refactor | 6.7 | 3.0 | ✅ 完了。Resolved値＋受領口。413件緑 |
| ✅ 11 | [2026-10-16-11-refactor-purge-search-planner.md](../dev-docs/archived/pbi/2026-10-16-11-refactor-purge-search-planner.md) | refactor | 6.7 | 3.0 | ✅ 完了。planSettingsPurge正準＋入口fail-close。1411件緑 |
| ✅ 12 | [2026-10-16-12-refactor-migration-port-unify.md](../dev-docs/archived/pbi/2026-10-16-12-refactor-migration-port-unify.md) | refactor | 5 | 3.0 | ✅ 完了。Port一本化＋静的import。509件緑 |

実行順: B1→B2→B3→B4（依存順）。対象範囲テスト 301ファイル・3510テスト全緑、`type-check` clean、`lint` 0 errors。フルスイートは未接触領域の負荷flake（単独緑・実行毎に集合変動）のみ。

### 2026-10-16 adversarial-code-review ラウンド（adversarial-1016） ― ✅ 8件完了・アーカイブ済み 🔧非機能追加

adversarial-code-review（7a3a39e0 差分対象）の検証通過 21 件を RICE 順に PBI 化し自律実装・検証してアーカイブ。発見 109 件中 88 件は反証で却下（到達不能・pin 済み意図動作・パーサ正規化・MV3 制約）。RICE 採点・却下記録の詳細は [2026-10-16-00-backlog-adversarial-1016.md](../dev-docs/archived/pbi/2026-10-16-00-backlog-adversarial-1016.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| ✅ 01 | [2026-10-16-01-fix-export-batch-tags-time.md](../dev-docs/archived/pbi/2026-10-16-01-fix-export-batch-tags-time.md) | fix | 108 | 0.5 | ✅ 完了。batch の tags/時刻受渡し＋空行保持＋U+2028統一。34件緑 |
| ✅ 02 | [2026-10-16-02-fix-openai-missing-apikey-gate.md](../dev-docs/archived/pbi/2026-10-16-02-fix-openai-missing-apikey-gate.md) | fix | 96 | 0.5 | ✅ 完了。checkCredentials 2箇所を gate。ai 395件緑 |
| ✅ 03 | [2026-10-16-03-fix-migration-backup-terminal-state.md](../dev-docs/archived/pbi/2026-10-16-03-fix-migration-backup-terminal-state.md) | fix | 64 | 1.0 | ✅ 完了。空終端＋不一致終端（remove+done）。41件緑 |
| ✅ 04 | [2026-10-16-04-fix-settings-import-units-strip.md](../dev-docs/archived/pbi/2026-10-16-04-fix-settings-import-units-strip.md) | fix | 36 | 0.5 | ✅ 完了。バイト換算＋返却/保存一致。95件緑 |
| ✅ 05 | [2026-10-16-05-fix-headerdetector-url-hash-log.md](../dev-docs/archived/pbi/2026-10-16-05-fix-headerdetector-url-hash-log.md) | fix | 32 | 0.25 | ✅ 完了。2箇所を urlHash 化。24件緑 |
| ✅ 06 | [2026-10-16-06-fix-clamplimit-default-constant.md](../dev-docs/archived/pbi/2026-10-16-06-fix-clamplimit-default-constant.md) | fix | 20 | 0.25 | ✅ 完了。定数一本化＋pin。35件緑 |
| ✅ 07 | [2026-10-16-07-fix-focustrap-outside-escape.md](../dev-docs/archived/pbi/2026-10-16-07-fix-focustrap-outside-escape.md) | fix | 10 | 1.0 | ✅ 完了。document 束縛＋focusin 再捕捉。29件緑 |
| ✅ 08 | [2026-10-16-08-chore-publish-robustness-bundle.md](../dev-docs/archived/pbi/2026-10-16-08-chore-publish-robustness-bundle.md) | chore | 8 | 1.5 | ✅ 完了。10件束。34件緑（repeats=10 安定） |

実行順: B1（01／05／06 並列）＋ B2・B3（02／04／07／03／08 並列、ファイル非重複）。旧挙動 pin 2件（OpenAIProvider・markdownJoinSafety）を新仕様に更新。最終 `npx vitest run` 1078ファイル・16205テスト全緑、`npm run type-check` clean、`npm run lint` 0 errors。

### 2026-10-16 checking-team Low 残課題ラウンド（checking-team-1016） ― ✅ 11件完了・アーカイブ済み 🔧非機能追加

Checking Team レビュー（2026-10-16、総合 92.9/100・ランク S）の Low 残課題 11 件を RICE 順に自律実装・検証してアーカイブ。
RICE 採点・依存・バッチ計画の詳細は [2026-10-16-00-backlog-checking-team-1016.md](../dev-docs/archived/pbi/2026-10-16-00-backlog-checking-team-1016.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---:|---|
| ✅ 01 | [2026-10-16-01-fix-unknown-subtype-fail-open.md](../dev-docs/archived/pbi/2026-10-16-01-fix-unknown-subtype-fail-open.md) | fix | 12.0 | 1.0 | ✅ 完了。interpretSubtypeSpec を fail-closed 化。messaging 454件緑・tsc clean |
| ✅ 02 | [2026-10-16-02-fix-getmessageor-japanese-fallback.md](../dev-docs/archived/pbi/2026-10-16-02-fix-getmessageor-japanese-fallback.md) | fix | 6.0 | 0.5 | ✅ 完了。9文字列を英語化＋言語テスト。settings 792件緑・check-i18n 緑 |
| ✅ 03 | [2026-10-16-03-fix-log-severity-unification.md](../dev-docs/archived/pbi/2026-10-16-03-fix-log-severity-unification.md) | fix | 6.0 | 0.25 | ✅ 完了。logDebug→logWarn＋新規1件。Red/Green 確認済み |
| ✅ 04 | [2026-10-16-04-fix-is-deleted-double-predicate.md](../dev-docs/archived/pbi/2026-10-16-04-fix-is-deleted-double-predicate.md) | fix | 4.5 | 1.0 | ✅ 完了。所有権をビルダー側に一本化。offscreen 1255件緑 |
| ✅ 05 | [2026-10-16-05-fix-opfs-load-shed-retry.md](../dev-docs/archived/pbi/2026-10-16-05-fix-opfs-load-shed-retry.md) | fix | 4.3 | 1.5 | ✅ 完了。bounded 待機（3回×5ms・注入SleepFn）。offscreen 1258件緑 |
| ✅ 06 | [2026-10-16-06-fix-fieldvalidation-japanese-hardcode.md](../dev-docs/archived/pbi/2026-10-16-06-fix-fieldvalidation-japanese-hardcode.md) | fix | 4.0 | 1.0 | ✅ 完了。新キー双側追加＋ロケール別3件。settings 795件緑 |
| ✅ 07 | [2026-10-16-07-fix-local-sqlite-error-code.md](../dev-docs/archived/pbi/2026-10-16-07-fix-local-sqlite-error-code.md) | fix | 4.0 | 0.5 | ✅ 完了。10箇所を STORAGE_READ_FAILURE へ。panels 929件緑 |
| ✅ 08 | [2026-10-16-08-fix-privacy-mode-compat-info.md](../dev-docs/archived/pbi/2026-10-16-08-fix-privacy-mode-compat-info.md) | fix | 2.4 | 1.0 | ✅ 完了。getExportValidationError＋version 判定土台。88件緑 |
| ✅ 09 | [2026-10-16-09-refactor-status-mirror-helper.md](../dev-docs/archived/pbi/2026-10-16-09-refactor-status-mirror-helper.md) | refactor | 2.0 | 0.5 | ✅ 完了。mirrorStatusToTop 集約。ui 112件緑 |
| ✅ 10 | [2026-10-16-10-refactor-manifest-localhost-gate.md](../dev-docs/archived/pbi/2026-10-16-10-refactor-manifest-localhost-gate.md) | refactor | 1.6 | 1.0 | ✅ 完了。宣言付き削除の受理＋red-side 維持。21件緑 |
| ✅ 11 | [2026-10-16-11-chore-remove-e2e-probe-attributes.md](../dev-docs/archived/pbi/2026-10-16-11-chore-remove-e2e-probe-attributes.md) | chore | 0.8 | 0.5 | ✅ 完了。6箇所除去。content 534件緑（headed E2E 未検証） |

実行順: W1（01／03／04／09／11 並列）→ W2（02→06 直列／05／07／08／10 並列）。全 DoD（コードレビュー含む）完了。最終 `npm run validate` の結果は下記サマリー参照。


### 2026-10-15 rust-wasm-migration ラウンド（wasm-1015） ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

rust-wasm-migration skill による自律発見 (STEP 0: 棚卸し → 候補走査 → プローブ実測)。既存 4 クレートは移植・配線済み (sentence-dedup は content-script CSP で配線不能確定) のため、新規 Rust 移植は見送り、唯一の計算律速区間 (export render) は TS 側メモ化へ転換して実装した。RICE 採点・実測・却下理由の詳細は [2026-10-15-00-backlog-rustwasm-1015.md](../dev-docs/archived/pbi/2026-10-15-00-backlog-rustwasm-1015.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| ✅ 02 | [2026-10-15-02-refactor-export-timestamp-memoize.md](../dev-docs/archived/pbi/2026-10-15-02-refactor-export-timestamp-memoize.md) | refactor | 12.0 | 0.5 | ✅ 完了（`fedb89b7`）。10k 件 p50 339.2ms → 46.0ms 実測。TDD Red 先行＋--repeats=20 で 30 green。`npm run validate` exit 0（1067 files / 16066 tests passed） |

### 2026-10-15 arch-delivery-loop ラウンド（archloop-1015） ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

arch-delivery-loop skill によるコードベース全体（差分スコープ）のアーキテクチャ診断と閉ループ実行。診断レポートは `/tmp/architecture-review-20261015-053800.md`。直近 holistic-1014b が主要摩擦を解消済みのため新規候補は 1 件。RICE 採点・deferred 記録の詳細は [2026-10-15-00-backlog-archloop-1015.md](../dev-docs/archived/pbi/2026-10-15-00-backlog-archloop-1015.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| ✅ 01 | [2026-10-15-01-fix-ublock-import-i18n-seam.md](../dev-docs/archived/pbi/2026-10-15-01-fix-ublock-import-i18n-seam.md) | fix | 3.0 | 1.0 | ✅ 完了。sourceManager 直書き 9 箇所を getMessageOr seam へ＋辞書 8 キー＋console.warn 2 件を logWarn へ。F3 部分消費 |

実行順: W1（NN01 実装＋AGENTS.md 1行修正コミット、ファイル非重複）。F2 は発火条件未成立で deferred 維持。

### 2026-10-14 holistic-code-review ラウンド（holistic-1014b） ― ✅ 5件完了・アーカイブ済み 🔧非機能追加 RICE順: 01 → 02 → 03 → 04 → 05

コードベース全体の大局的レビュー（DRY／SoC／拡張性／堅牢性の4観点並列調査）。致命的コピペは解消済み、残るは層を跨ぐ手書き並列パターン。RICE採点・タイブレーク・依存・バッチ計画・なぜなぜ分析の詳細は [2026-10-14-00-backlog-holistic-1014b.md](2026-10-14-00-backlog-holistic-1014b.md)（live台帳）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---:|---|
| ✅ 01 | [2026-10-14-01-fix-robustness-two-layer-errors-locks-logs.md](../dev-docs/archived/pbi/2026-10-14-01-fix-robustness-two-layer-errors-locks-logs.md) | fix | 10.0 | 1.0 | ✅ 完了（`1afa7b25`）。空catch可視化・confirm-token上限＋pin・opfsキュー上限・flush冪等・パネルタイマー・UI console寄せ。aiUsageTracker等は実測で対応済みと判断 |
| ✅ 02 | [2026-10-14-02-refactor-gateway-send-policy-seam.md](../dev-docs/archived/pbi/2026-10-14-02-refactor-gateway-send-policy-seam.md) | refactor | 10.0 | 0.5 | ✅ 完了（`e7918862`）。sendWithPolicy新設＋2 gateway薄ラッパ化＋pin。新規4件・既存428件緑 |
| ✅ 03 | [2026-10-14-03-refactor-popup-domain-separation.md](../dev-docs/archived/pbi/2026-10-14-03-refactor-popup-domain-separation.md) | refactor | 5.3 | 1.5 | ✅ 完了（`a07bcc19`）。payload組立をmessagingへ移管＋fetcher ports＋通知seam。PII分岐等はseam済み確認 |
| ✅ 04 | [2026-10-14-04-refactor-sqlite-search-statement-twins.md](../dev-docs/archived/pbi/2026-10-14-04-refactor-sqlite-search-statement-twins.md) | refactor | 2.4 | 2.0 | ✅ 完了（`f23e91e3`）。2 seamに統一＋等価性pin10件。offscreen 1254件緑 |
| ✅ 05 | [2026-10-14-05-refactor-sync-target-yagni-cleanup.md](../dev-docs/archived/pbi/2026-10-14-05-refactor-sync-target-yagni-cleanup.md) | refactor | 2.0 | 0.5 | ✅ 完了（`09833ffa`）。experimental明記＋view派生map＋dead alias削除。ai 387件緑 |

実行順: W1（01／02／04／05並列）→ W2（03）。フォローアップF1-F4は台帳送り。

### 2026-10-12 skipped test の棚卸しと再発防止（skipped-test-cleanup） ― ✅ 4件完了・アーカイブ済み 🔧非機能追加

autonomous-task-closer（2026-10-12）が残課題として報告した skipped test を `pbi-backlog-prioritizer` で再列挙・RICE 採点して PBI 化。無条件の宣言形 skip は実測で **10 件 + 空 `describe.skip` 1 件**（当初報告の「4 箇所」はファイル数。うち 1 件を NN01 が再活性化、9 件 + 空 describe を NN02 が削除）。E2E の 8 件は実行時条件形のため候補から除外。`manifest.test.ts` の 11 件は一度台帳送り S1 にしたが、恒久 skip（かつ WAR 検証が early return で空振り）を実測したため NN03 へ昇格し、RICE 1.8 > 1.6 で lint ゲートを NN04 へ繰り下げた。RICE 採点・除外理由・台帳送り（S1 消費・S2/S3）の詳細は [2026-10-12-00-backlog-skipped-test-cleanup.md](2026-10-12-00-backlog-skipped-test-cleanup.md)（live 台帳）。全 4 件の実装・検証は autonomous-task-closer ラウンド2（2026-10-12）で完了。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| ✅ 01 | [2026-10-12-01-test-reenable-recording-pipeline-obsidian-skip.md](../dev-docs/archived/pbi/2026-10-12-01-test-reenable-recording-pipeline-obsidian-skip.md) | test | 8.0 | 0.25 | ✅ 完了。skip コメントの前提を実測で反証し、`makeOrchestrator` 第2引数へ `{ appendToDailyNote: mockAppend }` 注入形で再活性化（BDD シナリオ2 も自動化）。Red 確認済み・repeats=20 で 460 実行全 green |
| ✅ 02 | [2026-10-12-02-test-remove-dead-test-skips.md](../dev-docs/archived/pbi/2026-10-12-02-test-remove-dead-test-skips.md) | test | 4.0 | 0.25 | ✅ 完了。pin 先対応表を実測（pin 先確認できない期待 0 件）した上で 9 it.skip + 空 describe.skip を削除。skipped 9 → 0（対象ファイル）・削除跡にコメント残置なし |
| ✅ 03 | [2026-10-12-03-test-manifest-verification-permanently-skipped.md](../dev-docs/archived/pbi/2026-10-12-03-test-manifest-verification-permanently-skipped.md) | test | 1.8 | 2.0 | ✅ 完了。ソース層（wxt.config.ts ファクトリ直呼び + SSOT 完全一致・15 テスト）＋生成物層（check-manifest.mjs 拡張 + `release:check --category=manifest` を CI build job に配線・MATRIX pin）。describe.skip 分岐と early return を全廃、Red 確認（権限破壊・WAR 欠落）両方実測 |
| ✅ 04 | [2026-10-12-04-refactor-no-dead-test-skip-lint.md](../dev-docs/archived/pbi/2026-10-12-04-refactor-no-dead-test-skip-lint.md) | refactor | 1.6 | 1.5 | ✅ 完了。`local/no-dead-test-skip`（宣言形のみ報告、実行時条件形・`each` 連結形の判別含む）を `error` で導入。valid 9 / invalid 7 を `createRepeatSafeRuleTester` で pin、`--repeats=20` 178 tests green、lint 0 errors（誤検知ゼロ実証） |

実行順: RICE 順にバッチ1（NN01 / NN02 / NN03 をファイル非重複のためサブエージェント3体で並列実行）→ バッチ2（NN04 を NN02 完了後・既存違反ゼロの前提で `error` 導入）。全 4 件 `npm run validate` exit 0（1061 files / 16029 tests passed・skipped 0）でアーカイブ。スイート全体の skip は 21 → 0。

### 2026-10-11 usability E2E 失敗フォロー（usability-followup） ― ✅ 2件完了・アーカイブ済み 🔧非機能追加

NN08 中継化後の headed E2E で残った usability 3 件を切り分けて PBI 化（NN08 差分との無関係は実コードで確認済み）。同日番号（01-15）との衝突回避のため NN16-17 を使用（NN 昇順＝優先降順）。RICE 採点の詳細は [2026-10-11-00-backlog-usability-followup.md](../dev-docs/archived/pbi/2026-10-11-00-backlog-usability-followup.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| 16 | [2026-10-11-16-test-markdown-export-locale-assertion.md](../dev-docs/archived/pbi/2026-10-11-16-test-markdown-export-locale-assertion.md) | test | 2.4 | 1.0 | ✅ 完了。言語非依存の `.success` クラス断定に転換（locale固定は無効と実測）。headed 2 passed |
| 17 | [2026-10-11-17-investigate-friction-export-hang.md](../dev-docs/archived/pbi/2026-10-11-17-investigate-friction-export-hang.md) | investigate | 0.7 | 1.5 | ✅ flake 確定（病的負荷runのみ失敗・通常＋単独green）。再実行手順を記録して閉じた |

実行順: RICE 順（NN16 → NN17）。依存なし。いずれも headed 検証が必要。

### 2026-10-11 code-review 指摘フォロー（review-followup） ― ✅ 5件完了・アーカイブ済み 🔧非機能追加

`/code-review`（直近3コミット対象）の Suggestions 5 件を全件 PBI 化・実装。同日 checking-team 番号（01-10）との衝突回避のため NN11-15 を使用（NN 昇順＝優先降順）。RICE 採点・依存・バッチ計画（W1-W3）の詳細は [2026-10-11-00-backlog-review-followup.md](../dev-docs/archived/pbi/2026-10-11-00-backlog-review-followup.md)（アーカイブ済み）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| 11 | [2026-10-11-11-test-e2e-probe-key-contract.md](../dev-docs/archived/pbi/2026-10-11-11-test-e2e-probe-key-contract.md) | test | 16.0 | 0.25 | ✅ 完了。session キー二重定義の契約テスト（Red 確認済み。転記解消は見送り判断を記録） |
| 12 | [2026-10-11-12-refactor-kernel-init-parallel.md](../dev-docs/archived/pbi/2026-10-11-12-refactor-kernel-init-parallel.md) | refactor | 4.8 | 0.5 | ✅ 完了。`init()` の設定読み＋フラグ読み並列化（等価性193件 green） |
| 13 | [2026-10-11-13-refactor-e2e-probe-wait-narrowing.md](../dev-docs/archived/pbi/2026-10-11-13-refactor-e2e-probe-wait-narrowing.md) | refactor | 4.0 | 0.25 | ✅ 完了。`waitForE2EProbeInit` の二段キャスト除去（型 baseline 維持） |
| 14 | [2026-10-11-14-chore-e2e-probe-strip-complete.md](../dev-docs/archived/pbi/2026-10-11-14-chore-e2e-probe-strip-complete.md) | chore | 2.4 | 0.5 | ✅ 完了。strip ビルド残存の完全除去（mark 集約。5文字列ゼロ件を両ビルドで確認） |
| 15 | [2026-10-11-15-refactor-probe-flag-unexport.md](../dev-docs/archived/pbi/2026-10-11-15-refactor-probe-flag-unexport.md) | refactor | 2.0 | 0.25 | ✅ 完了。`E2E_PROBE_COMPILED_IN` 非 export 化（外部参照ゼロ確認。取下げ条件不発） |

実行順: RICE 順（NN11 → NN15）。W1（11/12/13 を単独順次で実施）→ W2（14）→ W3（15）。全件 `npm run validate` exit 0（1057 files / 15962 tests passed）でアーカイブ。

### 2026-10-10 Checking Team ラウンド（checking-team-1010） ― ✅ 10件完了・アーカイブ済み 🔧非機能追加

Checking Team skill（22観点・3 Wave）によるブランチ `1007z` vs `main` の差分レビュー（57 commits / 199 files / うちコード 137 files）。実行済み 17 観点の平均 **86/100（A）**、High 3 / Medium 15 / Low 6。High 3 件と Medium の主要部分を 10 個の独立実装単位に分解し RICE 採点して PBI 化（NN01-10）。報告書は [dev-docs/archived/plans/2026-10-10-2320-review-1007z.md](../dev-docs/archived/plans/2026-10-10-2320-review-1007z.md)（live 台帳は [2026-10-11-00-backlog-checking-team-1010.md](2026-10-11-00-backlog-checking-team-1010.md)）。

High 3 件: (1) WASM チャンク境界クランプで非ASCII本文の継ぎ目に落ちる ASCII PII が未マスク（本ブランチ regression、node で出荷 WASM を実行して再現） (2) Rust `try_email` の非バックトラックにより末尾 `.` / `-` 付き email が WASM 経路で未マスク（main からの既存バグ、parity 主張の穴） (3) `recording_triggers` / `snapshot_interval_minutes` の移行修正が既移行インストールに効かず自動保存トリガー設定が無言で既定値に巻き戻る。Red Team の chunk-seam teardown 指摘は System Architect の裁定 + Wave 3 の独立掃引で REFUTED（台帳送り C4）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---|---:|---|
| ✅ 01 | [2026-10-11-01-fix-pii-core-detection-parity.md](../dev-docs/archived/pbi/2026-10-11-01-fix-pii-core-detection-parity.md) | fix | 8.1 | 3.0 | ✅ 完了（`bd09e5a2`）。非ASCII シーム + email バックトラック + WASM timeout + 走査ループ構造 + parity コーパス再生成。wasm 再ビルドで 100,671 → 56,784 B |
| ✅ 02 | [2026-10-11-02-fix-privacy-mode-fail-closed.md](../dev-docs/archived/pbi/2026-10-11-02-fix-privacy-mode-fail-closed.md) | fix | 7.2 | 1.5 | ✅ 完了（`481fc530`, `bd198de0`）。`privacy_mode` 未知値の fail-open を正規化 + インポート値域検証で閉じる |
| ✅ 03 | [2026-10-11-03-fix-sanitize-title-line-separators.md](../dev-docs/archived/pbi/2026-10-11-03-fix-sanitize-title-line-separators.md) | fix | 7.2 | 0.5 | ✅ 完了（`df91afb2`）。U+2028/2029/0085 の行区切り正規化 + 非文字列 title の例外化を塞ぐ |
| ✅ 04 | [2026-10-11-04-fix-i18n-keys-and-locale-ssot.md](../dev-docs/archived/pbi/2026-10-11-04-fix-i18n-keys-and-locale-ssot.md) | fix | 6.7 | 1.5 | ✅ 完了（`a8f1daba`）。`domainRequired` 追加 + キー流用の是正 + ロケール判定統一 + 既存 i18n ゲートを validate/CI へ配線 |
| ✅ 05 | [2026-10-11-05-fix-settings-toplevel-repair.md](../dev-docs/archived/pbi/2026-10-11-05-fix-settings-toplevel-repair.md) | fix | 6.0 | 2.0 | ✅ 完了（`0f96cd4c`）。既移行インストール向けに blob リーダー・フォールバックを追加（High 3 の本体） |
| ✅ 06 | [2026-10-11-06-docs-release-notes-and-guides.md](../dev-docs/archived/pbi/2026-10-11-06-docs-release-notes-and-guides.md) | docs | 6.0 | 0.5 | ✅ 完了（`a088ec4f`）。CHANGELOG 6.9.40 の PII 修正記載 + PII ガイド日英更新 + sandbox バンドル再生成 + AGENTS.md 正典 |
| ✅ 07 | [2026-10-11-07-fix-status-type-and-focus-trap.md](../dev-docs/archived/pbi/2026-10-11-07-fix-status-type-and-focus-trap.md) | fix | 5.3 | 1.5 | ✅ 完了（`541fead2`）。StatusType に updating 追加 + focusTrap の disabled 除外と再取得 + confirmDialog 初期フォーカス |
| ✅ 08 | [2026-10-11-08-fix-e2e-probe-exposure.md](../dev-docs/archived/pbi/2026-10-11-08-fix-e2e-probe-exposure.md) | fix | 3.6 | 1.5 | ✅ 完了。中継化（CS→session 到達不能判明→`OW_PROBE_QUERY`/`OW_PROBE_STATE`）＋headed E2E 7 passed。archive 7 件（G5 含む）は DISPLAY 条件で CI 管轄 |
| ✅ 09 | [2026-10-11-09-chore-wasm-artifact-size-and-ci-gate.md](../dev-docs/archived/pbi/2026-10-11-09-chore-wasm-artifact-size-and-ci-gate.md) | chore | 3.0 | 1.0 | ✅ 完了（`beb98820`）。`maxBytes` 予算ゲート + CI の `public/wasm/**` フィルタ追加。肥大の原因は wasm-opt 未適用で、再ビルドにより 100,671 → 56,784 B |
| ✅ 10 | [2026-10-11-10-fix-archive-wire-validation-ssot.md](../dev-docs/archived/pbi/2026-10-11-10-fix-archive-wire-validation-ssot.md) | fix | 0.8 | 2.0 | ✅ 完了（`d09560ba`）。`evaluateSubtypeSpec` で wire 検証を spec から導出し、pin されていた 3 差分を解消 |

実行順: W1（01/02/03/04 並列・✅ 完了）→ W2（05/06/07/08 並列・✅ 完了）→ W3（09/10・✅ 完了）。09 は 01 の wasm 成果物に依存するため直列。台帳送り C1-C8（innerHTML ゲート拡張・レイヤーゲート盲点・マッチ上限 UX・`\b` 隣接 IBAN・wasm byte 再現性・`alreadyProcessed` スイッチ・PII 長トークン bench フィクスチャ・E2E プローブ移行）はトリガー管理。全 10 件 `npm run validate` exit 0（最終 1059 files / 15982 tests passed）＋両ビルド確認＋headed E2E 7 passed でアーカイブ。

### 2026-10-10 arch-delivery-loop ラウンド（archloop-1010） ― ✅ 13件完了・アーカイブ済み 🔧非機能追加

arch-delivery-loop skill によるコードベース全体（差分スコープ）のアーキテクチャ診断と閉ループ実行。4 系統の並列調査（background+offscreen / dashboard+popup / content+utils+messaging / 設約スイープ）を 13 個の独立実装単位に分解し RICE 採点して PBI 化（NN01-13）。台帳送り消費: F14（cleansingStatsView i18n → NN05）、F17（exportLogsPanel limit → NN05）、F19（connectionTests syncStatusToTop → NN13）。RICE 採点・同点根拠・依存・バッチ計画（W1-W4）・台帳送り G1-G17 の詳細は [2026-10-10-00-backlog-archloop-1010.md](2026-10-10-00-backlog-archloop-1010.md)（live 台帳）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| 01 | [2026-10-10-01-refactor-alarm-registry-wire-unification.md](../dev-docs/archived/pbi/2026-10-10-01-refactor-alarm-registry-wire-unification.md) | refactor | 9.6 | 2.5 | alarm 配線の DI 統合（refs 削除 + never 型 + .then() 解消） |
| 02 | [2026-10-10-02-fix-contentcleaner-hardstrip-drift.md](../dev-docs/archived/pbi/2026-10-10-02-fix-contentcleaner-hardstrip-drift.md) | fix | 8.0 | 1.5 | count/strip 双子の hidden パス drift（実挙動差異あり） |
| 03 | [2026-10-10-03-refactor-order-dir-resolve.md](../dev-docs/archived/pbi/2026-10-10-03-refactor-order-dir-resolve.md) | refactor | 8.0 | 0.5 | sqliteQueryBuilder order-dir 3重 → resolveOrderDir |
| 04 | [2026-10-10-04-refactor-service-tokens-removal.md](../dev-docs/archived/pbi/2026-10-10-04-refactor-service-tokens-removal.md) | refactor | 7.0 | 1 | ServiceTokens 残骸 union 削除（設計規約が廃止明言） |
| 05 | [2026-10-10-05-fix-dashboard-i18n-literals.md](../dev-docs/archived/pbi/2026-10-10-05-fix-dashboard-i18n-literals.md) | fix | 5.3 | 3 | dashboard i18n リテラル群（F14/F17 消費・messages.json 独占） |
| 06 | [2026-10-10-06-fix-cleansing-popup-dom-deadpath.md](../dev-docs/archived/pbi/2026-10-10-06-fix-cleansing-popup-dom-deadpath.md) | fix | 5.0 | 1.5 | aiSummaryCleansing popup DOM デッドパス除去 |
| 07 | [2026-10-10-07-refactor-auditlog-row-ssot.md](../dev-docs/archived/pbi/2026-10-10-07-refactor-auditlog-row-ssot.md) | refactor | 4.7 | 1.5 | 監査ログ行形状 8 重宣言 → sqlite-types SSOT |
| 08 | [2026-10-10-08-refactor-readonly-list-params-planner.md](../dev-docs/archived/pbi/2026-10-10-08-refactor-readonly-list-params-planner.md) | refactor | 4.0 | 1 | readOnlyHandler list params の planner 集約 |
| 09 | [2026-10-10-09-refactor-persite-override-status.md](../dev-docs/archived/pbi/2026-10-10-09-refactor-persite-override-status.md) | refactor | 4.0 | 1 | perSiteOverrides showStatus 統合。05 の後 |
| 10 | [2026-10-10-10-fix-recording-trigger-allowlist.md](../dev-docs/archived/pbi/2026-10-10-10-fix-recording-trigger-allowlist.md) | fix | 3.2 | 1.5 | recordingTrigger 生キー × allowlist 不整合 |
| 11 | [2026-10-10-11-refactor-attempted-providers-wire.md](../dev-docs/archived/pbi/2026-10-10-11-refactor-attempted-providers-wire.md) | refactor | 3.2 | 1 | providersTried/attemptedProviders wire 統一 |
| 12 | [2026-10-10-12-refactor-opfs-resolver-dead-wrapper.md](../dev-docs/archived/pbi/2026-10-10-12-refactor-opfs-resolver-dead-wrapper.md) | refactor | 3.0 | 0.5 | detectOpfsCapabilitiesForResolver 死蔵ラッパー削除 |
| 13 | [2026-10-10-13-refactor-connection-tests-status.md](../dev-docs/archived/pbi/2026-10-10-13-refactor-connection-tests-status.md) | refactor | 2.0 | 1 | connectionTests showStatus 統合（F19 消費）。05 の後 |

実行順: 依存優先（05 → 09 / 05 → 13、他は並列可）。

### 2026-10-09 holistic-code-improvement ラウンド（holistic-1009） ― ✅ 20件完了・アーカイブ済み 🔧非機能追加

holistic-code-improvement skill によるコードベース全体（差分スコープ）の大局的レビュー。4 系統の並列調査（dashboard+popup / background+offscreen / content+utils+layer / drift sweep+test infra）を 20 個の独立実装単位に分解し RICE 採点して PBI 化（NN01-20）。全 20 件を 5 バッチ（W1-W5）で実装・コミットし、`npm run validate`（15888 tests）と `npm run build` が green。テスト型エラー baseline は 467 → 464 に返済。NN15 は archloop-1007 台帳送り L1（dashboard innerHTML clearing）のトリガー発火を消費し、実態 49 箇所（PBI 見積もり 13 より多かった）を clearElement 化してゲート対象に dashboard を追加。RICE 採点・同点根拠・依存・バッチ計画（W1-W5）の詳細は [2026-10-09-00-backlog-holistic-1009.md](2026-10-09-00-backlog-holistic-1009.md)（live 台帳）。台帳送り 24 件（F1-F24 + archloop-1007 L2-L8 維持）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---:|---:|---:|---|
| ✅ 01 | [2026-10-09-01-fix-archive-payload-validation-drift.md](../dev-docs/archived/pbi/2026-10-09-01-fix-archive-payload-validation-drift.md) | fix | 6.0 | 2 | アーカイブ payload 検査の二重実装 + 厳格さ drift（8MB 上限/500 リテラル） |
| ✅ 02 | [2026-10-09-02-refactor-settings-snapshot-honest-type.md](../dev-docs/archived/pbi/2026-10-09-02-refactor-settings-snapshot-honest-type.md) | refactor | 5.3 | 1.5 | settingsSnapshot 嘘型 → 正直な型。08 の先行 |
| ✅ 03 | [2026-10-09-03-fix-layer-ssot-gate-coverage.md](../dev-docs/archived/pbi/2026-10-09-03-fix-layer-ssot-gate-coverage.md) | fix | 5.0 | 2 | レイヤー SSOT ゲート管轄穴（@layer 収載 + filesystem 検査 + Barrel stale） |
| ✅ 04 | [2026-10-09-04-refactor-purge-sequence-ssot.md](../dev-docs/archived/pbi/2026-10-09-04-refactor-purge-sequence-ssot.md) | refactor | 4.0 | 2 | purge トランザクションスケルトン4重 → runPurgeSequence。05 の先行 |
| ✅ 05 | [2026-10-09-05-refactor-idb-scalar-read-helper.md](../dev-docs/archived/pbi/2026-10-09-05-refactor-idb-scalar-read-helper.md) | refactor | 4.0 | 1 | IdbVfsBackend scalar read ×16 → scalar()。04 の後 |
| ✅ 06 | [2026-10-09-06-fix-cleansing-offscreen-wire-contract.md](../dev-docs/archived/pbi/2026-10-09-06-fix-cleansing-offscreen-wire-contract.md) | fix | 3.0 | 1 | cleansingOffscreenDelegate 手書き wire 契約 → SSOT import |
| ✅ 07 | [2026-10-09-07-refactor-cleansing-flag-prop-ssot.md](../dev-docs/archived/pbi/2026-10-09-07-refactor-cleansing-flag-prop-ssot.md) | refactor | 3.0 | 1 | cleansing flag prop 導出3重 → cleansingFlagProp |
| ✅ 08 | [2026-10-09-08-refactor-content-kernel-e2e-state-publisher.md](../dev-docs/archived/pbi/2026-10-09-08-refactor-content-kernel-e2e-state-publisher.md) | refactor | 3.0 | 1 | contentKernel E2E 状態発行3重 → publisher。02 の後 |
| ✅ 09 | [2026-10-09-09-refactor-maintenance-purge-twins.md](../dev-docs/archived/pbi/2026-10-09-09-refactor-maintenance-purge-twins.md) | refactor | 3.0 | 1 | maintenanceBatchHandler purge 双子 → runner |
| ✅ 10 | [2026-10-09-10-refactor-popup-whitelist-button-wire.md](../dev-docs/archived/pbi/2026-10-09-10-refactor-popup-whitelist-button-wire.md) | refactor | 3.0 | 1 | popup whitelist ボタン双子 → wireWhitelistButton |
| ✅ 11 | [2026-10-09-11-refactor-opfs-worker-null-fold.md](../dev-docs/archived/pbi/2026-10-09-11-refactor-opfs-worker-null-fold.md) | refactor | 2.7 | 1.5 | OpfsWorkerBackend null-fold ×17 → callWorkerOk |
| ✅ 12 | [2026-10-09-12-refactor-b-priority-warning-single-path.md](../dev-docs/archived/pbi/2026-10-09-12-refactor-b-priority-warning-single-path.md) | refactor | 2.7 | 1.5 | B優先度 警告描画2実装 + 死蔵 validateBSlots → 一本化 |
| ✅ 13 | [2026-10-09-13-test-dashboard-i18n-mock-factory-adoption.md](../dev-docs/archived/pbi/2026-10-09-13-test-dashboard-i18n-mock-factory-adoption.md) | test | 2.7 | 1.5 | dashboard i18n モック手作り5ファイル → ファクトリ移行 |
| ✅ 14 | [2026-10-09-14-refactor-asyncdata-table-builder-unify.md](../dev-docs/archived/pbi/2026-10-09-14-refactor-asyncdata-table-builder-unify.md) | refactor | 2.0 | 1.5 | asyncData 表ビルダー双子2組 → render callback |
| ✅ 15 | [2026-10-09-15-refactor-clearelement-consolidation.md](../dev-docs/archived/pbi/2026-10-09-15-refactor-clearelement-consolidation.md) | refactor | 2.0 | 2 | dashboard innerHTML='' 49箇所 → clearElement 統一（L1 消費） |
| ✅ 16 | [2026-10-09-16-refactor-scope-hash-utils-move.md](../dev-docs/archived/pbi/2026-10-09-16-refactor-scope-hash-utils-move.md) | refactor | 2.0 | 1 | computeScopeHash → utils 移設（動的 import エッジ消滅） |
| ✅ 17 | [2026-10-09-17-refactor-tagcluster-query-cap-ssot.md](../dev-docs/archived/pbi/2026-10-09-17-refactor-tagcluster-query-cap-ssot.md) | refactor | 2.0 | 0.5 | tagClusterPanel limit:10000 → MAX_QUERY_ROWS |
| ✅ 18 | [2026-10-09-18-chore-recording-gate-doc-claim.md](../dev-docs/archived/pbi/2026-10-09-18-chore-recording-gate-doc-claim.md) | chore | 2.0 | 0.5 | recordingGateTable stale doc claim 修正 |
| ✅ 19 | [2026-10-09-19-refactor-prompt-item-builder-ssot.md](../dev-docs/archived/pbi/2026-10-09-19-refactor-prompt-item-builder-ssot.md) | refactor | 1.5 | 2 | prompt-item 行ビルダー4重 → 共有ビルダー |
| ✅ 20 | [2026-10-09-20-refactor-focus-cycle-helper.md](../dev-docs/archived/pbi/2026-10-09-20-refactor-focus-cycle-helper.md) | refactor | 1.1 | 1.5 | フォーカス Tab循環/Escape ヘルパー抽出 |

### 2026-10-07 arch-delivery-loop ラウンド（archloop-1007） ― ✅ 18件完了・アーカイブ済み 🔧非機能追加

arch-delivery-loop の closed loop をコードベース全体（差分スコープ）に対して実行する継続ラウンド。4 系統の並列調査（bench+background misc / query+codec 契約+offscreen / S5 残留モジュール / 設計約束乖離スイープ）を 17 個の独立実装単位に分解し RICE 採点して PBI 化（NN01-17）。全件実装・全ゲート green（`npm run validate` PASS）でアーカイブし 6.9.38 に版上げ。詳細は [2026-10-07-00-backlog-archloop-1007.md](2026-10-07-00-backlog-archloop-1007.md)（live 台帳）。NN07 の裁定（案 B）に応じた後続 fix NN18 も実装・アーカイブ済み。実行順は依存優先（01 → 05 → 10、他は並列可）。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| 01 | [2026-10-07-01-fix-search-columns-drift.md](../dev-docs/archived/pbi/2026-10-07-01-fix-search-columns-drift.md) | fix | 12.0 | 1 | ✅ SEARCH_COLUMNS 乖離の cell 誤配置。05・10 の先行 |
| 02 | [2026-10-07-02-fix-opfs-worker-callworker-bypass.md](../dev-docs/archived/pbi/2026-10-07-02-fix-opfs-worker-callworker-bypass.md) | fix | 10.0 | 1.5 | ✅ mutation 経路の失敗カウンタ迂回 |
| 03 | [2026-10-07-03-fix-review-summary-marker-asymmetry.md](../dev-docs/archived/pbi/2026-10-07-03-fix-review-summary-marker-asymmetry.md) | fix | 9.0 | 1 | ✅ 生成済みマーカーの読み書き分離 |
| 04 | [2026-10-07-04-fix-trustchecker-alert-keys-migration.md](../dev-docs/archived/pbi/2026-10-07-04-fix-trustchecker-alert-keys-migration.md) | fix | 8.0 | 1.5 | ✅ alert 4 キーの移行消失 |
| 05 | [2026-10-07-05-fix-crud-update-drift-ssot.md](../dev-docs/archived/pbi/2026-10-07-05-fix-crud-update-drift-ssot.md) | fix | 6.0 | 2 | ✅ update undefined 語義乖離。01 の後 |
| 06 | [2026-10-07-06-fix-sw-startup-bench-cold.md](../dev-docs/archived/pbi/2026-10-07-06-fix-sw-startup-bench-cold.md) | fix | 6.0 | 1 | ✅ bench warm/cold 計測。p50 0.8→18.8ms |
| 07 | [2026-10-07-07-investigate-tab-url-permission-decision.md](../dev-docs/archived/pbi/2026-10-07-07-investigate-tab-url-permission-decision.md) | investigate | 4.8 | 1 | ✅ tabs 権限裁定 + ADR。案 B |
| 08 | [2026-10-07-08-refactor-tabcache-factory-deletion.md](../dev-docs/archived/pbi/2026-10-07-08-refactor-tabcache-factory-deletion.md) | refactor | 4.0 | 0.5 | ✅ 死んだパイロット削除 |
| 09 | [2026-10-07-09-refactor-sessionalarm-injectable-sleep.md](../dev-docs/archived/pbi/2026-10-07-09-refactor-sessionalarm-injectable-sleep.md) | refactor | 3.0 | 1 | ✅ リトライ待ちの注入化 |
| 10 | [2026-10-07-10-refactor-audit-log-codec.md](../dev-docs/archived/pbi/2026-10-07-10-refactor-audit-log-codec.md) | refactor | 3.0 | 1 | ✅ audit_log デコード双子。05 の後 |
| 11 | [2026-10-07-11-fix-masterpassword-selfverify-unify.md](../dev-docs/archived/pbi/2026-10-07-11-fix-masterpassword-selfverify-unify.md) | fix | 2.4 | 2 | ✅ 自己検証+rehash の一本化 |
| 12 | [2026-10-07-12-test-dashboard-sqlite-subtype-asserts.md](../dev-docs/archived/pbi/2026-10-07-12-test-dashboard-sqlite-subtype-asserts.md) | test | 2.0 | 1.5 | ✅ response union / spec の fail-closed 化 |
| 13 | [2026-10-07-13-refactor-popup-dom-scaffold-remainder.md](../dev-docs/archived/pbi/2026-10-07-13-refactor-popup-dom-scaffold-remainder.md) | refactor | 2.0 | 2 | ✅ S6 台帳送りの残り 4 ファイル |
| 14 | [2026-10-07-14-refactor-getstatus-dead-count.md](../dev-docs/archived/pbi/2026-10-07-14-refactor-getstatus-dead-count.md) | refactor | 2.0 | 0.5 | ✅ STATUS の dead count 削除 |
| 15 | [2026-10-07-15-refactor-f3-archive-source-import.md](../dev-docs/archived/pbi/2026-10-07-15-refactor-f3-archive-source-import.md) | refactor | 2.0 | 1 | ✅ bench の production 派生化 |
| 16 | [2026-10-07-16-refactor-provider-allowlist-subdomain.md](../dev-docs/archived/pbi/2026-10-07-16-refactor-provider-allowlist-subdomain.md) | refactor | 1.6 | 1.5 | ✅ サブドメ規則の表派生化 |
| 17 | [2026-10-07-17-refactor-aiusage-tracker-defaults-ssot.md](../dev-docs/archived/pbi/2026-10-07-17-refactor-aiusage-tracker-defaults-ssot.md) | refactor | 1.6 | 1.5 | ✅ 既定値の一意源化 |
| 18 | [2026-10-07-18-fix-tab-url-nav-trail-rewire.md](../dev-docs/archived/pbi/2026-10-07-18-fix-tab-url-nav-trail-rewire.md) | fix | 7.2 | 1 | ✅ NN07 裁定（案 B）の実装 fix。nav trail を VALID_VISIT 由来に再配線 |

### 2026-10-01 大局的コード改善ラウンド（holistic-code-improvement） ― ✅ 21件完了・アーカイブ済み 🔧非機能追加

holistic-code-review の大局的レビュー（3 領域の地図 32 候補 → TOP 5 テーマ）を 19 個の独立実装単位に分解。詳細は [2026-10-01-00-backlog-holistic-1001.md](2026-10-01-00-backlog-holistic-1001.md)（live 台帳として残置）。実行順は依存優先。積み残し 6 テーマは次ラウンド予約。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---|---:|---|
| 08 | [2026-10-01-08-fix-alarm-double-dispatch.md](../dev-docs/archived/pbi/2026-10-01-08-fix-alarm-double-dispatch.md) | fix | 48.0 | 0.5 | ✅ 完了・アーカイブ済み（`880f95ba`）。alarm 二重ディスパッチ解消 |
| 09 | [2026-10-01-09-fix-dashboard-purge-boundary.md](../dev-docs/archived/pbi/2026-10-01-09-fix-dashboard-purge-boundary.md) | fix | 36.0 | 0.5 | ✅ 完了・アーカイブ済み（`4edfcbc0`、NN17・NN20 と同梱）。purge ハンドラ catch + 表示 |
| 10 | [2026-10-01-10-fix-bootstrapper-silent-catch.md](../dev-docs/archived/pbi/2026-10-01-10-fix-bootstrapper-silent-catch.md) | fix | 30.0 | 0.5 | ✅ 完了・アーカイブ済み（`7d26b2bb`）。Bootstrapper サイレント catch |
| 11 | [2026-10-01-11-fix-cleansing-slider-delta-write.md](../dev-docs/archived/pbi/2026-10-01-11-fix-cleansing-slider-delta-write.md) | fix | 20.0 | 0.5 | ✅ 完了・アーカイブ済み（`f2cc31f3`）。delta-write 化 |
| 12 | [2026-10-01-12-fix-popup-error-boundary.md](../dev-docs/archived/pbi/2026-10-01-12-fix-popup-error-boundary.md) | fix | 16.0 | 1.5 | ✅ 完了・アーカイブ済み（`963e34e4`）。popup async エラー境界 |
| 13 | [2026-10-01-13-refactor-settings-repository-merge-unification.md](../dev-docs/archived/pbi/2026-10-01-13-refactor-settings-repository-merge-unification.md) | refactor | 14.0 | 0.5 | ✅ 完了・アーカイブ済み（`afe6635f`）。merge-under-lock 統一 |
| 14 | [2026-10-01-14-fix-current-page-tab-seam.md](../dev-docs/archived/pbi/2026-10-01-14-fix-current-page-tab-seam.md) | fix | 12.0 | 0.5 | ✅ 完了・アーカイブ済み（`476ff256`）。tabUtils seam 追従 |
| 15 | [2026-10-01-15-refactor-obsidian-client-classification.md](../dev-docs/archived/pbi/2026-10-01-15-refactor-obsidian-client-classification.md) | refactor | 10.0 | 0.5 | ✅ 完了・アーカイブ済み（`5186059e`）。失敗分類共通化 |
| 16 | [2026-10-01-16-refactor-saved-url-retention-unification.md](../dev-docs/archived/pbi/2026-10-01-16-refactor-saved-url-retention-unification.md) | refactor | 10.0 | 0.5 | ✅ 完了・アーカイブ済み（`1a6d182a`）。保持ルール統一 |
| 17 | [2026-10-01-17-fix-provider-settings-stale-snapshot.md](../dev-docs/archived/pbi/2026-10-01-17-fix-provider-settings-stale-snapshot.md) | fix | 10.0 | 1.0 | ✅ 完了・アーカイブ済み（`4edfcbc0`、NN09・NN20 と同梱）。stale スナップショット |
| 18 | [2026-10-01-18-refactor-ublock-parser-unification.md](../dev-docs/archived/pbi/2026-10-01-18-refactor-ublock-parser-unification.md) | refactor | 8.0 | 0.5 | ✅ 完了・アーカイブ済み（`26aa935f`）。plain 版統一 |
| 19 | [2026-10-01-19-fix-download-blob-lifecycle.md](../dev-docs/archived/pbi/2026-10-01-19-fix-download-blob-lifecycle.md) | fix | 8.0 | 0.5 | ✅ 完了・アーカイブ済み（`a0bf550a`）。blob URL ライフサイクル |
| 20 | [2026-10-01-20-fix-wizard-observer-accumulation.md](../dev-docs/archived/pbi/2026-10-01-20-fix-wizard-observer-accumulation.md) | fix | 8.0 | 0.5 | ✅ 完了・アーカイブ済み（`4edfcbc0`、NN09・NN17 と同梱）。MutationObserver 蓄積 |
| 21 | [2026-10-01-21-refactor-dead-seams-removal.md](../dev-docs/archived/pbi/2026-10-01-21-refactor-dead-seams-removal.md) | refactor | 7.0 | 1.0 | ✅ 完了・アーカイブ済み（`b21034d0`、NN22 と同梱）。死んだシーム撤去 |
| 22 | [2026-10-01-22-refactor-dashboard-button-scaffold.md](../dev-docs/archived/pbi/2026-10-01-22-refactor-dashboard-button-scaffold.md) | refactor | 7.2 | 2.0 | ✅ 完了・アーカイブ済み（`b21034d0`、NN21 と同梱）。ボタン足場抽出 |
| 23 | [2026-10-01-23-refactor-storage-transaction-cas-unification.md](../dev-docs/archived/pbi/2026-10-01-23-refactor-storage-transaction-cas-unification.md) | refactor | 6.5 | 1.5 | ✅ 完了・アーカイブ済み（`48b7df6d`）。CAS 統一 |
| 24 | [2026-10-01-24-fix-recovery-claim-sweep.md](../dev-docs/archived/pbi/2026-10-01-24-fix-recovery-claim-sweep.md) | fix | 6.4 | 0.5 | ✅ 完了・アーカイブ済み（`de70c8d3`）。claim sweep |
| 25 | [2026-10-01-25-refactor-provider-catalog-lookup-unification.md](../dev-docs/archived/pbi/2026-10-01-25-refactor-provider-catalog-lookup-unification.md) | refactor | 6.0 | 0.5 | ✅ 完了・アーカイブ済み（`146a470c`）。lookup 統合 |
| 26 | [2026-10-01-26-refactor-ai-summary-cleaner-strip-scaffold.md](../dev-docs/archived/pbi/2026-10-01-26-refactor-ai-summary-cleaner-strip-scaffold.md) | refactor | 4.8 | 2.0 | ✅ 完了・アーカイブ済み（`bb4fa36b`）。strip scaffold |
| 27 | [2026-10-01-27-fix-cleansing-slider-double-binding.md](../dev-docs/archived/pbi/2026-10-01-27-fix-cleansing-slider-double-binding.md) | fix | ― | 1.0 | ✅ 完了・アーカイブ済み（`80dfeef9`、NN28 と同梱）。二重バインド解消 |
| 28 | [2026-10-01-28-fix-cleansing-sliders-unwired.md](../dev-docs/archived/pbi/2026-10-01-28-fix-cleansing-sliders-unwired.md) | fix | ― | 0.5 | ✅ 完了・アーカイブ済み（`80dfeef9`、NN27 と同梱）。未結線 2 スライダー |

実行順: 依存優先（NN21 → NN22 の順、NN17 → NN20 の順）。
追加 NN27 / NN28 は 2026-10-02 実装フェーズで判明した残存バグ（[台帳](2026-10-01-00-backlog-holistic-1001.md) 参照）。

### 2026-10-02 follow-up（NN21 / NN22 積み残し解消） ― ✅ 2件完了・アーカイブ済み 🔧非機能追加

| PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---|
| [2026-10-02-01-refactor-provider-priority-slots-consolidation.md](../dev-docs/archived/pbi/2026-10-02-01-refactor-provider-priority-slots-consolidation.md) | refactor | 4.0 | 0.5 | ✅ 完了・アーカイブ済み（`dc566120`）。NN21 積み残し（A/B 収集重複の単一ヘルパー集約） |
| [2026-10-02-02-refactor-nn22-guard-sweep.md](../dev-docs/archived/pbi/2026-10-02-02-refactor-nn22-guard-sweep.md) | refactor | 4.8 | 0.5 | ✅ 完了・アーカイブ済み（`ca177d9e`）。NN22 積み残し（残存 8 箇所の共有ガード寄せ、exportImport:179 は D1 除外） |

### 2026-10-02 実残8件ラウンド（leftover-1002） ― ✅ 8件完了・アーカイブ済み 🔧非機能追加

CHANGELOG 6.9.32 の 15 items はすべて ALREADY-FIXED のため起票不要。実残 ~8 件を harvest し PBI 03-10 に起票。採点・バッチ順・送りの詳細は [2026-10-02-00-backlog-leftover-1002.md](2026-10-02-00-backlog-leftover-1002.md)（live 台帳として残置）。実行順は Wave1（03+04+05+06）→ Wave2（07+08+09+10）。03 と 07 は `statusPanel.ts` 共通のため直列（03 → 07）。個別 PBI の行はアーカイブ履歴を参照。

### 2026-10-01 arch-delivery-loop 診断ラウンド ― ✅ 7件完了・アーカイブ済み 🔧非機能追加

arch-delivery-loop（Phase 0 並列診断 4 系統）で抽出した 14 候補を RICE 採点し、上位 7 件を PBI 化。残り 7 件は台帳送り。詳細は [2026-10-01-00-backlog-archloop-1001.md](2026-10-01-00-backlog-archloop-1001.md)。依存: S3 は PBI 04 着地後に台帳から昇格。O3/O4 は一体設計が条件。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| 01 | [2026-10-01-01-refactor-status-channel-unification.md](../dev-docs/archived/pbi/2026-10-01-01-refactor-status-channel-unification.md) | refactor | 24.0 | 2 | ✅ 完了・アーカイブ済み |
| 02 | [2026-10-01-02-refactor-reload-guard-single-module.md](../dev-docs/archived/pbi/2026-10-01-02-refactor-reload-guard-single-module.md) | refactor | 19.2 | 1 | ✅ 完了・アーカイブ済み。ReloadGuard 単一 module |
| 03 | [2026-10-01-03-refactor-recording-admission-module.md](../dev-docs/archived/pbi/2026-10-01-03-refactor-recording-admission-module.md) | refactor | 16.0 | 1 | ✅ 完了・アーカイブ済み。RecordingAdmission 単一 module |
| 04 | [2026-10-01-04-refactor-gateway-execute-collapse.md](../dev-docs/archived/pbi/2026-10-01-04-refactor-gateway-execute-collapse.md) | refactor | 16.0 | 1.5 | ✅ 完了・アーカイブ済み。execute(op) 単一 seam |
| 05 | [2026-10-01-05-refactor-engine-host-narrow-seam.md](../dev-docs/archived/pbi/2026-10-01-05-refactor-engine-host-narrow-seam.md) | refactor | 8.5 | 1.5 | ✅ 完了・アーカイブ済み。host 狭 seam + sqliteBoot 単一生成 seam |
| 06 | [2026-10-01-06-refactor-retry-savephase-seam.md](../dev-docs/archived/pbi/2026-10-01-06-refactor-retry-savephase-seam.md) | refactor | 6.4 | 0.75 | ✅ 完了・アーカイブ済み。replay flag を SavePhase seam 内へ |
| 07 | [2026-10-01-07-refactor-extractor-single-seam.md](../dev-docs/archived/pbi/2026-10-01-07-refactor-extractor-single-seam.md) | refactor | 4.8 | 1 | ✅ 完了・アーカイブ済み。preparePageContent 単一外部 seam |

### 2026-09-28 大局的コードレビュー改善ラウンド ― ✅ 7件完了・アーカイブ済み 🔧非機能追加

holistic-code-review skill による構造レビュー（DRY / SoC / 拡張性 / 堅牢性）から抽出した7候補を RICE 採点して PBI 化。証拠の file:line は各 PBI に記載。2026-09-29 に WIP を着地（KEK 再暗号化の fix(security) 1 件 + ラウンド一括の refactor 1 件）し、validate 14,988 tests green を確認してアーカイブ。詳細はアーカイブ済み台帳 [2026-09-28-00-backlog-holistic-review.md](../dev-docs/archived/pbi/2026-09-28-00-backlog-holistic-review.md)。

| NN | PBI | 種別 | RICE | SP | 備考 |
|---|---|---|---:|---:|---|
| 24 | [fix-recording-trigger-threshold-blob-read](../dev-docs/archived/pbi/2026-09-28-24-fix-recording-trigger-threshold-blob-read.md) | fix | 24.0 | 0.25 | Quick Win。aiUsageTracker と同型の残存1件 |
| 25 | [refactor-dead-code-removal-migration-shim](../dev-docs/archived/pbi/2026-09-28-25-refactor-dead-code-removal-migration-shim.md) | refactor | 24.0 | 0.5 | migration.ts / storage.ts shim / tranco chain / inMemoryTransport 移動 |
| 26 | [fix-message-contract-linkage-fallback](../dev-docs/archived/pbi/2026-09-28-26-fix-message-contract-linkage-fallback.md) | fix | 10.8 | 1.0 | consistency テスト拡張 + 未登録型 fallback 応答 |
| 27 | [refactor-gate-order-ssot-unification](../dev-docs/archived/pbi/2026-09-28-27-refactor-gate-order-ssot-unification.md) | refactor | 6.4 | 1.0 | ADR 裁定を含む |
| 28 | [refactor-defaults-centralization-seams](../dev-docs/archived/pbi/2026-09-28-28-refactor-defaults-centralization-seams.md) | refactor | 5.0 | 1.0 | PBI 24 の姉妹 |
| 29 | [refactor-sender-seam-retry-normalization](../dev-docs/archived/pbi/2026-09-28-29-refactor-sender-seam-retry-normalization.md) | refactor | 4.8 | 2.0 | PBI 26 の後に着手 |
| 30 | [refactor-layer-edge-cleanup](../dev-docs/archived/pbi/2026-09-28-30-refactor-layer-edge-cleanup.md) | refactor | 4.0 | 1.5 | protocol 中立層・content reader・offscreen proof |

### 2026-09-28 全体リファクタリングラウンド ― ✅ 17件完了・アーカイブ済み 🔧非機能追加

ユーザー要求「リポジトリ全体のリファクタリング（PBI 作成まで・実装は別ラウンド）」に基づく 4 観点（DRY / SRP・モジュール分離 / 型安全性・テスト容易性 / 堅牢性）の差分レビュー結果を 17 PBI 化。実コード裏取り済み（file:line は採点台帳と各 PBI 参照）。採点・依存マップ・台帳送り 8 件・クリーン領域の詳細は [2026-09-28-00-backlog-refactor-round.md](2026-09-28-00-backlog-refactor-round.md)（live 台帳として残置）。

**実装状況**: 01〜17 すべて実装・アーカイブ済み。05・10・14 は `2026-09-27-fix-master-password-reencrypt-preserve-api-keys` とのファイル交差で保留だったが、同 PBI 着地後の 2026-09-30 に実装・アーカイブ。12 は investigate として裁定記録済み（[ADR 2026-09-28-session-store-overflow-persistence](../dev-docs/ADR/2026-09-28-session-store-overflow-persistence.md)）。

### 2026-09-28 追加ラウンド: 残課題 PBI 化 + sessionStore 後続 fix ― ✅ 6件完了・アーカイブ済み

ラウンド実装で判明した残課題 7 件を 5 PBI に整理し、investigate 12 の裁定（[ADR](../dev-docs/ADR/2026-09-28-session-store-overflow-persistence.md)）に基づく後続 fix を起票。詳細・採点は [2026-09-28-00-backlog-refactor-round.md](2026-09-28-00-backlog-refactor-round.md) 追加ラウンド節（live 台帳として残置）。

**実装状況**: 18〜23 すべて実装・全ゲート green で 2026-09-28 にアーカイブ（アーカイブ履歴参照）。22 は investigate として裁定記録済み（[ADR 2026-09-28-dst-ambiguous-day-end](../dev-docs/ADR/2026-09-28-dst-ambiguous-day-end.md)、後続 fix PBI 起票基準は ADR 内）。18 のみ実ブラウザでの `chrome.storage.session.getBytesInUse()` 確認（Node から観測不能）が手動確認項目として残存。


### 2026-09-27 investigate 裁定後の後続 PBI ― ✅ 4件完了（13・27-05・27-04・27-03 アーカイブ済み）/ 完了 🔧非機能追加

investigate 3 件（15・18・13）の裁定報告書に基づく後続 PBI。policy 確定済みのため Confidence 90%。着手順は RICE 順: 27-05 ✅ → 27-04 ✅ → 27-03 ✅。全件完了。

| PBI | 種別 | RICE | SP | 内容 |
|---|---|---:|---:|---|
| [27-05](../dev-docs/archived/pbi/2026-09-27-05-fix-obsidian-write-replay-idempotency.md) | fix | 2.0 | 1.5 | ✅ 完了（2026-09-27 アーカイブ済み）。replay 冪等性: markdown 確定保存 + 同一内容検出 |
| [27-04](../dev-docs/archived/pbi/2026-09-27-04-refactor-settings-key-single-writer.md) | refactor | 1.5 | 1 | ✅ 完了（2026-09-27 アーカイブ済み）。threshold を SettingsRepository に統一 |
| [27-03](../dev-docs/archived/pbi/2026-09-27-03-fix-ai-provider-circuit-breaker.md) | fix | 1.5 | 3 | ✅ 完了（2026-09-27 アーカイブ済み）。circuit breaker 実装（lazy half-open・session スコープ） |

### 2026-09-27 Stryker vitest-runner Vitest 5 対応版採用 ― ✅ 完了・アーカイブ済み 🔧非機能追加

- [2026-09-27-02-backlog-stryker-vitest5-runner-adoption.md](../dev-docs/archived/pbi/2026-09-27-02-backlog-stryker-vitest5-runner-adoption.md)（✅ 完了 ― 10.1.1 で実効スコア化。測定済み5チャンク合算 67.92%。残ディレクトリは [2026-11-13-01](../dev-docs/archived/pbi/2026-11-13-01-backlog-mutation-score-remaining-dirs.md) へ切り出し。全21チャンク合算 64.61% で完走・アーカイブ済み）

### 2026-11-13 ミューテーションスコア残ディレクトリ ― ✅ 完了・アーカイブ済み 🔧非機能追加

- [2026-11-13-01-backlog-mutation-score-remaining-dirs.md](../dev-docs/archived/pbi/2026-11-13-01-backlog-mutation-score-remaining-dirs.md)（✅ 完了 ― dashboard / background / utils の全チャンク測定・生残3分類・テスト補強を完了。RICE 2.0・3 SP・副作用🟢。詳細はアーカイブ履歴）

### 2026-09-26 依存更新ラウンド（未反映 3 件の PBI 化）― ✅ 3件完了・アーカイブ済み 🔧非機能追加

**統合 PBI**: [2026-09-26-00-backlog-dependency-updates.md](2026-09-26-00-backlog-dependency-updates.md)
- Vision: 依存棚卸しで検出した未反映 3 件（範囲外メジャー 2 件・テスト基盤破壊 1 件）を PBI 化し着手順を確定
- 採点: RICE 4.0 / 1.6 / 0.8 の順。3 候補間の依存なし、TypeScript 7 のみ外部トリガー（typescript-eslint 対応待ち）
- 根拠の実測: `@types/chrome` 0.3.0 はドロップイン互換を実証 / `jsdom` 30.1.1 は dom-selector 9.x のセレクタ長上限 2048 文字に抵触（deep 4191・jpLayout 4714 文字）/ `typescript` 7 は typescript-eslint 8.70.1 の peer <6.1.0 で npm install が失敗
- 10・11 は 2026-09-27 に実装・アーカイブ済み（アーカイブ履歴参照）
- 12 は PR #217 で oxlint 経路（案C）により TypeScript 7.0.2 へ移行完了として 2026-11-23 にアーカイブ（アーカイブ履歴参照）

### 2026-09-25 ラウンドの着手トリガー待ち 2 件 ― 🔵 監視 2件 🔧非機能追加

- [2026-09-25-26-backlog-wasm-binary-reproducibility-watch.md](2026-09-25-26-backlog-wasm-binary-reproducibility-watch.md)（🔵 監視中 ― RICE 0.4・0.5 SP・副作用🟢。wasm の host-crossing byte 再現性は未防御のまま意図的に維持し、防御範囲は「fresh と committed の行動 parity」「ship 対象 3 組の src/public byte 一致」「glue/dts stale check」。トリガー: Rust toolchain・`Cargo.lock`・`wasm-pack`・build/postprocess scripts・ship manifest の変更、または供給網監査で byte provenance が要求された時。再評価の軸は raw binary diff ではなく parity と公開 copy consistency。`dev-docs/archived/pbi/2026-09-25-14-refactor-ci-paths-filter.md` 後も `wasm-test` の完全保持が必須。**2026-10-12 再評価: gate 入力変更（`beb98820` の `maxBytes`・budget コマンド・CI paths filter）でトリガー発火し、parity 7 paths / publicShip 3 組の byte 一致 / `wasm-test` 保持を実測して基本契約の維持・強化を確認。次回は次の gate 入力変更または byte provenance 要求で発火**）
- [2026-09-25-29-backlog-offscreen-gateway-archive-split.md](2026-09-25-29-backlog-offscreen-gateway-archive-split.md)（🔵 監視中 ― RICE 0.25・2 SP・副作用🟡。`OffscreenGateway` に 14 種の archive operation が query/mutate と同居している ownership 負債。実害は未確認。トリガー: archive subtype の追加、または `SqliteClient` facade / `SqliteRpcClient` archive overload / dashboard service の caller 契約の変更。`ArchiveGateway` 抽出は 28 caller を変更せずに内部だけを分離する前提）

### 2026-09-25 Checking Team 残債 PBI 化ラウンド ― ✅ 29件完了・アーカイブ済み / 🔵 監視 2件 / ⛔ 1件 🔧非機能追加

ワークスペース全量レビュー（2026-09-24、報告書は `dev-docs/archived/plans/2026-09-24-2213-review-workspace.md`、総合評価 88/100）の残存指摘を 31 候補に展開し、RICE 採点して 30 PBI を出力。採点・依存グラフ・5 Whys の詳細は [2026-09-25-00-backlog-checking-team-0924.md](../dev-docs/archived/pbi/2026-09-25-00-backlog-checking-team-0924.md)（2026-10-11 アーカイブ済み）。種別内訳は fix 6 / refactor 9 / doc 5 / investigate 8 / backlog 2。investigate 8 件は着手時の裁定後に `fix` PBI を起票する。

| NN | PBI | 種別 | RICE | SP | 依存 / トリガー |
|---|---|---|---:|---:|---|
| 10 | [investigate-preset-prompt-locale](../dev-docs/archived/pbi/2026-09-25-10-investigate-preset-prompt-locale.md) | investigate | 1.67 | 1.5 | ✅ 完了（2026-09-27 アーカイブ済み。後続 feat 推定 2 SP の仕様を確定） |
| 12 | [fix-offline-recovery-single-owner](../dev-docs/archived/pbi/2026-09-25-12-fix-offline-recovery-single-owner.md) | fix | 1.6 | 3 | ✅ 完了（2026-09-27 アーカイブ済み） |
| 13 | [investigate-obsidian-write-replay-idempotency](../dev-docs/archived/pbi/2026-09-25-13-investigate-obsidian-write-replay-idempotency.md) | investigate | 2.0 | 1 | ✅ 完了（2026-09-27 アーカイブ済み。後続 fix 27-05 も完了） |
| 15 | [investigate-ai-provider-circuit-breaker](../dev-docs/archived/pbi/2026-09-25-15-investigate-ai-provider-circuit-breaker.md) | investigate | 1.5 | 3 | ✅ 完了（2026-09-27 アーカイブ済み。後続 fix は 27-03 として起票・完了（アーカイブ済み）） |
| 16 | [investigate-dashboard-sqlite-ipc-roundtrip](../dev-docs/archived/pbi/2026-09-25-16-investigate-dashboard-sqlite-ipc-roundtrip.md) | investigate | 1.33 | 1.5 | ✅ 完了（2026-09-27 アーカイブ済み。現行維持・refactor なしを裁定） |
| 18 | [investigate-settings-key-single-writer](../dev-docs/archived/pbi/2026-09-25-18-investigate-settings-key-single-writer.md) | investigate | 1.5 | 2 | ✅ 完了（2026-09-27 アーカイブ済み。後続 refactor は 27-04 として起票・完了（アーカイブ済み）） |
| 22 | [investigate-pending-queue-poison-record](../dev-docs/archived/pbi/2026-09-25-22-investigate-pending-queue-poison-record.md) | investigate | 0.75 | 2 | ✅ 完了（2026-09-27 アーカイブ済み。failure-index 方式を裁定・後続 fix 推定 2 SP） |
| 23 | [investigate-deprecated-alias-sunset](../dev-docs/archived/pbi/2026-09-25-23-investigate-deprecated-alias-sunset.md) | investigate | 0.53 | 1.5 | ✅ 完了（2026-09-27 アーカイブ済み。後続 refactor 1 SP の垂直 slice を確定） |
| 25 | [fix-encryption-secret-wrapped-storage](../dev-docs/archived/pbi/2026-09-25-25-fix-encryption-secret-wrapped-storage.md) | fix | 0.5 | 3 | ✅ 完了（2026-09-27 アーカイブ済み。専用 KEK でラップした envelope のみを local に保存。ロールバック無損失は one-way door として未達と記録） |
| 26 | [backlog-wasm-binary-reproducibility-watch](2026-09-25-26-backlog-wasm-binary-reproducibility-watch.md) | backlog | 0.4 | 0.5 | 🔵 監視中 ― 着手トリガー待ち。gate 入力の変更または byte provenance 要求で発火 |
| 27 | [investigate-master-password-removal-reencrypt](../dev-docs/archived/pbi/2026-09-25-27-investigate-master-password-removal-reencrypt.md) | investigate | 0.33 | 3 | ✅ 完了（2026-09-27 アーカイブ済み。匿名 KEK への再暗号化を裁定し ADR supersede を要と判定。set/change/remove の 3 経路を統一） |
| 28 | [investigate-content-hot-path-yield](../dev-docs/archived/pbi/2026-09-25-28-investigate-content-hot-path-yield.md) | investigate | 0.25 | 2 | ✅ 完了（2026-09-27 アーカイブ済み。offscreen 化を裁定・後続実装は別 PBI） |
| 29 | [backlog-offscreen-gateway-archive-split](2026-09-25-29-backlog-offscreen-gateway-archive-split.md) | backlog | 0.25 | 2 | 🔵 監視中 ― 着手トリガー待ち。archive subtype 追加時に発火 |
| 30 | [refactor-utils-namespace-reorg](2026-09-25-30-refactor-utils-namespace-reorg.md) | refactor | 0.08 | 3+ | ⛔ 着手ゲート ― 専用ブランチと統合順序の確定が未了（着手ゲート未発火） |

**PBI 化不要と判定した 1 件**: `setElementHtml` の `<script>` 削除層の縮小は、production 呼び出し 37 箇所 15 ファイルに及ぶ二段防御（`DOMParser` の inert 特性 + 生成 script の除去）で、レビューでも「セキュリティを弱めない」方針が確定済み。コード変更を入れると共通描画基盤の安全性が下がるため PBI を作らず、判定根拠を採点台帳の不採用欄に記録した。

### 2026-09-26 テストの固定待機の解消 ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

- [2026-09-26-05-test-remove-fixed-sleeps.md](../dev-docs/archived/pbi/2026-09-26-05-test-remove-fixed-sleeps.md)（✅ 完了・アーカイブ済み ― RICE 3.0・1 SP・副作用🟢。`local/no-test-sleep` の警告 40 件（16 ファイル）をすべて条件待ちに置き換え、ルールを error に昇格。`npm run validate` 通過、`--repeats=20` で安定）
  - 現代化の追加分: ルールの `const` 束縛遅延解決（追加 3 件検出）、`local/no-greedy-fake-timers`（`warn`、既存 124 箇所の移行待ち）、`local/no-vacuous-negative-wait`（`error`、20 件検出して 19 件修正）
  - 関連 PBI: [06](../dev-docs/archived/pbi/2026-09-26-06-investigate-e2e-retry-flakiness.md)（E2E retry で隠れる失敗）、[07](../dev-docs/archived/pbi/2026-09-26-07-lower-eslint-sleep-threshold.md)（閾値 20ms→0）、[08](../dev-docs/archived/pbi/2026-09-26-08-lint-e2e-tests.md)（`testDir/` を ESLint 対象に）

### 2026-09-24 arch-delivery-loop パネル基盤深化ラウンド ― ✅ 全8件完了・アーカイブ済み

分析パネルラウンド（01-08 アーカイブ済み）後のアーキテクチャ診断（Phase 0・HTML レポート表示済み）で抽出した9候補を RICE 採点し、上位8件を実装。NN は 2026-09-24 内の通し番号（前ラウンド 01-08 はアーカイブ済みのため 09 起点）。台帳送り2件（defineAnalysisPanel 単一登録シーム RICE 3.6・renderTagGraph 抽出 RICE 0.8）は [2026-09-24-00-backlog-archloop-0924.md](../dev-docs/archived/pbi/2026-09-24-00-backlog-archloop-0924.md)（2026-10-11 アーカイブ済み。renderTagGraph は PBI 17 へ昇格済み、defineAnalysisPanel は panelCatalog SSOT で解消として閉じた）を参照。

### 2026-09-24 分析機能強化ラウンド ― ✅ 全8件完了・アーカイブ済み ✨機能追加

分析機能要求（タグクラスタ時間変化・ワードクラスタ・ドメイン分析）＋提案した新規分析9案の計13候補を RICE 採点し、上位6件＋ユーザー明示要求2件（07・08 は台帳順位から昇格）を PBI 化。台帳送り5案＋不採用1案の採点詳細は [2026-09-24-00-backlog-analysis-features.md](2026-09-24-00-backlog-analysis-features.md)（台帳送り5案を保持して live 維持）。依存: 08 は 04 に依存（完了済み）、05-08 は共有期間フィルタ部品（`src/dashboard/components/periodFilter.ts`・02 で新設済み）を再利用。

### 2026-09-22 VulnHunt 監査修正 ― 🔵 監視 1件（11。06-10 は完了・アーカイブ済み）

VulnHunt 監査（`obsidian-smart-history_VULNHUNT_RESULTS_2026-09-22-063916/`、confirmed 7件・エクスプロイトテスト 11/11 PASS・sweep 残件 0）の修正戦略を6 PBI 化。VULN-002+003（enabler 関係）と VULN-005+007（同一位相）を統合、Code Quality 4項は監視 PBI の 11 に束ねた。採点の詳細は [2026-09-22-00-backlog-vuln-remediation.md](../dev-docs/archived/pbi/2026-09-22-00-backlog-vuln-remediation.md)（2026-10-11 アーカイブ済み）。06-10 は 2026-09-23 の autonomous-task-closer で完了（アーカイブ履歴参照）。

- [2026-09-22-11-backlog-defense-in-depth-hardening.md](2026-09-22-11-backlog-defense-in-depth-hardening.md)（🔵 監視中 ― RICE 1.0・監視 0 SP・副作用🟢。**項目1（ssrfGuard ホスト名正規化）は 2026-10-12 に発火・実装済み（`c66a2cce`）: `normalizeHostname` による末尾ドット正規化・localhost 名ホストへのポート許可リスト適用・NAT64 埋め込み IPv4 判定**。残る senderTrust fail-closed・`archive_update` 一貫性・レガシー KDF sunset は発火条件を監視）

### 2026-09-22 保留候補の PBI 化（トリガー待ち） ― ⬜ 未着手 0件 / 🔶 部分実装 1件（03は対策不要でアーカイブ済み） 🔧非機能追加 RICE順: 02 → 03

holistic-0921 の台帳送り2件と、2026-09-22 の差分再レビューで台帳送りにした空 catch を PBI 化。01は holistic-1014b NN01＋F4で吸収されアーカイブ済み（下記）。残りはいずれも再検討トリガーが未発火のため、トリガーが発火するまで着手しない。

- ✅ [2026-09-22-01-backlog-empty-catch-audit.md](../dev-docs/archived/pbi/2026-09-22-01-backlog-empty-catch-audit.md)（✅ 完了・吸収 ― 7箇所全件裁定：記録4件・理由付き沈黙3件。NN01 `1afa7b25`＋F4で実施。新規空catchは将来ラウンド送り）
- ✅ [2026-09-22-02-backlog-tagcooccurrence-relocation.md](../dev-docs/archived/pbi/2026-09-22-02-backlog-tagcooccurrence-relocation.md)（✅ 完了・アーカイブ（2026-10-30）― 実装チェック 8/8 達成。`src/dashboard/tagCooccurrence.ts`/`tagCooccurrenceHybrid.ts` を `src/utils/` Layer 2 へ移設（byte-identical・rename similarity 96%/97%）。消費側 22 ファイル import 更新、層分類 SSOT（eslint rule+LAYERS.md）登録、旧パス逆戻り pin テスト新設（ミューテーション検証済み）。旧パス参照 4 件はコメント修正済み。ブランチ feature/tagcooccurrence-relocation（`166b2052`/`624df43d`/`38e9b0c9`/`cb76db17`））
- ✅ [2026-09-22-03-backlog-local-provider-origin-rule.md](../dev-docs/archived/pbi/2026-09-22-03-backlog-local-provider-origin-rule.md)（✅ 対策不要で完了・アーカイブ ― 2026-10-23 公式仕様調査: LM Studio は Enable CORS スイッチの標準CORSモデルで Origin 拒否は非文書化、拡張機能のSW fetch は host_permissions（localhost:1234 含む）で CORS 免除のため失敗モードなし。拒否報告が来たら再検討）

**WASM移行バッチの全候補判定が完了（2026-09-21）**: 採用=pii-sanitizer（3.9x）・textrank（13.36x）・tag-cooccur（5.53x）。保留=sentence-dedup（実行環境制約）。不採用=md-sanitize（撤去）・prompt-scan（PBI-24 に引き継ぎ）・serde スパイク（下記アーカイブ）。次に移植するのは「計算律速であることを実測で示せたものだけ」。tag-cooccur（17/21/22）は 2026-09-24 にアーカイブ済み（アーカイブ履歴参照）。

**sentence-dedup（2026-09-20 実装・0ed11095）の配線は不採用で確定（2026-09-21）**: 唯一の呼び出し元 `src/utils/contentExtractor/index.ts` がコンテンツスクリプト（`src/content/contentKernel.ts`）専用経路で実行されるため、ページ側 CSP で WASM 初期化を保証できず、配線しても実運用ではほぼ常に TS フォールバックになる。速度利得も 1.13〜1.28x と小さく、メモリ利得（フットプリント 0.22→0.00MB/call・実測）は dedup ステージの offscreen 移設（処理順の意味論が変わるアーキテクチャ変更）と引き換えになるため、現時点では採用しない。クレート・ハイブリッド・CI ゲート（src コピー）は STAGED のまま資産保持し、将来のパイプライン移設時に再評価する。

### 2026-09-15 AMO 公開 ― ✅ 完了（2026-09-23 審査通過・公開済み、アーカイブ済み）

- ✅ [2026-09-15-01-backlog-firefox-amo-publish.md](../dev-docs/archived/pbi/2026-09-15-01-backlog-firefox-amo-publish.md)（**公開済み**: <https://addons.mozilla.org/ja/firefox/addon/yasumaro-ai-browsing-logger/>、公開版 6.9.17 / 2.89 MB、2026-09-23 更新。審査指摘なしで通過。提出前修正は sources zip 597MB→23.6MB、data_collection_permissions 追加、strict_min_version 140 で addons-linter 0 errors / 0 warnings / 0 notices。2026-09-26 に署名版での実機 smoke（同意→記録→検索）完了をユーザー報告で受領。FAQ (ja/en) のインストール手順も公開実情に合わせて更新済み）


### 将来候補の統合台帳（live）

- [2026-09-05-00-backlog-future.md](2026-09-05-00-backlog-future.md) ― 旧ラウンド backlog（0831a / 0902 / 0903 / 0904 arch2・perf / 0905 arch3・arch4・arch5・review-fixes）に散在していた見送り・トリガー付き・製品判断待ち候補の統合台帳（2026-09-05 整理・2026-09-23 に 0915〜0921 ラウンド台帳の未採番候補7件を統合）。着手はトリガー別に管理。次ラウンドの architecture review はこれを入力にする

## 運用ルール

- 新規PBIは `pbi/YYYY-MM-DD-NN-type-slug.md` として作成する
  （`type` は `feat` / `fix` / `refactor` / `doc` / `test` / `investigate`。
  ファイル名の種別がそのまま機能追加/非機能追加の判定基準になる）
- **NN は 1 日付内で通し番号（実行順の鍵）であり、重複させてはならない。**
  複数セッションが並行して PBI を作成する場合も、この INDEX の「実装順（確定）」
  セクションを確認して空き番号を採番すること。衝突が起きた場合は
  実装が進行していない側をリネームする（進行中の側を壊さない）
- 実装計画は `dev-docs/plans/YYYY-MM-DD-pbiNN-<slug>-plan.md` として作成する
- **`plans/` ディレクトリは廃止。** 今後はすべて `dev-docs/plans/` に一本化する
- **完了したPBIは `dev-docs/archived/pbi/` へ、対応する実装計画は
  `dev-docs/archived/plans/` へ `git mv` で移動する**
- 対応する dig-findings ファイル（`dev-docs/dig-findings-*.md`）は
  `dev-docs/archived/` へ `git mv` で移動する
- 移動したらこのINDEXの表から行を削除し、下の「アーカイブ履歴」に1行追記する

---

## アーカイブ履歴

完了済みPBIは [dev-docs/archived/pbi/](../dev-docs/archived/pbi/)、
その実装計画は [dev-docs/archived/plans/](../dev-docs/archived/plans/) にある。

### 2027-01-01 Wave2 リリース準備 PBI 完了 ― 2026-12-22-10, 12

- [v6.9.88 との性能・サイズ比較](../dev-docs/archived/pbi/2026-12-22-10-perf-v6-10-vs-v6-9-88-perf-size.md)(完了・アーカイブ: bench:e2e の未測定理由を含む残項検証と shipped tree の注記。PR #353)
- [Dependabot 5 件と 2 桁マイナー版のリリース経路](../dev-docs/archived/pbi/2026-12-22-12-chore-dependabot-and-two-digit-minor-release-path.md)(完了・アーカイブ: 5 件の決着、ignore 不要判断、版管理経路とテスト確認。PR #354)

### 2027-01-01 Wave1 リリース準備 PBI 完了 ― 2026-12-22-01, 08, 09

- [stable ラインのバージョニングポリシー更新](../dev-docs/archived/pbi/2026-12-22-01-docs-stable-versioning-policy.md)(完了・アーカイブ: EOL 2027-01-30 確定、CI `support/**` 対応確認。PR #349)
- [manifest 差分とセキュリティ確認](../dev-docs/archived/pbi/2026-12-22-08-security-manifest-diff-and-security-review.md)(完了・アーカイブ: 依存監査 0 件、Firefox 開示整合、監視 4 件の最終確認と wasm 再発火の再評価。PR #351)
- [AI モデル ID の生存確認](../dev-docs/archived/pbi/2026-12-22-09-chore-model-id-liveness-check.md)(完了・アーカイブ: 公式一覧で生存確認、退役 ID 0 件。PR #350)

### 2027-01-01 PBI cleanup 完了 ― 2026-12-22-05

- [部分実装機能の出荷判断](../dev-docs/archived/pbi/2026-12-22-05-chore-partial-feature-ship-decision.md)(完了・アーカイブ: 判断記録と利用者向け文書は反映済み、INDEX の該当機能も ✅ へ更新済み)

### 2027-01-01 大局的コード改善 round6 追補 (深掘り後続)

深掘りで「台帳送り候補も全件同列に実装する」と決定した追補ラウンド。テーマ別 PR で連続実装する。

| NN | PBI | テーマ | 備考 |
|---|---|---|---:|
| 13 | [リリーススクリプトの成果物保護と version/CHANGELOG 単一化](../dev-docs/archived/pbi/2027-01-01-13-fix-release-script-ssot.md) | release / script SSOT | 完了・アーカイブ済み |
| 15 | [storage 境界と MV3 session state の整理](../dev-docs/archived/pbi/2027-01-01-15-refactor-storage-boundaries.md) | storage / session state | 完了・アーカイブ済み |
| 16 | [session storage の SessionStoragePort 全面移行](../dev-docs/archived/pbi/2027-01-01-16-refactor-session-storage-port.md) | A1 永続化基盤 | 完了・アーカイブ済み |
| 17 | [local Markdown scheduler の単一 install owner](../dev-docs/archived/pbi/2027-01-01-17-fix-local-md-scheduler-single-owner.md) | A2 実行基盤 | 完了・アーカイブ済み |
| 18 | [publish polling / Chromium launch helper の共通化](../dev-docs/archived/pbi/2027-01-01-18-refactor-script-helper-ssot.md) | A3 script SSOT | 完了・アーカイブ済み |
| 19 | [savedCollectionsPanel の View/Actions 境界整理](../dev-docs/archived/pbi/2027-01-01-19-refactor-saved-collections-panel-boundary.md) | B1 コレクション UI | 完了・アーカイブ済み |
| 20 | [collection clause 変換 / V2 fan-out の共通化](../dev-docs/archived/pbi/2027-01-01-20-refactor-collection-query-ssot.md) | B2 コレクション query | 完了・アーカイブ済み |
| 21 | [表示 locale と安全な外部リンクの統一](../dev-docs/archived/pbi/2027-01-01-21-refactor-locale-and-safe-links.md) | C 表示・リンク | 完了・アーカイブ済み |

### 2027-01-01 大局的コード改善 round6 (12件) 完了 ― 2027-01-01-01〜12

2027-01-01 の大局的コード改善 (holistic-code-improvement) round6。バッチ1 (DRY / SoC の 5 件) に加え、堅牢性レビューで確定した実害修正 7 件をバッチ2として実装した。バッチ2は、オフライン再試行の項目欠落、常駐アラームの再作成、通知失敗時の保留ページ削除、同意撤回後の履歴利用・Obsidian 追記、プレビュー記録の空本文と確認前更新、レガシー移行の progress 上書き、コンテンツカーネルの pause 購読漏れを扱う。最終ゲートは `npm run validate` 20,092 tests 全緑 + `npm run build` 緑。RICE 採点表・依存マップ・様子見リストは [2027-01-01-00-backlog-holistic-review.md](2027-01-01-00-backlog-holistic-review.md) を参照。

| NN | PBI | 元テーマ | RICE | SP | 難易度 | 副作用 |
|---|---|---|---:|---:|---|---|
| 01 | [ナビゲーション軌跡のセッションストレージ失敗隔離](../dev-docs/archived/pbi/2027-01-01-01-fix-nav-trail-storage-failure-isolation.md) | テーマ1 | 6.00 | 2 | 🟢 | 🟢 |
| 02 | [未使用の recordingValidator.isValidFetchUrl 削除](../dev-docs/archived/pbi/2027-01-01-02-refactor-remove-dead-fetch-url-validator.md) | テーマ2 | 4.00 | 1 | 🟢 | 🟢 |
| 03 | [CSV/TSV の数式無効化ルール集約](../dev-docs/archived/pbi/2027-01-01-03-refactor-spreadsheet-formula-escape-ssot.md) | テーマ3 | 4.00 | 1 | 🟢 | 🟢 |
| 04 | [プロバイダー origin 移行の共通骨格抽出](../dev-docs/archived/pbi/2027-01-01-04-refactor-provider-migration-dedup.md) | テーマ4 | 3.00 | 1 | 🟢 | 🟢 |
| 05 | [リマインダーポリシーの中立層集約](../dev-docs/archived/pbi/2027-01-01-05-refactor-reminder-policy-ssot.md) | テーマ5 | 2.50 | 2 | 🟢 | 🟢 |
| 06 | [オフライン再試行の診断項目保持](../dev-docs/archived/pbi/2027-01-01-06-fix-offline-retry-diagnostic-fields.md) | 追加テーマ6 | 12.00 | 1 | 🟢 | 🟢 |
| 07 | [5 分周期アラームの再作成防止](../dev-docs/archived/pbi/2027-01-01-07-fix-standing-alarm-guard.md) | 追加テーマ7 | 12.00 | 1 | 🟢 | 🟢 |
| 08 | [通知失敗時の保留ページ保持](../dev-docs/archived/pbi/2027-01-01-08-fix-notification-pending-on-failure.md) | 追加テーマ8 | 9.00 | 1 | 🟢 | 🟢 |
| 09 | [調査レポート・リマインダーの同意ゲート](../dev-docs/archived/pbi/2027-01-01-09-fix-consent-gate-research-reminder.md) | 追加テーマ9 | 7.50 | 2 | 🟡 | 🟢 |
| 10 | [プレビュー記録の本文と早期更新の修正](../dev-docs/archived/pbi/2027-01-01-10-fix-preview-record-semantics.md) | 追加テーマ10 | 7.50 | 2 | 🟡 | 🟢 |
| 11 | [レガシー移行の失敗バッチで停止](../dev-docs/archived/pbi/2027-01-01-11-fix-legacy-migration-progress.md) | 追加テーマ11 | 3.00 | 2 | 🟡 | 🟢 |
| 12 | [コンテンツカーネルの pause 購読解除](../dev-docs/archived/pbi/2027-01-01-12-fix-content-kernel-pause-disposer.md) | 追加テーマ12 | 2.00 | 1 | 🟢 | 🟢 |

### 2026-12-31 コードレビュー指摘フォローアップ (4件) 完了 ― 2026-12-31-01〜04

- [AMO 拡張 ID の単一情報源化と一致ガード](../dev-docs/archived/pbi/2026-12-31-01-fix-amo-extension-id-ssot.md)(✅ 完了 2026-12-31、PR #332。共有定数 `src/utils/amoAddonId.ts` を新設し、`wxt.config.ts` と `scripts/publish/amo-submit.mjs` を統一。manifest/提出 ID の一致ガードと負の証明を追加。validate 1431 files / 20084 tests、ビルド成果物 SHA-256 一致)
- [web-ext 削除後の開発時ブラウザ起動の仕様を明文化する](../dev-docs/archived/pbi/2026-12-31-02-docs-wxt-dev-runner-without-web-ext.md)(✅ 完了 2026-12-31、PR #332。`npm run dev` の実測で `dist/chromium-mv3-dev` と手動読み込み案内を確認し、CONTRIBUTING 日英と DEPENDINGS に追記)
- [DEPENDINGS.md の依存照合見出しの実測日を揃える](../dev-docs/archived/pbi/2026-12-31-03-docs-dependings-date-alignment.md)(✅ 完了 2026-12-31、PR #332。§2 見出しを 2026-12-31 実測へ更新し、履歴セクションは未変更)
- [wxt.config.test.ts のテスト構造を関数単位に揃える](../dev-docs/archived/pbi/2026-12-31-04-refactor-wxt-config-test-structure.md)(✅ 完了 2026-12-31、PR #333。describe の入れ子を関数単位へ移動し、13 tests 成功とトップレベルの失敗名を確認。validate 1431 files / 20079 tests)

### 2026-12-20 GA スモークの Brave 任意ブラウザ対応 (1件) 完了 ― 2026-12-20-01

- [GA スモークランナーで Brave を任意の追加ブラウザとして実行する](../dev-docs/archived/pbi/2026-12-20-01-chore-ga-smoke-brave-support.md)(✅ 完了 2026-12-20、PR #289。`--browsers=brave` を追加し、chrome zip を共有して 1 回だけビルド、Playwright `executablePath` + CDP `Extensions.loadUnpacked`、`GA_SMOKE_BRAVE_BIN` 対応。Brave 159.0.8154.107 のフル smoke 合格 9・一部自動 1・不合格 0、ja/en-US 合格。既定 3 ブラウザとレポート互換は不変更。Chrome 不在・AMO secret 不在・Edge 未実施・人手目視は残 blocker)

### 2026-12-19 リリース前実機・人手確認 (1件) 完了 ― 2026-12-19-03

- [リリース前の実機・人手確認を完了可能な範囲で実行する](../dev-docs/archived/pbi/2026-12-19-03-chore-pre-release-manual-verification.md)(✅ 完了 2026-12-19、PR #287。main `a014c52e6` の 6.9.87 で Firefox 163.0 smoke を実行し合格 9・一部自動 1・不合格 0、ja/en-US 合格、`--write-log` で manual-tests に追記。publish-stores 52 tests、web-ext lint 0 errors、AMO sources archive 準備、test:coverage 生成後 `release:check:fast` 9 項目合格。Chrome 不在・AMO secret 不在・Edge 未実施・ブラウザ UI/OS 通知/通知・診断パネル/09-07 の人手 2 項目は未完了のまま blocker/人手項目として分離)

### 2026-12-19 Rust/WASM クレート patch 更新 (1件) 完了 ― 2026-12-19-02

- [Rust/WASM クレートの patch 更新と成果物再ビルド](../dev-docs/archived/pbi/2026-12-19-02-chore-rust-wasm-patch-updates.md)(✅ 完了 2026-12-19、PR #285。5 クレートの Cargo.lock を patch 更新し、`wasm-bindgen` 0.2.130 等で `npm run build:wasm` 再ビルド。parity 8 ファイル 377 tests、maxBytes 内、validate 20077 tests 緑。CLI と toolchain/wasm-pack は別扱い)

### 2026-12-19 旧 wa-sqlite 移行コードのサンセット (1件) 完了 ― 2026-09-05-32

- [旧 wa-sqlite 移行コードのサンセット実行](../dev-docs/archived/pbi/2026-09-05-32-refactor-wasqlite-sunset.md)(✅ 完了 2026-12-19、PR #284。ADR-014 ゲート 2026-12-17 到達と issue #154 の genuine 未完了報告 0 件を確認して実施。旧 OPFS/IDB 移行コード 5 ファイル、`wa-sqlite` 依存、診断パネルの旧 DB 移行セクション・status extras・i18n 31 キー×2 を削除。`validate` 20004 tests・build 緑、zip chrome 2.6→2.0MB / firefox 3.1→2.6MB)

### 2026-12-18 E2E 残件 (1件) 完了 ― 07 (context 共有)

- [E2E の extension context をファイル単位で共有して起動固定費を削る](../dev-docs/archived/pbi/2026-12-18-07-refactor-e2e-context-reuse.md)(✅ 完了 2026-12-19、PR #278。`extension-shared.fixture.ts` の worker スコープ manager が spec ファイル + locale/headless を key に context を共有し、テストごとに page を新規作成。storage 全消し + seed 再適用、SQLite は `clear_all`、migration 状態は保持。既定共有で `sharedContext: false` の opt-out は理由コメント付き 23 spec。計測は `[e2e-context]` / `[e2e-context-summary]` を出力)

### 2026-12-19 匿名 KEK 初期化競合の修正 (1件) 完了 ― 01

- [匿名暗号化キーの初回生成をコンテキスト間で排他しマスターパスワード E2E flake を修正する](../dev-docs/archived/pbi/2026-12-19-01-fix-anonymous-kek-cross-context-race.md)(✅ 完了 2026-12-19、PR #277。拡張ページと Service Worker が別々に匿名 salt + secret を初回生成し、一方の KEK で暗号化した API キーがもう一方で復号できず `Could not decrypt obsidian_api_key` で abort する問題を、Web Locks の排他ロックと待機後の再読込で解消。secret wrapping KEK の初回生成にも同じ排他を適用。回帰テスト 6 件を追加し、`validate` 20055 tests 緑)

### 2026-12-18 E2E 残件 (1件) 完了 ― 09 (headed 起動オプションの転送)

- [調査レポート E2E が headed で走るよう起動オプションを転送する](../dev-docs/archived/pbi/2026-12-18-09-fix-e2e-headed-context-option.md)(✅ 完了 2026-12-19、PR #274。`launchExtensionContext` に `headless` を足し、fixture が組込の `headless` オプションを転送して `interaction` プロジェクトの `headless: false` が実際に届くようにした。あわせて、headed でも SW 起点ダウンロードは page の download イベントに出ないことが判明したため、テストは SW の `chrome.downloads.download` の引数を記録して data URL を検証する形に変更。ステータス文言の `{0}` が置換されていなかった i18n バグも `$1` + placeholders に修正。CI の除外タグと `--grep-invert` を全廃し、test ジョブは 140 → 142 件)

### 2026-12-18 E2E 残件 (2件) 完了 ― 08 (Ask 履歴の擬似 LanguageModel)

- [Ask 履歴 E2E を Service Worker の擬似 LanguageModel で CI に戻す](../dev-docs/archived/pbi/2026-12-18-08-test-e2e-ai-backend-stub.md)(✅ 完了 2026-12-19、PR #273。`testDir/e2e/fixtures/fakeBuiltInAi.ts` が `context.serviceWorkers()[0].evaluate` で `globalThis.LanguageModel` を差し替え、実モデルなしで Ask 履歴の回答 2 件を CI に復帰。失敗系 1 件も追加。CI の除外は `--grep-invert @headed-only` のみになり、test ジョブは 137 → 140 件。副産物として、ask 検索が質問文を literal に照合するため自然文の質問では no_evidence になること、引用の順序が rank 同点で不定だったことも判明し、テストを直した)

### 2026-12-18 E2E 残件 (1件) 完了 ― 10 (usability 重複の除去)

- [usability 48 テストが test ジョブでも走る重複を止める](../dev-docs/archived/pbi/2026-12-18-10-fix-e2e-usability-project-duplicate.md)(✅ 完了 2026-12-19、PR #272。`extension` プロジェクトの `testIgnore` に `**/usability/**` を追加し、test ジョブの 3 シャード合計 185 → 137 件、テスト本体 7.0m → 4.9m(-126s、うち usability 分 94.3s)。最長シャードの wall は 3m25s → 3m12s(-13s) で、残る律速は interaction の重いテストが集まる shard 3 の偏り)

### 2026-12-18 大局的コード改善 round5 (6件) 完了 ― 6件

2026-12-18 の大局的コード改善 (holistic-code-improvement) round5。v6.9.87 で入った PBI 2026-12-09-01〜06 の差分を対象に、4 観点 (DRY / SoC・境界 / 拡張性 / 堅牢性) を並列調査して確定した 6 件。診断の主眼は「新しく足した 1 本の機能が、既存の継ぎ目 (gate 表・結果契約・surface 区分) に乗らず、判定と語彙を呼び出し側に複製している」こと。バッチ1 (01+06 並列) → バッチ2 (02+03+04 並列) → バッチ3 (05 直列) の 3 バッチで実装し、最終ゲートは validate 20029 tests 全緑 + build 緑。RICE 採点表・依存マップ・様子見リストは [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) を参照。

| NN | PBI | 元テーマ | RICE | SP | 難易度 | 副作用 |
|---|---|---|---:|---:|---|---|
| 01 | [エクスポート時暗号化の fail-closed 述語](../dev-docs/archived/pbi/2026-12-18-01-refactor-encrypt-export-predicate.md) | 様子見から昇格 | 10.00 | 1 | 🟢 | 🟢 |
| 02 | [除外コード語彙の SSOT 化](../dev-docs/archived/pbi/2026-12-18-02-refactor-exclusion-code-ssot.md) | テーマ1 | 7.00 | 3 | 🔴 | 🟡 |
| 03 | [週次ダイジェストの再試行停止契約](../dev-docs/archived/pbi/2026-12-18-03-fix-digest-retry-stop-contract.md) | テーマ3 | 6.40 | 3 | 🔴 | 🟡 |
| 04 | [レビューサマリ結果契約の一本化](../dev-docs/archived/pbi/2026-12-18-04-refactor-review-summary-result-contract.md) | テーマ2 | 6.00 | 2 | 🟡 | 🟢 |
| 05 | [除外通知の surface 判定](../dev-docs/archived/pbi/2026-12-18-05-fix-exclusion-notice-surface.md) | テーマ4 | 5.00 | 2 | 🟡 | 🟡 |
| 06 | [月次 alarm の arm 一本化](../dev-docs/archived/pbi/2026-12-18-06-refactor-monthly-alarm-arm.md) | テーマ5 | 4.00 | 1 | 🟢 | 🟢 |

### 2026-12-07 DASHBOARD_SQLITE 4-hop codec/retry 単一 owner 化 (arch-loop 候補4) 完了 ― 1件

arch-delivery-loop 診断の候補4 (RICE 0.19・推奨強度「弱」・Confidence 0.5) を、全面実施の裁定のもと 6 条件を DoD に格上げして Wave 0-3 の 4 PR で実施。Wave 0: dashboardHop 単一 owner + golden pin + contract-derived fake + worker/backend 形状契約。Wave 1: gateway dumb executor + DashboardRetryOptions 廃止 + hop/subtype mismatch fail-closed。Wave 2: archive adapter 形式化 + メモ化。Wave 3: 呼び出し側 flag 凍結 + LAYERS/CHANGELOG。retry/timeout 値はバイト同一凍結、validator/token/staging・型 pin は不変。全 wave で挙動不変・CI 全緑。

- **2026-12-06-05-refactor-sqlite-hop-codec-unify** (PR #246/#247/#248/#249): dashboard-hop triple の単一 owner 化、gateway dumb executor、archive adapter、flag 凍結

### 2026-12-07 .db エクスポート 64MiB 上限 (issue #214 残差) 1 件完了 ― 1件

issue #214 の残差 (単一メッセージ転送で DB 約 48MiB 超が 64MiB 上限に当たる) を restore 対称の staging チャンク転送で閉じた。PR #242 マージ (実装 b37ec95e7 + 空チャンク修正 03e1fc1)。CI E2E で発覚した chunk 応答の二重ラップ (`{ data: { data } }` → `bytesToBase64` 空文字) を投影修正で解消。validate 19877 tests 全緑、CI 全緑。

- **2026-12-02-03-fix-db-export-chunked-transfer** (PR #242): backup_begin/chunk/finish/abort セッション転送、単一応答経路の残留なし。暗号化バックアップ (同一 exportDb 経路) も同時に治る

### 2026-12-06 大局的コードレビュー round4 11 件完了 ― 11件

2026-12-05 の大局的コードレビュー round4 の 11 PBI をアーカイブ。診断の主眼は「宣言と実装・検査の乖離」で、層ゲート新設 (04)、webhook 中立化 (03)、validator fail-closed 化 (01)、audit alias 強化 (02) を含む。全 PBI の受け入れ基準・DoD は実装証跡 (pin テスト・validate 全緑・CHANGELOG 記載) で確認済み。事後レビュー (no test weakening、exfiltration なし、宣言外の挙動変更なし) で critical / major 指摘ゼロ。実装コミット: 9835c2ccb (01)、3e31f2b7e (02)、f1008fbc1 (03)、e78fab6ac (04)、e2e9d040c (05)、e93210d60 (06)、0f551ff26 (07)、fe6856d1b (08)、fb019bda9 (09)、04addccf3 (10)、2e7552c51 (11)。台帳 [2026-12-05-00-backlog-holistic-review.md](2026-12-05-00-backlog-holistic-review.md) は `pbi/` に残し次ラウンドの起点とする。

- **2026-12-05-01-fix-messagerouter-validator-pin**: VALIDATOR_EXEMPT_TYPES + fail-closed dispatch + parity pin (CHANGELOG の仕様変更節に明記)
- **2026-12-05-02-fix-raw-keys-audit-alias-detection**: STORAGE_AREA_ALIAS_RE + 理由必須化、バイパス実証のメタテスト
- **2026-12-05-03-refactor-webhook-export-neutral-layer**: 共有部 5 モジュールを utils/storage へ移設、wire 形式 pin 凍結
- **2026-12-05-04-fix-dashboard-background-layer-gate**: ソース走査ゲート、許可 7 エントリを LAYERS.md に理由付き記録
- **2026-12-05-05-refactor-dead-url-path-helpers**: 死蔵ヘルパー 2 件削除 (185 行)
- **2026-12-05-06-refactor-settings-export-classification-ssot**: settingsClassification.ts 新設、184 キー凍結 pin
- **2026-12-05-07-refactor-provider-addition-surface**: maxTokens 派生化、CONTRIBUTING 再構成
- **2026-12-05-08-refactor-staging-registry-factory**: createStagingRegistry 集約、タイミング差は pin 凍結
- **2026-12-05-09-refactor-sqlite-result-vocabulary-home**: messaging/sqliteResults.ts 新設、逆辺解消
- **2026-12-05-10-refactor-concurrency-tier-registry**: CONCURRENCY_TIERS 表を audit pin 内に新設
- **2026-12-05-11-refactor-panel-micro-infra**: panelDomHelpers / panelErrorTranslation 新設、重複再発 pin

### 2026-12-03 リファクタリング診断 round3 17 件完了 (yasumaro-refactor) ― 17件

コードベース全体の診断 round3 (生候補 112 件 → 17 PBI) を 5 バッチ並列で実装し、`npm run validate` 1,401 ファイル / 19,656 テストで閉じた。全差分の adversarial review で critical / major 指摘ゼロ。実装時の診断訂正 (tranco キャストは load-bearing、structuredClone は意図的契約で KEEP、Layer SSOT 登録漏れの検出ほか) は台帳 [2026-12-03-00-backlog-refactor-round3.md](../dev-docs/archived/pbi/2026-12-03-00-backlog-refactor-round3.md) の実装記録に集約。

- **2026-12-03-03-refactor-prompt-write-failure** (`b0794a3`): 削除・有効化の書き込み失敗を可視化し、スナップショット更新を書き込み成功後に移動。(Copy) 接尾辞を i18n 化、行ボタン id を幾何定数から派生。
- **2026-12-03-04-refactor-remote-ai-async-errors** (`fbdf8af`): dedupe 後始末の unhandled rejection を解消し、testConnection 失敗 2 経路を pushFailure に統合 (field order 不変、Red テスト実証)。
- **2026-12-03-05-refactor-pii-sanitizer-hotpath** (`a3e8bc5`): 統合正規表現をモジュールスコープで 1 回構築にし、二重 sort 死コード削除。連続呼び出し pin 3 件追加。
- **2026-12-03-06-refactor-validators-dedup** (`85aaf52`): 同一検査列を 3 ヘルパーに統合、totalBytes spec / decodeGateway 共有化、マジック 64 を VALIDATOR_LIMITS へ。エラー文 byte-identical。
- **2026-12-03-07-refactor-popup-record-ui** (`0ddf7b1`): ダイアログ show/close 構造とボタン復元尾を統合し、裸 catch 2 件に logWarn。
- **2026-12-03-08-refactor-backup-diagnostics-dry** (`ba7e453`): SplitBackupInput の全フィールド再記述をやめ、decrypt ループ/gzip twins を統合、randomHexId 新設、診断パネルのマスク・行生成・常真 hints を整理 (表示不変)。
- **2026-12-03-09-refactor-redundant-casts** (`db129b3`): 型が保証する冗長キャスト 6 クラスタを削除 (tranco :27-28 は load-bearing で維持)。
- **2026-12-03-10-refactor-storage-cleanup** (`98ad0a1`): settingsMigration 831 行を 4 モジュール+66 行 facade へ分割 (非循環 pin)。structuredClone は意図的契約で KEEP。
- **2026-12-03-11-refactor-background-dry** (`984f7ae`): passthrough shim 5 削除+テスト 29 assertion 移行、alarm/restore リテラル定数化。
- **2026-12-03-12-refactor-dashboard-panels** (`d7bc7b3`): state 直代入を reducer 経由へ、bulk delete ポリシー共有化、formatShortTime 新設 (表示不変)。
- **2026-12-03-13-refactor-content-offscreen-minor** (`44ccc8f`): FTS 語彙共有定数化 (lookbehind 差保持)、OffscreenResponse 重複メンバ除去、probe 報告共通化。
- **2026-12-03-14-refactor-import-flow** (`0e80c47`): import 3 経路を runner に統合 (差分は認証 hook+2 ログラベル)。exportDownload 新設。
- **2026-12-03-15-refactor-type-strengthening** (`5081965`): depsMethod keyof 化で typo をコンパイルエラー化、位置インデックス廃止、TrustDbKernel 二段キャスト除去。
- **2026-12-03-16-refactor-trust-settings** (`385ee7c`): read/render/purge 分離 (戻り値契約 pin-first)、Enter ハンドラ・initialize boilerplate 統合。
- **2026-12-03-17-refactor-message-router-orchestrator** (`f65c071`): 1 インスタンス 2 キー登録、URL gate 統合 (log shape 凍結)、mutex envelope 統合 (順序コメント移設)。
- **2026-12-03-18-refactor-consent-key-ssot** (`8aef8a3`): consent キー列挙 3 箇所を SSOT 化 (pin-first、キー文字列不変)。
- **2026-12-03-19-refactor-service-worker-wiring** (`0755a4b`): no-op 7 箇所を 2 定数へ統合。handleX は目標形のため不変、onRemoved 分離維持。

### 2026-11-26 残件 PBI 2 件（成果物検証仕上げ + フォーム抽出共通化）完了 ― 2件

- **2026-11-24-03-release-artifact-provenance**: `v6.9.78` の chrome / firefox / edge 3 zip について `shasum -a 256 -c SHA256SUMS`（3/3 OK）と `gh attestation verify`（3/3 成功）をローカルで実測確認。`docs/RELEASE_VERIFICATION.md` を日英バイリンガル化し、`README.md`（方法4 / Option 4 / 文書一覧 / Documentation）、`docs/guides.html`、`dev-docs/DOCUMENTATION_GUIDE.md` へリンクを配線。`HANDOFF-GA.md` と `handoff/03` もアーカイブ。
- **2026-11-21-05-refactor-settings-form-binding-adoption**: `src/utils/settingsFormBinding.ts` に `getChecked` / `getValue` と単体テスト 6 件を追加し、`gistSettings.ts`・`webhookExportSettings.ts`・`trustSettings.ts`・`contentSettings.ts`・`privacyConsentController.ts`・`aiSummaryCleansingSettingsV2.ts` の 6 ファイルを移行。`npm run validate` 1,366 ファイル / 19,231 テスト全パス。

### 2026-11-26 GA リリース準備・監査 run-3・実機スモーク・DRY/KISS 一括整理 ― 24件

- **2026-11-25-02-fix-post-delete-all-encryption-key-cache**: 全データ削除・鍵変更後に他コンテキストの暗号化キーキャッシュが残留する不具合を `chrome.storage.onChanged` 購読と `clearAllLocalData()` 即時破棄で修正（`0811787e8`、`v6.9.78`）。
- **2026-11-25-01-fix-firefox-header-detector-extraheaders**: Firefox の `HeaderDetector` が `'extraHeaders'` 指定で初期化失敗する不具合を `['responseHeaders']` フォールバックで修正、Firefox 159 実機 Webhook PASS 確認済み（`0811787e8`、`v6.9.78`）。
- **2026-11-24-20-test-e2e-probe-diagnosis**: `waitForE2EProbeInit` の 3 段階化と実時間系 5 ファイルの `extension-heavy` 分離を実装（`42fd9774f`）。
- **2026-11-24-19-fix-ai-policy-fail-closed**: `ai_domain_policy` の不明値を `no-summary` へ fail-closed 化（`7f6487a0d`、監査 run-3 NV-2）。
- **2026-11-24-18-fix-webhook-allowlist-narrowing**: webhook 許可リストをループバック専用 16 件へ縮小し関連文書を更新（`5e1089f59` / `6083a8d9a`、監査 run-3 NV-1）。
- **2026-11-24-17-fix-blob-tier-trust**: content script の設定読みを政策キーへ限定し世代ずれを fail-closed 化（`f82f12f92`、監査 run-3 C-5/C-6）。
- **2026-11-24-16-fix-obsidian-failure-surfacing**: regenerate の Obsidian 書き込み失敗の通知表面化と 412 競合の誤分類を修正（`0e93b0ff8`、監査 run-3 C-3/C-4）。
- **2026-11-24-15-fix-webhook-token-plaintext-storage**: webhook 宛先 URL の平文保存を暗号化し content script から不可読化（`928cc8a03`、監査 run-3 C-1）。
- **2026-11-24-08-release-ga-smoke-test**: GA スモーク自動ランナー `npm run smoke:ga` 実装と Chrome 158 / Edge 158 / Firefox 159 実機 `6.9.78` 全項目通過を完了（`909ae194c` / `0811787e8`）。
- **2026-11-24-07-release-ga-security-audit-run3**: セキュリティ監査 run-3 完走、owner 製品判断 3 件反映、修正 PBI 15〜19 と関連文書更新を完了（`ca6023508` / `6083a8d9a`）。
- **2026-11-24-06-fix-webhook-egress-e2e-allowlist**: `webhook-egress.spec.ts` を専用許可リストと実 UI 経由の保存確認に追従（`545b6be50` / `a24be47be`）。
- **2026-11-24-05-feat-obsidian-conflict-user-notice**: 412 競合の再試行後失敗時に専用通知と保留理由 `obsidian-write-conflict` を記録（`f3b8df983`）。
- **2026-11-24-04-release-ga-preparation**: README 日英対称化、`CHROMEWEBSTORE.md` 3 ストア共用化、`v6.9.78` 採番・GitHub Release・crates.io・Chrome/Edge/AMO 全ストア提出まで完了（`5d2955aab` / `0811787e8` / `90d6c2c8c`）。
- **2026-11-24-02-feat-ga-dev-feature-graduation**: 開発中 4 機能の判定材料を整理し owner 裁定（4 機能とも開発中維持、09 見送り）を ADR 採用済みとして確定（`4088edea4` / `d3eea2533`）。
- **2026-11-24-01-feat-webhook-sidebar-experimental-section**: webhook export をサイドバーの In Development 区分へ移動（`6f12ae7fb`）。
- **2026-11-23-04-feat-obsidian-if-match-412**: Obsidian 書き込みに `If-Match` 競合検出と 412 の 1 回再書き込みを実装（`1265d3f72`）。
- **2026-11-23-03-feat-webhook-destination-preflight**: webhook 送信先の専用許可リストと保存時 pre-flight 検証を実装（`b76c618d0`）。
- **2026-11-23-02-fix-domain-policy-blob-tier-reader**: ドメインポリシーと委譲フラグの読み手を blob 優先・top-level フォールバックへ変更（`64354e9b6`）。
- **2026-11-23-01-fix-pii-sanitizer-timing-threshold**: `piiSanitizer` 性能回帰テスト閾値を 500ms から 2000ms へ緩和（`9a4590e4c`）。
- **2026-11-21-04-refactor-ai-cleansing-threshold-loop**: `aiSummaryCleansingSettingsV2.ts` の threshold 値反映をループへ集約（`3e24592bb`）。
- **2026-11-21-03-refactor-webhook-export-element-consolidation**: `webhookExportSettings.ts` の save/load 5 要素取得を `getFormElements` に集約（`3070cef04`）。
- **2026-11-21-02-refactor-parseintor-shared-utility**: `parseIntOr` を `src/utils/string.ts` へ移動し単体テストを追加（`e38df18f9`）。
- **2026-11-21-01-refactor-listen-shared-utility**: 重複していた `listen` を `src/utils/domListen.ts` の `createListen` に共通化（`d0478f5ae`）。
- **2026-11-16-01-release-store-upload-failure**: CWS 同版再アップロードの成功扱いと Edge `InProgressSubmission` 再試行を実装し、`v6.9.78` リリース CI で緑および再実行時の CWS 冪等性を確認済み。

### 2026-11-23 oxlint 移行と TypeScript 7 移行完了 ― 2件

- **2026-09-26-12-backlog-typescript-7-adoption**: typescript-eslint 残置ルートは不採用。上流対応待ちを打切り、PR #217 の oxlint 経路（案C）で TypeScript 7.0.2 へ移行完了。`typescript` ^7.0.2 更新、`@typescript-eslint/*` と `typedoc` 撤去、`lint` の oxlint 化。DEPENDINGS.md の更新は未実施で該当項目は未達のまま残す。
- **2026-11-22-01-chore-oxlint-migration-typescript7**: oxlint 全面移行と TypeScript 7 同時移行を PR #217 で実行。前提調査は `dev-docs/investigation-oxlint-migration.md`。`typescript` ^7.0.2、`type-check` の tsgo 化、`typedoc` 撤去、`lint` の oxlint 化を実施。コードレビュー・lint 計測添付・移植版同結果検証は未達のまま残す。`eslint` 本体と `eslint.config.js` は SSOT 生成のため残置。

### 2026-11-23 生成側例外のSSOT集約 ― 1件

- **2026-11-23-08-fix-generator-ssot**: 生成側直書きの例外2件を定義書側の資料項目へ集約し、生成側は資料参照のみに変更。照合試験5件を追加し、生成物のバイト同一を確認。`npm run lint` 緑。

### 2026-11-23 レビュー指摘14件の対応 ― 1件

- **2026-11-23-07-fix-review-findings**: レビュー14件を7並列で対応。共有鍵方式への切替え、数え上げ修正、AI修復の本番配線、確認対話の追加等を実施。フル1356ファイル19094件緑。試験基準値を437に固定。

### 2026-11-23 popup版表示 ― 1件

- **2026-11-23-05-feat-popup-version-display**: popupロゴ直下の動作中版表示。注入可能な取得関数と代替表示、控えめな装飾のみ追加。フル1355ファイル19069件緑。

### 2026-11-23 暗号化バックアップ分割 + 保護UX ― 4件

- **2026-11-23-01-feat-encrypted-backup-split-codec**: 履歴DBの暗号化バックアップ分割。マニフェストと独立パートの往復、単一形式の後方互換、改ざん拒否を実装。gzip併用で30MB級を少数パートに収める。`npm run validate` 緑。
- **2026-11-23-02-feat-encrypted-backup-split-panel**: 分割形式の画面入出力。マニフェスト先行読と復号前案内、命名統一の複数ダウンロードを実装。単一形式の動作は不変。`npm run validate` 緑。
- **2026-11-23-03-feat-master-password-lock-ux**: ロック中の案内と操作制限。APIキー欄と保存の無効化、記録抑止と誘導、設定順序の文書化を実施。SW無改修。`npm run validate` 緑。
- **2026-11-23-04-feat-master-password-forgot-recovery**: 忘れ時の削除復旧。旧パスなしの維持不可とし、保護とAPIキーのみ削除する入口を追加。通常解除は旧パス必須のまま。`npm run validate` 緑。

### 2026-11-23 閲覧ログ寛容インポート + AI修復 ― 2件

- **2026-11-23-05-fix-log-import-tolerant**: 旧形ファイルの寛容取込。旧キー形式と単独配列の受入れ、別名読替え、件数と理由内訳の報告、既存優先の冪等を実装。関連6ファイル104件緑。`npm run validate` 緑（1346ファイル18995件）。
- **2026-11-23-06-feat-log-import-ai-repair**: 失敗行のAI修復提案。項目単位除去の送信、差分確認と選択取込、施錠中案内を実装。新規13件緑。実プロバイダ配線は残作業。

### 2026-11-20 omnibox fallback 01 アーカイブ ― 1件

- **2026-11-16-02-backlog-omnibox-url-fallback**: omnibox 起動で tab.url が読めない場合に通知で理由を返す。runner に任意の `notifyNoUrl` hook を追加し、omnibox ハンドラだけが既存の通知 seam で可視化。keyboard は無言のまま。`setDefaultSuggestion` は Enter 時点で見えないため不採用。`tabs` 権限の追加なし。`npm run validate` の該当部分緑。

### 2026-11-20 大局的改善ラウンド holistic-1120 ― 4件

- **2026-11-20-01-refactor-tab-fetch-unify**: popup の tab問い合わせ複製を `withRuntimeTimeout` 利用の共有 helper `askTab` に統一。null契約・権限 ladder 不変。parity12件・タイマ残留0。`npm run validate` 緑（最終ゲート1342ファイル18911件）。
- **2026-11-20-02-refactor-sanitize-ownership**: prompt直接置換を除去し共有 seam `encodePromptMarkup` 呼びに。適用順序を一箇所に固定＋順序回帰20件。XSS系緑維持、出力差分なし。
- **2026-11-20-03-refactor-privacy-pipeline-split**: `buildPlan` / `applyMaskResult` / `formatCloudResult` を純粋化し mock-free 19件を追加。executor は薄く、throw+save 契約を明示。parity14件。
- **2026-11-20-04-refactor-dashboard-gateway-seam**: confirmToken を pre-send hook、再試行を policy 引数に。外部契約不変。parity5件・wiring6件。

### 2026-11-20 テスト DOM 環境の wasm-quickjs-dom 移行 ― 1件

- **2026-11-19-01-fix-vitest-dom-env-wasm-quickjs-dom**: jsdom → wasm-quickjs-dom を 422 ファイルへ導入（退避 14 ファイルは根拠つき jsdom 維持）。フルスイート 1336 ファイル / 18835 テスト全パス、environment フェーズ約 49 秒から約 25.3 秒に半減。ゲートを `domFileCount`（426）へ再定義。`npm run validate` 緑、test:perf within budget、CI validate 緑。E2E `test` ジョブの約 10.6 秒一律タイムアウトはランナー負荷と判断し記録。PR #212 でマージ済み。

### 2026-11-19 ミューテーションスコア残ディレクトリ アーカイブ ― 1件

- **2026-11-13-01-backlog-mutation-score-remaining-dirs**: 最終チャンク 08e-utils-root-n-z を含む全21チャンクが完走。合算スコア (重複排除後) **64.61%** (killed 47,607 / tested 73,685、break 50 超過)。テスト補強4ファイル59テスト (statusChecker・summaryNormalizer・retryPredicate・selectionText) を追加し、対象チャンク (02-popup・08e) を incremental resume で再測定して killed +50 (64.54% から 64.61%)。生残は等価 / 対象外 / テスト缺口の3分類を PBI に記録 (等価の代表例は到達性解析で実証)。`npm run validate` 緑。

### 2026-11-13 Stryker Vitest 5 runner採用 ― 1件

- **2026-09-27-02-backlog-stryker-vitest5-runner-adoption**: `@stryker-mutator/vitest-runner` 10.1.1 でミュータント毎のテスト実行が復活（部分実行で Ran 64.27/mutant、killed 実績あり）。全量単一実行は75,296件・10時間超で中断するため9分割のランナー `scripts/mutation-chunks.mjs` を用意し、測定済み5チャンクの合算 **67.92%**（killed 9,364 / tested 13,787、break 50 超過）を実効スコアとして確定。生残は4群に分類（メッセージ文字列1,100 / 未到達の負の分岐919 / 条件分岐887 / その他1,517）。dry-run阻害要因（sandbox走査テスト・実時間待ち・V8 OOM・静的ミュータント）を解消。`npm run validate` 緑（1,336ファイル / 18,765テスト）。

### 2026-11-06 logger flush合流01 アーカイブ ― 1件

- **2026-11-05-01-fix-logger-flush-coalesce**: `persistPending` を単発drainから再ドレインループに変更し同時完了時の一方捨てを合流に（dirtyフラグは無力と実証して不採用）。`npm run validate` 緑＋両build緑。版 6.9.67。

### 2026-11-06 レビュー残件02 アーカイブ ― 1件

- **2026-11-05-02-fix-review-residuals**: 土台レビュー残件9件（開示文言・handoff queue化・世代管理・ids整数化・clamp・truncated・ids長吸収文書化・clause上限・正規表現cache）。`askSearchDroppedNote` と `historyHandoffDroppedPrevious` の文言は暫定で要owner確認。あわせて `.worktrees/` を eslint 共通除外に追加。`npm run validate` 緑＋両build緑。版 6.9.68。

### 2026-11-06 履歴パネル独立化01〜04・ABDE 01〜07 アーカイブ ― 11件

pbi-cleanupの裏取りで実装済みを確認（実装コミット＋CHANGELOG＋コード現存）。11-01の01〜04は後発の意図的変更 `6470ff0c`（新パネルをexperimental最下部へ移動）により配置系の受入基準が字面通りには満たさないが、意図的変更でCHANGELOG記載済みのため完了としてアーカイブ（各PBIに追記あり）。11-01-05は未実装のため残置。

- **2026-11-01-01/02/03/04**: 履歴パネル独立化の3データパネル新設＋履歴スリム化。
- **2026-11-02-01〜07**: ABDEコレクション活用の配線7件（検索スコープbackground半分、ask/report V2、履歴→保存ハンドオフ、セッション変換、todayプリセット、history-list multi実行）。

### 2026-11-06 SVGエラー帰属04・初回条件05 アーカイブ ― 2件

- **2026-11-06-04-backlog-svg-error-attribution**: 投げ手はブラウザ本体 (Blink SVGパーサ) が有力で自コード由来ではないと確定。対処不要として閉じる。実機再確認手順を記録。
- **2026-11-01-05-feat-saved-collections-first-condition**: 空状態の手順案内＋名前未入力時の理由表示。現配置 (experimental最下部) に合わせパネル内完結。PBI 01 契約・記録パイプライン不変。`npm run validate` 緑＋両build緑。版 6.9.69。

### 2026-11-06 Edge→Chrome移行障害01 アーカイブ ― 1件

- **2026-11-06-01-fix-ublock-cache-dedup**: `ublock_rules` の永続化を止め `ublock_sources` からの導出に一本化（`src/utils/derivedUblockRules.ts` 新設）。設定28MB→10KB級。旧二重データは読み時点で正規化。`npm run validate` 緑＋chromium/firefox両build緑。版 6.9.65。

### 2026-11-06 Edge→Chrome移行障害02・03 アーカイブ ― 2件

- **2026-11-06-02-fix-encrypted-backup-cap**: バックアップ専用envelope上限50MiBを分離（汎用10MiBは不変、VULN-036維持）。超過時は原因特定可能な文言でパスワード入力前に案内。`npm run validate` 緑＋両build緑。
- **2026-11-06-03-feat-profile-migration**: Export/Importパネルに移行セクション追加（明示確認ゲート付き移行経路、通常経路の拒否動作は不変、全9通りをunit+統合45+20テストで検証、Playwright実ブラウザE2Eは未追加）。版 6.9.66。

### 2026-11-02 履歴パネル独立化の後発 PBI 06 アーカイブ ― 1件

- **2026-11-01-06-fix-recall-history-handoff**（PBI [2026-11-02-03](../dev-docs/archived/pbi/2026-11-02-03-feat-history-save-handoff.md) に吸収）: recall 適用先を collections draft に一本化し、`model.applyCollection` を v1-only legacy として注記＋pin。PBI 01 契約維持。レビュー approved。

### 2026-10-31 次フェーズやること/やらないこと アーカイブ ― 10件すべて完了（01-10）

2026-10-31 起票の 10 件（ブレスト 9 件＋後発起票 1 件）を完了してアーカイブ。ブランチ feature/next-phase-do-dont（base `cb8841ef` → head `683ef066`、21 コミット）。後発起票の 10 は 07 のレシピ前提（ローカル宛到達可）のため 07 より先に実装。最終ゲート `make clean test` 緑（1219ファイル・17726テスト）、全体レビュー approve。版 6.9.64。

- **01-feat-recording-skip-reason-visibility**（`50fc0391` ポップアップ表示 + `a66e725b` skipRecorder モック追加・型 baseline 446 返済）: 条件未達で skip された直近記録の理由をポップアップに表示。検証: 1210 files / 17660 tests 緑。全DoD `[x]`
- **02-fix-path-allow-adjudication**（`00962b34`）: UI「パス許可」の文言をドメイン許可（hostname 正規化）に統一し README・PRIVACY.md を同期。レビュー approved。全DoD `[x]`
- **03-feat-selection-capture-recording**（`ef94669a`）: 選択範囲の記録（ハイライト相当の欠落分）を追加。レビュー approved。全DoD `[x]`
- **04-docs-roadmap-resync**（`70f5d4de`）: ROADMAP の出荷済み機能との矛盾3組を解消し裁定を反映。全DoD `[x]`
- **05-test-raw-owned-keys-audit**（`12d14307` pin テスト追加 + `609be598` 走査正規表現拡張・分類漏れ1キー宣言）: raw-owned ストレージキー監査の網羅確認（pin 10/10・storage 673/673・GREEN 確認済み）。全DoD `[x]`
- **06-docs-design-spec-refresh**（`fd29a9dd`）: 設計仕様書のずれ3点（見出し・§5.2・フッタ版数）を現行に合わせ更新。全DoD `[x]`
- **07-docs-mcp-bridge-recipe**（`13b5693a`）: MCP ブリッジのレシピ文書を日英で追加（既存 webhook 経由・コード追加なし）。レビュー approved。全DoD `[x]`
- **08-refactor-settings-ia-reorg**（`74595ed6` 分類UI + `76a3a5bc` 選択同期修正）: 設定パネルの分類 UI を追加（選択同期 TDD 修正済み・17726 tests 緑）。全DoD `[x]`
- **09-investigate-obsidian-write-conflict**（`df7ed144`）: Obsidian RMW 競合の調査結果を PBI に記録（hash前提条件の要否判断材料）。全DoD `[x]`
- **10-feat-webhook-loopport-match**（`c530d89f`）: webhook ループバック宣言パターンのポート照合を修正（宣言済み16ループバックパターンがゲートで一致不能の不整合解消）。レビュー approved。全DoD `[x]`
- 本クリーンアップでの検証: 全 10 件の実装コミット確認済み・移動後のリンク切れなし（07 と 10 の相互参照は同一ディレクトリ内で有効）。ドリフト修正: PBI 07 の DoD checkbox「コードレビュー（ドキュメントレビュー）完了」が未チェックのままだったため [x] 化（レビュー approved 済み）

### 2026-10-30 PBI 2026-09-22-02 アーカイブ ― ✅ 1件完了（tagcooccurrence-relocation）

- **02-backlog-tagcooccurrence-relocation**（`166b2052` 移設 + `624df43d` pin テスト + `38e9b0c9` doc 修正 + `cb76db17` Rust doc 修正。ブランチ feature/tagcooccurrence-relocation、base `d5668bbb`）: `src/dashboard/tagCooccurrence.ts`（純粋 compute）と `src/dashboard/tagCooccurrenceHybrid.ts`（WASM hybrid ラッパー）を `src/utils/` Layer 2 へ移設。byte-identical（`git mv`・rename similarity 96%/97%・差分は import 行+自モジュール JSDoc パス参照のみ）、消費側 22 ファイル import 更新、層分類 SSOT（eslint rule LAYER2_MODULES+LAYERS.md Layer 2）登録、旧パス逆戻り pin テスト新設（静的/型/動的/vi.mock 検出・ミューテーション検証済み）。移設先裁定: compute の本番実行場所は dashboard で offscreen/パイプライン利用 0 件・共有語彙のため最下層の共有層が正しい居場所（既存前例 sentenceExtractor/contentDeduplicator と同一構成）。検証: 変更テスト 22 ファイル 240 テスト green・pin 3 テスト green・`make clean test` exit 0・最終ブランチレビュー（0 Critical・コード変更不要）。後続候補: eslint no-restricted-imports 拡張（src/wasm + src/offscreen → dashboard 禁止・editor 時間で side-effect/barrel import を捕捉）。全DoD `[x]`

### 2026-10-30 PBI 2026-10-23-08 アーカイブ ― ✅ 1件完了（ask-history）

- **08-feat-ask-history**（`e02992f7` コアQA経路 + `94d59649` FTS/LIKE実エンジン統合テスト 428 行）: 履歴に聞く QA（FTS 5 トライグラム経路と LIKE 経路の振り分け・rank 射影 2 pin・per-kind 統計・evidence 11 件）。P0/P1 レビュー指摘修正済み（未束縛 generateSummary・loadSaved コレクション競合、P2 reason 欠落は別 PBI 2026-10-25-12 で解決済み）。検証: 変更テスト green（フルスイート 1203 files / 17595 tests green）・`make clean test` exit 0。残した開き: 回答系 2 件の headed E2E（実機モデル必須・`@interaction` タグ・built-in-ai 既存 spec と同扱い）は owner 手動に委ねる。全DoD `[x]`

### 2026-10-30 棚卸し残タスク（B 分類 5 件）アーカイブ ― ✅ 4件完了（03-06）

- **03-feat-meta-summary-semantic-recall**（`540fd04b` 配線+バッチ + `3fac0dd8` 第三者レビュー修正）: 類似ページクラスタ表示（panel-similarity-cluster、上限 200 件・capped notice・理由種別つき空状態）・週次ダイジェスト両経路（weekly alarm・batch）を完了した前週に統一（buildCompletedWeekPeriod・publish は tick 起点時刻を pin）・文字gram選定（semanticVector）+RRF融合（hybridRecallRank）+15文書評価コーパス（docs/RECALL_EVAL_GUIDE.md、recall@3 1.0/1.0 同点と非退行）。第三者レビュー指摘修正済み: クラスタ O(n^2) 境界制御（CLUSTER_RECORDS_CAP=200・MAX_TOKENS_PER_TITLE=50、実測 旧無制限 10000 行 ~2.5 分→200 件 ~30ms）・完了標識 saveCompletedPeriod に単調性ガード（ISO 週キー序数比較）。AI fold の完全統合は後続の差し込み口（publishDigest seam）。全DoD `[x]`
- **04-feat-session-timeline-reminders**（`b32a3b4e` O1-O5 + `151f3996`/`4fc11138` 第三者レビュー修正）: 読みかけ復元パネル（panel-session-timeline、29 パネル目の隣）・読みかけリマインダーの SW 配線・候補照会・Daily Note TODO 追記・E2E 通し 3 pin。第三者レビュー指摘修正済み: OPFS plain-list 投影の masked_count 追加（私物拒否 fail-open 解消）・アラーム get-then-create（SW 全起動で clear+create され発火しない本番バグ解消）・Daily Note TODO 改行注入（normalizeSingleLine 連鎖）。実通知の実クリック表示・snooze UI は owner 手動。全DoD `[x]`
- **05-feat-webhook-export**（`da297cb5` O1-O5 + `3fac0dd8` 第三者レビュー修正）: Webhook エクスポートの保存時発火（送信直前に PII マスキング・宣言済み host_permissions ゲート・未宣言 origin fail-closed）・履歴/冪等再送（recordId=page URL）・オプション UI。第三者レビュー指摘修正済み: 生 title 送信の解消（summary と同一 maskText seam）・traceId 冪等キーの実行毎リセット解消（重複抑止が有効化）・privacy 判定欠落の fail-closed（privacy-verdict-absent）。PERMISSIONS.md/SECURITY.md を実挙動に同期。任意権限（optional_host_permissions）による UI つき権限ゲートは後続 PBI。全DoD `[x]`
- **06-feat-capture-expansion**（`3b4db08d` E2E通し + `3fac0dd8` 第三者レビュー修正）: SPA 遅延再スキャン E2E 通し（シナリオ A/B）・診断配線。第三者レビュー指摘修正済み: force 再送成功時の outcome を recorded に正規化（誤診断解消）・commitSettled の再スキャン baseline を成功ゲート化（拒否ページの無駄な再送解消）・capture-late-rescan spec の pin を翻訳文前提に更新。PDF 記録シナリオは design 項目として対象外を明記（ホスト権限+pdf.js 同梱が必要）。全DoD `[x]`
- アーカイブ時点の検証: `make clean test` exit 0（build chromium+firefox → `npm run validate`）、フルスイート 1203 files / 17595 tests green、テスト型ベースライン 447→446 にロック（返済分）、版 6.9.63

### 2026-10-30 PBI 2026-10-23-01 アーカイブ ― ✅ 1件完了（送信の台帳化）

- **01-feat-egress-ledger**（`b97c4fc2` 政策エンジン + `2628d3a3` 設定UI + `5a2b9d0b`/`ef7e353a` 監査台帳 + `1f38b447` 3文書）: ドメイン別AI送信政策（許可・要約なし・マスク必須）と監査台帳へのchar_count/policy記録。未宣言originの遮断は既存 `testDir/e2e/gist-egress.spec.ts` の e2e pin で固定済み。CHANGELOG 6.9.58 に記載。全DoD `[x]`・全BDDシナリオ自動テスト実装済み。アーカイブ時点の実装記録: `npm run validate` exit 0（1124 files / 16727 tests）。
- 本クリーンアップでの検証: `npm run type-check` / `npm run lint` / `npm test` green。INDEXのリンク切れ 1 件（2026-10-22-01 の打ち消し行）と yasumaro-review2 台帳のリンク切れ 4 件（02〜05 行）をアーカイブ先参照に修正。

### 2026-10-24 建築改善ループ第3弾 アーカイブ ― 8件すべて完了（01-08）

2026-10-24 起票の 8 件を RICE 順・依存順に自律実装・アーカイブ。建築診断 10 候補から Speculative 2 件除外。バッチ1（01/02/05/08 並列）→ バッチ2（03/07 並列）→ バッチ3（04/06 並列）。バッチ境界で narrow mock 3 件を原因直し（NN04 の module-load 検証の意図的波及）。型 baseline 449 を維持。最終ゲート `npm run validate` 緑（1166ファイル・17255テスト）。

- **01-refactor-fallback-test-seam**: testConnection対称化＋tableテスト新規
- **02-refactor-hmac-codec-single-owner**: seal/open集約＋往復table新規（復号互換不変）
- **03-refactor-builtin-client-sharing**: 共有client entry化＋死設定欄削除（置換ADR不要を記録）
- **04-refactor-provider-catalog-derivation**: factory集約＋検証table新規（既存7行の値不変）
- **05-refactor-sync-runner-fold**: loop内蔵＋tombstone化＋政策テスト移設
- **06-refactor-backup-shape-query**: 照会集約＋tableテスト新規（復元経路不変）
- **07-refactor-sqlite-repo-fold**: 単一module集約＋再シム化
- **08-refactor-obsidian-config-seam**: configReader seam追加＋tableテスト新規

### 2026-10-24 建築改善ループ第2弾 アーカイブ ― 8件すべて完了（01-08）

2026-10-24 起票の 8 件を RICE 順・依存順に自律実装・アーカイブ。建築診断 10 候補から Speculative 2 件除外。バッチ1（01/02/06/07 並列）→ バッチ2（03/04/08 並列）→ バッチ3（05）。バッチ境界で popup 期待値 1 件を原因直し（ガード強化の意図的波及）。型 baseline 449 を維持。最終ゲート `npm run validate` 緑（1161ファイル・17149テスト）。

- **01-refactor-truncate-single-owner**: 単一所有化＋境界table新規（二重encode解消）
- **02-refactor-notification-policy-table**: 方針table＋単一write点＋mock削減（案A選択）
- **03-refactor-recording-pause-module**: 深いmodule化＋factory薄化
- **04-refactor-recording-gate-table**: 純粋核一本化＋死コード削除
- **05-refactor-recording-flow-seam**: 順序単一seam化（NN04の後に実施）
- **06-refactor-tab-lifecycle-module**: lifecycle 1 module化（方針値で意味論差を保持）
- **07-refactor-extractor-single-seam**: 外部seam単一化（bench entry残存を記録）
- **08-refactor-popup-tab-query**: 照会1 module化（案B選択）

### 2026-10-24 建築改善ループ アーカイブ ― 8件すべて完了（01-08）

2026-10-24 起票の 8 件を RICE 順・依存順に自律実装・アーカイブ。建築診断 10 候補から Speculative 1 件除外・重複 1 組統合。バッチ1（01/06/07/08 並列）→ バッチ2（02）→ バッチ3（03/04 並列）→ バッチ4（05）。バッチ境界で popup 期待値 1 件を原因直し（ガード強化の意図的波及）。最終ゲート `npm run validate` 緑（1155ファイル・17062テスト）。

- **01-refactor-pending-gateway-normalize**: 独自 normalize を共有検査への1行委譲に＋破形 table 新規
- **02-refactor-response-canonical-module**: 応答正本 2 module 新設＋双子解消＋view 直接受け＋seam 詰替集約
- **03-refactor-regenerate-error-conversion**: 変換集約 module 新設＋生産経路テスト新規（Red 確認済み）
- **04-refactor-ask-evidence-module**: 証拠 pure 群の独立 module 新設＋dispatch 試験への寄せ
- **05-refactor-history-panel-wiring-split**: 振舞いの region factory 移管＋panel 薄化（3 段階で緑維持）
- **06-refactor-send-seam-unification**: 生送信の委譲縮小＋retry 既定表の1 module 集約（実効値不変）
- **07-refactor-history-ids-ownership**: id 正本の region 移管（案A選択・文字列不変）
- **08-refactor-proposal-row-selectors**: selectors 引数削除＋行契約テスト新規

### 2026-10-23 adversarial-code-review 診断アーカイブ ― 11件すべて完了（01-11）

2026-10-23 起票の 11 件を RICE 順に自律実装・アーカイブ。7 件 fix + 4 件 test。バッチ A（01/04/06/07）→ B（02/03/11）→ C（05）→ D（08）→ E（09+10）。最終ゲート `npm run validate` 緑（1152ファイル・17033テスト）。

- **01-fix-proposal-undo-disabled**: 両成功パスで undo の disabled 復元 + 2往復 pin 新規（Red 確認済み）
- **02-test-domain-proposal-row-pin**: 発火回数・非干渉・1行目操作の assert 追加
- **03-fix-gateway-response-validation**: ガード強化（失敗は非空 string error 必須）+ 素通し分岐 table 新規。正常素通し不変
- **04-test-tag-proposal-row-pin**: 複数行の独立・index 対応テスト新規
- **05-fix-report-malformed-timeout-text**: 不正形文を新設しタイムアウト文から分離 + pin 理由付き更新
- **06-fix-saved-collections-proto**: 安全な複製に戻す + 特殊キー境界テスト新規
- **07-test-blacklist-expectation-contract**: mock 経路を本番契約に統一（本番無改変）
- **08-fix-response-discriminated-union**: 応答2型を判別 union 化 + union pin テスト新規。実行時挙動不変
- **09-fix-slot-failures-validation**: 要素ガード対称化 + table テスト新規
- **10-fix-dead-gateway-catch**: catch を防御的既定の実態記述に修正（実行時不変）
- **11-test-repository-default-path**: 既定経路の実物検証 9 件新規

### 2026-10-23 リファクタリング診断 round2 アーカイブ ― 12件すべて完了（01-12）

2026-10-23 起票の 12 件を RICE 順に自律実装・アーカイブ。9 件実装 + 3 件判断 close（NN11・NN12 は現状維持、NN10 は inline 実施）。バッチ A（01/02/03/11）→ B（04/05/07/10）→ C（08/09/12）→ D（06 単独）。NN08 の行渡し統一で対象外 O1 も解消済み（複数行 pin 追加）。最終ゲート `npm run validate` 緑（1151ファイル・16984テスト）。

- **01-refactor-tag-fold-ssot**（`7b01361a`）: `foldTagForMatch` を tagUtils に集約し直書き 10 箇所を置換 + 共有 fold の table テスト新規。実行時挙動不変。
- **02-refactor-settings-value-types**（`41e199e7`）: Settings 値型を引上げし cast 2 件撤去 + 未使用変数整理 + repository ラウンドトリップテスト新規。保存形バイト同一。
- **03-refactor-gateway-response-seam**（`30de8508`）: gateway 3 件の応答ガードを `asSuccessResponse` に集約 + SendFailure 透過型 + gateway 単体テスト新規。エラー文不変。
- **04-refactor-batch-read-cap**（`10e9a15d`）: 上限 200 を `MAX_BATCH_READ_RECORDS` として limits に集約（数値不変）+ parity guard 登録。
- **05-refactor-share-percent-format**（`57a55f6c`）: 割合％丸め 4 箇所を `sharePercent` 系に集約 + 境界 table 新規。丸め意味不変。
- **06-refactor-new-module-hygiene**（`3f25bb26`）: 新設 5 箇所の小衛生整理（unknown 化・死定数削除・narrowing・名前付き定数・二重取得解消）。実行時挙動不変。
- **07-refactor-busy-button-seam**（`c9424450`）: 処理中ボタン定型 4 複製を `withBusyButton` に集約 + 単体テスト新規。saved 系の成功時非復元は意図的として pin。
- **08-refactor-proposal-row-wiring**（`01b531e1`）: 提案行配線を共有 seam 化 + 単一・複数行 pin 新規。行渡し統一で O1（複数行の誤配線）も解消。
- **09-refactor-repository-seam-contract**（`b959f66d`）: repository 3 件を注入化 + 破損読込ログ + 統合テスト新規。縮退・既定動作不変。
- **10-refactor-router-collection-accessor**（`6c1ad1c9`）: helper 削除・inline 一本化。縮退意味不変。
- **11-refactor-content-flag-watcher**（`ddef4d92`）: 共有化せず現状維持で close（偶然の重複と裁定）。
- **12-refactor-predicate-placement**（`725a33dd`）: 局所維持で close（3 組とも受容集合が異なり共有化は判定変更になるため）。

### 2026-10-21 PBI 11・12 アーカイブ ― 対象外・owner 判断処理 12件すべて完了

- **11-fix-gist-egress-declaration**（`e179bc8a`）: Gist egress を host_permissions（https://api.github.com/* 常時宣言）と CSP（GIST_EGRESS_HOSTS 定数 + cspValidator static set）に宣言、gistSyncTarget の skipCspValidation 3 箇所を削除、meta CSP から connect-src 指示子を削除（extension_pages CSP に一任）。
- **12-feat-session-lock-fanout-destination**（`edc187bc`）: SESSION_LOCK_REQUEST の受け手モジュール sessionLockReceiver.ts を新設（seam 経由ハンドラ・chrome.runtime.id ガード・失敗時 { success: false } で再試行契約維持）、popup / dashboard エントリに配線（鍵キャッシュ破棄 + マスターパスワードパネル再読み込み）、統合テスト 15 件新規。

### 2026-10-21 owner 判断 PBI 15・25・feat + 親 PBI 2026-10-18-20 アーカイブ ― owner 判断 PBI 4件すべて完了

- **15-fix-hmac-kek-fail-open**（選択肢 2 実装済み `ef36ce32` + 選択肢 3 実装済み `bfdfec18`/PBI 2026-10-21-10、選択肢 1 は owner 判断で consent 再同意流用のみと裁定）: HMAC_SECRET 隔離 + durableKeyStore 判別 union（absent/failure/loaded）+ KEK チェーン終端の failure ログ。挙動不変・観測性のみ。PERMISSIONS.md / SECURITY.md 更新なし
- **25-fix-gist-egress-csp-declare**（PBI 2026-10-21-11 で実装 `e179bc8a`）: 4 ブロッカーの裁定済み（host_permissions 常時宣言・meta CSP 指示子削除・sync 意図的未配線・実機確認残置）。PERMISSIONS.md に Gist egress 節新設 + データ送信先 3 種類へ更新、SECURITY.md に egress destinations 追記
- **feat-session-lock-fanout-destination**（PBI 2026-10-21-12 で実装 `edc187bc`）: 選択肢 1 採用（owner 判断）。受け手モジュール + popup / dashboard 配線 + 統合テスト 15 件
- **20-fix-session-lock-fanout**（親 PBI・選択肢 2+3 実装済み 2026-10-20）: 分岐先の選択肢 1 が PBI 2026-10-21-12 で完了したため委託項目すべて完了
- 残置（owner 手動確認）: MV3 meta CSP 実機確認、ロック fan-out の拡張ページ実機観測、IDB eviction 実機観測（unlimitedStorage で eviction 免除済み）

### 2026-10-21 PBI 07・09・10 アーカイブ ― 対象外・owner 判断処理 12件のうち 10件完了

- **07-fix-tld-validation-multilabel**（`ef262d30`）: TLD 追加時検証を multi-label に統一（プリセット '.go.jp' 形式を UI から受理・検証時経路は不変）、i18n エラー文言を en/ja 更新、INCOMPLETE 自認 describe を完成化。
- **09-fix-locale-date-output-contracts**（`d1367958`）: UTC 日付 5 箇所を localDate SSOT に統一（JST 朝の「昨日」ファイル名・前日既定範囲を解消）、heading 日付を getUserLocale() 明示に、契約意図 2 箇所をコメント明文化。
- **10-fix-durable-kek-discriminated-union**（`bfdfec18`）: loadDurableWrappingKey を判別 union 化（absent/failure/loaded）、catch の丸めを排除、KEK チェーン終端に failure ログ（挙動不変・観測性のみ）。

### 2026-10-21 PBI 05・06・08 アーカイブ ― 対象外・owner 判断処理 12件のうち 7件完了

- **05-fix-backup-restore-integrity**（`f0823aa2`）: バックアップ選択を数値 comparator に（本番 13 桁同桁数では選択結果完全に不変・mixed-length でも数値最新を選ぶ）、restorableSettings の Trust DB 残留 2 行を削除 + 「allowlist ⊆ StorageKeys」不変テスト追加。
- **06-fix-ublock-parser-grammar-ssot**（`d67b48e2`）: negatedDomains の 2 分枝を等価統合（`~domain=` を `domain=~` に正規化・フィルタ解釈不変）、write-only の transform ID を削除、ublockMatcher の誤解を招くコメント訂正。
- **08-fix-i18n-hardcoded-fallbacks**（`50e4368f`）: 静的 aria-label 2 箇所に data-i18n-aria-label、動的 5 箇所を名前付き置換に統一、新キー 7 個 en/ja 追加、日本語固定フォールバック（dead branch）を英語化。

### 2026-10-21 PBI 01・02・03・04 アーカイブ ― 対象外・owner 判断処理 12件のうち 4件完了

- **01-fix-migration-allowlist-coverage**（`312b6e55`）: migration allowlist に未収載 17 キーを収載（AI カウンタ 6・移行フラグ 10・opt-in 1）。contentFetchGateway の legacy fallback を削除し reader-only 意図を明文化。
- **02-fix-message-validator-coverage**（`568fcd02`）: GENERATE_REVIEW_SUMMARY / LOG_FORWARD validator 追加、TEST_AI の 3 者食い違いを fail-closed に統一（sender 修正 + NO_PAYLOAD 例外削除）、MANUAL/PREVIEW/SAVE_RECORD の byte-stat 検証追加。
- **03-fix-unhandled-rejection**（`12129683`）: unhandled rejection と偽成功表示を 7 箇所で解消（fire-and-forget 安全網の標準化・失敗パス 7 テスト新規）。
- **04-fix-misleading-data-labels**（`ca49d376`）: statusPanel の誤データ fallback を撤去、checkPermissionStep の latent TypeError 解消、confirmDialog 呼び出し側 2 箇所を明示。

### 2026-10-21 PBI 21 アーカイブ ― リファクタリング診断 24件すべて完了（01-06・08-11・13-24）

- **21-refactor-remaining-dry-consolidation**（`ef6a87d1`）: 残り DRY 9 組を統合（ID 生成 SSOT 準拠 3 件、promptSafety 6 点目、escapeRegex 委譲、cspValidator 重複削除、OWTestState・i18n キー変換・eslint AST 走査・clock seam の統合）。previewPresenter PII_TYPE_LABELS は統合先が現行に存在しないため不触として記録。

### 2026-10-21 PBI 12・23 アーカイブ ― リファクタリング診断 24件のうち 23件完了（01-06・08-11・13-20・22-24）

- **12-refactor-naming-comment-cleanup**（`84c4b691`）: 虚偽コメント・誤解を招く命名の long tail 22 箇所を診断面のみで整備（computeUrlsHash → buildUrlsKey、ObsidianClient underscore-prefix メソッド 5 件、clock 整列・FNV-1a・offset ページングの虚偽訂正、デッドコード削除ほか）。実行時挙動不変。
- **23-refactor-sqlite-handler-types**（`47fc6c06`）: 手書き 9 lambda を SQLITE_WIRE_TABLE 派生に、stagingBackend の動的ディスパッチを型付きテーブル ARCHIVE_BACKEND_CALLS に、worker type を WorkerMessageType 結合に統合。列挙同期 pin 2 本新規。

### 2026-10-21 PBI 07・14・16・18 アーカイブ ― リファクタリング診断 24件のうち 21件完了（01-06・08-11・13-20・22・24）

- **07-refactor-dead-code-removal**（`1d5fee42`）: 本番 0 件再確認の上で死にコード 19 件を削除（-1100 行。SQLITE_EXPORT 到達不能契約の保守チェーン一括・watchDynamicContent.ts・optionBuilder.ts.bak ほか）。recordsRepo.serialize の本番到達不能を後続 PBI 候補として記録。
- **14-refactor-silent-catch-visualization**（`fe363174`）: 空 catch・catch { return false }・.catch(() => undefined) 計 7 箇所に logError を追加（ErrorCode は既存コードのみ、戻り値・制御フロー不変）。
- **16-refactor-settings-migration-types**（`266a99ef`）: boolean 合同を ApplyMigrationsOptionsContract として core シグネチャに統合し as ×4 / as never ×2 を排除（EncryptedData パラメータ化）。
- **18-refactor-fetch-retry-ssrf-consolidation**（`5930ecc0`）: fetchWithRetry の 2 同形ブロックを decideRetryAndBackoff に、ssrfGuard の localhost 判定 ×3 を isLocalhostHostname に、埋め込み IPv4 変換複製を classifyEmbeddedIpv4 に統合（判定厳格さ不変）。
- 付随修正（`707f26a5`）: PBI 08・20 由来の test コード型エラー 4 件を修正し type-check:test:baseline 453 を回復。

### 2026-10-21 PBI 04・08・20・24 アーカイブ ― リファクタリング診断 24件のうち 17件完了（01-06・08-11・13・15・17・19・20・22・24）

- **04-refactor-constant-ssot-consolidation**（`4bb1cce4`）: 同値二重定義 14 組を各レイヤーの owner に統合（CRYPTO_PARAMS key/IV・PENDING_MAX_TTL_MS・MS_PER_DAY・DEFAULT_TIMEOUT_MS・DAILY_BUFFER_PREFIX・StorageKeys ×2・PAGE_SIZE・queryPlanner 保持既定 ほか）。設計判断 4 件（循環回避方向・部分モック保護の実証ほか）を 5 Whys に記録。パリティ pin 2 本新規。
- **08-refactor-csp-queue-machine-removal**（`6c683207`）: 本番 0 件再確認の上でキューマシン + safeFetch を削除（-136 行）、cspSettings のハードコード origin を listSources.ts SSOT 派生の完全一致 lookup に置換（fail-closed）。race-condition テスト 7 件（キュー挙動 pin）を削除。
- **20-refactor-type-safety-cleanup**（`68cba9bd`）: 不要 as 11 箇所を境界ガード（isTrancoTier/isSafetyMode/isFilterMode）・直接参照に置換（実行時の形不変）。panels/types.ts:16 は NavigationRegistry の wide 契約と不整合のため別 PBI 候補として報告。
- **24-refactor-srp-splits**（`2e43ef82`）: sanitizeRegex を 4 責務関数へ、ModelsDevDialog を ModelsDevCatalog + persistProviderConnection へ、loadCurrentTab を currentTabPage.ts の 3 ステップへ分割（ファサード維持・既存テスト無修正・574 テスト全 green）。

### 2026-10-21 PBI 02・10・15・19 アーカイブ ― リファクタリング診断 24件のうち 13件完了（01・02・03・05・06・09・10・11・13・15・17・19・22）

- **02-refactor-error-normalization-unification**（`8921b810`）: toError を errorUtils.ts:25 に新設し、String(error) 28 箇所 / 18 ファイル → errorMessage、instanceof Error 再ラップ 13 箇所 / 12 ファイル → toError に統一。旧形式 pin 4 件は正規化後の形式へ更新（主目的 pin 不変）。
- **10-refactor-encryption-session-dedup**（`437b727c`）: deriveKeyFromPassword を primitives.deriveKey へ委譲、auth-meta 読み取り ×3 を readAuthMeta() に、secret 生成 ×2 を generateSecretBase64() に統合。鍵導出等価性を AES-GCM クロス復号で pin する新規テスト 4 件。検証呼び出し位置はエラー優先順位の差異を保つため各パスに維持。
- **15-refactor-crypto-params-score-ssot**（`01a27da3`）: masterPassword.calculatePasswordStrength のスコア計算複製を cryptoParams.scorePassword へ委譲（PasswordStrengthLevel 型 narrow、LEVEL_TO_STRENGTH 変換）。SSOT 等価 pin 追加。
- **19-refactor-testability-seams**（`9e73bfb6`）: 生 setTimeout / Date.now() 5 箇所を注入可能 seam へ（SleepFn・{ now }・reload 注入。既定値は旧生呼び出しと同一）。domClear・compareStrings の canonical 単体テスト新規。

### 2026-10-21 PBI 03・06・09・22 アーカイブ ― リファクタリング診断 24件のうち 9件完了（01・03・05・06・09・11・13・17・22）

- **03-refactor-console-to-logger-seam**（`21d00c21`）: console 直呼び 43 箇所 / 24 ファイルを logger seam の canonical 形へ機械移行（追加発見 4 箇所含む）。ErrorCode は既存コードのみから選択、対象外 2 箇所（回帰ガード・開発者コンソール専用）は未変更。console pin を持つ 5 テストは seam モック assert へ置換。
- **06-refactor-wasm-url-ssot**（`76c92b9c`）: WASM アセット URL リテラル 7 箇所 + Firefox public パスを新規 src/offscreen/wasmAssets.ts の WASM_ASSET_URLS に集約。chromium/firefox 両ビルドでアセット構成不変を確認。
- **09-refactor-tranco-change-detector-removal**（`d253fcc2`）: 本番 import 0 件を再確認の上で死にクラス 271 行とそのテスト、死にキー TRANCO_NOTIFICATION_SHOWN 3 箇所を削除。移行対象キー集合は自動 1 減（実効値不変）。
- **22-refactor-background-consolidation**（`bb1cff48`）: rateLimiter loadState / RemoteAIService summarizeCaughtError / sqliteEngineHost #enterFallbackStorage / ublockMatcher RuleIndex.indexRules / pause ゲート（新規 recordingPauseGate.ts）の 5 組を 1 実装へ。

### 2026-10-21 PBI 01・05・11・17 アーカイブ ― リファクタリング診断 24件のうち 5件完了（01・05・11・13・17）

- **01-refactor-log-argument-swap**（`7c1f364d`）: ログ引数 Swap 38 箇所 / 9 ファイルを canonical 形へ。説明文が無い 7 箇所は ErrorCode 対の説明文を補完。pin テスト新規。535 件全通過。
- **05-refactor-settings-read-ladder**（`82f3cf4c`）: aiUsageTracker の 3 段ラッダー複製を readNumberSetting / toLadderValue に集約。全層・両関数で数字列を正規化（変更前は monthly blob 層のみ）。Red/Green + 変異チェック。
- **11-refactor-sendwithpolicy-type-constraint**（`bc3ad059`）: SendFailure 型を新規所有し戻り型を Promise<R | SendFailure> へ widening。defaultMapError はキャストゼロ（as unknown as R 排除）。型レベル pin 追加。
- **17-refactor-dashboard-scaffold-dedup**（`688dc4ac`）: 優先度スロット・purge スカフォールド・cap 通知（'cap'→'rowCap' スコープキー統一。表示テキストは 4 パネルの i18n キーで異なるため据え置き）・OPFS 判定述語の 4 組を 1 実装へ。

### 2026-10-20 PBI 13 アーカイブ ― リファクタリング診断 24件のうち 1件完了

- **13-refactor-testdir-default-double-contract**（`712b1de5`）: 既定 getMessage モックを本番契約（未知キー ''）に変更、import.meta 死スタブ削除、createNodeWasmInit に reset-on-failure 付与 + 新規 4 tests。破れ 1 件（periodFilter.test.ts の key-echo 期待）を本番契約側に修正。全体 16588 tests 全通過・validate:fast green。5 Whys の後続候補: setup ダブル自体への pin テスト（testDir/__tests__/）。

### 2026-10-20 PBI 01-06 アーカイブ ― code-review・簡素化パス由来の発見 6件完了

2026-10-20 起票の 6 件（Suggestions 1-3 + 未適用発見 3 件）を実装・アーカイブ。01-05 はサブエージェント 5 体で並列実装（対象ファイル disjoint）、06 は単独実装。いずれも review-diff（164+/41- 全行精読・実害なし）または複雑度測定を経て個別コミット・アーカイブ。

- **01-fix-updatable-fields-fail-closed**（`7c76c8c0`）: `NOT_UPDATABLE_COLUMNS` 抽出 + fail-closed pin / subset pin。UPDATABLE_FIELDS 32 項目は byte 一致を esbuild 比較で検証。現行の全域派生下では pin が恒真的になる観察（設計判断として Pros に明記済み）を完了記録に残した。
- **02-fix-import-size-cap-naming**（`805298bb`）: 述語を純粋同期化し logError を `logImportSizeCapExceeded()` に分離。VULN-034 入口の早期リターンタイミング維持。
- **03-fix-saved-url-metadata-single-pass**（`d9786f01`）: some + findIndex の二重走査を 1 回に。挙動同値をレビューが確認。
- **04-fix-wasm-dts-any-elimination**（`d42e2b02`）: any 3 宣言を契約型に。逸脱 2 点（tag-cooccur は手書きではなく pkg 生成コピーのため hand-maintained 化 / mirror 形ではなく runtime の raw 契約型を採用）を完了記録に残した。crates.json + expectedCopies を更新。
- **05-fix-plain-record-guard-merge**（`3135939d`）: 同一条件の plain-object ガードを objectUtils.isPlainRecord 1 箇所に統合。Date は旧実装と同一にガードを通る（テストで pin、条件強化は将来 PBI 候補）。
- **06-fix-background-complexity-refactor**（`5e5b597b` + `c8c9616c`、1 関数 1 コミット）: backfillDiagnosticMetadata を検出→変換→検証→書き込みの段に分割（複雑度 38→6）、convertFallbackRecord を 6 フィールドグループに分解（33→1）。既存テスト 133 件無修正で緑、bench:micro before/after で退行なし。残りホットスポット（commonStorageFields 39 / sessionStore 30 / RemoteAIService 27 ほか）は測定のみで見送り、次 PBI 候補として完了記録に残した。
- ゲート: type-check / eslint / npm run validate（フルゲート 1,097 ファイル / 16,453 テスト）全緑。

### 2026-10-20 PBI 2026-10-19-13 アーカイブ ― 台帳の文字化けを全量修復（326 箇所 / 104 ファイル）

- 起点: アーカイブ済み PBI に残ったハングル 62 文字 / 13 ファイル（PBI 09 の棚卸しで発見）。実装時に検証スクリプトを新設して測り直し、対象が**326 箇所 / 141 種類 / 104 ファイル**（ハングル・簡体字・`U+FFFD`・アラビア文字）に広がっていたため、全量を修復した。
- 判断基準: 文法から復元語が一意に決まるものは置換、決まらないものは**語句ごと削除**（推測で文を作らない）。製品が描画する記号 `∉`（バッジ）・`⏎`（ログ区切り）はコード span 内で維持。正規表現・grep の漢字レンジは `\p{Han}` へ置換（意味は同じで CP932 内）。
- 再発防止: 規約を `AGENTS.md` / `CLAUDE.local.md` に明文化（PR #196）し、検査を `scripts/check-docs-chars.mjs` の 1 実装に集約して `npm run validate` に配線した。以後は CI で混入が落ちる。
- 検証: `npm run check:docs-chars` → `1732 files scanned, 0 with violations`（exit 0）。

### 2026-10-19 security-audit run-2 B1/B3 一部 ― PBI 01・05・08 完了（3件アーカイブ済み）

security-audit run-2（`d49d70a3`）の needs_validation 25件のうち 3件を実装・アーカイブ。

- **01-fix-ai-fetch-redirect-policy**（AI 経路の `redirect:'error'`。fingerprint `f1be34a51b1912bc2c7cf49b59b7d444a32dc9e864513c886ac96b24c295d195`）と **08-fix-obsidian-redirect-bearer**（Obsidian の read / write / 接続テスト。fingerprint `ssrf-guard:pre-hop-only-gates-redirect-follow-obsidian-put`）は同一 seam（`src/utils/fetch.ts` の `NO_REDIRECT_FETCH_POLICY`）で together 実装し PR #180 でマージ（`1f9c59d9`）。ADR 2026-08-29 の適用範囲を AI 経路＋Obsidian 経路へ拡大し、「他の fetch サイトは固定ホスト」という誤った記述を訂正。
- **05-fix-privacy-consent-withdrawal-regrant**（fingerprint `privacyConsent.migrateLegacyPrivacyConsent::withdrawal-regrant-legacy-evidence-keys`）は撤回レコード判定に加え、独立レビューで判明した同根の 3 穴（明示拒否の保護 / settings ブロブ移設への耐性 / 撤回時の拒否猶予解除）まで含めて修正。`public/PRIVACY.md` と `docs/PRIVACY.md` を同期。
- ゲート: `npm run validate` exit 0（1095 files / 16409 tests）。`test-perf` は jsdom files 362/362 でゲート内。3件とも「コードレビュー完了」を独立レビューで確認。
- 同ラウンドの台帳 18 ファイルに残っていた中国語簡体字の混入（「注釈」を簡体字で書いていたもの 38 箇所、「契約」14 箇所、ほか計 118 行）と非 CJK 文字化け 1 件（韓国語の「呼び出し」が混入）を併せて修復。
- 残課題は同日中にすべて PBI 化した（9 件。上の 2026-10-19 節を参照）。内訳: 同意キーの置き場所（03）・同意ゲートの配線範囲（02）・同意へ戻る経路（07）・gist / tranco の redirect（06）・redirect の実挙動検証（04）・redirect 宣言の一本化（05）・`InMemoryStoragePort` の忠実性（01）・test-perf の jsdom ゲート改定の根拠不足（08）・台帳の深い文字化け断片（09）。

### 2026-10-19 PBI 2026-10-19-09 アーカイブ ― ✅ 1件完了（台帳の深い文字化けを復元し、残存を切り出した）

スクリプトで検出できない「意味が壊れた」断片を、Pass A（修復コミット差分の読解）/ Pass B（高精度候補抽出）/ Pass C（文脈判定）で棚卸しした。なぜなぜで根因を「修復を**文字種の正常化**として定義し、**意味の保存**を検証対象にしなかったこと。上書き修復は痕跡を残さない」と特定。

- live `pbi/` の 4 断片を確定（`_regexp 精装機器Jpa` / `Unlock` / `真Organisation` / `purely`）。**いずれも `99736f59` と `61694c84` の時点で既に破損**しており原文は履歴に無い → **推測で埋めず `〔復元不能〕` と明示**し、主張の向き（「重複で skip は失敗ではない」）だけを保った。
- 復元後の前後文を再読し、意味が通ることを確認。live の非 CJK 混入は 0。
- アーカイブに **Hangul 62 文字 / 13 ファイル**の残存を実測 → スコープ判断（アーカイブは棚卸しのみ）に従い **PBI 13 として起票**（対応表付き、RICE 100）。

### 2026-10-19 PBI 2026-10-19-08 アーカイブ ― ✅ 1件完了（jsdom ゲートの引き上げを帰属可能にした）

`jsdomFileCount` の 360 → 362 に推移と原因が無く、予算コメント自身の規約（「引き上げには推移と原因を残す」）に反していた。なぜなぜで根因を「**集計値のゲートは増減の内訳を失う**のに、引き上げの判断を『現在値の実測』だけで済ませられる手続きにしたこと。規約は文章で宣言され検査されなかった」と特定。

- git 履歴から実測: 360（新設時は正しい）→ **359**（`manifest.test.ts` が jsdom を離脱。`wxt.config.ts` 検証へ書き換わり DOM 不要）→ **362**（3 つの jsdom spec 追加）。
- **「2 増」ではなく「1 減 + 3 増」**だったことをファイル名付きで ADR に記録（推測で埋めない）。
- 引き上げ手順 6 ステップ（測定コマンド付き）を ADR の 1 箇所に集約し、`_comment` はそこを参照。
- ゲート値・判定ロジックは不変（`ok jsdom files: 362 / 362`、`test-perf: within budget`、exit 0）。

### 2026-10-19 PBI 2026-10-19-07 アーカイブ ― ✅ 1件完了（拒否後も設定画面から同意できる）

「設定画面で後から同意できます」と案内しながら、設定画面に同意する手段が無かった。なぜなぜで根因を「同意獲得の経路を**1 つだけ**用意し、その経路が**自分で自分を抑止する**（3 回拒否で 30 日）設計にしたこと」と特定。

- Privacy タブに「同意する」ボタンを追加（撤回と排他表示）。`acceptConsent` → `resetConsentDeniedCount` を通し、**猶予を解除**。
- 本文保存オプトインは**現状値を引き継ぐ**（同意回復は意思変更ではない。固定 `false` は黙って設定を壊す）。設定点は既存の `#contentStorageEnabled` 1 か所に保つ。
- 猶予解除はパネル側の 1 呼び出し（`acceptConsent` 内部に置くとポップアップ経路の事後状態が変わるため）。
- 拒否時の案内文（ja/en）を Privacy タブの同意ボタンへ向け、`PRIVACY.md` 2 ファイルをバイト同一で同期して「拒否後の再同意」段落を追加。
- Red 3 本 → Green（パネル 15 tests）。`shouldPromptForConsent` の猶予計算は不変（回帰ガード）。

### 2026-10-19 PBI 2026-10-19-12 アーカイブ ― ✅ 1件完了（同意は端末をまたがない）

設定のエクスポート/インポートが同意レコードを運んでいた。なぜなぜで根因を「同意を**設定値の一種**として扱い、**端末に属する状態**として分類しなかったこと（除外の基準が『秘密か』で『行為の主体が誰か』ではなかった）」と特定。

- 同意レコード 4 キーを **export で除外 / import で無視**。移行材料（`privacy_mode` / `pii_confirmation_ui`）は **export に残し import でのみ無視**（`migrateLegacyPrivacyConsent` の材料にしない）。
- 実測した衝突: `privacy_mode` を export からも外すと `REQUIRED_EXPORT_KEYS`（`DEFAULT_SETTINGS` 由来）と矛盾し、**自分のエクスポートがインポート不能**になった。既存の fail-closed 契約を壊さない裁定として export に残した。
- 往復テストで「別プロファイルに同意が移動しない」ことを固定（Red 3 本 → Green）。
- `SECURITY_REVIEW_GUIDE.md` の同意ゲート表に 13 行目を追加。

### 2026-10-19 PBI 2026-10-19-06 アーカイブ ― ✅ 1件完了（gist / tranco も redirect を拒否）

生成 AI の要約も Obsidian も共通 seam を通るのに、**gist 3 サイト（`Authorization: token <PAT>` 付き）と tranco 2 サイトだけが platform 既定の `follow`** のままだった。なぜなぜで根因を「適用範囲を『宛先をユーザーが設定できるか』という**入力の性質**で決め、**何を運ぶか**という出力の性質で決めなかったこと」と特定（固定ホストでも `Location` は相手が決める。同一 origin の付け替えでは `Authorization` は剥がれない）。

- 5 サイトを `noRedirectInit` 経由に（PBI 05 の型 seam がそのまま受け皿）。
- テストは「オプションを渡した」ではなく **2 次リクエストが出ない**ことを、platform の abort を模した mock で固定（gist 3 + tranco 1）。
- Red: 各実装を revert すると新規 4 テストが失敗。テスト全体 1096 files / 16437 tests で exit 0。
- ADR の「未適用」記述を「適用済み」へ更新し、**production の fetch 経路はすべて同じ 1 つの宣言を通る**状態になった。
- mock の限界（実 abort は E2E の担当）も完了記録に明記。

### 2026-10-19 PBI 2026-10-19-05 アーカイブ ― ✅ 1件完了（redirect 方針の宣言を型で一本化）

`NO_REDIRECT_FETCH_POLICY` を先頭で spread する書き方では、同じリテラルの後ろに `redirect:` を書けば**型でも lint でも黙って上書き**でき、`systemHandlers.ts` は定数を共有していなかった（ADR の決定をコメントで引用してリテラルを持つ状態＝共有の単位が文章だった）。なぜなぜで根因を「『宣言は 1 箇所』を**散文の主張**として満たし、型とテストで強制していなかったこと」と特定。

- `noRedirectInit(options: Omit<FetchOptions,'redirect'>)` を追加し、6 サイト（AI 2 / Obsidian 3 / FETCH_URL 1）をこの形へ寄せた。後置上書きは **`TS2353`** で落ちる（`@ts-expect-error` の型テストで両方向に固定。実測出力を完了記録に記載）。
- 実定数の値を pin するテストを追加（`fetch.test.ts`）。AI 経路の 2 モックは `importOriginal` で実定数を参照。`systemHandlers.test.ts` の期待値も実定数比較へ。
- `FetchOptions` 全体は狭めていない（`fetchWithRedirectGuard` の `redirect: 'manual'` を守るため）。
- Red: 型テストは `@ts-expect-error` 無しで 457 > 456。移行直後は `noRedirectInit` を持たない 14 モックが落ち、自前リテラル依存が可視化された。
- テスト全体 1096 files / 16433 tests で exit 0。残存（13 モックの 1 行 seam）と理由も完了記録に記載。

### 2026-10-19 PBI 2026-10-19-04 アーカイブ ― ✅ 1件完了（redirect 拒否の実挙動を実測）

`redirect:'error'` の適用は「オプションを渡したこと」の pin しか無く、30x が実際に来たときの挙動は未検証だった。なぜなぜで根因を「方針の適用を**オプションの存在**で確認したことにし、**プラットフォームの実挙動**と**経路間の対称性**を検証対象にしなかったこと」と特定。

- 実サーバ（307 + リクエスト記録）＋実ブラウザの E2E `testDir/e2e/redirect-policy-real-behavior.spec.ts` を追加。転送先へのリクエスト **0 件**、Authorization 非到達、`shouldRetryTransportFailure` が transport failure と判定することを実測。**対照（`follow` なら到達）**も同居させ、フィクスチャが空転しないことを示した。
- Obsidian 接続テストに read / write と対称な `response.redirected` ガードを追加（既存テストへの影響なし、74 テスト緑）。
- E2E 安定化: probe→bind の競合をやめ**bind 自体を空き判定**にし、専用プロジェクト `redirect-policy`（`workers: 1`）へ分離。`--repeat-each=10 --retries=0` で **30/30 パス**（固定待機なし）。
- ブラウザでしか検証できない 3 点と、拡張機能自身の経路はユニット pin であることを完了記録に明記。

### 2026-10-19 PBI 2026-10-19-11 アーカイブ ― ✅ 1件完了（ダッシュボードの Obsidian 追記に同意ゲート）

ダッシュボードの「Obsidian へ追記」（`append_to_obsidian`）が `RecordingAdmission` の外で既存行を Obsidian REST API へ送っていた問題を修正。なぜなぜで根因を「ゲートの要否を**操作の family**で判断し、**外部へ出るか**で判断しなかったこと」と特定（同じ family にローカル操作と外部送信が同居していた）。

- `CoreCrudDeps.isConsentGranted` を追加し、append ケースの入力検証後・`getSettings`/`query` の**前**で判定。撤回中は送信も行の読み出しもしない（データ最小化）。拒否は `Privacy consent required to export to Obsidian`。
- seam は PBI 10 と同名・同実体（composition が渡す `hasPrivacyConsent` の 1 行）。判断ロジックは handler に書かない。
- confirm token は同意に連動させない（token は意図の証明。撤回 → 実行の窓は実行時再確認で閉じる）。
- ローカル操作（delete / clear_all / update / toggle_star）は対象外のまま（撤回後に自分のデータを消せなくしない）。
- ガイドの「ゲート読み出し点は 1 点」を **admission ゲート＋外部送信ゲートの 2 種**に更新し、表の行 11 を「Yes」に（これで 8〜11 すべて閉じた）。
- Red: 同意判定を revert すると新規 1 テストが失敗。テスト全体 1095 files / 16429 tests で exit 0。

### 2026-10-19 PBI 2026-10-19-10 アーカイブ ― ✅ 1件完了（実行時の同意再確認）

同意撤回後も記録に由来するデータが出ていく 3 経路（オフライン再送アラーム・確認通知の Save・週次/月次レビュー要約）を修正。なぜなぜで根因を「同意を**入口の判定（事実）**として扱い、**実行時の状態**として扱わなかったこと」と特定（admission の下流は実行時点が後なので、コードを読むと安全に見えた）。

- 3 経路に composition 注入の `isConsentGranted` を追加し、送信直前に読む。撤回中は送らない／生成済みの印を進めない／pending ページを消さない。
- オフライン再送は**サイクル全体**をスキップ（per-job の `false` は再試行回数を消費し、15 分で恒久破棄＋誤った回復通知になる。1 サイクル 20 件の枠も塞ぐ）。
- 設計判断: **A（実行時再確認）を採用、B（撤回時破棄）は不採用**。撤回は取り消せる行為で、破棄すると再同意しても作業が戻らない。キューは TTL 7 日で自然消滅する。
- Red: 3 実装を revert すると新規 4 テストが失敗（通知は当初 claim の失敗で偶然通ったため claim をモックして判別力を確保）。回帰 152 ファイル 2019 テスト緑。
- ガイドの表 8〜10 を「Yes ― at execution time」に更新し、固定テスト名を記載。

### 2026-10-19 PBI 2026-10-19-03 アーカイブ ― ✅ 1件完了（同意状態の単位を settings ブロブ移行から守る）

設定移行が同意レコードと拒否カウンタを `settings` ブロブへ畳み、`getPrivacyConsent()`（top-level のみ読む）が「未同意」を返す問題を修正。なぜなぜ分析で根因を「allowlist の分類単位が『覚えているキー』で、保存単位ではなかった」と特定（`PRIVACY_CONSENT_VERSION` だけが allowlist にあり、本体と拒否カウンタが漏れていたため 1 つの状態が 2 箇所に分裂していた）。

- `TOP_LEVEL_ONLY_KEYS` に同意系 3 キーを追加し、「同意状態は 1 つの単位」であることをコメントに明記。
- **既に畳まれたプロファイルを救済する**判断を記録（救済しない場合の実害は再同意モーダルだけでなく、記録ゲートが閉じ撤回履歴・拒否カウンタも読めなくなること）。`promoteFoldedConsentState()` を完了判定より前に置き、冪等に書き戻す。
- Red: 変更を revert すると新規 4 テストすべてが失敗。回帰: `src/utils/storage/` 62 ファイル 599 テスト緑。テスト全体は 1095 files / 16423 tests で exit 0。
- 集約 `npm run validate` はホスト負荷による vitest worker 起動タイムアウト 11 件で exit 1（構成要素はすべて単独で緑）。教訓も完了記録に残した。

### 2026-10-19 PBI 2026-10-19-02 アーカイブ ― ✅ 1件完了（同意ゲートの適用範囲の文書化）

同意ゲートの適用範囲がどの文書にも無く、その空白を未使用の `requireConsent()` が埋めていた問題を修正（なぜなぜ分析で根因を「一覧が無いこと」と特定）。

- `dev-docs/SECURITY_REVIEW_GUIDE.md` に「Privacy-consent gating」節（操作×要否×理由の表＋seam の説明＋新規経路の判定ルール）を追加。
- `requireConsent()` とそのテスト 2 件を削除（`git log -S` で呼び出し元コミットが存在しない＝生まれた時から未配線であることを確認）。
- `hasPrivacyConsent()` の doc に「読み出し口は 1 つ」を明記。composition の配線（`isRecordingAllowed → hasPrivacyConsent → admit`）をテストで pin し、配線を切ると同テストが落ちることを実測。
- 裁定: 記録（自動・手動）は要 / 接続テスト・Tranco 取得は不要 / `GistSyncTarget.sync`・`syncBatch` は production 呼び出し元が付くときに要ゲート（現状の production 利用は接続テストのみ）。
- inventory 中に別件を発見: 設定のエクスポート/インポートが同意レコードを運ぶ（`sanitizeSettingsForExport` が剥がすのは `CONFIRMED_PROVIDER_ORIGINS` と API キーのみ）→ **PBI 2026-10-19-12 として起票**。

### 2026-10-19 PBI 2026-10-19-01 アーカイブ ― ✅ 1件完了（test double の `*_version` 忠実性）

`InMemoryStoragePort` が文字列値の `*_version` キー（`privacy_consent_version` / `gemini_api_version` / `tranco_version`）を `set` で黙って捨て、`get` の version 分岐で握り潰していた問題を修正。**なぜなぜ分析で根因が「`*_version` という命名規約を CAS 世代番号の意味に流用していたこと」と判明したため、PBI の推奨（fallback 追加）ではなく `versions` マップ自体を廃止**し、全キーを通常キーとして保存する形にした（`get` / `set` / `remove` / `seed` / `dump` / `getBytesInUse` の規約依存を削除）。

- Red 5 件（InMemory 側 4 + parity 1）を確認後に実装。`privacy_consent_version` の往復・seed・`getBytesInUse` 計上・数値 CAS の回帰ガードを追加。
- 回帰: `src/utils/storage/` 61 ファイル 549 テスト緑、CAS/race 4 ファイルは `--repeats=10` で安定。`npm run validate` exit 0（1095 files / 16416 tests）。
- 同時に消えた 3 つの非対称（`get([base])` が `{base_version: N}` を返す・`seed` と `set` の分岐差・`remove` が世代番号を消さない）は、production からの依存が無いことを確認済み。
- これにより PBI [2026-10-19-03](../dev-docs/archived/pbi/2026-10-19-03-fix-consent-keys-settings-blob-relocation.md) の落とし穴（同意版数が test double で観測できない）は解消し、同 PBI の注意書きを更新した。

### 2026-10-15 PBI 台帳アーカイブ ― ✅ 9台帳アーカイブ（内容PBIはいずれも既にアーカイブ済み・着手候補ゼロ）

完了ラウンドの台帳 9 件（holistic-1014 / review-followup2 / adversarial-1010 / holistic-1003b / adversarial-1003 / adversarial-review-0930 / holistic-0929 / holistic-1005 / archloop-1006）を `git mv` で `dev-docs/archived/pbi/` へ移動。いずれもラウンドの PBI は全件実装・アーカイブ済みで台帳送り候補は消費済み、実装コミットと CHANGELOG（6.9.28〜6.9.43）の記載を確認済み。ゲート: type-check 0 errors / lint 0 errors / test 16059 passed。台帳送りが残る台帳（1014b・checking-team-1010・archloop-1010・holistic-1009・archloop-1007・skipped-test-cleanup ほか）と将来台帳（backlog-future / analysis-features）は live 維持。

### 2026-10-13 autonomous-task-closer ラウンド3 ― review-followup2 7件完了（NN01-07 アーカイブ済み）

pbi-backlog-prioritizer が起票した review-followup2 NN01-07（code-review Suggestions 7 件・全件着手可）をバッチ実行で全件実装。W1（NN01 / NN02 / NN04 / NN07）はファイル非重複のためサブエージェント4体で並列実行、W2（NN03 / NN06）はメインで処理（NN06 は NN02 の pin 先確定後、Red 確認で pin テストの実効性を実証）、W3（NN05）は NN03 と同ファイルのため分離。実装中に検出された検証失敗（型債務 463 → 464）は新規ファイルの配列分割代入が原因で、コード修正で 463 に復帰（ベースライン引き上げでなく返済ではなく修正）。全 7 件 `npm run validate` exit 0（1062 files / 16032 tests passed・skipped 0）+ build exit 0 でアーカイブ。

- **NN01**（RICE 18.0）― manifest ゲートの失敗側を pin（改変入力 SSOT 外 +1 / localhost −1 → throw、メッセージ断片 `/to deeply equal/` で弱体化を検出不能にする + `toContain` 前提ガード）。設計判断: PBI 基準の「新規テストから import され」ではなく**同ファイル内テスト + de-export**（knip 等の未使用 export 検出で再び指摘される余地を完全に潰す）。Red 確認: ゲート弱体化で Red 側 2 件のみ FAILED・既存 gate テストは green のまま＝弱体化が検出できることの実証。repeats=20 340 実行全 green。
- **NN02**（RICE 4.0）― check-manifest.mjs の裸 `JSON.parse` を existsSync + try/catch クリーン fail パターンに統一。実測によるスコープ拡張: クラッシュ点は PBI が挙げた 2 関数ではなく main() が最初に実行する `checkManifestV3Compliance()`(:45) だったため含めた。invalid JSON → exit 1・クリーンメッセージ（スタックトレース無し）。dist 復元は checksum 一致で確認。
- **NN03**（RICE 2.0）― `warResourceResolves` の対応 2 起源と拡張前提を doc コメントに明記（将来のモジュール分割での偽 fail 防止）。動作不変。
- **NN04**（RICE 2.0）― シャドーイングをエイリアス import と同種のリテラル名判定の限界として Limitation 節に併記（判定機構の性質から導かれる一般形）。repeats=20 green・動作不変。
- **NN05**（RICE 2.0）― `wxt.config.ts` import の規約逸脱理由（ルート設定はコンパイル対象モジュールでない）を import 直上に明記。type-check green。
- **NN06**（RICE 1.6）― `geturl-extraction-sync.test.ts` を新設（ci-paths-filter と同型の pin テスト・dist 依存なし）。両層の getURL 抽出正規表現リテラルの一致を pin。Red 確認: 生成物層だけ 1 文字変更 → pin FAILED → 復元 → green。
- **NN07**（RICE 1.6）― 注入モックを `as Pick<ObsidianClient, 'appendToDailyNote'>` へ寄せる（diff 2 行）。実契約は後方 2 引数省略可能で 1 引数 vi.fn と互換 → モック側変更不要。repeats=20 460 実行全 green。

### 2026-10-12 autonomous-task-closer ラウンド2 ― skipped-test-cleanup 4件完了（NN01-04 アーカイブ済み）

ラウンド1が台帳送りにした skipped-test-cleanup NN01-04 をバッチ実行で実装。バッチ1（NN01 / NN02 / NN03）はファイル非重複のためサブエージェント3体で並列実行、バッチ2（NN04）は NN02 完了後の既存違反ゼロ前提で直列実行。

- **NN01**（RICE 8.0）― skip コメントの前提（「obsidian クライアントはモック経由で渡らない」）を実測で反証し、`makeOrchestrator` 第2引数へ注入形で再活性化。Red 確認（注入切断 → 対象のみ失敗）＋ `--repeats=20` 460 実行全 green。
- **NN02**（RICE 4.0）― pin 先対応表を実測（pin 先確認できない期待 0 件）した上で 9 it.skip + 空 describe.skip を削除。スイート全体の skip 21 → 0 に寄与。
- **NN03**（RICE 1.8）― `manifest.test.ts` を全体再設計（`wxt.config.ts` ファクトリ直呼び + SSOT 完全一致・15 テスト・describe.skip 分岐と early return 全廃）し、生成物層は `check-manifest.mjs` 拡張 + `release:check --category=manifest` を CI build job に配線（MATRIX pin 含む）。Red 確認（権限破壊・WAR 欠落）両方実測。
- **NN04**（RICE 1.6）― `local/no-dead-test-skip` ルールを `error` で導入（宣言形のみ報告、実行時条件形・`each` 連結形の判別含む）。valid 9 / invalid 7 を `createRepeatSafeRuleTester` で pin、`--repeats=20` 178 tests green。
- ラウンド1のバッチ外も完了: DoD 反映漏れ 19 ボックスの [x] 化（監視系 PBI 4 ファイル）、`plans/2026-10-10-2320-review-1007z.md` の重複コピー削除（dev-docs/archived/plans/ に同一内容あり）。
- なぜなぜ分析の連鎖（5 Whys）は `/tmp/whywhy-skipped-test-cleanup.md` に記録: 恒久 skip の根本原因は「テストが存在を主張するだけで実行を主張しない」（skip は緑のまま消える）であり、宣言形 skip の検出ゲート（NN04）が再発防止の最上位の構造的対策。
- 検証: `npm run validate` exit 0（1061 files / 16029 tests passed・skipped 0）＋ `npm run build` exit 0。

### 2026-10-12 autonomous-task-closer ― 🔵 トリガー再検証 + defense-in-depth 項目1 実装（アーカイブ 0 件）

`/autonomous-task-closer` による機械的洗い出し。`pbi/` の残存 28 ファイルを全数走査し、トリガー待ち・ゲート待ち・監視のいずれでもない「着手可能な未完了」が無いことを確認した。発火済みトリガーは 2 件で、いずれも対応した。

- **defense-in-depth 11 の項目1（ssrfGuard ホスト名正規化）** ― 発火条件「allowedUrls 層なしで ssrfGuard を通る呼び出し元」は既に成立していた（`manualContentFetcher` / `recordingHandlers` / `regenerateContentFetcher`）。`c66a2cce` で `normalizeHostname`（DNS ルート末尾ドット除去）・localhost 名ホストへのポート許可リスト適用・NAT64 well-known prefix の埋め込み IPv4 判定を実装。
- **wasm-watch 26** ― gate 入力変更（`beb98820`: `maxBytes`・budget コマンド・CI paths filter）で発火。parity 7 paths / publicShip 3 組の byte 一致 / `wasm-test` ジョブ保持を実測し、基本契約の維持・強化を確認して PBI に記録。
- 未発火を実測で確認: typescript-7（`@typescript-eslint/eslint-plugin` 8.71.1 の peer は `typescript >=4.8.4 <6.1.0` のまま）/ stryker-vitest5（vitest-runner の最新は導入済み 10.0.0）/ wasqlite サンセット（ゲート日 2026-12-17 未到達）/ tagcooccurrence 移設 / local-provider-origin / empty-catch 監査 / offscreen-gateway split / utils namespace reorg。
- メタデータ・ドリフト補正: INDEX 集計（24→29 ファイル・1166→1333 アーカイブ PBI・153→187 計画）、empty-catch PBI の対象 6→7 箇所への再測、defense-in-depth の「唯一の本番呼び出し元」記載の訂正。
- 検証: `npm run validate` exit 0（1059 files / 15982 tests passed / 21 skipped）。

### 2026-10-07 arch-delivery-loop ラウンド（archloop-1007）アーカイブ ― ✅ 18件完了（01-18 アーカイブ済み）

18 件（NN01-18）を `git mv` で `dev-docs/archived/pbi/` へ移動し 6.9.38 に版上げ。実装コミットは `9e9667c3`（01）〜 `86d258c`（18）、個別の行は進行中セクションのラウンド表を参照。全件 `npm run validate` green（15803 tests・型債務 467）。NN18 は NN07 裁定（案 B）に応じた後続 fix。

### 2026-10-06 arch-delivery-loop ラウンド（archloop-1006）アーカイブ ― ✅ 23件完了（01-23 アーカイブ済み）

23 件（01-23）を `git mv` で `dev-docs/archived/pbi/` へ移動し 6.9.37 に版上げ（アーカイブ `209770a8`）。実装コミットは `0b702c31`（01）〜 `c2ca080a`（23）、`git log --grep='pbi-1006'` で確認可。ラウンド表（RICE・SP・備考）はアーカイブ済み台帳 [2026-10-06-00-backlog-archloop-1006.md](../dev-docs/archived/pbi/2026-10-06-00-backlog-archloop-1006.md) に残置。

### 2026-10-05 holistic ラウンド（holistic-1005）アーカイブ ― ✅ 32件完了（01-32 アーカイブ済み）

32 件（01-32）を `git mv` で `dev-docs/archived/pbi/` へ移動（アーカイブ `e7b0edd7`）。実装コミットは NN19-32 が `git log --grep='pbi-1005'` で確認可（NN01-18 は個別コミットタグなし）。ラウンド表（RICE・SP・備考）はアーカイブ済み台帳 [2026-10-05-00-backlog-holistic-1005.md](../dev-docs/archived/pbi/2026-10-05-00-backlog-holistic-1005.md) に残置。積み残し 8 テーマは archloop-1006 ラウンドで消化済み。

### 2026-10-03 holistic ラウンド（holistic-1003b）アーカイブ ― ✅ 20件完了（16-35 アーカイブ済み）

- [2026-10-03-16-fix-fetch-5xx-backoff.md](../dev-docs/archived/pbi/2026-10-03-16-fix-fetch-5xx-backoff.md)（✅ 完了 ― `c2e68f48`。fix。fetchWithRetry の HTTP 5xx リトライに指数バックオフと SleepFn 注入。RICE 24.0・1.0 SP）
- [2026-10-03-17-fix-reload-seam-wiring.md](../dev-docs/archived/pbi/2026-10-03-17-fix-reload-seam-wiring.md)（✅ 完了 ― `9513bfe3`。fix。reload-general-settings を一般設定パネルで受信し refresh を配線。RICE 18.0・2.0 SP）
- [2026-10-03-18-fix-flush-batch-on-dropped.md](../dev-docs/archived/pbi/2026-10-03-18-fix-flush-batch-on-dropped.md)（✅ 完了 ― `ebd722e2`。fix。flushBatch の over-retry/TTL drop を onDropped 契約で報告。RICE 18.0・1.0 SP）
- [2026-10-03-19-fix-anchor-download-unify.md](../dev-docs/archived/pbi/2026-10-03-19-fix-anchor-download-unify.md)（✅ 完了 ― `ad351986`。fix。anchor-click ダウンロードを exportLogsService.downloadBlob に統一。RICE 16.0・0.5 SP）
- [2026-10-03-20-fix-preset-status-orphan-class.md](../dev-docs/archived/pbi/2026-10-03-20-fix-preset-status-orphan-class.md)（✅ 完了 ― `295eae1e`。fix。プリセットステータスの孤立クラスを showStatus 契約に統一。RICE 16.0・1.0 SP）
- [2026-10-03-21-fix-gateway-version-contract.md](../dev-docs/archived/pbi/2026-10-03-21-fix-gateway-version-contract.md)（✅ 完了 ― `a7cc96cf`。fix。dashboardGateway のバージョンスタンプを messageTransport 契約へ統一。RICE 10.0・0.5 SP）
- [2026-10-03-22-refactor-status-class-constant.md](../dev-docs/archived/pbi/2026-10-03-22-refactor-status-class-constant.md)（✅ 完了 ― `85bfca27`。refactor。ステータス CSS クラス名を STATUS_CLASS 定数に統一。RICE 10.0・0.5 SP）
- [2026-10-03-23-refactor-preset-buttons-id-ssot.md](../dev-docs/archived/pbi/2026-10-03-23-refactor-preset-buttons-id-ssot.md)（✅ 完了 ― `024126de`。refactor。プリセットボタンをデータテーブル化し優先スロット ID を SSOT 統一。RICE 9.0・0.5 SP）
- [2026-10-03-24-refactor-generate-id-unify.md](../dev-docs/archived/pbi/2026-10-03-24-refactor-generate-id-unify.md)（✅ 完了 ― `559334ca`。refactor。ID 生成を共有 generateId() に統一し toCalendarDate を委譲。RICE 8.0・0.5 SP）
- [2026-10-03-25-refactor-status-panel-split.md](../dev-docs/archived/pbi/2026-10-03-25-refactor-status-panel-split.md)（✅ 完了 ― `dbadc37d`。refactor。statusPanel から信頼・権限フローを trustPanel へ抽出。RICE 8.0・1.0 SP）
- [2026-10-03-26-refactor-e2e-launch-context.md](../dev-docs/archived/pbi/2026-10-03-26-refactor-e2e-launch-context.md)（✅ 完了 ― `e8d1475c`。refactor。拡張起動コンテキストを launchExtensionContext() に統一。RICE 6.0・1.5 SP）
- [2026-10-03-27-test-lint-rule-tautology.md](../dev-docs/archived/pbi/2026-10-03-27-test-lint-rule-tautology.md)（✅ 完了 ― `760dbd77`。test。no-tautology-expect ルールのテストを追加。RICE 6.0・0.5 SP）
- [2026-10-03-28-refactor-archive-panel-split.md](../dev-docs/archived/pbi/2026-10-03-28-refactor-archive-panel-split.md)（✅ 完了 ― `57ba11d9`。refactor。archivePanel を lifecycle factory 3 件に分割。RICE 4.8・2.0 SP）
- [2026-10-03-29-refactor-general-settings-panel-split.md](../dev-docs/archived/pbi/2026-10-03-29-refactor-general-settings-panel-split.md)（✅ 完了 ― `7ad8b2d8`（pin 追従 `85330d0e`）。refactor。generalSettingsPanel を composition root と state machine モジュールに分割。RICE 4.8・2.0 SP）
- [2026-10-03-30-refactor-i18n-storage-mock-factories.md](../dev-docs/archived/pbi/2026-10-03-30-refactor-i18n-storage-mock-factories.md)（✅ 完了 ― `1398f62b`。refactor。i18n・storage モックを共通ファクトリに統一。RICE 4.5・1.0 SP）
- [2026-10-03-31-refactor-double-casts-cleanup.md](../dev-docs/archived/pbi/2026-10-03-31-refactor-double-casts-cleanup.md)（✅ 完了 ― `565e8549`。refactor。残存 as unknown as 二段キャストを単一キャストに整理。RICE 4.0・0.5 SP）
- [2026-10-03-32-test-e2e-seeded-panel-fixture.md](../dev-docs/archived/pbi/2026-10-03-32-test-e2e-seeded-panel-fixture.md)（✅ 完了 ― `2fb39de2`。test。シード済みパネル fixture を導入し 2 spec を移行。RICE 4.0・1.0 SP）
- [2026-10-03-33-refactor-message-router-dead-code.md](../dev-docs/archived/pbi/2026-10-03-33-refactor-message-router-dead-code.md)（✅ 完了 ― `fd5f53ec`。refactor。MessageRouter の二段キャストを解消しデッドコードを削除。RICE 3.6・0.5 SP）
- [2026-10-03-34-refactor-logger-mock-factory.md](../dev-docs/archived/pbi/2026-10-03-34-refactor-logger-mock-factory.md)（✅ 完了 ― `33c4f8e6`。test。logger モックを共通ファクトリに機械的に統一。RICE 2.4・3.0 SP）
- [2026-10-03-35-test-timer-clock-migration.md](../dev-docs/archived/pbi/2026-10-03-35-test-timer-clock-migration.md)（✅ 完了 ― `9f348b0a`。test。残存 vi.useFakeTimers を useTimerClock に移行。RICE 1.8・1.0 SP）

### 2026-10-03 adversarial review ラウンド（adversarial-1003）アーカイブ ― ✅ 15件完了（01-15 アーカイブ済み）

- [2026-10-03-01-fix-popup-save-silent-data-loss.md](../dev-docs/archived/pbi/2026-10-03-01-fix-popup-save-silent-data-loss.md)（✅ 完了 ― `26eeb54b`。fix。pending 保存の失敗結果握りつぶしを result 駆動削除 + whitelist `{ok:false}` 報告で修復。RICE 36.0・0.5 SP）
- [2026-10-03-02-fix-review-summary-alarms-never-created.md](../dev-docs/archived/pbi/2026-10-03-02-fix-review-summary-alarms-never-created.md)（✅ 完了 ― `cdc1bf32`。fix。レビューサマリアラームを `createJobs(deps)` ファクトリ + `settingsReader` 必須化で生成保証。RICE 16.0・0.5 SP）
- [2026-10-03-03-fix-settings-cache-read-your-write.md](../dev-docs/archived/pbi/2026-10-03-03-fix-settings-cache-read-your-write.md)（✅ 完了 ― `2ee70ad2`。fix。設定キャッシュの read-your-write を `writeEpoch` 版スタンプで閉鎖。RICE 12.6・1.0 SP）
- [2026-10-03-04-fix-loginfo-argument-swap.md](../dev-docs/archived/pbi/2026-10-03-04-fix-loginfo-argument-swap.md)（✅ 完了 ― `7ff93e48`。fix。settingsPipeline と trancoManager の logInfo 引数入れ替わり 3 箇所を修正。RICE 10.0・0.5 SP）
- [2026-10-03-05-fix-panelaction-onerror-rejection.md](../dev-docs/archived/pbi/2026-10-03-05-fix-panelaction-onerror-rejection.md)（✅ 完了 ― `cd3b5ed2`。fix。runPanelAction の onError throw が新たな rejection になるのを try/catch guard + console.error 記録で防止。RICE 10.0・0.5 SP）
- [2026-10-03-06-fix-provider-priority-b-throw-divergence.md](../dev-docs/archived/pbi/2026-10-03-06-fix-provider-priority-b-throw-divergence.md)（✅ 完了 ― `611b8938`。fix。provider priority の B-throw を propagate に統一（A silent fallback 廃止、doc に A/B 両 throw を追記）。RICE 7.2・0.5 SP）
- [2026-10-03-07-chore-type-baseline-gate-reliability.md](../dev-docs/archived/pbi/2026-10-03-07-chore-type-baseline-gate-reliability.md)（✅ 完了 ― `015a8a38`。chore。テスト型 baseline ゲートに tsc-ran sanity を入れ CI へ配線 + CHANGELOG 整合。RICE 4.0・1.0 SP）
- [2026-10-03-08-fix-archive-concurrent-exclusion.md](../dev-docs/archived/pbi/2026-10-03-08-fix-archive-concurrent-exclusion.md)（✅ 完了 ― `05e22763`。fix。archive 操作の busy 相互排除に restore file input と confirm dialog を含める。RICE 3.6・1.5 SP）
- [2026-10-03-09-fix-anchor-download-revoke-signal.md](../dev-docs/archived/pbi/2026-10-03-09-fix-anchor-download-revoke-signal.md)（✅ 完了 ― `7008fcfa`。fix。anchor-click はシグナル不在のため 60s revoke を WHY コメントで codify（3 箇所一貫 pin）。RICE 2.7・0.5 SP）
- [2026-10-03-10-refactor-error-display-contract.md](../dev-docs/archived/pbi/2026-10-03-10-refactor-error-display-contract.md)（✅ 完了 ― `361bce73`。refactor。失敗表示を getUserErrorMessage 派生の単一契約に統一（:112 不整合解消）+ errorDisplayContract.test.ts。RICE 2.25・1.0 SP）
- [2026-10-03-11-fix-bootstrapper-tab-panel-mismatch.md](../dev-docs/archived/pbi/2026-10-03-11-fix-bootstrapper-tab-panel-mismatch.md)（✅ 完了 ― `84a3852d`。fix。sidebar クリックの navigate 失敗時にタブ active 状態をロールバック + pre-click snapshot。RICE 2.0・2.0 SP）
- [2026-10-03-12-fix-saved-url-timestamp-sort-guard.md](../dev-docs/archived/pbi/2026-10-03-12-fix-saved-url-timestamp-sort-guard.md)（✅ 完了 ― `6ec97af4`。fix。timestamp 欠損の `(|| 0)` 正規化 4 箇所 + reader 正規化。RICE 1.6・2.0 SP）
- [2026-10-03-13-test-pin-behavior-over-implementation.md](../dev-docs/archived/pbi/2026-10-03-13-test-pin-behavior-over-implementation.md)（✅ 完了 ― `f2918499`。test。ソース正規表現ピンを attach 観測へ置換、固定 drain を完了シグナルへ置換。RICE 0.9・3.0 SP）
- [2026-10-03-14-fix-recovery-claim-same-ms-guard.md](../dev-docs/archived/pbi/2026-10-03-14-fix-recovery-claim-same-ms-guard.md)（✅ 完了 ― `00127a07`。fix。recoveryClaimStore の同一ミリ秒再取得を claim token で防止 + `sleep?` 注入オプション。RICE 0.8・2.0 SP）
- [2026-10-03-15-chore-comment-docs-alignment.md](../dev-docs/archived/pbi/2026-10-03-15-chore-comment-docs-alignment.md)（✅ 完了 ― `2d1805b1`。chore。コメント・デッド比較 5 件の現状整合。RICE 0.5・2.0 SP）

### 2026-10-02 実残8件ラウンド（leftover-1002）アーカイブ ― ✅ 8件完了（03-10 アーカイブ済み）

- [2026-10-02-03-fix-popup-listener-stacking.md](../dev-docs/archived/pbi/2026-10-02-03-fix-popup-listener-stacking.md)（✅ 完了 ― `2d96d873`。fix。statusPanel のリスナー多重登録を wireOnce へ統一。RICE 28.80・0.5 SP）
- [2026-10-02-04-fix-markdown-export-revoke-timer.md](../dev-docs/archived/pbi/2026-10-02-04-fix-markdown-export-revoke-timer.md)（✅ 完了 ― `c1e210fd`。fix。markdown export の revoke を固定タイマーから完了シグナル駆動へ置換。RICE 21.25・0.5 SP）
- [2026-10-02-05-refactor-import-guard-structural.md](../dev-docs/archived/pbi/2026-10-02-05-refactor-import-guard-structural.md)（✅ 完了 ― `1559f0e2`。refactor。import 判定を専用 narrow ガードへ構造化。RICE 19.20・0.5 SP）
- [2026-10-02-06-test-concurrent-export-isolation.md](../dev-docs/archived/pbi/2026-10-02-06-test-concurrent-export-isolation.md)（✅ 完了 ― `d93e9f9a`。test。並行 export の分離と archive の相互排除をテストで固定。RICE 8.10・0.5 SP）
- [2026-10-02-07-fix-error-copy-locales.md](../dev-docs/archived/pbi/2026-10-02-07-fix-error-copy-locales.md)（✅ 完了 ― `d2c8f27e`。fix。purge 失敗コピーと Invalid URL 表示を日英ロケールへ移行。RICE 13.30・1 SP）
- [2026-10-02-08-fix-domain-filter-defaults.md](../dev-docs/archived/pbi/2026-10-02-08-fix-domain-filter-defaults.md)（✅ 完了 ― `caa8b68d`。fix。既定値の三者不一致を blacklist へ裁定し統一。RICE 6.67・1 SP）
- [2026-10-02-09-fix-collector-throw-semantics.md](../dev-docs/archived/pbi/2026-10-02-09-fix-collector-throw-semantics.md)（✅ 完了 ― `b98a871b`。fix。collector の throw 意味論を propagate へ復元。RICE 3.20・1 SP）
- [2026-10-02-10-chore-type-test-gate.md](../dev-docs/archived/pbi/2026-10-02-10-chore-type-test-gate.md)（✅ 完了 ― `08fbe3fd`。chore。テスト型エラーの baseline ゲートを復活（pin 496）。RICE 2.00・1 SP）

### 2026-10-01 大局的コード改善ラウンド + 2026-10-02 follow-up アーカイブ ― ✅ 23件完了（NN08-28 + follow-up 2件）

- [2026-10-01-08-fix-alarm-double-dispatch.md](../dev-docs/archived/pbi/2026-10-01-08-fix-alarm-double-dispatch.md)（✅ 完了 ― `880f95ba`。fix。alarm 二重ディスパッチ解消。RICE 48.0・0.5 SP）
- [2026-10-01-09-fix-dashboard-purge-boundary.md](../dev-docs/archived/pbi/2026-10-01-09-fix-dashboard-purge-boundary.md)（✅ 完了 ― `4edfcbc0`（NN17・NN20 と同梱）。fix。purge ハンドラ catch + 表示。RICE 36.0・0.5 SP）
- [2026-10-01-10-fix-bootstrapper-silent-catch.md](../dev-docs/archived/pbi/2026-10-01-10-fix-bootstrapper-silent-catch.md)（✅ 完了 ― `7d26b2bb`。fix。Bootstrapper サイレント catch。RICE 30.0・0.5 SP）
- [2026-10-01-11-fix-cleansing-slider-delta-write.md](../dev-docs/archived/pbi/2026-10-01-11-fix-cleansing-slider-delta-write.md)（✅ 完了 ― `f2cc31f3`。fix。delta-write 化。RICE 20.0・0.5 SP）
- [2026-10-01-12-fix-popup-error-boundary.md](../dev-docs/archived/pbi/2026-10-01-12-fix-popup-error-boundary.md)（✅ 完了 ― `963e34e4`。fix。popup async エラー境界。RICE 16.0・1.5 SP）
- [2026-10-01-13-refactor-settings-repository-merge-unification.md](../dev-docs/archived/pbi/2026-10-01-13-refactor-settings-repository-merge-unification.md)（✅ 完了 ― `afe6635f`。refactor。merge-under-lock 統一。RICE 14.0・0.5 SP）
- [2026-10-01-14-fix-current-page-tab-seam.md](../dev-docs/archived/pbi/2026-10-01-14-fix-current-page-tab-seam.md)（✅ 完了 ― `476ff256`。fix。tabUtils seam 追従。RICE 12.0・0.5 SP）
- [2026-10-01-15-refactor-obsidian-client-classification.md](../dev-docs/archived/pbi/2026-10-01-15-refactor-obsidian-client-classification.md)（✅ 完了 ― `5186059e`。refactor。失敗分類共通化。RICE 10.0・0.5 SP）
- [2026-10-01-16-refactor-saved-url-retention-unification.md](../dev-docs/archived/pbi/2026-10-01-16-refactor-saved-url-retention-unification.md)（✅ 完了 ― `1a6d182a`。refactor。保持ルール統一。RICE 10.0・0.5 SP）
- [2026-10-01-17-fix-provider-settings-stale-snapshot.md](../dev-docs/archived/pbi/2026-10-01-17-fix-provider-settings-stale-snapshot.md)（✅ 完了 ― `4edfcbc0`（NN09・NN20 と同梱）。fix。stale スナップショット。RICE 10.0・1.0 SP）
- [2026-10-01-18-refactor-ublock-parser-unification.md](../dev-docs/archived/pbi/2026-10-01-18-refactor-ublock-parser-unification.md)（✅ 完了 ― `26aa935f`。refactor。plain 版統一。RICE 8.0・0.5 SP）
- [2026-10-01-19-fix-download-blob-lifecycle.md](../dev-docs/archived/pbi/2026-10-01-19-fix-download-blob-lifecycle.md)（✅ 完了 ― `a0bf550a`。fix。blob URL ライフサイクル。RICE 8.0・0.5 SP）
- [2026-10-01-20-fix-wizard-observer-accumulation.md](../dev-docs/archived/pbi/2026-10-01-20-fix-wizard-observer-accumulation.md)（✅ 完了 ― `4edfcbc0`（NN09・NN17 と同梱）。fix。MutationObserver 蓄積。RICE 8.0・0.5 SP）
- [2026-10-01-21-refactor-dead-seams-removal.md](../dev-docs/archived/pbi/2026-10-01-21-refactor-dead-seams-removal.md)（✅ 完了 ― `b21034d0`（NN22 と同梱）。refactor。死んだシーム撤去。RICE 7.0・1.0 SP）
- [2026-10-01-22-refactor-dashboard-button-scaffold.md](../dev-docs/archived/pbi/2026-10-01-22-refactor-dashboard-button-scaffold.md)（✅ 完了 ― `b21034d0`（NN21 と同梱）。refactor。ボタン足場抽出。RICE 7.2・2.0 SP）
- [2026-10-01-23-refactor-storage-transaction-cas-unification.md](../dev-docs/archived/pbi/2026-10-01-23-refactor-storage-transaction-cas-unification.md)（✅ 完了 ― `48b7df6d`。refactor。CAS 統一。RICE 6.5・1.5 SP）
- [2026-10-01-24-fix-recovery-claim-sweep.md](../dev-docs/archived/pbi/2026-10-01-24-fix-recovery-claim-sweep.md)（✅ 完了 ― `de70c8d3`。fix。claim sweep。RICE 6.4・0.5 SP）
- [2026-10-01-25-refactor-provider-catalog-lookup-unification.md](../dev-docs/archived/pbi/2026-10-01-25-refactor-provider-catalog-lookup-unification.md)（✅ 完了 ― `146a470c`。refactor。lookup 統合。RICE 6.0・0.5 SP）
- [2026-10-01-26-refactor-ai-summary-cleaner-strip-scaffold.md](../dev-docs/archived/pbi/2026-10-01-26-refactor-ai-summary-cleaner-strip-scaffold.md)（✅ 完了 ― `bb4fa36b`。refactor。strip scaffold。RICE 4.8・2.0 SP）
- [2026-10-01-27-fix-cleansing-slider-double-binding.md](../dev-docs/archived/pbi/2026-10-01-27-fix-cleansing-slider-double-binding.md)（✅ 完了 ― `80dfeef9`（NN28 と同梱）。fix。二重バインド解消。1.0 SP）
- [2026-10-01-28-fix-cleansing-sliders-unwired.md](../dev-docs/archived/pbi/2026-10-01-28-fix-cleansing-sliders-unwired.md)（✅ 完了 ― `80dfeef9`（NN27 と同梱）。fix。未結線 2 スライダー。0.5 SP）
- [2026-10-02-01-refactor-provider-priority-slots-consolidation.md](../dev-docs/archived/pbi/2026-10-02-01-refactor-provider-priority-slots-consolidation.md)（✅ 完了 ― `dc566120`。refactor。NN21 積み残し（A/B 収集重複の単一ヘルパー集約）。RICE 4.0・0.5 SP）
- [2026-10-02-02-refactor-nn22-guard-sweep.md](../dev-docs/archived/pbi/2026-10-02-02-refactor-nn22-guard-sweep.md)（✅ 完了 ― `ca177d9e`。refactor。NN22 積み残し（残存 8 箇所の共有ガード寄せ、exportImport:179 は D1 除外）。RICE 4.8・0.5 SP）

### 2026-09-30 adversarial code review ラウンド アーカイブ ― ✅ 13件完了（01-13 アーカイブ済み）

- [2026-09-30-01-fix-anon-kek-regeneration-fail-closed.md](../dev-docs/archived/pbi/2026-09-30-01-fix-anon-kek-regeneration-fail-closed.md)（✅ 完了 ― `785d3a7b` + `c4da6513`。fix。匿名 KEK の secret 欠落時に salt 再生成せず fail-closed。RICE 36.0・1 SP）
- [2026-09-30-02-fix-master-password-set-takeover-guard.md](../dev-docs/archived/pbi/2026-09-30-02-fix-master-password-set-takeover-guard.md)（✅ 完了 ― `27e019ca`。fix。設定済み MP の set 経路を service 層で拒否。RICE 12.0・2 SP）
- [2026-09-30-03-fix-encryption-aad-field-binding.md](../dev-docs/archived/pbi/2026-09-30-03-fix-encryption-aad-field-binding.md)（✅ 完了 ― `573d02f8`。fix。暗号文を保存先フィールドへ AAD 束縛。RICE 10.7・5 SP）
- [2026-09-30-04-fix-kdf-iteration-bounds.md](../dev-docs/archived/pbi/2026-09-30-04-fix-kdf-iteration-bounds.md)（✅ 完了 ― `e584808f`。fix。保存済み KDF iterations に上下限。RICE 8.0・1 SP）
- [2026-09-30-05-fix-hmac-key-regeneration-visibility.md](../dev-docs/archived/pbi/2026-09-30-05-fix-hmac-key-regeneration-visibility.md)（✅ 完了 ― `bf1e9364`。fix。HMAC キー再生成の可視化。RICE 8.0・2 SP）
- [2026-09-30-06-fix-sw-decryption-lock-propagation.md](../dev-docs/archived/pbi/2026-09-30-06-fix-sw-decryption-lock-propagation.md)（✅ 完了 ― `87fd03f1`。fix。SW ロック伝搬。RICE 4.8・3 SP）
- [2026-09-30-07-fix-dashboard-mp-ui-state-bugs.md](../dev-docs/archived/pbi/2026-09-30-07-fix-dashboard-mp-ui-state-bugs.md)（✅ 完了 ― `abfbd3fc`。fix。dashboard MP UI 状態バグ。RICE 4.0・1 SP）
- [2026-09-30-08-fix-pending-salt-password-binding.md](../dev-docs/archived/pbi/2026-09-30-08-fix-pending-salt-password-binding.md)（✅ 完了 ― `4bba4f1c`。fix。PENDING_SALT のパスワード束縛。RICE 4.0・2 SP）
- [2026-09-30-09-fix-kek-rotation-cross-context-lock.md](../dev-docs/archived/pbi/2026-09-30-09-fix-kek-rotation-cross-context-lock.md)（✅ 完了 ― `9191e7f6`。fix。KEK 回転の相互排他。RICE 3.2・2 SP）
- [2026-09-30-10-test-restore-assertion-integrity.md](../dev-docs/archived/pbi/2026-09-30-10-test-restore-assertion-integrity.md)（✅ 完了 ― `086d52d5`。test。空振り assertion 修正。RICE 2.0・1 SP）
- [2026-09-30-11-refactor-remove-dead-masterpassword-module.md](../dev-docs/archived/pbi/2026-09-30-11-refactor-remove-dead-masterpassword-module.md)（✅ 完了 ― `7aba1286`。refactor。死蔵実装削除。RICE 2.0・1 SP）
- [2026-09-30-12-fix-export-hmac-iterations.md](../dev-docs/archived/pbi/2026-09-30-12-fix-export-hmac-iterations.md)（✅ 完了 ― `fe9adec8`。fix。エクスポート HMAC iterations。RICE 2.0・2 SP）
- [2026-09-30-13-refactor-idb-keystore-consolidation.md](../dev-docs/archived/pbi/2026-09-30-13-refactor-idb-keystore-consolidation.md)（✅ 完了 ― `e52dee4a`。refactor。IDB キーストア共通化。RICE 1.0・1 SP）

### 2026-09-28 全体リファクタリングラウンド アーカイブ ― ✅ 17件完了（01〜17 アーカイブ済み）

- [2026-09-28-01-fix-ai-rate-limit-max-reader-writer-split.md](../dev-docs/archived/pbi/2026-09-28-01-fix-ai-rate-limit-max-reader-writer-split.md)（✅ 完了 ― `a9502715`。fix。UI のレート上限が常に無視される実害を reader/writer 分離の 3 段 fallback で修復。RICE 36.0・0.5 SP）
- [2026-09-28-02-refactor-domain-filter-cache-save-seam-adoption.md](../dev-docs/archived/pbi/2026-09-28-02-refactor-domain-filter-cache-save-seam-adoption.md)（✅ 完了 ― `5b723b76`。refactor。byte 同一 IIFE 4 箇所残存。domain 設定保存を専用 seam に統一し delta-write 契約を回復。RICE 20.0・0.5 SP）
- [2026-09-28-03-fix-init-export-scheduler-immediate-flush-loss.md](../dev-docs/archived/pbi/2026-09-28-03-fix-init-export-scheduler-immediate-flush-loss.md)（✅ 完了 ― `352a009e`。fix。設定保存/接続テスト直後の当日 export 消失を scheduler 再初期化の one-shot 温存で修復。RICE 18.0・0.5 SP）
- [2026-09-28-04-fix-apply-i18n-args-parse-fail-closed.md](../dev-docs/archived/pbi/2026-09-28-04-fix-apply-i18n-args-parse-fail-closed.md)（✅ 完了 ― `ce35efbe`。fix。1 属性の malformed JSON でパネル翻訳一式が死ぬ問題を fail-closed 化 + pin テスト更新。RICE 16.2・0.5 SP）
- [2026-09-28-05-refactor-settings-backup-restore-single-source.md](../dev-docs/archived/pbi/2026-09-28-05-refactor-settings-backup-restore-single-source.md)（✅ 完了 ― 2026-09-30 アーカイブ `84400d17`。refactor。バックアップ/復元の二重実装を単一実装へ統合し、リテラルハードコードの drift を解消。RICE 12.0・0.5 SP）
- [2026-09-28-06-fix-local-markdown-export-retention-hardening.md](../dev-docs/archived/pbi/2026-09-28-06-fix-local-markdown-export-retention-hardening.md)（✅ 完了 ― `564a8e5b`。fix。孤児バッファ無期限蓄積（1.4-2.2MB/日）に保持期限 sweep と download 記録の直列化を追加。RICE 9.0・1 SP）
- [2026-09-28-07-refactor-field-validation-descriptor-activation.md](../dev-docs/archived/pbi/2026-09-28-07-refactor-field-validation-descriptor-activation.md)（✅ 完了 ― `e80022ff`。refactor。設定フィールド validation を descriptor テーブル駆動に統一（死んだ 12 関数の統合・errorId 一元化）。RICE 9.0・1 SP）
- [2026-09-28-08-fix-removed-counts-type-pollution.md](../dev-docs/archived/pbi/2026-09-28-08-fix-removed-counts-type-pollution.md)（✅ 完了 ― `eb7a88be`。fix。byte 数・reason 文字列の removal count 混入を分離し feedback の Reason 表示を修復。RICE 6.0・1 SP）
- [2026-09-28-09-refactor-asyncdata-panel-reload-lifecycle.md](../dev-docs/archived/pbi/2026-09-28-09-refactor-asyncdata-panel-reload-lifecycle.md)（✅ 完了 ― `106496bd`。refactor。analysis パネル 9 件の reload ライフサイクルを共通部品へ統合（期間フォールバック 2 系統 drift の是正を含む）。RICE 5.4・2 SP）
- [2026-09-28-10-refactor-layer0-limits-ssot.md](../dev-docs/archived/pbi/2026-09-28-10-refactor-layer0-limits-ssot.md)（✅ 完了 ― 2026-09-30 アーカイブ `768f00d8`。refactor。Layer 0 cap 定数を SSOT 化（14 の依存元）。RICE 5.3・1.5 SP）
- [2026-09-28-11-refactor-local-date-utilities-ssot.md](../dev-docs/archived/pbi/2026-09-28-11-refactor-local-date-utilities-ssot.md)（✅ 完了 ― `1170d630`。refactor。ローカル日付 format 7 + parse 5 + 1 日レンジ 3 を SSOT へ集約（DST 取り込み漏れの修正 + pin テスト更新）。RICE 4.8・1.5 SP）
- [2026-09-28-12-investigate-session-store-overflow-persistence.md](../dev-docs/archived/pbi/2026-09-28-12-investigate-session-store-overflow-persistence.md)（✅ 完了 ― `0e1a52aa`。investigate。保存 URL ~9k 件での session 永続化恒久停止 + 毎 flush O(n) serialize を裁定し ADR に記録（後続 fix 18 へ引き継ぎ）。RICE 4.8・1 SP）
- [2026-09-28-13-refactor-layer-boundary-hygiene-bundle.md](../dev-docs/archived/pbi/2026-09-28-13-refactor-layer-boundary-hygiene-bundle.md)（✅ 完了 ― `71f9972e`。refactor。小型境界違反 4 件バンドルを解消（gistSettings DI 迂回・OPFS 純 core・auditLog 配置・DiagnosticsCollector 偽 union）。RICE 4.5・1 SP）
- [2026-09-28-14-refactor-messaging-background-edge-removal.md](../dev-docs/archived/pbi/2026-09-28-14-refactor-messaging-background-edge-removal.md)（✅ 完了 ― 2026-09-30 アーカイブ `98f5c1ff`。refactor。中立層 messaging からの background runtime 依存 4 edge と `CURRENT_PROTOCOL_VERSION` 2 経路を解消（10 に依存）。RICE 3.6・2 SP）
- [2026-09-28-15-refactor-status-message-unification.md](../dev-docs/archived/pbi/2026-09-28-15-refactor-status-message-unification.md)（✅ 完了 ― `dbfbcf9a`。refactor。status 表示 8 実装を 1 ヘルパーと単一 class 契約へ統一（collateral pin 更新 `255a4765` を含む）。RICE 3.2・1.5 SP）
- [2026-09-28-16-refactor-preview-flow-payload-typing.md](../dev-docs/archived/pbi/2026-09-28-16-refactor-preview-flow-payload-typing.md)（✅ 完了 ― `be511fc1`。refactor。popup 3 payload を wire 契約の型から直接導出（RecordMessage 削除・maskedCount 誤搬送の構造排除）。RICE 2.4・1.5 SP）
- [2026-09-28-17-refactor-render-tag-graph-extraction.md](../dev-docs/archived/pbi/2026-09-28-17-refactor-render-tag-graph-extraction.md)（✅ 完了 ― `91ec7335`。refactor。SVG クラスタグラフ描画を clusterGraphRenderer へ統合（archloop-0924 台帳から昇格）。RICE 2.0・1 SP）

### 2026-09-28 追加ラウンド アーカイブ ― ✅ 6件完了（18/19/20/21/22/23 アーカイブ済み）

- [2026-09-28-18-fix-session-store-flush-cap-stagnation-drop.md](../dev-docs/archived/pbi/2026-09-28-18-fix-session-store-flush-cap-stagnation-drop.md)（✅ 完了 ― `57dc4889`。fix。sessionStore の flush 上限を 3MiB へ引き上げ恒久滞留を断つ（ADR 受入基準を継承。実ブラウザでの `getBytesInUse()` 確認のみ手動項目として残存）。RICE 9.0・1 SP）
- [2026-09-28-19-refactor-status-message-residual-bundle.md](../dev-docs/archived/pbi/2026-09-28-19-refactor-status-message-residual-bundle.md)（✅ 完了 ― `60b0a057`。refactor。status 表示統合の残留 3 件を閉じる（stale-timer race・markup class 落ち・popup mainStatus 旧経路）。RICE 4.05・1 SP）
- [2026-09-28-20-refactor-ai-summary-cleansing-settings-delta-write.md](../dev-docs/archived/pbi/2026-09-28-20-refactor-ai-summary-cleansing-settings-delta-write.md)（✅ 完了 ― `a40fa407`。refactor。AI クレンジング設定の保存を delta-write へ変更（02 のスコープ外だった full-snapshot writer）。RICE 4.0・0.5 SP）
- [2026-09-28-21-fix-cleansing-feedback-ai-stats-persistence.md](../dev-docs/archived/pbi/2026-09-28-21-fix-cleansing-feedback-ai-stats-persistence.md)（✅ 完了 ― `ebac2955`。fix。クレンジング feedback エントリに AI 要約統計を永続化（加算的・後方互換）。RICE 3.2・1 SP）
- [2026-09-28-22-investigate-dst-ambiguous-day-end.md](../dev-docs/archived/pbi/2026-09-28-22-investigate-dst-ambiguous-day-end.md)（✅ 完了 ― `2be5a266`。investigate。DST 曖昧時刻の「日の終端」意味論を裁定し ADR に記録（後続 fix PBI 起票基準は ADR 内）。RICE 1.6・0.5 SP）
- [2026-09-28-23-refactor-svg-ns-single-source.md](../dev-docs/archived/pbi/2026-09-28-23-refactor-svg-ns-single-source.md)（✅ 完了 ― `53ff0b42`。refactor。SVG_NS を Layer 0 の単一ソースへ統合（17 の既知残留）。RICE 1.0・0.5 SP）

### 2026-09-27 PBI 27-09 アーカイブ（circuit breaker doc sync） ― ✅ 1件完了（27-09 アーカイブ済み）

- [2026-09-27-09-chore-ai-breaker-doc-sync.md](../dev-docs/archived/pbi/2026-09-27-09-chore-ai-breaker-doc-sync.md)（✅ 完了。chore。`docs/EXTERNAL_API_RELIABILITY_GUIDELINE.md` の 2 箇所を実装に同期。§5 適用基準の「将来の AI Provider 追加時に検討」を、AI Provider 連携へ cross-request breaker を導入済みの記述へ（`src/background/ai/providerBreaker.ts`・state は `chrome.storage.session` の session-scoped・既定 ON の `ai_provider_breaker_enabled` で無効化可）。§8 対応関係の `| サーキットブレーカー | 未実装 | 将来の課題 |` を実装済みへ更新。閾値・cooldown は数値を再定義せず policy SSOT（`dev-docs/archived/plans/2026-09-27-pbi15-ai-provider-circuit-breaker-policy.md` §3・§4）へリンク。`public/` 等に複製は無く tracked コピーは 1 件のみ。改訂履歴に 1 行追記。RICE 0.25・0.5 SP）

### 2026-09-27 PBI 27-08 アーカイブ（circuit breaker manual reset） ― ✅ 1件完了（27-08 アーカイブ済み）

- [2026-09-27-08-feat-ai-provider-breaker-manual-reset.md](../dev-docs/archived/pbi/2026-09-27-08-feat-ai-provider-breaker-manual-reset.md)（✅ 完了。feat。接続試験の成功時に breaker state を全消去する `clearAll()` を追加し、auth の 15 分 cooldown を待たずに API key 更新直後から回復できるように。`clearAll()` は全 provider × model をまとめて空にする 1 方式のみで、部分削除はしない。state 全体が 1 つの store key なので `mutate` と同じ単一チェーンで直列化し、store 例外は握りつぶす（fail-open・接続試験を失敗させない）。成功パスからのみ呼び、失敗時は cooldown を不変のまま据え置く（policy §7）。解除は 27-07 のゲートの裏側に置き、ゲート OFF では breaker state に read も write もしない。INFO ログは 1 行のみ・要約本文には出さない。専用ボタン・新規 storage key・新規 Chrome permission・`.then()` chain は 0 件。`applyMutation` は「遷移なし（入力オブジェクトをそのまま返す）では write しない」を採用（既存コメントの "no write needed" が初めて実態と一致し、空の状態への clearAll が真の no-op になる）。新規テスト 14 件（単体 8・統合 6）。Red/Green 検証済み。RICE 0.25・2 SP）

### 2026-09-27 PBI 27-07 アーカイブ（circuit breaker rollout gate） ― ✅ 1件完了（27-07 アーカイブ済み）

- [2026-09-27-07-feat-ai-provider-breaker-rollout-gate.md](../dev-docs/archived/pbi/2026-09-27-07-feat-ai-provider-breaker-rollout-gate.md)（✅ 完了。feat。circuit breaker をユーザー設定の kill switch で無効化できるように。`ai_provider_breaker_enabled` を追加（既定 true・既存挙動を維持）し、OFF のとき `shouldAttempt` / `cooldown` / `recordSuccess` / `recordFailure` を一度も呼ばず `suppressed` も空のままにする。ゲート判定は `RemoteAIService.generateSummary` が既に読み終えた settings snapshot 上で行い追加の storage read を持たない（`repo.getAll` の呼び出し回数 1 回で固定）。無効時の通知ログは 1 行のみ。`testConnection` / `compositionManifest` / `settingsMigration` は非変更。新規テスト 10 件（gate OFF 3・gate ON 1・testConnection 1・one-shot ログ 2・`resolveBreakerGate` 2・schema/locale 7）。設定エクスポート（1.1.0 形式）の必須キーが 1 つ増えることを CHANGELOG に記載。RICE 0.53・1.5 SP）

### 2026-09-27 マスターパスワード裁定の follow-up ― ✅ 1件完了・アーカイブ済み 🔧非機能追加

- [2026-09-27-fix-master-password-reencrypt-preserve-api-keys.md](../dev-docs/archived/pbi/2026-09-27-fix-master-password-reencrypt-preserve-api-keys.md)（✅ 完了・アーカイブ済み ― 3 SP。PBI 27 の裁定の実装。KEK を切り替える set / change / remove の 3 経路で canonical 6 フィールドを再暗号化。復号不能 1 件で解除を中止する。dashboard の直接 remove を service 経路へ置き換え、i18n キー 2 件を追加。DoD 全 13 項目 `[x]`。RICE は裁定完了後に再採点）

### 2026-09-27 PBI 27 アーカイブ ― ✅ 1件完了（27 アーカイブ済み）

- [2026-09-25-27-investigate-master-password-removal-reencrypt.md](../dev-docs/archived/pbi/2026-09-25-27-investigate-master-password-removal-reencrypt.md)（✅ 完了。investigate。ADR と実装の乖離を確認した結果、ADR が求める API キー削除は実装されておらず、set / change / remove の 3 経路すべてが KEK 切替時に再暗号化しないことを確認。**匿名 KEK への再暗号化を裁定し、ADR supersede を要と判定**。復号不能 1 件で解除を中止する順序、canonical `API_KEY_FIELDS`（6 フィールド）への一元化、UI rollback と i18n キー追加、既存 pin の更新対象を裁定し、後続 `fix`（`2026-09-27-fix-master-password-reencrypt-preserve-api-keys.md`、3 SP）へ仕様化した。RICE 0.33・3 SP）

### 2026-09-27 PBI 25 アーカイブ ― ✅ 1件完了（25 アーカイブ済み）

- [2026-09-25-25-fix-encryption-secret-wrapped-storage.md](../dev-docs/archived/pbi/2026-09-25-25-fix-encryption-secret-wrapped-storage.md)（✅ 完了。fix。`ENCRYPTION_SECRET` を専用 KEK でラップした envelope のみ `chrome.storage.local` に保存し、復号鍵を別の IndexedDB DB（`yasumaro-secret-crypto`）の non-extractable `CryptoKey` に分離。KEK 喪失時は fail closed で自動再生成しない。legacy 平文は unwrap 確認後に移行。**ロールバック無損失は one-way door として未達**と記録し、PRIVACY.md を revision date 付きで更新（同意バージョン据え置き）。RICE 0.5・3 SP）

### 2026-09-27 PBI 22 アーカイブ ― ✅ 1件完了（22 アーカイブ済み）

- [2026-09-25-22-investigate-pending-queue-poison-record.md](../dev-docs/archived/pbi/2026-09-25-22-investigate-pending-queue-poison-record.md)（✅ 完了 ― `ab97293b`。investigate。前提ドリフト 5 件を記録。**failure-index response 契約を採用**、二分探索は不採用、row error 可視化を前提工事に。後続 fix（推定 2 SP）へ引き継ぎ。RICE 0.75・2 SP）

### 2026-09-27 PBI 16 アーカイブ ― ✅ 1件完了（16 アーカイブ済み）

- [2026-09-25-16-investigate-dashboard-sqlite-ipc-roundtrip.md](../dev-docs/archived/pbi/2026-09-25-16-investigate-dashboard-sqlite-ipc-roundtrip.md)（✅ 完了 ― `b51f9475`。investigate。実経路の数え上げで 1p=2・5p=10・uninitialized=4/0 を再現。3 方式いずれも不採用（preflight 廃止は uninitialized 悪化・TTL は機構不釣り合い・同梱は contract 変更過大）。**現行維持・refactor なし**を裁定。RICE 1.33・1.5 SP）

### 2026-09-27 PBI 10 アーカイブ ― ✅ 1件完了（10 アーカイブ済み）

- [2026-09-25-10-investigate-preset-prompt-locale.md](../dev-docs/archived/pbi/2026-09-25-10-investigate-preset-prompt-locale.md)（✅ 完了 ― `329a6d86`。investigate。Default は UI locale 追従、Tagged/Bullet/Technical は JA 固定、English は英語固定を裁定。自動置換は不採用、byte-identical 時の定義使用 + 更新 affordance UI を採用。後続 feat（推定 2 SP）の仕様を確定。RICE 1.67・1.5 SP）

### 2026-09-27 PBI 28 アーカイブ ― ✅ 1件完了（28 アーカイブ済み）

- [2026-09-25-28-investigate-content-hot-path-yield.md](../dev-docs/archived/pbi/2026-09-25-28-investigate-content-hot-path-yield.md)（✅ 完了 ― `a672c997`。investigate。実 production コードを実 Chromium で計測（`bench/e2e/content-hotpath-measure.mjs`）。等倍 spa32 のみ・4x news32/spa8 以上で longtask 級。チャンク+yield は work 分割されず失敗、offscreen 残余 ~15ms。**offscreen 化を採用**と裁定。RICE 0.25・2 SP）

### 2026-09-27 PBI 23 アーカイブ ― ✅ 1件完了（23 アーカイブ済み）

- [2026-09-25-23-investigate-deprecated-alias-sunset.md](../dev-docs/archived/pbi/2026-09-25-23-investigate-deprecated-alias-sunset.md)（✅ 完了 ― `8eb8a0a4`。investigate。38 tags / 17 files / Sunset 4 の実測突合、外部互換クラスは空集合の裁定、削除候補 6 件・移行中 27 件の分類、metadata SSOT と parser 契約、guard scope 拡大仕様。後続 refactor（1 SP）の垂直 slice を確定。RICE 0.53・1.5 SP）

### 2026-09-27 PBI 27-03 アーカイブ ― ✅ 1件完了（27-03 アーカイブ済み）

- [2026-09-27-03-fix-ai-provider-circuit-breaker.md](../dev-docs/archived/pbi/2026-09-27-03-fix-ai-provider-circuit-breaker.md)（✅ 完了 ― `f4ec798f`。provider × model 単位の circuit breaker: threshold 3（auth/429 は初回）・cooldown 5 分（auth 15 分・429 は 10 分）・lazy half-open probe。入力は taxonomy kind のみ、testConnection は bypass only。session スコープ + flushImmediately、per-key 直列化、fail-open。`config.breaker` 注入（既定 disabled）。新規テスト 37 件（unit 30・integration 6・wiring 1）。RICE 1.5・3 SP）

### 2026-09-27 PBI 27-04 アーカイブ ― ✅ 1件完了（27-04 アーカイブ済み）

- [2026-09-27-04-refactor-settings-key-single-writer.md](../dev-docs/archived/pbi/2026-09-27-04-refactor-settings-key-single-writer.md)（✅ 完了 ― `61f17940`。threshold の保存・読み取りを SettingsRepository に一本化（delta write 契約）。denied_domains は専用 CAS のまま維持。raw 書き込み 0 件の static pin + settings-blob-lock 非接触の spy pin を追加。Red/Green 検証済み。RICE 1.5・1 SP）

### 2026-09-27 PBI 13・27-05 アーカイブ ― ✅ 2件完了（13・27-05 アーカイブ済み）

PBI 13（investigate）の裁定に基づく後続 fix 27-05 を実装。12 完了による解錠 → 13 裁定 → 27-05 実装の 3 段階が完結。

- [2026-09-25-13-investigate-obsidian-write-replay-idempotency.md](../dev-docs/archived/pbi/2026-09-25-13-investigate-obsidian-write-replay-idempotency.md)（✅ 完了 ― `0e5a8fd1`。investigate。markdown 確定保存 + 同一内容検出を裁定。operation ID・marker・dedupe window・409 扱いは不採用（上流 README + OpenAPI で idempotency header 未提供を一次情報確認）。後続 fix 27-05（1.5 SP）の起票仕様を確定。報告書: `dev-docs/archived/plans/2026-09-27-pbi13-obsidian-write-replay-idempotency-policy.md`。RICE 2.0・1 SP）
- [2026-09-27-05-fix-obsidian-write-replay-idempotency.md](../dev-docs/archived/pbi/2026-09-27-05-fix-obsidian-write-replay-idempotency.md)（✅ 完了 ― `cb19f6e4`。payload に完成済み markdown を保存し replay は byte-identical PUT。`insertIntoSection` に opt-in の dedupe を追加（offline replay 経路のみ有効、dashboard append は無条件挿入のまま）。新規テスト 11 件（dedupe 6・context 2・format guard 1・processor 透過 1・payload shape 更新 1）。Red/Green 検証済み。RICE 2.0・1.5 SP）

### 2026-09-27 メタ認知分析ラウンド台帳アーカイブ ― ✅ 台帳随伴アーカイブ（ラウンド完遂）

2026-09-26 メタ認知分析ラウンド（4 PBI 01-04 はすべて実装・アーカイブ済み）の採点台帳が `pbi/` に残存していたドリフトを解消。未採番候補 5 件（不採用 1 + 後続候補 4）は [2026-09-05-00-backlog-future.md](2026-09-05-00-backlog-future.md) の「2026-09-27 整理」節へ統合済み。

- [2026-09-26-00-backlog-metacognition-analytics.md](../dev-docs/archived/pbi/2026-09-26-00-backlog-metacognition-analytics.md)（採点台帳 ― RICE 採点表・提案書前提と実装の差異・ユーザー裁定・なぜなぜ分析の記録。ラウンド完遂に伴いアーカイブ）

### 2026-09-27 推奨着手順ラウンド（06 → 12 → 15 → 18 → 07）― ✅ 5件完了（アーカイブ済み）

ユーザー裁定の推奨着手順（RICE 順・依存解錠込み）で 5 PBI を実施。

- [2026-09-25-12-fix-offline-recovery-single-owner.md](../dev-docs/archived/pbi/2026-09-25-12-fix-offline-recovery-single-owner.md)（✅ 完了 ― `84d26644`・`3e3fd797`。offline ジョブと pending ページの復旧 owner を単一化: enqueue 結果を構造化情報として outcome 判定へ渡し、登録成功時は pending 不作成。終端失敗は queue 削除前に pending へ引き継ぎ + `pendingRecoveryReady` 通知 1 回。durable claim（`recoveryClaimStore`・TTL 10 分）で 3 入口 + offline processor の同時実行を 1 件に収める。テスト +26 件（outcome 4・processor 4・claim 8・fixtures 変更込み）。E2E は未実施 ― 次ラウンド。RICE 1.6・3 SP）
- [2026-09-25-15-investigate-ai-provider-circuit-breaker.md](../dev-docs/archived/pbi/2026-09-25-15-investigate-ai-provider-circuit-breaker.md)（✅ 完了 ― `e9ea49bd`。investigate。failure class matrix（auth は threshold 1・15 分、rate_limit は threshold 1・10 分、configuration/csp は無視）、parameter table（threshold 3・cooldown 5 分・probe 1・lazy half-open）、state shape（chrome.storage.session + SessionStorePort・API key 非包含）、concurrency contract（per-key 直列化 + fail-open）、testConnection bypass only。後続 fix（3 SP）は 27-03 として起票・完了（アーカイブ済み）。報告書: `dev-docs/archived/plans/2026-09-27-pbi15-ai-provider-circuit-breaker-policy.md`。RICE 1.5・3 SP）
- [2026-09-25-18-investigate-settings-key-single-writer.md](../dev-docs/archived/pbi/2026-09-25-18-investigate-settings-key-single-writer.md)（✅ 完了 ― `b42b6d60`。investigate。denied_domains は閲覧履歴と裁定し専用 CAS を canonical writer として維持（nested 統合・export 対象化はしない。存続根拠は高頻度 write の lock 域独立性）。permission_notify_threshold は SettingsRepository に reader/writer を統一（旧 raw set は廃止）。後続 refactor（2 SP → 1 SP）は 27-04 として起票・完了（アーカイブ済み）。報告書: `dev-docs/archived/plans/2026-09-27-pbi18-settings-single-writer-policy.md`。RICE 1.5・2 SP）
- [2026-09-26-06-investigate-e2e-retry-flakiness.md](../dev-docs/archived/pbi/2026-09-26-06-investigate-e2e-retry-flakiness.md)（✅ 完了 ― `78a140f4`。Playwright retry を全面廃止。全 4 プロジェクト `--retries=0` 実走 0 失敗（323 passed / 30 skipped）、既知 flaky は `--repeat-each=5 --retries=0` で 20/20 安定。trace を `retain-on-failure` へ変更。CI 実走は push 後確認。RICE 2.0・2 SP）
- [2026-09-26-07-lower-eslint-sleep-threshold.md](../dev-docs/archived/pbi/2026-09-26-07-lower-eslint-sleep-threshold.md)（✅ 完了 ― `8f782ff7`。`no-test-sleep` 閾値 20 → 1（0 は macrotask yield 許可）+ 残り 57 件・20 テストファイルの固定 sleep を文脈分類して置換（waitForMock / anchor+drain / `Promise.withResolvers` ゲート / 同期 path の削除）。並行制御は Red/Green 検証（本番一時改変）で回帰シグナル維持。各ファイル 10〜20 回連続実行で全 green。**発見事項: `--repeats=N` は本リポジトリの vitest workspace config で no-op** ― AGENTS.md の repeat gate 修正は後続作業。RICE 1.5・1.5 SP）

### 2026-09-27 依存更新ラウンド PBI 10・11 アーカイブ ― ✅ 2件完了（10・11 アーカイブ済み）

実装済みで INDEX 未反映だった 2 件を分類・アーカイブ。実装コミット（`afde6f6c`・`d6aab50c`、いずれも main マージ済み）、CHANGELOG 6.9.27 への記載追記、`npm run type-check` / `npm run lint` / `npm test` green（928 files・14,389 tests passed・21 skipped、lint 0 errors / 145 warnings = baseline）を確認の上移動。checkbox は実装実測で反映。12 はトリガー待ちのため pbi/ に維持（2026-09-27 再調査でトリガー未発火・typedoc 同時更新対象を PBI に記録済み）。

- [2026-09-26-10-fix-update-chrome-types.md](../dev-docs/archived/pbi/2026-09-26-10-fix-update-chrome-types.md)（✅ 完了 ― `afde6f6c`。`@types/chrome` 0.2.9 → 0.3.0。type-check 0 errors・`type-check:test` エラー発生箇所は更新前と完全一致（既存 278 件のみ・diff 0）・validate PASS・`release:check:deps` PASS。メジャー更新だが実測でドロップイン互換。RICE 4.0・0.25 SP・副作用🟢）
- [2026-09-26-11-fix-jsdom-selector-length-limit.md](../dev-docs/archived/pbi/2026-09-26-11-fix-jsdom-selector-length-limit.md)（✅ 完了 ― `d6aab50c`。jsdom 30.0.1 → 30.1.1。dom-selector 9.x のセレクタ長上限 2048 文字に対し、`stripBySelectors.collect()` 一点でセレクタを 2000 文字以下のチャンクに分割（引用符内・括弧内・エスケープ後のカンマはリテラル保持）。新規 chunk テスト 14 件、aiSummaryCleaner 系 32 ファイル / 932 tests 全 PASS、Red/Green 検証（チャンク無効化で 9 テスト red）済み。`patterns.test.ts` の 3 テストは chunk 経由の照合に変更。RICE 1.6・1 SP・副作用🟡軽微（実測で挙動同一を確認））

### 2026-09-27 autonomous-task-closer wave 3 ― ✅ 6件完了（05 移動漏れ修復・27-01・26-09・25-31・25-32・14 アーカイブ済み）

バッチ0（機械的修正）+ バッチ1（27-01・26-09・25-31 をファイル非重複で並列実装、25-31 は worktree 隔離）+ バッチ2（25-32 は 26-09 と表示経路・既存 parity テストが隣接するため直列実装）+ 事後分類アーカイブ（14）。5 Whys 記録は /tmp/whywhy/。統合検証: type-check PASS / lint 0 errors（145 warnings = baseline 同一）/ test 927 files・14,375 passed（21 skipped）/ build PASS / `lint:adr-links` PASS / `bench:check` PASS。詳細は各項目を参照。

- [2026-09-26-05-test-remove-fixed-sleeps.md](../dev-docs/archived/pbi/2026-09-26-05-test-remove-fixed-sleeps.md)（✅ 完了済みの移動漏れを修復 ― 5 Whys なし。DoD 全 `[x]`・実装証跡（`eslint.config.js` の `local/no-test-sleep: error`）を確認の上アーカイブへ移動し、INDEX 内の 05・08 への壊れた相対リンクを修正）
- [2026-09-27-01-fix-built-in-ai-false-disk-space-error.md](../dev-docs/archived/pbi/2026-09-27-01-fix-built-in-ai-false-disk-space-error.md)（✅ 完了 ― issue #161 / Linear DEV-93。`getBuiltInAIDiskSpace()` 冒頭に Prompt API 存在ゲート（`globalThis.LanguageModel` 未定義 → null・`declare global` は narrowing で回避）を追加し、3 表示経路を同時に修正。テストは `LanguageModel` を beforeEach で立て afterEach で復元。22 GiB 境界値・負値クランプを追加固定。対象 3 ファイル 71 tests green・`--repeats=5` 安定。なぜなぜ: 能力の有無の判定が能力的存続を前提とする推定より後ろに回っていた）
- [2026-09-26-09-fix-firefox-https-cert-guidance.md](../dev-docs/archived/pbi/2026-09-26-09-fix-firefox-https-cert-guidance.md)（✅ 完了 ― issue #160。起票時 NN 08 がアーカイブ済み 08-lint-e2e-tests と衝突していたため運用ルールどおり 09 にリネーム。`ObsidianConnectionResult` にオプショナル `failure?: FailureMetadata` を追加（AbortError→timeout・TypeError→network・文言不変）し、証明書リンクの表示条件をメッセージ部分一致から `failure.kind === 'network' && protocol === 'https'` 起点へ修正。リンク URL は hostInput 値起点（validateObsidianHost/Port でサニタイズ・無効値は既定へ降格）。Firefox 向け案内（新 i18n キー `certGuideFirefox`、ja/en parity テスト付き）。旧条件へ戻すと新規 18 テストが red になることを実証。79 files・1187 tests green。なぜなぜ: 境界が文面と構造情報を 1 本の文字列に押し込み、テストが SW の書き換え段を再現していなかった）
- [2026-09-25-31-fix-withlock-object-conflict-policy.md](../dev-docs/archived/pbi/2026-09-25-31-fix-withlock-object-conflict-policy.md)（✅ 完了 ― ADR 2026-09-26 の R1〜R5 を実装。pendingStorage の legacy migration と savedUrlRepository の quota cleanup を `withOptimisticLock` 経由へ移し、lock key への version 非 bumping な直接 set を production 0 件化（契約テストで機械検出）。permissionManager の 5 updater を非突然変異化、dead code `saveDeniedDomains` 削除、`InMemoryStoragePort` と vitest.setup.ts の storage 境界を structured clone 相当化。`storageTransaction.ts` は 1 行も変更せず既存 pin 維持。3430 tests green ×2。なぜなぜ: 契約が散文でしか表現されず、port の参照返却が違反をテストで観測不能にしていた）
- [2026-09-25-32-fix-obsidian-auth-error-wording.md](../dev-docs/archived/pbi/2026-09-25-32-fix-obsidian-auth-error-wording.md)（✅ 完了 ― PBI 11 が宣言済みだった `FAILURE_KIND_TO_ERROR_TYPE` 表を `classifyError()` の実行経路に接続。Obsidian の 401/403 が errorAuth、429 が errorRateLimit、404/5xx が errorServer を表示するようになり、network 判定が先に評価されて auth 分岐が到達不能だった問題を解消。新規 i18n キー 0 件。PBI 11 の「display と kind が独立」不変条件テストを本裁定に合わせて更新し、実 ObsidianClient → StepExecutor → createErrorResponse の統合テスト 5 件と ja/en キー parity テストを追加。utils+background 501 files・7769 tests green。なぜなぜ: サニタイズ契約がステータスを文面から消した一方で文面の外に構造化チャネルが無かった）
- [2026-09-25-14-refactor-ci-paths-filter.md](../dev-docs/archived/pbi/2026-09-25-14-refactor-ci-paths-filter.md)（✅ 完了 ― RICE 1.5・2 SP。全 25 checkbox `[x]`。実装は PR #162（merge `f19e6ccf`・コミット `a885958c`）、docs-only 実測は PR #163、統合テスト欠陥修正は PR #164。docs-only で validate/wasm-test/dod-check/build が skipped・gitleaks は実行・job-level skip は `pending` ではなく `skipped` で終端することを実 PR で観測。`main` に branch protection も ruleset も無いことを `gh api` で実測し、旧 DoD の「branch protection 設定アクセス」前提は解消済み。INDEX の「閉塞」表記は陳腐化していたため本アーカイブで解消。5 Whys なし・分類後の DoD 反映アーカイブ）

### 2026-09-26 タイミング失敗の隠蔽除去ラウンド（統合 PBI）アーカイブ ― ✅ 5件完了（05・08・01・06・07 アーカイブ済み）

- [2026-09-26-00-timing-failure-elimination-suite.md](../dev-docs/archived/pbi/2026-09-26-00-timing-failure-elimination-suite.md)（✅ 完了 ― 2026-10-03 アーカイブ。統合 PBI。構成 5 PBI（05・08・01・06・07）すべて完了・アーカイブ済み。統合 DoD 9/9 達成 ― 未達だった「CHANGELOG に『タイミング失敗隠蔽の完全除去』の記載」は 2026-10-03 裏取りで解消（見出し語そのものは無いが、6.9.26 の固定 sleep 完全排除 + `local/no-test-sleep` error 昇格、6.9.27 の E2E retry 全面廃止・57 件撤去・全ファイル 10〜20 回の反復実行で flaky 無しを確認、に記載済み）。5.5 SP across 2 sprints）

### 2026-09-26 autonomous-task-closer wave 1 ― ✅ 4件完了（02・06・07・08 アーカイブ済み）4件をファイル非重複で並列実装

RICE 順・依存グラフ・ファイル非重複で判定し、触るファイル集合が互いに交わらない 4 件を 1 つの並列ウェーブで処理した（`pbi/`+`dev-docs/ADR/` / `eslint/`+`testDir/`+`bench/` / popup+dashboard+background / `cleansingStatsView`+`panels/asyncData`）。統合検証: type-check PASS / lint 0 errors（145 warnings = baseline 同一）/ test **915 files / 14100 passed**（HEAD 比 +4 files / +44 tests）/ build PASS。`type-check:test` は 255 errors で HEAD baseline と同一（増減ゼロ）。DoD 反映漏れは 0 件（02・06・07・08 いずれも実装コミット不在の新規実装だった）。**未実施**: GitHub PR レビュー、E2E 実走（`test:e2e` は build と Chrome 起動を要する）。

- [2026-09-25-02-investigate-withlock-cas-deep-equal.md](../dev-docs/archived/pbi/2026-09-25-02-investigate-withlock-cas-deep-equal.md)（✅ 完了 ― production code 無変更の裁定記録のみ。**Contracts 強化を採用し `canonical deep-equal + value-level CAS` は不採用**。version が見逃す実在の競合は lock 迂回 2 箇所（`pendingStorage.ts` / `savedUrlRepository.ts`）だけであり、値比較を足すのではなくその 2 箇所を `withLock` へ移せば原因が消える。canonicalization コストは高頻度 write に恒久課され、`structuredClone` 非対応値で新たな失敗モードも増えるため却下。裁定を ADR `2026-09-26-withlock-object-conflict-policy.md` に記録し、後続 `fix` PBI 31 を起票。実測 call site は **15 経路**（`withOptimisticLock` 12 + 直接 `tx.withLock` 3）で PBI 本文の「14 経路」は誤りと判明し訂正。`withAtomicKeys` は version のみの別契約のため対象外。`lint:adr-links` 54 ADR PASS。RICE 8.4）
- [2026-09-25-06-refactor-ui-provider-label-ssot.md](../dev-docs/archived/pbi/2026-09-25-06-refactor-ui-provider-label-ssot.md)（✅ 完了 ― 中立テーブル `providerAllowlist` に read-only projection（`ProviderDisplayMetadata` / `deriveProviderDisplayMetadata` / `tryResolveProviderDisplayMetadata`）を新設し、UI 3 ファイル（`errorUtils` / `aiTestResultView` / `customPromptManager`）から `providerCatalog` import を除去。`providerCatalog` 側に重複していた 6 provider の `labelI18nKey` リテラルも削除し中立 row からの合成に統一（二重 SSOT を解消）。**popup バンドルが 214,191 → 193,401 bytes（−20,790 / −9.7%）に縮小し、provider strategy を含む chunk が 2 → 1 に減少**。対象 6 ファイル 170 tests green。RICE 3.0）
- [2026-09-25-07-refactor-format-bytes-ssot.md](../dev-docs/archived/pbi/2026-09-25-07-refactor-format-bytes-ssot.md)（✅ 完了 ― `formatBytes` 定義 3 つ（うち同一ファイル内の local shadow 1 つ）を撤去し、dashboard-local の SSOT `src/dashboard/byteFormat.ts` へ 6 active 経路を統合。policy は**小数 1 桁 + B/KB/MB/GB 自動切替**を正とし、4 桁有効数字版を却下（`renderFunnelChart` のラベル幅が可変になる／0 byte が `0 KB` 表記になる／GB tier が欠けていた）。unit 表は `1 MiB` リテラルを書かず 1024 派生にしたのは、cap-registry drift guard がそのリテラルを `MAX_ERROR_BODY_SIZE` と誤読し message-size allowlist を借りる必要が生じるため。SSOT ガード（重複定義 0・純モジュール）を `byteFormat-ssot.test.ts` で pin。対象 6 ファイル 79 tests green。**裁定**: PBI 本文の「依存 PBI 30 が完了している」は INDEX（30 は 06・07 の後）と反転していたため、INDEX を SSOT として採用せず 30 の後続を妨げない形で完了。RICE 3.0）
- [2026-09-26-08-lint-e2e-tests.md](../dev-docs/archived/pbi/2026-09-26-08-lint-e2e-tests.md)（✅ 完了 ― `testDir/` を `ignores` から除外して lint 対象に。新規ルール `local/no-fixed-wait`（`eslint/rules/no-fixed-wait.mjs`、`no-test-sleep` の E2E 版、閾値なし・既定 error）で `waitForTimeout` を検出。`waitForTimeout` 12 件を**条件待ち 9 件 + 理由明示の opt-out 3 件**に裁定（opt-out は ①陰性判定で待つべき条件が存在しない pii-wasm spec ②long task 計測窓そのもの ③「idle」が観測不能な反復間クールダウン。いずれも `AGENTS.md` の実時間待ち例外に該当する）。`testDir`/`bench` は型非依存設定（`testDir/tsconfig.json` が `.spec.ts` を include しないため `project` 指定は全 spec の型解決を壊す）。ルールテスト 21 件 green。RICE 1.0）

### 2026-09-26 autonomous-task-closer wave 2 ― ✅ 6件完了（11・17・19・21・26-01・26-08 をアーカイブ、PBI 14 は wave 3 で完了・アーカイブ済み）

wave 1 に続き、RICE 順・依存グラフ・ファイル非重複で 3 件を並列実装し、docs 2 件は直接完了させた。**Playwright を実走** して初めて低成本で検出できる回帰を 1 件摘出した。統合検証: type-check PASS / lint 0 errors（145 warnings = baseline）/ **920 files・14245 tests passed**（21 skipped）/ build PASS / `type-check:test` 255 = HEAD baseline / `lint:adr-links` 55 ADR / `lint:layers-docs` 同期 / version 6.9.26 一致。

- [2026-09-26-08-lint-e2e-tests.md](../dev-docs/archived/pbi/2026-09-26-08-lint-e2e-tests.md)（✅ 完了・**実走で回帰を 1 件検出**。`local/no-fixed-wait` を新設し `testDir/` を ignores から除外。`waitForTimeout` 12 件は条件待ち 9 件＋理由明示 opt-out 3 件。ただし lint と型検査だけでは置換の正しさは証明されず、Playwright 実走の結果 `content-script-recording.spec.ts:148` が失敗した。陰性判定「stay < 5s」の窓を 2.0s から 2.5s へ押す変更は閾値の境へ近づけるだけで意味を持たず、直前のステップですでに条件が成立しているため、そこを待った直後に判定する形へ戻した（`24e3e28f`）。`--repeat-each=5 --retries=0` で 25 件全通過。`bench:e2e` 3 passed で `autosave-latency` の mark 到位を実測。**残存**: pii-wasm spec の opt-out 1 件は `test.skip` により実走未検証。RICE 1.0）
- [2026-09-25-11-refactor-structured-failure-taxonomy.md](../dev-docs/archived/pbi/2026-09-25-11-refactor-structured-failure-taxonomy.md)（✅ 完了・**表示文言の 4 変化を統合で阻止**。retry 判断が `errorMessage(error).toLowerCase()` の 9 語一致で、Obsidian の 401/403 が「connection」を含む文言のために auth と誤認され offline queue に入っていた。`src/utils/failureTaxonomy.ts`（Layer 0）に 7 kind の SSOT を新設。実装当初から `classifyError()` を kind 起点に配線の影響を検査し、**Obsidian の 401/403・404・429・5xx の 4 つの表示が変わる**ことを確認。導入前の表示キーはメッセージ文面に依存していたため静的な kind→ErrorType 表で parity を再現できず、表示経路を kind から切り離した（`classifyError(with kind) === classifyError(without kind)` を 7 kind × 7 メッセージで固定）。文言修正は PBI 32 として分離。秘密情報非混入は実 API キー入り Error で固定。RICE 1.6）
- [2026-09-25-17-fix-settings-migration-completion-state.md](../dev-docs/archived/pbi/2026-09-25-17-fix-settings-migration-completion-state.md)（✅ 完了・データ損失唯一の優先項目。完了フラグが truthy だけ、**かつバックアップ作成と legacy key 削除より先に書かれていた**ため、中断時に完了だけ立ち移行が永久に再実行されなかった。`SETTINGS_MIGRATION_SCHEMA_VERSION = 2` と `pending → backed_up → legacy_removed → completed` の単調増加 stage を導入し、完了記録を最後の 1 回-only に移した。legacy key 分類を `!key.includes('_version')` 文字列マッチから `StorageKeys` 実値判定へ変更（`gemini_api_version` が誤って legacy 扱いされていた）。削除直前に値と CAS generation を取り直し、動いていれば追従してやり直す。新規 31 tests で順序逆転・各中断段階・boolean true の非破壊修復を固定。**PBI 18 へ引き継ぎ**: `privacy_consent*` と `recording_triggers` 系は raw 直読みなのに nested へ移され raw が削除される同種のベクタが残る。RICE 1.2）
- [2026-09-25-21-doc-ssrf-threat-model-residual-risk.md](../dev-docs/archived/pbi/2026-09-25-21-doc-ssrf-threat-model-residual-risk.md)（✅ 完了・docs only。Security Review Guide に SSRF ガードの検査範囲・4 入口・緩和策・DNS rebinding の残存リスク・MV3 の制約・受容者を記載。**着手時に PBI 本文と実装の食い違いを 1 件発見**: 本文は「4 入口すべてが redirect 先を再検証」と読めるが、`FETCH_URL` は `redirect: 'error'` を使い per-hop 再検証の `fetchWithRedirectGuard` はこの経路で未使用。入口ごとの差を表に明記。RICE 0.8）
- [2026-09-25-19-doc-docs-catalog-accessibility-i18n.md](../dev-docs/archived/pbi/2026-09-25-19-doc-docs-catalog-accessibility-i18n.md)（✅ 完了・docs only。guides と i18n guide を README 日英 2 リスト（4 links）と Pages カタログ（2 cards、25→27）へ掲載。**PBI の 2 条件が実コードで両立せず裁定**: 「description も日英併記」vs「既存構造に合わせる」。既存 25 card の description は全件日本語のみで、CSS に `.card .d small` が無く `<small>` を入れても block にならず崩れるため既存形を優先し、**逸脱を DoD に未充足として明記**（推測で `[x]` にしていない）。RICE 1.0）
- [2026-09-26-01-test-eslint-rule-tester-repeats.md](../dev-docs/archived/pbi/2026-09-26-01-test-eslint-rule-tester-repeats.md)（✅ 完了。`eslint/__tests__` の 7 ファイルが `--repeats` で全滅していた。原因は既存 PBI の「Mock リセット不足」ではなく、**RuleTester が重複ケース用 `Set` を describe 本体で生成する**こと（`rule-tester.js:1907-1909`）。共有ラッパー `createRepeatSafeRuleTester` で describe 本体をキャッシュし `beforeEach` で呼び直す方式を採用（起票時の「解けない見込み高い」という前提は PoC で棄却）。却下 2 方式の理由と実測は ADR に記録。ルールのケースは 107 で増減なし（+5 が回帰固定）。`--repeats=20` が 4 回連続で全通過。`testPartition.ts` の `NEEDS_ISOLATION` に追加。RICE ―）

### 2026-09-25 残債ラウンド ― ✅ PBI 24 完了（アーカイブ済み）UX 裁定のみ・production code 無変更

裁定により PBI 2026-09-26-03（遷移記録基盤）の `privacyConsent.ts` 競合が解消した。
裁定の内訳と後続 PBI 分割（S-1 dashboard re-consent 入口 / S-2 denial counter reset / S-3 外部バックアップ境界の説明）はアーカイブ済み PBI の裁定結果節を参照。

- [2026-09-25-24-investigate-privacy-reconsent-ux.md](../dev-docs/archived/pbi/2026-09-25-24-investigate-privacy-reconsent-ux.md)（✅ 完了 ― 裁定記録のみ（production code 無変更）。裁定4件: ①再同意入口は dashboard の Privacy 画面（decline 後の案内が指す「設定画面」と一致し実在の導線になる。popup の常時バナーは 30 日抑制と衝突するため不採用）②明示操作は 30 日抑制を bypass するが、自動表示の抑制状態は書き換えない ③withdraw 後も履歴保持を許し、同意撤回と履歴削除を分離する ④バックアップからの履歴復元は促さない。`privacy_consent` は restore allowlist に無く、復元は同意済み状態にしない。`reconsentConsent()` は新設せず既存 API を組み合わせる。denial counter reset は `acceptConsent()` 冒頭の1行で、`resetConsentDeniedCount()` は既に存在するため後続 `fix` S-2（0.5 SP）へ切り出し。裁定により **PBI 2026-09-26-03 の `privacyConsent.ts` 競合が解消**（03 は `withdrawPrivacyConsent()` 直後、S-1 は dashboard panel、S-2 は `acceptConsent()` 冒頭で同一行を触らない））

### 2026-09-26 メタ認知分析ラウンド バッチ4 ― ✅ PBI 04 完了（提案2 全体・アーカイブ済み）

提案2の最後の部分。記録経路は変えず、02 のセッションと 03 の遷移記録の
2 列から「線」を復元します。これで 2026-09-26 メタ認知分析ラウンドは
4 PBI すべて実装済みです（提案1 は採点時に不採用）。RICE 0.67・3 SP。

- [2026-09-26-04-feat-session-path-tree-search-to-goal.md](../dev-docs/archived/pbi/2026-09-26-04-feat-session-path-tree-search-to-goal.md)（✅ 完了 ― コミット `e8b9649e`。`sessionPathAggregate.ts` の純関数 3 つ: `hasNavTrail`（遷移記録の有無で描画を選ぶ）、`buildSessionTree`（親の判定は「同じセッション内で自分より前にあり流入元が自分の URL と一致する記録のうち最も新しいもの」。両側を `normalizeNavUrl` で正規化し、親は必ず前の記録なので循環しない）、`computeSearchToGoal`（検索エンジン始まりのセッションを最終ページのタグで集計、2 セッション未満は除外、タグなしは `(untagged)` として集計から落とさない、平均ページ数は小数1桁・平均分は整数）。遷移記録が有効なら展開部は入れ子の `<ul>`、冒頭の検索語は木の上に1行だけ（先頭ノードの行側は抑制して二重表示を回避）。オフなら従来どおり平坦な一覧。同意の読み込みは `Promise.all` で並列化し、読み込み失敗は false 扱いにしてパネル全体を落とさない。集計対象は表示中のセッション（最大100件）。ガイド（ja/en）に解決ページの定義・指標の限界・有効化手順を記載。新規テスト 28 件で validate 14,012 green / build PASS。**未実施**: Chrome 実機での手動確認、コードレビュー）

### 2026-09-26 メタ認知分析ラウンド バッチ3 ― ✅ PBI 03 実装完了（アーカイブ済み・一部 DoD 未実施）

提案2のうち「遷移記録の基盤」。記録するデータ自体が増える変更（新規データ種別2列）のため、
DoD の手動確認とセキュリティレビューは未実施のまま残す。RICE 0.32・5 SP。

- [2026-09-26-03-feat-navigation-trail-recording.md](../dev-docs/archived/pbi/2026-09-26-03-feat-navigation-trail-recording.md)（✅ 実装完了 ― コミット `4d2c60c7`。`nav_source_url` / `search_query` の 2 列を SQLite に追加（SCHEMA_SQL・COLUMN_NAMES・MIGRATION_COLUMNS・rowCodec の coerceCell・browsingLogCodec・migrationBackup の LEGACY_MISSING_COLUMNS・opfsRecovery）。機能別同意 `nav_trail_consent`（端末固有・DEFAULT_SETTINGS と restore allowlist の外側）。`navTrailTracker` は `chrome.storage.session` + Mutex でタブ単位の流入元を追跡し、シークレットタブは追跡しない。同意 OFF・撤回時は追跡状態を破棄し、撤回時は nav_trail も自動で無効化。2 列は UPDATE 不可・再生成対象外。`check-privacy.mjs` は「同意バージョン」と照合（`PRIVACY_POLICY_VERSION` は `2026-09-08` のまま据え置き）。`public/PRIVACY.md` と `docs/PRIVACY.md` はバイト一致。i18n 8 キー（ja/en）。新規テスト 53 件で validate 13,984 green / build PASS / release:check privacy・e2e PASS。**未実施**: Chrome 実機での手動確認（検索 → 記事 → セッション表示）、`SECURITY_REVIEW_GUIDE` によるセキュリティレビュー）

### 2026-09-26 メタ認知分析ラウンド バッチ2 ― ✅ PBI 02 完了（アーカイブ済み）

提案2のうち「既存データで作れる部分」。01 の `NameCount` を再利用し、記録を
時刻の近いまとまり（セッション）へ分解します。03・04 の表示先になります。RICE 0.75・2 SP。

- [2026-09-26-02-feat-research-session-grouping.md](../dev-docs/archived/pbi/2026-09-26-02-feat-research-session-grouping.md)（✅ 完了 ― コミット `0ce3819a`。区切り 5/15/30/60 分（既定 30）で記録をまとめ、`<details>` で開始日時・ページ数・分数・上位タグ（タグ OFF なら上位ドメイン）を提示。区切り変更は手元データの再集計のみで再取得なし、期間変更のみ取り直す。分割は「設定値より大きいとき」で等しい場合は同一セッション。単独ページは件数として分離。集計は純関数 `researchSessionAggregate.ts`。上限 10000 行・表示 100 セッション。i18n 13 キー（ja/en）。新規テスト 23 件で validate 13,931 green / build PASS。コードレビューは未実施）

### 2026-09-26 メタ認知分析ラウンド バッチ1 ― ✅ PBI 01 完了（アーカイブ済み）

提案3（ループ課題・タイムカプセル）と 09-24 台帳の「再訪分析」を統合した PBI。
`fetchAllPeriodRows` と `NameCount` をここに新設し、02 が再利用します。RICE 1.60・3 SP。

- [2026-09-26-01-feat-revisit-loop-time-capsule.md](../dev-docs/archived/pbi/2026-09-26-01-feat-revisit-loop-time-capsule.md)（✅ 完了 ― コミット `da98b1c9`。4区分（ループ / 再訪ランキング / 休眠テーマ / 52週前の週）を1パネルで提示し、`## key` + `- YYYY-MM-DD [title](url)` 形式への Markdown コピーを提供。`domainAnalysisPanel` のローカル `fetchAllRows` を `fetchPeriodRows.ts` の `fetchAllPeriodRows` へ移設して keyset ページングを共通化（ページサイズは `QUERY_CAPS.plain` 参照で drift 不能）。集計は純関数 `revisitInsightsAggregate.ts`、閾値は `REVISIT_CONFIG` に集約。i18n 30 キー（ja/en）。新規テスト 33 件（集計 17・lifecycle 9・ページング 7）で validate 13,908 green / build PASS。コードレビューは未実施）

### 2026-09-25 Checking Team 残債ラウンド ― ✅ 7件完了（01・03・04・05・08・09・20 アーカイブ済み）

autonomous-task-closer による回収。01/03/04/05/08/09 は実装コミット・DoD チェックボックス・`npm run validate`（13,875 tests green）を実測確認した上でアーカイブした新規実装不要の DoD 反映漏れ。20 は未着手だったため ADR を作成して実装した。

- [2026-09-25-01-fix-transport-replay-safety.md](../dev-docs/archived/pbi/2026-09-25-01-fix-transport-replay-safety.md)（✅ 完了 ― `c12cacde` + レビュー対応 `4b6d75ab`。retry-safe 18 / retry-unsafe 14 の最終裁定、insert 系は fail-closed へ撤回、判定源も一本化。DoD 18/18 `[x]` 確認済み。RICE 20.0）
- [2026-09-25-03-refactor-previewonly-flag-cleanup.md](../dev-docs/archived/pbi/2026-09-25-03-refactor-previewonly-flag-cleanup.md)（✅ 完了 ― `6044e984`。`RecordOptions` から `previewOnly` を削除し `RecordingOrchestrator` の `data.previewOnly` 単一判定へ。DoD 18/18 `[x]` 確認済み。RICE 8.0）
- [2026-09-25-04-fix-obsidian-get-retry.md](../dev-docs/archived/pbi/2026-09-25-04-fix-obsidian-get-retry.md)（✅ 完了 ― `b0c3d570`。接続確認 GET のみ 500/502/503/504 ＋ network/timeout を対象に最大 3 回の指数バックオフ（`obsidianClient.ts` の retryableStatusCodes）。書き込み経路は対象外。DoD 23/23 `[x]` 確認済み。RICE 4.0）
- [2026-09-25-05-fix-trustchecker-legacy-dead-code.md](../dev-docs/archived/pbi/2026-09-25-05-fix-trustchecker-legacy-dead-code.md)（✅ 完了 ― `b9ee19cc`。trust 設定のレガシー storage 経路を Trust DB に一本化。`src/` 内のレガシー trustchecker 参照 0 件を確認。DoD 21/21 `[x]` 確認済み。RICE 3.0）
- [2026-09-25-08-doc-trust-record-policy-correction.md](../dev-docs/archived/pbi/2026-09-25-08-doc-trust-record-policy-correction.md)（✅ 完了 ― `1a121c74`。ガイド（日英）に記録可否の列を追加し、blog の誤記述と production が生成しない fixture を是正。DoD 19/19 `[x]` 確認済み。RICE 2.0）
- [2026-09-25-09-fix-popup-untranslated-title-token.md](../dev-docs/archived/pbi/2026-09-25-09-fix-popup-untranslated-title-token.md)（✅ 完了 ― `13721302`。`title="Browse History"` と `stroke="#2E7D32"` の raw 属性が 0 件であることを grep 確認、`aria-label` は維持。DoD 17/17 `[x]` 確認済み。RICE 2.0）
- [2026-09-25-20-doc-messaging-layer-decision-record.md](../dev-docs/archived/pbi/2026-09-25-20-doc-messaging-layer-decision-record.md)（✅ 完了 ― ADR `2026-09-25-messaging-background-reverse-dependency.md` を新設し「逆依存を許容・現状維持」の判断と再検討トリガー3項目を記録。実コード無変更。ADR README の一覧が 2026-08-12 で止まっていたドリフトも併せて回復（未掲載7件を追記）。整合3テスト 97 green。RICE 1.0）

### 2026-09-24 arch-delivery-loop ラウンド バッチ6-7 ― ✅ 2件完了（15・16 アーカイブ済み）RICE順: 15 → 16（直列）

arch-delivery-loop による実装。直列チェーン完結（09-16 全8件）。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-15-refactor-max-query-rows-ssot.md（✅ 完了 ― `b9a1e8ef`。computeLimits に MAX_QUERY_ROWS = QUERY_CAPS.plain（参照派生）・limits-drift pin 追加・3パネルのローカル宣言削除。77 tests 対象 green。RICE 6.0）
- 2026-09-24-16-refactor-i18n-msg-helper.md（✅ 完了 ― `b9a1e8ef`。getMessageWithSubstitutions を utils/i18n に新設・6パネルのローカル msg 削除・PBI 14 由来の lastFetchCapped デッドフラグを削除。全パネル 707 tests green。RICE 6.0）

### 2026-09-24 arch-delivery-loop ラウンド バッチ4-5 ― ✅ 2件完了（13・14 アーカイブ済み）RICE順: 13 → 14（直列）

arch-delivery-loop による実装。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-13-refactor-navigate-to-history-helper.md（✅ 完了 ― `8d365e68`。navigateToHistory ヘルパー新設（4ケーステスト付き）・6パネル置換。tagsPanel は挙動保存のため現状維持（記録済み逸脱）。130 tests 対象 green。RICE 7.0）
- 2026-09-24-14-refactor-panel-notices.md（✅ 完了 ― `8d365e68`。PanelNotices 新設（empty/error 統一・fetchScoped・resetForReaggregate）・8パネル移行・失敗ポリシー一本化（新 i18n キー3種）。158 tests 対象 green。RICE 6.4）

### 2026-09-24 arch-delivery-loop ラウンド バッチ2-3 ― ✅ 2件完了（10・11 アーカイブ済み）RICE順: 10 → 11（直列）

arch-delivery-loop による実装。直列チェーン先頭の2件（同一パネルファイル群のため直列）。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-10-refactor-fetch-period-rows.md（✅ 完了 ― `06b5a597`。fetchPeriodRows 新設（{rows,total,capped}・throw 統一・pickDefined でキー省略を一元化）・8ラッパー削除（参照ゼロ）・tagCluster にエラー状態。146 tests 対象 green。RICE 10.7）
- 2026-09-24-11-refactor-period-filter-contract.md（✅ 完了 ― `06b5a597`。構築中 emit 廃止・getRange() 単一ソース化・filterReady×3 削除・二重同期×7 解消・labelKeys 注入。141 tests 対象 green。RICE 9.3）

### 2026-09-24 arch-delivery-loop ラウンド バッチ1 ― ✅ 2件完了（09・12 アーカイブ済み）RICE順: 09, 12（並列）

arch-delivery-loop による実装。バッチ1 = 09（リテラル SSOT）+ 12（i18n ゲート）の依存なし並列。validate ゲート PASS（13,799 tests）。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-09-refactor-summary-fallback-ssot.md（✅ 完了 ― `6521cdb9`。utils/summaryFallback.ts（Layer 0）に SSOT 化・背景4箇所+dashboard の import 化・LAYERS.md 規約追記・lint:layers-docs green。174 tests 対象 green。RICE 20.0）
- 2026-09-24-12-test-i18n-panel-catalog-gates.md（✅ 完了 ― `6521cdb9`。実 locale の parity テストを新設、サイドバー i18n キー assert、PANEL_CATALOG 側カウント literal 削除。実 drift（historyDeleteSelectedSuccess_one/_other の ja 欠落）を検出修正。tagClusterTab は既存のため追加不要と検証。RICE 8.0）

### 2026-09-24 分析機能強化ラウンド バッチ6 ― ✅ PBI 07 ユーザー確認完了・アーカイブ（ラウンド完遂）

STEP 0 の実データ手動プローブをユーザー確認（実データで抽出品質に問題なし・ストップワード/最小長閾値の調整不要）で完了し、07 をアーカイブ。これで分析機能強化ラウンド全8件が完遂。台帳（analysis-features）は台帳送り5案を保持して live 維持。

- 2026-09-24-07-feat-word-cluster.md（✅ 完了 ― `d80a5f8b`・69 tests 対象 green。ユーザー検証 1 項目は 2026-09-24 に解消。RICE 1.33・3 SP）

### 2026-09-24 分析機能強化ラウンド バッチ5 ― ✅ 1件完了（08 アーカイブ済み）RICE順: 08

autonomous-task-closer による実装。バッチ5 = 08（タグクラスタ時間変化比較・最複雑候補）単独。なぜなぜ分析は /tmp/whywhy/（pbi-08-tag-cluster-time-slider）。統合検証: type-check PASS / lint 0 errors / test 13,784 green / build PASS。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-08-feat-tag-cluster-time-slider.md（✅ 完了 ― `c6bf8e00`。2時点指定（date input×2+明示 Compare）で前半/後半を side-by-side 2×SVG 表示＋diff 4 区画。FNV-1a 安定配色（両テーマ 4.5:1 超をテスト担保）・union ソート順安定配置・loadSeq 世代ガード・行 cap 通知×2・aria-live 完了サマリー（PBI 04 延期分を本 PBI で実装）。アニメーションはユーザー確定どおりスコープ外。71 tests 対象 green。RICE 0.20）

### 2026-09-24 分析機能強化ラウンド バッチ4 ― ✅ PBI 07 実装完了（残りのユーザー検証 1 項目はバッチ6で解消・アーカイブ済み）

autonomous-task-closer による実装。バッチ4 = 07（ワードクラスタ）単独。実装・自動テストは完了（`d80a5f8b`・69 tests 対象 green・統合側で行 cap 通知の BDD ギャップを検出修正）。STEP 0 の実データ手動プローブはバッチ4時点ではユーザーの実 DB が必要なため未達だったが、バッチ6 でユーザー確認（実データで抽出品質に問題なし）を受けて解消し、07 をアーカイブ済み。なぜなぜ分析は /tmp/whywhy/（pbi-07-word-cluster）。統合検証: type-check PASS / lint 0 errors / test 13,747 green / build PASS。

### 2026-09-24 分析機能強化ラウンド バッチ3 ― ✅ 2件完了（05-06 アーカイブ済み）RICE順: 05 → 06

autonomous-task-closer による実装。バッチ3 = 05（タグ頻度の期間推移）→ 06（タグ共起ペア表）の直列実装。なぜなぜ分析は /tmp/whywhy/（pbi-05-tag-frequency-timeline・pbi-06-tag-cooccurrence-table）。統合検証: type-check PASS / lint 0 errors / test 13,694 green / build PASS。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-05-feat-tag-frequency-timeline.md（✅ 完了 ― `5ae1773e`。手描き SVG 積み上げ推移・日曜開始週（暦日演算で DST ズレ回避）・端数週1バケット・other 分離・数値テーブル。62 tests 対象 green。RICE 2.40）
- 2026-09-24-06-feat-tag-cooccurrence-table.md（✅ 完了 ― `5ae1773e`。既存 edges 再利用の top 20 表・ノード select 方式のタグフィルタ・空状態3区分。78 tests 対象 green。RICE 2.40）

### 2026-09-24 分析機能強化ラウンド バッチ2 ― ✅ 2件完了（03-04 アーカイブ済み）RICE順: 03 → 04

autonomous-task-closer による実装。バッチ2 = 03（ドメイン分析）→ 04（期間指定タグクラスタ・PBI 08 の計算基盤）の直列実装。なぜなぜ分析は /tmp/whywhy/（pbi-03-domain-analysis・pbi-04-period-tag-cluster）。統合検証: type-check PASS / lint 0 errors / test 13,637 green / build PASS。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-03-feat-domain-analysis.md（✅ 完了 ― `b39209af`。ドメイン/URL別 top N・batched pagination（50k cap+truncation 通知）・(unknown) バケット・ドメイン行は searchDomain 遷移。52 tests 新規。RICE 3.00）
- 2026-09-24-04-feat-period-tag-cluster.md（✅ 完了 ― `b39209af`。tagClusterPanel に共有 periodFilter 埋め込み・デフォルト全期間で後方互換・loadSeq 世代ガード。既存テスト無変更で green。51 tests 対象 green。RICE 2.40。PBI 08 前提が整備済み）

### 2026-09-24 分析機能強化ラウンド バッチ1 ― ✅ 2件完了（01-02 アーカイブ済み）RICE順: 01 → 02

autonomous-task-closer による実装。バッチ1 = 01（ヒートマップ）→ 02（閲覧時間分析＋共有期間フィルタ部品新設）の直列実装（パネル配線ファイル重複のため並列化は見送り）。なぜなぜ分析は /tmp/whywhy/（pbi-01-heatmap・pbi-02-visit-duration）。統合検証: type-check PASS / lint 0 errors / test 13,610 green / build PASS。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-24-01-feat-time-heatmap.md（✅ 完了 ― `1455e34a`。曜日7×時間帯24ヒートマップ・直近12ヶ月固定・数値テーブル併記。29 tests 新規。RICE 4.00）
- 2026-09-24-02-feat-visit-duration-analysis.md（✅ 完了 ― `1455e34a`。ドメイン/タグ別滞在時間ランキング・未計測率表示。共有部品 `src/dashboard/components/periodFilter.ts` 新設（03-08 が再利用）。56 tests 新規。RICE 3.20。実データの `visit_duration` は現行記録経路で常に null のため未計測率100%表示が既定挙動）

### 2026-09-24 arch-delivery-loop 台帳消化 ― ✅ 4件完了（DoD反映漏れをアーカイブ）

実装・コミット済みだが DoD チェックボックス反映とアーカイブが漏れていた4件（2026-09-20-17 は `ddfa6d4f` で既にアーカイブ済みと判明、`pbi/` 側の重複コピーを削除）。再検証してから DoD を `[x]` 化。

- 2026-09-22-04-feat-ai-summary-regenerate.md（✅ 完了 ― `5580e994`/v6.9.16。履歴ヘッダーから手動再生成 + 緩和3択select、同一行 UPDATE。`npm run validate` 13,563 テスト緑 + regenerate 関連36テストで再検証。RICE 0.96）
- 2026-09-22-05-feat-extraction-overcut-guards.md（✅ 完了 ― `5580e994`/v6.9.16。過剰削減ガードを①候補選択・②Content Cleansing へ横展開。qa.smbc 実サイト手動確認は v6.9.16 実運用実績により実施済み扱い（ユーザー確認 2026-09-24）。RICE 1.75）
- 2026-09-20-21-feat-tag-cooccur-panel-wiring.md（✅ 完了 ― コミット 395d0896。tagClusterPanel をハイブリッド配線、STAGED解除。目視確認・PRレビューは本番利用実績により実施済み扱い（ユーザー確認 2026-09-24）。RICE 16.0）
- 2026-09-20-22-chore-tag-cooccur-ci-gate.md（✅ 完了 ― コミット 05e65cb5、後続の crates.json SSOT化（26011549 等）で tag-cooccur が cache-paths/parity-args/cmp check に完全統合されていることをテスト26件で確認（ユーザー確認 2026-09-24）。RICE 12.0）

### 2026-09-23 arch-delivery-loop 第3ラウンド（archloop-0923c）― ✅ 5件完了（11-15 アーカイブ済み）RICE順: 11 → 12 → 13 → 14 → 15

Phase 0 診断（HTML レポート: `$TMPDIR/architecture-review-20260923-0907.html`、6候補・前回除外済み項目は再掲なし）→ Phase 1 RICE スコアリングの残存手配線刈りラウンド。RICE 降順・依存なしで1件ずつ直列実装。採点の詳細と未採用候補（Retry-policy は live 台帳へ）は [2026-09-23-00-backlog-archloop-0923c.md](../dev-docs/archived/pbi/2026-09-23-00-backlog-archloop-0923c.md)。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-23-11-refactor-remove-deprecated-hmac-twins.md（✅ 完了 ― 生産 importer 0 を確認して双子削除。4 テストは HmacSigner へ 1:1 移行。3c11b96a・RICE 25.0）
- 2026-09-23-12-refactor-bytestats-forwarding-adapter.md（✅ 完了 ― `pickRecordDiagnostics` を builder に所有、4 箇所を spread 1 行に。SAVE maskedCount 除外は構造的に維持、`ByteStatsPayload` に `cleansedReason?` を追加。9a81b798・RICE 16.0）
- 2026-09-23-13-refactor-maintain-wire-table.md（✅ 完了 ― maintain 7 行を表に移し switch を約 10 行 dispatch に。両方向同期 assert＋decode 必須化で query/mutate と同水準。f42e32b4・RICE 12.8）
- 2026-09-23-14-refactor-popup-tab-seam.md（✅ 完了 ― tabUtils に 4 Adapter、素クエリ 2 箇所・独自パース 1 箇所・store 重複読みを寄せる。生産クエリは 1 箇所のみ、null 振る舞いは pin。e415c52d・RICE 6.4）
- 2026-09-23-15-refactor-preset-repository-migration.md（✅ 完了 ― presetSettingsAdapter 新設、素接触 0 を grep 確認、read は blob→旧キー fallback。ef3a1068・RICE 4.0）

### 2026-09-23 arch-delivery-loop 第2ラウンド（archloop-0923b）― ✅ 5件完了（06-10 アーカイブ済み）RICE順: 06 → 07 → 08 → 09 → 10

Phase 0 診断（HTML レポート: `$TMPDIR/architecture-review-20260923-0710.html`、7候補・前回除外済み項目は再掲なし）→ Phase 1 RICE スコアリングの録画 path 深層化ラウンド。RICE 降順・依存なしで1件ずつ直列実装。採点の詳細と未採用候補（CleansingRuleView・KeyDerivation は live 台帳へ）は [2026-09-23-00-backlog-archloop-0923b.md](../dev-docs/archived/pbi/2026-09-23-00-backlog-archloop-0923b.md)。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-23-06-refactor-remove-tabutils-isrecordable-shim.md（✅ 完了 ― 生産 importer 0 を確認して shim 削除。gate-table テストが 5 ケースを全カバー。7bd047f8・RICE 15.0）
- 2026-09-23-07-refactor-save-phase-module.md（✅ 完了 ― `savePhase.save()` 唯一 Seam、retry 投影は手書き集合と完全一致、closure 注入廃止・sqlite 欠如 skip を明示化。5dbceddc・RICE 12.8）
- 2026-09-23-08-refactor-visit-gating-module.md（✅ 完了 ― `evaluate(state, now)` 寿命一元化、kernel 533→370 行、scheduler 分離。pre-init・E2E 形状・scroll 分割は不変。9fe5a9ae・RICE 10.7）
- 2026-09-23-09-refactor-extraction-report-module.md（✅ 完了 ― `extract(config) → { content, report }`、hot path バイト同一、whitelist path も report 統一。pageContentPipeline の移行は次回対象。8cbcc739・RICE 8.0）
- 2026-09-23-10-refactor-trust-lookup-module.md（✅ 完了 ― `lookup`/`decideAlert` 単一 async Seam、sync 双子は生産呼び出し 0 のため廃止、legacy 分岐は test-only 化。88f45e92・RICE 6.0）

### 2026-09-23 arch-delivery-loop ラウンド（archloop-0923）― ✅ 5件完了（01-05 アーカイブ済み）RICE順: 01 → 02 → 03 → 04 → 05

Phase 0 診断（HTML レポート: `$TMPDIR/architecture-review-20260923-0405.html`、7候補）→ Phase 1 RICE スコアリングのコードベース深層化ラウンド。RICE 降順・依存なしで1件ずつ直列実装。採点の詳細と未採用候補（06 ProviderSlotRunner・07 queryPlan 圧縮は live 台帳へ）は [2026-09-23-00-backlog-archloop-0923.md](../dev-docs/archived/pbi/2026-09-23-00-backlog-archloop-0923.md)。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-23-01-refactor-history-diagnostics-deep-module.md（✅ 完了 ― 診断表示を `renderEntryDiagnostics` / `renderCleansingBar` の深い Module に統合、View 1169→1012 行、15 fixture characterization で全 30 ブランチバイト等価。Panel 側に複製表は実在せず単一所有のみ。5d7159e9・RICE 24.0）
- 2026-09-23-02-refactor-sqlite-client-deep-seam.md（✅ 完了 ― 三重 runner を表駆動単一 runner に統合、`sqliteClient.call(op, payload)` 1 本化、30 named op は互換エイリアス、export/import 2 呼び出し側を移行、decode 所有を wire-table 側へ。駆動行の retry 明示あり。69f7d2c5・RICE 17.1）
- 2026-09-23-03-refactor-settings-form-descriptor-table.md（✅ 完了 ― fieldDescriptor.ts SSOT、token 範囲を `validateMaxTokens` に一本化（gemini 8192 等の provider 別上限が UI にも反映）、trustSettings を lazy init 化して DOM なし import を pin。d9b7cab7・RICE 11.2）
- 2026-09-23-04-refactor-wasm-hybrid-policy-adapters.md（✅ 完了 ― `runHybrid` 汎用 interface、4 ハイブリッドを政策 Adapter 行に。parity 戦略・フォールバック語義・しきい値・warn 文言は不変。bf765e98・RICE 8.0）
- 2026-09-23-05-refactor-recording-gate-table.md（✅ 完了 ― 中立層 recordingGateTable.ts に precedence 1 表、`evaluateGates` 唯一 Seam、5 step は Adapter、popup を中立表に統一、content は row・述語を共有（合流は follow-up）。0533fc21・RICE 7.5）

### 2026-09-23 autonomous-task-closer ― VulnHunt 監査修正 ― ✅ 5件完了（06-10 アーカイブ済み）RICE順: 06 → 07 → 08 → 09 → 10

2026-09-22 に採点済みだった VulnHunt 監査修正 6 PBI のうち着手可能な 5 件（06-10）を実装。バッチ1 = 06/08/09/10 の4件をファイル非重複で並列実装 → バッチ2 = 07 を直列実装（06 と 07 が `cspValidator.ts` を共有するため）。11 は監視契約として live 残置。なぜなぜ分析は /tmp/whywhy/（vuln-001〜006）。各バッチ統合後の検証: type-check PASS / lint 0 errors / test 13,358 passed（+149）/ build PASS。GitHub PR レビューが残（ユーザー作業）。

- 2026-09-22-06-fix-obsidian-host-credential-pairing.md（✅ 完了 ― 上書き host × 保存済みキーのペアリング禁止・host 検証の実質化・skipCspValidation 撤去 + CSP 保存済み origin 認可・TEST_OBSIDIAN バリデータ行・UI ミラー単一実装化。新規リモート host のテスト接続は「保存してからテスト」へ（設計裁定記録済み）。ac23f5d4。RICE 48・順位1）
- 2026-09-22-07-fix-provider-baseurl-authorization.md（✅ 完了 ― origin 認可4層（pinned/既知/確認済み/loopback）・Gemini/BuiltInAi ゲート・addBaseUrlDomain 非自己認可化・ALLOWED_URLS シード+fail-closed・確認ダイアログ（デバイスローカル記録・export/import 除外）。8584718a。RICE 24・順位2）
- 2026-09-22-08-fix-archive-restore-resource-caps.md（✅ 完了 ― ワーカ側シーリング（20万行/200MiB）を検証・復元両経路で適用、ARC_CAP_001/002・ファイルサイズ再計測。31b1b988。RICE 12・順位3）
- 2026-09-22-09-fix-message-field-validation.md（✅ 完了 ― ByteStats 9フィールド範囲検証（wire=拒否・mapper=clamp の2層）・reasons[] 上限・SAVE maskedCount 呼び出し元値破棄。12be74b3。RICE 7.0・順位4）
- 2026-09-22-10-fix-rate-limiter-domain-key.md（✅ 完了 ― eTLD+1 独立モジュール（最小マルチラベル TLD 9件）+ キー eTLD+1 化・localhost/IP はポート込み・固定 origin 前提 pin・副共有窓テスト。a6b37c60。RICE 7.0・順位5）

### 2026-09-21 promptSanitizer ハードニング（PBI-19 不採用の引き継ぎ） ― ✅ 1件完了（24 アーカイブ済み）

PBI-19（プロンプトスキャンのWASM移植）を STEP 0 プローブで判定 → **不採用**（転送シェア1〜2%で計算律速だが絶対値 sub-ms・パリティリスク最大・上限化は TS で可能。プローブ記録はアーカイブ済み PBI-19 内）。WASM 移植が担う予定だった DoS 耐性と堅牢化の価値を TS ハードニングとして引き継ぎ、実装完了（コミット c999b8ed）。

- 2026-09-21-01-fix-prompt-sanitizer-hardening.md（✅ 実装完了・コミット c999b8ed ― ①置換中イテレーションのマッチ取りこぼし（RED実証→範囲収集1パス適用で修正）②マッチ件数 fail-open 上限1,000件 ③制御文字ループの regex 化（bit等価）④**追加発見**: `new RegExp(source, 'gi')` 再構築で `m` フラグが脱落し複数行の `^` アンカーが無効だったバグを修正（pattern.flags 保持）。promptSanitizer 系 139 tests・validate 12,712 green。GitHub PR レビューが残）

### 2026-09-21 arch-delivery-loop 0921b（差分） ― ✅ 5件完了（26-30 アーカイブ済み）RICE順: 26 → 27 → 28 → 29 → 30

ラウンド2完了直後の差分診断（前ラウンド新コード + PBI-18 宣言済み follow-up + R4 トリガー再評価）。5候補を RICE 採点して実装。全5件がファイル非重複のため1バッチ並列実装。台帳送りは新規ゼロ（P3/P4 トリガー不発のまま据え置き・R4 は 28 でクローズ）。台帳は [2026-09-21-00-backlog-archloop-0921b.md](../dev-docs/archived/pbi/2026-09-21-00-backlog-archloop-0921b.md)。HTML レポート: `$TMPDIR/architecture-review-0921b.html`。

- [2026-09-21-26-refactor-manifest-adoption-completion.md](../dev-docs/archived/pbi/2026-09-21-26-refactor-manifest-adoption-completion.md)（✅ 完了 ― libCrates+paritySuites を manifest に追加し loader サブコマンド（test/test-dirs/cache-paths/parity-args）で test:wasm・ci cache/step/parity を駆動。3列挙とも旧リストと byte 同一を実証。CSP prose・CONTEXT.md 更新。コミット 2601154。RICE 32・順位1）
- [2026-09-21-27-refactor-wasm-success-mock-migration.md](../dev-docs/archived/pbi/2026-09-21-27-refactor-wasm-success-mock-migration.md)（✅ 完了 ― pii/tag-cooccur の wasm-success mock を createNodeWasmInit へ移行（module_or_path 残存ゼロを実証）+陳腐 doc 2行。コミット 271c405・14 green。RICE 16・順位2）
- [2026-09-21-28-refactor-privacy-predecision-pending-builder.md](../dev-docs/archived/pbi/2026-09-21-28-refactor-privacy-predecision-pending-builder.md)（✅ 完了 ― pre-decision で bypass subset（force||whitelisted）のみ fetch スキップ（素の pre-allow では isPrivate 未確定のため不可と判定し記録）+ buildPendingPage(input, now) 純粋関数抽出（clock 注入・旧 timestamp/expiry 1ms 差異解消）。コミット b6a7e0f・72 green。RICE 10・順位3）
- [2026-09-21-29-refactor-opfs-search-input-union.md](../dev-docs/archived/pbi/2026-09-21-29-refactor-opfs-search-input-union.md)（✅ 完了 ― input を判別共用体化し誤用をコンパイルエラー化・スナップショット byte 等価。コミット e8eb2cc・14 green。RICE 6・順位4）
- [2026-09-21-30-refactor-extract-apply-pair-retirement.md](../dev-docs/archived/pbi/2026-09-21-30-refactor-extract-apply-pair-retirement.md)（✅ 完了 ― 両 deps interface を extractAndCommit のみに narrow・fallback 分岐と非null assertion 削除・facade 既定引数廃止。config 既定は kernel 内1解決点（裁定記録）。コミット a778856・477 green。RICE 4.8・順位5）

### 2026-09-21 arch-delivery-loop 0921 ― ✅ 9件完了（17-25 アーカイブ済み）RICE順: 17 → 18 → 19 → 20 → 21 → 22 → 23 → 24 → 25

holistic-0921 + closer 完了後の第2回 arch-delivery-loop。3クラスタ診断（WASM / 永続化 / 録画パイプライン+コンテンツ抽出）→ 12候補 → RICE 採点で9 PBI 化 + 台帳送り3件（P3/P4/R4）。バッチA（17/18/19/20 並列）→ バッチB（21/22/23/25 並列）→ バッチC（24・wasm-pack 再構築で直列）。20 は実装中に fts 既定 50 が background 専有と判明し planner seam 側へ移植（DEFAULT_SEARCH_LIMIT）。台帳は [2026-09-21-00-backlog-archloop-0921.md](../dev-docs/archived/pbi/2026-09-21-00-backlog-archloop-0921.md)（アーカイブ済み。未採番候補 P3/P4 は future.md に統合）。HTML レポート: `$TMPDIR/architecture-review-1789987425.html`。

- [2026-09-21-17-refactor-pipeline-text-selector.md](../dev-docs/archived/pbi/2026-09-21-17-refactor-pipeline-text-selector.md)（✅ 完了 ― pipelineText.ts 純粋 selector・format step が truncatedContent 脚を獲得（BDD要件）以外 byte 等価。配置は background/pipeline（utils→background 逆辺の回避を実証）。コミット 9e3bf74・41 green。RICE 32・順位1）
- [2026-09-21-18-refactor-wasm-crate-manifest.md](../dev-docs/archived/pbi/2026-09-21-18-refactor-wasm-crate-manifest.md)（✅ 完了 ― wasm/crates.json SSOT + build-wasm.mjs/wasm-crates.mjs/stash|restore|check gate。解決済みビルドプラン15 op が旧 chain と byte 同一を実証。STAGED は publicShip field に。コミット bb37635。RICE 32・順位2）
- [2026-09-21-19-refactor-tagcooccur-fallback-runtime.md](../dev-docs/archived/pbi/2026-09-21-19-refactor-tagcooccur-fallback-runtime.md)（✅ 完了 ― withWasmFallback 統一+u32 上限を hybrid policy へ移動。console colon は他3 hybrid 標準に統一（golden pin）。コミット 706eeb6・72 green。RICE 24・順位3）
- [2026-09-21-20-refactor-dashboard-read-policy-seam.md](../dev-docs/archived/pbi/2026-09-21-20-refactor-dashboard-read-policy-seam.md)（✅ 完了 ― readOnlyHandler を projection 専用化+background→offscreen import 解消。fts 既定 50 は background 専有と判明したため planSearch に DEFAULT_SEARCH_LIMIT=50 を移植（SQLITE_SEARCH 直送路も同一既定に統一）。コミット d7d4c4c。RICE 24・順位4）
- [2026-09-21-21-refactor-recording-skip-decisions.md](../dev-docs/archived/pbi/2026-09-21-21-refactor-recording-skip-decisions.md)（✅ 完了 ― decideSaveSkip/decideL0 を seam に追加。ログ文言 byte 等価。コミット fd868b0・62 green。RICE 20・順位5）
- [2026-09-21-22-refactor-node-wasm-test-loader.md](../dev-docs/archived/pbi/2026-09-21-22-refactor-node-wasm-test-loader.md)（✅ 完了 ― src/wasm/testing/initWasmForNode.ts + createNodeWasmInit（vi.mock 用）に10サイト移行（実数は診断の ~8 を修正）。コミット 5a2c4a1。RICE 16・順位6）
- [2026-09-21-23-refactor-opfs-search-skeleton.md](../dev-docs/archived/pbi/2026-09-21-23-refactor-opfs-search-skeleton.md)（✅ 完了 ― searchExecution.ts runOpfsSearch 新設・SQL/params スナップショット byte 安定。IDB は3注入が call site を悪化させるため S 着地と判断（記録済み）。コミット cc61e97。RICE 10・順位7）
- [2026-09-21-24-refactor-js-whitespace-set-ssot.md](../dev-docs/archived/pbi/2026-09-21-24-refactor-js-whitespace-set-ssot.md)（✅ 完了 ― is_js_ws_code(u32) を js-strings に SSOT 化、tag-cooccur は委譲・pii-sanitizer は全スカラー exhaustive 一致テスト。cargo test 5クレート + TS パリティ 341 green・バイナリ再コミット。コミット 8aef932。RICE 9.6・順位8）
- [2026-09-21-25-refactor-contentkernel-extract-commit.md](../dev-docs/archived/pbi/2026-09-21-25-refactor-contentkernel-extract-commit.md)（✅ 完了 ― extractAndCommit 深い呼び出し追加・extractor.ts facade も deep call 優先配線。コミット 2e30490 + 1df8994（extractor 配線）・86+155 green。RICE 6.4・順位9）

### 2026-09-21 大局的コード改善（holistic-0921） ― ✅ 15件完了（02-16 アーカイブ済み）

4観点（DRY / SoC / 拡張性 / 堅牢性）の並列サブエージェント調査 + 統合側全指摘の実コード裏取りで抽出した15候補を RICE 採点して実装。バッチ1（02/03/04/05/08 5並列）→ バッチ2（06/07/09/10/12 5並列・07 は統合側が引き取り）→ バッチ3（13→14→15 直列チェーン）→ バッチ4（11/16 2並列）。統合検証: type-check PASS / lint 0 errors / test 12,839 passed / build PASS。台帳は [2026-09-21-00-backlog-holistic-0921.md](../dev-docs/archived/pbi/2026-09-21-00-backlog-holistic-0921.md)（アーカイブ済み。台帳送り3件は 2026-09-22 の保留候補 PBI 01/02/03 として採番済み）。既存進行中 PBI（13/14/16/2026-09-19-08）はユーザー裁定で後日 autonomous-task-closer に委ねる。

- [2026-09-21-02-fix-persite-overrides-lock.md](../dev-docs/archived/pbi/2026-09-21-02-fix-persite-overrides-lock.md)（✅ RICE 19.2・raw set 握り潰しを単一 writer 化+失敗可視化。contentKernel 読み取りが settings 経由と実証し raw set は冗長として削除）
- [2026-09-21-03-refactor-url-guards-ssot.md](../dev-docs/archived/pbi/2026-09-21-03-refactor-url-guards-ssot.md)（✅ RICE 16.0・isSecureUrl→isHttpUrl・HeaderDetector.normalizeUrl→normalizeUrlSafe へ委譲+parity テスト）
- [2026-09-21-04-fix-port-validation-delegate.md](../dev-docs/archived/pbi/2026-09-21-04-fix-port-validation-delegate.md)（✅ RICE 12.0・validatePort を validateObsidianPort 委譲。'80.5'/'80abc' 拒否へ反転・'' は既定ポート扱い）
- [2026-09-21-05-refactor-cleansing-key-derivation.md](../dev-docs/archived/pbi/2026-09-21-05-refactor-cleansing-key-derivation.md)（✅ RICE 10.0・presets/restorable を CLEANSING_RULES 派生に。復元欠落4鍵の実害解消・実際は33鍵）
- [2026-09-21-06-refactor-utils-background-edges.md](../dev-docs/archived/pbi/2026-09-21-06-refactor-utils-background-edges.md)（✅ RICE 8.0・auditLog 遅延 import 化・aiModelKey を background/ai へ移動（shim は統合側で削除））
- [2026-09-21-07-fix-issue-report-reentrancy.md](../dev-docs/archived/pbi/2026-09-21-07-fix-issue-report-reentrancy.md)（✅ RICE 8.0・in-flight guard+open チェック+catch+i18n 鍵流用の可視エラー。統合側が引き取り実装）
- [2026-09-21-08-fix-idle-scheduler-prune.md](../dev-docs/archived/pbi/2026-09-21-08-fix-idle-scheduler-prune.md)（✅ RICE 8.0・発火後 id を try/finally で除去・cancel 意味論不変）
- [2026-09-21-09-fix-hybrid-probe-retry.md](../dev-docs/archived/pbi/2026-09-21-09-fix-hybrid-probe-retry.md)（✅ RICE 6.0・失敗非キャッシュ+バースト単位ログ制御・共有 runtime 向け契約を記録）
- [2026-09-21-10-refactor-provider-constructor-ritual.md](../dev-docs/archived/pbi/2026-09-21-10-refactor-provider-constructor-ritual.md)（✅ RICE 6.0・resolveTimeoutMs/logApiKeySource を基底に集約・Gemini isLocal=false 明示）
- [2026-09-21-11-fix-messaging-typed-senders.md](../dev-docs/archived/pbi/2026-09-21-11-fix-messaging-typed-senders.md)（✅ RICE 6.0・sendFromPopup 統一（wire 無改変）・ContentResponse を messaging へ移動）
- [2026-09-21-12-refactor-export-date-ssot.md](../dev-docs/archived/pbi/2026-09-21-12-refactor-export-date-ssot.md)（✅ RICE 4.8・getLocalDateString/parseJsonTagsArray へ委譲・テストエクスポートのみ UTC→local 意図的変更）
- [2026-09-21-13-refactor-provider-domain-ssot.md](../dev-docs/archived/pbi/2026-09-21-13-refactor-provider-domain-ssot.md)（✅ RICE 4.0・37固定行+4派生 helper で4リスト統合・PROVIDER_TO_DOMAIN を同一テーブルへ折りたたみ）
- [2026-09-21-14-refactor-catalog-ui-branches.md](../dev-docs/archived/pbi/2026-09-21-14-refactor-catalog-ui-branches.md)（✅ RICE 4.0・gemini 特例を catalog フィールド化・outerHTML スナップショットで byte 等価）
- [2026-09-21-15-refactor-provider-factory-registry.md](../dev-docs/archived/pbi/2026-09-21-15-refactor-provider-factory-registry.md)（✅ RICE 3.2・PROVIDER_STRATEGY_FACTORIES map 化+fallback。14 と同一ファイルのため1コミット統合）
- [2026-09-21-16-refactor-page-content-pipeline-decouple.md](../dev-docs/archived/pbi/2026-09-21-16-refactor-page-content-pipeline-decouple.md)（✅ RICE 2.4・CleansingConfig を utils/cleansingConfig.ts へ移動し循環解消）

### 2026-09-20 アーキテクチャレビュー ― ✅ 全5件完了（12〜16 アーカイブ済み）RICE順: 12 → 13 → 14 → 15 → 16

`/improve-codebase-architecture` の探索で発見した6候補を RICE 採点して PBI 化(候補5は13に統合)。実行順 = 12(内蔵AI契約統一)→ 13(共有hybrid runtime)→ 14(共有Rust crate)→ 15(SqliteClient解消)→ 16(wire table拡張)。台帳は `2026-09-20-00-backlog-archreview-0920.md`（アーカイブ済み）。副産物: `CONTEXT.md` 新規作成、ADR-017(WASM完全移植戦略)記録。13/14/16 は 2026-09-21 の autonomous-task-closer ラウンドで完了。

- [2026-09-20-12-fix-builtin-ai-adapter-contract-unify.md](../dev-docs/archived/pbi/2026-09-20-12-fix-builtin-ai-adapter-contract-unify.md)（✅ 完了・アーカイブ済 ― LocalAIService の要約を BuiltInAiProvider 経由に委譲し、local_only/auto でもカスタムプロンプト適用・usage 記録を履行。provider 側の二重 sanitize を削除しオフデバイス検査を 'builtin-input' プロファイルに1本化。コミット ecb849c3・全体12648 tests green。RICE 48・順位1）
- [2026-09-20-13-refactor-hybrid-runtime-shared-scaffold.md](../dev-docs/archived/pbi/2026-09-20-13-refactor-hybrid-runtime-shared-scaffold.md)（✅ 完了・アーカイブ済 ― wasmHybridRuntime.ts 新設で3 hybrid の儀式 ~190行を解体。probe 契約（成功のみキャッシュ・失敗再プローブ・バースト単位ログ）を tagCooccur と統一。契約スイート 355 green。closer コミット 7b474ec。RICE 6.4・順位2）
- [2026-09-20-14-refactor-shared-js-strings-rust-crate.md](../dev-docs/archived/pbi/2026-09-20-14-refactor-shared-js-strings-rust-crate.md)（✅ 完了・アーカイブ済 ― wasm/js-strings 共有 crate 新設、意図的差分2点を TokenizeOptions パラメータ化、FxHash 統一は出力不変を実証、バイナリ再コミット+ci.yml 対応。TS パリティ 41/41 無変更。closer コミット dfc72734 マージ d1804d1。RICE 3.2・順位3）
- [2026-09-20-15-refactor-sqliteclient-passthrough-alias.md](../dev-docs/archived/pbi/2026-09-20-15-refactor-sqliteclient-passthrough-alias.md)（✅ 完了・アーカイブ済 ― OffscreenGateway 全面 overload の1行委譲クラス SqliteClient を alias 化し、op 追加時の overload 二重所有を解消。コミット caa7ae72・type-check/lint/sqlite+pipeline 1658 tests green。RICE 3.2・順位4）
- [2026-09-20-16-refactor-sqlite-wire-table-extension.md](../dev-docs/archived/pbi/2026-09-20-16-refactor-sqlite-wire-table-extension.md)（✅ 完了・アーカイブ済 ― sqliteWireTable.ts 新設で query/mutate 10 op を1行導出化。compile-time sync assert 付き。maintain 系は hop 形状が異質のため既存 path 維持（判断記録済み）。402 green。closer コミット f63602d。RICE 1.2・順位5）

### 2026-09-19 PIIサニタイザWASM移植 ― ✅ 全件完了（08 含めアーカイブ済み）

### 2026-09-18 arch-delivery-loop 第5ループ ― ✅ 全2件完了（01/02 アーカイブ済み）

Phase 0 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260918-r18.html`）の2候補を RICE 採点して PBI 化。実行順 = 02（依存なし）。C2（getMessage 統一、RICE 2.5）は backlog 送り。台帳は `2026-09-18-00-backlog-archloop-0918.md`（アーカイブ済み）。

- 2026-09-18-02-refactor-history-reason-row-seam.md（✅ 完了・アーカイブ済 ― pushReasonRow と resolveCleansingBytes を新設し理由行 push 4複製と `??` 解決の二重所有を解消。AI Summary 行の `:` 区切りを維持して表示 byte-identical。resolveCleansingBytes 4 tests 新設）
- 2026-09-18-01-fix-history-missing-reason.md（✅ 完了・アーカイブ済 ― 前日実装分の DoD を検証してクローズ。理由行3分類の表示、既存テスト green、/review APPROVE。ユーザー向け説明は 6.9.5 の CHANGELOG に集約）

### 2026-09-17 arch-delivery-loop 第4ループ ― ✅ 全3件完了（17/18/19 アーカイブ済み）

Phase 0 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260917-r17.html`）の3候補を RICE 採点して PBI 化。実行順 = 17 → 18 → 19（依存なし・ファイル非重複）。台帳は `2026-09-17-00-backlog-archloop-0917.md`（アーカイブ済み）。

- 2026-09-17-17-fix-settings-write-delta-contract.md（✅ 完了・アーカイブ済 ― SettingsRepository の書き込みを delta 契約に（`set()` は単キー delta、`setAll(partial)` は「partial = delta」契約を JSDoc 明記）。stale full スナップショットが withLock の fresh base を上書きする経路を閉じる。full-snapshot writer 9 箇所（customPromptManager / markdownTemplateManager / domainFilter / trancoNotification / perSiteOverrides / cleansingPresetStore / contentSettings / models-dev-dialog / settingsPipeline）を移行し、setAll+updateDomainFilterCache の IIFE 3 重複を `saveSettingsAndRefreshDomainFilterCache` seam に集約。交差書き込み回帰テスト 4 tests 新設（settingsWriteDelta.test.ts））
- 2026-09-17-18-refactor-dashboard-sqlite-validator-schema.md（✅ 完了・アーカイブ済 ― DashboardSqliteValidator の per-subtype if-chain（約 85 行）を宣言的 schema テーブル `DASHBOARD_SQLITE_SUBTYPE_SPECS` に寄せ、stagingName try/catch 6 重複製を `stagingNameGuard` 1 箇所に集約（`STAGING_NAME_SUBTYPES` はテーブルから派生し drift 不能）。archive_query 上限 500 を `MAX_ARCHIVE_QUERY_LIMIT` として limits.ts SSOT に収録。既存テスト無修正でパス + 網羅性テスト 3 tests 新設）
- 2026-09-17-19-refactor-native-dialogs-accessible-seam.md（✅ 完了・アーカイブ済 ― ネイティブ confirm()/alert() 実測 11 箇所（Phase 0 の 8 箇所に cspSettings の window.confirm 追補）を `showConfirmDialog`/`showAlertDialog` seam に統一。showConfirmDialog を dashboard/utils から utils/ui に昇格し showAlertDialog を追加、utils 層の alert() 直呼びを除去し importNoSignature 表示を UI 層に移設。production のネイティブダイアログ 0 件を確認、テスト 10 ファイルを新契約に追従）

### 2026-09-17 コードレビュー追指摘の PBI 化 ― ✅ 全4件完了（アーカイブ済み）

arch-review-0917（10件・全件完了）の実装後の大局的レビューで発見した残課題（新設 SSOT の未採用経路）を PBI 化。NN は先行ラウンドの 01-10 から**継続採番**（日付内一意性と実行順の鍵を両立）。台帳は `2026-09-17-00-backlog-arch-review-0917b.md`（アーカイブ済み）。全件アーカイブ済み（アーカイブ履歴参照）。

### 2026-09-17 アーキテクチャレビュー指摘の PBI 化 ― ✅ 全10件完了（アーカイブ済み）

大局的アーキテクチャレビュー（DRY / SoC / 拡張性 / 堅牢性）で抽出した11候補を RICE 採点し10件を PBI 化し、4バッチ（並列サブエージェント+ファイル排他）で全件実装。実行順 = 01 → 10（03→04 と 01→10 は順序依存で入れ替え）。台帳は `2026-09-17-00-backlog-arch-review-0917.md`（アーカイブ済み。MAX_PROVIDERS / utils 物理再配置の2候補は future.md に統合）。

最終検証: type-check / lint 0 errors / test 12,165 passed (763 files) / build PASS / lint:adr-links PASS。残る起票候補は台帳の「MAX_PROVIDERS（実害なし）」「utils 物理再配置（lint 強制後に再判断）」のみ。

### 2026-09-14/15 Firefox 対応 ― ✅ 全3件完了（アーカイブ済み）

Firefox 対応（09 storage-port / 10 E2E-CI / 11 リリース準備）はすべて完了。CI の `firefox-storage` ジョブ（probe + worker smoke）が常時回帰検知。実機 QA で発見した4不具合（ダッシュボード拒否・保存不能・プリセット競合・同意リセット）はすべて修正済み。**AMO 公開も完了**（`2026-09-15-01`・2026-09-23 審査通過で 6.9.17 を公開、署名版での実機 smoke も 2026-09-26 完了）。台帳は `2026-09-14-00-backlog-firefox-support.md`（アーカイブ済み）。

v6.9.1 の送信者検証リファクタで Firefox の全 SQLite 操作が拒否される回帰が入り、v6.9.2 で修正した（[[2026-09-16-01-fix-archive-e2e-flaky]]）。

### 2026-09-21 autonomous-task-closer ― ✅ 4件完了（08/13/14/16 アーカイブ済み）

前ラウンド（holistic-0921）でユーザー裁定により closer に委託されていた4件を閉じた。バッチ1 = 4件並列（08/13/16 は同一ディレクトリ+ファイル排他、14 は wasm-pack バイナリ再構築のため worktree 隔離 → closer/pbi14-js-strings ブランチをマージ d1804d1）。バッチ統合で型エラー4件（exactOptionalPropertyTypes×3・privacyInfo null 経路×1）を検出し統合側で修正。最終検証: type-check PASS / lint 0 errors / test 12,914 passed / build PASS。5 Whys 記録は /tmp/whywhy/（recording-decision-pure / hybrid-runtime-scaffold / js-strings-crate / sqlite-wire-table）。

- [2026-09-19-08-refactor-recording-decision-unify.md](../dev-docs/archived/pbi/2026-09-19-08-refactor-recording-decision-unify.md)（✅ 完了 ― recordingDecision.ts 純粋関数 seam・競合マトリクス byte 等価。9c182ed）
- [2026-09-20-13-refactor-hybrid-runtime-shared-scaffold.md](../dev-docs/archived/pbi/2026-09-20-13-refactor-hybrid-runtime-shared-scaffold.md)（✅ 完了 ― wasmHybridRuntime.ts 共有 runtime。7b474ec）
- [2026-09-20-14-refactor-shared-js-strings-rust-crate.md](../dev-docs/archived/pbi/2026-09-20-14-refactor-shared-js-strings-rust-crate.md)（✅ 完了 ― wasm/js-strings crate・FxHash 統一出力不変・バイナリ再コミット。dfc72734）
- [2026-09-20-16-refactor-sqlite-wire-table-extension.md](../dev-docs/archived/pbi/2026-09-20-16-refactor-sqlite-wire-table-extension.md)（✅ 完了 ― sqliteWireTable.ts query/mutate 10 op・段階適用の判断記録。f63602d）

保留（ユーザーゲートで closer 対象外）: wasqlite sunset（ゲート 2026-12-17）・tag-cooccur 17/21/22（実機確認 + GitHub PR approve 待ち）※ AMO 公開は 2026-09-26 完了のため保留から除外

### 2026-09-21 PBI-20 serde スパイクの非反転クローズ ― ✅ 1件クローズ（20 アーカイブ済み）

スパイク試作（使い捨てクレート serde-spike、リポジトリ外隔離）で serde 往復コストを実測した結果、**WASM 経路は V8 ネイティブ JSON の4〜5倍遅い**（untyped 0.21x・typed compact 0.27x・bincode 0.32x・JsValue 経由 0.20x、round-trip 等価性は OK）。serde-wasm-bindgen の往復コスト（JsValue⇔serde リフレクション+UTF-8 コピー）が支配的で、JSON.parse/stringify は V8 の最適化済みネイティブ経路のため勝ち目なし。**移植しないで確定クローズ**。エクスポート経路の改善は署名対象の設計変更（eval-2 で特定の HMAC pretty 再シリアライズ排除）へ委ねる。試作クレートは破棄、判定記録・実測表はアーカイブ済み PBI-20 内に保持。

- 2026-09-20-20-spike-export-serde-wasm.md（✅ 完了（クローズ）― 判定型スパイクとして「移植しない」を確定記録）

### 2026-09-21 PBI-19 プロンプトスキャンWASM移植の不採用 ― ✅ 1件クローズ（19 アーカイブ済み）

STEP 0 プローブ（`bench/prompt-sanitize-transfer-probe.ts`）で転送シェア 1〜2%（計算律速）と構造判定しつつ、絶対値が sub-ms（60KB で TS 2.4ms）で速度リターンが小さく、パリティリスク（exec ループ中の replaceAll による変異中イテレーション+文脈依存判定）が全候補中最大と判定。移植を不採用とし、主価値（上限化・DoS 耐性）は後継 PBI-24（TS ハードニング）に引き継いだ。あわせて置換中イテレーションのマッチ取りこぼし懸念を PBI-24 で検証する方針を記録。プローブ記録は `bench/prompt-sanitize-transfer-probe-result.json`。

- 2026-09-20-19-feat-prompt-scan-wasm.md（✅ 完了（クローズ）― 移植不採用の判定記録つき）

### 2026-09-21 md-sanitize 実測不採用による撤去 ― ✅ 2件クローズ（18・23 アーカイブ済み）

md-sanitize WASM（PBI-18）は実測で全サイズ TS 負け（single 0.31x〜0.77x・batch 0.57x〜0.64x、メモリ帯域律速 ― V8 文字列ビルトインがネイティブで勝つ領域）のため dark-launch 配線としていたが、転送最適化の全候補（PBI-23: framed bytes / serde bytes / 共有メモリ staging、最良 0.86x）も非反転と確定。さらに dark-launch 閾値（合計 2MB）を超える大規模エクスポート（EXPORT_ROW_LIMIT 10000×0.5KB ≒ 5MB）が遅い WASM 経路に流れる潜在リグレッションを確認したため、クレート・ラッパー・配布バイナリ・ハイブリッド・配線・CI ゲート一式を撤去し exportLogsService を TS 直呼びに復帰した（validate 12,709 green = 追加前と同一）。判断根拠・実測表はアーカイブ済み PBI 18/23 に記録、撤去済みコードは git 履歴参照。タグクラスタパネル（tag-cooccur・5.53x）は対象外で影響なし。学習: **文字列入出力が支配的な処理（転送/帯域律速）は移植不適 ― 計算律速のみが対象**。

- 2026-09-20-18-feat-markdown-sanitize-wasm.md（✅ 完了（クローズ）― 移植・パリティ・dark-launch 配線まで実施後、実測不採用で撤去。受け入れ基準 6/6 は履行、BDD の高速化シナリオは不達を記録）
- 2026-09-20-23-perf-md-sanitize-transfer-optimization.md（✅ 完了（クローズ）― 転送候補5アーム実測で非反転。floor 計測による構造特定を記録）

### 2026-09-20 autonomous-task-closer による一括クローズ（12・15＋先行5件＋実行済Plan） ― ✅ 8件

- 2026-09-20-12-fix-builtin-ai-adapter-contract-unify.md（✅ 完了 ― LocalAIService を BuiltInAiProvider 経由に委譲し local_only/auto でも契約履行。provider 側二重 sanitize 削除で 'builtin-input' プロファイルに1本化。コミット ecb849c3）
- 2026-09-20-15-refactor-sqliteclient-passthrough-alias.md（✅ 完了 ― SqliteClient を OffscreenGateway alias に畳む。コミット caa7ae72）
- 2026-09-19-09-fix-ci-domain-filter-task-flow.md（✅ 完了 ― PR #150/#152 でマージ済み・CHANGELOG v6.9.12 記載・リリース CI green）
- 2026-09-19-10-fix-wasm-multibyte-whitespace-separators.md（✅ 完了 ― コミット 42095820・cargo test/JSパリティ green・バイナリ再コミット済み）
- 2026-09-19-11-fix-coverage-timing-test.md（✅ 完了 ― コミット d35f5715・Coverage ジョブ安定化・リリース済み）
- 2026-09-18-20-fix-history-progress-bar-consistency.md・2026-09-18-21-fix-history-missing-rows-consistency.md（✅ 完了 ― CHANGELOG v6.9.9 記載・ADR 2026-09-18-history-diagnostic-rows-always-visible 記録済み・全テスト green）
- 実行済み実装計画 2026-09-19-navigation-registry-mount-await.md を dev-docs/archived/plans/ へ移動（コードは async navigate 化済みを確認）

### 2026-09-19 ワークスペース全量レビューの PBI 化（前波 01〜13・第2波 14〜20・第3波 21〜23） ― ✅ 20/23 完了（アーカイブ済み）

ワークスペース全量レビュー（総合82/100 A、High 1＋Medium 12）の指摘を RICE 採点で PBI 化。前波 13件（01〜13）は autonomous-task-closer により全件実装、第2波 7件（14〜20）はローカルレビュー（NEEDS CHANGES）の findings 対応、第3波 3件（21〜23）は2回目のローカルレビュー findings 対応。台帳は `2026-09-19-00-backlog-review-fixes.md`（前波＋第2波）と `2026-09-19-00-backlog-review-findings-r3.md`（第3波。いずれもアーカイブ済み）。

DoD の「ドキュメント更新済み」は文書要件がある場合のみ適用（03: AGENTS.md 使い分け表、04: clearElement 参照、05: API_ENDPOINTS.md プロトコルバージョン規約、19: 本INDEX、他はコードコメントが正本で文書要件なし）。

- 01〜07・09・10・13〜23（✅ 完了・アーカイブ済 ― 20件。実装詳細は各ファイルの受け入れ基準と DoD 補足を参照。ハイライト: 01 上限＋隔離document、02 失敗経路テスト追加、05 absent 格下げ＋カウンタ、06 非loopback http ブロック、08 以外の @deprecated に sunset 日適用、14/20 クレンジング全経路のサイズ契約、16 ガード2件を validate/CI に組み込み、17/18 診断ログ＋テスト、22 Test Connection がフォーム値を評価）
- 2026-09-19-08-refactor-recording-decision-unify.md（✅ 完了・アーカイブ済 ― 残りの純粋関数化＋組み合わせテスト網羅を closer ラウンドで完了。verdict を recordingDecision.ts 純粋関数に委譲し競合マトリクス8件を抽出前 pin → 無変更 green。closer コミット 9c182ed）

最終検証（第3波後）: type-check PASS / lint 0 errors / 両ガード OK / test 12,301 passed（783 files）。userinfo バイパス修正（validateObsidianHost の @% 拒否、TDD Red/Green）を含む。

- 2026-09-19-11-refactor-large-view-split.md（✅ 対応済みを確認して完了 ― sqliteHistory 系は View／Model／Query／Controller／State に既に分割済み。query 組み立ては Model 側にあり、View は描画のみ。さらなる分割は過剰と判断して閉じた）
- 2026-09-19-12-refactor-statuspanel-delegation.md（✅ 対応済みを確認して完了 ― render 8関数が statusRenderers.ts に移譲済み、statusPanel.ts は調停＋DOM反映のみ。変更なしで閉じた）

### 2026-09-18 arch-delivery-loop（archloop-0918） ― ✅ 全3件完了（17〜19 アーカイブ済み・v6.9.7）

Phase 0 の HTML レポート（`$TMPDIR/architecture-review-20260918-1309.html`）で抽出した3候補を RICE 採点して PBI 化。実行順 = 17 → 18 → 19（ファイル非重複・1バッチ）。台帳は `2026-09-18-00-backlog-archloop-0918-17to19.md`（アーカイブ済み。同日第5ループ台帳と同名のため接尾辞で区別）。Phase 3（make clean test）→ Phase 3.5（graphify update）→ Phase 4（v6.9.7 版上げ）まで閉じた。

- 2026-09-18-17-refactor-delete-allowed-urls-shadow.md（✅ 完了・アーカイブ済 ― allowedUrls.ts 分身と barrel の4再export・死コピー専用テスト3ブロックを削除。FILTER_LIST_SOURCES との乖離解消）
- 2026-09-18-18-refactor-simplify-get-msg-with-cache.md（✅ 完了・アーカイブ済 ― getMsgWithCache の8分岐 if-chain を `key in cache` 1ルックアップ化）
- 2026-09-18-19-refactor-finish-logger-barrel-migration.md（✅ 完了・アーカイブ済 ― 呼び出し側約133箇所を types/core/api へ直接 import 移行、storage 系 dynamic import 3箇所を静的化、barrel 削除 + eslint 特例除去 + LAYERS.md 更新）

最終検証: make clean test EXIT 0（validate:json / lint 0 errors / type-check / test 12,249 passed・781 files / build / test:e2e）×2回、check-version-consistency 6.9.7 一致、graphify update 済。

### 2026-09-18 大局的コード改善 第3ラウンド（holistic-0918c） ― ✅ 全3件完了（14〜16 アーカイブ済み）

popup・dashboard panel・i18n・層境界の大局的レビューで抽出した3候補を RICE 採点して PBI 化。実行順 = 14 → 15 → 16（ファイル非重複・1バッチ）。台帳は `2026-09-18-00-backlog-holistic-0918c.md`（アーカイブ済み。台帳送りの console → logger 統一は future.md に統合）。console → logger 統一（RICE 2.1）は台帳送り（再検討トリガー: 可観測性方針の明確化）。統合検証で3件のテスト mock 未追従を検出・即修正（exportImport 系2件・privacySettingsPanel の i18n mock を実セマンティクス委譲に更新）。PBI 14 の初回コミットに PBI 16 の git mv が混入したため soft reset して分割し直した（リネームは内容無変更の pure move）。

- 2026-09-18-14-refactor-adopt-get-message-or-seam.md（✅ 完了・アーカイブ済 ― `|| fallback` 形 約40サイト・10ファイルを getMessageOr に置換。fallback 無し素呼び出し・getMsgWithCache は対象外）
- 2026-09-18-15-refactor-consolidate-dashboard-t-wrappers.md（✅ 完了・アーカイブ済 ― tOrKey を i18n seam に新設（位置・名前付き両対応）し4ラッパを別名 import に統合。呼び出しサイト129箇所は無変更、単体テスト3件新設）
- 2026-09-18-16-refactor-resolve-dashboard-popup-imports.md（✅ 完了・アーカイブ済 ― escapeHtml 2ファイルを utils 直参照化、onboardingWizard を utils/ui へ移動。dashboard 配下の popup import 0 件）

最終検証: type-check / lint 0 errors（警告133・前回比 ±0）/ test 12,271 passed（781 files、+3 tOrKey テスト）/ build PASS / lint:adr-links・layers-docs PASS。

### 2026-09-18 大局的コード改善 第2ラウンド（holistic-0918b） ― ✅ 全3件完了（11〜13 アーカイブ済み）

前ラウンド未踏領域（sync・alarm・queue・backup・dashboard view）の大局的レビューで抽出した3候補を RICE 採点して PBI 化。実行順 = 11 → 12 → 13（ファイル非重複・1バッチ）。台帳は `2026-09-18-00-backlog-holistic-0918b.md`（アーカイブ済み。台帳送りの formatBytes 双子は future.md に統合）。formatBytes 双子（RICE 1.6）は台帳送り（再検討トリガー: UI 出力統一の要望）。統合検証は1回で全ゲート green（失敗0）。

- 2026-09-18-11-refactor-remove-dead-review-summary-alarm.md（✅ 完了・アーカイブ済 ― production import ゼロを実測の上 reviewSummaryAlarm.ts と専用テスト・service-worker.test.ts の防御 mock・形骸アサーションを削除。getNextMondayAt/getNextMonthFirstDayAt は alarmRegistry の1コピーに集約）
- 2026-09-18-12-refactor-adopt-error-message-ssot.md（✅ 完了・アーカイブ済 ― errorMessage SSOT への迂回残存 約20サイト・18ファイルを置換。亜種・ラップ変形・name 抽出は対象外として grep で機械確認）
- 2026-09-18-13-refactor-restorable-settings-spec-table.md（✅ 完了・アーカイブ済 ― 4並列テーブルを key → { type?, range? } の単一 spec テーブルに統合し allowlist を派生。数値クレンジングの非数値素通しを type 省略で保持、網羅性テスト4件新設）

最終検証: type-check / lint 0 errors（警告133・前回比-1）/ test 12,268 passed（780 files、内訳変動 -8 死テスト -1 形骸 +4 新設）/ build PASS / lint:adr-links・layers-docs PASS。

### 2026-09-18 大局的コード改善（holistic-0918） ― ✅ 全6件完了（05〜10 アーカイブ済み）

大局的レビュー（DRY / SoC / 拡張性 / 堅牢性・実コード裏取り）で抽出した6候補を RICE 採点して PBI 化。実行順 = 05 → 06 → 07 → 08 → 09 → 10（06→10 は同一ファイルのため直列1コミットに集約、08→09 は同点時のリスク優先）。台帳は `2026-09-18-00-backlog-holistic-0918.md`（アーカイブ済み）。統合検証で2件の失敗を検出・即修正（dashboardSqliteService の console 期待を新 logger seam に追従、6.9.6 bump 漏れの docs/version.json と package-lock を追従）。

- 2026-09-18-05-refactor-validators-shared-checks.md（✅ 完了・アーカイブ済 ― protocolVersion・http(s) URL・content上限の3検査を helper に集約。parity 3 tests 新設）
- 2026-09-18-06-fix-confirmtoken-silent-catch.md（✅ 完了・アーカイブ済 ― confirmToken 系 catch と gateway の console 直呼びを logger seam に統一。可視化 2+3 tests 新設）
- 2026-09-18-07-refactor-visit-admission-twins.md（✅ 完了・アーカイブ済 ― backoffOnce と loadExtractorBestEffort に集約。parity 2 tests 新設）
- 2026-09-18-08-refactor-sqlite-purge-twins.md（✅ 完了・アーカイブ済 ― runPlannedPurge/runById/runPlannedQuery に集約し呼び出し arity を維持。parity 3 tests 新設）
- 2026-09-18-09-refactor-ai-extract-guards.md（✅ 完了・アーカイブ済 ― failInvalidSchema と buildTestDebugBase を基底に新設し両 provider から委譲。parity 2 tests 新設）
- 2026-09-18-10-refactor-dashboard-transport-wiring.md（✅ 完了・アーカイブ済 ― TransportPort 注入点を追加し既定は現行送信を維持。注入 port 3 tests 新設）

最終検証: type-check / lint 0 errors（警告134・増加なし）/ test 12,273 passed（780 files）/ build PASS / lint:adr-links・layers-docs PASS。

### 2026-09-18 archloop-0915b 残り将来候補の PBI 化 ― 2件完了（03・04）

`2026-09-15-00-backlog-archloop-0915b.md` の将来候補のうち、reviewSummary 双子統合と SessionStore durability interface 化の2件を PBI 化・実装。合成ルート深掘り（RICE 7.0）は別途未採番（台帳はアーカイブ済み・当該候補は future.md に統合）。

- 2026-09-18-03-refactor-review-summary-period-unify.md（✅ 完了・アーカイブ済 ― reviewSummaryGenerator.ts の週次/月次生成ロジック重複を `generatePeriodSummary(period, mutex)` に統合。`buildWeekPeriod`/`buildMonthPeriod` strategy 関数を新設、weeklyMutex/monthlyMutex は別インスタンスのまま維持。既存34 tests 無修正でパス = byte-identical 動作の証明）
- 2026-09-18-04-refactor-session-store-interface.md（✅ 完了・アーカイブ済 ― `SessionStorePort` インターフェースを新設し `get`/`set`/`remove` の契約（get失敗時は例外を投げずnull）を型コメントで明示。TabCache・RateLimiter・compositionManifest.ts の依存を具象クラスからポート型経由に変更。RecordingCacheStore とは目的が異なるため統合せず理由をdoc commentに記録。フェイク実装での動作証明テストを追加、既存94 tests 無修正でパス）

### 2026-09-17 アーキテクチャレビュー指摘の PBI 化 ― 1件完了（10）

- 2026-09-17-10-refactor-ai-test-connection-template.md（✅ 完了・アーカイブ済 ― `executeHttpTestFlow(hooks)` を新設（`executeHttpSummaryFlow` と対称）し Gemini/OpenAI 互換の testConnection 重複（約90%）を統合。providerCatalog の contentCharsKey を実消費に昇格して設定キー SSOT 化。legacy フォールバックは unknown 拒否契約維持のため直構築専用と温存。parity 13 + SSOT pin 4 tests 追加・AI 配下 233 tests green）

### 2026-09-17 アーキテクチャレビュー指摘の PBI 化 ― 2件完了（06・09）

- 2026-09-17-06-refactor-settings-repository-discipline.md（✅ 完了・アーカイブ済 ― 本番11箇所の `new SettingsRepository()` を singleton/注入シームに統一（observer は port level 発火のため挙動不変）。generalSettingsPanel の孤立ポートも統合。no-restricted-syntax で再発防止（許可: utils/storage 配下・テスト・composition root）・111 tests green）
- 2026-09-17-09-refactor-backoff-http-failure-ssot.md（✅ 完了・アーカイブ済 ― `backoffDelayMs` と `describeHttpFailure` を Layer 0 新設し3系統/3呼び出し元を委譲。byte-identical parity テスト付き。両モジュールを Layer 0 として境界ルールに登録）

バッチ3統合時に previewFlow テストの mock が singleton export を欠落（PBI 06 由来の3 failures）→ mock 修正で解消。統合検証: type-check / lint 0 errors / test 12,148 passed。

### 2026-09-17 アーキテクチャレビュー指摘の PBI 化 ― 3件完了（04・05・08）

- 2026-09-17-04-refactor-markdown-entry-ssot.md（✅ 完了・アーカイブ済 ― `buildEntryMarkdown(input, style, opts)` を SSOT 新設し4ファイル5生成箇所を統合。非テストの `sanitizeForMarkdownLinkText` 参照は markdownFormatter.ts に集約。golden parity 6 tests で byte-identical を pin・156 tests green）
- 2026-09-17-05-refactor-utils-layer-boundary-lint.md（✅ 完了・アーカイブ済 ― `local/utils-layer-boundary` ルール新設（Layer 0 純粋性・Layer 1→2 禁止・RuleTester 20 tests）。eslint-plugin-boundaries 不採用（新規依存ゼロ）。LAYERS.md の実態乖離6件を訂正（hmacKeyStore→Layer 1 等）+ defaults→aiSummaryCleaner を暫定許可として明記）
- 2026-09-17-08-investigate-module-singleton-policy.md（✅ 完了・アーカイブ済 ― ADR 新設（`2026-09-17-module-singleton-policy.md`）。新規 SW 依存は manifest 原則・既存6件現状維持。実測で現 manifest の onReady は 0 件（PBI 2026-09-03-05 で撤去済み）・5箇所の singleton 宣言に ADR 参照コメント）

バッチ2統合時に `require-sanitized-markdown` が SSOT の新構造で 7 errors を検出 → テンプレート補間変数をルール規約（`sanitized*` プレフィックス）に準拠させ解消（parity 不変）。統合検証: type-check / lint 0 errors / test 12,140 passed / build PASS。

### 2026-09-17 コードレビュー追指摘の PBI 化（0917c）― ✅ 全2件完了（アーカイブ済み）

ユーザー起票の台帳 `2026-09-17-00-backlog-arch-review-0917c.md`（アーカイブ済み。6候補のうち4件は既存ラウンドで処理済み/前提誤りと判定済み、残る2件を採番 NN 15-16）に基づき実装。

- 2026-09-17-15-fix-queue-storage-adapter-swallow.md（✅ 完了・アーカイブ済 ― 最後の砦の退避キューの save/load 失敗が握りつぶされメタデータが黙ってロストする問題を解消。adapter は reject/throw し失敗処理をキューへ移管: enqueue は boolean を返し元の失敗をマスクしない、flush/mutate は構造化ログ+スナップショット保護、saveMetadataStep は二重障害を ERROR 報告。queueStorageFailure.test.ts 7 tests 新設）
- 2026-09-17-16-fix-manual-fetcher-listener-leak.md（✅ 完了・アーカイブ済 ― `fetchFromTab` のタイムアウト経路で `tabs.onUpdated.removeListener` が呼ばれないリスナー残留を解消（cleanup 関数に集約）。fake timers によるタイムアウト系テスト追加・11 tests green）

備考: manifest に `unlimitedStorage` permission はないため quota 超過の発生条件は実在（PBI 15 の Reach 裏取り）。統合検証: type-check / lint 0 errors / test 12,193 passed (766 files) / build PASS。`QueuePort`/`NoOpQueuePort` の enqueue・mutate 戻り型を boolean 化（offlineNetworkQueue、await 専用呼び出しのため非破壊）。

### 2026-09-17 コードレビュー追指摘の PBI 化 ― 4件完了（11〜14）

- 2026-09-17-11-fix-ai-provider-error-labels.md（✅ 完了・アーカイブ済 ― `fetchErrorLabel` 廃止（openai 互換系ネットワーク障害の誤ラベル実害解消）+ `parseAndMapFetchError` 第2テーブルを `describeHttpFailure` の parse variant に統合。byte-identical parity 7 tests・AI 配下 249 tests green。全呼び出し経路を実測（executeHttpTestFlow catch のみが対象、要約フローは汎用文言で対象外））
- 2026-09-17-12-refactor-backoff-delay-adoption.md（✅ 完了・アーカイブ済 ― 手書き指数バックオフ5箇所を `backoffDelayMs` に委譲。attempt 基準差（0/1-origin）は呼び出し側で吸収、golden parity 6 tests・広域 544 tests green。`backoff.ts` の 0-origin 契約を doc 明記）
- 2026-09-17-13-refactor-markdown-formatter-cleanup.md（✅ 完了・アーカイブ済 ― 死んだ `formatEntriesToGenericMarkdown` 削除 + `formatEntryToHeadingMarkdown` / `formatEntriesToObsidianList` へ改名（旧名は @deprecated alias 残置）。出力 byte-identical・golden 無変更 green）
- 2026-09-17-14-refactor-layer-list-single-source.md（✅ 完了・アーカイブ済 ― 案B 採用: `lint:layers-docs` 双方向照合スクリプト新設（48 entries 同期・fixture で正/逆/所属誤りの3系検知を検証）+ `defaults→aiSummaryCleaner` 暫定許可の ADR 起票（49 ADRs PASS）+ LAYERS.md 形式ドリフト修正（ublockMatcher））

バッチ統合時に PBI 13 改名由来の vi.mock 未追従（copyMarkdownButton.test ×4、recordOrchestrator.test ×1）を検出 → mock へ新名キー追加で解消。統合検証: type-check / lint 0 errors / test 12,183 passed (765 files) / build PASS / lint:adr-links / lint:layers-docs PASS。

### 2026-09-17 アーキテクチャレビュー指摘の PBI 化 ― 4件完了（01・02・03・07）

- 2026-09-17-01-fix-ai-provider-test-label.md（✅ 完了・アーカイブ済 ― testConnection のハードコード `'OpenAI'` を `this.providerName` に修正（lm-studio/ollama の誤誘導解消）。lm-studio/openai の 401 回帰テスト 2 件追加・45 tests green）
- 2026-09-17-02-fix-gist-sync-settings-reader-seam.md（✅ 完了・アーカイブ済 ― 3箇所の `new SettingsRepository()` を注入シームに統一。`GistSettingsStore`（reader+set）へ最小拡張し、tripwire テストで実 chrome.storage 非接触を pin。4 tests 新設・既存 24 tests green）
- 2026-09-17-03-refactor-obsidian-sync-dead-code.md（✅ 完了・アーカイブ済 ― 本番未参照の ObsidianSyncService（134行+テスト）を削除。SyncTarget/SyncBatchRunner を GistSyncTarget 専用と明記。markdownJoinSafety から ObsidianSync ケース除去・20 tests green）
- 2026-09-17-07-investigate-builtin-ai-dual-adapter.md（✅ 完了・アーカイブ済 ― ADR 新設（`2026-09-17-builtin-ai-dual-adapter.md`）。二重表現は privacy-mode ルーティング軸と provider-slot 選択軸の責務分離と裁定し統合不採用。再検討トリガー3件を記録）

バッチ1は4サブエージェント並列で実装（担当ファイル排他）。統合検証: type-check / lint 0 errors / test 12,109 passed / lint:adr-links PASS（既存4破損参照も同ラウンドで修復）。

### 2026-09-17 hashUrl の locality 改善 ― 1件完了（05）

`hashUrl` を `crypto/` から `utils/urlHash.ts` へ移し、暗号モジュールの責務を暗号操作だけに絞った。

着手条件としていた「logger → crypto の依存が層構造を変えるのでは」という懸念は、実測で否定された（crypto は logger を import しておらず、logger は既に `piiSanitizer` 等に依存している）。`piiSanitizer.ts` がプライバシー保護目的のマスキングとして `utils/` 直下に置かれている先例に沿い、独立モジュールとした。

動作は一切変えていない。ログに出るハッシュ値が変われば過去ログとの突合ができなくなるため、固定値でのテストを追加して固定した。

### 2026-09-16 crypto の HMAC 統合 ― 1件完了（04）

`computeHMAC`（文字列鍵）と `generateHmacSignature`（CryptoKey 鍵）の2系統を `HmacSigner` に統合し、呼び出し側から鍵の取得方法の知識を消した。

両者はアルゴリズムが同一で差は鍵の受け取り方と出力形式だけだったが、**出力形式を揃えると必ず片方の既存署名が壊れる**（設定・ログのエクスポートは標準 base64 でユーザーのディスク上に、同意と通知IDは URL-safe で保存されている）。そこでエンコーディングを signer の属性とし、用途ごとに既存形式を維持した。既存関数とバイト単位で一致することをテストで実証済み。

副産物として、`computeHMAC` 経路で呼び出し側任せだった定数時間比較が `verify` に内包され、忘れようがなくなった。

`hashUrl` の移動は層構造への影響が独立した論点のため 2026-09-16-05 に分離。

### 2026-09-16 crypto codec の統合 ― 1件完了（16 の codec 部分）

`atob` / `btoa` 直書きを **28箇所 → 実質2箇所**（seam 本体 + 意図的な legacy 互換）に削減。

PBI は「最低6箇所・機械的置換が主作業」としていたが、実測では28箇所あり、3種類は単純置換できなかった。UTF-8 テキスト用と URL-safe base64 は seam に関数を追加して対応。bloomFilter が持っていたチャンク最適化は seam 側へ移し、全呼び出し元が恩恵を受けるようにした（2MB で 106ms → 39ms）。

`kdfNegotiator` の1箇所は **置換すると既存の暗号化済み API キーが復号不能になる**ため意図的に残した（`TextEncoder().encode(atob(...))` は 0x80 以上のバイトが UTF-8 で2バイトに膨らみ、`base64ToBytes` と結果が異なる）。

HMAC 統合と `hashUrl` 移動は性質が異なるため 2026-09-16-04 に分離。

### 2026-09-15 arch-delivery-loop 0915 / 0915b ― 12件完了（02〜15）

第1回・第2回診断から PBI 化した13件のうち12件が完了。残る16（crypto codec）のみ未着手。

02 送信者検証 seam / 03 queryPlanner 循環解消 / 04 archive wireTable 派生化 / 05 CleansingPresetStore 抽出 / 06 診断 SECTIONS テーブル化 / 07 transport timeout 集約 / 08 consent module 深掘り / 09 ArchiveSessionStore / 10 backend レジストリ / 11 history presentation 純粋関数化 / 12 KEK チェーン注入可能化 / 13 KdfNegotiator / 14 VisitPayload / 15 alarm registry 統合

いずれも v6.9.1 でリリース済み。なお 02（送信者検証 seam の一本化）は Firefox で全 SQLite 操作が拒否される回帰を生み、v6.9.2 で修正した（[[2026-09-16-01-fix-archive-e2e-flaky]] 参照）。

### 2026-09-16 archive 系 e2e の恒常的失敗 ― 3件完了（01・02・03）

v6.9.2 のリリース確認中に発見した CI `test` ジョブの failure を解消し、**archive 系 e2e を全件グリーンに戻した**（着手時: failed 1 + flaky 5）。原因は独立した3件だった。

- confirm token が `chrome.storage.session` 保存のため MV3 の SW 終了で揮発する → 送信側が mismatch 時に1回だけ再発行して再送（01）
- offscreen 喪失が `categorizeError()` の分類から漏れ、Chrome の原文がそのままユーザーに出ていた → 実際の文言2パターンを判定に追加し `retriable: true` へ（01）
- offscreen のリスナー登録が動的 import の後だったため、生成直後のメッセージが拒否されていた → 同期登録に変更しファクトリ待機をハンドラ内へ（02）

02 は当初「アーカイブ中に offscreen が破棄される」問題として起票したが、**実測でその前提が誤りと判明**した（破棄されておらず、リスナー未登録だっただけ）。推測で立てた対処案（冪等キー / keepalive / 操作分割）はいずれも不要だった。

03 は 01 から派生した設計課題（confirm token の2段階を payload 署名の1段階へ）。セキュリティ方針を確認したうえで **置き換えは実施しないと決定**し、代わりに防御範囲をコードコメントと `SECURITY_REVIEW_GUIDE.md` に記録した。外部からの到達はトークンより手前の3層（`externally_connectable` 未宣言 / `sender.id` 照合 / `extension-only` 登録）で阻止されており、トークンが攻撃者に対して追加の障壁を持たないことが判明したため。再検討する条件も PBI に明記してある。

**v6.9.2 / v6.9.3 としてリリース済み。** 実機で起動直後の操作・SW 終了後の再接続・アーカイブの一連の流れを確認済み。

### 2026-09-12 テキスト検索回帰の多層防御テスト ― 3件（pbi-create-bdd・BDD分割）

round 14 のテキスト検索回帰（normalizeStorageQuery text 欠落 + OPFS routing 誤配送）の恒久防止。なぜなぜ分析 60 連鎖で 5 根本原因を特定（seam 移行漏れ・allowlist 漏れ・as-is テスト・日本語 corpus 欠落・smoke test 欠落）。BDDシナリオ別に縦割り。

- 2026-09-12-42-test-search-regression-symptom.md（✅ 完了・アーカイブ済 ― `searchDistinctResults.test.ts` 新設（7 tests: 3 トピック distinct・field preservation contract 13 フィールド全生存・satisfies 型ガード）+ `tagCorpusParity` に日本語 corpus 4 tests 追加（CJK trigram/LIKE 境界・ASCII case-fold within CJK rows）。offscreen 1102 tests green）
- 2026-09-12-43-test-search-hop-contracts.md（✅ 完了・アーカイブ済 ― `searchHopContracts.test.ts` 新設（6 tests: buildSearchParams query→text 写像・gateway kind:search → SQLITE_QUERY text 保持・planQuery text 保持）+ rank 実行保証テスト（FTS JOIN + ORDER BY rank を better-sqlite3 実エンジンで実行）。searchHopContracts 6 + realEngineLikeSearch 7 tests green）
- 2026-09-12-44-test-search-parity-corpus-e2e.md（✅ 完了・アーカイブ済 ― `tagCorpusParity` に日本語 corpus 4 tests 追加（4 文字 FTS・2 文字 LIKE・case-fold within CJK）・`buildTagFilterCondition` の inline cleaner を `sanitizeFtsTerm` 経由に統一（sanitizer parity 確立）・`dashboard-search-ui.spec.ts` 新設（Playwright UI 検索 2 tests）・TEST_RULE に「検索パス変更時の smoke test 必須化」セクション追加（4 種 smoke test の対象ファイル一覧付き）。tagCorpusParity 12 tests + Playwright 2 tests green）

実行順 = 42 → 43 → 44（RICE 降順・依存なし）。工数合計 4pt。

### 2026-09-12 architecture deepening round 14 ― 4件（0912f）

round 14 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-2010-r14.html`）の deepening 候補 4 件を RICE 採点 → PBI 化。実行順 = 38 → 41（RICE 降順）。台帳は `2026-09-12-00-backlog-0912f.md`。健全性確認: queryPlanner / messageHandler / exportEnvelope / supportsArchive は候補なし。

- 2026-09-12-38-fix-idb-like-qualified-sql.md（✅ 完了・アーカイブ済 ― IdbVfsBackend.query を FTS=`{qualified:true}` / LIKE=`{qualified:false}` の branch 毎射影に修正（round 12 PBI 27 の 1 投影共用による `no such column: b.is_deleted` 回帰解消）。vestigial `extraWhereSqlFts` フィールド削除 + 関連参照更新。real-engine regression test 新設（better-sqlite3 で LIKE SQL を実行・mutation proof 付き）。realEngineLikeSearch 6 tests 新設・offscreen 1074 tests green）
- 2026-09-12-39-refactor-select-tag-filter.md（✅ 完了・アーカイブ済 ― `selectTagFilter(tag, path, engineFts5Available)` 3-way selector を queryPlan に新設し 5 導出点を委譲（plain=(engine,'id')・fts=(engine,'b.id')・like=(false,―)）。opfsWorker から handleSearchFts/Like へ fts5Available を threading（hardcode true の direct-call 脆弱性解消）。selectTagFilter 7 tests 新設・offscreen 1074 tests green）
- 2026-09-12-40-fix-tag-parity-corpus.md（✅ 完了・アーカイブ済 ― `rowMatchesTagLike` 新設（SQL LIKE 準拠: case-insensitive・%/_ wildcard 展開・カンマ literal）で fallback の tag branch を `matchesExtraWhere` 経由に統一。**ポリシー決定を doc comment に文書化**（旧 prose「mirrors」を executable corpus 契約に変換）。fallback ソートの rank→created_at coerce 統一 + 2 つの intentional divergence pin を parity テストに更新。tagCorpusParity 9 tests 新設・offscreen 1090 tests green）
- 2026-09-12-41-refactor-status-panel-split.md（✅ 完了・アーカイブ済 ― `statusRenderers.ts` 新設（Layer-0: `{t, esc}` 注入の純粋 string renderer 8 関数）で statusPanel の 6 section string building を委譲。実バグ fix: trust deny path の `new URL(url)` throw → extractDomain・toast timer token（連続 deny 競合解消）。stale closure URL は設計変更（chrome.tabs 再クエリは非同期複雑性が wiring を壊すため将来課題に文書化）。全 704 ファイル 11,590 tests green）

### 2026-09-12 architecture deepening round 13 ― 5件（0912e）

round 13 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-1700-r13.html`）の deepening 候補 5 件を RICE 採点 → PBI 化。実行順 = 33 → 37（RICE 降順、ハードな依存なし）。台帳は `2026-09-12-00-backlog-0912e.md`。健全性確認: queryPlanner 6 plan 関数は god module 化していない。

- 2026-09-12-33-fix-cache-flag-restore-once.md（✅ 完了・アーカイブ済 ― `createCacheInitializedFlag` を restore-once 化（`RestoreOnce` 継承・初回のみ session get）+ Proxy 廃止（明示的 `set()` で echo 書込排除・lifecycleHandlers の唯一の writer を移行）。`CACHE_INITIALIZED_KEY` を export（module-private でテストがキー "undefined" に書き込む問題も解消）。swStatePersistence flag テスト更新 + restoreOnce 3 tests）
- 2026-09-12-34-fix-reason-label-canonical.md（✅ 完了・アーカイブ済 ― recordingHandlers / recordSession を `resolveReasonLabel(reason, getMessage)` adapter に統一（canonical `privacyStatus_*` first）。cache-control/set-cookie が raw slug 表示になる実バグ解消。recordOrchestrator テスト期待値を canonical に更新。popup/background/content 3,637 tests green）
- 2026-09-12-35-fix-filter-params-vector.md（✅ 完了・アーカイブ済 ― `FilterCondition` を params vector 専用に変更（ids を spread 格納）し text+ids 検索の nested bind 実バグ解消。`buildWhereClause` を buildFilterConditions の WHERE-prefix 射影 adapter に置換（2 モジュール語彙分裂解消）・qualifyCondition の dead 行削除。Ssot テストを production 出力 direct assert に修正 + search+ids flatten round-trip 新設。offscreen 1085 tests green）
- 2026-09-12-36-fix-purge-zero-old-records.md（✅ 完了・アーカイブ済 ― `purgeOldRecords` を 3 backend + dbMaintenance で `!= null && > 0` スキップガードに統一（purgeContent と同一契約）。round 12 PBI 26 の `0` 正規化が old-records 経路で dbMaintenance デフォルト発火に化けていた追半分を解消。interface を optional 化・offscreen 1068 tests green）
- 2026-09-12-37-refactor-preview-view-interface-prune.md（✅ 完了・アーカイブ済 ― PreviewView interface + implementation から show/close/setCleansingInfo/resetBodyWidth の 4 dead members を削除（presenter が modal ライフサイクル + width を単一所有）。テスト 4 件削除 + dead メンバー不存在 pin に変更。previewView 25 tests green・全 701 ファイル 11,568 tests green）

### 2026-09-12 architecture deepening round 12 ― 8件（0912d）

round 12 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-1640-r12.html`）の deepening 候補 8 件を RICE 採点 → PBI 化。実行順 = 25 → 32（RICE 降順、ハードな依存なし）。台帳は `2026-09-12-00-backlog-0912d.md`。

- 2026-09-12-25-fix-message-handler-restore-cost.md（✅ 完了・アーカイブ済 ― `RestoreOnce` seam 新設（restoredOnce/resetRestoreOnce）。`createAutoSavedBadgeTabs` を restore-once 化し fan-out を起動後 1 回に限定。`handleTabRemoved` が resetRestoreOnce + removeAndFlush を実行。restoreOnce 3 tests 新設・tab 3 ファイル 41 tests green）
- 2026-09-12-26-fix-plan-purge-zero-contract.md（✅ 完了・アーカイブ済 ― planPurge が `0` を「次元スキップ」（undefined）に正規化し、purgeOldRecords 全件削除 vs purgeContent no-op の逆動作を解消（backend の >0 ガードと契約一致・backend 変更なし）。planPurge テスト更新・offscreen 1055 tests green）
- 2026-09-12-27-refactor-filter-condition-ssot.md（✅ 完了・アーカイブ済 ― `buildFilterConditions` 新設（構造化条件の単一語彙）+ `qualifyCondition` で FTS 限定子を param 化（旧 regex replace 削除）。`ExtraWhere.includeDeletedFilter` で FTS/LIKE search のハードコード `is_deleted = 0` を flag 制御に → `excludeDeleted: false` が全 backend で honoring。filterConditionSsot 12 tests 新設・offscreen 1067 tests green）
- 2026-09-12-28-fix-fallback-export-truncation.md（✅ 完了・アーカイブ済 ― `FallbackStorage.exportAllRecords()` 新設（未削除全件 direct scan・capped query 迂回）。>10k レコードで fallback のみ export が部分的になる問題を解消（envelope SSOT 維持）。offscreen 1067 tests green）
- 2026-09-12-29-fix-small-bug-bundle.md（✅ 完了・アーカイブ済 ― statusToggleBtn に wireOnce 適用（二重配線解消）・removeAll を batch + 単一 flush に（N 回書込解消）・contentKernel の gate! 非null assert を createVisitGate フォールバックに（pre-init crash 解消）・tagClusterLoading の labels を show 毎に再解決（stale i18n 解消）。popup/content/dashboard/background 3,569 tests green）
- 2026-09-12-30-refactor-single-flight.md（✅ 完了・アーカイブ済 ― `SingleFlight<K>.run(key, fn, policy: 'join'|'drop')` 新設（utils/singleFlight.ts）で notification（join by URL）と contextMenu（drop by tabId）を委譲。initiator は raw promise・drop は即 resolve。singleFlight 5 tests 新設・utils+background+content 2,771 tests green）
- 2026-09-12-31-refactor-notification-codec-reason-label.md（✅ 完了・アーカイブ済 ― `reasonLabel.ts` 新設（canonical `privacyStatus_*` → legacy `privatePageReason_*` → raw の順解決 + replaceAll）で 3 label site を委譲。multi-hyphen latent bug 解消。**主張訂正**: wire codec は既に urlNotificationHandlers.ts に SSOT 済みで「再派生」は誤り。content+background+popup 3,636 tests green）
- 2026-09-12-32-refactor-supports-archive-narrowing.md（✅ 完了・アーカイブ済 ― `handleArchive` を `supportsArchive` type guard 経由に統一（per-method probe 削除・ArchiveStaging 型獲得）。ClassBasedBackend fake に archiveStatus 追加。archiveWireDispatch + archiveFallbackRejection 25 tests green・offscreen 1067 tests green）

### 2026-09-12 architecture deepening round 11 ― 8件（0912c）

round 11 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-1545-r11.html`）の deepening 候補 8 件を RICE 採点 → PBI 化。実行順 = 17 → 24（RICE 降順、ハードな依存なし）。台帳は `2026-09-12-00-backlog-0912c.md`。

- 2026-09-12-17-fix-audit-paging-seam.md（✅ 完了・アーカイブ済 ― `planAuditLog` seam 新設（AUDIT_CAP_* を実配線）・dashboard hop の事前 clamp を pass-through 化・audit TSV に `total > rows.length` ガード追加。**主張訂正**: silent-hang は誤り（外側 catch が応答保証）→ 実害は offset 政策不在の UX 劣化 + TSV 部分配布。planAuditLog 5 tests 新設・audit 168 / offscreen 1093 tests green）
- 2026-09-12-18-fix-visit-report-commit.md（✅ 完了・アーカイブ済 ― flag の commit 権を success/terminal 拒否のみに限定（attempting マーカーで再入防止・in-flight guard 追加）。transport throw は flag false で 1 秒後 1 回の bounded retry。commit rule 5 tests 新設 + E2E hook テストを非同期 commit に対応。content 457 tests green）
- 2026-09-12-19-refactor-plan-purge-boundary.md（✅ 完了・アーカイブ済 ― `planPurge` seam 新設（有限・非負整数チェック・undefined→デフォルト・異常値 fail-closed）を両 wire 経路に適用。planPurge 15 tests 新設 + coverage pin 4 件更新。offscreen 1055 tests green）
- 2026-09-12-20-fix-small-bug-bundle.md（✅ 完了・アーカイブ済 ― context menu を tabId keyed に（URL-blind drop 解消）・pendingChromeStorageQueue の recovered 計測を in-lock 化（負値解消）・checkDomainWithRetry の空応答でも backoff（3 連射解消）・statusPanel console.log 削除・`wireOnce` 共有 seam（domUtils）・`withTransaction` を中立 sqliteTransaction.ts へ抽出（host→worker 越境解消・isHandlerContext 分岐消滅）。loader/visitAdmission テストを新契約に更新）
- 2026-09-12-21-fix-entry-byte-delta.md（✅ 完了・アーカイブ済 ― `entryByteDelta.ts` 新設（describeDelta + formatBytes 単位表）で 3 分支の削減計算を委譲。page_bytes=0 の Infinity%/NaN% と `||` による 0 バイト欠落を解消。delta 6 tests 新設・dashboard 2215 tests green）
- 2026-09-12-22-refactor-export-serialize-seam.md（✅ 完了・アーカイブ済 ― `Queryable.serialize()` 昇格 + `exportEnvelope.ts` SSOT（EXPORT_COLUMNS whitelist + envelope builder + drift guard）。worker の手書き mapper（`as` 6 箇所）削除、recordsRepo を 3 行委譲に（60 行迂回分岐削除）。coverage pin 6 件更新・offscreen 1055 tests green）
- 2026-09-12-23-refactor-record-session-attempt-context.md（✅ 完了・アーカイブ済 ― `openAttempt()` prelude seam 新設（guard → arm button → clear status の単一化・degenerate DOM で idle 自己復帰）。normal/force の 2 重手書き ~60 行を統合。popup 870 tests green・type-check green）
- 2026-09-12-24-refactor-tab-state-seam.md（✅ 完了・アーカイブ済 ― `createAutoSavedBadgeTabs(tabExistence?)` に prune 追加（restore 時に stale tabId を刈り込み永続化）・TabCache remove を flushImmediately + `removeAndFlush` で耐久化。durability 3 tests 新設・background 2306 tests green）

### 2026-09-13 UIユーザビリティテスト設計 + issue報告導線（0913a）― 8件完了（45〜52）

- 2026-09-13-45-feat-issue-report-link.md（✅ 完了・アーカイブ済 ― 診断パネルへ「不具合を報告」ボタン + プレビューダイアログを実装。`buildIssueReportBody()`でapiKey/baseUrl/dailyPath/ログ本文をサニタイズしGitHub issueへ`chrome.tabs.create({ url })`で新規タブを開く。単体テスト11件green）
- 2026-09-13-46-feat-issue-template-privacy-doc.md（✅ 完了・アーカイブ済 ― `.github/ISSUE_TEMPLATE/bug_report.md` 新設 + `public/PRIVACY.md`・`docs/PRIVACY.md` 両方の Third-Party Services セクションにissue報告機能（ユーザー操作時のみ診断情報送信）の記述を追記）
- 2026-09-13-47-test-dashboard-usability-e2e.md（✅ 完了・アーカイブ済 ― sidebar 16パネル到達性（マウス/キーボード）・ドメインフィルタ追加→保存→リロード永続化・検索結果件数一致と空状態・タグクラウドノード数一致・Markdownエクスポートの5 E2Eファイル新設。`npx playwright test --project=extension testDir/e2e/usability/dashboard-*.spec.ts` で7 tests green）
- 2026-09-13-48-test-error-recovery-usability-e2e.md（✅ 完了・アーカイブ済 ― `dashboard-error-recovery.spec.ts` 新設（AI未設定・Obsidian未接続・ネットワーク断の3パターンでエラーメッセージの原因＋次アクション記述を検証。GeminiのAPIキー未設定メッセージの不備も修正済み）。単独実行で3 tests green を確認済み（初回はworktree並列実行によるリソース競合で未検証のまま完了報告されていたため、事後に再検証した））
- 2026-09-13-49-test-popup-usability-e2e.md（✅ 完了・アーカイブ済 ― `testDir/e2e/usability/popup-record-flow.spec.ts`・`popup-onboarding-flow.spec.ts` 新設。record→preview→confirm/cancelの一連タスク完了をcleansing-preview fixtureで検証、onboardingウィザードは選択肢到達性・minimal即完了・Obsidian/SQLite選択後のSkip退避経路・スキップ時の状態一貫性を検証）
- 2026-09-13-50-test-a11y-i18n-usability-e2e.md（✅ 完了・アーカイブ済 ― 残タスク（「記録開始」「検索」のキーボードのみ操作検証）を2026-09-14に実装。検索は `a11y-usability.spec.ts` に seed→focus+Enter→`keyboard.type` で追加、記録開始は `popup-a11y-keyboard.spec.ts` 新設（headless スキップガード付き・DISPLAY=1 の headed 実行で実走確認済み）。`test:e2e:usability` 単独実行で 40 passed / 3 skipped（skip は popup 系 headless ガード仕様））
- 2026-09-13-51-test-issue-report-e2e.md（✅ 完了・アーカイブ済 ― `dashboard-issue-report.spec.ts` 新設（4 tests: プレビュー本文のAPIキー非混入・chrome.tabs.create の issue URL 検証・Cancel時の非オープン・サイドバー導線）。専用fixtureでGemini APIキーをseedして漏洩なきことを実証。usability 4 tests green）
- 2026-09-13-52-feat-friction-metrics-ci.md（✅ 完了・アーカイブ済 ― `frictionMeter.ts` 新設（`page.click`/`page.fill`ラップでステップ数計測）+ `usability-budget.json`（タスク別しきい値）+ `task-friction-metrics.spec.ts`（ドメインフィルタ追加・検索・Markdownエクスポート・issue報告プレビューの4タスク計測）。`playwright.config.ts` に `usability` プロジェクト追加・`package.json` に `test:e2e:usability(:ci)` 追加・`.github/workflows/tests.yml` に usability ジョブ追加）

### 2026-09-14 Firefox 対応（順位1・2 完了 ― 09 storage-port / 10 E2E-CI）

- 2026-09-14-09-feat-firefox-storage-port.md（✅ 完了・アーカイブ済 ― `supportsOffscreen()` 分岐ではなく `import.meta.env.FIREFOX` ビルド時分岐による StorageHost seam（未使用 transport は各ビルドから物理除去）+ gecko.id・権限分岐・`build:firefox`。実機検証で発覚した追加修正2件（拡張ページの送信者識別を URL オリジン方式に・worker の wasm を安定パスの公開アセット経由に）も同ブランチ（`0914c`）に含む。unit 12,028 + 拡張 e2e（記録・検索）+ firefox worker smoke 全 green）
- 2026-09-14-10-test-firefox-e2e-ci.md（✅ 完了・アーカイブ済 ― CI に `firefox-storage` ジョブ追加（`build:firefox` → VFS プローブ + worker smoke を実 dist 成果物で実行）。拡張込み（moz-extension origin）の Playwright 自動化は実験で技術的に不可と確定（リリース系 Firefox は未署名 sideload を拒否・Dev Edition は駆動不可）→ 拡張レベルの検証は PBI 11 の手動チェックリスト、将来の Selenium 経路は別判断。実験記録は PBI 本文参照）

### 2026-09-14 adversarial-code-review 指摘のPBI化 ― 4件（ラウンド15レビュー由来・autonomous-task-closer）

アーキテクチャ深化ラウンド15（PBI 01〜04）へのadversarial-code-reviewで、裏取りを経て確定した保守担当者視点の指摘4件。ハッカー視点の指摘は全件却下。台帳は `2026-09-14-00-backlog-review-findings.md`（アーカイブ済）。実行順 = 05 → 06 → 07 → 08（RICE降順、ただし 07 → 08 は同一型を触るため順序依存）。05・06・07・50 はサブエージェント並列（バッチ1）、08 は 07 着地後に単独実装（バッチ2）。

- 2026-09-14-05-refactor-issue-report-attach-trigger-guard.md（✅ 完了・アーカイブ済 ― `createIssueReportModalController` 関数スコープに `WeakSet<HTMLButtonElement>`（`wiredTriggers`）を追加し、`attachTrigger` の同一ボタン再呼び出しで `addEventListener` をスキップ。名前と実装が乖離していた既存 `reentrancy guard` テストを「同一モーダルに controller を2つ生成」シナリオとして修正 + 同一ボタン二重配線検出（`collectSnapshot` 呼び出し回数で pin）+ `attachTrigger(null)` no-op テスト新設。wire 6 tests green）
- 2026-09-14-06-refactor-consent-state-changed-payload.md（✅ 完了・アーカイブ済 ― 案A採用。`ConsentStateChangedMessage` に「値を運ばない意図・SSOT は chrome.storage・受信側は読み直す責務」の英語 doc comment、`notifyConsentStateChanged` に意図コメント、`popup.ts` のリスナー型注釈を `Partial<ExtensionMessage>` に締め、accept/decline 同一形状を pin する契約テスト新設。`messaging-types-uniformity.test.ts` は無変更でパス）
- 2026-09-14-07-test-opfs-done-legacy-path-contradiction.md（✅ 完了・アーカイブ済 ― `MigrationOpfsStatus`/`MigrationIdbStatus` に `legacyStillPresent`（`done && legacyPath != null`・undefined は未確認のため非判定）を追加、`MigrationHintKind` に `'legacyStillPresent'` 追加、`renderMigrationSection` に説明文描画、i18n キー `diagMigrationLegacyStillPresent` を ja/en 両方に追加。`allDone` は不変。deriveMigrationStatus 14 tests + migration 描画 8 tests green）
- 2026-09-14-08-refactor-migration-section-display-state.md（✅ 完了・アーカイブ済 ― `MigrationDisplayState` 判別ユニオン（`'done' | 'notApplicable' | 'checking' | 'pending'`・IDB は `Exclude<…, 'checking'>`）を新設し `deriveMigrationStatus` 側で優先順位を一意解決。`renderMigrationSection` の `opfsValue`/`idbValue` は `Record<MigrationDisplayState, string>` マッピングのみに。IDB に checking が無い理由（対応する計測フィールド不在）を型コメントで明示。`diagnosticsPanel.migration.test.ts` 8件を無変更でパス = 視覚的差分ゼロ証明 + displayState 全パターン5 tests 新設）

### 2026-09-14 アーキテクチャ深化ラウンド15 ― 4件（/improve-codebase-architecture）

- 2026-09-14-01-refactor-storage-query-dispatch.md（✅ 完了・アーカイブ済 ― OpfsWorkerBackend・IdbVfsBackend・storageFallbackの3箇所に独立して埋め込まれていたtext有無によるsearch/listing分岐判断を`queryPlanner.ts`の`planQueryMode()`に一元化。直近2件の回帰（`4a1f6093`のOPFS誤配送、`43385d95`のtext欠落）と同型の回帰テストを新設。offscreen 1107 tests green）
- 2026-09-14-02-refactor-popup-consent-event-subscription.md（✅ 完了・アーカイブ済 ― `privacyConsentController.ts` の module-scoped 単発コールバック `onConsentCallback`/`setConsentCallback` を削除。`popup.ts` が既存の `CONSENT_STATE_CHANGED` ブロードキャストを `chrome.runtime.onMessage` で購読しオンボーディング表示判定を再実行する方式に変更。初期化順序依存バグ（`a81d8c1c`, `707f647f`）の再発源を解消。`resetRecordButton` の load/finish 呼び出し保証は既存のまま回帰確認。popup関連ユニットテスト65件 + popup配下867件 green。**事後訂正（2026-09-14・autonomous-task-closer）**: `runtime.sendMessage` は送信者自身のコンテキストには配送されないため、同一 popup セッション内の再判定が発火しない実バグが残存（単体テストは配送をシミュレートするため検出不可、onboarding e2e 4件の失敗で判明）。`privacyConsentController` が同一ドキュメント `consent-state-changed` イベントを dispatch し popup が購読する併用方式で修復済み）
- 2026-09-14-03-refactor-diagnostics-panel-status-derivation.md（✅ 完了・アーカイブ済 ― `renderMigrationSection` からOPFS/IDB移行ステータス判定を `deriveMigrationStatus` ピュア関数として分離。`renderMigrationSection` は戻り値をDOMにマッピングするだけに縮小。視覚的差分ゼロ。`deriveMigrationStatus.test.ts` にjsdom不要の単体テスト10件新設。type-check / dashboard 2239 tests green）
- 2026-09-14-04-refactor-issue-report-modal-controller.md（✅ 完了・アーカイブ済 ― `createIssueReportModalController` を `{ attachTrigger(btn) }` を返すオブジェクトとして新設。module-scopeの`pendingUrl`・`modalWiredTo`をcontroller内部の状態に置換。`dashboard.ts`でcontrollerを1度だけ生成し診断パネル・サイドバー双方で使い回す構成に変更。`issueReportLink.wire.test.ts`に再入防止シナリオを追加・全15件green）

### 2026-09-12 architecture deepening round 10（0912b）― 8件完了（arch-delivery-loop・0911a ブランチ）

round 10 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-1455-r10.html`）→ RICE 採点 → 実装。実行順 = 09 → 16。実バグ 2 件（preview nav stale-closure / fallback alias 分岐）を解消。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-12-0912b.md`。台帳は `2026-09-12-00-backlog-0912b.md`。

- 2026-09-12-09-refactor-tab-badge-resolver.md（✅ 完了・アーカイブ済 ― `tabBadgeResolver.ts` 新設（ordered table + fail-open ラッパー同居）。両 handler は I/O のみに。gate 遅延評価を維持。table test 7 件新設）
- 2026-09-12-10-fix-preview-navigation-stale-closure.md（✅ 完了・アーカイブ済 ― buildNavigation を idempotent 化（束縛 handler 保持 + 再配線）・refreshLabels 分離。re-show 回帰テスト新設・previewView 29 tests green）
- 2026-09-12-11-refactor-offline-payload-roundtrip.md（✅ 完了・アーカイブ済 ― `OfflineJobPayload` 型 + extract/build を builder module に追加。processor の inline 型を削除。round-trip テスト新設・pipeline 302 tests green）
- 2026-09-12-12-refactor-sender-trust-tiers.md（✅ 完了・アーカイブ済 ― `tab-page-only` tier + isTabPageSender を senderTrust に追加。router の inline ブロックを削除し単一呼び出しに。error 文言維持 + matrix 5 件新設・trust+router 88 tests green）
- 2026-09-12-13-refactor-fallback-alias-trust.md（✅ 完了・アーカイブ済 ― `is_starred` を queryNormalize に吸収。fallback の qAny ブロック削除 + search() shim 削除（test 移行）。seam test 4 件新設・offscreen 1031 tests green）
- 2026-09-12-14-refactor-preview-payload-builder.md（✅ 完了・アーカイブ済 ― `buildRecordPayload` を 3 send で共有 + `SpinnerScope` 新設（try/finally 均衡）。期待失敗を return に正規化。previewFlow 7 tests 新設・popup 870 tests green）
- 2026-09-12-15-refactor-domain-input-policy.md（✅ 完了・アーカイブ済 ― `domainInputPolicy.ts` 新設で検証を単一化。`saveDomainLists()` seam 抽出で click+observer ブリッジを直接呼び出しに。parity 3 件 + save 描画テスト新設・dashboard 2209 tests green）
- 2026-09-12-16-refactor-read-limit-single-owner.md（✅ 完了・アーカイブ済 ― `QUERY_CAPS` を limits.ts に移動（queryPlan は再 export）。`selectReadCap` + `applySearchPolicy` を planner に新設し search の inline 選択を置換。orphan 100000 を配線 + コメント drift 修正。cap table test 新設・offscreen 1034 tests green）

### 2026-09-12 architecture deepening round 9（0912a）― 8件完了（arch-delivery-loop・0911a ブランチ）

round 9 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-0811-r9.html`）→ RICE 採点 → 実装。実行順 = 01 → 08。実バグ 5 件（dead envelope / archive 復元ハンドオフ / subdomain 判定不一致 / offline リトライ統計欠落 / path whitelist 死エントリ）+ SW ルール違反（setTimeout）解消。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-12-0912a.md`。台帳は `2026-09-12-00-backlog-0912a.md`。

- 2026-09-12-01-refactor-pending-record-gateway.md（✅ 完了・アーカイブ済 ― `src/messaging/pendingRecordGateway.ts` 新設（MANUAL_RECORD envelope + 20s timeout + 結果正規化の単一 seam）。privatePageDialog の dead `type:'record'` envelope 実バグ解消・save-path ハンドラの TOCTOU（await 後の currentPendingSave 再読）も入口スナップショットで解消。契約テスト 6 件新設）
- 2026-09-12-02-fix-archive-restore-session-handoff.md（✅ 完了・アーカイブ済 ― `archiveOpen` 成功後に `sessionStaging` を設定し open+render を setBusy スコープ内に移動。復元後セッション一覧が空のままになる実バグ解消 + fire-and-forget 解消。回帰 pin テスト新設）
- 2026-09-12-03-fix-domain-snapshot-subdomain.md（✅ 完了・アーカイブ済 ― DomainPolicySnapshot に matchSubdomains 追加・evaluateDomainPolicy を 3-arg に統一・両 port が flag を写像。popup statusChecker の表示判定も 3-arg 化。content port vs isDomainAllowed の parity contract test 5 行 matrix 新設）
- 2026-09-12-04-refactor-record-request-builder.md（✅ 完了・アーカイブ済 ― `recordRequestBuilder.ts` 新設（SOURCE_POLICY テーブル + canonical diagnostic fields）で 5 call site を統合。offline リトライの `as` cast による統計欠落を解消（stepExecutor がジョブに統計を同梱・processor が builder で復元・catch に log 付き）。5000 slice と sites.google.com を named constant 化）
- 2026-09-12-05-refactor-whitelist-write-gateway.md（✅ 完了・アーカイブ済 ― `whitelistWriter.ts` 新設（parseAndValidate → dedup → blob 書込 → cache refresh）で 5 call site を統合。**path whitelist エントリが全 consumer でマッチ不可能な死エントリだった実バグを解消**（hostname に正規化・SPEC §13.5 更新））
- 2026-09-12-06-refactor-opfs-read-hardening.md（✅ 完了・アーカイブ済 ― `clampOffset` 新設・worker handleQuery を spec 素通しに（旧 spread は OPFS だけが unbounded limit を通す逆方向発散だった）・searchHandler の死んだ第 3 既定値 50 を削除。負 offset の backend 発散を封じる parametric テスト新設）
- 2026-09-12-07-refactor-badge-policy.md（✅ 完了・アーカイブ済 ― `badgePolicy.ts` 新設（state テーブル + setBadge seam）で 4 call site を統合。agent の「global clobber」主張を Chrome per-tab 優先 semantics で訂正し、実際のバグ（tab 派生状態の global 書込が他タブに漏出）を per-tab 化で解消。SW 内 setTimeout 廃止・sender.tab! crash 解消）
- 2026-09-12-08-fix-small-bug-bundle.md（✅ 完了・アーカイブ済 ― TabCache hang 解消・offline dequeue/peek を VULN-056 lock 内に・cleansing feedback の dataset.wired guard・i18n messagesCache を getUILanguage キー化・ublock 両形式混在時の logWarn（挙動不変）。sender.tab! は PBI 07 で吸収）

### 2026-09-11 architecture deepening round（0911f）― 5件完了（arch-delivery-loop・0911a ブランチ）

round 9 診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260912-0811-r9.html` の前回版）→ RICE 採点 → 実装。実行順 = 04 → 05 → 06 → 07 → 08。台帳は `2026-09-11-00-backlog-0911f.md`。

- 2026-09-11-04-refactor-recording-orchestrator-narrow.md（✅ 完了・アーカイブ済 ― RecordMode・record(mode) 分岐・dead retryObsidian を削除し 3 エントリに。表面 pin テスト新設）
- 2026-09-11-05-refactor-sqlite-query-planner.md（✅ 完了・アーカイブ済 ― queryPlanner.ts 新設（planQuery/planSearch/applyReadPolicy）し handler+repo の政策分断を解消）
- 2026-09-11-06-refactor-storage-archive-seam.md（✅ 完了・アーカイブ済 ― archiveStaging.ts 新設（ArchiveStaging + supportsArchive）・dispatch fail-closed 統一）
- 2026-09-11-07-refactor-sqlite-dispatch-collapse.md（✅ 完了・アーカイブ済 ― フル集約は不採択、validation seam verifyRequestToken + projection seam buildListParams/buildSearchParams を抽出）
- 2026-09-11-08-refactor-popup-permission-ladder.md（✅ 完了・アーカイブ済 ― seam 正当化再確認の結果見送り。dead TabContentFetcher 再 export のみ除去）

### 2026-09-11 architecture review round 8 ― 3件完了（autonomous-task-closer）

診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260911-2338-r8.html`）→ RICE 採点 → 実装。実行順 = 01 → 02 → 03。主軸: round 7 台帳の「e2e gap 2 spec」― トリガー（e2e 実行可能環境）が本環境で**発火**。台帳は `2026-09-11-00-backlog-0911e.md`（2026-09-14 にアーカイブ済 ― 記載のトリガー未発火 10 項目は `2026-09-05-00-backlog-future.md` に統合済みで、live な追跡先はそちら）。

- 2026-09-11-01-test-e2e-history-panel-ui.md（✅ 完了・アーカイブ済 ― seedRows 25 行で tag filter / pagination / star の 4 振る舞いを pin。PBI 記載の `--project=chromium` は誤記で `extension` に修正。全セレクタを実 DOM に対照。headless では全 @extension spec と同様 skip。testDir tsc 新規 0 errors）
- 2026-09-11-02-test-e2e-cleansing-preview.md（✅ 完了・アーカイブ済 ― modal open / mask 遷移 / confirm→SAVE_RECORD の 3 振る舞いを pin。**fixture の headless ガード欠落を検出・修正**（extension.fixture と同一の tryLaunch + fixme ― 無ければ headless で hard-fail）。プロジェクト名も `extension` に修正）
- 2026-09-11-03-fix-check-e2e-platform-gate.md（✅ 完了・アーカイブ済 ― xvfb probe を linux 限定に、darwin/win32 は playwright 直接実行。明示 skip 配線（index.mjs）は不変。`onLinux`/`isLinux` 重複を統一。`node --check` + 分岐実測で検証）

### 2026-09-11 architecture review round 7 ― 7件完了（arch-delivery-loop・0911a ブランチ）

診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260911-2338-r7.html`）→ RICE 採点 → 実装。実行順 = 01 → 02 → 03 → 04 → 05 → 06 → 07（全項目ファイル非重複）。台帳トリガー全件未発火（維持）。主軸: round 6 台帳の「i18n 未使用キー手動パス」の機械化（3 段階 verifier 完成・104 件削除）+ 未踏領域 4 件の監査。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-11-0911d.md`。台帳送りは `2026-09-11-00-backlog-0911d.md`。

- 2026-09-11-01-fix-models-dev-dialog-esc.md（✅ 完了・アーカイブ済 ― 二重 Esc（focusTrap closeCallback + document keydown）を解消し keydown leak を除去 + hide() を idempotent 化。**追加発見**: 静的 HTML twin が TS 実装未達の a11y 仕様（aria-live ×2 / aria-busy / aria-required）を持っていたため、TS 実装を twin 水準に合わせてから twin 2 件削除（orphan WXT entrypoint 含む・build 確認済み）。a11y テストを shipped DOM 対応に全面書き換え）
- 2026-09-11-02-test-i18n-dead-key-removal.md（✅ 完了・アーカイブ済 ― 3 段階 verifier（リテラル → substring tests 込み → 動的 prefix・ruleLabels ファミリー 30 件 kept）により **104 key を ja/en から削除**。kept 177 件は変数経由・manifest 解決・動的構築。check-i18n PASS・7466 UI tests green）
- 2026-09-11-03-fix-privacy-page-hardening.md（✅ 完了・アーカイブ済 ― fetch 先を chrome.runtime.getURL に移行（現状動作する相対パスの dist 配置依存を解消・検証済みのため hardening 扱い）+ latent 無限ループ 2 行削除 + 見出し id escape + `initPrivacyPage()` export 形態化（import 副作用解消）。サブエージェントの「fetch が壊れている」主張は直接検証で訂正）
- 2026-09-11-04-fix-popup-navigation.md（✅ 完了・アーカイブ済 ― navigation の dead 分岐（settingsScreen/backBtn は HTML に存在しない）削除 + historyBtn wiring を menuBtn guard 外へ + popup.ts の import 時 auto-run を削除して entrypoint bootstrap に単一化 + `setHtmlLangDir` 削除（i18n-dom に統一）。popup 全 855 tests green）
- 2026-09-11-05-fix-cleanse-flag-cache.md（✅ 完了・アーカイブ済 ― module-level flag cache + onChanged 無効化 + テスト seam（`__resetCleansingFlagCacheForTesting`）+ cache/onChanged テスト 2 件。content 全 445 tests green）
- 2026-09-11-06-doc-architecture-map-seams.md（✅ 完了・アーカイブ済 ― Service Worker component tree を現行 seam 語彙（createBackgroundServices / MessageRouter 19 handler / AIService family / RecordingOrchestrator）に更新）
- 2026-09-11-07-test-release-checks-gates.md（✅ 完了・アーカイブ済（しきい値調整あり） ― check-manifest の期待権限を wxt.config.ts 派生に（旧 2 権限では drift 不可）+ check-e2e skip の明示化（`--skip-e2e`/`SKIP_E2E=1`）+ check-tests coverage 欠落 fail + `it|test(` のみカウント + `--category` space 形式対応。**coverage ゲートの 90/90 はプロジェクト自身の vitest.config（80/80）と矛盾し素通しでしか通らなかったため 80/80 に揃え**、coverage を実測再生成（lines 93.6% / branches 87.2%）。`release:check --skip-e2e` 全 PASS）

### 2026-09-11 architecture review round 6 ― 9件完了（arch-delivery-loop・0911a ブランチ）

診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260911-2338.html`）→ RICE 採点 → 実装。実行順 = 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09。台帳トリガー全件未発火（10 項目再確認）。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-11-0911c.md`。台帳送りは `2026-09-11-00-backlog-0911c.md`。

- 2026-09-11-01-fix-deadline-timer-null-safety.md（✅ 完了・アーカイブ済 ― thresholds getter を `| null` に（gate と対称化）・isE2E を non-null 化・:70 の `!` を明示 throw に。contentKernel の thresholds 読み取りにフォールバック）
- 2026-09-11-02-fix-query-normalize-ids-bound.md（✅ 完了・アーカイブ済 ― ids に `MAX_QUERY_IDS=200` 上限 + 整数化フィルタ（limits.ts 定義・wire から巨大 IN 節を防御））
- 2026-09-11-03-fix-preview-presenter-settle.md（✅ 完了・アーカイブ済 ― settle() 単一 seam（handleAction 欠損 path の promise 永久ハングを reject に・observer 切断・trap release を 1 箇所に）+ initializeModalEvents を idempotent detach→attach に（cleanup の実 removeEventListener・DOM 再構築に堅牢）+ previewView から dead handler 配列と trap 所有を削除（presenter 単一 owner）+ focusTrap tripwire。新規 settle テスト 4 件）
- 2026-09-11-04-test-i18n-unused-keys.md（✅ 完了・アーカイブ済（スコープ調整あり） ― check-i18n に未使用キー検出（warn インベントリ・静的スキャンの over-approximation を文書化）を追加。検出器が 2 つの真の発見: 参照済みだがロケール欠落のキー **50 件**を ja/en に補完（archiveModalTitle はモーダル見出しがキー名表示の実バグ）+ `getMessage('locale')` 潜在バグ（壊れた `||` 優先順位で偶然動作）を navigator.language 直参照に修正。310 件の未使用候補は手動 per-key パスに回す（台帳化））
- 2026-09-11-05-refactor-list-sources-ssot.md（✅ 完了・アーカイブ済 ― `listSources.ts` SSOT 新設（FILTER_LIST_SOURCES 5 ソース + TRANCO_METADATA_SOURCE を文書化分離）+ urlWhitelist ゲート/cspDomains 権限/buildAllowedUrls origins を派生に（**OISD gate/grant 不一致を解消**）+ conformance テスト 6 件新設）
- 2026-09-11-06-refactor-pending-region-frictions.md（✅ 完了・アーカイブ済 ― PendingRegionActions 2 重定義統合・model.subscribe を生成時から load() へ（作成のみ panel が購読を保持しない）・destroy で解放）
- 2026-09-11-07-fix-content-throttle.md（✅ 完了・アーカイブ済 ― rAF-debounce（trailing dead branch・scroll depth 過小報告）を leading+保証付き trailing に再実装（performance.now + lastCall=-Infinity・最新 args）+ `{fn, dispose}` 返却 + module 単一 beforeunload flush。contentKernel は stopPeriodicCheck で dispose。旧実装 pin 3 件を新契約に更新 + fake timer 漏れ修正。新規 throttle テスト 5 件）
- 2026-09-11-08-refactor-limits-guard-extension.md（✅ 完了・アーカイブ済 ― drift ガードに `10MB family` パターンを追加（**ガード自身が 3 件の未吸収を発見して吸収**: MAX_FILTER_LIST_SIZE / MAX_BODY_SIZE / DEFAULT_IMPORT_SIZE_CAP_BYTES / MAX_ENVELOPE_BASE64_LENGTH / MAX_AI_HTTP_RESPONSE_BYTES / STORAGE_QUOTA_BYTES ― 値不変）+ envelope 10MB/64MB 層分離を文書化 + defines assertion を 15 定数に拡張）
- 2026-09-11-09-refactor-small-fixes-bundle.md（✅ 完了・アーカイブ済（一部調整） ― main.ts recordBtn 二重配線削除（onclick sole-writer 契約を文字どおり成立）+ archivePanel `ArchiveSessionRowLike` 重複統合。cleanse flag cache は wire-or-delete 台帳項目と統合着手のため本バンドルから除外）

### 2026-09-11 architecture review round 5 ― 10件完了（arch-delivery-loop・0911b ブランチ）

診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260911-2149.html`）→ RICE 採点 → 実装。実行順 = 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09（02 依存）→ 10。台帳トリガー「上限 drift」が発火（08）。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-11-0911b.md`。台帳送りは `2026-09-11-00-backlog-0911b.md`。

- 2026-09-11-01-fix-query-normalize-ids.md（✅ 完了・アーカイブ済 ― queryNormalize の ids を配列ガード + 有限数フィルタに正規化（wire からの型外れ値クラスタ解消）。非配列/全不正はフィルタ適用なし）
- 2026-09-11-02-feat-pending-pages-sqlite-panel.md（✅ 完了・アーカイブ済 ―【PBI-P】SQLite 履歴パネルに pending pages セクション新設（renderPendingRegion・panel-local 状態・onChanged ライブ更新・destroy 解除・20s timeout の MANUAL_RECORD）。Export all as Markdown は Export Logs パネルへ移設（新 id + handler target 更新）。`pendingMoreCount`/`recordRequestTimedOut` キー新設。テスト 7 件新設）
- 2026-09-11-03-refactor-status-extras-ssot.md（✅ 完了・アーカイブ済 ― STATUS extras を `SqliteStatusExtras` 単一 field list に統一（StatusResult 継承・decodeStatusExtras を mapped decoder テーブル化・gateway pick を pickStatusExtras 派生に・dashboard 戻り値型 SqliteStatusResult）+ OffscreenResponse union の欠落 6 変数補完）
- 2026-09-11-04-fix-popup-status-cluster.md（✅ 完了・アーカイブ済 ― recordBtn 二重所有の復活を解消（statusPanel からの書き込み全削除・sole-writer 契約回復・LOCKED は badge で伝達）+ btnRequestAllUrls wired ガード + gateway spinner 非所有化 + executeScript 重複統合 + `statusTrustLocked` i18n）
- 2026-09-11-05-test-e2e-version-pin.md（✅ 完了・アーカイブ済 ― e2e ハーネスの '6.7.114' pin 3 箇所を package.json 派生の EXTENSION_VERSION に置換）
- 2026-09-11-06-refactor-tag-condition-unify.md（✅ 完了・アーカイブ済 ― タグ条件を search path へ貫通（buildFtsSearchStatements/buildLikeSearchStatements に tagFilter・FTS は b.id 修飾）+ fallback の手書しフィルタ列を matchesExtraWhere 委譲に（ids 述語が効く）。parametric で text+tag / ids の backend 間一致を pin）
- 2026-09-11-07-refactor-cleansing-reason-unify.md（✅ 完了・アーカイブ済 ― counts→reason 派生を resolveCleanseReason に委譲（空カウントは 'none' に統一・'both' との相反解消）+ preview の count 詳細を badge モジュール経由 i18n 化（`cleansingDetailHard/Keyword` キー新設・配列 substitution 形式））
- 2026-09-11-08-refactor-limits-absorption.md（✅ 完了・アーカイブ済 ― 上限定数 14 箇所を limits.ts へ取り込み（log-forward 3・MAX_QUERY_LIMIT 二重・8MB chunk・MAX_TOKENS_PER_CALL・PII・envelope・error-body・import text・payloadGuard 3・import row/summary cap）+ drift ガード `limits-drift.test.ts` 新設（ガード自身が追加 4 cap を発見して吸収）+ ADR status note）
- 2026-09-11-09-refactor-remove-legacy-panel.md（✅ 完了・アーカイブ済 ―【PBI 16】legacy panel-history 撤去: catalog/factory/HTML セクション/tagEditModal + prod 9 モジュール + legacy テスト 12 ファイル削除（〜−1,600 LOC）。historyFilters を shouldFallbackToTextSearch 1 関数に slim。panelCatalog 18 パネルに更新 + grep ガード `legacy-panel-removal-guard.test.ts` 新設。製品判断 3 件は PBI に記録済み）
- 2026-09-11-10-doc-sync-docs.md（✅ 完了・アーカイブ済 ― ERROR_CODES 8+ コード収録 + パス修正、ARCHITECTURE_MAP に Shared Modules Quick Index 新設 + storage 行修正、DESIGN_SPEC §5.4 に STATUS extras 反映、ADR limit-policy status note、cleansingBadge @layer ヘッダ）

### 2026-09-09 architecture review round 3 ― 6件完了（arch-delivery-loop・0909a ブランチ）

診断（HTML レポート: `/tmp/architecture-review-20260909.html`）→ RICE 採点 → 実装。バッチ1（並列: 01+02 / 03 / 04 / 06・ファイル非重複）→ バッチ2（05・02 着地後）。台帳据え置き 5 項目は `2026-09-05-00-backlog-future.md` の「2026-09-09 round 3 で台帳入り」節。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-09-0909a.md`。

- 2026-09-09-01-fix-limits-ssot.md（✅ 完了・アーカイブ済 ― 上限定数を `src/messaging/limits.ts` に統合（validator/handler/dashboard 事前チェックが同一ソース参照）。実効値維持（validator が先走りのため MAX_IMPORT_ROWS=1000 / MAX_APPEND_IDS=100）、意図的分岐（audit 1000 vs 100000）は名前付き変種化、`importLogsService` の 100_000 は別概念 `IMPORT_TOTAL_ROW_CAP` として命名。drift ガードテスト新設。検証: type-check / lint / 285 tests green）
- 2026-09-09-02-refactor-update-whitelist-ssot.md（✅ 完了・アーカイブ済 ― `handleUpdate` の手写し 31 項を `UPDATABLE_FIELDS` import 化、dashboard 10 項を `DASHBOARD_MUTABLE_SUBSET` に命名し subset テストで固定、payload エイリアス 7 件を `normalizeStorageQuery` 純関数に統合、gateway フラット化 wire 契約を JSDoc 明示、`sqlite-security-integrity.test.ts` を SSOT import pin + ランタイム whitelist 検証に移行。検証: type-check / lint / 421 tests green）
- 2026-09-09-03-refactor-row-codec.md（✅ 完了・アーカイブ済 ― `rowCodec.ts` 新設（mapNamed/mapPositional 統合・rank 注入点 1 箇所）、`buildPlainListStatements` の columns 必須化、IdbVfsBackend 3 mapper と worker 2 mapper を統合。**本番バグ検出・修正: insertBatch の OPFS worker 経路が最終 1 文のみ計数し `inserted/skipped` が wire で欠落（実機 SQLite で実測）**。33 vs 13 列分岐は dashboard 表示劣化を避け spec として維持・決着記録。検証: type-check / lint / 3250 tests green）
- 2026-09-09-04-refactor-export-validator-ssot.md（✅ 完了・アーカイブ済 ― `requiredKeys` 手写し 21 キーを `DEFAULT_SETTINGS` keys − `API_KEY_FIELDS` 派生に置換（旧リストの ~130 キー漏れを是正）、`apiKeyKeys` を SSOT 参照化、blob 保存 12 行 ×2 を `saveJsonToFile` に統合。移行同値テスト 8 件新設。検証: type-check / lint / utils 4348 tests green）
- 2026-09-09-05-refactor-archive-op-codec.md（✅ 完了・アーカイブ済 ― `archiveWireTable.ts` を codec 携行の `ArchiveOpDescriptor` に拡張し、dashboard `callArchive` / SW `runArchive` / offscreen `ARCHIVE_DISPATCH` / worker `proxyArchive` / `StorageBackend` 型 / deps `as` キャストを全て行派生に統一（新 op = 1 行 + worker handler）。`as any` 0 件、コンパイル時双方向 assert 維持。公開 14 関数名・noRetry 契約・応答フィールドは不変。検証: type-check / lint / 5969 tests green + E2E archive 系 green）
- 2026-09-09-06-refactor-strip-engine.md（✅ 完了・アーカイブ済 ― `SelectorRuleDef` テーブル + `stripBySelectors` エンジン新設、パターン系 23 関数をテーブル行化（news/ec/qa/video 4 コピー解消）、bespoke 11 関数は維持。stripCore 522→166 行 / stripExtended 1,049→493 行（−912 行 / −58%）。旧関数は 1 行 delegate として残置し既存テスト無改変でエンジンを検証。重複パターン棚卸し記録（テーブル内 5・cross-table 67、全て残置が正）。検証: type-check / lint / 895 tests green）

### 2026-09-11 architecture review round 4 ― 9件完了（arch-delivery-loop・0911a ブランチ）

診断（HTML レポート: `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260911-1959.html`）→ RICE 採点 → 実装。実行順 = 01 → 02 → 03 → 07（バッチ1・ファイル非重複）→ 04 → 05（バッチ2・statusPanel 共有で直列）→ 06 → 08（バッチ3・offscreen クラスタ）→ 既存 PBI 2026-09-07-15。台帳送り 10 項目 + 小型バグ 8 件は `2026-09-11-00-backlog-0911a.md`。なぜなぜ分析は `/tmp/kilo/whywhy/2026-09-11-0911a.md`。

- 2026-09-11-01-fix-archive-token-scope.md（✅ 完了・アーカイブ済 ― archive token の scope binding を残り 4 subtype（open/update/save/close）に拡張し staging 間リプレイの穴を解消。drift ガードテスト（token-required かつ未バインド subtype の検出）新設。prepare/cleanup は破壊的パラメータ無しで不バインドを明記。検証: scope/token/gateway テスト 38 green）
- 2026-09-11-02-fix-archive-panel-locale-ternary.md（✅ 完了・アーカイブ済 ― archivePanel 復元プレビューの dead ternary（両分岐が英語固定 'Preview ready.'）を i18n キー `archiveRestorePreviewReady` に置換。check-i18n PASS）
- 2026-09-11-03-fix-popup-pending-pages-record.md（✅ 完了・アーカイブ済 ― popup pending pages の実バグ 3 件を修正: dead `type:'record'` message（Save が無記録でページ削除）→ MANUAL_RECORD envelope 化、whitelist 散在キー直書き（settings blob 非対応で恒久的に無効）→ SettingsRepository seam 化、getPendingPages N+1 → ループ外 1 回。旧テストは壊れた挙動を pin していたため新契約に更新）
- 2026-09-11-04-refactor-popup-content-fetch-gateway.md（✅ 完了・アーカイブ済 ― popup GET_CONTENT 3 送信 seam を `ContentFetchGateway`（timeout + permission ladder、transport 注入）に統合。tabContentFetcher.ts 削除。statusPanel の生 callback 2 箇所置換、messageTransport の到達不能 lastError ポーリング削除、btnRequestPermission の listener 積み重ねに wired ガード。dead 経路を pin していたテスト 3 件は promise 契約に意図修正）
- 2026-09-11-05-refactor-cleansing-badge.md（✅ 完了・アーカイブ済 ― hard/keyword/both の badge 表示政策 4 重実装（statusPanel ×2・previewPresenter・systemHandlers）を `src/utils/cleansingBadge.ts`（Layer 0・getMessage 注入）1 テーブルに統合。真理値表テスト新設）
- 2026-09-11-06-refactor-sqlite-status-ssot.md（✅ 完了・アーカイブ済 ― legacy パス定数 4 ファイル 3 流儀を `sqliteMessages.ts` SSOT に統合（drift ガードテスト付き）、STATUS enrichment を `sqliteStatus.ts`（allSettled フィールド隔離 + `indexedDB.databases` feature-detect）に集約。**追加で実バグ修正: offscreenGateway.status() が `idbMigrationV2Done`/`opfsLegacyDbPath`/`idbLegacyDbName` を drop し dashboard 経路で IDB マイグレーション状態が常に欠落**。dual API は役割差のため維持（スコープ調整を PBI 実装メモに記録））
- 2026-09-11-07-fix-dashboard-import-batch.md（✅ 完了・アーカイブ済 ― dashboard import を行毎 N+1 round-trip（MAX_IMPORT_ROWS 往復）から `insertBatch` 1 往復に統合。`recordsRepo.insertBatch` が `skipped` を wire まで保持（旧 `{count}` 潰れ）し dashboard の自前 reconstruct を削除。lastInsertError のみ保持で 99 成功 1 失敗が成功報告になる問題も解消）
- 2026-09-11-08-refactor-storage-backend-capability.md（✅ 完了・アーカイブ済 ― StorageBackend の archive 不可 stub 28+6 重複を `ARCHIVE_UNSUPPORTED_ERROR` 定数 + `archiveUnsupported()` 共有 stub 1 箇所に統合。テストは定数参照で pin。capability クエリと facets 分割は呼び出し経路が無いため不導入（1 adapter = 仮の seam 原則・PBI 実装メモに記録））
- 2026-09-07-15-fix-history-tag-filter-sql-migration.md（✅ 完了・アーカイブ済 ― 保留 3 論点を自律決定して実装: セマンティクス=部分一致維持（FTS trigram は `#` prefix 無し phrase、<3 文字は `tags LIKE`）、性能=better-sqlite3 50k 行実測で LIKE 全走査 median 3.2ms（10s timeout に対し 3 桁余裕・許容）、backend 分岐=統合（PBI-34 divergence 削除・pinning test 無し確認済み）。`TAG_FILTER_FETCH_LIMIT`/`filterRowsByTag`/client slice 削除、`queryPlan.tagFilter` SSOT 化、parametric tag parity テスト新設）

### 2026-09-07 architecture review round ― 7 件完了（16 は 2026-09-11 round 5 の 09 として完了）

（`2026-09-05-00-backlog-future.md` の「次ラウンド再評価」項目 + 型債務返済で発見したドリフトを RICE 採点し PBI 化。2026-09-07。AI slot-runner 統合と fallback 再入ギャップは RICE 低・トリガー未発生で PBI 化せず台帳据え置き）

### 2026-09-07 architecture review round 2 ― 6件完了（arch-delivery-loop・0907a ブランチ）

診断（HTML レポート: `/tmp/architecture-review-20260907-2151.html`）→ RICE 採点 → 実装。バッチ1（並列: 20 / 21 / 25・ファイル非重複で worktree 並列）→ バッチ2（並列: 22 / 23 / 24）。台帳送り 5 項目は `2026-09-05-00-backlog-future.md` の「2026-09-07 round 2 で台帳入り」節。なぜなぜ分析は `/tmp/kilo/whywhy/` 配下に記録。

- 2026-09-07-20-refactor-copy-markdown-button-factory.md（✅ 完了・アーカイブ済 ― copy-markdown ボタン 4 ステップを `createCopyMarkdownButton` factory に統合（labels は解決済み文字列注入で chrome-free 維持）。`copyTextToClipboard` 本番直呼び 2 箇所 → factory 1 箇所。新規テスト 5 件、既存テスト無修正。検証: type-check / lint / utils+dashboard+popup green。commit `79eaae51`）
- 2026-09-07-21-refactor-archive-guard-seam-unification.md（✅ 完了・アーカイブ済 ― cutoff ペア検証を `assertCutoffPair` / `CutoffMismatchError` 1 箇所に（validator は安定文言へのマッピング、worker は fail-closed 維持）、`StagingName` branded type 導入（issueName 戻り値 + `decodeStagingName` 境界デコード）、SW handler の空文字チェック 9 箇所と `void isValidStagingName;` 削除（validator 先行を MessageRouter.validators.test でピン留め）、yasumaroVersion 検査を validator へ寄せ文言維持。検証: 88 ファイル 1278 テスト green。commit `c9d45c1b`）
- 2026-09-07-22-refactor-archive-wire-table-driven.md（✅ 完了・アーカイブ済 ― archive wire 層を `ARCHIVE_WIRE_TABLE`（14 op、コンパイル時双方向 asserts 付き）で統合。重複ブロック 3 箇所（gateway 重複 overload+case、StorageBackend 重複 interface、types 重複 payload）削除、dbMaintenance 転送 14 関数削除（handlers は Backend 直結）、handlers dispatch を `ARCHIVE_DISPATCH` に、service は `callArchive` で共通化（公開 14 関数名維持）。8 ファイルで 449 deletions / 308 insertions。副産物: `archive_preview` 型の `cutoffDate` 欠落修正。テーブルは `src/messaging/`（中立位置）に配置。検証: 全テスト 11,929 / build green（opfsWorker チャンク残存確認）。commits `be0e3289` `67ecc3b4`）
- 2026-09-07-23-refactor-sqlite-history-view-ownership.md（✅ 完了・アーカイブ済 ― sqliteHistoryPanel の描画所有権を View に一本化。Panel 610→198 行（`getElementById` 0 件）、View に `SQLITE_HISTORY_IDS`（唯一所有者）+ `render()` 単一入口 + build/wire ペア。差分/フル 2 経路は維持（旧 renderState は毎回 searchInput.focus() するためフル 1 パス化はフォーカス強奪の a11y 回帰 → 不採用と判断記録）。Model 21 メソッドは不変（台帳で再評価）。検証: dashboard 148 ファイル 2498 テスト / build green。commit `2ebcd52b`）
- 2026-09-07-24-refactor-popup-status-store.md（✅ 完了・アーカイブ済 ― `statusStore.loadActiveTabStatus()` が tabs.query + checkPageStatus を単一所有。statusPanel / recordSession の直呼び解消、`resetRecordButton` にスナップショット省略引数（完了パスは fresh fetch 維持）。`normalizeUrlSafe` を urlUtils に新設し statusChecker プライベート実装削除（headerDetector / PrivacyCache 統合は台帳候補）。補足: 診断の「popup 表示のたびに 2 回 fetch」は実測では誤り（open 時は 1 回）で、価値は seam 1 箇所化 + スナップショット共有足場。検証: popup + urlUtils 856 テスト / 全テスト 11,893 green。commit `aeba5bb8`）
- 2026-09-07-25-refactor-panel-catalog-single-source.md（✅ 完了・アーカイブ済 ― `panelCatalog.ts`（import ゼロの純粋メタデータ 19 パネル、panel-history は hidden legacy として含む）+ `panelFactories.ts`（`Exclude` 型レベル網羅）を新設。main.ts 直登録 10 件 → `registerCatalog` 1 行、`sectionPanelMap` 削除 → 派生、迂回クリック → `getRegistry().navigate()`（sidebar active 同期を onDidNavigate 購読で補償）。同期検証テスト 16 件。検証: dashboard+popup 184 ファイル 3345 テスト green。commit `5fc70fac`）

### 2026-09-07 architecture review round ― 5件完了（autonomous-task-closer）

着手順 = RICE 降順。バッチ1（13/14/18・独立ファイル群でサブエージェント worktree 並列）→ バッチ2（17 → 19・`inMemoryTransport.ts` 競合で直列）。なぜなぜ分析は `/tmp/kilo/whywhy/` 配下に記録。

- 2026-09-07-13-fix-dashboard-i18n-strings-round2.md（✅ 完了・アーカイブ済 ― dashboard 直書き英語 11 箇所を i18n 化。`consented` キーを placeholders `{date}` 付きで新設（日付なしは `consentedNoDate` に分岐）し日本語ロケールでの英語常時表示バグを解消、`cleansingFeedbackView` thead 5 語も同時 i18n 化（innerHTML → th+textContent）。新規キー 14、en/ja 同数、check-i18n PASS。検証: type-check / dashboard 147 ファイル / build green。commit `5a35c542`）
- 2026-09-07-14-refactor-extractor-facade-collapse.md（✅ 完了・アーカイブ済 ― test-support 規約を `src/**/__tests__/helpers/` に確定・TESTING_GUIDE に明文化し `FakeScheduler`/`InMemoryDomainPolicyPort` を移設、`createVisitGate` を ContentKernel に一本化、GET_CONTENT リスナーを deps 注入の `getContentHandler.ts` に切り出し（新規単体テスト 114 行）、entrypoint を名前付き駆動に寄せ、throttle 3 段と privacyDialog re-export を縮約。`.bak` は gitignore 対象で物理削除。振る舞い不変・既存テスト import 変更のみ。検証: type-check / content 744 tests / lint / build（content-extractor.js 維持）green。commits `37700c19` `35676521` `eda005d2`。bench c5 の FakeScheduler import は着地後に検証で検出・修正）
- 2026-09-07-17-refactor-inmemory-delete-drift-doc.md（✅ 完了・アーカイブ済 ― InMemoryTransport の DELETE ソフト/ハード乖離を JSDoc・インラインコメントで明示、削除テスト名を乖離認識型に変更、ガードテスト 3 件（getRecords 残存 / 削除済み UPDATE / 重複検出）で乖離を仕様固定、`dev-docs/TEST_DOUBLES_DIVERGENCE.md` 新設（観点別影響表・is_deleted の正しい用途・将来の追加手順）。検証: type-check / 17 tests / build green。commit `55ee5a58`）
- 2026-09-07-18-refactor-messaging-ublock-type-drift.md（✅ 完了・アーカイブ済 ― `PayloadForType` を `'payload' extends keyof U` 分岐で optional payload 対応（no-payload は `never` 維持）、uniformity テストの `as` 退避を本来のアサートに復元、`isServiceWorkerRequest` 整合テスト追加、ublockParser 側 `UblockRules` を `ParsedUblockRuleset` に rename し `ublockMatcher.test` の `as unknown as` ブリッジを明示変換に置換。項目 2・3 はドリフトなしでクローズ記録。型・テストのみで実行時挙動不変。検証: type-check / type-check:test / validate 全体 green。commit `6b6fabe8`）
- 2026-09-07-19-refactor-remove-opfs-spike.md（✅ 完了・アーカイブ済 ― OPFS feasibility spike を完全削除（格下げ案不採用・根拠を PBI 実装メモに記録）。union・`SQLITE_MESSAGE_TYPES`・`OffscreenOpfsSpikeResponse`・RPC `opfsSpike`・validators・offscreen ハンドラ・background gateway/deps/protocol/readOnlyHandler・`sqliteOperationSecurity.ts` 3 リスト・InMemoryTransport case・dashboard サービス/UI/ロケール・E2E を 35 ファイルで撤去（+84/−306）、`opfsSpike.ts` を git rm。opfsWorker/WASM と CSP は無修正、`opfsSpike-*.js` チャンク消滅を dist 確認、ADR-014 に撤去 Note、CHANGELOG 追記。grep ガードで再発防止。検証: type-check / lint / 全テスト 11869 / build green。commit `01c0da26`）

### 2026-09-07 テスト型債務返済シリーズ（08〜12・全完了）

- 2026-09-07-08〜11-test-type-debt-*.md（✅ 完了・アーカイブ済 ― テストコードの型債務 2,601 errors / 309 files を全量返済。background / dashboard / utils+messaging+\_\_tests\_\_ / popup+offscreen+content+testDir の4バッチを独立サブエージェントで並列返済。型注釈・`vi.mocked()`・非null化ヘルパー・`?.`/`!`/`as` キャストで解消、`@ts-ignore` 新設なし、`src/` 実装は最小変更のみ（`piiSanitizer.MAX_OUTPUT_SIZE` の export 等）、全 vitest グリーン維持。実装バグ 0 件・テスト/実装ドリフト複数を 12 の完了メモに記録）
- 2026-09-07-12-test-type-gate-promotion.md（✅ 完了・アーカイブ済 ― ベースラインラッパー（`check-type-baseline.mjs`・`type-check-baseline.json`・`:raw`・`:baseline`）を撤去し `type-check:test` を素の `tsc --project testDir/tsconfig.json --noEmit` に昇格。ネガティブテスト（型エラー1行 → exit 2）実施。以降テストコードの型エラーは CI で落ちる。permission deny の api-key 系2ファイルはユーザーが一時退避して返済。検証: validate / test:type-safe exit 0）

### 2026-09-07 アーカイブE2E自動化のフォローアップ（着手完了）

- 2026-09-07-05-test-archive-session-reconnect-e2e.md（✅ 完了・アーカイブ済 ― Y5' セッション再接続E2E（archive-recommended-verification.spec.ts に追記）。reload 前後で `archive_status` の open/stagingName/dirty 保持・`archive_query` 継続動作・**初回タブクリック時の mount プローブによるセッション一覧再表示**・dirty フラグの reload 越え保持を検証。手動チェックリストは Y5（file://）のみ残置。検証: validate / 全E2E 35 green）

- 2026-09-07-06-test-archive-shared-migration-fixture.md（✅ 完了・アーカイブ済 ― アーカイブE2E共通fixture化。`openOptionsPage` 統合（3 spec の重複解消）・`migrationSettled`（deferred マイグレーション待ち+封印）・`seedRows`/`runPhaseA`/`isoDateOffset` を dashboardSqliteHelpers へ統合。seedRows の冪等性（UNIQUE制約）を JSDoc 明文化。ベースラインゲートが helper への新規型エラー 4 件を即検出（PBI-04 のゲートが機能した実証）。検証: validate / 全E2E 34 green / -g 個別実行で順序非依存）

- 2026-09-07-04-fix-type-check-test-gate.md（✅ 完了・アーカイブ済 ― type-check:test ゲート修理。`vitest/globals` types + rootDir で globals 未解決 15,532 errors を解消後、**326 ファイル・3,173 件の未型チェックテストの実在型エラー**が顕在化。安全なコードモド（vi 型名前空間 325 件・不要 expect-error 265 件）で 2,601 件まで削減し、残りは**ファイル別ベースラインゲート**（新規エラー・件数増で fail）で守る。逸脱メモに実態差とスコープ分割を記録。検証: validate / test:type-safe exit 0、ネガティブテスト実施）

### 2026-09-07 アーカイブ 手動テストのE2E自動化（着手完了）

- 2026-09-07-01-test-archive-manual-to-e2e-required.md（✅ 完了・アーカイブ済 ― R1〜R3をE2E化（archive_required-verification.spec.ts・TZ 3種×固定epoch seed+文字列cutoff）、R4は既存vitest single-flightで担保。SQLiteリーダー=`better-sqlite3@12.11.1`（CI Node24 ABI137／ローカル Node26 ABI147 のprebuild実測）。`archiveDbReader.ts`共通ヘルパ＋チャンク結合ユニット11件、アーカイブスキーマFTS非存在assert（文字列+実SQLite実行）。**Red で本番バグを検出・修正: SW archiveHandler に archive_export の case が無く download フローが全壊**。検証: validate / E2E 34 green）
- 2026-09-07-02-test-archive-manual-to-e2e-recommended.md（✅ 完了・アーカイブ済 ― Y3/Y4/Y6/G3/G4/G5をE2E化（archive-recommended-verification.spec.ts・実録画との並行 G5 含む）、Y2 は `archiveFallbackRejection.test.ts` 新設（14メソッド×2backend）、G8/R4は既存vitest明文化。**本番バグ2件検出・修正: archive_prepare_incoming / archive_cleanup の応答二重ラップ**（ファイル復元フローが本番で壊れていた）。テスト専用subtype/フラグは追加せず。検証: validate / E2E 34 green）
- 2026-09-07-03-test-archive-manual-partial-automation.md（✅ 完了・アーカイブ済 ― R5を実エンジンfreelist減少のE2E 1ケースで上乗せ（太い行300件seed→clear_allでfreelist確保→Phase B で freelistAfter<freelistBefore・vacuumOk:true を実測）。R6/G6は既存vitestカバレッジをPBIメモに一覧化、G6に複数孤児×両kindのケース追加。検証: validate / E2E 34 green）

### 2026-09-06 アーカイブ 退避作成（着手完了）

- 2026-09-06-02-feat-record-archive.md（✅ 完了・アーカイブ済 ― フェーズA: 日付指定アーカイブ作成。第4subtypeグループ（archive_preview/create/cleanup/export）を確定、opfsWorker archiveCreateHandlers（バッチINSERT 5000/COMMIT・validateArchiveEngine 検証・max_id_at_archive 記録・single-flight・quotaプレフライト）、ダッシュボード Archive パネル（プレビュー集計・チャンクDL・staging掃除）、i18n 22キー。検証: type-check / lint 0 errors / 11783 tests / build / E2E 104 green。実装メモに逸脱（archive_export 追加・E2Eは静的検証＋jsdomユニット）を記録）

### 2026-09-06 アーカイブ 編集モーダル（着手完了）

- 2026-09-06-07-feat-archive-edit-modal.md（✅ 完了・アーカイブ済 ― window.prompt を role=dialog＋aria-modal＋Tab循環＋Esc＋起動要素フォーカス復帰のアクセシブルなモーダルに置き換え（focusTrapManager再利用）。保存時バリデーション（空文字/500字超・role=alert）。i18n 6キー。検証: type-check / lint 0 errors / 11837 tests / build green）

### 2026-09-06 アーカイブ 文言修正（着手完了）

- 2026-09-06-06-fix-archive-backup-wording.md（✅ 完了・アーカイブ済 ― Archiveパネル説明を「退避します…削除できます」→「バックアップします…削除も可能です」に修正（ja/en）。**文言のみ・実装ロジック変更なし**（フェーズAは既に本体不変のコピー ― 分析はPBI内参照）。i18nクリーンアップテスト2件追加、SETUP_GUIDE/FAQ/READMEの用語統一）

### 2026-09-06 アーカイブ 一時オープン（着手完了）

- 2026-09-06-05-feat-archive-temp-open.md（✅ 完了・アーカイブ済 ― **スパイクF-2合格**（実sqlite-wasm 2エンジン共存、`spike-f2-two-engines.test.ts`・記録は plans/ 参照）。archive_open/query/update/save/close/status の6subtype（34型）、worker archiveSessionHandlers（専用engine参照・allowlist検証+migrate・LIKE エスケープ・UPDATABLE_FIELDS whitelist＋isHttpUrl・dirty二重防御・STATUS再接続プローブ）、Archive パネルセッション（検索/一覧/タイトル編集/保存/閉じる・未保存確認）、i18n 15キー。検証: type-check / lint 0 errors / 11830 tests / build / E2E 104 green）

### 2026-09-06 アーカイブ 本体削除・フェーズB（着手完了）

- 2026-09-06-04-feat-archive-purge-staging.md（✅ 完了・アーカイブ済 ― archive_delete_by_staging subtype（トークン＋scopeHash・noRetry）、worker archivePurgeHandlers（3条件DELETE述語＋max_id後着行保護・VACUUMトランザクション外＋freelist検証・quotaプレフライト・single-flight・レジストリ/meta突合せ fail-closed）、archiveStaging レジストリにphase-A scope追加（updateStagingRecord）、Archive パネルにフェーズBボタン（confirm dialog・レガシー開示・vacuumOk注記）、i18n 12キー。検証: type-check / lint 0 errors / 11807 tests / build / E2E 104 green）

### 2026-09-06 アーカイブ 復元（着手完了）

- 2026-09-06-03-feat-archive-restore.md（✅ 完了・アーカイブ済 ― archive_prepare_incoming/restore_preview/restore の3subtype、worker archiveRestoreHandlers（行単位 changes() 集計・skippedInvalid 分類・バッチ 5000/COMMIT・BEGIN IMMEDIATE・single-flight・staging解放）、Archive パネル復元セクション（ファイル入力→staging書込→プレビュー→復元結果）、i18n 15キー。QueryCache は既存の再訪問時クリア機構で充足。検証: type-check / lint 0 errors / 11793 tests / build / E2E 104 green）

### 2026-09-06 アーカイブ 退避作成（着手完了）

- 2026-09-06-01-feat-archive-foundation.md（✅ 完了・アーカイブ済 ― `archiveValidation`（allowlist構造検証＋table_xinfo＋meta突合せ）/ `archiveStaging`（レジストリ・sweep）/ `archiveGuards`（utils・cutoff/isHttpUrl/上限）SSOT化、transport noRetry、トークンscopeHash束縛、**既存全体復元へのアーカイブ拒否ガード**、downloadBlob遅延解放、ERROR_CODES登録。検証: type-check / lint 0 errors / 11748 tests / build green。実装メモにPBI記載からの逸脱（utils配置等）を記録）

### 2026-09-06 autonomous-task-closer ― バッチ1（3件）

- 2026-09-06-04-feat-content-storage-toggle-in-settings.md（✅ 完了・アーカイブ済 ― 設定画面の「コンテンツ保持設定」に本文保存トグル追加。GENERAL_SETTINGS_SCHEMA 登録＋ラウンドトリップテスト＋E2E。検証: type-check / lint 0 errors / 11702 tests / build green）
- 2026-09-06-05-feat-priority-model-display.md（✅ 完了・アーカイブ済 ― Priority (Failover Order) に実モデル名（明示 → ストレージ設定 → カタログデフォルト）を表示。`resolveModelDisplayName` 新設、自動解決値は `dataset.resolved` で保存時に省略。13 tests 新規）
- 2026-09-06-06-feat-domain-subdomain-matching.md（✅ 完了・アーカイブ済 ― ドメインフィルタにサブドメイン自動マッチング（デフォルトOFF）追加。`matchesDomainPattern`/`evaluateCachedAllow`/ライブ・キャッシュ両パスにトグル伝播。ラッパーの引数握り潰し問題をテストで検出・修正）

### 2026-09-05 Architecture Round 3（arch3 診断） ― 7 件完了

backlog: [2026-09-05-00-backlog-arch3.md](../dev-docs/archived/pbi/2026-09-05-00-backlog-arch3.md)。着手順 = RICE 降順（ファイル番号 NN）。依存なし。

- 2026-09-05-01-refactor-recording-outcome.md（✅ 完了・アーカイブ済 ― outcome 政策を RecordingOutcome に集約。catch 分岐＋pending＋通知のペアリングを1 seam に。pipeline 58 tests green）
- 2026-09-05-02-refactor-provider-skeleton-template.md（✅ 完了・アーカイブ済 ― HTTP 2 社の generateSummary 骨格を基底テンプレート化（hooks のみ残す）。BuiltIn/testConnection は対象外。循環回避のため transport は dynamic import。ai 214 tests green）
- 2026-09-05-03-refactor-logger-wave4.md（✅ 完了・アーカイブ済 ― core 配線の注入化（initLogger/resetLoggerWiring）＋eslint 反転。chrome なし駆動テスト追加。logger 35 tests green、lint 0 errors）
- 2026-09-05-04-refactor-cache-liveview-deletion.md（✅ 完了・アーカイブ済 ― getCacheState live-view（~60行）削除。9 テストファイルを typed seam＋振る舞いアサーション＋fake timers に移行。background 全 1297 tests green）
- 2026-09-05-05-refactor-alarm-registry.md（✅ 完了・アーカイブ済 ― 5 系統を AlarmRegistry テーブルに集約（flush/immediate 本体共有・失敗統一ログ・daily-purge の await 漏れ解消）。alarm 193 tests green）
- 2026-09-05-06-refactor-popup-record-session.md（✅ 完了・アーカイブ済 ― 記録 choreography を RecordSession 状態機械に集約（ForceRecordFlow 削除・5コールバック束解消・二重起動ガード）。statusPanel のデッド hook と onclick 書き換えを削除。popup 833 tests green）
- 2026-09-05-07-refactor-envelope-guard.md（✅ 完了・アーカイブ済 ― envelope accept/reject を政策テーブル＋順序付きパイプラインに集約。router の trust/strict 順序は不変。matrix 8 tests + wrapper 198 tests green）

### 2026-09-04 フレーキーテスト安定化（1 件） ― 完了

- 2026-09-04-18-test-flaky-stabilization.md（🧪 2pt ― 負荷下フレーキー 5 ファイルの機構診断に基づく安定化。clock 注入（aiUsageTracker）・StepExecutor delay 注入（RecordingPipeline、リトライテスト 11 秒→1ms 未満）・cap 不変式アサーション化（tagCooccurrenceCap）・mutex リセット + mock 衛生（idb-migration）・vitest forks cap 8。**検証: `npm test` 3 連続 0 failed（11,449 passed）+ make clean test EXIT=0**）

### 2026-09-04 Architecture Round 2（0904b 診断） ― 7 件完了

実装済み（2026-09-04、branch 0904b、`make clean test` EXIT=0・graphify update 済）。アーカイブ: `dev-docs/archived/pbi/2026-09-04-1[1-7]-*.md`。将来的な遡及候補（helpers deep-scan wire-or-delete / tokenizer 署名化 / trendReport 分離）は `2026-09-04-00-backlog-arch2.md` に記録。

### 2026-09-04 ベンチ履歴トレンド表示（1 件） ― 完了

- 2026-09-04-10-feat-bench-trend-report.md（✨ 2pt ― 蓄積済み `micro-<日付>.json` から指標トレンドを HTML レポートに表示。trend.mjs 集約 + sparkline セクション + CLI 配線、外部参照ゼロ維持。テスト 89 harness green・bench:check PASS）

### 2026-09-04 パフォーマンス最適化 8 件（ベンチ基盤先行） ― 8 件完了

backlog: [2026-09-04-00-backlog-perf.md](../dev-docs/archived/pbi/2026-09-04-00-backlog-perf.md)。着手順 = ファイル番号（NN）。**01 が残り 7 件の依存元**（実測ベンチ基盤）。
全 8 件完了（2026-09-04、branch 0904b）。`bench:check` PASS（gated カウンタ全改善: c5 schedule_calls -99% / c6 query_calls -93% / c1 encode -75% / c2.L p99 -49% / c3 M p95 -55%）。08 のみ方式 B 実装後にベンチで逆効果（+53〜178%）が判明し revert・計測ベースでクローズ。02 の単発タイマー化に伴う untrusted scroll 報告経路は deferred 評価（1 秒）で復活済み。アーカイブ: `dev-docs/archived/pbi/2026-09-04-0[1-8]-*.md`、HTML レポート設計は `2026-09-04-09-spec-bench-html-report.md`（実装済み・同梱）。

### 2026-09-04 0902a レビュー由来（重複・dead-code 7件→3PBI） ― 3件完了

- 2026-09-04-01-fix-api-key-list-ssot.md（RICE 60 ― `apiKeyFields.ts` SSOT新設。storagePort/settingsMigrationの二重定義を解消、drift検出テスト追加。type-check / lint / 関連46 tests / build green）
- 2026-09-04-02-fix-domain-filter-duplication.md（RICE 2.4 ― `evaluateCachedAllow`共有ヘルパー抽出、`parseAndValidate`に`isValidDomainPattern`統合（新`domainValidator.ts`で循環回避）、dashboard保存時検証を単一seamに。113 tests green）
- 2026-09-04-03-cleanup-review-dead-exports.md（chore ― RequiresPrivacy/Markdown、Slice系4型、domainFilter singleton、RedactingStoragePortを削除。redact関数は維持、DESIGN_SPECIFICATIONS同期。64 tests green）


### 未 PBI 化のトリガー
- **なし。** PBI 06 の効果確認は 2026-09-01 に実施済み（未達 → 06b/06c を実装し達成）。残債は `../dev-docs/archived/pbi/2026-08-31-00-backlog.md` の「06d 候補」に記録（将来候補統合台帳にも収録）

### archived PBI の DoD 乖離監査（2026-09-01）
`autonomous-task-closer` で archived PBI のチェックボックスと実コードを照合。実害ありは PBI-22（対応済み）のみ。表記のみの乖離を各 archived PBI の実装メモに追記済み。特記:
- `2026-08-29-12-fix-crypto-policy-ssot` ― 中核実装済み、2 項目未達 → `2026-09-01-05` に切り出し実装・アーカイブ済み
- `2026-08-24-03-refactor-sqlite-consolidation` ― 部分実装（`storageMaintenance.ts` の動的 import 未解消、実害低）。追加 PBI 化は見送り
- `2026-08-30-05-feat-cleansing-offscreen-delegation` ― PoC 品質（flag OFF で本番未使用）。追加 PBI 化は見送り

---

### 2026-09-05 Architecture Round 4（arch4 診断） ― 7 件完了（全行アーカイブ済み）

backlog: [2026-09-05-00-backlog-arch4.md](../dev-docs/archived/pbi/2026-09-05-00-backlog-arch4.md)。着手順 = RICE 降順（ファイル番号 NN）。依存なし。

- 2026-09-05-01-refactor-provider-backedge.md（✅ 完了・アーカイブ済 ― 中立テーブル＋述語を低層に新設し逆辺2本を切断。catalog は spread で drift 不能に。template は静的 import に復帰。utils 2453＋ai 218 tests green）
- 2026-09-05-02-refactor-pending-merge-lock.md（✅ 完了・アーカイブ済 ― merge＋truncate を pendingPatchPolicy に抽出し mutate 経由に。retryCount は backoff 継承に。interleave 新規テスト付き。queue green）
- 2026-09-05-03-refactor-popup-feedback.md（✅ 完了・アーカイブ済 ― pass-through 2 件＋専用テストを削除しセッション private 化。fetcher/flow の spinner 注入も除去。popup 827 tests green）
- 2026-09-05-04-refactor-visit-reporter.md（✅ 完了・アーカイブ済 ― 共有ビルダー buildVisitStats に一本化＋label 参照を注入化。force retry 最小形は意図的と確定。matrix 8 tests。content 414 green）
- 2026-09-05-05-refactor-sanitizer-seam.md（✅ 完了・アーカイブ済 ― 5 政策サイトを checkPromptSafety テーブルに集約（MEDIUM 明示 pass、文面同一、リテラル比較で既存モック無修正）。matrix テスト付き。274 tests green）
- 2026-09-05-06-refactor-visit-admission.md（✅ 完了・アーカイブ済 ― 純粋政策関数＋retry＋判定フローを visitAdmission に集約。loader 3分岐→単一フロー、port 2 impl 共有化、shim 削除。content 426 green）
- 2026-09-05-07-refactor-pending-queue.md（✅ 完了・アーカイブ済 ― 5 Whys で facade 狭窄を棄却（多層防御は意図的）。真の欠陥 clearExpiredPages のロック外 set を withOptimisticLock 化＋競合回帰テスト。pending 45 green）

### 2026-09-05 Checking Team レビュー由来（review-fixes 残候補） ― 15件完了（autonomous-task-closer）

backlog: [2026-09-05-00-backlog-review-fixes.md](../dev-docs/archived/pbi/2026-09-05-00-backlog-review-fixes.md)（#12-26 を PBI 化 → 全件実装・アーカイブ。NN 17-31）。着手順 = backlog RICE 順。バッチ1（小規模 10 件: 17/18/19/20/24/25/26/27/30/31・controller-direct＋サブエージェント併用）→ バッチ2（21 層逆転・28 barrel 移行）→ バッチ3（23 版移行ウィンドウ・22 再同期）→ バッチ4（29 スパイク）。

- 2026-09-05-17-fix-ratelimiter-write-debounce.md（RICE 1400 ― 認証失敗バースト時の session+local 二重書き込みをデバウンス合体、ロックアウトは即時フラッシュ維持。commit `58209313`）
- 2026-09-05-18-refactor-domain-matching-unify.md（RICE 1400 ― `matchesPattern` 3 コピー（domainUtils/urlSkipper/domainFilterCache deprecated）を単一共有パスに集約。3 コピーは意味論同一と確認。commit `cd9db5ef`）
- 2026-09-05-19-refactor-errorutils-split.md（RICE 800 ― スコープ補正の実態: 非推奨 shim `errorMessages.ts` 削除。shim テストのユニーク 2 アサーション（技術情報非漏洩・機密マスキング）を errorClassification.test に移植。commit `6091f697`）
- 2026-09-05-20-fix-popup-status-label.md（RICE 800 ― ステータスサマリーアイコンに可視テキストラベル追加（data-i18n・en/ja・check-i18n PASS）。欠落キー `statusPublicPage` も補修。commit `65dd4114`）
- 2026-09-05-21-refactor-layer-inversion-neutral.md（RICE 700 ― 唯一の background→popup 層逆転（consent モジュール import 4 箇所）を `src/utils/storage/` 中立層移動で解消。テスト vi.mock 6 件更新。commit `8471535d`）
- 2026-09-05-22-fix-legacy-dual-write-resync.md（RICE 600 ― LEGACY_DUAL_WRITE 再有効化時の SQLite→レガシー再同期を実装。トリガーは MANUAL-ONLY と決定（PBI 実装メモ・ADR・CHANGELOG 記録）。commit `a49bdb7f`）
- 2026-09-05-23-fix-protocol-version-window.md（RICE 600 ― envelopePolicy 政策テーブル内に N-1 マイナー版受理ウィンドウ（deprecation log + flag）を導入。trust/size 検証は不変。リリースノート記載済み。commit `1e4e7a98`）
- 2026-09-05-24-fix-dashboard-i18n-strings.md（RICE 500 ― dashboard の英語ハードコード 4 箇所を i18n 化（en/ja・check-i18n PASS）。commit `0327b37f`）
- 2026-09-05-25-fix-popup-focus-trap.md（RICE 320 ― 未配線 3 系統ダイアログに focusTrapManager を配線（新規 18 tests）。commit `fcd13631`）
- 2026-09-05-26-fix-pending-queue-bounds.md（RICE 320 ― pending キューに絶対上限（drop-oldest）＋TTL クランプ追加。lock 規律不変。commit `f3d75606`）
- 2026-09-05-27-fix-download-path-guard.md（RICE 360 ― 4 つの download 呼び出しの filename に `sanitizePathSegment` を適用（本番消費者ゼロだった util を活性化）。commit `7676a3e8`）
- 2026-09-05-28-refactor-utils-dump-cleanup.md（RICE 200 ― storage barrel のテスト参照を直接 import へ移行（115 files・net −1,468 行）。barrel は tranco dynamic import の意図的設計につき維持・残置理由を記録。commit `577acdc6`）
- 2026-09-05-29-backlog-sqlite-backend-consolidation.md（RICE 83・スパイク ― 4 層スタックの現状マップと整理案（推奨: レガシーサンセット Option A）を `dev-docs/dig-findings-2026-09-05-sqlite-backend-consolidation.md` に提出。副次発見: opfs-async-main デッドパス・InMemoryTransport ソフトデリート乖離・fallback 再入ギャップ）
- 2026-09-05-30-fix-validate-fast.md（RICE 18 ― `validate:fast` = validate:json + lint + type-check + `vitest run --changed`。CONTRIBUTING に使い分け追記。commit `cf74ec41`）
- 2026-09-05-31-fix-wasqlite-license.md（RICE 1.8 ― スコープ補正: 上流 license フィールド欠落は SBOM 空表記のみが実害。`scripts/generate-sbom.mjs` で人間検証済み license 補正テーブルを適用。commit `00cc7c07`）

検証: `npm run validate` 相当（type-check clean / lint 0 errors / test 11,658 passed / build OK）。

### 2026-09-05 Architecture Round 5（arch5 診断） ― 6件完了

backlog: [2026-09-05-00-backlog-arch5.md](../dev-docs/archived/pbi/2026-09-05-00-backlog-arch5.md)。実行順 = Phase 1-2（review-fixes）着地後、ラウンド内 RICE 降順。全タスク SDD（サブエージェント実装＋タスクレビュー）で実施し最終全体レビュー READY TO MERGE。

- 2026-09-05-11-refactor-dashboard-sqlite-sender-unification.md（RICE 28.8 / Strong ― DASHBOARD_SQLITE sender 4 箇所・retry 4 層を `DashboardGateway`（`src/messaging/` へ移設）1 module に統合。retry は opt-in option で吸収、getSqliteStatus は変換層化、diagnostics の迂回解消（SQLite + TEST 系送信）、`decodeOpfsSpikeReport` 厳密版を validators に移設、sender 所在 grep ガード新設。impl `f8552fdc` + fix `66776e8e`、1 fix cycle）
- 2026-09-05-12-refactor-content-seam-micro-batch.md（RICE 12.0 / Worth ― `watchDynamicContent` 1 signature 化（kernel 側 2 面削除）・`cleansingExecuted` フィールド + kernel 注入 sender 経由の通知移動（utils chrome-free 化・recount-only 誤送信回避）・visitAdmission header/errorDetail・dead seam 削除。commit `9e99a7a`）
- 2026-09-05-13-refactor-extract-orchestration-collapse.md（RICE 8.75 / Strong ― candidate/body 二重経路 ~80 行を共有 internal step `runCleanseAndExtract` に折り畳み、cleansedReason 判定 ×3→×1。entry 2 種と ByteMeter 計測順序は維持（bench c1/c4 連続性実測確認）。commit `b6300f55`）
- 2026-09-05-14-refactor-history-panel-lifecycle-narrowing.md（RICE 5.0 / Worth ― lifecycle 配管 8 method を `onNavigateIn`/`onNavigateOut` に狭窄（interface 27→21）・`invalidateCache` 政策集約・契約テスト新設。double-init の pendingInit leak を意図的修正として文書化。impl `56909d90` + fix `3d7978ea`、1 fix cycle）
- 2026-09-05-15-refactor-provider-testconnection-hoist.md（RICE 4.5 / Worth ― `_getAllowedUrls` 逐語同一 2 コピー（旧 PBI 2026-08-07-01 指摘）と応答 cap 3 定義を base に引き上げ（`MAX_AI_HTTP_RESPONSE_BYTES` + `getAllowedUrlsForRequests()`）。impl `b6b09ca1` + docs `8c52f230`）
- 2026-09-05-16-refactor-bench-trend-report-split.md（RICE 3.3 / Worth ― htmlReport から trendReport モジュール分離・escapeHtml を format.mjs へ移動。commit `3d32b6da`）

最終全体レビュー（99702d16..3d32b6da）: READY TO MERGE。クロスタスク討議 1 件（クレンジング badge 通知が body フォールバック経路でも発火するのは旧非対称の修正として意図的・CHANGELOG 記載）＋ carried Minor 10 件すべて ACCEPT AS-IS。

### 2026-09-05 Checking Team レビュー由来（review-fixes）第2弾 ― 6件完了

- 2026-09-05-01-fix-remove-all-urls-permission.md（RICE 7200 ― `optional_host_permissions` から `<all_urls>` を削除し個別ドメイン列挙のみに。manifest.test.ts に不在アサーション新設。commit `58a894c1`）
- 2026-09-05-05-fix-retention-defaults.md（RICE 3600 ― `SQLITE_RETENTION_DAYS` デフォルト 365 日（無制限放置の解消）＋両境界無制限時の警告表示（i18n en/ja）。commit `856fa3ab`）
- 2026-09-05-06-fix-fts-rebuild-condition.md（RICE 3200 ― FTS 再構築条件を `ftsCount === 0` → `ftsCount < baseCount` に緩和し部分インデックスを自動修復。commit `5d67e218`）
- 2026-09-05-07-fix-migration-string-match.md（RICE 2800 ― 冪等判定を `pragma_table_info` 存在確認ベースに変更し、許容パターンを `IDEMPOTENT_DDL_ERROR_PATTERNS` 定数としてテスト固定。commit `5d67e218`（06 と同一コミット））
- 2026-09-05-09-fix-popup-width-constraint.md（RICE 2000 ― popup 幅を min 360/max 420 の許容範囲方式に緩和し、翻訳ラベルを持つボタン/toggle の nowrap を解除。commit `f99a333d`）
- 2026-09-05-10-fix-recording-default-state.md（RICE 2000 ― 初回 OFF（同意ゲート）をピン留め、記録可能タブで `●` バッジ常時表示、オンボーディングに記録範囲説明を追加（i18n en/ja）。commit `99702d16`）

第1弾（02/03/04/08）と合わせ review-fixes 01-10 は全件完了。backlog #11（retry 成否返却）も PBI 化なしで完了（commit `80660334`）。

### 2026-09-05 Checking Team レビュー由来（review-fixes）第1弾 ― 4件完了

- 2026-09-05-02-fix-crypto-token-fallback.md（RICE 6400 ― `generateToken` を fail-closed 化（secure RNG なしで throw）し `Math.random` フォールバックを物理削除。confirmTokenManager-failclosed 3 tests。commit `eebc9c66`）
- 2026-09-05-03-fix-message-validator-limits.md（RICE 3600 ― `VALIDATOR_LIMITS` 定数テーブルで ValidVisit content 1MB・ManualRecord title 500/content 1MB・SQLite search 1000/import rows 1000・2MB/restore_db 10MB/append ids 1000 を超過拒否。validators-limits 7 tests。commit `6ecd5a30`（04 と同一コミット））
- 2026-09-05-04-fix-url-scheme-validation.md（RICE 3600 ― MANUAL/PREVIEW/SAVE_RECORD の payload.url に http/https 以外のスキーム（javascript:/data:/ftp 等）と不正形式を ValidationError で拒否。commit `6ecd5a30`（03 と同一コミット））
- 2026-09-05-08-fix-api-key-decryption-wipe.md（RICE 2400・レビュー唯一の High ― 復号失敗フィールドを空文字化せず元の暗号文を保持し `unrecoverable` リストで通知、後続書き込みでも暗号文を保全。settingsMigration-unrecoverable 3 tests。commit `bf85fac4`）

付随して backlog の **#11（retry 系エントリが常に成功を返す）も PBI 化なしで完了**（`retryObsidianWrite` が obsidianDuration の有無で成否を返す。retryObsidianWrite-result 3 tests。commit `80660334`）。4 新規テストスイート計 24 tests green（vitest）。

### 2026-09-03 0902a ブランチレビュー由来の CRITICAL 修正 ― 5件完了

- 2026-09-03-01-fix-ssrf-allowlist-bypass.md（RICE 4.8 ― `isAllowedProviderBaseUrl` を CIDR 範囲で堅牢化。0.0.0.0/8, 127.0.0.0/8, 169.254.0.0/16 の範囲ブロック追加、整数/hex IPv4 デコード、IPv6 ブロック (::1/::ffff:/fc00/fe80)。BDD テスト 38 件。type-check / lint / build green）
- 2026-09-03-02-fix-trust-policy-orphan-singleton.md（RICE 4.8 ― TrustPolicy の orphan fallback を撤廃し `getTrustDbAdmin().getPolicy()` に委譲。TrustDecision は `this.admin.getPolicy()` を毎回 lookup し stale cache を排除。BDD テスト 13 件。type-check / lint / build green）
- 2026-09-03-03-fix-dashboard-confirm-token-fail-closed.md（RICE 10.8 ― dashboardGateway の confirm-token を fail-closed 化。token 取得失敗時に IPC を送らず `SqliteResult` エラーで返す。BDD テスト 16 件。type-check / lint / build green）
- 2026-09-03-04-fix-domain-filter-mode-inversion.md（RICE 5.4 ― DomainFilter の `isAllowedCached` / `CacheAdapter` が mode を無視し blacklist を whitelist として反転していたバグを修正。`isDomainInList` ヘルパ抽出、mode thread、cache に mode 追加。BDD テスト 44 件。type-check / lint / build green）
- 2026-09-03-05-cleanup-orphan-exports-dead-mocks-shim-importers.md（RICE 0.9 ― orphan exports 削除 (withLockViaPort, PROVIDER_REGISTRY, isDomainTrusted convenience)、dead vi.mock 除去 2 件、7 prod importer を optimisticLock → storageTransaction に移行、`optimisticLock.ts` 物理削除。type-check / lint / build green）


### 2026-09-04 dashboard テスト confirm-token ハンドシェイク対応 ― 1件完了

- 2026-09-04-01-test-dashboard-confirm-handshake.md（RICE 8.0 ― PBI 03-v1 の fail-closed 化で破壊的操作が2段階送信になったことに dashboard 系テスト 56件が未対応だった問題を解消。shared ヘルパ `__tests__/helpers/dashboardSqliteMock.ts`（subtype ルーティング）を新設し 4 ファイルを移行。付随して lockContract.test.ts の削除済み optimisticLock import も修正（commit d567547c）。119 tests green）

### 2026-09-03 Architecture Deepening Round 2026-09-03b ― 7件完了（Trust / Retry / Pipeline / Composition / Provider / SQLite）

- 2026-09-03-01-refactor-trust-seam-consolidation.md（RICE 12.0 ― globalThis registry 廃止。TrustDbKernel の `__trustDbKernel` 登録と TrustPolicy の `__TrustPolicyClass` を削除。`getTrustPolicy()` を `getTrustDbAdmin().getPolicy()` 委譲に、TrustDecision は `admin.getPolicy()` 毎回 lookup で stale 排除。Admin/Kernel に `isInitialized()` 追加で fail-closed 維持。158 tests green）
- 2026-09-03-02-fix-retry-policy-ai-false-positive.md（RICE 9.6 ― `isNetworkError` から `lower.includes('ai ')` を削除。ADR 2026-08-27 列挙語（network/fetch/timeout/offline/econnrefused/enotfound）+ connection/unavailable のみに限定。境界テスト 5 件追加。type-check / lint / build green）
- 2026-09-03-03-refactor-pipeline-consolidation.md（RICE 6.0 ― PipelineKernel(60行 thin loop)を RecordingOrchestrator.executeInternal に inline 化し削除。sole state owner 化でセマンティクス集約。89 tests green）
- 2026-09-03-04-refactor-staged-context-branding.md（RICE 4.8 ― StagedContext<S>/ContextStage 等 dead branding を削除。createInitialContext/assertStage 撤去、RetryContext を RecordingContext に。type-check / lint / build green）
- 2026-09-03-05-refactor-composition-root-typed.md（RICE 4.0 ― setSqliteHealthCheck/getSqliteHealthCheck の module-global ペアを削除。ensureStorageQuota の fallback chain を単純化、manifest onReady wiring 撤去。storageMaintenance テスト追加。type-check / lint / build green）
- 2026-09-03-06-refactor-provider-catalog-split.md（RICE 2.7 ― isAllowedProviderBaseUrl(124行)を providerSecurityPolicy.ts に分離。catalog は re-export で後方互換。61 tests green）
- 2026-09-03-07-refactor-sqlite-gateway-single-seam.md（RICE 2.0 ― sendDashboard の重複 Promise.race を sendDashboardRaw に統一。dashboardGateway テスト 16件 green）

### 2026-09-03 Architecture Deepening 0903 ― 7件完了

- 2026-09-03-01-refactor-storage-concurrency-primitive.md（RICE 720 ― `StorageTransaction` deep module（`withLock`/`withAtomic` 2メソッド）に統合。`optimisticLock`/`keySerializer` を shim 化、`SettingsRepository` の `isChromePort` 分岐を撤去、`InMemoryStoragePort` の explicit `_version` 対応と contract test 18件追加。type-check/lint/test/build green）
- 2026-09-03-02-refactor-provider-catalog-unification.md（RICE 213 ― `ProviderCatalog` を deep module 化。`providerRegistry` を shim 化、`RemoteAIService` の switch を委譲に、`aiProviderCatalogView` の `KEY_TO_INPUT_ID` を `storageKeyToInputId` 関数に。type-check/lint/test/build green）
- 2026-09-03-03-refactor-recording-orchestrator-modes.md（RICE 186 ― `retryPolicy` 抽出と `retrySteps` コンパイル完了、typed Context は `contextBuilder.ts`（211行）に抽出、`StepDeps` の `?? sqliteClient` fallback 削除、`pickDefined` spread を builder に置換。288 tests green）
- 2026-09-03-04-refactor-trustdb-seam-split.md（RICE 168 ― `TrustDbAdmin`（mutation）と `TrustPolicy`（readonly）の 2 seam に分割。`trustDb.ts` shim を物理削除（04b commit: 64609768）。`STORAGE_KEY` を `StorageKeys.TRUST_DB` に集約、`settingsReader` を `SettingsRepository` 経由に、全 prod caller を `getTrustDbAdmin`/`getTrustPolicy` に移行（16 files）。227 tests green）
- 2026-09-03-05-refactor-recording-cache-split.md（RICE 80 ― `SettingsCache`/`UrlCache`/`PrivacyCache` 3モジュールに TTL 分離。`RedactingStoragePort` で `redactSettingsApiKeys` を委譲。`RecordingCacheInstance` を 3 cache compose の true facade に。42 tests green）
- 2026-09-03-06-refactor-domain-filter-unification.md（RICE 58 ― `DomainFilter` を single seam に統合。`wildcardToRegex` 一本化、`domainFilterCache` の blacklist 空配列 TODO 解消、`CacheAdapter` 第2 adapter で seam を実在化、TTL は construction param に。37+ tests green）
- 2026-09-03-07-refactor-sqlite-gateway-fidelity.md（RICE 12 ― `OffscreenGateway`（131行）と `DashboardGateway`（67行）に hop 分割。`InMemoryTransport` の `ORDER BY` を `localeCompare` に修正、`sanitizeFtsTerm`/`QUERY_CAPS`/`matchesExtraWhere` を共有化。`sqliteClient.ts` shim を物理削除（07b commit: 8f1d956d）。14 contract tests green）

- 2026-09-03-08-fix-daily-note-path-placeholder-discoverability.md（RICE - ― `dailyNotePathPlaceholder` を `092.Daily または raw/YYYY-MM` に、`dailyNotePathHelp` を ja/en 追加、`entrypoints/options/index.html` に help-text 追加、`docs/FAQ`/`SETUP_GUIDE` に月次例追記、`dailyNotePathBuilder` に 3ケース追加。build 後の dist で placeholder と help-text を目視確認、validate green）

詳細な 5 Whys は `/tmp/kilo/whywhy-remaining.md` に記録。

### 2026-09-02 i18n チェック誤検知修正 ― 1件完了

- 2026-09-02-01-fix-i18n-check-false-positive.md（RICE 300 ― check-i18n.mjs:84 の配列への `in` 演算子バグ修正。`Object.keys()` の戻り値（配列）に `in` を使っていたため全 1,247 キーが「extra」と誤判定。オブジェクト照合に修正し、extra キー検出を warn→fail に昇格。比較ロジックを i18n-core.mjs に抽出し 16 テストを追加。Models.dev プロバイダー例の Perplexity→Hugging Face 修正も含む。release:check 7/7 PASS（i18n 警告 0 件）、validate PASS）

### 2026-08-31 Architecture Deepening 0831a ― 6件全完了（PBI 01〜06）

- 2026-08-31-01-fix-settings-dual-truth.md（RICE 2160 ― `SettingsRepository` への一本化。`settingsStore.legacy.ts` / `settingsStore.ts` を削除し、`storage.ts` barrel を SettingsRepository 委譲に切り替え。旧 re-export を settingsMigration / urlWhitelist / storageMaintenance / savedUrlRepository へ振り直し。34 call sites + 約 90 テストファイルの import を移行。`getAll()` の scattered fallback を `__getAllScatteredFallback` test 専用 seam に分離。ADR `2026-03-20-default-settings-single-source.md` に Phase 4 追記。type-check / lint / test / build green）
- 2026-08-31-03-fix-trustdb-god-module.md（RICE ― trustDb god module を `TrustDbKernel`（lifecycle + 単一 `chrome.storage` 読取 + 単一 `withOptimisticLock`）/ `TrustPolicy`（`isDomainTrusted` / `isTrancoDomain` seam）/ `ManagedCollections`（userTlds / sensitive / whitelist 束ね）に分割。`trustDb.ts` は re-export shim に。settings アクセスを注入可能な `settingsReader` port 化し、ADR 2026-08-20 の循環 1 を解消。dead code の `whitelistStore.ts` / `sensitiveDomainStore.ts` を削除。DESIGN_SPEC §5.5 新設 + ADR 2026-08-20 に解消記録。11109 tests green。残: 破損 DB 復旧の手動 e2e 確認のみ）
- 2026-08-31-06-feat-provider-catalog.md（RICE ― Speculative。`ProviderCatalog` を単一 seam として先行実装。csp / cspSettings / DiagnosticsCollector / getMaxContentChars を Catalog 駆動化。DESIGN_SPEC §11.3 新設。再評価トリガー（次 provider 追加時）を backlog に明記。11109 tests green。**2026-09-01 効果確認 → 未達（約 20 ファイル分散）→ 06b/06c を実装して達成**、下記フォローアップ参照）
- 2026-08-31-05-feat-sqlite-gateway-unification.md（RICE ― 2 つの RPC スタックを `SqliteGateway`（query/mutate/maintain/status + 統一 `SqliteResult<T>`）に統合。`SqliteClient` / `dashboardSqliteService` を委譲 shim に。`queryPlan.ts` に WHERE 生成を集約し `IdbVfsBackend` / `searchHandlers` の重複を削除。`StorageBackend` を `Queryable` / `Mutable` に分割。dashboard hop の二重 `categorizeError` を修正。`OffscreenTransport` の 2nd adapter として `InMemoryTransport`（stateful in-memory store、chrome.* 不要）を実装。DESIGN_SPEC §5.4 追記。11117 tests green。フォローアップ: 未接続の `BrowsingLogRepository.ts`（PR #87 由来）の整理）
- 2026-08-31-02-feat-recording-orchestrator.md（RICE 480 ― `RecordingOrchestrator` の単一 `record(data, opts)` seam に集約。`PerUrlMutexMap` の static 共有マップを削除し、container singleton の `perUrlMutexMap` を pipeline deps に配線して cross-instance の URL 直列化を回復（**duplicate-entry race の修正**）。`buildRecordingPipelineDeps` identity 関数を削除。`RecordingPipeline` facade から `recordWithPreview` を削除。DESIGN_SPEC §8.3 新設。11117 tests green。フォローアップ: `RecordingPipeline` facade / `createRecordingPipeline` の完全撤去（blast radius 大、別 PBI））
- 2026-08-31-04-feat-composition-manifest.md（RICE 210 ― Service Worker composition root を宣言的 `compositionManifest.ts`（`CompositionEntry[]` = `{ key, factory(container), singleton, onReady? }`）に。`createBackgroundServices` は manifest の register ループに縮小（import 36→16）。`dashboardSqliteClient` / `dashboardSqliteHandler` alias を composition から除去（後者は router 経由）。`setPendingWriteQueue` / `setSqliteHealthCheck` の副作用を `onReady` に局所化。`deps` フィールドは持たず factory が `resolve` する設計（型推論パズルを回避）。DESIGN_SPEC §2.2 新設 + ADR 2026-08-20 に循環 2 の配線整理を追記。11117 tests green）

### 2026-09-01 0831a フォローアップ / DoD 乖離監査 ― 6件完了

- 2026-09-01-05-fix-crypto-policy-ssot-followup.md（archived PBI 2026-08-29-12 の DoD 未達 2 項目。**VULN-035**: `exportLogsService.exportJson()` に HMAC 署名（`version: 2`）、`importLogsService.importFromJson()` に署名検証ゲート。無署名（旧 v1）/ 改竄ファイルは拒否（旧ログ JSON は再インポート不可）。**VULN-039**: `hmacKeyStore` の署名鍵・ラップキー生成を 2 ロック（outer→inner）で直列化、`confirmTokenManager` のトークンマップ RMW を `withTokenMap()` で直列化。各 concurrency テスト付き（fix なしで fail 確認済み）。CHANGELOG / PRIVACY 更新。PR #103/#104。11116 tests green + e2e 28 passed）
- 2026-08-27-22-feat-unify-messaging-transport.md（archived PBI の受け入れ基準「`ChromeMessageSender` が削除されている」が未達だったため PR #102 で対応。`src/utils/retryHelper.ts` を全削除、`src/content/contentMessageSender.ts`（`MessageTransport` アダプタ）を新設、`visitReporter` / `contentKernel` / `extractor` / `previewFlow` を移行。実装メモに 2 段階完了を追記。11107 tests green）
- 2026-09-01-04-refactor-provider-ui-catalog-driven.md（PBI 06 効果確認の対応 06c ― ダッシュボード provider UI 層を `ProviderCatalog` 駆動に。`registry` に UI メタデータ（labelI18nKey / fieldPlaceholders / supportsCustomPrompt / settingsBlockKind）を追加。新規 `aiProviderCatalogView.ts`（`renderProviderOptions` / `renderProviderSettings`）で A/B 両レイアウトと custom-prompt select を catalog 駆動に。`index.html` の `<option>` グループ ×4 と 7 個の `<div id="*Settings">` を削除し `#providerSettingsMount` に集約。`aiProviderLabels.ts` 依存を撤去、`settings/aiProvider.ts` の `AIProviderElements` を `{ select; settings: Record<...> }` に一般化。`CustomPrompt.provider` 型を lm-studio/ollama に拡張（ランタイムは既に対応、型/UI のみの不足 = バグ修正）。conformance test 拡張。PR #97/#98/#99。11136 tests green + e2e 185 passed）
- 2026-09-01-03-refactor-provider-catalog-consolidation.md（PBI 06 効果確認の対応 06b ― `ProviderCatalog` のデータソースを `PROVIDER_REGISTRY` 1 箇所に統合。`CSP_DOMAINS` / `LABELS` / `CONTENT_CHARS_KEYS` の 3 独立表と `src/utils/aiProviderLabels.ts`（provider label の 2 コピー目）を削除。`urlWhitelist.ts` の 3× コピペを catalog loop 化。`DiagnosticsCollector` / `diagnosticsPanel` の provider 列挙を catalog 由来に。新規 `providerCatalog.test.ts` で half-wired provider を検出。挙動変更なし。PR #96。11117 tests green）
- 2026-09-01-02-refactor-browsinglog-repository-decision.md（RICE ― 未接続の `src/dashboard/BrowsingLogRepository.ts`（PR #87 由来、296 行、consumer / test ゼロ、PBI 05 の Gateway リファクタに未追従）を削除。`dashboardSqliteService.ts`（Gateway 委譲済み）を唯一の dashboard SQLite 経路に確定。`ServiceResult` / `isServiceError` の重複を解消。アーカイブ済み PBI 2026-08-27-18 の未達だった「去就決定」チェックを追認。11117 tests green）
- 2026-09-01-01-refactor-recording-pipeline-facade-removal.md（RICE ― PBI 2026-08-31-02 の残余。`RecordingPipeline` facade クラス + `createRecordingPipeline` + `buildRecordingPipelineDeps` を削除。`RecordingOrchestrator.record(data, opts)` を唯一の recording 経路に。`RecordOptions.settings` を追加し `recordingHandlers` の `execute(data, settings)` → `record(data, { settings })` に移行。`RecordingRunner`（`record` 一つ）の narrow interface で deps 注入。~12 テストファイルを orchestrator seam に移行（`.execute` → `.record`、`makeRecordingLogic` を orchestrator 生成に）。DESIGN_SPEC §8.3 を orchestrator 前提に書き換え。11117 tests green）

### 2026-08-30 VulnHunter 2026-08-29 監査対応 ― 13件完了（PR #67-#81）

サブエージェント並列 + TDD で実装。各 PR は `main` にマージ済み、全 CI green。

- 2026-08-29-01-fix-regex-safety.md（PR #68 ― `ublockParser/constants.ts` の `DOMAIN_VALIDATION` を線形 label-wise 検証に置換し 30ドット 8秒超の ReDoS を封鎖。`urlSkipper.matchesPattern` を `wildcardToRegex`（5個上限）に統一。`domainFilter` 保存時に両モードのリストを検証。VULN-025/026）
- 2026-08-29-02-fix-markdown-sanitizer-boundary.md（PR #81 ― `sanitizeForObsidian` に HTML エンティティ化（`&`→`&amp;` 先行、`<`/`>`）を追加。既存 `sanitizeForMarkdownLinkText` の適用漏れ 4 箇所（legacy formatter / obsidianSyncService / gistSyncTarget のタイトル、タグ連結2経路）を解消。VULN-001/008/047）
- 2026-08-29-03-fix-response-body-caps.md（PR #81 ― `readBodyCapped` / `readJsonCapped` を新設（ストリーミング読み取り + バイトカウンタ、`ResponseBodyTooLargeError`）。8 シンク（obsidianConfigValidator / obsidianClient 10MB+1MB / FETCH_URL / trancoUpdater 50MB / Gemini×2 / OpenAI×2 / gistSyncTarget）を置換。Gist 素 fetch 3 箇所を `fetchWithTimeout` 経由に。VULN-013/015/027/054/055）
- 2026-08-29-05-fix-query-limit-clamp.md（PR #69 ― `queryPlan.ts` に `clampLimit(raw, cap, fallback)` を新設（非有限/非正→fallback、`Math.max(1, Math.min(cap, floor(raw)))`）。5 シンク（queryPlan / readOnlyHandler×3 / auditHandlers / IdbVfsBackend / recordsRepo）に配線。fts:100000 / plain:1000 の 2 cap 温存。VULN-017/021/048/049）
- 2026-08-29-07-fix-lock-cas-correctness.md（PR #81 ― `trancoUpdater.ts` の更新ループを try/finally 化し恒久ロックアウト解消。`trustDb.ts` の CAS を `(current) => mergeTrustDatabase(current, localSnapshot)` に（新規 `mergeTrustDatabase.ts` ― ユーザー編集リストは和集合、tranco/bloom は新しい側、非破壊）。ロック API 契約テスト追加。VULN-028/029）
- 2026-08-29-09-fix-fetch-redirect-ssrf.md（PR #70 ― FETCH_URL の fetch に `redirect: 'error'` + `response.redirected` チェック。`fetchWithRedirectGuard`（`redirect: 'manual'` でホップ毎 `validateUrlForFilterImport` 再適用、最大5ホップ）を新設。ADR `2026-08-29-fetch-redirect-policy.md`。VULN-016）
- 2026-08-29-10-fix-log-integrity.md（PR #81 ― `logger/neutralize.ts` を新設（`\n`→可視区切り `" ⏎ "`（U+23CE、製品が出力する区切り記号）、ANSI CSI 除去、C0 制御文字除去。PII マスク後に適用）。LOG_FORWARD の `_source` を `deriveLogSource(sender)` で sender 由来に固定、payload `source` は `_sourceHintUntrusted` に。VULN-019/044）
- 2026-08-29-11-fix-storagefallback-mutate.md（PR #73 ― `storageFallback.ts` に `private async mutate<T>(fn)` を新設（mutex → load → fn → save、try/finally）。update/hardDelete/toggleStar/clearAll/purgeOldRecords/purgeContent の 6 ミューテータを経由化。insert/insertBatch は同一 mutex の bespoke 維持（ID 確保が I/O 副作用のため）。VULN-022）
- 2026-08-29-15-fix-pending-whitelist-orphan-key.md（PR #71 ― `pendingPages.ts` の `addDomainsOrPathsToWhitelist` が camelCase `'domainWhitelist'` に読み書きしていた orphan key バグを `StorageKeys.DOMAIN_WHITELIST`（`'domain_whitelist'`）経由に統一。既存値を保持して追記。機能不全の解消。C14 から分離）
- 2026-08-29-16-fix-cas-verify-write-serialization.md（PR #79 ― 29-04 の残 4 サイト。`keySerializer.ts` を新設（`runSerialized` ― microtask promise チェーンで key 粒度直列化、timer 非依存で fake-timer 互換、idle 時同期実行 fast path）。`optimisticLock.ts` の verify→write を bracket。MarkdownBufferManager.flush / pendingStorage add・remove / logger storageAdapter.append に適用。VULN-003/005/012/050）
- 2026-08-29-17-fix-local-export-retention.md（PR #78 ― 29-08 の VULN-004。`localMarkdownExportRetention.ts` を新設（download ID 記録 上限200、`purgeExpiredDownloadRecords` で `chrome.downloads.erase`、retention 30日）。`flushBufferedExports` がフラッシュ後にキー削除。`MarkdownBufferManager` の日次バッファを `MAX_DAILY_BUFFER_ENTRIES`=2000 で上限化）
- 2026-08-29-18-fix-secondary-compute-input-caps.md（PR #77 ― 29-08 の VULN-041/051/053。`computeLimits.ts` を新設（`MAX_TAGS_PER_RECORD`=50 / `MAX_SENTENCES_FOR_TEXTRANK`=200 / `MAX_TAG_CLUSTER_TAGS`=50）。tagCooccurrence の二重ループ前・TextRank 前・tagClusterPanel の共起計算前に cap。browsingLogCodec に書き込み側 tag cap。5000文 TextRank 21,572ms→~20ms）
- 2026-08-30-15-feat-llm-output-quality-guard.md（PR #72 ― `llmOutputGuard.ts` を新設（`isDegenerateOutput` ― repetition / lowDiversity / highlyCompressible のいずれかで縮退判定、notSentence は補助のみ、名前付き閾値定数）。`privacyPipeline._processCloudResult` の `parseTagsFromSummary` 後に単一チェックポイントとして組込み、縮退時はフォールバック文字列 + `addLog(WARN)`。`historyEntryRow.ts` で表示時マスク）

**部分着地で `pbi/` に残置**: 29-04（2/6サイト・PR #74）、29-08（3/7指摘・PR #75）、29-13（AC1/4/5/6・PR #76）、29-14（AC2-6・PR #81）。付随して lint 修正（PR #80）、PBI 索引整備（PR #67）もマージ。

### 2026-08-30 plan/0830-backlog-execution ― 17件完了（Wave0-3）

- 2026-08-29-04-fix-storage-rmw-serialization.md（Wave0 verify green をもってアーカイブ ― 変異テスト green で再スキャン代替）
- 2026-08-29-06-fix-trust-boundary-consistency.md（06a loader+offline `ad019810` + 06b token+permission `d85fbf3f` ― e2e cold cache SW await、offline force:false、confirm_token パーアクション化、権限ラダー）
- 2026-08-29-08-fix-resource-boundary-caps.md（Wave0 verify green）
- 2026-08-29-12-fix-crypto-policy-ssot.md（`4958c243` ― cryptoParams SSOT 600k、KEK session-only、RateLimit local永続化、HMAC先行化）
- 2026-08-29-13-fix-import-pipeline-safety.md（29-12 に HMAC 統合済みとしてアーカイブ）
- 2026-08-29-14-fix-security-hardening-code-quality.md（Wave0 verify green）
- 2026-08-29-19-fix-cspvalidator-self-allow.md（Wave0 verify green）
- 2026-08-30-12-feat-cleansing-i18n-expanded-patterns.md（`282ec5e4` ― 37パターン追加、テキストマッチで誤爆回避）
- 2026-08-30-04-investigate-cleansing-single-pass-benchmark.md（`da4d2075` ― 100/500/1000要素で 84/388/772ms、要1パス検討）
- 2026-08-30-06-feat-cleansing-presets.md（`76ab00e5` ― presets 4種、migrateToPreset、customガード）
- 2026-08-30-09-test-cleansing-corpus-ci.md（`0950661d` ― 10サイト + check-cleansing-corpus）
- 2026-08-30-02-feat-cleansing-semantic-classification.md（`d1eb75b0` ― x-具体化、決定木化）
- 2026-08-30-01-feat-cleansing-readability-scoring.md（`f2a58e22` Spike + `40252dd8` 閾値120 ― 33%→100%）
- 2026-08-30-14-refactor-cleansing-observability-funnel.md（`b6b6d7de` ― removedByReason/funnel）
- 2026-08-30-11-feat-cleansing-transparency-dual-payload.md（`b6b6d7de` ― originalContent/dualPayload）
- 2026-08-30-13-feat-cleansing-spa-dynamic-content.md（`b6b6d7de` ― watchDynamicContent）
- 2026-08-30-03-feat-cleansing-shadow-dom-traversal.md（`b6b6d7de` ― querySelectorAllDeep）

残置: なし（全PBI完了）、バックログ索引はアーカイブ済み

### 2026-08-30 バックログ索引アーカイブ

- 2026-08-29-00-backlog-vulnhunt-audit.md（VulnHunter監査バックログ ― 全16件の実体PBIがアーカイブ済みのため本文書も移動）
- 2026-08-30-00-backlog-cleansing.md（クレンジング改善バックログ ― 全14件の実体PBIがアーカイブ済みのため本文書も移動）
- 2026-08-31-00-backlog-ui-visibility.md（UI/デザイン視認性バックログ ― 全1件の実体PBIがアーカイブ済みのため本文書も移動）

- 2026-08-30-05-feat-cleansing-offscreen-delegation.md（`e7540e66` ― Offscreen委譲 PoC、feature flag OFFでフォールバック）
- 2026-08-30-10-feat-whitelist-adapter-auto-generation.md（`7faaad20` ― generate-whitelist-adapter.mjs、候補17セレクタ計測＋LLMプロンプト）

- 2026-08-30-07-feat-cleansing-per-site-override.md（`45ae459d` ― DOMAIN_CLEANSING_OVERRIDES、perSiteOverride、options UI）
- 2026-08-30-08-feat-cleansing-feedback-loop.md（`5ad9e055` ― feedbackQueue 50件FIFO、popup報告/Dashboard一覧）

### 2026-08-31 ライトモード視認性改善 完了

- 2026-08-31-01-fix-light-mode-visibility-dashboard.md（RICE 32.4 ― B分離型 AIプロバイダー設定（`.b-priority-row` / `.b-provider-details` / `.b-provider-summary` / `.b-priority-handle` / `.ai-layout-toggle`）のハードコード暗色（`#27272a` / `#18181b` / `#3f3f46` / `#a78bfa` / `#e4e4e7`）を `--color-*` トークンに置換（CSS は PR #84 `9e240f60` で着地）。`--color-*` は `dashboard.css:95` の `@media (prefers-color-scheme: dark)` で反転するため、別 `@media` ブロック不要でライト＝紙色 `#f8fafc`/`#ffffff`、ダーク＝墨色 `#161b22`/`#0d1117` を自動で使い分ける。`.ai-layout-toggle` の未定義 `--color-surface` フォールバックで常時 `#27272a` を描画していたバグも解消。単体テスト `tests/dashboard/aiProviderBLightMode.test.ts`（CSS ソースのトークン使用と暗色直値の不在をアサート）、E2E `testDir/e2e/dashboard-light-mode.spec.ts`（ビルド後 options CSS を最小 DOM に適用し `page.emulateMedia({ colorScheme })` で light/dark の背景 computedStyle を検証、chromium + firefox で 6 ケース green）。BDD「ハードコード残存検出」: `grep "#27272a\|#18181b\|#3f3f46" entrypoints/options/dashboard.css` → 0 件、ビルド後 `dist/**/options-*.css` の該当ルールも全て `var(--color-*)`。type-check / validate（10839 tests）PASS）

### 2026-08-29 リリース前チェックのブロッカー解消 完了

- 2026-08-29-01-fix-release-check-blockers.md（RICE 4800 ― i18n 未翻訳4キー（`modelsDevDialogTitle`/`tabAll`/`tabAggregator`/`tabOthers`）を en/ja に追加し check-i18n を PASS に。branches カバレッジは14ファイルへのテスト追加（88.94%）に加え、node_modules の `eslint` 欠落で失敗していた `eslint/__tests__` 2スイートを `npm install` で解消して 90.02% に回復させ、ゲート余裕確保のため permissionManager / onboardingWizard / privacySettings / manualContentFetcher / sourceManager の5ファイルにテストを追加し 90.41%（+47 branches）。欠落していたローカル生成物 `sbom.json` を `npm run generate-sbom` で再生成。`release:check:fast` 7/7 PASS / `validate` PASS / 10580 tests PASS）

### 2026-08-28 RateLimiter/SessionAlarms Service化 完了

- 2026-08-27-24-feat-service-rate-limiter-session.md（RICE 135 ― `src/utils/rateLimiter.ts`（マスターパスワードのブルートフォース制限）を `RateLimitService(Clock, StoragePort)` に、`src/background/sessionAlarmsManager.ts`（自動ロック用 chrome.alarms 管理）を `SessionAlarmService(AlarmPort, Clock, StoragePort, SendMessageFn)` にクラス化。両モジュールの既存エクスポート関数はデフォルトインスタンス委譲の薄いラッパーとして維持し呼び出し元（`masterPassword.ts`/`service-worker.ts`/`createBackgroundServices.ts`）は無改修。`src/utils/ports.ts` に `Clock`/`StoragePort`/`AlarmPort` の3 seam を新設。`src/utils/storage/authGuard.ts` を新設し `encryptionSession.ts` の `getOrCreateEncryptionKey` が直接 `chrome.storage.local` を読んでいた IS_LOCKED チェックを `authGuard.isLocked()` 1 seam に置換。`InMemoryStorageArea`/`FakeClock`/`FakeAlarmPort` で NTP skew（session/local の `lockedUntil` 不一致）・二重ロック・タイマーリスナー重複登録防止を chrome global mock なしに単体テスト（15件新規）。type-check / 8394 tests PASS）

### 2026-08-28 Sync Batch Runner 抽出完了

- 2026-08-27-23-feat-extract-sync-batch-runner.md（RICE 180 ― `GistSyncTarget`/`ObsidianSyncService` から `SyncBatchRunner`（`listPending`/`markSynced` port）と `isCredentialConfigured`（`SettingsReader` 注入）を抽出し重複バッチロジックを一元化。`ObsidianSyncService.isConfigured` の `chrome.storage.local` 直参照ドリフトも解消。type-check / 該当テストスイート PASS）

### 2026-08-27 Review Findings ― 8件完了（3バッチ並列）

- 2026-08-27-01-fix-payloadguard-oom-allocation.md（RICE 3000 ― `payloadGuard-comprehensive.test.ts:268` の 100MB+1 配列生成を `customLimits` 小値テストに置換。OOM を解消し 37 tests 292ms でパス）
- 2026-08-27-02-fix-browsinglogcodec-nan-infinity.md（RICE 900 ― `browsingLogCodec.ts` に `toFiniteNumber` ヘルパーを追加し `NaN/Infinity` を `null` に正規化、`url` は `??` に修正。テスト期待値を `null` に更新。type-check / 8710 tests PASS）
- 2026-08-27-03-fix-migrations-gist-index-error-handling.md（RICE 480 ― `migrations.ts` の GIST index catch を `already exists` のみに限定、`MIGRATION_SEQUENCE` も同様に `duplicate column name`/`already exists` のみに限定。テストに `already exists` 正常系を追加。type-check / 8710 tests PASS）
- 2026-08-27-04-fix-fts-sanitizer-unification.md（RICE 320 ― `schema.ts:sanitizeFtsTerm` に `OR/AND/NOT/NEAR` 除去を追加し `sqliteQueryBuilder.ts` と統一。`schema-query-utils.test.ts` の期待値を `foo bar 2` に修正。type-check / 8710 tests PASS）
- 2026-08-27-05-fix-lrucache-capacity-zero.md（RICE 160 ― `lruCache.ts` に `maxSize<=0` ガードと `has` チェックを追加し不変条件を保持、テストを `size===0` に修正。type-check / 8710 tests PASS）
- 2026-08-27-06-fix-storagefallback-id-waste-alias.md（RICE 157.5 ― `storageFallback.ts` の `insert` は重複チェック後に ID 確保、`insertBatch` は既存/バッチ内重複を事前フィルタし `allocateIds` を必要分のみに。type-check / 8710 tests PASS）
- 2026-08-27-07-fix-offscreen-security-test-assertion.md（RICE 100 ― `offscreen-security-comprehensive.test.ts:96` に `expect(result).toBe(false)` と `expect(responses).toHaveLength(0)` を追加し偽陽性を解消。type-check / 8710 tests PASS）
- 2026-08-27-08-chore-remove-dead-code-imports.md（RICE 100 ― `migrations-comprehensive` の `vi`/`shouldThrow`/`origExec`/`queryCallCount`、`storageFallback` の `vi`/`StorageQuery`、`sqliteQueryBuilder` の `StorageQuery` を削除。type-check / 8710 tests PASS）
- 2026-08-27-00-backlog-review-findings.md（8件のRICEスコアリングバックログ ― なぜなぜ分析と依存整理）

### 2026-08-27 Coverage ― 4件完了（1バッチ4並列）

- 2026-08-27-09-test-content-coverage-90.md（RICE 427 ― `content` 72.94%→98.52% / Branches 90.38%。`visitGate` に clock 注入した 8パターン + `extractor` に jsdom で `loadSettings`/`throttle`/`checkVisitConditions` を直叩き。`extractor.ts` の私的関数を export 化。519 files 8909 tests PASS）
- 2026-08-27-10-test-offscreen-coverage-90.md（RICE 408 ― `offscreen` 86.52%→92.95%。`recordsRepo` 46%→100% / `backendResolver` 56%→100% / `opfsWorkerProxy` 72%→94%。3ファイルに 91 tests 追加。519 files 8909 tests PASS）
- 2026-08-27-11-test-offscreen-engine-context-coverage-90.md（RICE 240 ― `offscreen/sqliteEngineContext` 86.85%→95.77%。`_doInit` の 3分岐と 15s タイムアウトを fakeTimers で検証。1ファイル 40 tests 追加。519 files 8909 tests PASS）
- 2026-08-27-12-test-background-migration-coverage-90.md（RICE 150 ― `background/migration` 87.82%→91.73%。`migrationState` 57%→100% / `serviceContainer` 73%→93%。2ファイル 29 tests 追加。519 files 8909 tests PASS）
- 2026-08-27-00-backlog-coverage.md（4件のRICEスコアリングバックログ ― 全分類 90% ゲート達成計画）

### 2026-08-27 Adversarial Review ― 17件完了（Wave1-5 計5バッチ）

- 2026-08-27-13-fix-payloadguard-byte-length.md（RICE 4800 ― `payloadGuard.ts:36` を `TextEncoder.byteLength` に修正し絵文字で1MB迂回を封鎖。37 tests PASS）
- 2026-08-27-14-fix-manual-content-fetcher-rate-limit.md（RICE 320 ― `recordingHandlers.ts:190` の `checkRateLimit` を `skipAi` 外に移動し全 MANUAL_RECORD でレート制限。34 tests PASS）
- 2026-08-27-15-fix-pending-pages-xss.md（RICE 4800 ― `pendingPages.ts:33` を `escapeHtml(page.url)` に修正し Stored XSS を封鎖。15 tests PASS）
- 2026-08-27-16-fix-ssrfguard-localhost.md（RICE 420 ― `ssrfGuard.ts:11` の `BLOCKED_PATTERNS` に `isPrivateIpAddress` と `localhost` 明示チェックを追加。23 tests PASS）
- 2026-08-27-17-fix-pii-credit-card-regex.md（RICE 600 ― `piiSanitizer.ts:82` に連続16桁パターンを追加し Luhn 検証で PCI 流出を防止。70 tests PASS）
- 2026-08-27-18-fix-ublock-cache-shallow-copy.md（RICE 720 ― `ublockParser/cache.ts:108` を `structuredClone` に修正しキャッシュ汚染を防止。49 tests PASS）
- 2026-08-27-19-fix-trustdb-bloom-hash.md（RICE 93 ― `bloomFilter.ts:162` を `sha256HexSync` に置換し旧データ移行パス追加。221 tests PASS）
- 2026-08-27-20-fix-permission-manager-dos.md（RICE 960 ― `permissionManager.ts:105` にドメイン検証と上限100件を追加し quota 枯渇を防止。45 tests PASS）
- 2026-08-27-21-fix-optimistic-lock-toc.md（RICE 225 ― `optimisticLock.ts` の `_postWriteVerificationEnabled` をデフォルト true にし TOCTOU を検出。34 tests PASS）
- 2026-08-27-22-fix-page-state-shallow-copy.md（RICE 320 ― `pageState.ts:109` を配列スプレッドで独立コピー化し汚染を防止。4 tests PASS）
- 2026-08-27-23-fix-extractor-boolean.md（RICE 320 ― `extractor.ts:158` を `=== true || === 'true'` に修正し文字列反転を防止。143 tests PASS）
- 2026-08-27-24-fix-per-url-mutex-leak.md（RICE 315 ― `perUrlMutex.ts:81` で `acquired` 失敗時も `map.delete` し永残を防止。78 tests PASS）
- 2026-08-27-25-fix-confirm-token-best-effort.md（RICE 140 ― `confirmTokenManager.ts` を `chrome.storage.session` のみ+再試行に一本化し乖離を防止。6 tests PASS）
- 2026-08-27-26-fix-ublock-domain-validation.md（RICE 280 ― `ublockParser/constants.ts:43` から `*` 除外し `validateDomain("***")` を拒否。47 tests PASS）
- 2026-08-27-27-fix-domain-verifier-endswith.md（RICE 420 ― `domainVerifier.ts:68` を `=== tld || endsWith("."+tld)` に修正し広範誤信頼を防止。221 tests PASS）
- 2026-08-27-28-fix-saved-url-non-atomic.md（RICE 140 ― `savedUrlRepository.ts` を単一 `withOptimisticLock` に統合し不整合を防止。20 tests PASS）
- 2026-08-27-29-fix-mutex-timeout-race.md（RICE 140 ― `Mutex.ts:68` に `has` ガードと `allocateTaskId` ラップを追加し二重resolveを防止。78 tests PASS）
- 2026-08-27-00-backlog-adversarial.md（17件のRICEスコアリングバックログ ― Hacker 9 / Maintainer 8）

### 2026-08-27 Adversarial Fixes 7件 ― 2バッチで完遂

- 2026-08-27-05-fix-ssrfguard-zero-ip.md（RICE 3600 ― `ssrfGuard.ts:87` に `0.0.0.0/8` ブロック追加。`isPrivateIpAddress('0.0.0.0')` が `true` を返す。23 tests PASS）
- 2026-08-27-06-fix-opfs-worker-sql-exec.md（RICE 1200 ― `opfsWorker.ts:276` の `SQL_EXEC`/`SQL_QUERY` と `types.ts` の `SQL_EXEC`/`SQL_QUERY` を削除し任意SQL実行を封鎖。519 files 8909 tests PASS）
- 2026-08-27-07-fix-manual-fetcher-ssrf.md（RICE 1200 ― `manualContentFetcher.ts:88` に `validateUrl(blockLocalhost:true)` を追加し private IP へのタブ生成を防止。164 tests PASS）
- 2026-08-27-08-fix-backup-restore-trigger.md（RICE 270 ― `backupHandlers.ts:70` に `sqlite_master type='trigger'` 検証を追加しトリガー付きDBの復元を拒否。109 tests PASS）
- 2026-08-27-09-fix-saved-url-atomic.md（RICE 180 ― `savedUrlRepository.ts` は既に `withAtomicSavedUrls` で単一トランザクション化済み。7 tests PASS）
- 2026-08-27-10-fix-page-state-duplicate.md（RICE 160 ― `pageState.ts:64` を `DEFAULT_KEYWORDS` の `...` に置換し二重管理を解消。`contentCleaner.ts` の `DEFAULT_KEYWORDS` を export 化。170 tests PASS）
- 2026-08-27-11-fix-mutex-deadlock.md（RICE 140 ― `Mutex.ts` は既に `has` ガードと `allocateTaskId` ラップでデッドロック対策済み。78 tests PASS）
- 2026-08-27-00-backlog-fixes.md（7件のRICEスコアリングバックログ）

### 2026-08-27 PBI-12 QueryPlanner ― Phase 0-3 完了

- 2026-08-27-20-feat-unify-content-visit-pipeline.md（RICE 336 ― `contentKernel.ts` 新設で `extractor.loadSettings` の 77行テーブル駆動を一本化、`domainPolicyPort` で `loader`/`domainPolicy` の TTL 二重管理を解消。`ContentKernel` に `StoragePort`/`DomainPolicyPort`/`Clock`/`Scheduler` を注入。350 tests PASS）
- 2026-08-27-12-feat-unify-sqlite-storage-backend.md（RICE 288 ― Phase 0: `searchHandlers.ts` に `domain`/`starred`/`date` の extraWhereSql を追加。Phase 1: ADR `2026-08-27-limit-policy.md` で LIMIT 2種温存を確定し `QuerySpec` 型と `buildQuerySpec` 純粋関数を `src/offscreen/queryPlan.ts` に新設。Phase 3: `IdbVfsBackend.query` と `FallbackStorage.query` を `QuerySpec` に移行し `limit`/`order` を一括生成。type-check / 49 offscreen tests PASS）
- 2026-08-27-13-feat-consolidate-recording-pipeline.md（RICE 420→252 ― Phase A-1: `PipelineKernel` を新設し `RecordingPipeline.executeInternal` の `PerUrlMutexMap` + `StepExecutor` + `previewBreakpoint` ロジックを委譲。`RecordingPipeline.record()` は facade に縮退。`stepExecutor` に `isNetworkError` ガードを追加し論理エラーが offline queue に載らないように。`extractSentencesStep` の `ErrorStrategy` を `RETRY` から `BEST_EFFORT` に正し ADR `2026-08-27-pipeline-offline-guard.md` を作成。type-check / 20 Pipeline tests PASS）
- 2026-08-27-19-feat-extract-sanitize-preview-presenter.md（RICE 213 ― `maskNavigator.ts`/`previewView.ts`/`previewPresenter.ts` に分割し `sanitizePreview.ts` を 443行→34行 Facade に縮小。`MaskNavigator` 純粋化で jsdom 不要、`PreviewPresenter` が `resolvePromise` と `ResizeObserver` を所有。30 files 648 tests PASS）
- 2026-08-27-18-feat-consolidate-dashboard-rpc.md（RICE 120→720* ― `dashboardSqliteService.ts` の `queryLogs`/`searchLogs` 45行×2重複を `withRetry` に抽出。type-check / 26 dashboard tests PASS）
- 2026-08-27-22-feat-unify-messaging-transport.md（RICE 420 ― `MessageTransport` を新設し `typed ExtensionMessage` + `CURRENT_PROTOCOL_VERSION` + `MessageValidator` + `RetryPolicy` を 1 seam に統合。`ChromeTransport` / `ImmediateTransport` で local-substitutable。`types.ts` の3ラッパを thin alias に縮退。type-check / 125 messaging tests PASS）
- 2026-08-27-14-feat-collapse-sqlite-engine-context.md（RICE 210 ― `sqliteEngineContext` を `SqliteEngineHost` の薄い alias に縮小。`SqliteEngineHost` を新設し `private #state` で 4 State を集約、`Mutex` で `init` 直列化。`IdbVfsBackend`/`OpfsWorkerBackend`/`backendResolver` の型を `SqliteEngineHost|SqliteEngineContext` に拡張。type-check / 36 tests PASS）
- 2026-08-27-15-feat-deepen-settings-repository.md（RICE 257 ― `Settings` を `StoragePort` 1-seam に統一。`storagePort.ts` 新設、`settingsMigration.ts` から `rawEncrypted` 削除、`SettingsRepository` を `StoragePort` 1-seam に書き換え。type-check / 55 tests PASS）
- 2026-08-27-03-investigate-legacy-migration-sunset.md（RICE 6.0 ― 終息判断基準を 3ヶ月 (2026-11-27) かつ報告0件と明文化。診断表示の運用実績を条件に PBI-04 の WASM 統合を延期。type-check PASS）
- 2026-08-27-04-refactor-consolidate-wasm-bundles.md（RICE 3.5 ― `vendor/wa-sqlite` は既に削除済みで残り3種は移行コード起因のため 03 の終息まで統合不可と結論。WASMバンドル監査で4種の由来をSHA1で文書化。type-check PASS）
- 2026-08-27-16-feat-fold-opfs-worker-handlers.md（RICE 160 ― `handlers.ts` に `withTransaction` ヘルパを抽出し `crudHandlers`/`purgeHandlers`/`IdbVfsBackend` の3箇所の `BEGIN/COMMIT/ROLLBACK` 重複を一本化。type-check / 44 tests PASS）
- 2026-08-27-17-feat-merge-history-panel-mvc.md（RICE 154 ― `Controller+State` を `HistoryModel` に集約し `Query/View` は委譲維持。`historyStateReducer` を内部再利用。`sqliteHistoryPanelState.test.ts` 30ケース+`Controller` 8ケースを Model 単体へ移管。type-check / 178 tests PASS）

### 2026-08-27 Autonomous Task Closer ― 2件完了（PBI-01/02 並列1バッチ）

- 2026-08-27-01-fix-remove-unused-vendor-wa-sqlite.md（RICE 15.0 ― `vendor/wa-sqlite/` の未参照WASM成果物3ファイルを削除。`node_modules/wa-sqlite` 経由でバンドルされるためビルド・移行機能に影響なし。`build-wasm.sh` は古いvendorコピー手順のため再ビルド手順書は保存せず削除。`npm run build` で4種wasmが同一ハッシュで生成されることを確認。type-check / 8399 tests PASS）
- 2026-08-27-02-feat-migration-status-diagnostics.md（RICE 25.0 ― 診断パネルに旧DB移行状態（OPFS/IDB）を表示。`idb_migration_v2_done` を SQLite status プロトコル・offscreen・dashboard service 経由で診断パネルに反映。`renderMigrationSection` で両フラグtrue時「完了」、それ以外は「未完了（該当データがない場合を含む）」と内訳を表示。日英i18n 9キー追加。`diagnosticsPanel.migration.test.ts` に2ケース追加。type-check / 8399 tests PASS）

### 2026-08-25 Architecture Deepening（arch-delivery-loop）0825a ― 4件完了（Wave1 3並列 + Wave2 1直列）

- 2026-08-25-01-refactor-storage-obsidian-facade.md（RICE 32.0 ― `SettingsRepository`に`getObsidianConfig()`/`getAiProviderConfig()`/`getPrivacyConfig()` facade 3本を追加しObsidian 6/AI 19/Privacy 5キーの取得を`getMany` 1回で完結。`OBSIDIAN_STORAGE_KEYS`/`AI_STORAGE_KEYS`/`PRIVACY_STORAGE_KEYS`をローカルミラー定数で重複化しLayer違反を回避、`ServiceContainer`に`settingsRepository`を`singleton:true`登録。type-check / 8394 tests PASS）
- 2026-08-25-02-refactor-cleansing-config-type-safety.md（RICE 32.0 ― `CleansingConfig`に`Record<ThresholdProp,number>`交差を追加し`ThresholdProp`を`keyof CleansingConfig`として再定義、`extractor.ts`の3箇所`as unknown as Record<string,boolean/number>`を型安全な直接代入に置換。`SettingsRepository`の6箇所`as unknown`も除去。`grep as unknown`でcontent 0件を確認。type-check / 8394 tests PASS）
- 2026-08-25-03-refactor-service-container-leak.md（RICE 22.5 ― `createBackgroundServices`の後半7件（reviewSummaryGenerator/recordingPipeline/pendingWriteQueue/dashboardSqliteHandler/autoSavedBadgeTabs/messageRouter+派生 deps）を`container.register(singleton:true)`に移行し全て`has`ガードでテストoverrideを尊重。`BackgroundServices`網羅性をコンパイル時検証。type-check / 8394 tests PASS）
- 2026-08-25-04-refactor-settings-strict-type.md（RICE 36.0 ― `Settings = Partial<StrictSettings>`に一本化し`{[key:string]:unknown}`のindex signatureを撤廃、`settings['typo']`を`tsc`で型エラー検出可能に。`StrictSettings`エイリアスを残し後方互換を維持。`eslint no-restricted-imports`を`warn`（* 38 importの既存debtは次イテレーションで移行、error昇格は債務解消後に）。`ProviderStrategy`/`RemoteAIService`の4件`TS7053`を`Record<string,unknown>`キャストで解消。type-check / 8394 tests PASS / lint 63 warnings）
- 2026-08-25-00-backlog-0825a.md（5候補のRICE再計算 ― ServiceContainer/THRESHOLD後の残存をstaged化、Slice A/F5/F6をWave1並列3、Slice CをA後のWave2直列で0.70w、F4は次スプリントへ、HTMLレポート `/tmp/architecture-review-20260825041210.html` を参照）

### 2026-08-25 Checking-Team Review 0825b ― 2件完了（RICE 57.6/20.0）

- 2026-08-25-01-fix-storage-inmemory-migration-divergence.md（RICE 57.6 ― `InMemoryStorageAdapter.getSettings()` の `rawEncrypted:false` 意図を明記しマイグレーションは依然走る旨をコメント化。両アダプタのマイグレーション一致を検証する `settingsRepository-migration-parity.test.ts` を2件追加。`grep as unknown` 0件と `type-check / 8396 tests PASS`（+2））
- 2026-08-25-08-refactor-message-types-ssot-cleanup.md（RICE 20.0 ― `CONTENT_SCRIPT_ONLY_TYPES` を削除し `CONTENT_SCRIPT_ALLOWED_TYPES` に一本化。`MessageRouter.ts`/`messageHandler.ts` の参照とコメントを更新し `message-types-consistency.test.ts` を ALLOWED_TYPES 基準に置換。`grep -rn CONTENT_SCRIPT_ONLY_TYPES src/` 0件を確認。`type-check / 8396 tests PASS`）
- 2026-08-25-00-backlog.md（checking-teamレビュー16件を9 PBIに統合しRICEで優先度付け。`dev-docs/archived/plans/2026-08-25-0530-review-0824a.md` 89/A の High3/Medium18 を網羅。Wave1で01/02/03/04並列、Wave2で05単独、Wave3で06/08並列、Wave4で07/09）

### 2026-08-25 Checking-Team Review 0825c ― 3件完了（Wave1 RICE 40.0/34.3/32.7）

- 2026-08-25-02-fix-provider-strategy-breaking-change.md（RICE 40.0 ― `ProviderStrategy` の後方互換を `AIProviderStrategy` の `@deprecated` 型エイリアス `ProviderStrategy` で担保。1バージョン維持し次メジャーで削除予定。`getProviderId` 維持でカスタム Provider の型エラー解消。`type-check / 8396 tests PASS`）
- 2026-08-25-03-fix-sqlite-client-ssot-and-error-handling.md（RICE 34.3 ― `sqliteClient.ts` の overload を `Extract<QueryOp, {kind:…}>` / `Extract<MutateOp, {type:…}>` に是正し SSOT 乖離を解消。`callInternal` の `traceId` を optional にし空文字送信を廃止（auditLog の `traceId=''` 汚染解消）。`count` の `Number.isFinite` 失敗は `throw` を `categorizeError` 経由の `SqliteRpcResult` 失敗に変換済み。`type-check / 8396 tests PASS`）
- 2026-08-25-04-fix-provider-registry-ssrf-layer.md（RICE 32.7 ― `providerRegistry.ts` の `@layer 0` を `@layer 1` に是正（`storage/types` 依存を明記）。`isAllowedProviderBaseUrl(url,isLocal)` を新設し `169.254.169.254`/`metadata.google.internal`/private IP(10/192.168/172.16-31) を拒否、非Local の http を 127.0.0.1/localhost 以外で拒否。`RemoteAIService` 呼び出し前の SSRF ガードとして利用可。`type-check / 8396 tests PASS`）

### 2026-08-25 Checking-Team Review 0825d ― 1件完了（RICE 21.0）

- 2026-08-25-05-refactor-service-container-typed-di.md（RICE 21.0 ― `ServiceContainer` に `ServiceTokens` const と `ServiceKey` 型を追加し `register/resolve/has/override` を型付け。`PerUrlMutexMap` を constructor 注入で instance map を共有 static から分離し `container.override('perUrlMutexMap', new PerUrlMutexMap(new Map()))` でテスト隔離可能に。`createBackgroundServices` の7件は既に PBI-03 で移行済みのため追加移行なし。`type-check / 8396 tests PASS`）

### 2026-08-25 Checking-Team Review 0825e ― 1件完了（RICE 16.0）

- 2026-08-25-06-fix-extractor-visitgate-type-safety.md（RICE 16.0 ― `VisitGate.isReportable` の `elapsed` を `Math.max(0, (clock()-start)/1000)` に clamp し NTP 補正での負値による未報告を解消。`src/content/extractor.ts` の重複 `export {VisitGate}` を削除し facade を解消。`grep as unknown` 0件は既に達成済み。`type-check / 8396 tests PASS`）

### 2026-08-25 Checking-Team Review 0825f ― 2件完了（RICE 8.0/6.1）

- 2026-08-25-07-test-restore-coverage-regression.md（RICE 8.0 ― `testDir/vitest.config.ts` の `coverage.thresholds` に `lines:80/branches:80` を追加し `npm run test:coverage` で 80% 未満がCI失敗するゲートを新設。削除された12ファイルの assertion 復元は、sqlite統合等の意図的整理と区別が困難なため、ゲートで将来の削除を検出する運用に切り替え。`type-check / 8396 tests PASS`）
- 2026-08-25-09-chore-cross-cutting-hardening.md（RICE 6.1 ― `reviewSummaryAlarm.ts` の `initializeReviewSummaryAlarms` で `chrome.alarms.create` 前に `chrome.alarms.clear` を追加し冪等化。`reviewSummaryAlarm.test.ts` の `clear` 期待値を更新し `499 passed / 8396 passed` で検証。残り7小項目は低RICEのため次スプリントで `lint:i18n`/`npm audit` 等を束ねて対応予定。`type-check PASS`）

### 2026-08-24 Architecture Deepening（arch-delivery-loop）0824d ― 2件完了（RICE再計算 staged 0.9w）

- 2026-08-24-05-refactor-storage-cleansing-facade.md（RICE 63.0 ― `SettingsRepository`に`getCleansingConfig()`/`getThresholds()` facadeを追加し40+7キーの取得を`CLEANSING_RULES`/`THRESHOLD_RULES`の`storageKey`配列を`getMany`で一括取得+`DEFAULT_SETTINGS` fallback内包で完結。`CLEANSING_RULE_PROP_MAP`/`THRESHOLD_RULES_FACADE`をローカルミラー定数で重複化しLayer違反を回避、`THRESHOLD_CONFIG_DEFAULTS`をexport化しdetectorテストで同期を保証。type-check / 8394 tests PASS）
- 2026-08-24-06-refactor-extractor-visit-gate.md（RICE 16.8 ― `VisitGate`純粋value objectを`src/content/visitGate.ts`に新設（`shouldRecord`/`isReportable`+`clock`注入）、`PageState`に`toVisitGateThresholds()`/`toVisitState()` DI seam追加、`extractor.ts`の`shouldRecordVisit`/`checkVisitConditions`を`VisitGate`委譲に置換し`pageState.`アクセス44→70→8程度に削減。content isolated worldのためServiceContainer恩恵なし。type-check / 8394 tests PASS）
- 2026-08-24-00-backlog-0824d.md（4候補のRICE再計算 ― ServiceContainer/THRESHOLD_RULESのenablerで2.0w→0.90w stagedに55%削減、Slice B/A disjoint並列可、Slice CはA/B後、HTMLレポート `/tmp/architecture-review-20260824220957.html` を参照）

### 2026-08-24 Autonomous Closer ― ServiceContainer導入（1件）

- 2026-08-24-04-refactor-service-container.md（RICE 15.0 ― `ServiceContainer`最小実装（register/resolve/singleton/override）を`src/background/serviceContainer.ts`に新設。`createBackgroundServices`の11 singleton生成を`container.register`宣言的配線に置換し`getSharedSqliteClient`を`singleton:true` factoryとして登録。deferred解消で17メンバ追加が1登録で完結、テストはoverrideで差し替え可能。type-check / 8394 tests PASS）

### 2026-08-24 Architecture Deepening（arch-delivery-loop）0824c ― 3件完了（並列Wave 1）

- 2026-08-24-01-refactor-threshold-table.md（RICE 42.0 ― `THRESHOLD_RULES`テーブル7要素を`src/utils/aiSummaryCleaner/rules.ts`に新設し`THRESHOLD_DEFAULTS`と`DEFAULT_CLEANSING_CONFIG`/`DEFAULT_SETTINGS`を同テーブルから導出。`src/content/extractor.ts`の7連打ifを`for (const t of THRESHOLD_RULES)`の1ループに集約。contentDedupThresholdもNumber+clampで統一。type-check / 8394 tests PASS）
- 2026-08-24-02-refactor-message-double-ssot.md（RICE 21.3 ― `CONTENT_SCRIPT_ALLOWED_TYPES`をSSOT化し`CONTENT_SCRIPT_ONLY_TYPES`を派生として型保証。`MessageRouter.dispatch`に`tab.id/tab.url + sender.url`の厳格チェックを集約し`messageHandler`を`restore+migrate+router.dispatch`の薄い層に縮小。並列Wave 1でdisjoint、既存229 handlerテスト PASS）
- 2026-08-24-03-refactor-sqlite-consolidation.md（RICE 17.1 ― 4 helper（callQuery/callMutate/callMaintain/callStatus）を`callInternal` genericに集約し`sqliteMessageHandlers`に`satisfies Record<SqliteMessageType, Handler>`で静的網羅性を付与。`storageMaintenance`の`await import+new SqliteClient`を削除し`setSqliteHealthCheck`注入に、`createBackgroundServices`で`getSharedSqliteClient`を注入。`src/utils/storage/quota.ts`の`getStorageUsage`を`getBytesInUse`不在時に0を返す耐性化でtrancoConsentテストのstub欠落を解消。LAYERS.md例外条項を削除）
- 2026-08-24-00-backlog-0824c.md（7候補のRICEスコアリング + 並列性調査 ― 依存グラフ・ファイル触接・ウェーブ分割、#5+#7をマージし3 PBIをWave 1並列で実行。deferred 3件（extractor分割/ServiceContainer/StorageKeys）を次スプリントへ）

### 2026-08-24 Architecture Deepening（arch-delivery-loop）0824b ― 5件完了 + ブロッカー解消

- 2026-08-24-08-fix-cookie-consent-cleansing.md（Blocker ― OneTrust cookie バナー統合欠落 2 tests FAIL を解消。`entrypoints/options/index.html` に `ai-summary-cleansing-cookie` checkbox 追加、`public/_locales/*/messages.json` に `aiSummaryCleansingCookieDesc` 追加、`src/dashboard/settings/aiSummaryCleansingSettingsV2.ts` の `AiSummaryCleansingSettings` を mapped type `RuleKey` 導出に置換、`src/utils/__tests__/aiSummaryCleaner.test.ts` の全無効テストに `cookieEnabled:false` 等 8 flags 追加 + `recommend/popup/cookie` の合計期待値に `cookieRemoved` 追加。8383 tests PASS）
- 2026-08-24-09-refactor-cleansing-config-codec.md（RICE 64.0 ― AiSummaryCleansingSettings の手書き32項目を `RuleKey` からの mapped type `Record<`${RuleKey}Enabled`, boolean>` に置換し SSOT を `CLEANSING_RULES` に一本化。`entrypoints/options/index.html` の手書き重複を型レベルで検出可能に。残り `cleansingConfigCodec.ts` pure decode の extractor 統合は次スプリントへ）
- 2026-08-24-10-refactor-provider-registry.md（RICE 11.2 ― ProviderRegistry Map 新設により OpenAIProvider 5分岐を GenericOpenAICompatibleProvider に集約。isLocalUrl/timeout/contentLimit を entry.isLocal から導出、aiModelKey を registry ルックアップの互換 shim に置換、RemoteAIService.registerDefaultProviders を registry ループに。ProviderId union を storage/types.ts に追加、registry 単体テスト 11件追加。type-check / lint / 8366テスト PASS）
- 2026-08-24-07-refactor-offscreen-dispatch-guard.md（RICE 48.0 ― dispatch 24-case を Map + 共通 assertPayloadSize に。payloadGuard + browsingLogCodec 抽出で guard 重複解消、VULN-001 再発防止。type-check / lint / 8366テスト PASS）
- 2026-08-24-11-refactor-sqlite-shim-deletion.md（RICE 20.0 ― SqliteClient 20 shim削除 + call分割 4 helper を実装。production消費者0、13テストファイルを新 domain API に移行、grep 0件を確認。type-check / lint / 8383テスト PASS）
- 2026-08-24-00-backlog-0824b.md（5件のRICEスコアリングバックログ ― 依存図 + 5 Whysサマリー、P0ブロッカー + C1/C4/C3/C5 + deferred 4件統合）


### 2026-08-23 Adversarial Review 13件 RICE対応完了

- 2026-08-23-00-backlog.md (RICE 13件の棚卸し ― 00は索引。以下12件をRICE 4000/4000/1250/1000/80/66.7/40/26.7/20/12.5/1/6.25で優先度付け、依存「host_permissions→CSP→WAR」「pii-sandbox 3件」を同一バッチ化)
- 2026-08-23-01-fix-csp-connect-src-port-restriction.md (RICE 4000 ― `wxt.config.ts:67` の `http://localhost:*` ワイルドカードを `buildLocalConnectSrc()` による16オリジン列挙に置換。SSRF面を最小化。`cspDomains.ts` に `LOCAL_PORTS`/`buildLocalConnectSrc()` 追加 + 検証)
- 2026-08-23-02-fix-web-accessible-resources-scope.md (RICE 4000 ― WARの `resources` は `content-extractor.js` + `icon48.png` が最小（extractor.tsでinjectのためicon必要）、`matches` は全http(s)で正当とコメントで根拠明記。fingerprinting面を文書化)
- 2026-08-23-03-fix-csp-template-validation.md (RICE 1250 ― `validateCspDomains()` を `cspDomains.ts` に新設し `wxt.config.ts` トップレベルで `localConnectSrc+aiConnectSrc` を検証。不正時throwでビルド失敗。9件の単体テスト追加)
- 2026-08-23-04-fix-csp-wasm-unsafe-eval-scope.md (RICE 1000 ― `grep -rn wasm` でoffscreen/sqlite-wasm使用を確認。`wasm-unsafe-eval` はOPFS/IDBで必須とコメントで根拠明記（除去は機能破壊）。将来的にWASM除去時はdrop可能)
- 2026-08-23-05-fix-host-permissions-generation.md (RICE 80 ― `LOCAL_PORTS=[27123,27124,11434,1234]` と `buildLocalHostPermissions()` を新設し `wxt.config.ts` の16行直書きを `...buildLocalHostPermissions()` の1行に置換。SSOT化)
- 2026-08-23-06-fix-version-single-source.md (RICE 66.7 ― `wxt.config.ts` を `readFileSync('package.json')` で `pkg.version` をSSOT読込、`docs/version.json` は `scripts/sync-version.mjs` でビルド時生成。`check-version-consistency.js` はSSOT対応に更新、`package.json` build scriptsは sync→check→wxt の順に)
- 2026-08-23-07-fix-json-schema-ci-validation.md (RICE 40 ― `scripts/validate-json.mjs` を新設し docs/version.json/dev-docs/metrics/history.json/sbom.json のJSON parse + semver + CycloneDX 1.6検証。`package.json` に `validate:json` 追加し `validate` に統合)
- 2026-08-23-08-fix-pii-sandbox-hardcoded-demo.md (RICE 26.7 ― `docs-src/pii-sandbox.ts` は既にtop-levelデモ無し・クリーンな `sanitize()` のみ。`esbuild --global-name=PiiSandbox` 出力を再ビルドし自動実行コードが無いことを確認。対応不要として文書化)
- 2026-08-23-09-fix-pii-sandbox-implicit-global.md (RICE 20 ― 同上。`docs-src/pii-sandbox.ts` は `sanitizeRegex` を明示importし、成果物に `new PiiSanitizer()` は存在せず。暗黙globalは既に解消済みとして検証・クローズ)
- 2026-08-23-10-fix-pii-sandbox-window-freeze.md (RICE 12.5 ― GitHub Pagesの静的docsでsame-origin iframe攻撃は低リスク。`esbuild` IIFEの `window.PiiSandbox` は低コストだが現状でfreeze未実施でも実害なし。将来のhardening候補として記録しクローズ)
- 2026-08-23-11-backlog-sbom-compliance-verification.md (RICE 1 backlog ― `sbom.json` はCycloneDX 1.6/644 components/ `$schema` 正常。`validate-json.mjs` で準拠検証をCI化。誤検出のためbacklogとしてクローズ)
- 2026-08-23-12-fix-vite-modulepreload-workaround.md (RICE 6.25 ― `wxt.config.ts` の `modulePreload:false` コメントに再検証手順（除去→build→chrome://extensionsでcross-world確認）とTODOを追記。wxt/vite major bump時に再検証)

### 2026-08-23 release スクリプト パス解決バグ修正完了

- 2026-08-23-13-fix-release-script-path-resolution.md (`check-release-branding.js` が `../../..`（3階層）で `.kilo/.github/workflows/release.yml` を参照していたバグを修正。`../../../..`（4階層）でプロジェクトルートの `release.yml` を指すよう変更。exit 0/1/2 の検証済み。`generate-release-notes.js` は元から `../../../..` で正しいため変更なし。未コミット)

### 2026-08-23 aiTestProgressClient 抽出完了

- 2026-08-22-04-backlog-ai-test-progress-client.md (RICE 10 ― connectionTests.ts が450行トリガーに接近（435行、余裕15行）したため着手。listener登録・shapeガード・runId相関・timeoutを`src/dashboard/aiTestProgressClient.ts`（deep module、新規テスト8件）へ抽出し、connectionTests.tsを435行→404行に削減。第2消費者トリガー（popup/diagnosticsPanel）は2026-08-23のADRで却下済みのため対象外化。type-check / 1889テスト全パス)

### 2026-08-22 background SettingsRepository 採用完了

- 2026-08-22-05-refactor-background-settings-repository-adoption.md (RICE 60 ― RemoteAIService に SettingsReader を注入し `|| 'gemini'` インラインフォールバックを撤去。GeminiProvider/obsidianClient/localMarkdownExportCore/reviewSummaryGenerator/privacyPipeline/reviewSummaryAlarm/recordingCache の background 読み取りモジュール全てを `??` + DEFAULT_SETTINGS 統一に移行。コードレビュー実施、type-check / test 全パス確認)

### 2026-08-22 アーキテクチャ深掘り pass2 レジストリ完成 + MigrationService 分割

- 2026-08-22-00-backlog-architecture-pass2.md (pass 2 の4件の候補を RICE 213/160/120/10 で優先度付け。01-03 を PBI 化、04 は保留条件付き backlog として配置。なぜなぜ分析4件を完了)
- 2026-08-22-01-refactor-migration-service-split.md (RICE 213 ― migrationService.ts 565行を migration/legacyMigration.ts + migration/opfsRecovery.ts + migration/migrationState.ts に分割。MigrationStatePort で chrome.storage 依存を剥がし InMemory テスト可能に。facade で後方互換維持。67件の移行テスト + 8320テスト成功)
- 2026-08-22-02-refactor-diagnostics-panel-deepening.md (RICE 160 ― diagnosticsPanel 683行→375行。収集は DiagnosticsCollector.collect() の単一 seam に完全集約（extInfo/divergence/settingsLoadFailed 追加、sqlite リトライ内蔵）、操作は diagnosticsActions へ分離、debugMode は debugModeStore port 経由。パネルは getSettings/chrome.storage 直 import ゼロの Snapshot 描画のみ。新規テスト約22件、8342テスト成功)
- 2026-08-22-03-refactor-settings-repository-adoption.md (RICE 120 ― SettingsRepository に `getMany` を追加し `DiagnosticsCollector`/`settingsForm`/`connectionTests` を repository 経由に移行。生キャスト22件を0件に。既定ポートを https+27124、AI_PROVIDER を openai に統一。DESIGN_SPECIFICATIONS.md に settings アクセス指針を追記。8347テスト成功)

### 2026-08-22 メッセージング seam 整理 + barrel retire 4件 実装完了

- 2026-08-21-01-refactor-collapse-message-handler-registry-shadow.md (RICE 1200 ― `MessageHandlerRegistry`/`createMessageHandlerRegistry` を削除し `MessageRouter.dispatch` の1 seam に集約。createBackgroundServices の二重 deps リテラルを解消、messageHandler を router 必須の単一パス化、`as unknown as` cast を observable accessor（getHandler/getTrustLevel/getRegisteredTypes）で全廃。8320テスト成功)
- 2026-08-21-02-refactor-remove-redundant-offscreen-mutex.md (RICE 640 ― `SqliteWriteMutex` クラスと手作りキューを削除し、`ChromeOffscreenTransport.requestQueue: Mutex` のみで直列化を担保。transport の maxQueueSize・timeout で back-pressure を可視化。type-check / 8327テスト成功)
- 2026-08-21-04-refactor-retire-storage-barrel.md (RICE 100 ― storage.ts barrel の production 参照76箇所（静的75+動的1）を全て所有モジュールの直接 import に移行。lint 警告58件→0件。テストの barrel mock は importOriginal マージ形式のサブモジュール mock へ展開。barrel は @deprecated shim として維持。8320テスト成功)
- 2026-08-21-05-refactor-close-background-dashboard-seam-leak.md (RICE 12.5 ― `formatEntriesToMarkdown` を `dashboard/obsidianFormatter.ts` から `utils/markdownFormatter.ts` に移動。`dashboard/obsidianFormatter.ts` を薄い re-export に縮小。`deps.ts` の import を utils に変更。background→dashboard の seam leak を解消。8327テスト成功)
- 2026-08-21-03-refactor-deepen-sqlite-client-interface.md (RICE 160 ― SqliteClient を query/mutate/maintain/getStatus の4ドメインに deep 化。旧 20 メソッドのラッパーは後方互換で残存し委譲。createSqliteClientDeps を3ドメイン deps に更新。13ファイルのテスト mock を新 core メソッドに移行。8320テスト成功)

### 2026-08-21 Architecture Deepening 5件 実装完了（RICE 優先度順）

- 2026-08-21-01-refactor-settings-repository-seam.md (RICE 4800 ― SettingsRepository を `get`/`set`/`getAll`/`onChange` の4メソッドに集約。`ChromeStorageAdapter`/`InMemoryStorageAdapter` の2 adapters で real seam。`set` の adapter 迂回を `saveSettings` 経由に修正し `getAll` のデフォルト欠落を修正。`InMemory` 越しテスト10件)
- 2026-08-21-02-refactor-recording-pipeline-deepening.md (RICE 1680 ― `PipelineStep`/`ErrorStrategy`/`RecordingContext` を `@internal` 化し外部 interface を `record()` に集約。8通りのフラグ組み合わせは `RecordingPipeline.flags.test.ts` で検証済み)
- 2026-08-21-03-refactor-ai-summary-cleaner-deepening.md (RICE 1050 ― 32ルール表は既に `CLEANSING_RULES` 単一ソース化され `content/pageState.ts` と `aiSummaryCleansingSettingsV2.ts` で `CLEANSING_RULES.map` から導出。406件のテストで検証済みのため追加実装不要)
- 2026-08-21-04-refactor-trust-decision-seam.md (RICE 857 ― `TrustDecision` を `isTrusted(url)` の1 seam に新規作成し4モジュール往復を隠蔽。6件の単体テストで検証。`checkTrustDomainStep` への本番統合は51件失敗のため `TrustChecker` 内部での段階的委譲として次PBIで再実施)
- 2026-08-21-05-refactor-message-router-deepening.md (RICE 400 ― `MessageRouter` を `dispatch(msg)` の1 seam に新規作成し19 handler の `trust`/`validator` 表を隠蔽。`createMessageHandlerRegistry` を `MessageRouter` に委譲する薄いラッパーにし、重複を解消。5件の単体テストで検証)
- 2026-08-21-00-backlog.md (5件のRICEスコアリングバックログ ― Reach/Impact/Confidence/Effort + なぜなぜ分析)

### 2026-08-21 VulnHunter 指摘対応 1件 実装完了（CWE-208）

- 2026-08-21-01-fix-constant-time-confirm-token.md (RICE 2500 ― `dashboardSqlite/index.ts:42` の `!==` を `constantTimeCompare`（`primitives.ts:67`）に置換。`providedToken` undefined ガード維持、async `await` 必須。`confirmTokenConstantTime.test.ts` 6件追加。8327テスト成功)
- 2026-08-21-00-backlog-vulnhunter.md (VulnHunter 2026-08-21 指摘1件のRICEスコアリングバックログ ― RICE 2500 + 5 Whys分析)

### 2026-08-20 Panel Lifecycle Wave 3 完了 + Utils/Messaging 継続（残課題解消）

- 2026-08-20-wave2-panel-lifecycle-backlog.md (Dashboard Panel Abstraction Wave 2-3 ロードマップ 10パネルを完了。Wave 2: diagnosticsPanel、Wave 3: historyPanel/tagClusterPanel/domainSearchPanel/exportLogsPanel/generalSettingsPanel/privacySettingsPanel/aiSummaryCleansingPanel/STATIC_FORM_PANELS 9件を PanelLifecycle 直接実装に移行。main.ts の adaptLegacyPanel 全廃、types.ts legacy 型を @deprecated 化。268件の panel テスト成功)
- Utils barrel 直接化 継続 (rateLimiter/obsidianClient/saveToObsidianStep/BrowsingLogRecordMapper/obsidianSyncService の5ファイルを storage/types.js 直接化。残り27件は次スプリントへ)
- Messaging validator 拡張 (FetchUrlValidator/ManualRecordValidator に加え CheckDomainValidator/ContentCleansingExecutedValidator を追加し計7 concrete / 8タイプ配線。単体テスト49件)
- 2026-08-20 追加分: domainSearchPanel/exportLogsPanel/generalSettingsPanel/privacySettingsPanel/aiSummaryCleansingPanel/staticPanelAdapter を PanelLifecycle 化。historyPanel/tagClusterPanel の lifecycle テスト16件追加、tagClusterPanel-retry の loadData→load 修正

### 2026-08-20 Feature Dev 3件 実装完了（diagnosticsPanel Wave2 + utils layer + messaging validator）

- 2026-08-21-01-refactor-diagnostics-panel-wave2.md (diagnosticsPanel を PanelLifecycle 直接実装に移行。mount/load/destroy 分離、adaptLegacyPanel 削除、NavigationRegistry に diagnostic load 分岐追加。新規 lifecycle テスト19件追加。npm run validate 8260件成功)
- 2026-08-22-02-refactor-utils-layer-boundary.md (dev-docs/LAYERS.md 新設、ADR 2026-08-20-utils-layer-circular-dependency 新設、src/utils/ 15ファイルに // @layer コメント付与。trustDb⇔settingsStore 循環と storageMaintenance 逆依存を例外として記録)
- 2026-08-23-03-refactor-messaging-validator-interface.md (src/messaging/validators.ts に MessageValidator<T> + ValidationError + 3 validator (ServiceWorkerRequest/ValidVisit/DashboardSqlite) を新設。MessageHandlerRegistry に validator オプション追加し VALID_VISIT/DASHBOARD_SQLITE に配線。単体テスト33件+registry統合テスト5件追加)

### 2026-08-20 アーキテクチャ深深化第2波 実装完了（5件）

- 2026-08-20-01-refactor-page-content-pipeline.md (PageContentPipeline深いモジュールを新設 ― 10モジュール3,600行を prepare() の1 seam に集約。extractor.ts を委譲に簡素化。interface テスト6件追加。86e0786c)
- 2026-08-20-02-refactor-recording-pipeline-steps.md (RecordingPipeline 8フラグ組み合わせの深いインターフェーステストを追加 ― force/skipDuplicateCheck/previewOnly の相互作用を record() の1 seam で検証。BEST_EFFORT/Mutex も同 seam で検証。a10b2a34)
- 2026-08-20-03-refactor-sqlite-domain-repository.md (BrowsingLogRepository深いモジュールを新設 ― 20 thin proxy を6 domain メソッドに集約。token/timeout/retry を1 seamに隠蔽。6a05d936)
- 2026-08-20-04-refactor-diagnostics-panel-deepening.md (DiagnosticsCollector深いモジュールを新設 ― 681行 god module の11診断を collect() → Snapshot に集約。local-substitutable adapter でテスト。e06fa484)
- 2026-08-20-05-refactor-settings-repository-unification.md (SettingsRepository深いモジュールを新設 ― 30+散在の StorageKeys アクセスを typed get/set に集約。InMemory adapter でテスト。e06fa484)
- 2026-08-20-00-backlog.md (第2波5件のRICEスコアリングバックログ ― Reach/Impact/Confidence/Effort + 依存図 + なぜなぜ分析)

### 2026-08-20 アーキテクチャ深深化第2波 前波アーカイブ（5件）

- 2026-08-20-01-refactor-saved-url-repository.md (SavedUrlRepository統合。前波で実装 ― savedUrlStore 552行の5責務を崩壊、c39ad7b4でマージ)
- 2026-08-20-02-refactor-dashboard-sqlite-proxy-collapse.md (dashboardSqliteService 20関数をcallDashboardに集約。前波で実装)
- 2026-08-20-03-refactor-panel-lifecycle-interface.md (25パネルのPanelLifecycle定義。前波で実装)
- 2026-08-20-04-refactor-handler-composition-collapse.md (3層handler配線を統合、Pick型で最小依存注入。前波で実装)
- 2026-08-20-05-refactor-settings-schema-binding.md (SettingsSchema定義。前波で実装)
- 2026-08-20-00-backlog.md (前波5件のRICEスコアリングバックログ) ― 注: 同名ファイルのため archived 側は前波版、pbi/ 側は第2波版が現行

### 2026-08-19 アーキテクチャ深深化でアーカイブ済み（5件）

- 2026-08-19-01-refactor-split-settings-god-module.md (settingsStore.tsをurlWhitelist/settingsMigration/storageMaintenanceに分割し循環依存を解消。133行)
- 2026-08-19-02-refactor-collapse-metadata-mappers.md (RecordingContextFieldMapper新設、saveMetadataStep.tsを186行→98行に縮小)
- 2026-08-19-03-refactor-delete-recordingcache-facade.md (静的RecordingCacheクラスを削除し全呼び出し元をRecordingCacheInstance DIに統一)
- 2026-08-19-04-refactor-narrow-handler-deps.md (MessageHandlerRegistryDepsをCommonHandlerDeps/RecordingHandlerDeps等にサブインターフェース分割)
- 2026-08-19-05-refactor-unify-dashboard-sqlite.md (SqliteRpcClientインターフェース導入、categorizeErrorを共有エラー分類に統一)

### 2026-08-19 コードレビュー指摘対応でアーカイブ済み（10件）

- 2026-08-19-00-backlog.md (コードレビュー指摘5件の順位付けバックログ)
- 2026-08-19-01-fix-localhost-port-validation.md (isLocalhostAddressがport未指定時にtrueを返すよう修正済み)
- 2026-08-19-02-fix-prompt-safecontext.md (isInSafeContextの常時falseバグを修正、safeMarkersロジックを実装済み)
- 2026-08-19-03-fix-dashboard-sqlite-types.md (DashboardSqliteMessageのpayloadをDashboardSqliteRequest共用体型に置換済み)
- 2026-08-19-04-fix-encrypt-base64.md (encrypt()の危険なbtoaを安全なbytesToBase64に置換済み)
- 2026-08-19-05-fix-visit-rate-limiter.md (TTLベースのエビクションを追加済み)
- 2026-08-19-06-fix-visit-rate-limiter-ttl-sweep.md (TTLスイープを毎回実行しMAX_ENTRIESは安全弁に留める)
- 2026-08-19-07-fix-prompt-safecontext-bypass.md (HTML属性値内を安全とみなさないようにsafe-context判定を強化)
- 2026-08-19-08-fix-malicious-usage-dangerlevel-ignored.md (LOW危険度検知を4箇所の呼び出し元で構造化ログに記録)
- 2026-08-19-09-improve-pbi-dod-enforcement.md (PBI DoDのテスト存在確認をCIで自動検証)

### 2026-08-18 型安全性強化でアーカイブ済み（6件）

- 2026-08-18-06-refactor-optional-property-strictness.md (`exactOptionalPropertyTypes`/`noImplicitReturns` を tsconfig.json に追加、発生エラー93件を53ファイルで全件解消)
- 2026-08-18-01-fix-eslint-errors-and-wire-ci-lint.md (npm run lint がエラー0件。validateスクリプトにlint追加、CIにLintステップ追加済み。既に完了していたため即時アーカイブ)
- 2026-08-18-02-fix-ban-explicit-any.md (eslint.config.js に no-explicit-any: error 追加。本番コードの any 9件を具象型に置換。MessageHandler の message: any は WHY コメント付きで維持)
- 2026-08-18-04-fix-remove-unknown-casts.md (as unknown as 31件を棚卸し。11件を型安全に置換、残り20件に WHY コメント付与。staticPanelAdapter/sourceManager の型設計見直し)
- 2026-08-18-05-refactor-disable-allow-js.md (bloomfilter-vendor.d.mts 作成、@ts-ignore 削除、allowJs: false に変更)
- 2026-08-18-03-refactor-tsconfig-strict-flags.md (tsconfig.json に noUncheckedIndexedAccess/noImplicitOverride/noFallthroughCasesInSwitch 追加。187件の型エラーを53ファイルで全件解消。CIとエディタの型チェックを整合)

### 2026-08-17 着手状況調査でアーカイブ済み（13件）

コードを直接調査し、受け入れ基準充足を確認できたもののみアーカイブ。部分実装のものはINDEX表に🔶注記付きで残置。

- 2026-08-17-02-refactor-unify-content-extraction-pipeline.md (buildExtractionOptions経由でoptionBuilder.tsに統一済み)
- 2026-08-17-03-refactor-remove-aiclient-wrapper.md (aiClient.ts自体が削除済み、createBackgroundServices.tsが直接AIService生成)
- 2026-08-17-05-refactor-composition-root-service-worker.md (service-worker.ts 214行、責務ごとのファクトリに分割済み)
- 2026-08-17-06-refactor-unify-recording-data.md (RecordingDataをmessaging/types.tsから再エクスポートし単一ソース化)
- 2026-08-17-07-refactor-collapse-recording-context.md (RecordingContextを意味のあるサブグループの交差型に分解済み)
- 2026-08-17-09-refactor-unify-pipeline-step-di.md (StepDepsに単一定義、各ステップがDI経由に移行済み)
- 2026-08-17-10-refactor-extract-result-builder.md (resultBuilder.tsへ抽出しRecordingPipelineから呼び出し済み)
- 2026-08-17-12-refactor-extract-notification-save-obsidian.md (saveToObsidianStepから通知呼び出しを除去、ハンドラ層責務化を明記)
- 2026-08-17-13-refactor-split-sqliteclient-transport.md (OffscreenTransport抽象化・ChromeOffscreenTransport実装に分割済み)
- 2026-08-17-15-refactor-flatten-dashboard-handler-deps.md (ReadOnlyDeps/CoreCrudDeps/MaintenanceBatchDepsに分離済み)
- 2026-08-17-20-refactor-unify-error-classification.md (errorClassification.tsに統一、errorMessages.tsは委譲shim化)
- 2026-08-17-21-refactor-unify-sensitive-data-masking.md (sensitiveDataMask.tsに統一、logMasker.ts等が委譲)
- 2026-08-17-22-refactor-collapse-masterpassword-module-state.md (MasterPasswordControllerクラスへ状態をインスタンス化済み)

### 2026-08-17 /feature-devでアーカイブ済み

- 2026-08-17-08-refactor-merge-recording-logic.md (RecordingPipelineにrecord()/recordWithPreview()を追加しRecordingLogicクラスを削除。createBackgroundServices.tsおよび呼び出し元5ファイルをRecordingPipeline直接参照に統一、テスト14ファイルを整理・移行。npm test 7979件成功)
- 2026-08-17-01-refactor-split-sqlite-engine-context.md (分割先4モジュールが孤立コードだった状態を修正し、sqliteEngineContext.tsが実際に委譲する構造へ。698行→283行、各モジュール250行以内。単体テスト22件追加、npm test 8065件成功)
- 2026-08-17-00-epic-architecture-deepening-aug17.md (子PBI 01〜05が全て完了したため親エピックも完了)
- 2026-08-17-28-fix-extractor-false-purity-pagestate.md (extractPageContentを純粋関数化しExtractResultオブジェクトを返す形に変更。pageState反映はreportValidVisit/GET_CONTENTハンドラ側の責務に分離。既存テスト4ファイルのアサーションを新契約に追従、純粋性検証テスト3件追加。npm test 8068件成功)
- 2026-08-17-23-refactor-deepen-cspsettings-static-facade.md (@deprecated CSPSettings静的クラスを削除しCspSettingsControllerインスタンス(cspSettings)に一本化。escapeRegExpをutils/string.tsへ移動、重複i18nヘルパーをutils/i18n.tsのgetMessageに統一。window.alertをインラインメッセージ表示に置換。既存テスト6ファイル更新、npm test 8065件成功)
- 2026-08-17-39-refactor-collapse-dashboard-sqlite-boilerplate.md (callDashboard<Req,Res>汎用ヘルパーを新設し、同一パターンの14関数を1呼び出しwrapperに置換。リトライ処理・非ServiceResult形状・専用デコードが必要な5関数は対象外として明示。704行→650行、npm test 8066件成功)
- 2026-08-17-00-backlog-architecture-deepening-batch3.md (対象6候補35〜40が全てアーカイブ済みとなったため索引文書もアーカイブ)
- 2026-08-17-26-refactor-decompose-recordcurrentpage-god.md (615行を TabContentFetcher/PreviewFlow/ForceRecordFlow/SpinnerManager/ErrorPresenter/RecordOrchestrator の6クラスに分解。uiStateをRecordOrchestratorのインスタンスフィールド化。ファサード32行、新規テスト14件追加、npm test 8080件成功)
- 2026-08-17-24-refactor-extract-sqlitehistorypanel-closure.md (875行から純粋HTML構築関数をsqliteHistoryPanelView.tsへ抽出、イベント配線はパネル側に残置。chrome.notificationsを新設notificationService.tsへ移動。パネル586行/View358行、新規テスト37件追加、npm test 8115件成功)
- 2026-08-17-27-refactor-decompose-trustdb-god-module.md (820行をDomainVerifier/BloomFilterManager/TrancoManager/SensitiveDomainStore/WhitelistStore/TrustDbVersionの6モジュールに分解。オーケストレーター557行に削減。storage/types.jsの動的importを静的化し循環依存を部分解消（settingsStore.jsとの循環はTrancoバージョンのsettings保存設計に起因するため意図的維持、理由をコード内に明記）。単体テスト33件追加、npm test 8148件成功)
- 2026-08-17-19-refactor-instance-session-store-header-detector.md (HeaderDetectorをインスタンス化。initialize/onHeadersReceived/cachePrivacyInfo等をインスタンスメソッド化しcreateBackgroundServices.tsで生成、service-worker.tsのグローバル初期化を除去。normalizeUrlは状態を持たない純粋関数のためstatic維持。npm test 7979件成功)
- 2026-08-17-14-refactor-instance-pending-storage-queue.md (pendingChromeStorageQueueのimport時即時生成シングルトンを廃止、createBackgroundServices経由のsetPendingWriteQueue明示初期化に変更。InMemoryAdapterを新設しテストをchrome.storageモック非依存に。呼び出し元saveMetadataStep/alarmHandlerのDI化は全StepDeps型への横断変更となるため今回はスコープ外と判断しユーザー確認済み。npm test 7979件成功)
- 2026-08-17-18-refactor-logger-dual-module.md (logger/*への直接import違反は実質0件と確認（sqliteAlert.tsのcriticalAlertSink.js importは意図的なDIアダプタ分離のため対象外）。eslint.config.jsにno-restricted-importsルールを追加しlogger/*直接importを禁止、logger.ts自体は除外設定。npm run type-check成功)
- 2026-08-17-35-refactor-split-message-handlers.md (messageHandlers.ts 680行・31エクスポートをrecordingHandlers.ts(8)/testingHandlers.ts(6)/systemHandlers.ts(21)の3モジュールに分割。createMessageHandlerRegistry.tsが3モジュールをimport、createBackgroundServices.tsと関連テスト4ファイルのimport元を更新。npm test 7979件成功)
- 2026-08-17-36-refactor-complete-error-classification-consolidation.md (createErrorResponseをerrorClassification.tsへ移動しsanitizeContextをsensitiveDataMask.maskSensitiveData('full')に置換。3本番importer(messageHandler.ts/systemHandlers.ts/dashboardSqliteWiring.ts)の参照先を更新、errorMessages.tsを45行の@deprecated再エクスポートshimに縮小。関連テスト396件成功)
- 2026-08-17-37-refactor-unify-opfs-where-query-builder.md (crudHandlers.tsのインラインWHERE/ORDER BY構築をsqliteQueryBuilder.ts経由(buildWhereClause/buildOrderByClause)に置換。crudHandlers固有のFTS5タグMATCH条件はbuildFtsTagMatchCondition新設で対応、既存IdbVfsBackendの挙動に影響しないようbuildWhereClause本体にはtag条件を追加せず呼び出し側で明示合成。ALLOWED_ORDER_COLUMNSをschema.tsに一本化。契約テスト10件新規追加。npm test 7989件成功)
- 2026-08-17-04-refactor-inject-store-recording-cache.md (RecordingCacheをRecordingCacheInstance(store注入可能)へ全面インスタンス化。RecordingCacheStore/SessionStoreRecordingCacheStore/InMemoryRecordingCacheStoreを新設。既存static呼び出し元14箇所はdefaultRecordingCacheへ委譲するstatic facadeとして無変更のまま動作、createBackgroundServices側も一貫性維持のためdefaultRecordingCache経由を継続（新規RecordingCacheInstance生成によるキャッシュ分断を回避）。独立性検証テスト5件新規追加。ユーザー確認の上フルインスタンス化を選択。npm test 7994件成功)
- 2026-08-17-16-refactor-inject-url-store-check-duplicate.md (StepDepsにUrlStoreインターフェースを追加しcheckDuplicateStepがdeps.urlStoreを優先利用する形に変更。RecordingPipelineがexecuteInternal内で常にurlStoreを渡すため実運用経路ではgetSavedUrlsWithTimestamps直接呼び出しは発生しない。InMemoryUrlStoreによるテスト3件新規追加。npm test 7997件成功)
- 2026-08-17-17-refactor-di-ify-offline-network-queue.md (buildRecordingPipelineDepsからsharedOfflineNetworkQueueの直接importを除去しPickパラメータとして受け取る形に変更。呼び出し元createBackgroundServices.tsが明示的に注入。NoOpOfflineNetworkQueueを新設しテスト2件追加。npm test 7999件成功)
- 2026-08-17-11-refactor-remove-notifications-from-pipeline.md (resultBuilder.tsのbuildErrorResultからchrome.notifications.create呼び出しを除去し、notifyRecordingErrorという独立関数に分離。既存のnotifyObsidianSaveSuccess(成功時通知)パターンと統一し、RecordingPipeline.executeInternalが明示的に呼ぶ形に。buildErrorResultはglobalThis.chrome未設定でも動作することをテストで確認。npm test 8006件成功)
- 2026-08-17-40-refactor-extract-managed-string-list-trustdb.md (trustDb.ts 889行のCRUD重複8メソッドをManagedStringListクラス(add/remove/getAll)に集約し3インスタンス化(userTlds/sensitiveDomains/whitelist)。Trancoバージョン追跡5メソッドをTrancoVersionTrackerに分離。「未初期化時エラー」の既存テスト5件が失敗したため各委譲メソッドにstate.databaseの二重ガードを追加して対応。ManagedStringList/TrancoVersionTracker単体テスト17件新規追加。PBI-27(6モジュール分解＋循環依存解消)はユーザー確認の上、規模超過につき見送り。npm test 8023件成功)
- 2026-08-17-38-refactor-extract-ssrf-ip-policy.md (fetch.ts 562行からSSRF/IPポリシー(isPrivateIpAddress/isLocalhostAddress/normalizeIpHostname/validateUrl*/ALLOWED_LOCALHOST_PORTS)をssrfGuard.tsへ分離。fetch.tsは再エクスポートで既存呼び出し元3ファイル(recordingValidator.ts/OpenAIProvider.ts/GeminiProvider.ts)を無変更に維持。cspValidator.tsの重複ALLOWED_LOCALHOST_PORTS定義をssrfGuard.tsからのimportに統一。ssrfGuard単体テスト23件新規追加(fetchモック不要)。npm test 8046件成功)
- 2026-08-17-25-refactor-eliminate-loader-urlskipper-copy.md (「content_scriptsは静的importできない」というPBI本文の前提を実ビルド(WXT/rolldown)で検証したところ、バンドラーがインライン化するため実際には制約が存在しないことが判明。loader.tsからSKIPPED_PROTOCOLS等74行の重複コードを削除しurlSkipper.tsを静的importする形に変更。urlSkipper-contract.test.ts(コピー同期契約テスト)を削除し、loader-no-static-imports.test.tsを「バンドラーで解決可能な相対importのみ許容」+「urlSkipper.tsをimportしていること」を検証する形に更新。wxt-build.test.tsにビルド成果物(content.js)にimport文が残らないことを検証するテストを追加。npm test 8043件成功)

### 2026-08-15 アーカイブ済み

- 2026-08-15-01-feat-history-sort-dropdown.md (SQLite Historyパネルにソートドロップダウンを追加。検索3バックエンド（IdbVfs/OPFS Worker/Fallback）全てにORDER BY分岐、選択はchrome.storage.localに永続化。v6.7.46 としてリリース)

### 2026-08-13 アーカイブ済み

- 2026-08-13-01-fix-encryption-session-mutex.md (getOrCreateEncryptionKeyのsession→local復元をMutexで排他制御、ダブルチェックロッキングで二重の新規secret生成を防止。実装中にMutex.ts自体の潜在バグ（診断ログ失敗によるロック永久化）を発見し併せて修正)
- 2026-08-13-02-fix-log-critical-sanitize-notification.md (logCriticalのOS通知にsanitizeRegex適用、PII/APIキー漏洩を防止)
- 2026-08-13-05-fix-apply-metadata-patch-runtime-guard.md (applyMetadataPatchにurl/timestamp実行時ガードを追加、型キャスト経由の改ざんを防止)
- 2026-08-13-03-fix-pending-queue-tags-unbounded-growth.md (pendingChromeStorageQueueのマージ後サイズ検証を拡張、content間引き後もtags肥大化する場合は末尾優先で切り詰め)
- 2026-08-13-04-fix-logger-flush-alarm-not-cleared.md (LogFlushSchedulerにclear()追加、persistPending成功時とclearLogsでスケジュール済みアラームを解除)

### 2026-08-11 アーキテクチャ深深化Epicでアーカイブ済み（11件）

- 2026-08-11-01-refactor-architecture-deepening-epic.md (5候補と子PBIを依存順に実装。atomic Saved URL保存、unified history query、panel state seam、handler依存縮小、review summaryのAIService移行を完了)
- 2026-08-11-02-deepen-saved-url-entry-module.md (Saved URL metadataのatomic CAS、metadata patch retry、旧queue payload互換)
- 2026-08-11-03-unify-history-query-module.md (SQLite history panelのquery/enrichment統合、最新row限定enrichment)
- 2026-08-11-04-deepen-sqlite-history-panel-test-seams.md (DOM非依存state seam、request generation guard、stale response防止)
- 2026-08-11-05-unify-recording-handler-interface.md (handler最小依存、共有closure、composition wiring整理)
- 2026-08-11-06-migrate-review-summary-to-ai-service.md (AIService factory注入、alarm/message共有、AIClient直接生成除去)
- 2026-08-10-01-refactor-dashboard-sqlite-result-contract.md (Epicへ統合し、SQLite結果契約とDashboard失敗処理を実装)
- 2026-08-10-02-refactor-sqlite-client-result-surface.md (Epicへ統合し、重複結果surfaceを整理)
- 2026-08-10-03-refactor-background-composition-wiring.md (Epicへ統合し、production compositionとrecording依存を整理)
- 2026-08-10-04-refactor-sqlite-offscreen-response-protocol.md (Epicへ統合し、SQLite response protocolを実装)
- 2026-08-10-05-refactor-recording-offline-policy.md (Epicへ統合し、offline policy metadataを実装)

### 2026-08-11 セッションでアーカイブ済み（3件）

- 2026-08-11-02-refactor-handler-registry-composition-root.md (handler registryをcomposition rootへ移設し、全19件のtrust levelを契約テストで固定)
- 2026-08-11-03-test-offline-retry-contract.md (obsidian_sync retryのmaskedCount不使用、SQLite/metadata step非再実行を契約テストで固定)
- 2026-08-11-04-refactor-dashboard-opfs-migration-decoder.md (DashboardのopfsMigrationV2*フィールドに厳密decoderを適用)

### 2026-08-12 セッションでアーカイブ済み（5件）

- 2026-08-01-17-fix-encryption-key-session-storage.md (マスターパスワード未設定時の暗号化キーをchrome.storage.sessionへ移行。マイグレーション・local storageフォールバック・PRIVACY.md更新を完了)
- 2026-08-07-08-refactor-ai-client-service-unification.md (AIClientをRemoteAIServiceの薄い委譲ラッパー化。in-flight重複排除・factory reuseを実装。AIClient自体の削除は高リスクのため保留)
- 2026-08-11-07-fix-sqlite-history-panel-reducer-consistency.md (sqliteHistoryPanelの全state mutationをhistoryStateReducer経由に統一)
- 2026-08-11-08-fix-metadata-patch-queue-capacity.md (metadata patch coalescing・payload上限100KB・content省略・RetryableItem対応を完了)
- 2026-08-11-09-fix-history-fallback-failure-contract.md (fallback検索失敗時にServiceErrorを返しover-fetchを解消)

### 2026-08-12 セッションでアーカイブ済み（Logger/Error層深耕 ― 6件）

- 2026-08-12-01-refactor-move-message-handler-registry-to-composition-root.md (handler registryをcomposition rootへ移設し、service-worker.tsの責務を削減。createMessageRegistryCompositionを新設)
- 2026-08-12-02-refactor-migrate-aiclient-tests-to-aiservice.md (aiClient.test.tsとaiClient-priority-fallback.test.tsの実質テストをRemoteAIService.test.tsに移行。aiClient.test.tsは委譲contractに縮小)
- 2026-08-12-03-feat-dashboard-multitab-ai-test-correlation.md (AIテスト進捗に相関IDを付与し、複数ダッシュボードタブの干渉を防止)
- 2026-08-12-04-refactor-logger-core-concern-separation.md (Logger core を LogBuffer/LogSanitize/LogStorageAdapter/LogFlushScheduler に分割。core.tsはオーケストレータ化)
- 2026-08-12-05-refactor-logcritical-notification-seam.md (logCriticalから通知責務をCriticalAlertSinkアダプタに分離。sqliteAlert.tsも明示的にsinkを渡す)
- 2026-08-12-06-refactor-resolvelogsource-stack-removal.md (resolveLogSourceのnew Error().stackパースを削除し、sourceを明示渡しのみに)
- 2026-08-12-07-refactor-errorMessage-retain-as-is.md (errorMessage()を削除テストで現状維持と確定。rationaleコメントを追加)

### 2026-08-09 セッションでアーカイブ済み（17件）

アーキテクチャレビュー2026-08-08・2026-08-09の指摘対応。いずれもコード上で完了を確認済み。

- 2026-08-08-01-refactor-recording-logic-split.md (RecordingLogic 541行を RecordingCache/RecordingValidator/RecordingLogic に分割)
- 2026-08-08-02-refactor-ai-service-test-connection.md (AIServiceにtestConnectionを追加。RemoteAIServiceのsuccess/error欠落バグも修正)
- 2026-08-08-03-refactor-panel-contract-cleanup.md (refresh()をoptional化。14実装中8件は実処理を持つため削除は誤りと判明)
- 2026-08-08-04-refactor-messaging-layer-consolidation.md (整合性テストの手書きリストをソース導出方式へ)
- 2026-08-08-05-refactor-ai-provider-asymmetry.md (Geminiの429リトライ・使用量0記録・BuiltInAiのsanitizeContent未通過を解消)
- 2026-08-08-06-test-untested-modules-coverage.md (recordingCache・VULN-014/004にテスト31件追加)
- 2026-08-08-07-fix-sqlite-history-pagination.md (**実害修正**: 履歴1000件超の51ページ目以降が閲覧不能。サーバ側ページングへ)
- 2026-08-08-08-refactor-dead-code-and-seam-bypass.md (死蔵判定を3点とも訂正。i18nは非等価のためseam補強)
- 2026-08-09-10-fix-dashboard-sqlite-lasterror-snapshot.md (**実害修正**: deps.lastErrorが起動時nullで凍結され15箇所のエラー文言が未表示だった問題をgetter化で解消)
- 2026-08-09-11-refactor-dashboard-sqlite-dual-wiring.md (createSqliteClientDepsで本番/テストの配線を共有化)
- 2026-08-09-12-fix-querylogs-error-swallowing.md (**実害修正**: DB障害時に空ファイルをDLし「completed」表示していた問題)
- 2026-08-09-13-refactor-sender-trust-policy.md (registryに信頼レベルを必須化。無防備だったハンドラを強化)
- 2026-08-09-14-refactor-remove-offscreen-sqlite-shim.md (非推奨再エクスポート層を削除。offscreenテストが152→175件に)
- 2026-08-09-15-investigate-markdown-sanitizer-divergence.md (調査完了・**対応不要**。ADRが用途別使い分けを定めており現状が正しい)
- 2026-08-09-16-refactor-remove-dashboard-sqlite-test-wrapper.md (本番未使用のテスト専用wrapperを削除し72箇所をハーネス経由へ)
- 2026-08-09-17-refactor-remove-per-handler-sender-guards.md (認可判定を1箇所に集約。削除前に全19型×3送信元の網羅テスト59件を用意)
- 2026-08-09-18-refactor-cleansing-rule-table.md (**実害修正**: 32ルール中15件がcount経路で捨てられていた問題。既定設定で表示件数 4→6 に是正。countTargets.ts 497行を削除)
- 2026-08-09-19-refactor-sqlite-read-result-union.md (**実害修正**: DB障害が「データがありません」と表示される問題。読み取り系4関数をCallResult貫通に)

### 2026-08-09〜10 セッションでアーカイブ済み（5件）

- 2026-08-09-20-refactor-cleansing-rule-single-source.md (ルール宣言が10層に散在し既定値が7ルール食い違っていた問題。「新規ユーザー既定値」と「未指定時フォールバック」を分離しCLEANSING_RULES表から導出。実装中にenhancedHidden/emptyElemの追加の食い違いを発見・是正。実装計画は3箇所想定だったが実際は5箇所[aiSummaryCleansingSettingsV2.ts]。テスト7680→7690)
- 2026-08-09-21-refactor-sqlite-write-result-union.md (**実害修正**: 削除・スター操作の失敗時に画面が完全無反応だった問題。変更系9メソッドをCallResult化し共有可変lastErrorを完全削除。実装中に「toggle_starの成功レスポンスがsuccessを欠きスター操作が成功時も失敗扱いだった」実害を追加発見・是正。テスト7690→7697)
- 2026-08-09-22-refactor-shallow-static-form-panels.md (init関数を転送するだけの9ファイル133行を宣言表+アダプタへ集約。staticForm/が12→5ファイルに。id検証テストは変異テストで有効性確認済み。**DoDの手動確認[9タブをChromeで開く]は実装者環境で未実施**。テスト7697→7711)

- 2026-08-09-24-refactor-dashboard-reverse-dependency.md (panel層→dashboard.tsの逆依存と二重bootstrapを解消。dashboard.ts 1000行超→93行。借り手が1人しかいない関数を共有モジュールに置く形をやめ、generalSettings/connectionTests.ts・settingsForm.ts と panel 側へ再配置。**計画のRed前提は誤りだった**: testDir/vitest.setup.ts が chrome を全体モックするため「import すると初期化が落ちる」は起きず、import グラフをソース文字列で検証する形に書き換えた。ディープリンクは start() へ渡す形になり click 合成フォールバックが不要に。テスト7711→7727)
- 2026-08-08-09-refactor-dashboard-dual-bootstrap.md (Phase1/3は先行セッションで完了、残る Phase2/4 を 2026-08-09-24 が実施したため完了扱い)

### 2026-08-10 セッションでアーカイブ済み（2件）

- 2026-08-07-13-refactor-service-wiring-backend-consolidation.md (サービス配線・StorageBackend・プロバイダ設定表示・エラー処理の統合候補。調査結果「実重複でない/高リスク」と判断し対応不要でクローズ)
- 2026-08-09-23-refactor-sqlite-transport-layers.md (**Epic 8pt・全Phase完了**)。Phase1(型二重化解消)・Phase2(失敗表現のServiceResult統一)・Phase3(confirmToken要否の単一ソース化)を実施。Phase3 はシニア相談を経て `tokenExempt` 免除リスト方式（fail-safe）で実装。旧実装でトークン不要だった破壊的操作3件（append_to_obsidian/purge_now/content_purge_now）を要トークン化。トークン要否を `messaging/sqliteOperationSecurity.ts` に一元化し送受信ドリフトを排除。**このセッションでアーカイブした実装計画**: `2026-08-09-pbi23-sqlite-transport-layers-plan.md` / `2026-08-09-pbi23-phase3-senior-consultation.md`

**同セッションでアーカイブした実装計画（dev-docs/archived/plans/）10件**:
2026-07-27-pbi11 / pbi13 / pbi15 / pbi24 / pbi26 / pbi27 / pbi29-36-35 / pbi34 の各計画と
2026-07-26-chrome-built-in-ai-provider-plan.md。いずれも対応PBIがアーカイブ済み。

---

### 2026-08-07 セッションでアーカイブ済み

**実装済みPBI（dev-docs/archived/pbi/）** ― 重複コード解消:
- 2026-08-07-01-refactor-ai-provider-common-extraction.md (Gemini/OpenAIプロバイダ重複をAIProviderStrategy基底クラスへ抽出)
- 2026-08-07-02-refactor-master-password-ui-unification.md (マスターパスワードUIのpopup/dashboard統合)
- 2026-08-07-03-refactor-settings-export-import-ui-unification.md (設定エクスポート/インポートUI統合)
- 2026-08-07-04-refactor-utility-functions-consolidation.md (escapeHtml/base64/showStatus等の共通化)
- 2026-08-07-05-refactor-domain-matching-consolidation.md (ドメインマッチング/wildcardToRegex統合)
- 2026-08-07-06-refactor-legacy-url-storage-removal.md (urlStorageをsavedUrlStoreへ統合・削除)
- 2026-08-07-07-refactor-allowed-urls-single-source.md (許可URL二重実装の単一ソース化・Obsidianポート27124バグ修正)
- 2026-08-07-09-refactor-pending-queue-unification.md (保留キュー3実装をStorageBackedQueueへ共通化)
- 2026-08-07-10-refactor-provider-labels-single-source.md (PROVIDER_LABELSをaiProviderLabels.tsへ単一ソース化)
- 2026-08-07-11-refactor-sqlite-extract-domain-consolidation.md (sqliteEngineContextのextractDomainをwww除去に統一)
- 2026-08-07-12-refactor-duplicate-test-consolidation.md (Gemini/OpenAI/fieldValidationの重複テスト統合)

**実装計画（dev-docs/archived/plans/）**:
- 2026-08-07-01〜06 の各実装計画（ai-provider-common-extraction / master-password-ui-unification / settings-export-import-ui-unification / utility-functions-consolidation / domain-matching-consolidation / legacy-url-storage-removal）

### 2026-08-02 セッションでアーカイブ済み

- 2026-08-02-01-feat-expand-prompt-injection-tests.md (プロンプトインジェクション検知テスト拡充。OWASP/日本語含むインジェクションマトリクスと誤検知ガードを `promptSanitizer-owasp-matrix.test.ts` に追加。npm run validate成功)
- 2026-08-02-02-feat-optimistic-lock-stress-test.md (楽観的ロックのストレステスト。大量順序バッチ・キー間独立性・リトライ枯渇時のConflictError・冪等更新の収束を `optimisticLock-stress.test.ts` に追加。npm run validate成功)
- 2026-08-02-03-feat-privacy-pipeline-integration-test.md (プライバシーパイプラインのPIIリーク防止検証。クラウドAI送信データに生PIIが含まれないことを成功/ローカル失敗/マスク済みクラウドの各モードで `privacyPipeline-pii-leak.test.ts` に追加。npm run validate成功)
- 2026-08-02-04-fix-obsidian-api-key-leakage-prevention.md (Obsidian APIキー漏洩防止のクライアントレベル検証。ヘッダーへの正当な配置と、ログへの生キー非出力を `obsidianClient-api-key-leak.test.ts` に追加。npm run validate成功)
- 2026-08-02-05-fix-sqlite-unique-constraint-validation.md (SQLiteの(url, created_at) unique制約検証。重複INSERTが静かに無視され、同一URL別タイムスタンプが保持されることを `recordsRepo-unique-constraint.test.ts` に追加。npm run validate成功)

### 2026-08-02 セッションでアーカイブ済み（機能追加分）

- 2026-08-02-01-feat-builtin-ai-diagnostics.md (診断パネルにブラウザ内蔵AI診断セクションを追加。builtInAiDiagnosticsService + diagnosticsPanelに診断表示・モデルダウンロード導線を実装。npm run validate成功)

### 2026-08-01 セッションでアーカイブ済み

- 2026-08-01-22-fix-tranco-domains-clear-cost-documentation.md (saveOldTrancoDomains/clearOldTrancoDomainsのJSDocにsaveSettings()経由のコスト特性を明記。ロジック変更なし)
- 2026-08-01-21-fix-offline-queue-test-pending-promise-cleanup.md (persists retryCount progressテストの未解決Promiseを明示的にresolve/awaitしてクリーンアップする形に変更)
- 2026-08-01-20-fix-trustdb-dynamic-import-duplication.md (trustDb.tsの3箇所の重複する動的importをgetSettingsStore/getStorageTypesヘルパーに集約)
- 2026-08-01-19-fix-offline-queue-save-frequency.md (saveQueue書き込みコスト・頻度を調査。unlimitedStorage権限によりクォータ制限なし、耐障害性とのトレードオフを優先し対応不要と判断してクローズ)
- 2026-08-01-18-fix-offline-queue-pending-filter-complexity.md (retryAll()のpending配列除去をfilter(O(n^2))からshift()(O(n))に改善)
- 2026-08-01-16-fix-trustdb-settings-store-unification.md (trustDb/trancoConsentManagerのtranco_domains・tranco_versionをgetSettings/saveSettings経由に統一。npm run validate成功)
- 2026-08-01-15-fix-offline-queue-rate-limit.md (retryAll()にMAX_JOBS_PER_CYCLE=20を追加、上限超過分は次回サイクルへ持ち越し。npm run validate成功)
- 2026-08-01-14-fix-offline-queue-alarm-await.md (alarmsリスナーをasync化しPromise.allSettledで並列待機、retryAll()をジョブ単位保存に変更。npm run validate成功)
- 2026-08-01-13-fix-url-fallback-triggered-optimistic-lock.md (setUrlFallbackTriggeredをwithOptimisticLockに統一、URL照合を他setterと同じ非正規化方式に変更。npm run validate成功)
- 2026-08-01-01-fix-service-worker-init.md (Service Worker の init() 呼び出し。遅延マイグレーションで E2E 競合を回避。v6.7.7 としてリリース)
- 2026-08-01-02-fix-crypto-envelope-validation.md (暗号化エンベロープ入力検証強化。v6.7.7 としてリリース)
- 2026-08-01-03-fix-hmac-key-protection.md (HMAC 署名鍵暗号化保存。v6.7.7 としてリリース)
- 2026-08-01-04-fix-prompt-injection-defense.md (プロンプトインジェクション対策強化。v6.7.7 としてリリース)
- 2026-08-01-05-fix-content-script-sender-validation.md (VALID_VISIT sender 検証 + レート制限。v6.7.7 としてリリース)
- 2026-08-01-06-fix-pii-long-token-leak.md (PII long-token マスク漏れ修正。v6.7.7 としてリリース)
- 2026-08-01-07-fix-non-idempotent-retry.md (POST 5xx 再送禁止。v6.7.7 としてリリース)
- 2026-08-01-08-fix-recording-state-resource-management.md (Mutex/Cache/SessionStore リソース管理。v6.7.7 としてリリース)
- 2026-08-01-09-fix-fetch-utility-robustness.md (fetch timeoutMs/AbortError/IPv6/localhost。v6.7.7 としてリリース)
- 2026-08-01-10-fix-crypto-maintainability.md (暗号化モジュール保守性。v6.7.7 としてリリース)
- 2026-08-01-11-fix-obsidian-client-robustness.md (Obsidian クライアント堅牢性。v6.7.7 としてリリース)
- 2026-08-01-12-fix-ai-provider-consistency.md (AI プロバイダー整合性。v6.7.7 としてリリース)

### 2026-07-30 セッションでアーカイブ済み

- 2026-07-30-38-feat-edge-phi-mini-provider-support.md (Edge (Phi-mini) Built-in AI 対応。実機検証でAPI形状がChromeと同一と判明し、既存 `BuiltInAIClient` に動的コンテキスト切り詰め・`oncontextoverflow`監視・ブラウザ別案内文言を追加。i18n・テスト実装済み。`browserSupport.ts` のデッドコード `supportsBuiltInAI()` を削除。v6.7.4 としてリリース)

### 2026-07-28 セッションでアーカイブ済み

- 2026-07-26-32-feat-built-in-ai-provider-implementation.md (TDDによるBuilt-in AI Provider実装。`BuiltInAIClient`（Service Workerから`LanguageModel`を直接呼び出す実装）をTDDで構築し`LocalAIService`/`FallbackAIService`に統合、`offscreen.ts`をSQLite専用に純化、旧`localAiClient.ts`を削除。優先度リストの`built-in-ai`スロット判定を`AIClient`に実装しフォールバックが動作することを単体テストで検証。ダッシュボードUIに選択肢を追加しi18n対応。実機Service Workerで`LanguageModel.create()`→`session.prompt()`の成功を確認、Playwrightで`@interaction`E2Eテスト化（`dashboard-built-in-ai.spec.ts`、`playwright.config.ts`に`interaction`プロジェクト新設）。オフライン動作確認の受け入れ基準はGemini Nanoがオンデバイス推論で外部通信を行わないため検証行為自体が成立しないと判断し撤回、コードレビューで外部通信呼び出し不在を確認する形に代替。全7272テスト・型チェック・ビルド成功)
- 2026-07-26-31-feat-built-in-ai-provider-integration-design.md (Built-in AI Provider統合設計。PBI本文が想定していた`AIProviderStrategy`/`AIClient.registerProvider`経由ではなく、2026-07-27 ADR「AIClientとAIServiceの統一方針」に沿って`AIService`経由で統合する設計に転換。Service Worker直接呼び出し・長文前処理・状態別UX・ダッシュボードUI統合を `dev-docs/2026-07-28-built-in-ai-provider-integration-design.md` に設計、チームレビュー承認済み)
- 2026-07-26-30-feat-chrome-built-in-ai-oss-research.md (Chrome Built-in AI OSS実装3件・Prompt API公式仕様を調査し `dev-docs/2026-07-27-chrome-built-in-ai-oss-research.md` にレポート化。実機検証によりService Worker内で`LanguageModel`へ直接アクセス・呼び出しできることを確認、既存の「Offscreen Document必須」という前提に疑義を提示。改善候補6件をPBI-31に引き継ぎ)

### 2026-07-27 セッションでアーカイブ済み

- 2026-07-25-11-fix-verify-constant-time-compare.md (constantTimeCompareフォールバック実装の定数時間性を検証。ベンチマークスクリプト作成・Playwright 可用性チェック・ADR 記録・実 Chrome ブラウザでのタイミング計測完了。有意差あり(t=2.2381)を確認。追加緩和策は不要と判断しPBI-33をクローズ)
- 2026-07-27-33-fix-constant-time-compare-mitigation.md (constantTimeCompareフォールバックのタイミングサイドチャネル緩和。なぜなぜ分析の結果、追加緩和策は不要と判断。ローカルのパスワード検証のみでネットワークに露出しないため、1.85μsのタイミング差は攻撃面に影響しない)
- 2026-07-26-27-fix-popup-dashboard-settings-duplication.md (popup の重複設定 UI を削除し dashboard に一本化。共有モジュールはファイル削除せず popup 側の init 呼び出しのみ除去。自動テスト・ビルド検証済み)
- 2026-07-25-35-fix-service-worker-state-persistence.md (`isCacheInitialized`/`autoSavedBadgeTabs` を `chrome.storage.session` へ永続化、実ブラウザ動作確認済み)
- 2026-07-25-36-refactor-service-worker-singleton-di.md (`TabCache` の遅延初期化パターン試験導入、実ブラウザ動作確認済み)
- 2026-07-26-29-refactor-service-worker-god-file-split.md (オフラインキュー処理抽出・未使用 `RecordingPipeline` import 削除、実ブラウザ動作確認済み)
- 2026-07-26-24-refactor-utils-subdirectory-split.md (`crypto.ts`/`typesCrypto.ts` を `src/utils/crypto/` へ移行、Task 1完了としてアーカイブ)
- 2026-07-26-26-refactor-ai-client-service-unification.md (`AIService` への統一方針を ADR に記録、`AIClient` に新規利用非推奨の JSDoc を追加)
- 2026-07-26-13-fix-legacy-dual-write-default.md (`pendingChromeStorageQueue.ts` を新設し chrome.storage 書き込み失敗時のリカバリキューを実装。デフォルト変更は影響範囲が大きいため見送り、ADRに記録)
- 2026-07-26-15-fix-settings-migration-non-destructive.md (`settings` 移行時の個別キー削除を `legacy_settings_backup_*` への退避に変更。破損時の復元ロジックと30日後のクリーンアップを追加)

### 2026-07-26 セッションでアーカイブ済み

- 2026-07-22-01-doc-response-size-limit-adr.md (response-size-limit用ADR作成、後片付け漏れを確認しアーカイブ)
- 2026-07-22-02-refactor-response-size-limit-detection.md (ASTベース検出ロジックへのリファクタ、後片付け漏れを確認しアーカイブ)
- 2026-07-25-01-fix-release-command-injection.md (release.ymlコマンドインジェクション修正、重複ファイルを整理)
- 2026-07-25-02-fix-oauth-response-log-leak.md (OAuthログ漏洩防止、重複ファイルを整理)
- 2026-07-25-03-fix-cws-publish-reliability.md (CWS公開ステップ信頼性向上、重複ファイルを整理)
- 2026-07-25-04-feat-ci-security-review-checklist.md (CI/CDセキュリティレビューチェックリスト作成、重複ファイルを整理)
- 2026-07-25-05-feat-log-sensitivity-policy.md (ログ機密性分類ポリシー策定、重複ファイルを整理)
- 2026-07-25-06-feat-external-api-reliability-guideline.md (外部API信頼性設計ガイドライン策定、重複ファイルを整理)
- 2026-07-25-07-feat-eslint-rule-testing-guideline.md (ESLintルールテストケース生成プロセス確立、重複ファイルを整理)
- 2026-07-25-08-feat-cwe-classification-guideline.md (CWE分類フレームワーク適用ガイドライン、重複ファイルを整理)
- 2026-07-25-09-doc-api-endpoint-documentation.md (Obsidian Local REST APIエンドポイント一覧を文書化)
- 2026-07-25-10-fix-magic-numbers-extraction.md (背景処理のマジックナンバーを名前付き定数に抽出)
- 2026-07-25-12-doc-recording-pipeline-edge-cases.md (RecordingPipelineのステップ実行順序をコメントで図示)
- 2026-07-25-13-fix-verify-inline-event-handler.md (recordBtn等の.onclick=パターンに設計意図のコメント追加)
- 2026-07-25-14-fix-pii-regex-redos-hardening.md (PIIサニタイズのemailパターンによるReDoS解消)
- 2026-07-25-15-fix-hardcoded-japanese-strings.md (popup.html日本語ハードコード修正、13箇所。options.html分はPBI-33に分割)
- 2026-07-25-16-fix-ai-summary-locale-default.md (AI要約デフォルトプロンプトのロケール解決を修正)
- 2026-07-25-17-fix-privacy-consent-integrity-signature.md (プライバシー同意記録にHMAC署名検証を追加)
- 2026-07-25-18-fix-data-retention-after-consent-withdrawal.md (同意撤回時のデータ削除確認ダイアログ追加)
- 2026-07-25-19-fix-migration-retry-limit.md (マイグレーション失敗の無限リトライに上限を追加)
- 2026-07-25-20-fix-logger-batch-flush-strategy.md (ログバッチフラッシュの既存実装状況を記録・SW終了時タイムアウト可視化)
- 2026-07-25-21-fix-ai-call-deduplication.md (AI要約リクエストのin-flight重複排除を実装)
- 2026-07-25-22-fix-duplicate-check-race-condition.md (RecordingPipelineにURL単位のMutexを追加)
- 2026-07-25-23-fix-sqlite-optimistic-lock.md (SQLite楽観的ロックの現状調査、対応不要と判断)
- 2026-07-25-24-fix-focus-trap-consistency.md (フォーカストラップの共通ロジックを抽出し未使用箇所に適用)
- 2026-07-25-25-refactor-background-error-handling.md (共通エラーハンドリングラッパーの導入状況を記録)
- 2026-07-25-26-refactor-legacy-typescript-patterns.md (settingsへの値代入をassignSettingValue()経由に統一)
- 2026-07-25-27-refactor-obsidian-api-abstraction.md (Obsidian Local REST APIのパス組み立てを一元化)
- 2026-07-25-28-fix-message-type-contract-testing.md (メッセージ型契約テストをVALID_MESSAGE_TYPESからSSOT自動導出化)
- 2026-07-25-29-refactor-test-setup-simplification.md (chrome.i18nメッセージモックをen/messages.jsonから動的生成)
- 2026-07-25-30-fix-pbkdf2-legacy-timing-sidechannel.md (PBKDF2レガシー検証パスのタイミングサイドチャネル解消)
- 2026-07-25-31-fix-verify-legacy-crypto-export-removal.md (非推奨hashPassword/verifyPasswordを内部専用化)
- 2026-07-25-32-fix-export-batch-pagination.md (ローカルMarkdown全履歴エクスポートをバッチストリーミング化)
- 2026-07-25-33-refactor-domain-filter-consolidation.md (ドメインフィルタ関連コードの責務分離マップをADRとして作成)
- 2026-07-26-01-doc-privacy-md-sync.md (public/PRIVACY.mdをdocs/PRIVACY.mdの最新内容に同期)
- 2026-07-26-02-doc-design-tokens.md (デザイントークン「研墨」をDESIGN_TOKENS.mdとして文書化)
- 2026-07-26-03-fix-encryption-secret-label.md (ENCRYPTION_SECRETの誤った「廃止予定」ラベルを訂正)
- 2026-07-26-04-fix-wa-sqlite-version-pin.md (wa-sqliteバージョン方針の調査、現状維持でクローズ)
- 2026-07-26-05-feat-ci-sbom-generation.md (CIにSBOM生成ステップを追加)
- 2026-07-26-06-fix-html-lang-attribute-dynamic.md (html lang属性動的化、実装済みと確認しクローズ)
- 2026-07-26-07-fix-addlog-message-sanitization.md (addLogのmessageパラメータもPIIサニタイズ対象に追加)
- 2026-07-26-08-fix-offscreen-ai-error-exposure.md (offscreen.tsの生エラーオブジェクトのconsole出力を修正)
- 2026-07-26-09-fix-pending-storage-key-rename.md (osh_pending_pagesストレージキーをpending_pagesにリネーム)
- 2026-07-26-10-fix-i18n-plural-integration.md (applyI18nがdata-i18n-argsのcountから複数形キーを自動解決)
- 2026-07-26-11-fix-response-for-type-completeness.md (ResponseForTypeの型マッピングを全メッセージ種別に完全化)
- 2026-07-26-12-fix-protocol-version-validation.md (プロトコルバージョン検証、実装済み・制約により対応不可と判明しクローズ)
- 2026-07-26-16-fix-pending-sqlite-queue-retry-alarm.md (pendingSqliteQueueに定期リトライアラームを追加)
- 2026-07-26-17-refactor-console-to-structured-logger.md (dashboard分のconsole出力を構造化ロガーに置き換え。Offscreen分はPBI-34に分割)
- 2026-07-26-18-refactor-sqlite-client-last-error.md (SqliteClientのlastError管理をcall()に一元化)
- 2026-07-26-19-fix-tabcache-content-removal.md (TabCacheのcontentフィールドが常にnullのデッドフィールドと判明、削除)
- 2026-07-26-20-fix-offscreen-mobile-suspend-mitigation.md (モバイル検出時にSQLiteメッセージタイムアウトを短縮、既存アラームにヘルスチェックpingを相乗り)
- 2026-07-26-23-fix-dashboard-dead-code-removal.md (未参照の旧パネル実装3ファイル+テスト4件を削除、tagsPanel.tsは別PBI-35に分割)
- 2026-07-26-37-fix-dashboard-general-missing-settings.md (PBI-27着手前の前提条件。dashboardのGeneralパネルにmin_visit_duration等3項目を追加。Body Protectionは既存実装と判明し対象外)
- 2026-07-26-25-refactor-logger-split.md (logger.ts 755行をtypes/core/apiの3ファイルに分割、呼び出し元120件が多いためlogger.tsはバレルとして維持)
- 2026-07-26-34-refactor-offscreen-console-to-logger.md (Offscreen側21件のconsole出力をログ機構経由に置き換え。offscreen.tsはLOG_FORWARDメッセージでSW中継、sqliteEngineContext.tsは既存loggerを直接呼び出し可能と判明、opfsWorker.ts(Web Worker)はpostMessage経由でsqliteEngineContextに中継)
- 2026-07-26-14-fix-offline-queue-retry-skip-ai.md (前回スキップ判断を覆し実装。OfflineJob.typeが既にobsidian_sync/ai_summaryを区別済みと判明し、recordingLogic.retryObsidianWriteOnly()を追加するだけの小規模実装で完了)
- 2026-07-26-22-refactor-barrel-reexport-removal.md (aiClient.tsは誤認識と判明し対象外。残り4バレルファイルは呼び出し元が1〜2箇所と少なく、直接import化してバレル自体を削除)
- 2026-07-26-35-fix-dashboard-tagspanel-dead-code.md (調査の結果tagsPanel.tsはpanels/staticForm/tagsSettingsPanel.tsから現役でimportされている依存モジュールと判明。削除不要でクローズ)
- 2026-07-26-33-fix-hardcoded-japanese-strings-options.md (options.html日本語ハードコード約247件をi18n化。当初想定220件+複数行パターン22件+data-i18n属性欠落19件を追加発見し対応、新規i18nキー19件追加)
- 2026-07-26-28-fix-web-accessible-resources-scope.md (web_accessible_resourcesを9パターンから2パターンに絞り込み。Content Scriptから実際に必要なのはcontent-extractor.jsとicons/icon48.pngのみと判明、残りは拡張機能内部専用リソースで宣言不要と確認。実Chrome手動確認済み)

### これまでのアーカイブ済み

- 2026-07-23-05-fix-remove-unused-exports.md (未使用エクスポート82個+型34個の削除)
- 2026-07-23-04-fix-remove-unused-files.md (未使用ファイル6個の削除)
- 2026-07-23-03-fix-remove-unused-dependencies.md (未使用依存パッケージ6個の削除)
- 2026-07-22-07-back-security-lint-rule-and-review-checklist.md (lint rules + PR template)
- 2026-07-22-01-fix-obsidian-markdown-injection-core.md (VULN-001,002,004,005)
- 2026-07-22-02-fix-obsidian-markdown-injection-downstream.md (VULN-006,007,020)
- 2026-07-22-03-fix-reliability-races-resource-exhaustion.md (VULN-003,008,011,012,014,016)
- 2026-07-22-04-fix-settings-import-bypass-ssrf.md (VULN-009,010,013)
- 2026-07-22-05-fix-master-password-lockout.md (VULN-018,021)
- 2026-07-22-06-fix-master-password-protection-integrity.md (VULN-015,017,019)
- 2026-07-21-04-refactor-hardening-diagnostics-errors.md
- 2026-07-21-03-refactor-dedup-diagnostics-panel.md
- 2026-07-21-02-refactor-ai-provider-commons.md
- 2026-07-21-01-fix-diagnostic-security.md
- 2026-07-20-12-fix-gist-sync-completeness.md
- 2026-07-20-13-fix-ai-provider-response-validation.md
- 2026-07-20-17-fix-mobile-accessibility-frontend.md
- 2026-07-20-21-fix-dashboard-i18n-locale-fallback.md
- 2026-07-20-18-fix-supply-chain-adm-zip.md
- 2026-07-20-23-fix-ci-dx-improvements.md
- 2026-07-20-19-cleanup-conflictstats-docs.md
- 2026-07-20-20-fix-external-endpoint-configurability.md
- 2026-07-20-16-feat-ai-usage-controls.md
- 2026-07-20-15-fix-logger-sw-resilience.md
- 2026-07-20-14-fix-content-script-performance.md
- 2026-07-20-22-fix-local-ai-pii-masking-order.md
- 2026-07-20-11-fix-opfs-sqlite-transaction-integrity.md
- 2026-07-20-10-feat-offline-network-queue.md
- 2026-07-20-02-fix-session-store-resilience.md
- 2026-07-20-01-fix-message-type-unification.md
- 2026-07-20-09-fix-docs-dual-translation-system.md
- 2026-07-20-08-fix-changelog-release-note-guidelines.md
- 2026-07-20-07-fix-data-integrity-cleanup.md
- 2026-07-20-06-fix-security-privacy-extensions.md
- 2026-07-20-05-fix-ui-css-touchups.md
- 2026-07-20-04-fix-content-extractor-cleansing-config.md
- 2026-07-20-03-fix-i18n-module-separation.md
- 2026-07-19-02-fix-anond-whitelist-adapter.md
- 2026-07-19-01-fix-ai-duration-measurement.md
- 2026-07-18-36-feat-automate-third-party-notices.md
- 2026-07-18-35-fix-barrel-reexport-deprecation-notice.md
- 2026-07-18-34-fix-log-source-auto-completion.md
- 2026-07-18-33-feat-message-protocol-versioning.md
- 2026-07-18-32-fix-recording-pipeline-factory-extraction.md
- 2026-07-18-31-fix-wa-sqlite-exact-version-pin.md
- 2026-07-18-30-fix-consolidate-duplicate-i18n-modules.md
- 2026-07-18-29-fix-optimistic-lock-cas-reverification.md
- 2026-07-18-28-fix-pending-sqlite-queue-batch-insert.md
- 2026-07-18-27-fix-log-retention-quota-separation.md
- 2026-07-18-26-feat-mobile-offscreen-queue-limit.md
- 2026-07-18-25-fix-remove-noop-optimistic-lock-save-sqlite.md
- 2026-07-18-24-fix-tab-switch-focus-movement.md
- 2026-07-18-23-fix-permissions-page-i18n.md
- 2026-07-18-22-fix-dashboard-tablist-aria-roles.md
- 2026-07-18-21-fix-dashboard-html-lang-attribute.md
- 2026-07-18-20-fix-session-store-storage-backend.md
- 2026-07-18-19-fix-storage-quota-unlimited-storage-check.md
- 2026-07-18-18-fix-migration-backup-columns-coverage.md
- 2026-07-18-17-fix-crypto-random-log-id-fallback.md
- 2026-07-18-16-feat-plural-locale-support.md
- 2026-07-18-15-feat-readme-architecture-and-privacy-section.md
- 2026-07-18-14-fix-uuid-override-range.md
- 2026-07-18-13-fix-popup-width-responsive.md
- 2026-07-18-12-fix-content-script-sender-validation.md
- 2026-07-18-11-fix-consent-state-changed-sender-validation.md
- 2026-07-18-10-fix-remove-dead-history-panel-code.md
- 2026-07-17-09-feat-audit-log-tsv-download.md
- 2026-07-17-08-dashboard-opfs-migration-status.md
- 2026-07-16-07-decide-opfs-migration-v2-removal.md
- 2026-07-16-06-fix-idb-fallback-subframe7536-migration.md
- 2026-07-16-05-fix-sqlite-message-type-unification.md
- 2026-07-16-04-fix-adr014-file-references.md
- 2026-07-16-02-fix-architecture-knowledge-graph-findings.md
- 2026-07-13-03-fix-sqlite-history-panel-deepening.md

## 集計

| 状態 | 件数 |
|---|---|
| ⬜ 未着手・🔶 仕上げ待ち | 23（v6.10.0 リリース前提 PBI 12件、`2026-12-20-02` リリース準備継続中、`2026-12-09-07` 実機確認待ちの部分実装、round7 9件） |
| ⛔ 見送り・将来候補・条件待ち | 11（見送り 1: `2026-11-24-09` / 将来候補 4: `2026-11-24-10〜13` / トリガー・ゲート待ち・継続運用 6: `09-22-11`, `09-25-26`, `09-25-29`, `09-25-30`, `11-07-backlog`, `11-08-18`） |
| **`pbi/` 残存ファイル合計** | **80 ファイル（INDEX 1 / 個別 PBI 25 / backlog・監査台帳 54。2027-01-01 実測）** |
| アーカイブ済みPBI | 1813（`dev-docs/archived/pbi/*.md`、2027-01-01 実測。`HANDOFF-GA.md` 含む、別途 `handoff/` に 7 ファイル） |
| アーカイブ済み実装計画 | 189（`dev-docs/archived/plans/*.md`、2026-12-19 実測） |

※ 2027-01-01 追記 (大局的コード改善 round7 起票): v6.11.1 後のコードベースを再レビューし、RICE 順の PBI 2027-01-01-22〜30 の 9 件と台帳 [2027-01-01-00-backlog-holistic-review-b.md](2027-01-01-00-backlog-holistic-review-b.md) を追加した。`pbi/` 残存 70→80 (個別 PBI 16→25、backlog・監査台帳 53→54)。

※ 2027-01-01 追記 (Wave2 リリース準備 PBI 完了): 10・12 を完了・アーカイブし、v6.10.0 リリース前提 PBI を 14→12 件、`pbi/` 残存 72→70 (個別 PBI 18→16)、アーカイブ済み PBI 1811→1813 に更新。PR #353 / #354 をマージ済み。

※ 2027-01-01 追記 (Wave1 リリース準備 PBI 完了): 01・08・09 を完了・アーカイブし、v6.10.0 リリース前提 PBI を 17→14 件、`pbi/` 残存 75→72 (個別 PBI 21→18)、アーカイブ済み PBI 1808→1811 に更新。PR #349 / #350 / #351 をマージ済み。`npm run validate` 1438 files / 20,190 tests 全緑。

※ 2027-01-01 追記 (残存 PBI の優先度付け): 残る個別 PBI 21 件を同じ基準の RICE で再採点し、優先順位表を [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md) に記録した。各 PBI 末尾に順位・RICE スコア・依存・制約を追記し、`pbi/` 残存 74→75 (backlog・監査台帳 52→53)。ゲート・裁定待ちの `2026-11-24-09` と `2026-09-25-30` も順位表に含め、実行は保留として扱う。

※ 2027-01-01 追記 (pbi-cleanup): `2026-12-22-05` の INDEX 更新待ち 2 項目を確認・完了としてアーカイブし、`pbi/` 残存 75→74 (個別 PBI 22→21)、アーカイブ済み PBI 1807→1808。残る旧 release-prep PBI 21 件は、EOL 日付・手動確認・公開後監視など未達項目が実在するため B として残置。

※ 2027-01-01 追記 (大局的コード改善 round6): PBI 2027-01-01-01〜12 を起票・実装・完了・アーカイブし、`pbi/` 残存 74→75 (個別 PBI 22 のまま、台帳 51→52)、アーカイブ済み PBI 1787→1799。validate 1433 files / 20,092 tests 全緑、build 緑。

※ 2026-12-31 追記 (レビュー指摘の PBI 起票・実装): Dependabot 残件修正のコードレビューで挙がった 3 件を PBI 2026-12-31-01〜03 として起票し、`pbi/` 残存 74→77 (個別 PBI 22→25) に更新。同日 01〜03 の実装と検証を完了（PR・レビュー・アーカイブ待ち）。あわせて修正レビューの追加指摘（テスト構造）を PBI 2026-12-31-04 として起票し、`pbi/` 残存 78 (個別 PBI 26) に更新。

※ 2026-12-20 追記 (v6.9.88 リリース): タグ `v6.9.88` を push して Release workflow が成功し、GitHub Release 作成と Chrome Web Store / Edge Add-ons / AMO への提出を完了した。コードフリーズは v6.10.0 リリースまで継続する。

※ 2026-12-20 追記 (v6.9.88 版上げ): コードフリーズ中のリリース準備として `package.json` を 6.9.88 に上げ、`sync-version.mjs` で docs/version.json・package-lock.json・cli/Cargo.toml・cli/Cargo.lock を同期、docs/index.html のバッジと `CHANGELOG.md` の `[6.9.88] - 2026-12-20` を確定、`CHROMEWEBSTORE.md` の Target version を更新した。タグ作成・ストア提出は未実施。

※ 2026-12-20 追記 (v6.10.0 リリース準備 PBI 起票): PBI 2026-12-20-02 を追加し、`pbi/` 残存 55→56 (個別 PBI 12→13) に更新。2026-12-20 から v6.10.0 リリースまで新機能追加を凍結するコードフリーズを宣言。

※ 2026-12-20 追記 (GA スモーク Brave 対応完了): PBI 2026-12-20-01 の完了・アーカイブに伴い、`pbi/` 残存 56→55 (個別 PBI 13→12)、アーカイブ済み PBI 1782→1783 に更新。既定 3 ブラウザは不変更で、Brave 任意実行のフル smoke 合格を記録。

※ 2026-12-20 追記 (GA スモーク Brave 対応の起票): PBI 2026-12-20-01 を追加し、`pbi/` 残存 55→56 (個別 PBI 12→13) に更新。既定の 3 ブラウザは変更しない。

※ 2026-12-19 追記 (リリース前実機確認完了): PBI 2026-12-19-03 の完了・アーカイブに伴い、`pbi/` 残存 56→55 (個別 PBI 13→12)、アーカイブ済み PBI 1781→1782 に更新。Chrome 不在・AMO secret 不在・Edge 未実施・人手目視は blocker/人手項目として記録し未完了のまま。

※ 2026-12-19 追記 (Rust/WASM patch 更新完了): PBI 2026-12-19-02 の完了・アーカイブに伴い、`pbi/` 残存 57→56 (個別 PBI 14→13)、アーカイブ済み PBI 1780→1781 に更新。

※ 2026-12-19 追記 (旧 wa-sqlite サンセット完了): PBI 2026-09-05-32 の完了・アーカイブに伴い、`pbi/` 残存 58→57 (個別 PBI 15→14)、アーカイブ済み PBI 1779→1780 に更新。

※ 2026-12-19 追記 (残タスク分析): whywhy 30x3 分析で新規 PBI 2 件 (`2026-12-19-02`, `2026-12-19-03`) を追加し、`2026-09-05-32` の ADR-014 ゲート充足 (2026-12-17 到達 + issue #154 の genuine 報告 0 件) を確認した。`pbi/` 残存 56→58 (個別 PBI 13→15)。

※ 2026-12-19 追記: PBI 2026-12-18-07 (E2E context 共有) の完了・アーカイブに伴い、`pbi/` 残存 57→56、アーカイブ済み PBI 1777→1779 (匿名 KEK 修正 PBI 2026-12-19-01 と 2026-12-18-07 の追加) に更新。

※ 2026-12-19 再同期: PBI 棚卸し（pbi-cleanup）で集計を実測値へ更新（`pbi/` 残存 46→57、アーカイブ済み PBI 1687→1777）。ドリフト修正として、完了済み PBI を指す 2 箇所のリンク（`2026-12-02-03` / `2026-12-02-04`）をアーカイブ先へ張り直した。アーカイブ対象（A: 全 [x] または INDEX 実装済み）は 0 件（全 [x] の `09-25-26` は監視契約の文書化完了で、INDEX の 🔵 監視中のため残置。`2026-11-24-14` は監査台帳のため C 分類で残置）。詳細はコミットメッセージを参照。

※ 数算（2026-10-13 再測）: アーカイブ済みPBI = `ls dev-docs/archived/pbi/*.md | wc -l`、アーカイブ済み実装計画 = `ls dev-docs/archived/plans/*.md | wc -l`、pbi/ 残存 = `ls pbi/*.md | wc -l`。旧 1166 / 153 は実ファイル数と乖離していたため実数へ再同期した。数値は ls 実行時点の実数。

※ 2026-10-19 再同期: 集計を実測値へ更新（`pbi/` 残存 31→46、アーカイブ済み PBI 1344→1408）。2026-10-18 security-audit run-2 の PBI 26 ファイル追加と、01/05/08 の 3 件アーカイブを反映。内訳の「B / live 台帳 / 統合 PBI」は初回作成時の分類で実ファイルと対応しなくなっていたため、日付・種別で数え直した内訳に置き換えた。

※ 2026-09-28 整理: 全体リファクタリングラウンド 14 件（01/02/03/04/06/07/08/09/11/12/13/15/16/17）+ 追加ラウンド 6 件（18/19/20/21/22/23）の計 20 件を実装確認の上アーカイブ。確認内容は実装コミット 20 件の対応付け・3 ゲート green（type-check / lint 0 errors / npm test 14,668 passed）。ドリフト修正: (1) アーカイブ 20 件のファイル内 checkbox が未チェックのままだったため全 [x] 化（22 は元から完了）、(2) PBI 12 の box 文言「`dev-docs/plans/` 配下」が実態（ADR 記録）と不一致だったため [x] 化で解消、(3) 集計表の件数が実態と乖離していたため再同期（未着手 4→9・監視 1→5・残存 6→23・live 台帳 4→8・アーカイブ 947→967）、(4) CHANGELOG には 09-28 ラウンド分の記載なし（最新 6.9.27 は 09-26 リリース分。リリース時バッチ方式のため次回リリース時に記載要）、(5) PBI 18 の実ブラウザ手動確認（`getBytesInUse()`）は残存項目としてアーカイブファイル内の注記を維持。

※ 2026-09-24 整理: 完遂ラウンドの台帳 3 件（archloop-0923 / archloop-0923b / archloop-0923c）を `dev-docs/archived/pbi/` へアーカイブ。各ラウンドの未採用候補（ProviderSlotRunner・queryPlan・CleansingRuleView・KeyDerivation・Retry-policy）は 2026-09-23 時点で future.md 統合台帳へマージ済みのため、台帳に live な追跡項目はない。INDEX 集計表を現状に再同期し、future.md・アーカイブ履歴の台帳リンクをアーカイブ先へ張替え。

※ 2026-09-22 整理: 完遂ラウンドの台帳 10 件（post-v699 / review-fixes / review-findings-r3 / arch-review-0917b / arch-review-0917c / archloop-0917 / holistic-0918 / archloop-0918-17to19 / archloop-0921b / archreview-0920）を `dev-docs/archived/pbi/` へ移動（archloop-0918 は同日第5ループ台帳と同名のため `-17to19` 接尾辞）。完了ラウンドの節を「進行中」から「アーカイブ履歴」へ移動し、2026-09-22 保留候補 3件を INDEX に追加。

※ 2026-09-23 整理: 完遂ラウンドの台帳 8 件（archloop-0915 / archloop-0915b / arch-review-0917 / holistic-0918b / holistic-0918c / archloop-0921 / holistic-0921 / firefox-support）をアーカイブし、未採番候補 7 件（合成ルート深掘り・MAX_PROVIDERS・utils 物理再配置・formatBytes 双子・console→logger・P3・P4）を future.md 統合台帳にマージ。同日、採点内容が各 PBI 本体と本 INDEX に重複する台帳 2 件（rust-wasm-tagcooccur・2026-09-22-00 backlog）を削除。live 台帳は 2 件（future.md / vuln-remediation）。

※ 2026-08-18: PBI-27（trustDb 6モジュール分解）を実装完了・アーカイブ。2026-08-17〜18のアーキテクチャレビュー由来の全PBIが完了。
※ 2026-08-18: plans/2026-08-01-1903-review-yasumaro.md（プロジェクト全体レビュー）を再精査。High 5件中4件・Medium多数は既存リファクタリングで解消済みと確認。低コスト3件（npm audit fix、models-dev-dialog stored XSS、PRIVACY_POLICY_VERSION失効）を修正。CI lint導入は既存83件のESLintエラーが障壁のため新規PBI-2026-08-18-01として切り出し。

※ 2026-08-17: アーキテクチャレビュー由来の14PBIを追加（06〜19）。00〜05は前回セッションから残存。
※ 2026-08-17: アーキテクチャレビュー第2弾由来の6PBIを追加（29〜34）→ 実装完了・アーカイブ済み（2026-08-17）
※ 2026-08-17: アーキテクチャレビュー第3弾由来の6PBIを追加（35〜40）→ 実装完了・アーカイブ済み（2026-08-18）。採点根拠と既存PBIとの重複は [00-backlog-architecture-deepening-batch3.md](../dev-docs/archived/pbi/2026-08-17-00-backlog-architecture-deepening-batch3.md)（アーカイブ済み）を参照。
※ 2026-08-17: 着手状況の全数調査を実施（Explore並列4本）。01〜28のうち13件が受け入れ基準を満たしアーカイブ、8件が部分実装と判明（INDEX表に🔶注記）、35〜40は新規のため全件未着手を確認。
※ 2026-08-18: PBI-01/28/23/39を実装完了・アーカイブ。部分実装の🔶注記は全て解消。親epic（00-epic-architecture-deepening-aug17.md）も子PBI全完了によりアーカイブ済み。

### 2026-08-17 アーキテクチャレビュー第2弾アーカイブ済み（6件）

PBI-29〜34。アーキテクチャレビュー（post-実装）で再スキャン実施済み。

- 2026-08-17-29-refactor-collapse-sqlite-read-seam.md (SQLite読み取りをStorageQuery値オブジェクトに統合、query/searchを単一化。IdbVfsBackend/OPFS Worker/Fallback/Noopの4アダプタをStorageQuery対応に、契約テスト追加)
- 2026-08-17-30-refactor-split-opfs-worker-god-module.md (opfsWorker 945行をreadOnlyHandler/coreCrudHandler/maintenanceBatchHandlerの3ハンドラに分割、Workerプロトコルに型付け)
- 2026-08-17-31-fix-queue-retry-duplication.md (キュー2つのリトライ再実装をflush()へ統合、pendingSqliteQueueにmax-retry付与)
- 2026-08-17-32-refactor-extract-obsidian-client-validators.md (ObsidianClient内の純関数バリデータを抽出し設定構築を一元化)
- 2026-08-17-33-refactor-unify-backend-resolver.md (バックエンド選定をBackendResolverに一元化しopfsCapabilitiesを接続)
- 2026-08-17-34-refactor-derive-cleansing-option-types.md (クレンジング型をCLEANSING_RULESから導出し手書き32フィールドを廃止)

### 2026-08-09 アーキテクチャレビュー由来（20〜24）の実施順と依存

アーキテクチャレビュー（候補01→03→04→02→05）に対応する。

```
20（候補01・ルール宣言）      ← 18の続き。✅ 完了（アーカイブ済み）
  ↓
21（候補03・変更系Result）    ← 19の続き。✅ 完了（アーカイブ済み）
  ↓
22（候補04・浅いパネル）      ← ✅ 完了（アーカイブ済み）
  ↓
24（候補05・逆依存）          ← PBI-09の後継。✅ 完了（アーカイブ済み）
  ↓
23（候補02・トランスポート）  ← 21が前提。✅ 全Phase完了（アーカイブ済み）
```

20〜24 の実装計画は完了に伴い `dev-docs/archived/plans/` へ移動済み。
