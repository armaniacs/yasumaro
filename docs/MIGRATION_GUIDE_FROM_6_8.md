# 6.8 系からの移行ガイド / Migration Guide from 6.8

[日本語](#日本語) | [English](#english)

旧データベース（wa-sqlite）の移行の記録は [旧データベースからの移行ガイド](MIGRATION_GUIDE.md) にあります。このガイドは、v6.8.x から v6.10.0 へ直接上げる利用者向けです。

The history of the legacy database (wa-sqlite) migration is in the [Legacy Database Migration Guide](MIGRATION_GUIDE.md). This guide is for users who update directly from v6.8.x to v6.10.0.

---

## 日本語

### 何が変わるか

| No | 項目 | v6.8.21 | v6.10.0 | あなたがすること |
|----|------|---------|---------|------------------|
| 1 | 旧データベース（wa-sqlite）の自動移行 | 起動時に自動で新データベースへ移行する | 移行コードを削除した。旧データベースのファイルはディスクに残るが、現行版からは読めない | 「上げる前の確認」を行う |
| 2 | 必須の host permission | `api.github.com` はない | GitHub Gist 連携のため `api.github.com` を必須の host permission として宣言する | 更新時に権限の承認画面が出たら承認する（Edge と Brave のブラウザ警告は 6.8.21 と同じ 3 件で、出ない見込み） |
| 3 | アドレスバー・`Alt+Shift+Y`・右クリックからの記録 | 除外設定をバイパスして記録する | ドメインフィルター・プライバシーヘッダー・信頼ドメインの判定に従う。除外に当たるページは記録も AI 送信もしない | 除外したくないページはポップアップの「それでも記録」で記録する |
| 4 | 月次サマリの対象 | 実行日の当月 | 完了した前月。ボタン名は「前週のサマリを生成」「前月のサマリを生成」 | 当月分が必要なら翌月まで待つ |
| 5 | 設定エクスポート時の暗号化 | 既定はオフ | 既定はオン。マスターパスワードを有効にしている場合だけ、エクスポート時にパスワードを求められる | 平文で出力したい場合は設定のチェックをオフにする |
| 6 | Firefox | 提供なし | Firefox 版を提供する。ブラウザ内蔵 AI は非対応 | Firefox を使う場合は README のインストール手順に従う |
| 7 | プライバシーポリシーの同意 | 版 `2026-07-31` に同意済み | 更新直後に同意画面が表示され、再同意するまで記録されない（版の変更に加え、同意の記録を保護する仕組みも作り直されるため、必ず再同意が必要） | 更新後に同意画面で再同意する。同意すると、ブラウザを再起動しても有効 |
| 8 | 独自の Base URL | プロバイダー一覧にない https の URL も使える | 更新時に、保存済みの Base URL を一度だけ承認済みとして引き継ぐ。SSRF 検査を通らない値は引き継がない。更新後に入力した URL はダッシュボードでの確認が必要 | AI 呼び出しが「Base URL not authorized」で失敗したら、ダッシュボードで URL を確認する |

### 上げる前の確認

1. v6.8.x のダッシュボードを開き、サイドバーの「診断」タブにある「旧データベース移行」セクションを確認します。OPFS 経路と IDB 経路が「完了」または「対象外（旧データなし）」なら、履歴は新データベースへ移行済みです。次の手順は不要です。
2. 「未完了」と表示される場合は、ブラウザを再起動してダッシュボードを開き直し、表示が変わるか確認します。手順は [旧データベースからの移行ガイド](MIGRATION_GUIDE.md) の「「確認中」「未完了」が表示される場合」にあります。
3. 「未完了」のままなら、v6.10.0 に上げる前に履歴をファイルに書き出します（[ログのエクスポート・インポート](LOG_EXPORT_IMPORT_GUIDE.md)）。旧データベースのファイルはディスクに残りますが、v6.10.0 からは読めません。
4. 設定のバックアップを取ります。マスターパスワードを設定している場合は、更新前に作ったバックアップを、更新後に同じパスワードで復元できます。

未検証の項目:

- 6.9.87 以前の版で移行を済ませてから 6.10.0 に上げる経路で履歴を救えるかは、実機で確認していません（確認待ち: PBI 2026-12-22-04 の実機手順）。
- 書き出したログを v6.10.0 に取り込めるかは、v6.8.21 で書き出したファイルでは確認していません。

### 更新後の確認

1. 更新後、ツールバーのバッジに「!」が表示され、ポップアップを開くと同意画面が出ます。同意するまで記録は再開されません。同意画面で再同意してください。同意すると画面とバッジが消え、ブラウザを再起動しても有効です。Edge と Brave の実機で、6.8.21 からの更新直後にこの表示になることを確認しています。
2. 設定画面の値（Obsidian 接続、ドメインフィルター、AI プロバイダー）が更新前と一致することを確認します。
3. 保存済みの API キーが復号できることを確認します。AI プロバイダーの「接続テスト」を実行し、成功することを確かめます。コード上は、v6.8.21 で保存した API キーとマスターパスワードはそのまま使えます。実機での確認は未実施です。
4. 拡張機能が無効化され、権限の承認を求められた場合は、承認すると有効に戻ります。承認しないと無効のままです。追加される権限は `api.github.com` への接続です。Edge と Brave では、ブラウザの権限警告が 6.8.21 の manifest と現行の manifest で同じ 3 件のため、ストア更新で無効化される見込みはありません。実際のストア更新での挙動は確認していません。
5. 独自の Base URL を設定していた場合は、AI の接続テストが成功することを確認します。
6. 設定のエクスポートでパスワードを求められることがあります。マスターパスワードを有効にしていて、エクスポート時の暗号化を明示的にオフにしていなければ、v6.10.0 では暗号化して保存されます。
7. 履歴の件数が更新前と一致し、検索できることを確認します。旧データベースにしか履歴がなかった場合は表示されません。

### 困ったとき

- 不具合は [GitHub の Issues](https://github.com/armaniacs/yasumaro/issues) に報告してください。ダッシュボードの「診断」タブの「不具合を報告」ボタンで、拡張機能の版や状態を含む報告の下書きを作れます。APIキーや証明書は貼らないでください。
- 6.8.21 から更新した直後に、診断ログに ERROR が 1 件（同意の記録を保護する鍵の作り直し）と、独自の Base URL を設定していた場合の WARN が 1 件（「Base URL not authorized, skipped」。直後に再同期される）出ることがあります。一度だけ出る想定どおりの記録で、害はありません。
- よくある質問は [FAQ](FAQ.md) にあります。
- v6.8 系のサポートは v6.10.0 の公開日から 30 日後に終了します（終了日: 公開後に確定して記載する）。

---

## English

### What changes

| No | Item | v6.8.21 | v6.10.0 | What you do |
|----|------|---------|---------|-------------|
| 1 | Automatic migration from the legacy database (wa-sqlite) | Migrates to the new database at startup | The migration code is removed. The legacy database files stay on disk, but the current version cannot read them | Follow "Before you update" |
| 2 | Required host permissions | `api.github.com` is not declared | `api.github.com` is declared as a required host permission for GitHub Gist sync | Approve the permission prompt if one appears on update (on Edge and Brave the browser permission warnings are the same 3 as in 6.8.21, so no prompt is expected) |
| 3 | Recording from the address bar, `Alt+Shift+Y`, and the context menu | Bypasses the exclusion settings | Follows the domain filter, privacy header, and trusted domain checks. Excluded pages are neither recorded nor sent to AI | Record a page you do not want excluded with "Record Anyway" in the popup |
| 4 | Target of the monthly summary | The current month on the day it runs | The last completed month. The buttons are named "Generate last week's summary" and "Generate last month's summary" | Wait until next month if you need the current month |
| 5 | Encryption when exporting settings | Off by default | On by default. You are asked for the password only when the master password is enabled | Turn the setting off if you want a plain-text export |
| 6 | Firefox | Not available | A Firefox build is available. Browser Built-in AI is not supported | Follow the README install steps to use Firefox |
| 7 | Consent to the privacy policy | Consented to version `2026-07-31` | A consent screen appears right after updating, and nothing is recorded until you consent again (the version changes, and the protection of the consent record is also recreated, so consent is required either way) | Consent again on the consent screen after updating. Once given, it stays valid after a browser restart |
| 8 | Custom Base URL | An https URL not in the provider list can be used | On update, the saved Base URL is carried over once as approved. Values that fail the SSRF check are not carried over. A URL entered after the update must be confirmed in the dashboard | If an AI call fails with "Base URL not authorized", check the URL in the dashboard |

### Before you update

1. In the v6.8.x dashboard, open the "Diagnostics" tab in the sidebar and check the "Legacy database migration" section. If the OPFS path and the IDB path show "Completed" or "Not applicable (no legacy data)", your history is already in the new database. You can skip the next steps.
2. If it shows "Not completed", restart the browser, reopen the dashboard, and check whether the display changes. The steps are in "When "Checking..." or "Not Completed" Is Shown" in the [Legacy Database Migration Guide](MIGRATION_GUIDE.md).
3. If it stays "Not completed", export your history to a file before updating to v6.10.0 ([Log Export & Import](LOG_EXPORT_IMPORT_GUIDE.md)). The legacy database files stay on disk, but v6.10.0 cannot read them.
4. Back up your settings. If you set a master password, a backup made before the update can be restored after the update with the same password.

Not verified:

- Whether updating through 6.9.87 or earlier to finish the migration first can recover the history has not been tried on a real browser (pending: the real-browser steps in PBI 2026-12-22-04).
- Whether a log file exported from v6.8.21 can be imported into v6.10.0 has not been confirmed.

### After you update

1. After updating, the toolbar badge shows "!" and opening the popup shows the consent screen. Nothing is recorded until you consent. Consent again on that screen; the screen and badge then disappear, and the consent stays valid after a browser restart. This was confirmed on real Edge and Brave right after updating from 6.8.21.
2. Check that your settings (Obsidian connection, domain filter, AI providers) match what you had before.
3. Check that your saved API keys can be decrypted. Run "Test connection" for an AI provider and confirm it succeeds. In the code, API keys and the master password saved in v6.8.21 keep working. This has not been checked on a real browser.
4. If the extension was disabled and asks you to approve permissions, approving turns it back on. If you do not approve, it stays disabled. The permission added is access to `api.github.com`. On Edge and Brave the browser permission warnings are the same 3 in the 6.8.21 manifest and the current manifest, so the extension is not expected to be disabled by a store update. Actual store update behaviour has not been tested.
5. If you had set a custom Base URL, check that the AI connection test succeeds.
6. You may be asked for a password when exporting settings. If the master password is enabled and you have not explicitly turned off encryption on export, v6.10.0 saves the export encrypted.
7. Check that the history count matches what you had before and that search works. History that existed only in the legacy database is not shown.

### If you have trouble

- Report problems in [GitHub Issues](https://github.com/armaniacs/yasumaro/issues). The "Report a Bug" button on the dashboard "Diagnostics" tab drafts a report that includes the extension version and its state. Do not paste API keys or certificates.
- Right after updating from 6.8.21, the diagnostic log may show one ERROR entry (the key that protects the consent record was regenerated) and, if you had a custom Base URL, one WARN ("Base URL not authorized, skipped", followed by a re-sync). They appear once, are expected, and are harmless.
- Common questions are in the [FAQ](FAQ.md).
- Support for the 6.8 line ends 30 days after the v6.10.0 publication date (the end date will be filled in after publication).
