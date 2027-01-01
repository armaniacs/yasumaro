# PBI: v6.8.21 から v6.10.0 への直接アップグレードを検証する

## ユーザーストーリー
v6.8.21 を使い続けている利用者として、v6.10.0 に自動更新されても設定・暗号化キー・履歴がそのまま使えてほしい。なぜなら、6.9.0 から 6.9.88 までの中間版を経由せずに 2305 コミット分の変更が一度に適用されるため、中間版で動いていた移行コードが想定しない状態に当たる可能性があるから。

## ビジネス価値
- v6.10.0 は新 stable となり、support/6.8 は EOL になる。stable 利用者は全員が 6.8.21 から直接上がるため、この経路の事故は影響範囲が最大になる
- 6.9.88 で旧形式 DB (wa-sqlite) からの自動移行を終了した。6.8.21 で旧 DB を持つ利用者の履歴がどうなるかを、リリース前に事実として確定させる
- 権限の再承認プロンプトが出ると拡張機能が無効化されたままになる利用者が出うる。出るか出ないかを実測で確定する

## 検証対象の更新経路 (コードで確認済み)
- `src/background/handlers/lifecycleHandlers.ts` の `handleInstalled` で `details.reason === 'update'` のとき実行される処理: 設定キャッシュの無効化、`settingsRepository.getAll()`、`updateDomainFilterCache`、`syncOllamaOriginRuleFromSettings('update')`、`migrateLegacyPrivacyConsent()` (`src/utils/storage/privacyConsent.ts`、真偽値の同意を version 付きオブジェクトへ)
- `src/background/deferredMigrations.ts` の `createDeferredMigrationRunner` が最初のメッセージ処理前に 1 回だけ実行する処理: `migrateToSingleSettingsObject` (`src/utils/storage/settingsMigrationRunner.ts`)、`migrateLegacyPendingPagesKey` (`src/utils/pendingStorage.ts`)、`migrateLoopbackProviderOriginConfirmations` (`src/utils/storage/providerLoopbackMigration.ts`)、`SessionStore.migrateFromLocalStorage`、`MigrationService.run()` と `migrateOpfsRecovery` (`src/background/migration/`)
- 6.9.88 で旧 wa-sqlite 移行コードを削除済み。6.8.21 の旧 DB は現行版から読めない (`docs/blog-6_9/legacy-db-compat-sunset-notice.md`)。これが仕様どおりの結果か、利用者向け案内が足りているかを確認する

## BDD受け入れシナリオ

```gherkin
Scenario: 設定と暗号化キーが引き継がれる
  Given v6.8.21 で API キー・Obsidian 接続・ドメイン設定・パスワード保護を設定したプロファイルがある
  When  同じプロファイルで v6.10.0 の配布 zip (chrome / edge) に更新する
  Then  設定画面の値が更新前と一致し、暗号化済みの API キーとバックアップが同じパスワードで復号できる
  And   拡張機能が無効化されず、権限の再承認プロンプトが出ない (出る場合は出る権限名を記録する)

Scenario: 履歴がどう扱われるかが事実として確定する
  Given v6.8.21 で記録した履歴 (現行 SQLite と、旧 wa-sqlite DB を持つプロファイルの 2 種)
  When  v6.10.0 に更新してダッシュボードを開く
  Then  現行 SQLite の履歴は全件表示され、検索できる
  And   旧 wa-sqlite DB のみの履歴は表示されないことを確認し、利用者向け案内 (ブログ・CHANGELOG・診断パネル) がその挙動と一致している

Scenario: 6.9.88 からの更新でも壊れない
  Given v6.9.88 で作ったプロファイルがある
  When  v6.10.0 に更新する
  Then  設定・履歴・暗号化キーが保たれ、診断パネルにエラーコードが出ない
```

## 受け入れ基準
- [ ] v6.8.21 の配布物 (GitHub Release の zip) で fresh プロファイルを作り、設定・暗号化キー・履歴 (200 件以上)・保存済みコレクション・旧 DB のサンプルを投入した手順書が残っている
- [ ] 同一プロファイルを v6.10.0 の最終ビルドで開き直した結果 (設定の一致、復号、履歴件数の一致) を表で記録している
- [ ] 権限の再承認: 6.8.21 の manifest と v6.10.0 の manifest で host_permissions に `api.github.com` (Gist egress) が増える。Chrome / Edge が更新時に無効化または再承認を求めるかを実測で記録する。求める場合は fix PBI を起票し、PBI 2026-12-22-08 の差分表に反映する
- [ ] `handleInstalled` の update 経路と `deferredMigrations` の各移行が、更新直後の診断パネルとログにエラー (STORAGE_MIGRATION_FAILURE など) を出していない
- [ ] 旧 wa-sqlite DB のみを持つプロファイルで履歴が読めなくなる挙動を確認し、ブログ・CHANGELOG・診断パネルの説明と一致している。不一致なら fix PBI を起票する
- [ ] v6.9.88 から v6.10.0 への更新でも同じ項目を確認している
- [ ] 不一致が出た場合は fix PBI を起票し、完了までこの PBI を閉じない

## テスト戦略
- 自動: 既存の移行テスト (`src/background/__tests__` と `src/utils/storage` 配下の settings migration / privacyConsent / pendingStorage のテスト) が緑であることを `npm test` で確認する。更新経路を網羅していない箇所があれば回帰テストを追加する (テスト追加はフリーズ許可対象)
- 実機: `scripts/ga-smoke/` の fresh プロファイルとは別に、旧版プロファイルを残したまま新版 zip へ差し替える手順を手動で実施する。Chrome / Edge は PBI 2026-12-22-07 の環境を使う
- 記録: 結果は `dev-docs/manual-tests/` 配下に追記するか、親 PBI に表で追記する (置き場所は着手時に確認)

## 実装者向け注記

### 進め方
1. GitHub Release の v6.8.21 zip と v6.9.88 zip を取得し、SHA256SUMS で検証してから使う
2. 旧版で投入するデータの一覧と件数を先に決め、更新後に同じ一覧で突き合わせる
3. 差し替えは同じ拡張機能 ID・同じプロファイルで行う。unpacked 読み込みは ID が変わるため更新検証にならない。ストア更新相当の確認が難しい場合は、その制約を結果に明記する
4. 権限プロンプトの有無はブラウザ UI の目視が必要なので、スクリーンショットを残す

### 落とし穴
- 6.8.21 から main への manifest 差分には Firefox 専用の項目が多い。Chrome / Edge に影響するのは host_permissions の追加、omnibox keyword、commands、action.default_popup の明示
- 旧 DB の移行を試験したつもりで、実際は旧 DB が無い fresh 状態を見ている誤りに注意する。旧 DB の有無を投入前後で確認する
- 暗号化キーの復号は、更新前に作成したバックアップを更新後に復元して確認する (新版で作ったバックアップでは意味がない)

## 見積もり
3 SP / 副作用: 🟢 (検証のみ。不一致が出た場合の修正は別 PBI で見積もる)

## 依存
- 親 PBI: [v6.10.0 リリース準備](2026-12-20-02-chore-release-6-10-0-prep.md)
- 関連: 2026-12-22-07 (Chrome / Edge の実機環境)、2026-12-22-08 (manifest 差分と権限)

## Definition of Done
- [ ] 更新経路ごとの結果表が記録され、不一致は fix PBI として起票済みである
- [ ] 権限再承認の有無が Chrome / Edge で実測され、PBI 2026-12-22-08 に共有されている
- [ ] 親 PBI の最終ゲートの前提条件として参照されている

## 実施結果 (静的解析)

実機ブラウザが使えない環境で、`support/6.8` (package.json の version は 6.8.21、タグは未作成) と本ブランチの HEAD (package.json の version は 6.9.88、v6.10.0 の版上げ前) のソースを比較した結果。実機で確認できない項目は「Needs-real-browser」とし、受け入れ基準のチェックは付けない (実測が条件の項目のため)。

### 受け入れ基準への対応

- 手順書: 下の「実機手順」に記載した。投入と実測は未実施のためチェックなし
- 設定の一致・復号・履歴件数の表: 静的な見立てを下の表に記載。実測値は未取得のためチェックなし
- 権限の再承認: 静的には判定できない (Needs-real-browser)。チェックなし
- 診断パネルとログのエラー確認: 実行が必要。チェックなし
- 旧 wa-sqlite DB のみの挙動: ソース上は「読まれず、案内文書とは一致」と確認。実機確認が残るためチェックなし
- v6.9.88 から v6.10.0: ソース差分で no-op を確認 (項目 5)。実機確認が残るためチェックなし

### 調査結果

| No | 項目 | v6.8.21 の挙動 | v6.10.0 の挙動 | 判定 | 根拠 (file:line) |
|----|------|----------------|----------------|------|------------------|
| 1 | 設定の格納 (settings_migrated) | `settings` ブロブに集約済みで `settings_migrated: true` | boolean の `true` は完了扱い。再実行されない | OK | `src/utils/storage/settingsMigrationState.ts:91` (`raw === true` は完了)、`src/utils/storage/settingsMigrationRunner.ts:218-219` (完了なら即 return)。6.8.21 側: `support/6.8:src/utils/storage/settingsMigration.ts` の `settings_migrated: true` 書き込み |
| 2 | 削除されたストレージキー | `safety_mode`、`tranco_tier`、`tranco_notification_shown` が StorageKeys に存在 | 3 キーとも StorageKeys から削除。読む箇所なし。残っていても無害で、新たな値の移行もしない | OK | `src/utils/storage/types.ts` の差分 (削除行)、`src/utils/storage/restorableSettings.ts:120-125` (信頼設定の正本は trust_db)。信頼設定の旧キー移行は 6.9.24 の CHANGELOG (信頼設定を Trust DB に一本化) に記載 |
| 3 | 追加キーと既定値 | 該当なし | 新キーはすべて既定値付きで追加 (`media_thresholds`、`saved_collections`、`ai_domain_policy` など)。型の変更を伴うキーはなし。`ENCRYPTION_SECRET` のみ「string または envelope」に拡張 | OK | `src/utils/storage/types.ts` の StorageKeys 追加分、`src/utils/storage/defaults.ts` |
| 4 | API キーの復号 (暗号文 v1) | `{ciphertext, iv}`、version なし、AAD なし | version 欠落は 1 とみなし AAD なしで復号する (互換読み込み)。書き込みは v2 (AAD 束縛) | OK | `src/utils/crypto/primitives.ts:404-406` (v1)、`:408-413` (v2)、`src/utils/crypto/types.ts` (`version?`) |
| 5 | マスターパスワード検証 (100k と 600k) | 600k 既定、100k は旧形式 | 保存された反復回数を優先し、無ければ 600k と 100k の両方を定数時間で検証。100k で通れば再ハッシュ対象 | OK | `src/utils/crypto/primitives.ts:505-535`、`src/utils/crypto/kdfNegotiator.ts:69` (候補 = 保存値、600k、100k)。ENVELOPE_VERSION は 6.8.21 と同じ 2 (`src/utils/crypto/cryptoParams.ts:13` は差分なし) |
| 6 | 匿名モードの暗号化シークレット | Base64 平文で保存 | 読み取り時に専用 KEK でラップした envelope に移行。旧形式 (string) も読める | Needs-real-browser | 読み取り側: `src/utils/crypto/kdfNegotiator.ts:132-150` (string と envelope の両方を解決)、`src/utils/storage/types.ts` の ENCRYPTION_SECRET 型。ラップ処理本体 (`anonymousSecretEnvelope.ts`、`secretWrappingKey.ts`) は閲覧権限の制約で未読。KEK は IndexedDB に保存されるため、プロファイル複製時に IndexedDB を含めて確認が必要 |
| 7 | 暗号化エクスポートの復号 | エクスポート版 `'2'` (HMAC は ciphertext:iv:salt) | 版 `'3'` を新規書き込み。版 `'2'` も受け入れ継続 | OK | `src/utils/crypto/encryptedExportCodec.ts:35` (LEGACY = '2')、`:70` (v2 判定)、`:209` (HMAC 版分岐)。6.8.21 側: `support/6.8:src/utils/settingsExportImport.ts:29` (`'2'`) |
| 8 | エクスポート暗号化の既定 (`mp_encrypt_on_export`) | 既定 false。判定は `=== true` | 既定 true。判定は「明示的な false 以外は暗号化」。ただし暗号化されるのはマスターパスワード有効時のみ | OK (挙動変更あり) | `src/utils/storage/defaults.ts:98` (6.8.21 は `support/6.8:src/utils/storage/defaults.ts:84`)、`src/utils/storage/encryptOnExportPolicy.ts:33-34`、`src/utils/settingsExportImportUiCore.ts:108-110`。6.8.21 の判定: `support/6.8:src/utils/settingsExportImportUiCore.ts:75`。ブロブに明示的な false が保存済みの利用者は平文のまま。未保存の利用者は暗号化に変わる |
| 9 | 旧 wa-sqlite DB のみを持つ履歴 | 起動時に OPFS (AccessHandlePool) と IDB の旧 DB を新エンジンへ移行 | 移行コード・wa-sqlite 依存・診断パネルの該当セクションを削除。旧 DB ファイルはディスクに残るが読まれない。利用者向けの実行時通知はなし | Risk (低) | `CHANGELOG.md:15` (6.9.88)、`docs/blog-6_9/legacy-db-compat-sunset-notice.md` (追記)、`docs/MIGRATION_GUIDE.md:9`。6.8.21 の移行: `support/6.8:src/offscreen/opfsMigrationV2.ts`、`support/6.8:src/offscreen/sqliteEngineContext/migrationBackup.ts`。HEAD に `opfsMigrationV2*` と `migrationBackup.ts` はなし。残る移行は chrome.storage から SQLite への変換のみ (`src/background/migration/legacyMigration.ts:109-120`) |
| 10 | 旧 DB の該当者の範囲 | v6.8.21 は 2026-09-14 公開。旧エンジン移行は 6.5.34 (2026-07-17) から自動実行 | 6.8.21 を一度でも起動した利用者は移行済みのはず。影響を受けるのは「6.8.21 で移行が完了しなかった (失敗、IDB 経路の失敗など)」場合に限られる | OK (案内文書と一致) | `CHANGELOG.md:1794` (6.8.21 の日付)、`CHANGELOG.md:4630` (6.5.34 の日付)。CHANGELOG と案内文書の記述は挙動と一致 |
| 11 | 権限: host_permissions | AI プロバイダ 12 件 (必須) とローカル | 必須ホストが増える: `api.github.com` (Gist)、`api.mistral.ai`、`api.deepseek.com` など。AI 側は SSOT 導出に変更 | Needs-real-browser | `wxt.config.ts:292-296`、`src/utils/cspDomains.ts` の差分 (`GIST_EGRESS_HOST_PERMISSIONS`、`deriveRequiredDomains`)。差分表: `pbi/2026-12-22-08-security-manifest-diff-and-security-review.md:89` |
| 12 | 権限: omnibox、commands、action | なし | `omnibox` keyword `y`、`commands.record-current-page` (Alt+Shift+Y)、`action.default_popup` を追加 | OK | `wxt.config.ts:270`、`:277-283`。これらは permissions ではなく manifest キーで、Chrome の権限警告文を増やさない (Chrome の既知の仕様。実機確認は項目 11 と同時に行う) |
| 13 | 権限: 更新時の再承認 | - | 必須 host_permissions の追加は、Chrome の権限警告が増える場合に拡張機能を無効化し、再承認まで有効化されない (Chrome の文書化された仕様。Edge も同様)。承認しない場合は無効のまま。警告が増えるかどうかは、既存ホストとの集約表示で変わるため静的には確定できない | Needs-real-browser | 項目 11 と同じ。公開ストア経由の更新でのみ再現できる (unpacked は拡張機能 ID が変わるため不可) |
| 14 | プロトコルと永続スキーマの版 | `__PROTOCOL_VERSION__` は 1 固定 | `CURRENT_PROTOCOL_VERSION` = 1 (値は同じ)。設定移行のスキーマ版は 2、旧 boolean は 1 とみなす | OK | `src/messaging/protocol.ts:26`、`wxt.config.ts:122`、`support/6.8:wxt.config.ts:36`、`src/utils/storage/settingsMigrationState.ts:32` |
| 15 | プライバシー同意の版 | `PRIVACY_POLICY_VERSION` = `2026-07-31` | `2026-09-08`。保存済みの同意版と一致しないと `hasConsented` が false になり、記録の受付が `privacy_consent_required` で拒否される。ツールバーのバッジが「未同意」表示になり、再同意するまで記録されない | Risk (中) | `src/utils/storage/privacyConsent.ts:24` (6.8.21 は `support/6.8:src/utils/storage/privacyConsent.ts:14`)、`:133-139` (版不一致の判定)、`src/background/recording/recordingAdmission.ts:82-84`、`:94-96`、`src/background/consentBadge.ts:19-24`、`src/background/handlers/lifecycleHandlers.ts:87`。6.9.24 の CHANGELOG に「既存ユーザーには再同意フローが表示される」とある。6.9.x を経由した利用者は再同意済みだが、6.8.21 から直接上がる利用者には初めての再同意になる |
| 16 | 独自 provider の Base URL | `openai` / `openai-compatible` スロットは SSRF 検査のみで、カタログ外の公開 https オリジンも使える | カタログ外のオリジンは利用者の確認 (`confirmed_provider_origins`) が必要。移行で自動承認されるのはループバックのみ。未承認だと「Base URL not authorized」で AI 呼び出しが失敗する | Risk (中) | `src/utils/storage/providerAllowlist.ts:503-535`、`src/background/ai/providers/OpenAIProvider.ts:146-153`、`src/utils/storage/providerLoopbackMigration.ts:45-91` (ループバックのみ)。6.8.21 側: `support/6.8:src/background/ai/providers/OpenAIProvider.ts:67` (`isAllowedProviderBaseUrl` のみ)。6.8.21 に承認機構 (`CONFIRMED_PROVIDER_ORIGINS`) はなし。該当設定を持つ利用者の割合は不明 |
| 17 | 動作が変わる既定値 (6.8.21 利用者) | - | 下の一覧を参照 | OK (周知が必要) | 下の一覧 |
| 18 | 更新直後の処理 | - | `handleInstalled` の update 経路と deferredMigrations は版 6.9.88 から変更なし | OK | `src/background/handlers/lifecycleHandlers.ts:59-90`。6.9.88 から HEAD の差分に migration 系ファイルなし (`git diff bbfed8a31 HEAD -- src/utils/storage src/background/migration src/messaging` は package.json のみ) |
| 19 | 6.9.88 から 6.10.0 | - | ソース差分は dashboard の a11y/i18n 修正と reminderNotify のみ。manifest (`wxt.config.ts`)、移行コード、メッセージ、storage の差分なし。manifest の version が 6.9.88 から 6.10.0 に上がるだけで、権限の増減はなし | OK (no-op) | `git diff --stat bbfed8a31 HEAD -- src entrypoints wxt.config.ts public` (11 ファイル、いずれも UI・i18n・テスト)。`package.json` の version のみ差分 |

### 6.8.21 利用者の挙動が変わる既定値と動作

- 記録の受付: プライバシー同意の版が上がったため、更新後は再同意が済むまで記録されない (項目 15)
- アドレスバー、Alt+Shift+Y、右クリックからの記録が、ドメインフィルター・プライバシーヘッダー・信頼ドメインの判定に従う (除外に当たるページは記録も AI 送信もしない。`CHANGELOG.md:67`)
- 月次サマリの対象が「実行日の当月」から「完了した前月」に変わる (`CHANGELOG.md:77`)
- エクスポート暗号化の既定が ON (マスターパスワード有効時のみ有効。項目 8)
- 新規の既定値: `extraction_guard_candidate_enabled` と `extraction_guard_content_cleanse_enabled` が true、`ai_provider_breaker_enabled` が true、`openai_official_model` = `gpt-6-luna` (`src/utils/storage/defaults.ts`)。`content_strip_keywords` の初期値は `INITIAL_KEYWORDS` に変わる。保存済みの値は上書きされない
- 追加のプロバイダ ID `openai-official` (`src/utils/storage/types.ts`)

### Risk 一覧と起票案 (新規 PBI ファイルは作成しない)

- Risk (中) 項目 15: 更新直後に記録が止まる (再同意まで)
  - 案: 「v6.8.21 から更新した利用者へ再同意が必要なことを周知し、更新直後に気づける導線を確認する」
  - AC: (1) リリースノートと CHANGELOG に「更新後に再同意が必要。再同意までは記録されない」と明記する (2) 実機で、更新直後にバッジとポップアップが再同意を促すことを確認する (3) 再同意後に記録が再開することを確認する (4) 同意版を据え置く判断をする場合は、その理由と PRIVACY.md の更新を記録する
- Risk (中) 項目 16: 独自の公開 Base URL が更新後に拒否される可能性
  - 案: 「更新時に、カタログ外の非ループバック Base URL を持つ利用者を自動承認または明示的に案内する」
  - AC: (1) 6.8.21 で `openai` / `openai-compatible` スロットにカタログ外の https URL を設定したプロファイルで、更新後の AI 呼び出し結果を実測する (2) 失敗する場合、移行で `confirmed_provider_origins` に既存のオリジンを承認として移す (ループバック以外は deny 層を通るものに限る)、または診断パネルと設定画面に「確認が必要」と表示する (3) 回帰テストを追加する
- Risk (低) 項目 9: 旧 DB が未移行の利用者への実行時通知なし
  - 案: 「旧 DB が残っていて新 DB が空の場合に、一度だけ案内を出すか、案内しない判断を記録する」
  - AC: (1) 実機で旧 DB のみのプロファイルの表示を確認する (2) 通知を出さない場合、ブログと CHANGELOG の説明で十分とする根拠を記録する (3) 出す場合、診断パネルまたはダッシュボードに案内文と i18n を追加する (実装はコードフリーズの例外承認が必要)

### 静的解析で確認できなかった点

- 項目 6 の実機確認と、`anonymousSecretEnvelope.ts` / `secretWrappingKey.ts` の内容 (このセッションでは閲覧権限がなく未読)
- 項目 11・13: 権限警告が実際に増えるか。生成物 (`dist` の manifest.json) の突合も未実施 (ビルド環境がないため。`npm run build` 後に両 zip の manifest を比較する)
- `migrateLegacyPendingPagesKey`、`SessionStore.migrateFromLocalStorage`、`migrateOpfsRecovery` の 6.8.21 データに対する実動作 (コード上は冪等だが実測していない)

## 実機手順 (PBI 07 へ引き継ぎ)

前提: Chrome と Edge それぞれで、ストア更新相当の確認ができる環境 (unpacked は拡張機能 ID が変わるため更新検証にならない)。ストア経由が難しい場合は、同一 ID を保つ手段 (固定 key を manifest に入れた zip 同士の差し替えなど) を使い、その制約を結果に記録する。

1. 取得と検証: GitHub Release から v6.8.21 と v6.9.88 の zip (chrome / edge) と SHA256SUMS を取得し、ハッシュを検証する。v6.10.0 の最終ビルドも同様
2. 6.8.21 のプロファイル作成: 新規プロファイルに 6.8.21 を入れ、次を投入して件数を記録する
   - 設定: 各 AI プロバイダの API キー (Gemini、`openai`、`openai-compatible` スロット)、Obsidian 接続、ドメインフィルター、除外ドメイン
   - 独自 Base URL: `openai-compatible` スロットにカタログ外の https URL (項目 16 の検証用)
   - マスターパスワードを設定し、API キーを暗号化。匿名モード (マスターパスワードなし) のプロファイルも別に 1 つ作る (項目 6)
   - プライバシー同意を済ませる (項目 15 の前提)
   - 履歴 200 件以上、保存済みコレクション、タグ
   - 暗号化エクスポート (バックアップ) を更新前に作成して保管する
   - 旧 DB のサンプル: 6.5.34 より前の版で作った旧 wa-sqlite DB を持つプロファイルを別に用意し、診断情報で旧 DB の有無 (opfsLegacyDbPath / idbLegacyDbName) を投入前に記録する。旧 DB が無い fresh 状態を見ていないことを確認する
3. 更新: プロファイルを保ったまま v6.10.0 に更新する (拡張機能の ID とプロファイルは同じ)。更新時の権限プロンプトの有無を目視し、スクリーンショットを残す。無効化された場合は拡張機能のページの表示と、再承認操作後の状態を記録する。出た権限名 (api.github.com ほか) を記録する
4. 更新直後の観察
   - ダッシュボードの診断パネルとログに `STORAGE_MIGRATION_FAILURE` など移行系のエラーコードが出ていない
   - ツールバーバッジが「未同意」になるか。ポップアップに再同意の導線が出るか。再同意前は記録されず、再同意後に記録されるか (項目 15)
   - 設定画面の値が更新前と一致する。API キーが復号でき、AI 呼び出し (テスト接続) が成功する (マスターパスワード有り・匿名モードの両方)
   - `openai-compatible` スロットの独自 Base URL で AI 呼び出しが成功するか、「Base URL not authorized」になるか (項目 16)
   - 更新前に作ったバックアップを復元し、同じパスワードで復号できる
   - 履歴件数が更新前と一致し、検索できる。保存済みコレクションとタグが残る
   - 旧 DB のみのプロファイル: 履歴が表示されないこと、診断パネルに旧 DB の項目がないこと、ブログと CHANGELOG の説明と一致することを確認する (項目 9)
5. v6.9.88 からの更新: v6.9.88 で作ったプロファイルを v6.10.0 に更新し、手順 3 と 4 を繰り返す。権限プロンプトが出ないこと (manifest 差分なし) を確認する
6. 記録: 結果を本 PBI の表に追記する。不一致は fix PBI を起票し、項目 13 の結果を PBI 2026-12-22-08 の差分表へ反映する

## 実機自動検証結果 (2026-12-25)

`npm run test:upgrade-6-8` (`scripts/upgrade-test/`) で、利用者の操作なしに Edge と Brave の実ブラウザで実施した。スクリプトが support/6.8 を別 worktree (`tmp/upgrade-test/support-6.8`) でビルドし、現行ブランチもビルドしてから実行する。結果は `reports/upgrade-6-8/<時刻>.md` と `.json` に出る (gitignore 対象)。受け入れ基準は、v6.10.0 の最終ビルドでも GitHub Release の zip でもないため、チェックを付けない。

### 実行条件

| 項目 | 値 |
|------|-----|
| 更新前 | 6.8.21 (`origin/support/6.8` 427ade354a10dfa2e7799be0c2f3c4b5666a6596 をソースからビルド。v6.8.21 の Release とタグは存在しない) |
| 更新後 | 6.9.88 (本ブランチ 25b04b1bb7dd5248db65caddd92ed6285346a76f のビルド。v6.10.0 への版上げ前で、manifest の差は version のみ) |
| Edge | Microsoft Edge 159.0.4402.72 |
| Brave | Brave Browser 159.1.101.68 (Chromium 159.0.8154.113) |
| Firefox | 対象外 (`getPermissionWarningsByManifest` と Chromium の更新時無効化の仕組みが無い) |
| 実行 | 2026-12-24T20:26:32Z から 20:28:00Z (UTC)、macOS arm64、Node v26.15.1。この最終版のスクリプトで全項目 OK。確認項目を足す前の版を含め、20:18Z 以降の 5 回はすべて全項目 OK |
| 方式 | 固定ディレクトリの unpacked 拡張機能 (ID はパスから決まる) に 6.8.21 を入れて投入し、ブラウザ起動中にディレクトリを現行ビルドへ差し替えて再読み込み (Edge は `chrome.runtime.reload()`、Brave は同じパスへの CDP `Extensions.loadUnpacked`)。その後ブラウザを 3 回再起動 |

投入内容 (6.8.21 自身の UI と API で書き込む): ポップアップの同意モーダルで同意、ダッシュボードで Obsidian (http://127.0.0.1:27123 のローカル記録サーバー、トークン付き)、`openai` スロットにカタログ外の公開 https Base URL (`https://llm.upgrade-test.example.com/v1`) と API キー、記録条件 (滞在 7 秒、スクロール 40%) を保存、履歴 220 件を DASHBOARD_SQLITE import で投入。マスターパスワードは設定しない (匿名モード)。

ダッシュボードは保存済み API キーを入力欄に表示しない (6.8.21、現行とも) ため、復号は次の 2 つで判定した。(1) 投入直後に、保存された暗号文を保存シークレットから 6.8.21 の方式 (base64 シークレットの UTF-8、PBKDF2 600,000 回、AES-GCM) で独立に復号できることを確認する。(2) 更新後に TEST_OBSIDIAN を送り、service worker が保存トークンを復号して送った bearer がローカル記録サーバーで一致することを確認する。

### 結果 (Edge・Brave とも同じ)

| 確認 | Edge | Brave |
|------|------|-------|
| 投入した暗号文が 6.8.21 の方式で復号できる (前提) | OK | OK |
| 6.8.21 の TEST_OBSIDIAN で保存トークンが bearer として届く (判定方法の前提) | OK | OK |
| 同じ拡張機能 ID・同じプロファイルで更新され、ログに「Service Worker updated from 6.8.21」(onInstalled の update 経路) が出る | OK | OK |
| 更新後に動く background が現行コード (protocolVersion 無しのメッセージに `deprecated: true` が付く、6.8.21 は付けない) | OK | OK |
| 設定画面の値 (Obsidian の有効化・protocol・port・host・保存先、AI プロバイダ、Base URL、モデル、記録条件の 10 項目) が投入値と一致 | OK | OK |
| Obsidian トークンを復号して使える (TEST_OBSIDIAN の bearer が一致) | OK | OK |
| 復号失敗のログ (CRPT_DEC 系) が無い | OK | OK |
| API キーは暗号化されたまま (`{ciphertext, iv}` のまま。平文にならない) | OK | OK |
| 独自 Base URL のオリジンが `confirmed_provider_origins.openai_base_url` に入る | OK | OK |
| 独自 Base URL が `allowed_urls` に入る | OK | OK |
| 移行フラグ (`settings_migrated`、`provider_loopback_origin_grandfather_done`、`provider_custom_origin_grandfather_done`) が立つ | OK | OK |
| TEST_AI で openai スロットが「Base URL not authorized」にならない (応答は名前解決できないホストへの接続失敗) | OK | OK |
| 履歴 220 件が残り、検索できる | OK | OK |
| 匿名モードの ENCRYPTION_SECRET が envelope に包み直される | OK | OK |
| 更新直後に再同意を求められる | OK | OK |
| ログに STORAGE_MIGRATION_FAILURE が無い | OK | OK |
| 再起動 2 回で移行対象のキー (settings、encryption_secret、encryption_salt、privacy_consent、移行フラグ 3 種) が変わらない (冪等) | OK | OK |
| 再起動後も background が現行コードで、トークンを復号でき、履歴件数が同じ | OK | OK |
| 再同意するとモーダルとバッジが消え、ブラウザ再起動後も有効 | OK | OK |
| 更新以降の service worker に console error が出ない | OK | OK |

### 権限警告 (項目 11・13)

ブラウザ自身の文言を `chrome.management.getPermissionWarningsByManifest` で取得した (UI 言語 ja)。

| ブラウザ | 6.8.21 manifest | 現行 manifest | 新 manifest にだけある警告 |
|----------|-----------------|---------------|-----------------------------|
| Edge 159 | すべての Web サイトですべてのデータに起こったすべての変更を読む / 通知を表示する / ダウンロードを管理する | 同じ 3 件 | なし |
| Brave 159 | すべてのウェブサイト上にある自分の全データの読み取りと変更 / 通知を表示 / ダウンロードの管理 | 同じ 3 件 | なし |

判定: Edge と Brave では、ストア更新時に無効化されず、再承認も求められない。Chromium が更新時に拡張機能を無効化するのは、新しい manifest に旧 manifest に無い警告がある場合で、今回は警告が同じだった。追加された必須ホスト (`api.github.com`、`api.mistral.ai`、`api.deepseek.com`) は、両版の content_scripts の `<all_urls>` による全サイトの警告に含まれるため、警告が増えない。Chrome は環境に無いため未実測 (同じ Chromium の判定だが、実測ではない)。PBI 2026-12-22-08 の差分表への反映は、この PBI の担当外のため未実施。

### プライバシー同意 (項目 15)

- 更新直後の保存値は 6.8.21 のまま (`consentVersion: 2026-07-31`、`hasConsented: true`)。ツールバーのバッジは「!」、ポップアップを開くと同意モーダル (見出し「プライバシーポリシーへの同意」) が出る
- 同意が無効になる理由は 2 つあった。版の不一致 (2026-07-31 と 2026-09-08) に加えて、同意記録の署名鍵 (`privacy-consent-signature-key`) を現行版が開けず、作り直している。ログに WARN「Failed to unwrap HMAC key (privacy-consent-signature-key), generating new one」、ERROR「HMAC key regenerated after unwrap failure; signatures made with the old key will no longer verify」、WARN「Privacy consent signature verification failed ― treating as unconsented」が出る。6.8.21 は署名鍵を包む鍵 (KEK) を chrome.storage.session にだけ保存し (`support/6.8:src/utils/crypto/hmacKeyStore.ts` の `getOrCreateHmacWrappingKeyLocked`)、session ストレージは拡張機能の更新で消えるため。同意の版を据え置いても、6.8.21 からの利用者は再同意が必要になる
- 再同意すると保存値は `consentVersion: 2026-09-08` になり、モーダルとバッジが消える。ブラウザを再起動しても同意は有効なまま
- 再同意するまで記録が止まることはソース上の挙動 (項目 15) で、この自動検証では記録を試していない

### 匿名モードのシークレット (項目 6)

ENCRYPTION_SECRET は、6.8.21 の base64 文字列から、更新直後に `{iv, v, wrapped}` の envelope へ包み直される。IndexedDB は更新前は空で、更新後に `yasumaro-crypto` と `yasumaro-secret-crypto` ができる。包み直した後も、ブラウザを 3 回再起動したあとまで TEST_OBSIDIAN の bearer が一致し、KEK が再起動をまたいで残ることを確認した。`anonymousSecretEnvelope.ts` と `secretWrappingKey.ts` は、このセッションでも閲覧権限の制約で読めていない (挙動の確認のみ)。

### ログに出たもの (更新から最終起動まで)

- ERROR は上記の「HMAC key regenerated after unwrap failure」の 1 件のみ (更新直後に 1 回)。STORAGE_MIGRATION_FAILURE や CRPT_DEC 系は無い
- 更新直後に 1 回だけ WARN「OpenAI Compatible Base URL not authorized, skipped: https://llm.upgrade-test.example.com/v1」が出る。onInstalled の時点では grandfather がまだ走っていない (deferred migrations は最初のメッセージで走る) ため。grandfather による settings の更新で `allowed_urls` が再同期され、独自 Base URL が入ることを確認した
- 再起動のたびに onInstalled が reason `install` で走る (ログ「Service Worker installed」)。unpacked を毎回読み込み直す検証方式によるもので、ストア版では起きない。install 経路は Ollama のルール同期とバッジ更新のみで、設定と同意は変わらなかった
- WARN「Protocol version deprecated」と TEST_AI の「Request failed」は、検証スクリプト自身の判定用メッセージと、名前解決できないホストへの接続によるもの

### 検証方式で分かったこと

- ブラウザを閉じている間に unpacked ディレクトリを差し替えて起動し直すと、Edge はキャッシュ済みの 6.8.21 の service worker を動かし、ページだけが新しいコードになる。この状態では「Failed to decrypt ... (both current and legacy)」が出て grandfather も走らず、ストア更新では起きない誤った結果になる。スクリプトは起動中の再読み込みに変えてこれを避けている
- Brave で 1 回、6.8.21 をインストールした直後に API キーを保存したところ、6.8.21 自身の TEST_OBSIDIAN が「API key is missing」になり、同意記録の保存も遅れた。原因は 6.8.21 の初回起動時の競合 (service worker の起動前に送ったメッセージ、またはページと service worker が別々に匿名シークレットを作ること) と推定しているが、確定していない。更新前の状態の問題で、更新経路の結果ではない。スクリプトは service worker の起動と、同意記録・匿名シークレットの保存を待ってから投入する

### 未検証 (この自動検証の範囲外)

- v6.10.0 の最終ビルド、GitHub Release の zip、ストア経由の更新 (unpacked の再読み込みで代用。Chromium は unpacked に権限増加時の無効化を適用しない)
- Google Chrome (環境に無い)
- マスターパスワード有りのプロファイル、更新前に作った暗号化バックアップの復元、保存済みコレクションとタグ、旧 wa-sqlite DB を持つプロファイル (項目 9)
- 再同意前に記録が拒否されることの実測、ダッシュボードの診断パネルの表示 (ログは storage から確認した)
- v6.9.88 から v6.10.0 への更新 (シナリオ 3)

## 実施結果: 6.10.0 最終ツリーでの再実行 (2026-12-31、エージェントがこの Mac で無人実行)

`npm run test:upgrade-6-8` を origin/main の `07855cd893d785fdb146fc7ea9f70132d31590d6` (拡張 6.10.0) で実行した。受け入れ条件のチェックはこの節では付けない。

| ブラウザ | 版 | 結果 |
|---|---|---|
| Edge | 159.0.4402.72 | 26 項目すべて OK |
| Brave | 159.1.101.68 | 26 項目すべて OK |

- 確認できた項目: 同一拡張 ID・プロファイルでの 6.8.21 から 6.10.0 への更新、`onInstalled(update)`、設定値と履歴件数の維持、Obsidian トークンの復号と bearer 送信、API キーが暗号化のままであること、独自 Base URL の `confirmed_provider_origins` と `allowed_urls` への取り込み、移行フラグ 3 種、匿名モードの ENCRYPTION_SECRET の envelope 化、更新後の再同意モーダルと同意の永続、再起動 2 回での冪等性、`STORAGE_MIGRATION_FAILURE` と service worker console error が無いこと
- 再実行は不要だった (1 回で合格)
- 実行時に作られる `tmp/upgrade-test/support-6.8` の worktree が残ると、後続の `npm test` が旧版のテストを拾って失敗する。実行後は `git worktree remove --force` で片付ける

## 優先度 (2027-01-01 再採点)

- 順位: 1 / 21
- RICE スコア: 9.60 (Reach=4 / Impact=3 / Confidence=0.8 / Effort=1)
- 根拠・制約: 最終ツリー結果あり、記録確定が中心
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
