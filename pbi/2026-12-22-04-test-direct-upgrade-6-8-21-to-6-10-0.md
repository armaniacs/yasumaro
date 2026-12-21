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
