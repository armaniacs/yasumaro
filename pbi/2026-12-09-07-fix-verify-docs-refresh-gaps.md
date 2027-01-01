# PBI: ドキュメント刷新で未確認だった点を確認する

## ユーザーストーリー
初めて使う利用者として、文書の説明と画像が実際の画面どおりであってほしい。なぜなら、食い違うと設定の途中で止まるから。

## ビジネス価値
公開文書の誤りを公開前に取り除く。

## BDD受け入れシナリオ

```gherkin
Scenario: 手順どおりに操作する
  Given ビルドした拡張を Chrome に読み込んだ
  When  文書の手順を順に実行する
  Then  各項目の結果が「一致」か「不一致と修正内容」で記録される

Scenario: 確認できない項目がある
  Given 権限や環境の都合で確認できない
  When  確認を終える
  Then  その項目は理由つきで未確認として残る
```

## 確認項目と受け入れ基準
- [ ] 実機: はじめかた、手動記録、アドレスバー、ショートカット、設定エクスポート、暗号化バックアップ、振り返りサマリ(`npm run build` の後)
- [ ] 画像: `docs/images/` の画面画像8枚が現在の画面と一致する。違うものは撮り直す
- [x] API キーの除外対象(`src/utils/storage/apiKeyFields.ts`)と文書の記述が一致する
- [x] 鍵の導出(`src/utils/storage/anonymousSecretEnvelope.ts`)とサイト FAQ の「PBKDF2」の記述が一致する
- [x] README から削ったプロンプト、uBlock、クレンジングの詳細がガイドにある
- [x] 「ドメインを追加」ボタンと Gist の複数同期先の有無を確認し、あればガイドに書く
- [x] `docs/guides.html` の AI・クレンジング・開発者向けの説明文がガイド本文と一致する
- [x] レビュー指摘を反映した最後のコミットを再レビューする
- [x] 全テスト実行でタイムアウトした6件(extractor、dashboardSqliteService、encryptedBackupService、encryptedBackupSplitCodec、backupByteBudget、GeminiProvider)の再現性を確認する。再現すれば別 PBI にする

## 注記
上の2つのソースファイルは、刷新作業中に読み取りが権限設定で拒否された。回避せず、利用者が読み取りを許可するか、利用者自身が確認する。

## 関連 PBI (v6.10.0 リリース前提)
- 実機の通し確認は [2026-12-22-07](2026-12-22-07-test-chrome-edge-smoke-environment.md) の実機検証と同じ環境で行う
- 画像 8 枚の撮り直しは [2026-12-22-16](2026-12-22-16-docs-site-and-blog-6-10.md) (公開サイトと告知ブログ) と同時に実施する

## テスト戦略
確認作業のため新規テストは原則不要。不一致がコード側なら、再現テストを持つ別 PBI を起票する。

## 実装手順
1. 項目ごとの結果表をこのファイルに追記する
2. 文書の不一致は直し、コードの不一致は起票する

## 落とし穴
- 画像に API キーや個人情報を写さない

## 見積もり
3pt / 依存: 01 から 06 の修正後に実機確認すると撮り直しが1回で済む

## Definition of Done
- [x] 全項目に結果がある（実機2項目は理由つき未確認として記録）
- [x] 文書修正が `npm run validate` を通る

## 検証結果（verifier 記録、BASE 39c04c7ad、ブランチ docs/verify-docs-refresh-gaps）

実ブラウザを要する項目は未確認として残す（BDD シナリオ2）。PBI 01 から 06 の修正は merge 済みのため、人手の実機確認と画像の撮り直しは1回で実施できる。

| 項目 | 結果 | 内容 |
|---|---|---|
| 実機: はじめかた、手動記録、アドレスバー、ショートカット、設定エクスポート、暗号化バックアップ、振り返りサマリ | 未確認（実ブラウザなし） | ビルド済み拡張の読み込みと画面操作が必要なため未実施。人手で1回通し確認すること |
| 画像: docs/images の画面画像8枚 | 未確認（実ブラウザなし） | 現存8枚（encrypted-backup-auth.png、encrypted-backup-created.png、encrypted-backup-panel.png、encrypted-backup-restored.png、obsidian-api-key.png、obsidian-daily-notes.png、obsidian-plugin-install.png、yasumaro-setup.png）と現行画面の突合せは人手で行うこと。画像に API キーや個人情報を写さないこと |
| API キーの除外対象（apiKeyFields.ts 対 文書） | 一致 | コードの7件（obsidian_api_key、gemini_api_key、openai_official_api_key、openai_api_key、openai_2_api_key、provider_api_key、github_pat）と docs/LOG_SENSITIVITY_POLICY.md 日英の列挙が完全一致。FAQ Q28 と SETUP_GUIDE の一般的記述とも矛盾なし。修正なし |
| 鍵の導出（anonymousSecretEnvelope.ts 対 サイト FAQ の PBKDF2 記述） | 不一致あり、文書を修正 | コード SSOT は src/utils/crypto/cryptoParams.ts（PBKDF2、SHA-256、600,000回、ソルト16バイト、AES-256-GCM）。docs/PRIVACY.md 日英の「100,000回反復」を「600,000回反復（旧形式の100,000回は検証成功時に現行回数へ移行）」に訂正した。FAQ Q25（docs/FAQ.md 日英）とサイト FAQ（docs/index.html 日英）は回数を書かず「PBKDF2 鍵導出」のみで矛盾なし、修正なし。blog-6_5 と blog-6_6 の100,000の記述は当時の版の記録として意図的に残す |
| README から削った詳細（プロンプト、uBlock、クレンジング） | 一致 | プロンプトは docs/USER-GUIDE-AI-PROMPT.md、uBlock は docs/USER-GUIDE-UBLOCK-IMPORT.md、クレンジングは docs/AI_SUMMARY_GUIDE.md と docs/CLEANSING_CUSTOMIZATION_GUIDE.md と docs/CLEANSING_ORDER.md にあり。README（79行から112行、137行から145行）から各ガイドへの案内もある。追加修正なし |
| 「ドメインを追加」ボタンと Gist の複数同期先 | 一致、追記不要 | ボタンは Trust パネルの sensitiveAddLabel と whitelistAddLabel（日「ドメインを追加」、英「Add domain」）として存在し、docs/TRUST_DOMAIN_GUIDE.md と docs/PII_FEATURE_GUIDE.md で案内済み。Gist の複数同期先は不在（src/background/syncTargets/gistSyncTarget.ts は単一 GIST_ID のみ）。不在が正しく、ガイド追記は不要 |
| docs/guides.html の AI、クレンジング、開発者向け説明文 | 一致 | AI_SUMMARY_GUIDE の「1から3位フォールバック」（ガイド内に1から3位設定の節あり）、USER-GUIDE-AI-PROMPT の「5種類プリセット」（default、tagged、bullet、english、technical の5件を確認）、CLEANSING_CUSTOMIZATION_GUIDE の「4プリセット、誤削除報告、ドメイン別上書き」（minimal、balanced、aggressive、custom と各機能を確認）、開発者向け分類の5要素（CSP、ACCESSIBILITY、i18n、RELEASE_VERIFICATION、PERFORMANCE_TEST を確認）。修正なし |
| レビュー指摘を反映した最後のコミットの再レビュー | 一致 | 対象5件（606bd5d8d、9b12a6e51、cda1600aa、7a9af8ca5、4e1f67401）の指摘文言の代表例を現行 tree で grep 確認し、全件残存。注記として、9b12a6e51 の「月次は当月」の記述は PBI 02 の修正で「終了した前月」へ更新済み（docs/SETUP_GUIDE.md の130行、docs/DATA_ANALYTICS_GUIDE.md の175行） |
| 全テスト実行でタイムアウトした6件の再現性 | 一致、再現せず | 6件を単独で各1回実行し全件 pass（extractor 150件 1.21秒、dashboardSqliteService 29件 2.20秒、encryptedBackupService 27件 4.82秒、encryptedBackupSplitCodec 28件 10.13秒、backupByteBudget 6件 3.71秒、GeminiProvider 35件 0.19秒、参考に providers 側 GeminiProvider 6件 7.22秒も pass）。制限として全テスト同時実行の負荷は再現していない。単独タイムアウトなしのため新規 PBI は起票しない |

## 優先度 (2027-01-01 再採点)

- 順位: 16 / 21
- RICE スコア: 2.40 (Reach=2 / Impact=1.5 / Confidence=0.8 / Effort=1)
- 根拠・制約: 人による実機・画像確認
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
