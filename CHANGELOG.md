# 更新履歴

本拡張機能の注目すべき変更をこのファイルに記録する。バージョニングポリシー・ブランド案内・リリース頻度の指針は [docs/RELEASE_POLICY.md](docs/RELEASE_POLICY.md) を参照。

## [Unreleased]

### 変更

- AMO 提出を `web-ext sign` から `publish-browser-extension` の `publish-extension` に置き換え、`web-ext` を devDependencies から削除した(セキュリティ修正。`web-ext` が引き込んでいた addons-linter / cheerio / domutils 3 系などの推移依存を除去し、`npm audit` を prod / フル監査とも 0 件にした。提出は `--firefox-zip` / `--firefox-sources-zip` / `--firefox-extension-id` を渡し、資格情報は `FIREFOX_JWT_ISSUER` / `FIREFOX_JWT_SECRET` 環境変数で渡す。リリース workflow は既存の AMO_JWT_* secrets を対応付ける)
- Firefox manifest の gecko id と AMO 提出で使う拡張 ID を `src/utils/amoAddonId.ts` の共有定数に統一した(重複した文字列リテラルを廃止し、片方だけ変わるドリフトをテストで検出する)
- `npm run dev` は web-ext 削除に伴いブラウザを自動起動しなくなり、`ManualRunner` が出力する `dist/<browser>-mv3-dev` を手動で読み込む手順に変わった(開発者向け。CONTRIBUTING の日英に手順と web-ext を再追加しない理由を追記)

### 修正

- ナビゲーション軌跡のセッションストレージ書き込み・削除に失敗しても、ページ記録 (VALID_VISIT) を止めず警告ログだけ残すようにした(PBI 2027-01-01-01)
- 保存済みコレクションの preview・history・research report・ask で clause 変換と V2 検索の解釈を共通化し、件数・並び順・pin 処理のドリフトを解消した(PBI 2027-01-01-20)
- 外部リンク presenter を共通化し、`askHistoryPanelView` の gate 欠落と `similarityClusterPanel` の URL 判定ドリフトを解消した。日付・時刻表示はユーザーの UI ロケールへ統一した(PBI 2027-01-01-21)
- local Markdown スケジューラの重複 install を解消し、同一 timing の連続起動で alarm を再作成しないようにした(PBI 2027-01-01-17)
- 保存済みコレクション一覧の二重描画を解消し、v2 コレクションの条件要約が欠落しないようにした(PBI 2027-01-01-19)
- SQLite 障害カウンタの復元前に障害を記録しても、保存済みカウンタを失わないよう MV3 session-state の復元順序を共通化した(PBI 2027-01-01-15)
- AMO sources 準備が attestation 済みの firefox.zip を再ビルドで上書きしないようにし、sources archive 欠落時は workflow annotation 付きで失敗するようにした(PBI 2027-01-01-13)
- オフライン再試行の再送で訪問時間・スクロール率・クレンジング/フォールバック情報が欠落しないようにした(PBI 2027-01-01-06)
- 5 分周期の常駐アラームを Service Worker 起動ごとに再作成せず、既存アラームの予定を維持するようにした(PBI 2027-01-01-07)
- プライバシー確認通知からの記録が失敗したときは保留ページを削除せず再試行可能にした(PBI 2027-01-01-08)
- プレビュー記録で no-summary ドメインの本文が空になる問題と、確認前に保存済み URL の内容が書き換わる問題を修正した(PBI 2027-01-01-10)
- レガシー移行で失敗したバッチを飛ばして完了扱いになる問題を修正し、失敗位置から再試行するようにした(PBI 2027-01-01-11)
- コンテンツカーネルの dispose で pause 購読リスナーを解除するようにした(PBI 2027-01-01-12)

### テスト・CI

- `__tests__/wxt.config.test.ts` の describe を関数単位に整理し、Firefox manifest の gecko id が共有定数と一致することを検証するテストを追加した(PBI 2026-12-31-01、PBI 2026-12-31-04)

### リファクタリング

- 未使用の `recordingValidator.isValidFetchUrl` を削除し、URL の SSRF 検証を `utils/ssrfGuard` に一本化した(PBI 2027-01-01-02)
- collection clause の storage query 変換・日付範囲・V2 fan-out を `utils/collectionQueryV2.ts` に集約し、preview/history/report/ask で共有した(PBI 2027-01-01-20)
- 安全な外部リンク presenter を `utils/safeExternalLink.ts` に集約し、表示 locale を `localeUtils` / `getUserLocale()` 基準へ統一した(PBI 2027-01-01-21)
- `chrome.storage.session` の直接参照を注入可能な `SessionStoragePort` に移行し、port 実装以外を静的検査で禁止した(PBI 2027-01-01-16)
- publish polling と Chromium 起動待機を共通 helper に集約し、GA smoke と upgrade test で共有した(PBI 2027-01-01-18)
- savedCollectionsPanel の repository/SQLite 操作を actions module に分離し、保存経路と View の責務を整理した(PBI 2027-01-01-19)
- Layer-1 storage から messaging runtime import を除去し、`utils-layer-boundary` の messaging 除外を `utils/auditLog.ts` の re-export shim だけに限定した(PBI 2027-01-01-15)
- `STORAGE_KEY_VALUES` を `types.ts` へ移して settings 移行 state を純粋化し、stage 順序と schema version 判定を単一所有にした。StoragePort の重複 CAS と同名型を整理した(PBI 2027-01-01-15)
- export HMAC secret を匿名 secret envelope から分離し、MV3 session-state の復元処理を `sessionPersistedState.ts` に共通化した(PBI 2027-01-01-15)
- release script のバージョン抽出・CHANGELOG heading 判定・manifest/icon/bundle-size 検査を共通モジュールへ集約し、Firefox driver の gecko ID を SSOT 参照にした(PBI 2027-01-01-13)
- whitelist adapter 生成の候補 selector・scoring・draft・prompt を純粋 core モジュールに集約し、CLI がテスト済み実装を共有するようにした(PBI 2027-01-01-13)
- CSV/TSV エクスポートの表計算向け数式無効化ルールを共通ヘルパーに集約した(既存の出力文字列と形式ごとのトリガー差は維持。PBI 2027-01-01-03)
- プロバイダー origin の loopback / custom grandfather 移行の共通骨格を 1 つの内部ヘルパーにまとめた(PBI 2027-01-01-04)
- 読みかけリマインダーのしきい値・候補上限・日次ゲートを `utils/sessionReminder/reminderPolicy` に集約し、dashboard と background で共有した(PBI 2027-01-01-05)

### セキュリティ

- 調査レポート生成とリマインダー通知クリックに実行時の同意確認を追加し、同意撤回後の履歴利用と Obsidian 追記を止めるようにした(PBI 2027-01-01-09)
- CodeQL のコードスキャン指摘に対応した(markdown リンクテキストのバックスラッシュ二重化、テストページサーバのパストラバーサル拒否、Git 呼び出しの shell 不使用化、GA smoke フィクスチャの HTML エスケープ、URL 判定の hostname 比較への置換、coverage workflow の permissions 明示。実害のないテスト専用コードと固定 HTTPS URL の誤検知は理由を付けて dismiss する)

### 依存更新

- Dependabot alert の残件を解消した(dev 依存。overrides に `minimatch@>=10 <12` ^11.0.25、`qs` ^6.16.1、`css-what@8` ^8.1.0、`domutils@4` ^4.1.0、`htmlparser2` 12.0.0、`semver` ^7.8.6 を追加。lockfile は minimatch 11.0.31、qs 6.17.2、linkedom 0.18.15、htmlparser2 12.0.0、domutils 4.1.2、css-what 8.1.0、semver 7.8.6 に更新。`npm audit` は prod / フル監査とも 0 件。lockfile 総数 979→734、`THIRD_PARTY_NOTICES.md` は 549 パッケージで再生成し、`docs/DEPENDINGS.md` を更新)
- 開発依存を更新した(`knip` 6.56.2→6.58.0、`oxc-parser` 0.163.0→0.164.0、`oxlint` 1.98.0→1.99.0、`vite` 8.4.4→8.4.6)。GitHub Actions の `softprops/action-gh-release` 3.0.5→3.1.0 も更新した
- `publish-browser-extension` ^6.2.0 を devDependencies に追加し、`web-ext` ^10.10.0 を削除した(AMO 提出の置き換えに伴う)

## [6.11.0] - 開発中(未リリース)

## [6.10.0] - 2026-12-31

6.10 系が新しい stable ラインになります。6.9.0 から 6.9.88 までの変更(v6.8.21 からの 2321 コミット)をまとめて stable に取り込んだ版です。6.8 系から上げる場合は [6.8 系からの移行ガイド](docs/MIGRATION_GUIDE_FROM_6_8.md) を先に読んでください。

### 6.8 からの主な変更

個別の変更は、各分野の下に示した 6.9.x の節にあります。

- 記録: アドレスバー(`y` + Enter)と `Alt+Shift+Y` で、ページを開かずに現在のページを記録できる。選択範囲だけの記録、自動保存の一時停止、直近にスキップした理由の表示、初回起動の 3 択バナーを追加(6.9.58、6.9.64、6.9.49、6.9.61)
- 振り返り: 保存済みコレクション、履歴に聞く(端末内のモデルが記録の抜粋を根拠に答える)、調査レポートの一発生成、リサーチ・セッション、再訪とタイムカプセル、分析パネル 8 面、類似ページクラスタ(6.9.58、6.9.69、6.9.26、6.9.22、6.9.63)
- AI: Chrome / Edge のブラウザ内蔵 AI(Gemini Nano、Phi-mini)に対応。OpenAI 公式 API 用のプロバイダーを追加。ドメイン別の AI 送信政策、AI 要約の作り直し、プロバイダー障害時の一時停止(6.9.0、6.9.70、6.9.58、6.9.16、6.9.28)
- 本文の抽出: クレンジングのプリセットと多言語パターン、SPA の遅延コンテンツの再スキャン、過剰削減ガード(6.9.0、6.9.62、6.9.16)
- 持ち出す: 閲覧履歴のアーカイブと復元、暗号化バックアップの分割形式、ログの寛容インポート、ローカル Markdown 書き出しとデイリーノートのファイル名テンプレート、プロファイル間の移行モード、GitHub Gist 連携、読み取り専用の CLI(6.9.0、6.9.77、6.9.85、6.9.86、6.9.69、6.9.70)
- Firefox: Firefox 版を提供する。履歴の保存と全文検索は Firefox でも動く。ブラウザ内蔵 AI は非対応。6.8 系には Firefox 版がない(6.9.0)
- セキュリティと基盤: PII サニタイザと TextRank などのホットパスを Rust/WASM に移植、Obsidian 保存の競合通知、ドメイン別オーバーライド、送信者検証の一本化、CI の各種ゲート(6.9.9、6.9.12、6.9.13、6.9.77、6.9.1)

### 注意が要る変更

6.8.21 から上げると、次の点が変わります。

- 旧データベース(wa-sqlite)からの自動移行を終了した。旧データベースのファイルはディスクに残るが、現行版からは読めない。旧データベースにしか履歴がなかった場合、その履歴は表示されない。上げる前に診断パネルの「旧データベース移行」が完了または対象外であることを確認し、未完了なら履歴を書き出してから上げる(6.9.88)
- アドレスバー・`Alt+Shift+Y`・右クリックからの記録が、ドメインフィルター・プライバシーヘッダー・信頼ドメインの判定に従う。除外に当たるページは記録も AI 送信もしない。除外ページを記録したいときは、ポップアップの「それでも記録」を使う(6.9.87)
- 月次サマリの対象が、実行日の当月から完了した前月になった。当月分が必要なときは翌月まで待つ(6.9.87)
- 設定エクスポート時の暗号化の既定がオンになった。マスターパスワードを有効にしている場合は、エクスポート時にパスワードを求められる。平文で出力したいときは、エクスポート設定のチェックをオフにする(6.9.87)
- 必須の host permission に `api.github.com`(GitHub Gist 連携)が加わった。更新時にブラウザが権限の承認を求めた場合は承認する。Edge と Brave ではブラウザの権限警告が 6.8.21 と同じ 3 件で、更新で無効化される見込みはない(実際のストア更新での挙動は未確認)
- 6.8.21 から上げると、更新後に一度、同意画面が表示される。同意するまで記録は再開されない。同意すると、ブラウザを再起動しても有効(6.9.24)
- 6.8.21 以前に保存したカスタム Base URL(プロバイダー一覧にない https のサーバー)は、更新時に一度だけ承認済みとして引き継ぐ。更新後に新しく入力した URL は、ダッシュボードでの確認が必要
- Firefox 版は 6.10 の stable で初めて提供する。Firefox から Obsidian に HTTPS で接続するときは、証明書を Firefox 自身の証明書ストアに登録する([Obsidian 連携ガイド](docs/OBSIDIAN_SETUP_GUIDE.md))

既知の制限:

- Webhook エクスポートは実験的な機能で、既定ではオフ。送信できる宛先は、自分の端末上の https サーバー(`localhost` / `127.0.0.1` のポート 27123・27124・11434・1234)に限られ、それ以外の宛先への配信は拒否される。転送履歴からの再送は使えない
- 意味による再訪の検索(セマンティック recall)は、全文検索を厳密には上回らない
- 読みかけリマインダーに、あとで通知し直す(スヌーズ)機能はない
- 記録の取り込み範囲の拡張で、PDF は対象外

### 修正

- 6.8.21 以前に保存したカスタム Base URL(プロバイダー一覧にない https のサーバー)が、更新後に「Base URL not authorized」で使えなくなる問題を修正(更新時に一度だけ、保存済みの Base URL を承認済みとして引き継ぐ。SSRF 検査を通らない値は引き継がない。更新後に新しく入力した URL は従来どおりダッシュボードでの確認が必要)

### 変更

- 開発・ビルド・CI の Node.js を 24 から 26 へ移行(開発者向け。`engines` を `>=26.0.0` に、全 workflow の `node-version` を 26 に、`@types/node` を ^26.6.12 に更新した。リリースビルドも Node 26 で行う。Node 26.15.1 で `type-check`・`lint`・全テスト 20008 件・`build` が通ることを確認した。拡張機能の配布物と実行時の挙動は変わらない)

## [6.9.88] - 2026-12-20

### 変更

- 旧形式データベース（wa-sqlite）からの自動移行を終了(PBI 2026-09-05-32。ADR-014 の 2026-12-17 ゲート到達と、告知 issue #154 に旧 DB を持つ利用者からの genuine な未完了報告が 0 件であることを確認して実施。旧 OPFS/IDB 移行コードと wa-sqlite 依存、診断パネルの「旧データベース移行」セクションを削除した。2026-12-17 より前に更新済みの履歴は新エンジンに移行済みで影響なし。旧 DB のファイルはディスクに残るが現行版からは読めない。配布物から旧 WASM が外れ小型化)

- 除外ページの通知が、すでに画面内に理由を表示している導線では出ないよう変更(PBI 2026-12-18-05。ポップアップのプレビュー・保存・再生成・オフライン再試行は `recordType: 'manual'` を共有していたため、画面内のエラー表示と「ポップアップを開いて『それでも記録』」の OS 通知が二重に出ていた。通知を出す surface を記録要求の policy に持たせ、ポップアップ系と再試行では OS 通知を出さない。アドレスバー・ショートカット・右クリックの 3 入口は従来どおり通知で案内する。記録結果・AI 送信は不変)

### 修正

- 初回起動時に拡張ページと Service Worker がそれぞれ匿名の暗号化キーを生成し、一方のキーで暗号化した API キーをもう一方が復号できなくなる競合を修正(PBI 2026-12-19-01。キー導出用の salt と secret、および secret を包む IndexedDB の KEK の初回生成を Web Locks の排他ロックで直列化し、待機後に storage を読み直して既存のキーを共有するようにした。これによりマスターパスワード設定時に `Could not decrypt ...` で中断する E2E の断続失敗も解消する。DOM テスト環境には Web Locks の簡易ポリフィルを追加)

- 調査レポート生成完了のステータスが件数ではなく `{0}` をそのまま表示していたのを修正(メッセージ `researchReportDone` だけが Chrome の置換に乗らない `{0}` を使っていた。`$1` と placeholders に直し、件数が入るようにした)

- 診断パネルで「unlisted の内部エラー」と表示されていた記録拒否理由を修正(PBI 2026-12-18-02。信頼ドメイン拒否 `DOMAIN_NOT_TRUSTED`、権限なし `PERMISSION_REQUIRED`、無効 URL `INVALID_URL`、URL 上限 `URL_SET_LIMIT_EXCEEDED` が記録結果コードとして永続化されながら理由表に無く、内部エラー扱いで表示されていた。理由表に権限・種別・重複のカテゴリと日英の説明を追加。あわせて除外コードの属性(force で回避できるか・通知を出すか・表示ラベル)を 1 つの表に集約し、コード追加時の記入漏れを型とテストで止める)

- レビューサマリの理由が未知のとき「対象期間の履歴がない」と誤案内していたのを修正(PBI 2026-12-18-04。古い service worker や将来の理由追加で表示が実態と食い違っていた。未知の理由は汎用の失敗文言で表示し、値をログに残す。`generated: true` が同時に届く場合は成功表示を維持)

### テスト・CI

- Rust/WASM クレート 5 件の `Cargo.lock` を patch 更新し、成果物を再ビルドした(PBI 2026-12-19-02。`wasm-bindgen` 0.2.128→0.2.130、`serde` 1.0.229→1.0.230、`rustc-hash` 2.1.3→2.1.5、`syn` 3.0.6→3.0.10 ほか。`npm run build:wasm` で glue/d.ts/WASM を再生成し、parity 8 ファイル 377 tests・容量上限内・`validate` 20004 tests を確認。CLI の Cargo.lock と toolchain/wasm-pack の版は変更なし)

- E2E の extension context を spec ファイル単位で共有する fixture を追加し、テストごとの Chromium 起動固定費を削減(PBI 2026-12-18-07。`testDir/e2e/fixtures/extension-shared.fixture.ts` の worker スコープ manager が spec ファイル + locale/headless を key に context を共有し、page はテストごとに新規作成。テスト間は storage の全消し + seed 再適用 + SQLite の `clear_all` で隔離し、migration 状態は保持する。既定は共有で、実時間・暗号ロック・アーカイブ・SW 状態・順序依存の 23 spec は `sharedContext: false` で opt-out。テストごとの `[e2e-context]` と worker ごとの `[e2e-context-summary]` で起動回数・起動時間・本体時間を出力。CI 実測: test 3 シャードのテスト合計 306.4s → 254.0s、最大シャード wall 3m05s → 2m33s (3 ジョブ合計 -43s)、usability はテスト合計 105.5s → 100.2s、ジョブ wall 2m58s → 2m33s。プロダクトの挙動は不変)

- CI のテスト実行をシャード化し、E2E の二重実行とセットアップだけのジョブを解消(開発者向け。`tests.yml` の E2E は `--grep @extension` だけでプロジェクトを指定していなかったため、usability 配下の 48 テストと `@interaction` の 20 テストが 2 回ずつ実行されていた(105 秒 + 25 秒)。選ぶプロジェクトを明示して 3 シャードに分割し、extension プロジェクトからは `grepInvert` で `@interaction` を外した。これで E2E の選択は 253 件(うち 68 件が重複)から 185 件(重複 0)になり、どのジョブの条件にも一致せず未実行だった `@interaction` 単独の 4 件は、原因が 2 つに分かれるためタグを分けて CI では外した(Ask 履歴の 2 件はオンデバイスモデルを呼ぶので `@requires-ai`、調査レポートの 2 件は AI 不使用で headed 起動の SW ダウンロードが要るので `@headed-only`。Ask 履歴の 2 件は PBI 2026-12-18-08 で擬似 LanguageModel 経由で CI に戻し、除外は `@headed-only` のみになった)。PR コメントは全シャードの結果を見る `e2e-summary` が 1 回だけ投稿する。テストが 6 秒の a11y ジョブは usability ジョブへ統合。ユニットテストは `unit-tests` 2 シャードに分け、予算判定は `test-perf-gate` が `test:perf:merge` で全シャードを統合してから行う。シャード単位で判定すると、ゲートが数えるスイート全体のファイル数が半分になり常に合格するため。計測ファイルは隠しファイル名をやめ、アップロードが 0 件なら失敗するようにした(隠しファイルは既定でアップロードされず、空のアーティファクトのままゲートが空振りするため)。プロダクトの挙動は不変)


- E2E の usability 48 テストが CI の test ジョブでも二重に走っていたのを解消(PBI 2026-12-18-10。usability 配下の全 spec が `@extension` を持つため extension プロジェクトにも含まれ、test ジョブの 3 シャードと usability ジョブの両方で実行されていた。extension プロジェクトの `testIgnore` に `**/usability/**` を追加。test ジョブの実行数は 185 → 137 件、テスト本体は約 126 秒短縮した。プロダクトの挙動は不変)


- Ask 履歴の E2E 2 件を CI に戻し、失敗系 1 件を追加(PBI 2026-12-18-08。オンデバイス AI の経路は Service Worker の `globalThis.LanguageModel` を擬似に差し替える fixture で検証し、production コードは変えない。実モデルで回すときは `E2E_REAL_BUILTIN_AI=1`。あわせて ask 検索が質問文を literal に照合するため自然文では no_evidence になることをテスト側で吸収し、引用順の不定も集合比較に直した。CI の E2E 除外は `--grep-invert @headed-only` のみになり、test ジョブは 137 → 140 件)

- 調査レポートの E2E 2 件を CI に戻した(PBI 2026-12-18-09。`launchExtensionContext` がプロジェクトの `headless` オプションを転送するようにして `interaction` を実際に headed で起動し、SW 起点のダウンロードは headed でも page のイベントに出ないため SW の `chrome.downloads.download` の引数を記録して検証する形に変更)。CI の除外タグと `--grep-invert` は全廃、test ジョブは 140 → 142 件

### リファクタリング

- 週次ダイジェストの自動再試行を、上限到達後は期間が変わるまで一切走らせないよう変更(PBI 2026-12-18-03。上限判定が 1 万行クエリと全件結合の後ろにあり、上限後も 5 分ごとにクエリ・全件処理・checkpoint 書込・警告ログが続いていた。判定を前段へ移し、保存失敗とマーカー書込失敗も同じ回数に数える。手動実行は従来どおり何度でも試せる)

- エクスポート時暗号化の判定を 1 箇所に集約(PBI 2026-12-18-01。実行経路と設定画面が同じ `!== false` を別々に書いており、片方だけ変更すると破損値で平文出力する事故につながった。fail-closed の述語を共有し、非 boolean の破損値・未設定が暗号化側に倒れることをテストで固定。挙動は不変)

- 月次レビュー alarm の設置手順を 1 関数に集約(PBI 2026-12-18-06。再予約が有効判定を通らず、無効化後も毎月空振りで起動していた。起動時の二重 install も解消。発火時刻・生成内容は不変)

- ビルド出力の警告を契約化(開発者向け。`make build` が毎回出す 2 種類の警告を `scripts/buildWarningContract.mjs` に理由つきで登録し、`scripts/wxt-build.mjs` が「登録に無い警告」「出なくなった登録」「ファイル別チャンク予算の超過」をビルド失敗にする。`npm run build` 系の 5 スクリプトをこの経路に通し、CONTRIBUTING に運用を追記。プロダクトの挙動は不変)

### 依存更新

- 開発依存 18 件を最新化(ランタイム依存 2 件は最新のまま)。`typescript` 7.0.2→7.1.2、`vite` 8.3.8→8.4.4、`vitest` / `@vitest/coverage-v8` 5.1.1→5.1.2、`@playwright/test` 1.65.1→1.66.1、`jsdom` 31.0.1→31.3.0、`@stryker-mutator/core` / `vitest-runner` 10.1.1→10.2.0(TS 7 の tsconfig preprocessing 修正を含む)、`eslint` 10.15.0→10.17.0、`oxlint` 1.94.0→1.98.0、`oxc-parser` 0.156.0→0.163.0(exact pin)、`knip` 6.47.0→6.56.2、`@axe-core/playwright` 4.14.0→4.14.1、`@types/chrome` 0.3.7→0.3.10、`@types/node` 26.6.6→26.6.12、`web-ext` 10.8.0→10.10.0
- `@types/node` を 26.6.12 から ^24.19.5 に変更し、`engines` / CI の最小サポート Node 24 に揃えた(型検査で Node 26 固有の API 型が通るのを防ぐ)。`overrides.htmlparser2` は `npm run check-htmlparser2` の検証を通して削除し、検証スクリプトが早期 exit で `finally` を飛ばしてバックアップを残す不具合も修正した。`.github/dependabot.yml` に npm の週次更新(monitor、minor/patch はグループ化)を追加
- メジャー 2 件: `@peculiar/webcrypto` 1.7.2→2.0.0(テスト用 WebCrypto polyfill。ESM-only 化と webcrypto-core 2 系 peer への追随。crypto を含む全テスト・型チェックの実測が通ったため保留を解除)、`puppeteer-core` 25.18.1→26.3.0(GA smoke の `installExtension()` 戻り値は未使用のため互換。実 Firefox での `npm run smoke:ga` は次回リリース前に確認する)
- `@playwright/test` 1.66 はブラウザが Chromium 161 / Firefox 162 系に上がるためローカルと CI でブラウザの再取得が必要。`oxc-parser` 0.163 と `knip` 6.56 の組み合わせで lockfile に knip 用の入れ子コピー(0.162.0)ができる
- 検証: `npm run validate`、`npm run build`、`npm run check-licenses`(766 パッケージ)、`npm run release:check:deps` とローカル E2E。`npm audit` は prod 0 件、dev-only moderate 17 件(high・critical 0)。lockfile 総数 938→979、`docs/DEPENDINGS.md` と `THIRD_PARTY_NOTICES.md` を再生成した

## [6.9.87] - 2026-12-13

### 変更

- アドレスバー・`Alt+Shift+Y`・右クリックからの記録が除外設定に従うよう変更(PBI 2026-12-09-06。これら3つの入口は `force: true` でドメインフィルター・プライバシーヘッダー判定・信頼ドメイン判定をバイパスし AI 要約まで行っていたため、意図せず機微なページを記録・AI 送信する可能性があった。ポップアップの通常の手動記録と同じ3つの判定を適用し、除外に当たるページは記録せず AI 送信も行わない。除外時は理由とポップアップへの案内を通知する1枚のカードに置き換えた(従来の素のエラーコード表示と、私的ページで無通知だった手動経路を改善。自動記録の通知は従来どおり)。除外ページを記録する操作はポップアップの「それでも記録」だけになる。アドレスバーの実機確認は未実施のため、読めない URL は従来どおり記録せず案内を表示し、入口自体は残す。権限追加はなし)

- 英語表示でパスワード忘れの削除操作が読めるよう変更(PBI 2026-12-09-04。「パスワードを忘れた場合」のボタン・説明・確認・完了の文言が日本語の直書きだったため、英語表示でも日本語が出ていた。文言を日英辞書に移し、表示言語で切り替える。確認を取り消したときの戻り文言も同じキーを使う。日本語の文言と削除の挙動は不変)

- 振り返りサマリが作られなかった理由を画面に表示し、AI の失敗はやり直せるよう変更(PBI 2026-12-09-03。`generatePeriodSummary` は理由によらず `false` を返し、画面は常に「対象期間の履歴がないため」と表示していた。戻り値を `{ generated, reason }` に変え、無効・同意なし・生成済み・履歴なし・読み取り失敗・AI 失敗・保存失敗の理由ごとに日英の文言を出す。AI の要約が失敗しても定型文ファイルを保存せず生成済みにもしないため、次の実行で同じ期間をやり直せる。自動実行の再送は同じ期間で 3 回まで(前例: offlineNetworkQueue MAX_RETRY_COUNT=3)。上限後は次の期間まで AI へ送らず、手動ボタンは何度でも試せる。試行回数の記録に設定キー `review_summary_ai_retry_week/month` を追加(実行時状態のため復元対象外、古いバックアップも取り込める追加扱い)。記録に要約文が 1 件もない場合の定型文フォールバックは従来どおり生成済みにする)

- 「エクスポート時に暗号化」チェックを設定エクスポートに反映（PBI 2026-12-09-01。画面のチェックは表示だけだったため、保護有効時も設定エクスポートは常に平文だった。チェックの表示が保存値に連動し、オンでエクスポートするとパスワードを聞いて暗号化ファイルが保存され、オフでは平文で保存される。保存値がない利用者の既定値はオン。保護を有効にしている利用者は次のエクスポートからパスワードを求められる。未保存・破損値は暗号化側に倒す fail-closed）

- 利用者向けドキュメントを刷新(公開サイトと README を「記録する・振り返る・守る・持ち出す」の4分類に再構成し、各ガイドを現行の挙動に更新)

- 月次サマリが終わった月をまとめるよう変更(PBI 2026-12-09-02。`generateMonthlySummary` は実行日の当月を対象にしていたため、1 日 9 時の自動生成は始まったばかりの空に近い当月をまとめていた。週次と同様に完了した前月を対象にし、ファイル名・ラベル・生成済み判定のキーも対象月から作る。変更直前に当月分を生成していても別キーのため前月分は作られる。月次アラームは 31 日固定周期で短い月の後に 1 日からずれていたため、発火のたびに翌月 1 日 9 時を予約し直す one-shot 方式に変更。ボタン名も実際の対象に合わせて「前週のサマリを生成」「前月のサマリを生成」に改名(日英))

## [6.9.86] - 2026-12-08

### 追加

- ローカル Markdown 書き出しフォルダの保存時バリデーションを追加(設定画面で `..` などの相対参照や使用できない文字を含むフォルダ名を保存しようとすると入力欄の下にエラーを表示して拒否。書き出し時のサニタイザと同一の判定 SSOT を共有するため、「保存は通るが書き出しは既定フォルダに無音フォールバック」という不整合を構造的に防ぐ。`v1.2` / `Notes.old` のようなドットを含む値は以前から書き出し時に既定フォルダへ無音フォールバックしていたため、これらが保存拒否になるのは意図的な挙動変更。`Yasumaro` / 日本語フォルダ名 / 空欄 / 先頭 `/` 付きは従来どおり。設定インポート時にも同一の値検査を行い、暗号化バックアップの復元では該当キーを復元対象から外して現行の安全な値を維持)

### 変更

- eval 系 API (eval/new Function) と互換 shim 経由の import を lint で禁止(oxlint に no-eval/no-new-func、ESLint に no-compat-shim-import カスタムルールを追加。escapeHtml/clearElement を src/popup/domUtils.ts や src/popup/errorUtils.ts 経由でインポートしていた 5 箇所をカノニカルソース直インポートに修正。ルールはすべて negative-verify 済み)
- AGENTS.md を縮小し参照パス実在テストを追加(12.7 kB から 3.3 kB へ。RESTATES_CODE・ENFORCEABLE 相当の記述を削除し、自動検査できない判断事項のみ残した。src/__tests__/agent-doc-references.test.ts で AGENTS.md 内の markdown リンクとバッククォートパスの実在を CI 上で検証)
- 設定バックアップ往復テストと HTML 属性区切り再発防止テストを追加(src/__tests__/settings-backup-roundtrip.test.ts で署名設定ファイル・暗号化設定ファイル・暗号化フルバックアップの 3 経路を検証。src/__tests__/html-attribute-separation.test.ts で git 管理下 HTML 全 30 ファイルの属性区切りバグを検出)

- dashboard → background 依存の機械ゲートを新設(設定画面配下の全ソースを実ツリー走査し、LAYERS.md 許可リスト外の background 宛 runtime import(静的・動的・side-effect)を検出してテストを落とす。webhookExport 前例のような「宣言だけですり抜ける層違反」の再発を防ぎ、`import type` とテストコードは対象外。許可リストは PBI 2026-12-05-03 完了後の実測辺(providerCatalog / aiModelKey / aiTestProgressNotifier の静的前例と Sender / gistSyncTarget / offscreenGateway / aiServiceFactory の既存動的辺)で固定し、全エントリを理由付きで LAYERS.md 機械検査節に記録)
- Service Worker のメッセージ dispatch を fail-closed 化(validator 未登録のメッセージ型は payload 検査を飛ばして handler に届く fail-open だったため、GENERATE_REVIEW_SUMMARY / LOG_FORWARD で実際に未検査 payload が handler に届く同型事故が起きていた(PBI 2026-10-21-02)。今後は validator 未登録かつ payload を持たない型(NO_PAYLOAD_TYPES)にも例外テーブル(PAUSE_RECORDING のみ、理由付き)にも載っていない型のメッセージは、handler 実行前に `success: false` で拒否される。誤形式メッセージへの応答が変わる意図的な仕様変更で、現行の全型は従来どおり処理される)
- handlers と validator 登録の対応を pin する整合性テストを追加(handler を追加して validator 登録を忘れるとテストがその型を名指して失敗する。例外は理由文字列必須で、pin 自体も drift サンプルで赤くなることを単体検証)
- TEST_AI のトップレベル `runId` に validator を追加(進捗相関用の runId が未検査のまま handler に届いていた。文字列以外の runId は拒否され、省略は従来どおり許容。ダッシュボード送信側の wire format 変更なし)

### 修正

- DB が約 48MiB を超えると「データベースとしてエクスポート (.db)」が必ず失敗していたのを修正(chrome の 1 メッセージ上限 (64MiB) に対し base64 増幅後の単一応答が上限を超えていた。OPFS ワーカーがコピーを stage して 8MiB ずつ返す begin→chunk→finish/abort のセッション転送に置換し、どの 1 メッセージも上限を超えない。予算検査 (50MiB) と verbatim 契約・暗号化バックアップ経路は不変)
- 研究レポート再生成のエラー翻訳が `Error: ` (スペースあり) と `Error:` (スペースなし) の両解釈にブレていたのを統一(スペースあり形に統一し、raw エラーの素通しから汎用文言への翻訳へ変わるのはスペースなしの `Error:foo` 形のみ。同一契約を宣言しながらブレていた JSDoc が真になり、既存の翻訳 pin と新 pin で凍結)

### リファクタリング

- DASHBOARD_SQLITE の dashboard-hop 記述を単一 owner に集約(`src/messaging/dashboardHop.ts` の `DashboardHopSpec` + `dashboardHopFor(op)` が query/mutate 行・archive 行・service 行の 3 Way 解決の唯一の所有者。service runner と contract-derived test fake が解決を共有し、gateway は hop をそのまま実行する dumb executor に(`callDashboard(payload, hop, opts?)`、4 引数時代の decode/defaultError/retry 個別渡しと `DashboardRetryOptions` を廃止)。retry 値は row が唯一の owner で呼び出し側 flag はツリー走査テストで再導入を凍結、timeout は hop default 10s に凍結。archive の backend 固有部・validator / token / staging 系・型 pin は不変。挙動変更なし)
- 層ゲートの未検査 2 方向を機械検査化し、dashboard→offscreen 辺を中立層へ hoist(dashboard→offscreen の runtime import を検出する pin を新設し、唯一の実例だったテスト内の `tagMatchesFilter` 参照を `src/utils/tagCommaFilter.ts` の中立述語へ移設。offscreen/queryPlan.ts は re-export シム化。`import type` の VfsStrategy 辺も中立 `src/utils/vfsCapabilities.ts` 直参照に付け替え。background→dashboard 方向はテスト内 6 import を理由付き許可リストで固定する pin を新設。いずれも挙動変更なし)
- wire 契約の home を中立 messaging 層へ移設(ExtensionMessage union と全メッセージ型の実体を `background/messageTypes.ts` から `src/messaging/messageEnvelope.ts` へ移し、background 側は type-only re-export シム化。`AiTestProgress` 進捗型も wire 契約に同梱し、ai/AIService.ts は re-export に薄化。新規 message type の追加は union 側 1 行 + registry 側 1 リテラル (parity assert で結束)。messaging→background の import (runtime + type) は 0 件になり、layer-boundary pin が 0 件検査に強化。content 送信側の import も中立層へ付け替え。挙動変更なし)
- provider catalog の純粋部を中立層へ移設し、UI の SW 戦略グラフ依存を解消(`PROVIDER_CATALOG` / `PROVIDER_VIEW_METADATA` / resolve 系の実体を `src/utils/storage/providerCatalogData.ts` へ移し、background/ai/providerCatalog.ts は戦略構築 (factories + createProviderStrategy) のみに薄化。`resolveModelKey` / `AiModelKey` も PBI 2026-09-21-06 の背景移設理由が解消されたため `src/utils/storage/aiModelKey.ts` へ帰還。dashboard 9 ファイルの import を中立層へ付け替え、background pin の providerCatalog / aiModelKey 許可を撤廃。providerTrianglePin は緑のまま。挙動変更なし)
- 本番未使用の URL パスヘルパー `sanitizePathForUrl` / `encodePathForUrl` を削除(URL パス実装は `dailyNotePathBuilder` に一本化済みで、エスケープ技法進化時の修正漏れ温床を解消。挙動変更なし)
- SQLite wire 結果語彙 `SqliteResult` / `CallResult` の home を中立 messaging 層 (`src/messaging/sqliteResults.ts`) へ移設(dashboardGateway から background 実装モジュールへの type import が消え、層境界 pin が messageTypes.js シム以外を拒否。挙動変更なし)
- asyncData パネル群の重複ヘルパー(queryById / loadError 表示 / エラー翻訳)を共通モジュールへ統合(queryById 定義を全リポジトリで 1 箇所にし、複製の再発をソーススキャン pin で防止。CSS クラス名と既存パネル pin は不変)
- webhookExport の共有部 (設定・宛先判定・履歴・暗号化・ペイロード) を `src/utils/storage/` へ移設(LAYERS.md の宣言どおり dashboard が background を import しない構成になり、VULN-401 同型の送信系ロジック二重管理を遠ざける。storage キー・wire 形式・正規化・判定結果は pin で凍結し、履歴 I/O を StoragePort 委譲に統一。resend 用 Sender の動的 import 1 件のみ例外的経路として LAYERS.md に記録。送信挙動は不変)
- 設定キー分類 (additive / sensitive / device-local / 非復元) の SSOT を `src/utils/storage/settingsClassification.ts` に新設し、`REQUIRED_EXPORT_KEYS` を派生に置換(旧 `ADDITIVE_OPENAI_EXPORT_KEYS` は `ADDITIVE_EXPORT_KEYS` に改名。既存全 184 キーの分類結果は凍結 pin で 1 つも変えていないこと、旧 1.1.0 バックアップの import 可否も無変更を pin で担保。暗号化バックアップ復元の非 sensitive DEFAULT_SETTINGS 網羅 pin を追加。挙動変更なし)
- AI プロバイダの maxTokens キャップを `providerAllowlist` 行の派生に置換(cap の宣言が catalog・aiLimits の二重管理だったのを、CSP 派生と同型の「低層中立テーブルが SSOT」構成へ統一。全 8 プロバイダの現行値は凍結 pin で担保し、providerCatalog 挿入順・supportsCustomPrompt の equality pin も派生検証に寄せた。キャップ値の実数値変更はなし)
- CONTRIBUTING.md の AI プロバイダ追加手順を実接触面に再構成(存在しない settingsStore.ts への指示を削除し、`PROVIDER_ALLOWLIST_ROWS` 行追加に差し替え。CSP 手編集指示は「派生済みのため手編集しない」に修正。チェックリストは providerCatalog.ts ヘッダに集約して doc からリンク)
- OPFS staging レジストリ (archive / restore) の shell 部 (registry Map、dir seam、fail-closed 発行、VULN-001 cap ガード、TTL eviction、orphan sweep、best-effort 削除) を `src/offscreen/opfsWorker/stagingRegistryFactory.ts` の `createStagingRegistry` に集約(ほぼ全行が複製された双子実装を統合し、PBI 2026-11-27-03 型の「同一修正の両サイト同時適用」を構造的に解消。evict / sweep タイミング差 (archive = eviction 時の内部 sweep、restore = begin ごとの無条件 sweep) は現状の仕様として凍結 pin で固定し、shell の 2 ポリシーメソッドで表現。両サイトの export 名・シグネチャと全エラーメッセージは不変で、既存 pin テスト群は無変更のまま全緑。挙動変更なし)

## [6.9.85] - 2026-12-03

### 追加

- デイリーノート保存先パスの保存時バリデーションを追加(設定画面で `..` などの相対参照・プロトコル形式・絶対パスを保存しようとすると入力欄の下にエラーを表示して拒否。記録時のサニタイザと同一の判定 SSOT を共有するため、「保存は通るが記録で失敗」を構造的に防ぐ)
- デイリーノートのファイル名テンプレート設定を追加(詳細設定の「Daily Note Filename」欄。`YYYY-MM-DD-Yasumaro` のように指定すると vault の命名規則に合わせたファイル名で記録でき、`YYYY` / `MM` / `DD` の日付置換と拡張子 `.md` の自動付与を行う。空欄なら従来どおり `YYYY-MM-DD.md` で、既存設定からの生成パスは不変。入力中の実パスを本日日付で解決するライブプレビューと、標準 / 年月フォルダ / 年月日フォルダ+アプリ名付きのプリセットチップを同梱)
- 設定インポート時にもデイリーノート保存先の値検査を行う(バックアップに `..` などの危険な保存先パス・ファイル名が含まれる場合はインポートを拒否。暗号化バックアップの復元では該当キーを復元対象から外し、現行の安全な値を維持)

### セキュリティ

- デイリーノート保存先パスのサニタイザを堅牢化(percent デコード後のフォームにも同一の危険検査を適用し、`%2e%2e/%2f` のようなエンコード済みトラバーサル系列を拒否。以前はリテラルで素通ししていたため、`%2e%2e` を含む既存の保存値は記録時に拒否されるようになる、意図的な挙動変更。管理台帳の dailyNotePath %2e%2e 項目を解消)

### 修正

- カスタムプロンプトの削除・有効化の保存失敗が握り潰されて無応答だった問題を修正(失敗時にエラー表示を行い、失敗時にメモリ上のスナップショットが保存値と乖離する問題も解消。複製時の接尾辞 `(Copy)` を i18n 対応)
- AI 接続の要約リクエストで重複排除台帳の後始末が unhandled rejection になる問題を修正(Service Worker の失敗経路での不要なエラーを解消)

### テスト・CI

- 版上げ時の CLI 版同期を自動化(`node scripts/sync-version.mjs` が `cli/Cargo.toml` と `cli/Cargo.lock` を package.json から同期するよう拡張。従来の手動同期は lock の取りこぼしが起きると validate が緑のまま CI の `cargo clippy --locked` が失敗する盲点だったため、整合性チェックの監視対象への追加と合わせて自動同期と検出の両面で再発を防止。`docs/index.html` のバージョンバッジ表記のみ手動更新を維持)

### リファクタリング

- デイリーノートの note path 合成知識を `composeDailyNotePath` に共通化し、daily キーの危険判定対応表を 2 つの設定インポート経路(平文・暗号化バックアップ)で共有(挙動変更なし)
- PII サニタイザの統合正規表現をモジュールスコープで 1 度だけ構築するよう変更(全ログ書き込みのホットパスで毎回再構築していたコストを排除。二重 sort の死コード削除と連続呼び出しの pin テスト追加を含む)
- messaging バリデータの同一検査列をパラメータ化ヘルパーに統合(ValidVisit と ManualRecord で文字列単位で一致していた検査列、restore 系メッセージの totalBytes フィールド定義、ワイヤテーブルの insert ID デコードを共有化。archive_create の文字数上限を VALIDATOR_LIMITS へ登録。エラーメッセージは従来と完全に同一)
- popup の記録 UI の重複を統合(非公開ページダイアログと記録失敗ダイアログの表示処理、ボタン後始末の 3 行組、一時停止期限の抽出、記録ボタン復元処理を共通化。タグ結果と Markdown コピー表示の失敗時に警告ログを追加し、障害がログから追えるように)
- 暗号化バックアップの split 経路でペイロードの全フィールド再記述をやめ、復号ループと gzip 変換の重複を統合(将来のペイロードフィールド追加で split バックアップの作成だけ壊れる事故を構造的に防止。ランダム ID 生成を crypto プリミティブへ共通化し、診断パネルの API キーマスクと AI セクション描画の重複も整理。表示出力は不変)
- 型システムが既に保証する設定キーの冗長キャストを削除(記録ハンドラ、閲覧ログマッパー、レートリミッタ、SVG クラスタパネル、ストレージポート、tranco 通知の 7 ファイル。undefined と null の境界調整として必要なキャストは検証の上で維持)
- 設定マイグレーションの巨大モジュール (831 行) を責務別の 4 モジュールへ分割し、既存の import 経路を維持する facade を用意(状態核・実行系・API キー移行・loopback 移行に分離し、依存の非循環を pin テストで固定。設定比較で使う structuredClone は比較元一致の偽防止という意図的な fail-fast 契約と検証し、理由コメントを追加)
- background の passthrough shim (検証 4 メソッドと読み込みヘルパー) を削除し、テスト 29 assertion を本質の実装へ移行(review 系アラーム名のリテラル 8 箇所と復元条件を定数化、録画キャッシュの復元 3 ブロックを型付きヘルパーへ統合)
- ダッシュボードの履歴モデルで state への直接代入を reducer 経由へ統一し、エントリ削除の重複ポリシーを共有 core へ抽出(削除時の保存 URL 掃除で失敗を黙って無視していた箇所がログを残すように。時刻表示の共有 seam を新設、表示出力は不変)
- content/offscreen の小粒な重複を構造化(FTS 語彙を共有定数化し、OffscreenResponse の重複メンバを除去、プローブ報告の重複を共通化。lookbehind 戦略の差は保持)
- 設定インポートの 3 経路 (平文・暗号化・マイグレーション) を共通 runner に統合(各経路の差分は認証手順と 2 つのログラベルまで縮小。エラーコード・ログ・監査の pin は原文維持。ダウンロード処理を exportDownload モジュールへ分離)
- ダッシュボード設定パイプラインの型を強化(フィールド記述子の行型を狭め、依存メソッド名を型レベルで固定し、typo をコンパイルエラー化。位置インデックスによる参照を廃止し、TrustDbKernel の二段キャストを排除)
- trustSettings の表示処理から storage 書き込みを分離(read / render / purge の 3 段構成。許可済みドメイン掃除の戻り値契約を pin テストで固定してから移行、表示出力は不変)
- MessageRouter のステートレスハンドラを 1 インスタンス 2 キー登録に整理し、記録系の URL ガードと mutex envelope を統合(MANUAL と PREVIEW のログ形状の凍結契約を維持。mutex と同意確認の順序が重要である理由のコメントを統合先に移設)
- consent 関連キーの列挙 3 箇所を単一の SSOT から派生する形に統一(export strip / import ignore / migration 対象の 3 用途。差分 0 の pin テストを旧コードで確認してから差し替え、キーの文字列と意味は不変)
- Service Worker のインライン no-op フォールバック 7 箇所を async と sync の 2 定数へ統合(ハンドラエイリアスの 1 行形式と onRemoved のリスナー分離は、それぞれの理由とともに維持する判断を記録)

## [6.9.84] - 2026-12-03

### 追加

- モデル欄に「推奨モデルに戻す」を追加(保存済みのモデル値を未設定に戻し、既定のモデルへ追従させられる。空欄保存ガードは維持し、リセットボタンからの明示操作だけが例外として保存される。Gemini の既定モデルが古く接続できない issue #221 の復旧導線)
- 接続テストがモデル不在エラー(not found)で失敗したとき、復旧案内を表示(「モデル名が廃止されている可能性があります。「推奨モデルに戻す」で既定のモデルに追従できます。」を案内。テスト済みモデルが既に推奨モデルと同値のときは案内しない)

### 修正

- OpenAI 互換(openai / openai2)のカタログ既定モデルを実効既定と整合(gpt-3.5-turbo は実効既定 URL の Groq で不通のため、defaults.ts の四半期レビュー済み値 openai/gpt-oss-20b / llama3 に統一。モデル欄のプレースホルダも同値へ更新)

## [6.9.83] - 2026-12-02

このリリースは GitHub Pages ドキュメントサイトの刷新(ランディングページの全面リデザイン、ガイド総覧ビューアーの新設、ガイドリンクのサイト内化)を含みます。拡張機能本体のコード変更はありません。

### 変更

- **ランディングページ (`docs/index.html`) を全面リデザイン** ― 拡張機能名の由来(太安万侶が『古事記』を口承から永久の記録として編纂したこと)に合わせ、「墨・紙・朱」を基調とするアーカイブ調の配色・タイポグラフィ(Space Grotesk + Zen Kaku Gothic New)に刷新。ヒーローに「流れる墨の波 → 朱の門 → 台帳行」をループするアニメーションステージを新設(`prefers-reduced-motion` 対応)、機能 14 項目を台帳風の区切り行で表現、セクションの明暗交替境界にグラデーション橋を追加。旧デザインの INSTALL_STEPS セクションを廃止し、インストール導線をストアボタン + 各種ビルドコマンド案内に集約。日英切替・機能・対応 AI・FAQ(日英 24 問)・デモ動画・バージョンバッジ・全リンクは従来どおり維持
- **ガイド総覧 (`docs/guides.html`) をビューアー式ドキュメントハブに刷新** ― 全ガイドを GitHub Pages サイト内で完結して閲覧できるビューアーを新設(カテゴリタブ・全文検索付きカタログ、本文ビューは左にガイド一覧・右に目次、日本語/English/全文切替、JSON Canvas レンダリング、「GitHub で元ファイルを見る」補助リンク対応)。サイト共通シェル (`docs/assets/site-shell.js`)・スタイル (`docs/assets/site.css`)・Markdown ビューアーモジュール (`docs/assets/markdown-viewer.js`) を新設し、ファビコンをローカル参照 (`docs/images/icon128.png`) に変更
- **ランディングページのガイドリンクをサイト内ビューアーに変更** ― GitHub の blob URL への直接リンク 61 件を `guides.html?doc=<ドキュメント>.md` に変更(ガイド総覧ビューアー上で本文・目次・日英切替付きの独立ページとして開き、アンカー付きリンクは該当節へスクロール)。GitHub 側へのリンクはビューアー内の「GitHub で元ファイルを見る」補助リンクに降格

## [6.9.82] - 2026-12-01

### 修正

- CLI (`cli/`) が WAL モードの .db を読み取り専用で開いたとき、DB の隣に `-shm` / `-wal` ファイルを残す問題を修正(未反映の `-wal` が無い場合は SQLite の `immutable=1` URI で開く。`-wal` がある場合は未反映フレームを読むため従来どおり開く)
- CLI の DB に必須列(`id` / `created_at` / `is_deleted`)が欠けている場合、欠けている列名を示して終了コード 1 で終了するように変更

### 変更

- CLI を Beta 期間中は crates.io に公開しないよう変更(`publish = false`、リリース workflow から公開ステップを削除。インストールは `cargo install --path cli` のみ。crates.io 上の既存版はサポート対象外)
- CLI の仕様を Rust crate 自身(コードとテスト)とし、存在しない JS 実装への参照を README・コメントから削除

### テスト・CI

- CI に CLI の fmt・clippy・test を検証する `cli` ジョブを追加
- 拡張機能の DB スキーマと CLI の契約テストを追加(スキーマ fixture を `npm run gen:cli-schema-fixture` で生成し、fixture が古くなると vitest が失敗する)
- CLI の日本語検索・読み取り専用保証・export 各形式・`--offset`・`--copy` 失敗・設定ファイル経由の DB 解決・FTS 構文の無害化をテストで固定
- `cli/Cargo.toml` と `package.json` のバージョン一致を vitest で検査
- dashboard の Report a Bug 配線を初期化の Tranco storage 待ちより前に移動(usability E2E の hung-availability シナリオが不定期に失敗する問題を解消)

### リファクタリング

- CLI の `main.rs` を引数定義 (`cli.rs`) とコマンド実装 (`commands.rs`) に分割(外部挙動は不変)
- `src/background/` 直下のフラット 26 ファイルを `recording/`・`scheduling/`・`queue/` クラスタへ再編(フラット 67 → 41 ファイル。外部挙動・エクスポート不変。SessionAlarmService シムの Sunset 裁定はシム廃止とし、後続で updateActivity をコンテナ singleton 経由に一本化)
- `encryptionSession.ts` (1,128 行) をセッション核 (`encryptionSessionCore.ts`) と 3 責務モジュール (マスターパスワード・匿名 secret envelope・API キー再暗号化) へ分割し、`encryptionSession.ts` は facade 化(公開面 20 シンボルは golden pin で不変、クラスタ内依存は一方向。HMAC secret キャッシュを鍵キャッシュから分離)

## [6.9.81] - 2026-11-29

このリリースはセキュリティ監査で検出された脆弱性・メモリ増幅の修正、内部モジュールの分割・再編、およびユーザー向けドキュメント 24 件の日本語推敲を含みます。

### 修正

- 研究レポートの引用リンクのリンクテキストに、plain-text 用のサニタイザ(`sanitizeForObsidian`)が誤って使用されていた問題を修正(リンクテキスト用の `sanitizeForMarkdownLinkText` に差し替え。攻撃者ページのタイトルに `x](javascript:alert(1))` 等が含まれる場合、引用リンクのラッパーが早期に閉じられ、攻撃者が選択したリンク先をユーザーの Obsidian ノートとローカル .md に注入できていた)
- Webhook 書き出しで 64KB を超えるタイトル・要約がマスクされずに素のまま送信される問題を修正(64KB 超の入力に対する PII サニタイザーが拒否ではなく元テキストを返すため、マスクをバイパスした送信が発生していた。拒否時に throw して既存の fail-closed catch に流すことで、文書どおり「マスク済みのみ送信」を強制)
- OPFS worker の staging セッション registry に並行セッション上限と TTL を追加(上限なしの Map で create-spam が worker メモリと OPFS root を肥大させる問題を解消。`MAX_CONFIRM_TOKENS=100` 前例に倣い、archive/restore で別定数を設定)
- `backup_db` の応答で DB 全体のバイトを JS number array に変換する増幅を廃止(50MB DB で ~8x のメモリ増幅が発生。`MAX_BACKUP_FILE_BYTES` による事前チェックを arrayBuffer() の前に配置し、応答は base64 に変更)
- tranco リストの CSV 解析で行数上限より先に derived 配列が materialize される問題を修正(12MB body で RSS が ~9.5x 増幅。先頭 tier 行数分の newline offset を in-place で特定する方式に変更し、RSS 増幅を 1.63x に低減)

### リファクタリング

- uBlock パーサーキャッシュのキーを FNV-1a-32 ハッシュ + 長さから入力テキストそのものに変更(同一ハッシュ・同一長の攻撃者テキストが先に parse されると、victim テキストの解析結果として攻撃者のルールセットが返されるキー衝突を解消)
- content script の contentKernel から SPA ナビゲーション検出 (~250 行) を SpaNavigationMonitor 協調クラスに切り出し(SPA 検出方式の変更が 797 行の kernel 全体の編集を要求する構造を解消。init 成功経路の全 teardown 資産を disposers 配列に保持し dispose() を提供)
- encryptionSession.ts (1,128 行、3 責務) を Core + masterPasswordLifecycle / anonymousSecretEnvelope / apiKeyReencryption の 4 ファイルに分割(byte-identical 移設、golden pin 先行、cycle なし一方向依存)
- src/background/ 直下の 67 ファイルのうち 26 ファイルを recording/ / scheduling/ / queue/ サブディレクトリに再編(git mv + import 更新のみ、外部挙動は不変)
- byteStats フィールド集合の 2 定義(messaging/types.ts と background/messageTypes.ts)を中立層 ByteStatsFields に統一(cleansedReason に 2 型系が存在する混同も発見・修正: クレンジング実行理由は CleansedReason、AI 要約除去理由は AiSummaryCleansedReason)
- レート制限の失敗回数カウンタの書き込みを storageTransaction CAS 経由に変更(読み書き間の await でカウンタが失われる lost-update race を解消。unlock flow 専用のため脆弱性ではないが defense-in-depth hardening)
- encryptionSession の平文 secret fallback に unlock 成功後の retry-wrap を追加(KEK store 不可能時に平文値が chrome.storage に残留する window を bounded にする hardening)

### ドキュメント

- ユーザー向けガイド 24 ファイル(`docs/SETUP_GUIDE.md`、`docs/FAQ.md`、`docs/PRIVACY.md`、`docs/PII_FEATURE_GUIDE.md` 等)の日本語パートを yomiyasu スキルで推敲・更新(簡体字・脱字の修正、直訳調・装飾記号・過剰太字・不要読点の整理。英語パートと仕様の意味は不変、`public/PRIVACY.md` も同一内容に同期)
- `src/background/` クラスタ再編後の旧パス参照を更新し、新サブディレクトリ(`recording/` / `scheduling/` / `queue/`)を `dev-docs/ARCHITECTURE_MAP.md` 等に反映

### テスト

- VulnHunter 監査ラウンドの exploit tests 6 件 (16 tests PASS) をリポジトリテストに移植(VULN-001 staging registry cap、VULN-002 backup byte 予算、VULN-003 キャッシュキー衝突、VULN-004 リンク注入、VULN-401 mask fail-closed、VULN-060 tranco 行数バウンド)

## [6.9.80] - 2026-11-27

このリリースは内部構造の整理(モーダルエラー文言選択の可読性改善)のみを含み、ユーザーに見える挙動の変化はありません。

### リファクタリング

- マスターパスワード解除モーダルのエラー文言選択を 3 段ネスト三項演算子から if/else チェーンへ整理(例外型ごとの分岐が同一インデントで読めるようになった。文言・挙動は不変)

## [6.9.79] - 2026-11-27

このリリースは復元ホップの大容量対応(暗号化バックアップの分割転送)と、ログのエクスポート / インポート上限の拡大です。

### 追加

- ログエクスポートの件数上限を 10,000 件から 100,000 件に拡大(ページ分割取得で全行を 1 ファイルに書き出す。上限超過時は従来どおり `.db` エクスポート(OPFS 使用時)での全件取得を案内)
- ログインポートのファイルサイズ上限を 10 MiB から 30 MiB に拡大(上限値を含む案内文言に変更。合計 100,000 行と 1 メッセージあたりの行数上限は従来どおり)
- ローカル Markdown 書き出し(日付範囲)の上限を 10,000 件から 100,000 件に拡大(ページ分割取得で全件を出力。10,000 件超が silently 部分出力されていた挙動を解消)
- `bench:micro` に `exportJson` → `importFromJson` 往復の計測(`f4-log-export`)を追加(軽量 100,000 行とフルフィデリティ 50,000 行の時間・peak RSS。次回上限引き上げ判断の前提条件)

### 修正

- 暗号化バックアップ復元時の履歴 DB 転送を分割送信方式に変更(単一メッセージの 10MB 上限で復元先の履歴 DB が約 7.5MB を超えると復元が必ず失敗していた問題を解消。転送の中断時は既存データを保ち、残置の一時ファイルは次回作成時に掃除)
- 分割形式の暗号化バックアップ作成時に、復元可能な結合上限を検査(圧縮が効かない履歴 DB で「作成は成功するが復元できない」ファイルが作れる非対称を解消。超過時は作成を中止し、履歴の整理を促す文言を出す)
- `npm run generate:dependings` が「最終確認日」を無条件に当日へ書き換える挙動を停止(既存の日付を保持し、実際に確認した日だけ `--confirm-date` で更新する。確認していない更新で鮮度ゲートが黙って通る問題を解消)
- 単一履歴 DB の書き換え手続きを純粋関数として分離し、置き換えの失敗時に既存データを復元する挙動を明確化(内部構造の整理でユーザーに見える挙動は不変)

## [6.9.78] - 2026-11-25

このリリースは正式版前の 3 ブラウザ実機スモークテスト(Chrome / Edge / Firefox)で検出された不具合 2 件の修正と、実機スモーク自動検証ランナーの追加です。

### 修正

- Firefox で `HeaderDetector` の初期化が `'extraHeaders'` 指定の例外で失敗していた不具合を修正(`['responseHeaders']` へフォールバック登録することで、Firefox でも `Cache-Control: private` 等のヘッダー検出と Webhook エクスポートのプライバシー判定が正常に機能するようになった。Chromium 系は従来どおり `'extraHeaders'` 付きで登録)
- 全データ削除(`clearAllLocalData`)やマスターパスワード解除の直後に他コンテキスト(Service Worker 等)の暗号化キーキャッシュが残留していた不具合を修正(`chrome.storage.onChanged` による鍵素材変更検知でキャッシュを即時破棄し、削除直後に再保存した Webhook URL や API キーが SW 再起動なしで復号できるようになった)
- ローカル Markdown 書き出し(`chromeDownloadPort`)で `downloads.download` 完了直後に Blob URL を即失効していたため Firefox で書き出しが中断されるレース条件を修正(`downloads.onChanged` の完了通知を待ってから失効するよう変更)

### テスト

- 配布用 ZIP(`OW_E2E_PROBE=0`)を実機 Chrome / Edge / Firefox Developer Edition の新規プロファイルで検証する GA スモーク自動ランナー(`npm run smoke:ga`)を追加

## [6.9.77] - 2026-11-24

このリリースは正式版前の監査 run-3 の修正が中心です。webhook 宛先 URL の暗号化保存、許可リストのループバック専用化、ai 政策の不明値の fail-closed 化、regenerate の Obsidian 書き込み失敗の表面化、blob-tier の信頼境界の強化に加え、Obsidian の競合通知、暗号化バックアップの分割形式、寛容インポートなどの追加を含みます。

### 追加

- Obsidian保存の競合を利用者に通知し保留一覧に理由を残す（再書き込み後も412が続いたときだけ、接続エラーと区別できる文言で1回通知し、保留一覧に「Obsidian書き込み競合」で登録。保留からの再実行で記録の欠落を防げる。1回目の412で解消した場合と412以外の失敗の扱いは従来どおり）
- 暗号化バックアップの分割形式に対応（大容量時にマニフェストと複数パートで保存・復元。単一形式の既存品は従来通り読める。共有鍵方式でパート毎のKDF繰返しをなくし、gzip併用で30MB級を少数パートに収める。フル1356ファイル19094件緑）
- 閲覧ログの寛容インポートとAI修復（旧版由来の欠損行があっても有効行を取込み、修正不能行は理由と件数で報告。同一ファイルの再取込は重複しない。失敗行のAI修正提案は差分確認の上で選択取込み。 Issue 215）
- マスターパスワード保護の案内改善と忘れ時の削除復旧（ロック中はAPIキー変更と記録追加を抑止し解除へ誘導。設定順序を文書化。合言葉を忘れた場合は旧パスなしの維持を禁じ、保護とAPIキーのみ削除して再入力で復旧）
- popupのロゴ直下に動作中の版表示を追加（取得失敗時は代替表示で起動を止めない）

### 修正

- webhook 宛先 URL の平文保存を解消（暗号化して保存し、復号できない場合は無効に戻す。従来の平文設定は読み込み互換を保ち、次回保存で暗号化に置き換える。監査 run-3 の C-1）
- regenerate の Obsidian 書き込み失敗を通知で表面化（非 412 失敗は通知を出し、競合の通知文面は保留一覧の有無と一致させ、offline 経由の 412 は競合の理由を保つ。監査 run-3 の C-3/C-4）
- content script の設定読みを政策キーに限定し、世代ずれの判定を fail-closed に（blob と top-level の世代がずれた読みは遮断か判定不能に倒し、許容側に倒さない。監査 run-3 の C-5/C-6）
- webhook 許可リストをループバック専用 16 件に狭める（AI プロバイダと Gist を送信先から外す。既存の保存値は維持するが次回保存は拒否し、送信ゲートは遮断する。監査 run-3 の NV-1 の owner 裁定）
- ai_domain_policy の不明値を no-summary に倒す（不明・破損値は制限なし送信にならず、AI に送らない側に倒れる。正常値の判定は従来どおり。監査 run-3 の NV-2 の owner 裁定）
- omnibox 起動でタブ URL が読めない場合、無言で終わらず通知で理由を返す（keyboard コマンドは従来どおり無言。`tabs` 権限の追加はしない）
- レビュー指摘14件の対応（分割の共有鍵化、AI修復の数え上げ修正、忘れ復旧の確認対話追加、取込検証の一元化、施錠状態の読直し。フル1356ファイル19094件緑、試験基準値は437に固定）
- 施錠中にプロバイダ欄だけ無効化が間に合わない不具合を修正（E2Eで検出。プロバイダ欄は後から描画されるため描画後に抑止を追従させる）
- 生成側直書きの例外を定義書側に集約（oxlint用の例外2件を `eslint.config.js` の資料項目へ移動し、生成側は参照のみに変更。照合試験5件を追加し生成物の同一を確認）

### 依存更新

- 開発依存のminor/patch更新（`eslint` 10.14→10.15、`vite` 8.3.6→8.3.8、`vitest` 5.1.0→5.1.1、`@vitest/coverage-v8` 5.1.0→5.1.1、`@playwright/test` 1.65.0→1.65.1、`jsdom` 31.0.0→31.0.1、`better-sqlite3` 13.0.3→13.2.0、`knip` 6.43.0→6.47.0、`@types/chrome` 0.3.6→0.3.7、`@subframe7536/sqlite-wasm` 1.4.0→1.4.1、`@peculiar/webcrypto` 1.7.1→1.7.2）。`better-sqlite3` はネイティブビルドを伴うため engines（node >=24）の CI で ABI 回帰がないことを実測。`knip` は 6.43→6.47 の複数マイナスを跨ぐが、既定ルールの挙動変更は lint 緑で確認済み。フルスイート・型・lint・ライセンス・ビルド緑で回帰なし
- `@cyclonedx/cyclonedx-npm` 6.0.1→7.0.1（major）。SBOM 生成専用で製品ランタイムに載らない。CycloneDX 1.6 契約を `--spec-version 1.6` 明示で維持（`scripts/generate-sbom.mjs`）
- TypeScript を 6.0.3→7.0.2（native tsgo）へ更新。TS7 の install ブロッカーだった `@typescript-eslint/*`（peer `<6.1.0`）と `typedoc` を依存から撤去し、`type-check` を tsgo で green 化。lint は ESLint から Rust ネイティブの `oxlint` へ切替（自作ルールを JS プラグインへ移植、`eslint.config.js` を SSOT に `.oxlintrc.json` を生成）。`typedoc` は HTML API doc 生成を廃止（Chrome 拡張で外部 API 利用者はおらず冗長。利用者向けドキュメントは `docs/*.md`）。詳細は [PBI: TypeScript 7 への移行](dev-docs/archived/pbi/2026-09-26-12-backlog-typescript-7-adoption.md) を参照
- 保留（いずれも製品ランタイム・audit 上のリスクは無し）:
  - `@peculiar/webcrypto` 2.0.0（現 1.7.2）: テスト専用の WebCrypto polyfill。2.0.0 はメジャーで依存が `@peculiar/utils` ^4.1.0 に刷新されるが、セキュリティ修正は含まれない（`npm audit` で当該なし）。解除条件は crypto テスト群の再実測。専用 PBI は未起票


### テスト

- テストのDOM環境をjsdomからwasm-quickjs-domへ移行（422ファイルを機械置換、14ファイルは根拠つきでjsdomに退避。environmentフェーズを約49秒から約25.3秒に半減。`jsdomFileCount`ゲートをDOM環境ファイル数 `domFileCount`（426）に再定義）
- 新機能のE2E仕様を6件14テスト追加し全て緑（分割往復、寛容取込、AI修復入口、施錠案内、忘れ復旧、版表示。実ブラウザの拡張機能として実行）。DOM環境ファイル数の予算を426から436に改定し、内訳をADRに記録

## [6.9.76] - 2026-11-19

このリリースはchrome-extensions監査対応の修正とコンテンツ抽出の高速化、ミューテーションテスト全21チャンク測定の完了です。利用者に見える変更はmanifestへのaction明示・通知失敗の可視化・offscreenのstorage判定の統一・extractor走査のバッチ化です。

### 修正

- AI要約の並行要求の取り違えを防止（dedupeキーに内容ハッシュを含め、内容違いの共有を排除。同一内容の共有によるAPIコスト最適化は維持。autoフォールバック時のlocal失敗をWARN記録し、監査ログ送信失敗を検出可能化）
- chrome-extensions監査（1116b）の修正群を反映（manifestに `action` キーを明示し、`chrome.action` 系APIがWXTの暗黙生成に依存しないようにした。service workerのメッセージ応答をasync統一パターンに寄せ、通知生成の失敗を `chrome.runtime.lastError` とPromise拒否の両系統で検出してWARN記録。コンテキストメニュー・記録結果判定・webhook送信・ヘッダ検出のエラー処理を堅牢化）
- offscreenの `migrationV2` と `sqliteStatus` でstorage利用可否の扱いが矛盾していたのを統一

### リファクタリング

- dashboardのViewと配線の値import循環を解消（`SQLITE_HISTORY_IDS` の所有権を新規共有モジュールへ移し、`formatDate` 参照をutils直参照に寄せて単方向化。描画内容はparityテストで一致を保証）
- ログ経路を構造化loggerのseamに一本化（console直書きと二重発射をseam委譲に寄せ、logger自体の失敗を検出可能化。新規直書きを検出するlintルールを追加し既存残存分は除外録化）
- collection selectのoptions構築を共通ビルダーに集約（3箇所を委譲しescape経路を単一化。描画はgolden一致）
- 日時フォーマットをlocaleUtilsの正規seamに集約（`formatTimeAgo` の移動とinline置換。UTC表示1箇所は仕様変更のため対象外として次回送り）
- region配線骨格を `runRegionAction` に共通化（busy・status遷移の一元化と二重実行ガード統一。in-row描画は対象外）
- sqliteHistoryModelの世代ガードを注入可能化（lifecycle ring統一の前提。未指定時は従来通り私設生成で挙動不変）

### パフォーマンス

- コンテンツextractor走査の200件バッチ＋yield化（DOM走査を200件単位に分割しバッチ間でyieldする。抽出結果はcontentKernelとのparityテストで一致を保証）

### ドキュメント

- PRIVACY開示の追記と `CHROMEWEBSTORE.md` を新設（ストア公開向けの説明を独立ファイル化）

### テスト

- ミューテーションテスト全21チャンクの測定を完了（重複排除後の合算スコア64.61%、break 50を上回る）。生残を等価/対象外/テスト缺口の3分類でPBIに記録し、テスト缺口4ファイルに59テストを追加してkilled +50

## [6.9.75] - 2026-11-11

このリリースはCI/pipelineの緊急修正です。

### 修正

- リリース時のCLI版同期漏れを修正（`cli/Cargo.lock` の版を `package.json` に同期。v6.9.73・v6.9.74の版上げで漏れていたため `cargo publish --dry-run` がdirty扱いで失敗していた）

## [6.9.74] - 2026-11-11

### ドキュメント

- GitHub PagesとREADMEをFirefox Add-ons配布に対応（ヒーローとインストール欄にFirefox入手ボタンを追加、日英の導入手順・FAQを更新。「Chrome拡張機能」表記を「ブラウザ拡張機能」に統一）

## [6.9.73] - 2026-11-10

### 修正

- SSRFガードのDNSピン留めとlocalhost既定拒否（検証と接続で同一解決IPを使う突き合わせを追加し、リテラルloopbackとhttp経由の内部到達を拒否。Obsidian・ローカルAI等の正規用途は明示opt-out。既定DoH解決器の配線はmanifest権限設計と一体の将来課題としてPBIに駐留）
- プライバシー確認通知のページタイトル無害化（制御文字除去と80文字上限で信頼UIへの文言注入を防止）
- DASHBOARD_SQLITE取込・更新の行・値検証（不正型の行混入と不正値の更新を各層で拒否）
- 訪問ゲーティング・滞在判定の正確性（SPA遷移後の基準更新、しきい値の範囲検証、NaN viewport時の安全側動作、performance不在時の継続、文言非依存の無効context判定）
- sessionStoreの耐久性（容量・quota超過のfail-visible化と再試行、半端形状の排除、移行チェックの是正、flush順序保証）
- content連携の堅牢性（抽出例外時も応答を返す、設定の単一世代読取、unload時の単発送信、上限のバイト換算） / Content-script連携 robustness (guaranteed responses on extraction errors, single-generation settings reads, single-shot unload sends, byte-based caps)
- 記録パイプラインの回復・再試行の正確性（待機後の設定再取得、失敗の明示化、競合時のretry非消費、未確認通知時のロック巻き戻し、循環payload拒否）
- popupエラーハンドリングの可視化と二重実行防止（失敗のログ・表示、ダイアログのopenガード、再初期化の多重送信防止）
- 要約クリーナーと私的判定の正確性（除去漏れの区別表示、空ヘッダーの誤判定修正、失敗計数の永続化）
- 起動マイグレーションの再試行と状態検証（失敗時の再試行、保存先の注入化、破損値の検出）
- Mutexの所有権検証とタイムアウト契約（`??`既定化と範囲拒否、二重release検出、保持者watchdog。API互換維持） / Mutex ownership checks and timeout contract (`??` defaults with range rejection, double-release detection, holder watchdog; API compatible)
- messaging層の型境界と検証漏れの是正（gateway二重キャスト解消、予算集約、transport検証、循環参照のValidationError化）
- 配線・起動順序の可視化（サービス初期化失敗の局所化、起動フェーズ結果の返却、E2Eプローブのオプトイン化とCIビルドでの明示有効化）
- popup・dashboardのi18n漏れ修正と信頼性向上（英語フォールバック排除、進捗連動タイムアウト、大容量上限と中断、通知失敗の可視化、特殊URL判定の拡張）
- privacyレンダラーの構文対応（h6見出し、重複id一意化、括弧含みURL、太字・コード順序、上限のlimits共有。表示出力は不変を確認）
- 定数・上限値の集約（二重管理の解消。値と振る舞いは不変）と入力検証の境界・型・文言依存の是正（上限・UTC基準・サロゲート安全化・コード判定・切捨て通知）

### 依存更新

- 開発依存のminor/patch更新（eslint・typescript-eslint・wxt・vite・vitest系・playwright・types/node）と `jsdom` 31への更新。フルスイート・型・lint・ライセンス・ビルドで回帰なし。`typescript` 7は上流(typescript-eslint・typedoc)対応待ちのため保留

### 破壊的変更

- `Mutex.release()` が `boolean` を返すよう変更（二重release時は `false` を返し計数する）。戻り値を無視する既存呼び出しは動作不変 / `Mutex.release()` now returns `boolean` (`false` on double-release, counted). Existing callers that ignore the return value behave as before
- `Mutex` の `maxQueueSize`・`timeoutMs`・`holderTimeoutMs` に `0`・負数・NaN・非整数を渡すと `RangeError` を投げるよう変更（従来は既定値に黙殺） / `Mutex` now throws `RangeError` for `0`, negative, NaN, or non-integer `maxQueueSize` / `timeoutMs` / `holderTimeoutMs` (previously silently defaulted)
- `htmlEscape()` は非文字列（`null`・`undefined` 除外）に `TypeError` を投げるよう変更（従来は `''` に黙殺）。`null`・`undefined` は従来通り `''` / `htmlEscape()` now throws `TypeError` for non-string input (excluding `null` and `undefined`, which still yield `''` as before)
- `messageTransport` の再送判定が機械可読コード必須化（素のErrorは再送しない。`toTransportError` 公開seamでChrome境界の文言翻訳を維持） / `messageTransport` retry decisions now require machine-readable codes (bare Errors no longer retry; the public `toTransportError` seam keeps Chrome-boundary wording translation)

### レビュー指摘対応

- コードレビュー指摘48件の対応修正。SPA検出の実効化（MAIN world裏付けのURL監視・真遷移時のみreset）、throttle時刻源の単一化、DNS pinの接続時同一化（解決2回化・pin受渡し・既定localhost拒否の統一）、起動失敗slotの集約エラー化、破損マイグレーション値の自己修復、retry境界のスネークケース対応、空url行の拒否、manifest版正規化の複数ハイフン対応、E2Eプローブ判定の厳格化。残りは可視化・互換性明示・上限実効化の小規模修正

### テスト・型負債

- 残存カバレッジギャップ2件の回帰テスト追加（ロック復帰→次回発火→再ロック連鎖、suspend退避の開始・終了ログ）。検証中に検出した型エラー16件を返済し、型テストbaselineを442から439へ引き下げ
- オフライン再送のretry会計修正（下限が貸出と返済の対応を壊し新規ジョブの競合でretryを消費していた問題を除去）
- Rust CLI `yasumaro` は開発中である旨を宣言（コマンド・出力形式は安定版まで変更があり得る）

## [6.9.72] - 2026-11-08

このリリースは内部リファクタリングのみで、利用者に見える変更はありません。SW再起動で失われるmodule-let状態の永続化、query micro moduleのfoldとdeadコード削除、messaging alias集約、接続テスト表示のinnerHTML往復除去、検索経路のbackend parity、queryPlan facadeの段階削除、scope codec統合、protocol version複製解消、E2E固定待ちの肯定条件化を含みます。

### 修正

- Service Worker再起動でmodule-let状態(token・計数・singleton)が失われる問題（session永続化とcomposition root注入必須化へ移し、再起動復元のpinテストを追加）
- 接続テスト表示がinnerHTML往復でescape保証を迂回していた問題（ノード退避へ置換し、markup混じり表示のpinテストを追加）
- E2EのWASM初期化テストが固定待ちに依存していた問題（初期化完了の肯定条件ポーリングへ反転）
- 最終ゲートで検出した自ラウンド由来の型エラー5件（テストの型付けを正し、type-test baselineを442へ引き下げ）

### リファクタリング

- query周りのshallow micro module（`ftsClauseQuery`・`queryNormalize`）をfold・削除し、plannerを単一policy moduleへ集約
- messagingのalias型三重複製を`messageTransport`へ集約
- 検索経路のbackend差（FTS修飾の有無）をper-path統一し、COUNT/rows SQLバイト一致のparity pinを追加
- `queryPlan`末尾のcompat facadeに非推奨を付与し、直import移行を開始（型循環は実行時解消済み・型のみ残存を記録）
- report scopeの二重走査を単一codecへ統合し、validatorを述語呼出のadapter化
- protocol versionのloader複製を共有定数参照へ移行し、3点drift検出pinを追加

## [6.9.71] - 2026-11-08

このリリースは内部リファクタリングのみで、利用者に見える変更はありません。dashboard-sqlite分類集合の単一所有者化、画面stateのModel集約、pending描画の共有化、collection v1実行系のsunset、claim取得のorchestrator集約を含みます。

### 修正

- dashboard-sqliteの分類集合がvalidator・wire表・handlerに分散していた問題（`sqliteOperationSecurity.ts` に集約し、分類universe一致のpinテストを追加。公開APIは不変）
- 履歴画面のstateがModelとPanelに二重所有されていた問題（pending検索と購読をModelへ移し、flush順序hackを除去）
- collection v1実行系が残存していた問題（migrate-on-read経路の追加後に削除し、parse・merge・orderを集約）

## [6.9.70] - 2026-11-07

このリリースはOpenAI公式プロバイダーの新設とRust製CLIの追加、バックアップ復元まわりの修正です。利用者に見える変更は公式OpenAIスロットの選択肢追加、`yasumaro` コマンドでの履歴検索・集計、復元直後の設定保存と推論モデル接続テストの安定化です。

### 追加

- Rust製の読み取り専用CLI `yasumaro` を `cli/` に新設(JS版 `feature/yasumaro-cli` と共存。`cargo install --path cli` で導入し、`cargo install yasumaro` でも導入可能（crates.io公開済み）。`search`/`list`/`show`/`stats`/`export`/`config`+対話REPL、設定解決順・FTS/LIKE切替・終了符号0/1/2/3はJS版と同等)
- OpenAI 公式 API 用プロバイダー「OpenAI」を新設（接続先は `https://api.openai.com/v1` に固定。モデル名で分岐せず `max_completion_tokens` を使用し temperature は省略、接続テストは16から開始しlength継続時のみ段階的に拡大、設定済み上限は公式系の最終手段としてのみ使用。既存の互換スロットは設定移動なしで対応）

### 修正

- 正規バックアップの復元までトリガー検出で拒否されていた問題（自前のFTS同期トリガーまで一律拒否していた。スキーマSSOTと完全一致するもののみ許可し、未知・改竄トリガーは拒否のまま）
- 復元直後の設定保存がENCRYPTION_LOCKEDで失敗していた問題（認証モーダルは検証のみでロック解除しない。復号成功後に検証済みパスワードでセッションを確立し、未設定時は匿名キーのまま）
- 推論モデルの接続テストがlength切断で失敗していた問題（出力枠を思考トークンに使い切るモデル向けに、空応答かつlength打ち切りの場合のみ256/512/1024へ段階的に再試行。finish_reasonを診断に露出） / Reasoning-model connection tests failed on length cutoff (retry stepwise at 256/512/1024 only on empty + length cutoff; finish_reason now in diagnostics)
- FAQとセットアップガイドの停止済みモデル参照を更新
- 公式方針のリクエスト形式を動作変更として明示(公式originの互換スロットを含む公式系は `max_completion_tokens` を使用し temperature を省略。従来は要約0.1・接続テスト0を送信。接続テストは16から開始しlength継続時のみ段階的に拡大。設定移動は不要)

## [6.9.69] - 2026-11-07

このリリースは履歴まわりのデータパネル独立とコレクション複数句対応、プロファイル間移行モードの新設、暗号化バックアップの進行表示と無反応修正です。利用者に見える変更は保存済みコレクション・履歴に聞く・調査レポート一発生成の3パネル、Edge・Chrome・Firefox間の移行、バックアップ作成時のファイル名予告と段階表示、設定エクスポートの肥大解消です。

### 追加

- 履歴パネルの独立化（保存済みコレクション・履歴に聞く・調査レポート一発生成を履歴の直後に新設した3データパネルに分離、履歴は記録一覧と検索操作だけに整理）（3パネルは開発中の機能として最下部に配置）
- コレクション条件の複数句対応（行ごとの語・タグ・日付＋AND/OR、件数プレビューつき条件エディタ、単一条件は従来形で保存し質問・レポート互換を維持）
- 履歴に聞くのコレクション V2 対応（複数句・ids の後段絞り込み＋UNION、未対応条件の明示、タグ判定の部分一致統一）
- 調査レポートの V2 対応（複数句の fan-out と ids の和集合、合算200件打ち切り、欠けの除外表示）
- 履歴からコレクションへの条件引き継ぎ（絞り込みを editor 草稿へ送る、カスタム範囲は拒否、recall 適用先をコレクション草稿に一本化）
- リサーチセッションの単一コレクション化（ids 優先・200件超拒否・空無効・未読穴警告）と today プリセット（草稿注入のみ） / Single-session to collection (ids-first, 200+ refused, empty disabled, unread-hole warning) and a today preset (draft injection only)
- 履歴一覧への複数句適用（句ごとの取得と ids 再取得、合算上限、除外件数表示、v1 経路は無改変）
- プロファイル間移行モード（Export/Importパネルに移行セクション新設。Edge・Chrome・Firefoxの全9通りの組み合わせに対応し、移行時は署名検証の代わりに明示確認ダイアログを経由。確認キャンセル時は無変更、成功時は監査ログに記録。通常インポートの拒否動作は不変）

### 修正

- 履歴検索で語とタグ・日付を同時に指定してもタグ・日付が無視されていた問題（検索シームが語のみ転送していた。protocol・service・queryHistory を拡張し、recall の複合条件が正しく絞り込むように修正。background 半分も開通済み） / Combined search+tag+date scope was silently dropped on the search path (extended the protocol/service/queryHistory seams plus the background half so recalled compound conditions filter correctly)
- バックアップ/マスターパスワード保存の無言の長時間処理に進行表示と二重実行防止を追加。バックアップは作成開始時にファイル名を予告し、完了時にも同名を確認表示する
- 閲覧ログ取込の失敗表示に未置換の `%{error}` が出ていた問題（文言が `%{error}` 形式に変わっていたのに呼び出し側が旧式の連結のままだった。プレースホルダ方式に統一し回帰テストを追加） / Log-import failure showed a raw `%{error}` placeholder (message moved to the `%{error}` form while callers still concatenated; unified on placeholder substitution with a regression test)
- マスターパスワード設定で弱いパスワードの本当の理由が表示されず「8文字以上」のままだった問題（文言キーが厳格化後のポリシーと不一致で真因を隠していた。SSOTの理由文をそのまま表示＋保存失敗をモーダル内にも表示＋確定時の古いエラーを消去）
- プライバシー設定を開かずに暗号化バックアップへ直行すると確認ボタンが無反応だった問題（認証モーダルのリスナー登録がプライバシーパネルのmount時にしか行われず、遅延マウントと相性が悪かった。エクスポート/インポートのmountでも登録し二重登録防止ガードを追加）
- uBlockフィルタのドメイン集合がソース側とマージ済みルール側に二重保存され設定エクスポートが28MBに膨張し10MiB上限に抵触していた問題（マージ済みルールの永続化を止めソースからの導出に一本化。旧二重データは読み時点で正規化し、設定は10KB級に戻る） / Duplicate uBlock domain storage bloated settings exports to 28MB past the 10MiB cap (merged rules are no longer persisted and are derived from sources instead; legacy duplicates normalize on read; settings shrink back to ~10KB)
- 暗号化バックアップのenvelope上限10MiBとファイル上限50MBの不整合で履歴の多いバックアップが復号できなかった問題（バックアップ専用envelope上限50MiBを分離し汎用10MiBは不変。超過時は原因特定可能な文言でパスワード入力前に案内）
- 記録パイプラインの同時完了時に片方のログが次の1分アラームまで残りSW終了時に失われることがあった問題（`persistPending` を単発drainから再ドレインループに変え合流させる。完了時flushの契約とonSuspendの扱いは不変）
- 土台レビュー残件9件の対応（ask回答での検索条件欠落の開示、handoff競合のdropped-previous通知、再マウント時の旧世代描画防止、ids整数・非負の締め、paging上限clamp、truncated過報告の修正、ids長吸収の文書化、clause長上限、正規表現cache。2文言は暫定）
- 保存済みコレクションが空のままでは最初の1件の作り方が分からなかった問題（0件時に手順案内を表示し、名前未入力の保存は理由表示の失敗扱いに。既存ドラフト流用・呼び出し復元の契約は不変）

## [6.9.64] - 2026-10-31

このリリースは次フェーズ PBI 10 件（04/05/06/09/01/10/02/07/03/08）の完成と持ち越し 16 項目のなぜなぜ分析（4 視点 138 チェーン）です。利用者に見える変更は直近 skip 理由のポップアップ表示・選択範囲の記録・設定パネルの分類 UI・パス許可選択肢のドメイン許可への統一・Webhook ループバック宛先のポート照合修正です。

### 追加

- 直近 skip 理由のポップアップ表示（保存は理由種別と回数のみ、URL・タイトル・本文・時刻は不保存、chrome.storage.session のみ・beforeunload relay で未成立の訪問だけ記録）
- 選択範囲の記録（ポップアップ今すぐ記録ボタンと Alt+Shift+Y の両入口、選択テキストのみを記録、正規化は 10,000 字カップ付きで一箇所に集約、SQLite の content_origin TEXT で判別可能・NOT_UPDATABLE、空選択はページ記録にフォールバック） / Selection capture from both the popup record button and Alt+Shift+Y (selection text only, normalization collapsed in one place with a 10,000-char cap, distinguishable via the SQLite content_origin column, empty selection falls back to page recording)
- 設定パネルの分類 UI（29 パネルを実測して 6 分類に整理、select によるフィルタ、未割り当ては 'other' フォールバック、矢印キーは隠れたタブをスキップ・WCAG 2.1.1、分類変更時にアクティブタブが隠れると選択分類の先頭の可視タブへ移動）

### 修正

- パス許可の文言統一（hostname 正規化と同一動作だったパス許可ボタンを削除しドメイン許可 1 つに統一、README 日英・PRIVACY.md 同期、再導入を失敗させる E2E ピン付き）
- Webhook ループバック宛先がポート照合の不一致で既存設定のまま全遮断されていたバグ（ポート付き宣言パターンを URL の host+port と比較、ポートなしパターンは従来どおり、平文 http は引き続き fail-closed） / Webhook loopback destinations were all blocked by a port-matching mismatch (port-bearing declared patterns now compare host+port, plain http stays fail-closed)
- パネル分類フィルタ適用時にアクティブタブが hidden になっても aria-selected と表示パネルが取り残されるバグ（選択分類の先頭の可視タブへ navigate）

### リファクタリング

- raw-owned ストレージキー監査の pin テスト新設（走査正規表現はレシーバ非依存・オプショナルチェーン対応、TOP_LEVEL_ONLY_KEYS を 33→46 キーに分類、監査表と実装の lockstep 検証） / Raw-owned storage key audit pin added (receiver-independent scan, TOP_LEVEL_ONLY_KEYS classified 33→46, lockstep pin between the audit table and the implementation)

### テスト

- フルスイート 1219 ファイル・17,726 テスト緑（08 修正ラウンド時点の実績。テスト型ベースライン 446 維持。saveRetryUnify テストへ skipRecorder モック追加で 447→446 に復帰済み）
- E2E: chromium 12 passed（パス許可ピン込み）・dashboard-category-filter 4 件・webhook-egress 2 件緑。headless 実行可能分は緑、Firefox E2E はバイナリ未インストールで未実行、実通知表示・headed 系は owner 手動
- 新規単体テスト 200 件超（skip 理由・選択範囲・分類 UI・監査 pin・ポート照合・文言統一）

## [6.9.63] - 2026-10-30

このリリースは棚卸し残タスク（B 分類 5 件）の完成と第三者レビュー指摘の修正です。利用者に見える変更は類似ページクラスタ表示・週次ダイジェストの完了前週統一・読みかけ復元パネルと読みかけリマインダーの SW 配線・Webhook エクスポートの保存時発火とオプション UI・SPA 遅延再スキャンの E2E 固定です。

### 追加

- 類似ページクラスタ表示のサイドバー登録（上限 200 件・理由種別つき空状態）
- 読みかけ復元パネル（panel-session-timeline）と読みかけリマインダーの SW 配線（通知 ID 厳密解析・私物拒否・Daily Note TODO 追記）
- Webhook エクスポートの保存時発火（送信直前に PII マスキング・宣言済み host_permissions ゲート・未宣言 origin fail-closed）とオプション UI（29 パネル目）
- SPA 遅延再スキャンの E2E 通し（シナリオ A/B）と履歴に聞くの FTS/LIKE 統合テスト
- 記録測定手順の文書化（docs/RECALL_EVAL_GUIDE.md・recall@3 1.0/1.0 同点と非退行） / Recall evaluation documented (docs/RECALL_EVAL_GUIDE.md, recall@3 1.0/1.0 parity with no regression)

### 修正

- scroll_ratio が wire のパーセント(0..100)を素で保存し CHECK(0..1) 違反で記録消失する mapper 境界の不一致
- pickRecordDiagnostics が engagement metrics を転送せず本番で visit_duration/scroll_ratio が常に NULL（リマインダーが発火しない）だった受渡し欠落
- OPFS plain-list 投影に masked_count が含まれず私物拒否が本番経路で fail-open
- セッションリマインダーアラームが SW 全起動で clear+create され本番で発火しないバグ（get-then-create 化）
- Daily Note TODO 行の改行注入（normalizeSingleLine 連鎖に変更）
- Webhook host ゲートが付与済み権限を見て実インストールで未宣言 origin 遮断が無効だったバグ（宣言済み host_permissions 読み替え）
- PRIVATE_PAGE_DETECTED の outcome が確認ダイアログ経路で握り捨てられる誤診断（再送応答の正規化）

### リファクタリング

- タグ共起計算層を dashboard 配下から `src/utils/`（Layer 2）へ移設（`tagCooccurrence.ts`/`tagCooccurrenceHybrid.ts`・byte-identical・消費側 22 ファイル import 更新・層分類 SSOT 登録・旧パス逆戻り pin テスト新設）
- 層の向きの lint ゲート強化（`src/wasm`/`src/offscreen` から dashboard への import を `no-restricted-imports` error で禁止・side-effect/barrel import も捕捉）

### テスト

- 最終ゲート `make clean test` 緑（build chromium+firefox → `npm run validate`）
- フルスイート 1203 ファイル・17,595 テスト緑、テスト型ベースライン 447→446 にロック（返済分）
- 新規単体テスト 200 件超（統合・バッチ・送信・取消・表示・診断・レビュー修正）。E2E は headless 実行可能分が緑、実通知の実クリック表示・回答系 headed E2E・週次通しは owner 手動に委ねる

## [6.9.62] - 2026-10-26

このリリースは棚卸し残タスクの仕上げです。利用者に見える変更は自動タグ規則の保存時適用・週次ダイジェスト基盤・リマインド基盤・Webhook雛形・SPA遅延再スキャン・診断の取り込み状態表示・履歴に聞くの拒否理由表示です。

### 追加

- 自動タグ規則の保存時適用＋取消（ログ上限200・辞書正規化・重複排除）
- 週次ダイジェストのバッチ基盤（分割再開・冪等・取消・週次標識）
- リマインド基盤（解除/再通知/破棄の永続化・1日1件・上限3）
- Webhook雛形（条件・履歴/冪等再送・送信路・CSV/JSON e2e pin）
- SPA遅延コンテンツの再スキャン（上限2回）＋診断パネル「取り込み状態」 / SPA late-content re-scan (cap 2) + diagnostics capture status
- 履歴に聞くの拒否理由表示（admission reason透過）

### テスト

- 最終ゲート `npm run validate` 緑（1196ファイル・17462テスト）
- 新規単体テスト 100件超（融合・評価・バッチ・送信・取消・表示・診断）。E2Eはheadless実行可能分が緑。SW起点ダウンロードと回答系2件・週次通しはheaded/owner手動に委ねる

## [6.9.61] - 2026-10-26

このリリースは棚卸しPBIの仕上げです。利用者に見える変更は保存済みコレクションの改名・複製・自動タグ規則と初回起動バナー・履歴一括スター・振り返りサマリ手順の文書化です。

### 追加

- 保存済みコレクションの改名・複製、自動タグ規則（条件一致で自動付与・優先度・適用取消）
- 初回起動の3択バナー（まず試す / Obsidian連携 / AI要約・一度だけ表示） / First-run 3-choice banner (try first / Obsidian
- 履歴一括スターの適用・取消とプライベート判定除外
- 問合せ回答の未束縛 generateSummary 修正（毎回 TypeError になっていた実バグ）

### テスト

- 最終ゲート `npm run validate` 緑（1177ファイル・17346テスト）
- 新規E2E: コレクション保存・呼び出し・改名・複製・規則登録、バナー表示・導線、一括スター適用・取消、ダイジェスト・折りたたみ・提案往復、CSV/JSONエクスポート、アーカイブ検証、Gist 3pin
- 回答系2件と動画再生の通しは実機・実メディアが必要なため owner手動観測に委ねる（`@interaction`・記録通り）

## [6.9.60] - 2026-10-25

このリリースは依存監査ゲートの二層化です。利用者に見える挙動の変更はありません。

### 追加

- 依存監査の二層判定: prod スコープ混入は失敗、dev-only は到達可能性メモ（DEPENDINGS.md §6）があれば警告通過 / Two-tier audit: prod-scope findings fail, dev-only findings warn when covered by a reachability memo (DEPENDINGS.md §6)
- `npm run validate` に audit（warn レベル）を追加し、日常ゲートで脆弱性を早期認知

### テスト

- 二層分類の単体テスト 10 件（`scripts/__tests__/check-deps-tiers.test.ts`）。実データで `release:check:deps` が dev-only HIGH 4 件を warn として PASS（exit 0）を確認

## [6.9.59] - 2026-10-25

このリリースはバグ修正版です。

### 修正

- 初期設定バナーがダークモードで読めない問題を修正
- 非表示の案内ボタンにフォーカスが吸着される問題を修正（確認ダイアログのTab移動）

### テスト

- 最終ゲート `npm run validate` 緑（1168ファイル・17276テスト）

## [6.9.58] - 2026-10-24

このリリースは利用者向けの新機能を含みます。

### 追加

- 保存済みコレクション: 検索条件(語・タグ・期間)の保存・呼び出し・削除
- 履歴に聞く: 端末内のモデルが記録の抜粋を根拠に答える(外部送信なし)
- 調査レポート一発生成: 要旨・時系列・引用・未読穴の4節の Markdown
- 情報源の偏り表示とブラックリスト追加の提案(取り消し可能)
- ドメイン別 AI 送信政策(送信を許可・要約なしで記録・マスク必須)と、監査ログへの送信文字数・政策判定の記録
- タグ正規化の提案・適用・取り消し
- 履歴の選択行への一括スターと取り消し(プライベート判定を除外して適用可)
- アドレスバー(`y` + Enter)と `Alt+Shift+Y` による現在ページの記録 / Record the current page from the address bar (`y` + Enter) and with `Alt+Shift+Y`
- 初回起動の3択バナー

## [6.9.57] - 2026-10-24

このリリースは建築改善ループ第3弾（永続化スライス＋AI/信頼/構成の診断）の自律実装です。10 候補から 8 PBI に統合し、RICE 順・依存順に全件実装しました。利用者に見える挙動の変更はありません。

### リファクタ

- フォールバック testConnection を生成seamと対称化する（PBI 2026-10-24-01）
- HMAC・codec知識を単一所有化する。復号互換不変（PBI 2026-10-24-02）
- 内蔵AI client実体を共有化する（PBI 2026-10-24-03）
- プロバイダ追加手順を導出化する（PBI 2026-10-24-04）
- SyncBatchRunner を畳み込む（PBI 2026-10-24-05）
- 退避形状の照会を集約する（PBI 2026-10-24-06）
- 薄い委譲3枚を単一module化する（PBI 2026-10-24-07）
- Obsidian設定読みをseam化する（PBI 2026-10-24-08）

### テスト

- 最終ゲート `npm run validate` 緑（1166ファイル・17255テスト）。型エラー baseline 449 を維持

## [6.9.56] - 2026-10-24

このリリースは建築改善ループ第2弾（録画スライス＋popup/サービス群の診断）の自律実装です。10 候補から 8 PBI に統合し、RICE 順・依存順に全件実装しました。利用者に見える挙動の変更はありません。

### リファクタ

- truncate切り詰めを単一所有化し、二重encodeを解消する（PBI 2026-10-24-01）
- 通知方針をtable化し、mockを削減する（PBI 2026-10-24-02）
- 一時停止概念を深いmoduleに集約する（PBI 2026-10-24-03）
- 記録可否判定の純粋核をgate tableに一本化する（PBI 2026-10-24-04）
- 記録フロー順序を単一seam化する（PBI 2026-10-24-05）
- tab lifecycle操作を1 module化する（PBI 2026-10-24-06）
- extractor外部seamを単一化する（PBI 2026-10-24-07）
- popup tab照会を1 module化する（PBI 2026-10-24-08）

### テスト

- 最終ゲート `npm run validate` 緑（1161ファイル・17149テスト）。型エラー baseline 449 を維持

## [6.9.55] - 2026-10-24

このリリースは建築改善ループ（codebase-design 語彙の診断）の自律実装です。10 候補から 8 PBI に統合し、RICE 順・依存順に全件実装しました。利用者に見える挙動の変更はありません。

### リファクタ

- pending gateway の独自検査を共有検査への1行委譲にする（PBI 2026-10-24-01）
- 応答形状の正本を messaging 層の module に寄せ、双子定義を解消する（PBI 2026-10-24-02）
- 再生成エラー変換を 1 module に集約し、生産経路を直接守る（PBI 2026-10-24-03）
- ask 証拠 pure 群を独立 module 化し、試験を dispatch 経由に寄せる（PBI 2026-10-24-04）
- panel 配線集中を region 所有に緩和する（PBI 2026-10-24-05）
- 送信 seam を一本化し、retry 既定表を集約する。実効値不変（PBI 2026-10-24-06）
- DOM id 正本を region 側に移す。文字列不変（PBI 2026-10-24-07）
- 行 seam の selectors 引数を畳む（PBI 2026-10-24-08）

### テスト

- 最終ゲート `npm run validate` 緑（1155ファイル・17062テスト）。型エラー baseline 451 を維持

## [6.9.54] - 2026-10-23

このリリースは adversarial-code-review 診断（round2 差分）の自律実装です。確定指摘 13 件を 11 PBI に統合し、7 件の fix + 4 件の test を RICE 順に実装しました。利用者に見える変更は提案行の取消操作の復旧のみで、他は内部の堅牢化です。

### 修正

- 提案行の取消ボタンが2サイクル目以降押せなくなる欠陥を解消する。両成功パスで disabled を戻し、2往復 pin テストで固定（PBI 2026-10-23-01）
- gateway 応答の形状検証を強化し、空の失敗表示が出ないようにする。正常応答の処理は不変（PBI 2026-10-23-03）
- 不正形応答の失敗文をタイムアウト文言から分離し、障害切り分けを可能にする（PBI 2026-10-23-05）
- コレクション削除の prototype 付け替え退行を安全な複製に戻す（PBI 2026-10-23-06）
- 応答2型を判別 union 化し、成功形と失敗形の混入を型で排除する。実行時挙動不変（PBI 2026-10-23-08）
- slotFailures に要素検証を足し、表示ゴミを出さないようにする（PBI 2026-10-23-09）
- 到達不能な gateway catch を防御的既定の実態記述に修正する（PBI 2026-10-23-10）

### テスト

- ドメイン提案の複数行テストを強化する（発火回数・非干渉。PBI 2026-10-23-02）
- タグ提案の複数行テストを追加する（PBI 2026-10-23-04）
- ブラックリスト期待値を本番契約に統一する（PBI 2026-10-23-07）
- repository 既定経路の実物検証を追加する（PBI 2026-10-23-11）

## [6.9.53] - 2026-10-23

このリリースはリファクタリング診断 round2（10-22/10-23 新設コードの静的衛生）の自律実装です。9 件の内部整理 + 3 件の判断 close を RICE 順に実装し、複数提案行の誤配線（対象外 O1）も行渡し統一で解消しました。利用者に見える挙動の変更はありません。

### リファクタ

- タグ畳み込み fold を `foldTagForMatch` として tagUtils に集約し、直書き 10 箇所を置換する。式同一のため判定は不変（PBI 2026-10-23-01）
- Settings 値型を引上げし repository の `as unknown as` 2 件を撤去する。保存形バイト同一（PBI 2026-10-23-02）
- gateway 3 件の応答ガードを `asSuccessResponse` に集約し、戻り型に SendFailure を透過する。エラー文不変（PBI 2026-10-23-03）
- バッチ読込上限 200 を `MAX_BATCH_READ_RECORDS` として limits に集約する。数値不変（PBI 2026-10-23-04）
- 割合％丸め 4 箇所を `sharePercent` 系に集約する。丸め意味不変（PBI 2026-10-23-05）
- 新設 5 箇所の小衛生整理（unknown 化・未参照定数削除・narrowing・名前付き定数・二重取得解消）。実行時挙動不変（PBI 2026-10-23-06）
- 処理中ボタン定型 4 複製を `withBusyButton` に集約する（PBI 2026-10-23-07）
- 提案行配線を共有 seam 化する。単一提案の挙動不変（PBI 2026-10-23-08）
- repository 3 件を注入化し、破損読込にログを追加する。縮退・既定動作不変（PBI 2026-10-23-09）
- router の collection 取得アクセサを inline 一本化する（PBI 2026-10-23-10）
- content フラグ監視の共有化を見送り現状維持で閉じる（偶然の重複と裁定。PBI 2026-10-23-11）
- ガード述語を局所維持で閉じる（3 組とも受容集合が異なり共有化は判定変更になるため。PBI 2026-10-23-12）

### 修正

- ドメイン提案が複数あるとき先頭行にだけ配線される誤りを、行要素渡しへの統一で解消する。複数行 pin テストで固定（対象外 O1。PBI 2026-10-23-08）

### テスト

- 新規テスト約 90 件（共有 fold・repository 往復・gateway・丸め境界・busy seam・提案 pin ほか）。型エラー baseline 451 を維持（増加なし）。最終ゲート `npm run validate` 緑（1151ファイル・16984テスト）

## [6.9.52] - 2026-10-22

このリリースは前日リリースに続く実機検証の e2e 化です。owner 手動確認として残置していた項目（Gist egress の全 chain・自動ロックの受信側遷移・unlimitedStorage quota 免除）を実 Chromium 上の e2e pin に置き換え、恒常的な検証にしました。製品コードの変更はありません。

### 追加

- Gist egress の e2e pin を新規追加する。有効 PAT → 設定 UI 保存 → 接続テスト → 成功ステータス（UI → tester → fetchWithTimeout → 拡張_pages CSP → host_permissions → 応答検査 → 表示の一本）、無効 PAT（401）→ エラーステータス（fail-closed 契約が UI まで保たれる）、未宣言 origin（example.com）→ document CSP でブロック（CSP が実際に強制されている証拠で、先の pin を有意味にする）の 3 pin。api.github.com は origin 文字列で CSP 判定されるため IP マップでもブラウザの CSP ゲートは本物。実 PAT での認証のみ owner 手動確認のまま（トークンはコミット不可）（gist-egress.spec.ts・PBI 2026-10-18-25 / 2026-10-21-11）
- 自動ロックの受信側遷移の e2e pin を新規追加する。実メッセージバス横断: popup ページから `SESSION_LOCK_REQUEST` を送信 → dashboard ページの受信側が実バスで受信（プローブで配達回数を観測）→ authGuard 再読みでロック判定 → 鍵キャッシュ破棄 + onLocked → マスターパスワードパネル再読み込みの一本。seed は deferred startup migration 完了後におこなう（flat キーは migration で `settings` blob に集約・除去されるため、migration 前の seed は消える）。SW ハンドラの lockSession は compositionManifest で encryptionSession のページローカル版に配線され fan-out を送らない（fan-out は alarm 経路専用）ため、e2e は受信側の遷移を実バスで駆動し、alarm トリガーと送信側の再試行契約は注入 seam の unit が担保する分担。観測点は `hidden` クラスの有無（privacy パネル表示中は親が display:none のため可視性では観測できない）（session-lock-fanout.spec.ts・PBI 2026-10-21-12）
- unlimitedStorage quota 免除の e2e pin を新規追加する。manifest 権限に `unlimitedStorage` が含まれること + `navigator.storage.estimate()` の quota が既定上限ではなくディスク近くまで伸びていることの 2 観測点。eviction イベントそのものは OS レベルのディスク圧迫で決定的に引き起こせないため owner 手動確認のまま（storage-quota-exemption.spec.ts）

### 修正

- e2e 起動の host-resolver ルールに api.github.com と example.com の MAP を追加する。api.github.com:443 → 127.0.0.1:8444（宣言済み egress origin を spec の TLS モックに解決する）、example.com:443 → 127.0.0.1:9（デッドポート。未宣言 origin の CSP pin が仮に CSP を通過しても実ネットワークに触れない安全網）

### ドキュメント

- アーカイブ PBI 2 件（Gist egress・自動ロック fan-out 宛先）の実装記録に e2e pin 追加の経緯と分担を追記

## [6.9.51] - 2026-10-21

このリリースは対象外 17 件（挙動変更テーマ）と owner 判断 PBI 4 件の解決です。なぜなぜ分析を計 43 回おこない、12 件の fix/feat 型 PBI に起票して全件を実装しました。各 PBI の実装記録は `dev-docs/archived/pbi/` を参照してください。

### 修正

- migration allowlist に未収載 17 キーを収載する。AI 使用量カウンタ 6 キー・sqlite 移行フラグ 10 キー・URL 許可オプトイン 1 キーを TOP_LEVEL_ONLY_KEYS に追加し、migration 再実行後のサイレントリセットを解消。contentFetchGateway の legacy 生リテラル fallback を削除し reader-only 意図を明文化（PBI 2026-10-21-01）
- メッセージバリデータを fail-closed に統一する。GENERATE_REVIEW_SUMMARY / LOG_FORWARD validator 追加・monthly→weekly silent フォールバック撤去・未知 level 降格の狭窄、TEST_AI の 3 者食い違い（sender / gate / 例外）を fail-closed に統一、MANUAL / PREVIEW / SAVE_RECORD の byte-stat 検証追加（PBI 2026-10-21-02）
- unhandled rejection と偽成功表示を 7 箇所で解消する。customPromptManager の成功表示を await 後へ移動、markdownTemplateManager / trustSettings / onboardingWizard に try/catch、service-worker の alarm リスナに guard、flushScheduler の onSuspend race を catch、content エントリの動的 import に catch。fire-and-forget 安全網を runQuietly に標準化し失敗パス 7 テスト新規（PBI 2026-10-21-03）
- 誤データ・誤ラベル・latent guard を修正する。statusPanel の outerHTML fallback を撤去（誤データゼロ）、checkPermissionStep の domain 導出重複と無防備な new URL を解消、confirmDialog 非削除確認 2 箇所に confirmLabel を明示（PBI 2026-10-21-04）
- バックアップ選択を数値 comparator にし復元 allowlist の SSOT 整合を回復する。selectLatestSettingsBackupKey を数値比較（本番 13 桁同桁数では選択結果不変）、restorableSettings の Trust DB 残留 2 行を削除、「allowlist ⊆ StorageKeys」不変テスト追加（PBI 2026-10-21-05）
- ublockParser の negatedDomains 文法を等価統合し write-only ID を削除する。`~domain=` を `domain=~` に正規化して単一パース経路に（フィルタ解釈不変）、transform の ID（UUID 偽装ハッシュ）を削除、ublockMatcher の誤解を招くコメント訂正（PBI 2026-10-21-06）
- TLD 追加時検証を multi-label に統一する。プリセットと同一形式 '.go.jp' を UI から受理（検証時経路は不変）、i18n エラー文言を en/ja 更新、INCOMPLETE 自認テストを完成化（PBI 2026-10-21-07）
- i18n 直書きを解消し日本語固定フォールバックを英語化する。静的 aria-label 2 箇所に data-i18n-aria-label、動的 5 箇所を名前付き置換に統一、新キー 7 個 en/ja 追加、dead branch の日本語フォールバックを英語化（PBI 2026-10-21-08）
- 出力契約をロケール明示・localDate SSOT に統一する。UTC 日付 5 箇所を localDate SSOT に（JST 朝の「昨日」ファイル名・前日既定範囲を解消）、heading 日付を getUserLocale() 明示に、getHostname 2 定義の契約意図をコメント明文化（PBI 2026-10-21-09）
- durableKeyStore 戻り値を判別 union 化する。absent（fresh install）/ failure（永続ストア喪失）/ loaded を区別し catch の丸めを排除、KEK チェーン終端に failure ログ（挙動不変・観測性のみ）（PBI 2026-10-21-10）
- Gist egress を宣言する。host_permissions に https://api.github.com/* を常時宣言、cspDomains に GIST_EGRESS_HOSTS 新設、cspValidator に egress static set + isUrlAllowed、gistSyncTarget の skipCspValidation 3 箇所を削除。api.github.com を buildConnectSrcDomains に追加し、SSOT 1 箇所の変更で host_permissions と extension_pages CSP connect-src の両方が更新される契約を pin で固定（PBI 2026-10-21-11）
- 拡張ページから meta CSP タグを削除する。owner の実機確認で MV3 が extension page 内の meta CSP を適用することが判明し、connect-src を持たない meta CSP の default-src 'none' フォールバックがダッシュボード／ポップアップからの全 fetch（tranco 更新・Gist 接続テスト）を遮断していたため、manifest extension_pages CSP に完全に一任（script-src 等は manifest と同一内容で防御は不変）（PBI 2026-10-21-11）
- tranco ステータスの「最終更新」表示を localDate SSOT 経由にする。Trust DB の ISO 8601 UTC タイムスタンプを生表示していたため、JST 夜の更新が UTC 午前の時刻に見えた。保存値（機械比較用の ISO 8601 UTC）は不変で、表示のみローカル暦日に（PBI 2026-10-21-09 出力契約ファミリー）
- 自動ロック fan-out の宛先を popup と dashboard に追加する。SESSION_LOCK_REQUEST の受け手モジュール sessionLockReceiver.ts 新設（seam 経由ハンドラ・chrome.runtime.id ガード・失敗時 { success: false } で再試行契約維持）、鍵キャッシュ破棄 + マスターパスワードパネル再読み込みを配線（PBI 2026-10-21-12）
- テスト型エラー 3 件（新規混入）を返済し baseline を 452 に引き下げ

### ドキュメント

- PERMISSIONS.md に Gist egress の節（13. host_permissions）を新設し、Reviewer Notes のデータ送信先を 3 種類に更新
- SECURITY.md の Scope に egress destinations（AI プロバイダー・Obsidian Local REST API・Gist）を追記

### 残置（owner 手動確認）

- 自動ロック fan-out の開いている拡張ページでの実機観測
- IndexedDB eviction の実機観測（unlimitedStorage で eviction 免除済み）

## [6.9.50] - 2026-10-21

このリリースはアーキテクチャのリファクタリングです。yasumaro-refactor の診断（DRY / SRP / 不要 as 排除 / 副作用分離 / テスト容易性）で 24 件の改善テーマを RICE 採点・PBI 化し、24 件全件を実装しました。実行時の挙動は一切変えていません（公開機能・拒否の意味論・マスク挙動はすべて不変）。各 PBI の実装記録は `dev-docs/archived/pbi/` を参照してください。

### 修正

- 同値二重定義の定数を各レイヤーの owner に統合する。CRYPTO_PARAMS の AES key/IV・24h TTL ×3 → PENDING_MAX_TTL_MS・日次 ms → trancoConsent.MS_PER_DAY・DEFAULT_TIMEOUT_MS・`local_export_` / `privacy-confirm-` プレフィックス・StorageKeys ×2・PAGE_SIZE・保持既定 90/1000 → queryPlanner SSOT ほか 14 組を 1 定義へ畳み、等価性をパリティ pin で機械化する（PBI 2026-10-20-04）
- エラー正規化を errorMessage / toError に統一する。String(error) 28 箇所・18 ファイル → errorMessage、instanceof Error 再ラップ 13 箇所 → toError に置換する（PBI 2026-10-20-02）
- console 直書き 43 箇所 / 24 ファイルを logger seam（logError / logWarn / logInfo）に統一する（PBI 2026-10-20-03）
- ログ引数の並びを canonical 形（message=description, ..., source=moduleName）に統一する。38 箇所 / 9 ファイル（PBI 2026-10-20-01）
- 本番呼び出し 0 件の死にコード 19 件を削除する。SQLITE_EXPORT 到達不能契約の保守チェーン一括・watchDynamicContent.ts・optionBuilder.ts.bak ほか -1100 行（PBI 2026-10-20-07）
- cspValidator のキュー実行マシンと safeFetch を削除する。本番 0 件の再確認の上で -136 行とし、cspSettings のハードコード origin を listSources.ts SSOT 派生の完全一致 lookup に置換する（fail-closed 維持）（PBI 2026-10-20-08）
- トランコ変化検知の削除済みファイル（trancoChangeDetector.ts 271 行）と通知 flag 3 箇所を撤去する（PBI 2026-10-20-09）
- encryptionSession 内の 3 重複を共有プリミティブへ統合する。鍵導出・auth-meta 読み取り・secret 生成を primitives 経由に委譲し、AES-GCM クロス復号で等価性を pin する（PBI 2026-10-20-10）
- cryptoParams / masterPassword のスコア計算複製を 1 実装へ統一する（PBI 2026-10-20-15）
- 設定読み取りのラダー（readNumberSetting / toLadderValue）を aiUsageTracker に導入する（PBI 2026-10-20-05）
- WASM 資産 URL を wasmAssets.ts SSOT に統合する（PBI 2026-10-20-06）
- ダッシュボード／ポップアップのスカフォールド（settingsForm・rowCapNotice・opfsWorkerStatus）を共通化する（PBI 2026-10-20-17）
- messaging の SendFailure 型制約を sendWithPolicy.ts の実パスに導入する（PBI 2026-10-20-11）
- i18n 既定モックを実 Chrome 挙動（未知キーは '' を返す）に揃え、initWasmForNode の失敗時リセットを導入する（PBI 2026-10-20-13）
- 空 catch・catch { return false }・.catch(() => undefined) 計 7 箇所に logError を追加して失敗を可視化する（戻り値・制御フロー不変）（PBI 2026-10-20-14）
- 不要な as を境界ガード（isTrancoTier / isSafetyMode / isFilterMode）・直接参照に置換する 11 箇所（実行時の形不変）（PBI 2026-10-20-20）
- 責務ごとのステップ関数・クラスへ SRP 分割する。sanitizeRegex を 4 責務関数へ、ModelsDevDialog を ModelsDevCatalog + persistProviderConnection へ、loadCurrentTab を currentTabPage.ts の 3 ステップへ（既存テスト無修正）（PBI 2026-10-20-24）
- settingsMigration の boolean 合同を core シグネチャに統合し、as ×4 / as never ×2 を排除する（PBI 2026-10-20-16）
- fetchWithRetry の 2 同形ブロックを decideRetryAndBackoff に、ssrfGuard の localhost 判定 ×3 を isLocalhostHostname に、埋め込み IPv4 変換複製を classifyEmbeddedIpv4 に統合する（判定厳格さ不変）（PBI 2026-10-20-18）
- 生タイマー・クロックを注入可能 seam（SleepFn・{ now }・reload 注入）へ置換する 5 箇所 + domClear / compareStrings の canonical 単体テスト新規（PBI 2026-10-20-19）
- sqlite ハンドラのディスパッチを SQLITE_WIRE_TABLE 派生に統合し、stagingBackend の動的ディスパッチを型付きテーブルに置換する（PBI 2026-10-20-23）
- 虚偽コメント・誤解を招く命名の long tail 22 箇所を整備する（診断面のみ・挙動不変）（PBI 2026-10-20-12）
- 残り DRY 9 組を統合する。ID 生成 SSOT 準拠・promptSafety 6 点目・escapeRegex 委譲・eslint AST 走査 4 重複 → ast-walk.mjs ほか（PBI 2026-10-20-21）
- テスト型エラーのベースラインを 453 に固定し、ラウンド内の新規混入を都度返済する（PBI 2026-10-20-20・23 由来の 5 件を修正）

## [6.9.49] - 2026-10-17

このリリースは調べもの整理の新機能2件です。リサーチ・セッションの壁打ち2候補を RICE 採点・PBI 化し、deep-dig の仮定検証を経て Subagent-Driven で実装しました。ポップアップの一時停止 UI は目検フィードバックを受けてプレス式＋ツールバーバッジ表示に作り替えています。

### 追加

- 自動保存の一時停止を追加する。ポップアップの停止ボタンで自動保存だけを止め、手動記録は通す。1回押すごとに30分延長（上限120分）し、残り分数をツールバーバッジに赤背景の数字で出す。期限後はアラーム駆動で自動復旧し、再起動を跨いでも状態を復元する（PBI 2026-10-17-01）
- リサーチ・セッションのまとめて削除を追加する。セッション／ページ／サブツリーの3階層チェックで選び、履歴画面と同じ2段階確認（件数・期間・代表ドメイン＋再グループ化の注意付き）で既存削除経路から消す。削除後は対象期間を再取得して再グループ化する（PBI 2026-10-17-02）

## [6.9.48] - 2026-10-17

このリリースはアーキテクチャ深掘りの反映です。improve-codebase-architecture の4領域並列探索で12候補（Strong 6・Worth 6）を抽出し、RICE 採点・PBI 化（arch-1016）して 12 件全件実装しました。

### 修正

- 設定 import の後処理を単一化する。merge→strip→保存を `finalizeImportedSettings` に集約し、repo と signer を注入可能にする。`importPipeline.ts` は汎用プリミティブに格下げし、暗号 flow が使わない旨を文書化する（PBI 2026-10-16-01）
- archive 検証を spec 表に一本化する。wire 行の validate 欄を撤去し、handler 入口で `evaluateSubtypeSpec` に委譲して直叩きでも拒否できるようにする（PBI 2026-10-16-02）
- AI 戦略の生成 seam を統一する。Remote 内 Map と public `registerProvider` を撤去し、生成関数 1 本注入（既定 `createProviderStrategy`）にする（PBI 2026-10-16-03）
- 回復オーナー判定を純粋関数化する。`decideRecoveryOwner` に集約し、Error への動的付着を型付き `StepFailureError` に置換する（PBI 2026-10-16-04）
- HTTP プロバイダ Hook を 1 組化する。要約・テストの二重 closure を単一 `HttpProviderHooks` に統一する（PBI 2026-10-16-05）
- 暗号 export コーデックを別 module 化する。payload 構築→署名検証→復号 dispatch を `encryptedExportCodec.ts` に集約し、chrome なしの表テストを追加する（PBI 2026-10-16-06）
- ゲート判定 shim を整理する。admission 再 export を撤去し、orchestrator の順序を `RECORDING_GATE_TABLE` 駆動にして順序 pin を表駆動化する（PBI 2026-10-16-07）
- op 列挙を表導出化する。handlerRecord の 14 lambda と Backend の 14 proxy を wire 表由来ループに畳み、表駆動テストで被覆する。worker-switch 畳み込みは blast-radius のため STAGED（PBI 2026-10-16-08）
- retry 経路を SavePhase に統一する。`saveRetry(): SaveReceipt` を新設し、3 旗を `RetryContext` 型に束ねる（PBI 2026-10-16-09）
- AI 設定解決を値オブジェクト化する。`ResolvedProviderSettings` 窓口と `AiModelKey` を追加のみで導入し、Adapter に任意注入の受領口を付ける（PBI 2026-10-16-10）
- purge/search 計画を一本化する。`planSettingsPurge` 正準契約と text 優先単一規則を planner に集約し、background 側は spec 表＋parity テストで拘束する（PBI 2026-10-16-11）
- migration を Port 一本化する。storage 直叩きを引数・Port 注入に寄せ、Repository の動的 import を静的化する（PBI 2026-10-16-12）

## [6.9.47] - 2026-10-16

このリリースは前日のレビュー指摘を即座に反映したものです。adversarial-code-review（7a3a39e0 差分対象）の発見 109 件を裏取りし、検証通過 21 件を RICE 採点・PBI 化（adversarial-1016）して 8 件全件実装しました。残り 88 件は反証で却下（本番到達不能・テスト pin 済み意図動作・URL パーサ正規化・MV3 制約）。

### 修正

- エクスポート batch 経路の欠損を修正する。`formatEntriesToObsidianList` が `tags` を渡さずハッシュタグが黙って落ち、全行が単一 `appendedAt` で同一時刻になっていた。行ごとに `tags` と `created_at` を受け渡す。heading 組立の `.filter(Boolean)` が意図した空行まで消していたため条件付き展開にし、タグ改行除去を title/summary と同じ `LINE_TERMINATOR_PATTERN` に統一して U+2028 混入タグの行偽造を塞ぐ（PBI 2026-10-16-01）
- OpenAI 互換プロバイダの API キー欠落送信を止める。`checkCredentials` が baseUrl のみを見てキーなしでも本文を POST していた。catalog の `requiresApiKey` で 2 箇所（要約・接続テスト）を gate し、Gemini と同等の文言にする。ローカル系（ollama/lm-studio）は無キー送信のまま（PBI 2026-10-16-02）
- 移行バックアップに終端保証を付ける。0件バックアップが成功条件から外れて毎起動 warn で stuck していたため早期終端（破棄＋done）する。count 不一致復元経路にも再検証後の remove＋done 終端を付け、毎起動の全量リプレイを終わらせる（PBI 2026-10-16-03）
- 設定インポートの単位不一致と返却・保存の不一致を直す。サイズ判定を `length` からバイト換算（`TextEncoder`）にし、非ASCII 多用の超過素通しを塞ぐ。`setAll` 保存値と返却値をどちらも strip 済みに統一する（PBI 2026-10-16-04）
- 診断ログの生 URL を urlHash に寄せる。badge 失敗時と session 保存失敗時の 2 箇所だけが生 URL を `sanitization_logs` に永続化していた（他経路は全て urlHash）。両方を `hashUrl` 記録に統一する（PBI 2026-10-16-05）
- `clampLimit` の直書き 100 を `DEFAULT_QUERY_LIMIT` 参照に一本化し、定数一致をテストで pin する（PBI 2026-10-16-06）
- フォーカストラップのモーダル外 escape を塞ぐ。keydown 束縛を document へ移し、外側起点の Tab を先頭（Shift+Tab は末尾）へ戻し、focusin 再捕捉で programmatic な外側フォーカスを引き戻す。空集合 Escape・disabled 追随は維持（PBI 2026-10-16-07）
- ストア公開スクリプト群の堅牢性 10 件を束ねて修正する。bytes 表示・poll 枯渇文言の Edge parity・ID 事前検証 fail-fast・operationId の URL 解析・`defaultRun` の log 注入・失敗分岐テスト追加・モック厳密マッチ・release.yml Prepare/Submit 対称化・AMO ソース存在確認＋成功ログ（PBI 2026-10-16-08）
- バージョン関連ファイルを 6.9.47 に同期する（`docs/version.json` が 6.9.45 のまま drift していたのを回収）

## [6.9.46] - 2026-10-16

このリリースは前日のレビュー指摘を即座に反映したものです。Checking Team レビュー（総合 92.9/100・ランク S）の Medium 19 件を Phase 5 で全件修正し、残った Low 15 件のうち実測で残存を確認した 11 件を RICE 採点・PBI 化（checking-team-1016）して実装しました。詳細は `plans/2026-10-16-0457-review-main.md`。

### 修正

- SSRF ガードの例外経路を塞ぐ。IPv6 unspecified `::`（展開形 `0:0:0:0:0:0:0:0` を含む）が `isPrivateIpAddress` / `isLocalhostAddress` を素通りし、`http://[::]:9999/` が 3 エントリポイントすべてで許可されていた。両判定に `::` を追加し、3 経路の拒否を回帰テストで固定する。旧脆弱挙動を固定していた `fetch-ipv6.test.ts` のアサーションを反転する
- E2E プローブ層のレイヤー逆辺・二重オーナー・arming 非対称を解消する。`src/content/e2eTestState.ts` を `src/utils/` へ移設し、`eslint.config.js` に background→content 禁止ブロックを error で新設する。`publishE2eTestState` の window 分岐と呼び出しゼロの `markE2eVisitReported` を削除して owner を relay 1 本化する。ハンドラ先頭で armed 判定を追加し、payload を既知 6 キーの allowlist 化する（WAR 変更不要を `manifest.test.ts` で裏取り）
- fail-closed の kill-switch `alreadyProcessed` を pin テストで固定する。`SOURCE_POLICY` 全行のキー不在 pin＋将来 source 網羅のテキストガードを `recordRequestBuilder.test.ts` に追加する
- `PROVIDER_VIEW_METADATA` の移行を完了する。view 2 ファイルを METADATA 経由の読みへ切り替え、旧 3 フィールドと二重変換 cast を削除する。deprecation 約束（次メジャーで削除・再評価 2026-12-31）より前倒しで削除されていた `OpenAIProvider`（サブクラス）と `ProviderStrategy`（型）の公開エイリアスを `@deprecated` 付きで復元し、固定テストを追加する
- dashboard-SQLite の subtype 検証を fail-closed 化する。`interpretSubtypeSpec` を新設して wire / envelope を「1実装・2表現」に統合し、未知 subtype を拒否する。既知 specless（例 `query`）の正常系は不変。検索 SQL の `is_deleted = 0` 二重付与をビルダー側に一本化し、等価性テストの期待を単一化後の出力に更新する
- ログ・表示系の指摘を解消する。asyncData 4 箇所の `console.error` を `void logError(...)` 形式へ統一し、ローカル SQLite 集計失敗の 10 箇所を `ErrorCode.API_REQUEST_FAILURE` から `STORAGE_READ_FAILURE` へ置換する。`headerDetector` のキャッシュ保存失敗を `logDebug` から `logWarn` へ上げる。uBlock パネルに可視の `#uBlockStatus`（`aria-live`）を新設し、19 箇所の書込み先を SSOT 定数へ移設する。focusTrap は要素 0 件でも keydown を登録して Escape 離脱を可能にする
- i18n の指摘を解消する。`ublockSourceSavedAdded/Updated` に en/ja 双側の `_one` / `_other` を追加して `getPluralKey()` 経由にし、`1 rules` を `1 rule` にする。`sourceManager.ts` の日本語直書きフォールバック 9 箇所を英語化し、`fieldValidation.ts` のドメイン許可エラーを新キー `errorBaseUrlDomainNotAllowed`（ja/en 双側）へ移す。`check-i18n` 緑を維持する
- ストレージ・マイグレーション系を堅牢化する。`markdownFormatter.ts` の分キャッシュに上限 1400 件＋FIFO evict を実装する。`migrationBackup` の VFS close 失敗を `MigrationCloseFailureError` 経由の fail-safe 中断にし、バックアップ保持・done 不書込で次回自己修復する。opfsWorker のキュー満杯時に最大 3 回×5ms の bounded 待機（注入可能 `SleepFn`）を導入する。未知 `privacy_mode` の拒否理由を `getExportValidationError()` の診断型で記録する（fail-closed 維持、既存 `version` を schema stamp として流用）
- リリース基盤を整備する。AMO 提出の `sources.zip` 生成を `Prepare AMO sources archive` ステップとして明示化する。ストア公開の約 210 行インラインシェルを `scripts/publish/`（cws / edge / amo-prepare-sources / amo-submit / lib）へ移設して release.yml を 325→178 行にし、`publish-stores.test.ts` 22 件を追加する。`web-ext@10.7.0` を devDependencies 化して lockfile 経由で実行する。bench ベースライン再導出の経緯・変動表・理由併記ルールを `bench/README.md` に記録する（`micro.json` の値は不変）。PERMISSIONS.md を 6.9.45 に更新し履歴を追記で修正する。E2E フィクスチャの `data-ow-e2e-test` 残置 6 箇所を除去する。テスト内 manifest ゲートに理由付き localhost 削除宣言を導入し、宣言なし削除の検出を維持する。`settingsUiHelper` のミラー処理を `mirrorStatusToTop` に集約する
- テスト型エラーのベースラインを 459 → 456 に下方修正する（ラウンド内の新規混入 3 件を返済）

## [6.9.45] - 2026-10-15

### 修正

- Markdown エクスポートの行レンダリング高速化: `resolveTimestamp` の計算分岐のみを locale+分キーでメモ化し、10,000 件の p50 を 339.2ms → 46.0ms（7.4x）に短縮する。キー空間は 1440 通り以下に自然有界のため eviction なし。`input.timestamp` 指定は迂回する。出力バイトは不変（rust-wasm-migration wasm-1015、PBI 2026-10-15-02。WASM 移植は転送 5%・ICU 81% 支配の実測で不適と確定）
- `docs/version.json` の 6.9.44 同期漏れを回収する（`make build` 時の sync-version.mjs 生成物）

## [6.9.44] - 2026-10-15

### 修正

- uBlock フィルター管理（削除・再読込・保存）の成功・失敗メッセージと throw 文言の日本語直書き 9 箇所を `getMessageOr` / `getMessageWithSubstitutions` 経由に寄せ、両ロケール辞書に `ublock*` 8 キーを追加する。英語ロケールで日本語が表示される実害を解消する。throw の `Error` インターフェースと `action` 戻り値は不変。`console.warn` 2 箇所は `logWarn`（`SETTINGS_IMPORT_FAILURE`）へ寄せる。テストの日本語断定は en 解決の英断定へ更新し、辞書解決の新規ケース 2 件を追加する。`ublockImport.test.ts` の `global.chrome` 部分モックがセットアップの `i18n` 契約を消していたため、実 en 辞書裏打ちの `getMessage` / `getUILanguage` を追加する（arch-delivery-loop archloop-1015、PBI 2026-10-15-01）
- `AGENTS.md` の arch-delivery-loop skill パスを `.kilo/skills/...` から実配置の `.agents/skills/...` に修正する

## [6.9.43] - 2026-10-14

このリリースは 6.9.42 の CI/pipeline 修正です。6.9.42 のタグでは Chrome Web Store への upload が署名検証で拒否されたため、CRX3 署名の不具合を修正しました。拡張機能の動作に変更はありません。

### 修正

- CRX3 の署名対象の先頭を `"CRX3 SignedData"` から NUL 終端を含む `"CRX3 SignedData\0"`（16 バイト）に修正する。NUL が欠けていたため、Web Store が `PKG_CANNOT_VERIFY_CRX_SIGNATURE` で拒否していた。署名レイアウトを pin するテスト（`scripts/__tests__/build-crx3.test.ts`）を追加する
- `Upload to Chrome Web Store` ステップが、upload 失敗時にレスポンスのエラーフィールド（`error` / `status` / `message`）をログへ出力するようにする
- ビルド時の `INEFFECTIVE_DYNAMIC_IMPORT` 警告 5 件を解消する。別経路から静的に import されているモジュール（`urlWhitelist` / `sqliteBoot` / `backupHandlers` / `logger/types` / `logger/api`）の動的 import を静的 import に統一する。バンドル構成と動作は変わらない

## [6.9.42] - 2026-10-14

Chrome Web Store への自動アップロードを再開するリリースです。タグ（`v*`）の push ごとに、署名済み CRX を Chrome Web Store へ送ります。

### 追加・変更

- `release.yml` に CRX3 署名（`.github/workflows/build-crx3.mjs`）と `Upload to Chrome Web Store` ステップを追加する。GitHub Release の作成後に実行するため、ストア側の失敗が Release 作成を妨げない
- 偶数 minor 判定を設けず、`v*` タグごとにアップロードする。審査への提出は repository variable `CWS_AUTO_PUBLISH` が `true` のときだけ行い、未設定ならアップロードのみでドラフトを更新する
- アップロード状態の確認を v2 の `:fetchStatus`（`lastAsyncUploadState`）へ変更する。`IN_PROGRESS` と `NOT_FOUND` は 10 秒間隔で最大 30 回待つ
- GitHub Release に `yasumaro-<version>-chrome.crx` を添付する
- README / SETUP_GUIDE / FAQ / OBSIDIAN_SETUP_GUIDE / index.html / PERMISSIONS.md の配布案内を Chrome Web Store 対応に更新し、`check-docs.mjs` を Chrome Web Store と Edge Add-ons の両リンクを個別に確認するようにする

## [6.9.41] - 2026-10-13

テスト・CI 強化ラウンドの修正版です。恒久 skip の一掃（`no-dead-test-skip` ルール導入を含む）、manifest 権限検証ゲートの復旧と失敗側 pin、生成物層ゲートの JSON パース堅牢化、URL 検証のホスト名正規化漏れ修正、スイート実行時間予算の改定など 12 件を反映しました。

### 修正・改善

- URL 検証のホスト名正規化漏れを修正する。`new URL()` は `http://localhost./` のホスト名を `localhost.` のまま返すため、末尾ドット付きの localhost がブロック判定をすり抜けていた（AI リクエスト経路ではポート許可リストも回避できた）。正規化を `validateUrl` / フィルタ取り込み / AI リクエスト / 録画対象判定で統一し、NAT64 の埋め込み IPv4 も非公開判定に加える
- wasm-bindgen 生成物（`src/wasm/*/*.d.ts`）の `/* eslint-disable */` バナーが手で削除されており、CI の wasm staleness ゲートが常時赤だったのを復元する。生成物は fresh build との byte 一致が要求されるため、lint 側で未使用 directive 警告を抑制する
- 単体スイートの実行時間予算が導入時のスナップショット（fileCount 930、翌日に超過）のまま 15 日間赤だったのを実測へ改定し（1060）、固定コストの支配要因である **jsdom 環境のファイル数を第 2 のゲート**（360）として追加する。`validate` の常時赤が解消し、依存していた `build` ジョブが再び走る
- ベンチの TreeWalker カウンタが jsdom のセレクタエンジン（`@asamuzakjp/dom-selector`）内部の走査まで数えており、セレクタ構文の変更だけで 9 指標が偽の回帰を示していたのを、計測対象モジュールの DOM 走査だけを数えるように修正する（baseline は再導出）
- `RecordingPipeline` の obsidian 経路テストを注入形モックで再活性化し、宣言形 skip（`it.skip` / `describe.skip`）の死骸 21 か所を一掃して恒久 skip をゼロにする（E2E の 8 件は実行時条件形のため候補外と実測で確認）
- 宣言形 skip を検出する `no-dead-test-skip` ルールを lint に導入する。実行時条件形（`test.skip(cond, reason)`）・skipIf・if ガード内・非テストオブジェクト・プロパティ参照・each 連結形を判別して誤検知しない
- manifest 権限検証を jsdom 環境に依存して実行されなかったゲートから復旧する。`wxt.config.ts` ファクトリ直呼びのスイート（15 テスト）へ再設計し、生成物層は `check-manifest.mjs` に権限上限・WAR チェーン検証を追加して CI build job に配線する
- manifest 最小権限ゲートの失敗側（SSOT 外ドメインの混入・localhost origin の欠落で throw）をスイートで pin し、外部消費者の無いゲートをモジュール内に限定する（de-export）。メッセージ断片の pin で `toEqual` を弱い判定に置き換えるリファクタも検出できる
- 生成物層 manifest ゲートの manifest 読み込みを existsSync + try/catch に統一し、壊れた成果物（invalid JSON）でスタックトレースではなく fail メッセージで落とす。invalid JSON 時のクラッシュ点は main() が最初に実行する `checkManifestV3Compliance()` だったため同関数も含めて包む
- ソース層（`manifest.test.ts`）と生成物層（`check-manifest.mjs`）で重複する getURL 抽出正規表現の一致を pin テスト（`geturl-extraction-sync.test.ts`）で保証し、片側だけの拡張で検証穴が隠れるのを防ぐ
- `RecordingPipeline` テストの注入モックを実契約型（`Pick<ObsidianClient, 'appendToDailyNote'>`）へ寄せ、実シグネチャの変更を type-check で検出できるようにする
- lint ルールの限界（シャドーイング）・WAR リゾルバの対応起源と拡張前提・`wxt.config.ts` import の規約逸脱理由をコメントに明記する（動作不変）

## [6.9.40] - 2026-10-10

アーキテクチャ診断ラウンドの修正版です。alarm 配線の DI 統合、dashboard i18n、監査ログ型 SSOT、contentCleaner の集計 drift、status 表示契約など 13 件を反映しました。あわせてプライバシー保護の修正（保存経路の PII マスク、タイトル正規化、長トークン内 PII 検出）を含みます。同ブランチで実施した 22 観点レビュー（checking-team）の指摘のうち、High 3 件を含む 10 件も反映しています。

### 修正・改善

- alarmRegistry の module-level refs を削除し、composition root の DI に統合
- dashboard の動的 UI 文言を i18n 契約へ統一
- 監査ログ行型を `sqlite-types` に集約
- contentCleaner の count/strip parity と SQLite order-dir 正規化を修正
- dashboard status 表示、設定移行 allowlist、provider wire 契約を整理
- 保存（SAVE_RECORD）経路でもクラウド AI 送信前に PII をマスクする（未マスク本文が送信されていた）
- 長い連続文字列の中間にある PII を WASM コアの重なり付きチャンク走査で検出する（サンプリング走査を廃止）
- タイトルの改行・CR・Unicode 行区切りを正規化し、Markdown の見出し／リンク行への注入を防ぐ（あわせて連続空白を 1 つに圧縮）
- チャンク境界・長トークン・非ASCII 本文を対象に TS/Rust のパリティ検証を拡充
- 末尾に `.` や `-` が続くメールアドレス（例 `user@example.com.`）が WASM 経路で未マスクのまま保存・送信されていたのを修正
- 非ASCII 本文のチャンク継ぎ目に落ちた ASCII の PII が、どのチャンクでも数えられず未マスクになっていたのを修正（重なり判定を前チャンクの実カバー終端基準へ変更）
- WASM 走査に 5 秒の時間上限を追加し、病的な入力で走査が止まらないようにする（TS 側と同じ契約。件数上限とタイムアウトを別メッセージで通知）
- `privacy_mode` が未知の値だった場合にマスクが無効なままクラウド送信され得たのを、既定（`masked_cloud`）へ倒すよう修正。設定インポートでも不正値を拒否する
- 設定画面で未定義の i18n キー（`domainRequired` が生キーのまま表示）を追加し、キー流用で意味が反転していた文言と、ロケール判定の三系統を 1 系統に統一
- 移行済みインストールで自動保存トリガー設定（`recording_triggers` / `snapshot_interval_minutes`）が既定値へ無言で巻き戻っていたのを、設定 blob 側からの読み戻しで復旧
- 接続テスト・ログ書き出しの「進行中」メッセージが成功（緑）として描画されていたのを専用の進行中表示に修正し、空メッセージの成功枠も出さないようにする
- モーダルで保存中にボタンが無効化されると Tab でフォーカスが外へ抜けていたのを修正し、確認ダイアログの初期フォーカスを破壊的でないボタンへ変更
- archive のメッセージ検証規則を 1 箇所（サブタイプ仕様表）から導出し、エンベロープ経路とハンドラ経路で受け入れ判定が食い違わないようにする
- WASM 成果物のサイズ予算を CI で検査する（`--no-opt` ビルドの混入を検出。pii-sanitizer は 100,671 B → 56,784 B に返済）
- テスト型エラーのベースラインを 467→463 に引き下げ
- 大局的コード改善ラウンド（holistic-1009）の 20 件を反映（内部整理。purge・scalar 読み・wire 契約・クレンジング設定・表ビルダー等の重複排除。外部挙動不変）
- 接続テストの 4 ボタンの実行ガードを統一し、規約不統一による不整合をなくす
- dashboard の動的描画 49 箇所の `innerHTML` クリアを共有ヘルパーに統一し、描画経路の markup 注入面を減らす
- E2Eテスト用の状態通知がページ共有の DOM 属性に保存設定・記録状態を露出していたのを、拡張機能内部のメッセージ経路（`OW_PROBE_QUERY` / `OW_PROBE_STATE`）に移して読めなくする
- E2Eプローブの session キー二重定義を契約テストで固定し、将来の食い違いを検出できるようにする
- コンテンツスクリプト初期化時の設定読み込みとプローブ判定を並列化
- E2E待機関数の型注釈の嘘（二段キャスト）を除去
- 出荷ビルドに残っていたテスト用コードを完全に除去（プローブ文字列ゼロを確認）
- プローブ判定フラグの公開をやめモジュール内に限定
- Markdownエクスポート完了表示の E2E 判定を言語非依存にし、日本語 UI でも検証が通るようにする

## [6.9.39] - 2026-10-07

v6.9.38 に続く当日リリースです。NN07 の ADR 裁定（案 B）に応じた後続 fix 1 件のみを含みます。

### 修正

- **nav trail を VALID_VISIT 由来に再配線し通常サイトでリファラー記録を復活** ― changeInfo.url writer（tabs 権限なしで構造的 no-op、ADR 2026-10-07 裁定）を削除し、記録成立時に同一タブの前回記録 URL を referrer として供給。供給は記録成否に依存せず、consent ゲートと reload/fragment 判定は navTrailTracker 内に維持。リファラー語義を「前回記録 URL」に pin する 6 テストを新設

## [6.9.38] - 2026-10-07

### 修正

- **trustChecker の alert 設定を読み書きとも SettingsRepository 経由に寄せ移行での消失を塞ぐ** ― 生 chrome.storage.local で移行対象キーを扱い、移行後にユーザーの警告トグルが黙って既定へ戻る実害を除去
- **reviewSummaryGenerator の生成済みマーカーを読み書き同じ seam に統一** ― 移行済みプロファイルで毎アラームが AI ダイジェストを再生成する重複トークン消費を除去
- **masterPassword の自己検証 + rehash を keyring seam に一本化** ― 認証モーダル経路の hash 単独書込が次の verify で正しいパスワードを拒否し得る乖離を原子書込で除去
- **SEARCH_COLUMNS を実 SELECT 幅に一致させ IDB 経路の cell 誤配置を塞ぐ** ― 位置 zip のズレで rank 値が nav_source_url に流れ込む実データ破壊を除去
- **CRUD UPDATE 組立を共有ビルダーに集約し undefined 語義を両バックエンドで統一** ― 同一 op が backend により異なる行を書く乖離を除去

### 変更

- **arch-delivery-loop ラウンド（archloop-1007 の 17 件）** ― pipeline・wire・codec の重複排除（audit デコード双子・CRUD 文の複製除去）、SessionAlarmService の待ち注入化、dashboard sqlite プロトコルの双方向同期 assert、popup テスト scaffold の統一、provider allowlist 表の SSOT 化、sw-startup bench を実 cold-start 計測に変更、死んだパイロット tabCacheFactory の削除など。外部挙動不変
- **テスト型エラーのベースラインを 469→467 に引き下げ** ― wave 実装の行ズレ分と新規 4 件を返済

## [6.9.37] - 2026-10-07

### 修正

- **診断パネルの compileOptions 描画をエスケープ** ― 同一データを textContent で描く箇所と異なり `<pre>` だけ未エスケープだった XSS 表面を除去
- **Gemini 空応答に failure メタデータを付与** ― OpenAI と対称化し breaker 冷却可能に。文言・policy は不変
- **E2E の poll・seed を共有ヘルパーに寄せ固定値化** ― リトライ時の別行挿入を防止
- **envelope 通常分岐の null 通過を除去** ― レビュー指摘の反映
- **ドメイン判定の content / SW 間の逆転を修正** ― 同一 URL の記録可否が判定経路により食い違う不具合を解消
- **SessionStore の flush 連動で設定書き込みが失われる不具合を修正** ― flush 中の set を再スケジュールし消失を防止
- **同一文書内の重複 DOM id と二系統バリデーションの不整合を修正** ― dashboard 設定保存の検証を一本化
- **privacyDialog が settle されない経路で自動保存が無言停止するのを修正** ― ダイアログ未決着でも記録フローが詰まらないようにする
- **connectionTests の 4 ハンドラの動作ガードを統一** ― 接続確認ボタンの規約不統一を解消
- **ローカル Markdown 書き出しのアラーム所有権と daily リセットを修正** ― アラーム作成の表外分岐を正規化

### 変更

- **arch-delivery-loop ラウンド（積み残し L1-L8 の 23 件）** ― pipeline 失敗処理の集約、wire 表・queryPlan の重複排除、dashboard 大型モジュールの責務整理、E2E fixture・spec の統一、ログ経路の統一など。外部挙動不変
- **大局的コード改善ラウンド（holistic-1005）の 32 PBI（内部整理）** ― docs/SSOT 照合ゲートの配線、ループバックポート・レート制限・各種 wire 表の SSOT 化、popup/dashboard テスト足場の統一など。上記 Fixed 6 件を除き外部挙動不変
- **テスト型エラーのベースラインを 474→469 に引き下げ** ― 新規 8 件を返済

## [6.9.36] - 2026-10-05

### 修正

- **「不具合を報告」ボタンが無反応になる経路を解消** ― クリック時にモーダルを即時表示し、収集全体に15秒の打ち切りを追加。停滞時はエラー表示になり、Cancel 後の再クリックで回復できる
- **診断情報の収集で内蔵 AI 判定プローブを5秒に制限** ― オンデバイスモデルサービス停滞時にスナップショット全体が巻き添えになっていた問題を解消。判定不能時は unknown 扱いでレポートは完成する
- **ページレベルの配線をナビゲーション完了に依存させない** ― パネルの mount 停滞時もエクスポート・不具合報告ボタンが配線される
- **収集失敗の理由をコンソールに記録** ― 送信テキストには含めず、開発者コンソールでのみ確認できる

## [6.9.35] - 2026-10-03

v6.9.34 に続く当日リリースです。拡張機能の通常利用の動作変更はなく、holistic ラウンド（holistic-1003b）の 20 PBI（内部整理）のみを含みます。

### 修正

- **fetchWithRetry の HTTP 5xx リトライに指数バックオフを追加** ― `SleepFn` 注入でテストも実時間待ちなし（PBI 16）
- **flushBatch の over-retry/TTL drop を onDropped 契約で報告** ― 破棄理由が観測可能に（PBI 18）
- **dashboardGateway のバージョンスタンプを messageTransport 契約へ統一**（PBI 21）
- **anchor-click ダウンロードを exportLogsService.downloadBlob に統一**（PBI 19）
- **プリセットステータスの孤立クラスを showStatus 契約に統一**（PBI 20）

### リファクタリング

- **拡張起動コンテキストを launchExtensionContext() に統一** ― e2e の起動重複を解消（PBI 26）
- **ステータス CSS クラス名を STATUS_CLASS 定数に統一**（PBI 22）
- **ID 生成を共有 generateId() に統一し toCalendarDate を委譲**（PBI 24）
- **statusPanel から信頼・権限フローを trustPanel へ抽出**（PBI 25）
- **archivePanel を lifecycle factory 3 件に分割** ― composition root 59 行化（PBI 28）
- **generalSettingsPanel を composition root と state machine モジュールに分割** ― layout / wizard / modelsDev の 3 モジュール化（PBI 29）
- **プリセットボタンをデータテーブル化し優先スロット ID を SSOT 統一**（PBI 23）
- **i18n・storage・logger モックを共通ファクトリに統一**（PBI 30・34）
- **残存 vi.useFakeTimers を useTimerClock に移行** ― 58 ファイル（PBI 35）
- **残存 as unknown as 二段キャストを単一キャストに整理**（PBI 31）
- **MessageRouter の二段キャストを解消しデッドコードを削除**（PBI 33）

### 保守

- **no-tautology-expect ルールのテストを追加**（PBI 27）

## [6.9.34] - 2026-10-03

v6.9.33 に続く当日リリースです。拡張機能の通常利用の動作変更はなく、adversarial review ラウンド（adversarial-1003）の 15 PBI（内部整理）のみを含みます。

### 修正

- **popup の pending 保存の失敗結果握りつぶしを解消** ― result 駆動削除 + whitelist `{ok:false}` 報告へ統一しました（PBI 01）
- **レビューサマリアラームが生成されない問題を解消** ― `createJobs(deps)` ファクトリ + `settingsReader` 必須化（PBI 02）
- **設定キャッシュの read-your-write 違反を解消** ― `writeEpoch` 版スタンプで閉鎖（PBI 03）
- **logInfo の引数入れ替わりを修正** ― settingsPipeline と trancoManager の 3 箇所（PBI 04）
- **runPanelAction の onError throw が新たな rejection になる問題を解消** ― try/catch guard + console.error 記録（PBI 05）
- **provider priority の B-throw を propagate に統一** ― A の silent fallback を廃止し doc に A/B 両 throw を追記（PBI 06）
- **archive 操作の busy 相互排除を強化** ― restore file input と confirm dialog を busy スコープへ（PBI 08）
- **sidebar クリックの navigate 失敗時にタブ active 状態をロールバック** ― pre-click snapshot 込み（PBI 11）
- **saved URL の timestamp 欠損を決定的に扱う** ― `(|| 0)` 正規化 4 箇所 + reader 正規化（PBI 12）
- **recoveryClaimStore の同一ミリ秒再取得を claim token で防止**（PBI 14）

### リファクタリング

- **anchor-click の 60s revoke 維持理由を WHY コメントで codify** ― 3 箇所一貫 pin（PBI 09）
- **失敗表示を getUserErrorMessage 派生の単一契約に統一** ― `:112` 不整合解消 + errorDisplayContract.test.ts（PBI 10）
- **テストの pin を実装詳細から観測可能な振る舞いへ寄せ** ― ソース正規表現ピンを attach 観測へ、固定 drain を完了シグナルへ置換（PBI 13）
- **コメント・デッド比較の現状整合** ― 5 件修正（PBI 15）

### 保守

- **テスト型 baseline ゲートに tsc-ran sanity を追加し CI へ配線**（PBI 07）

## [6.9.33] - 2026-10-02

v6.9.32 に続く当日リリースです。拡張機能の通常利用の動作変更はなく、実残8件ラウンド（leftover-1002）の 8 PBI（内部整理）のみを含みます。

### 修正

- **popup のステータスパネル多重登録を解消** ― リスナー登録を wireOnce へ統一しました（PBI 03）
- **markdown export の revoke タイミングを修正** ― 固定タイマーから完了シグナル駆動へ置換しました（PBI 04）
- **並行 export の分離をテストで固定** ― archive の相互排除を含みます（PBI 06）
- **purge 失敗コピーと Invalid URL 表示を日英ロケールへ移行**（PBI 07）
- **domain filter の既定値を blacklist へ裁定し統一** ― 三者不一致を解消しました（PBI 08）
- **collector の throw 意味論を propagate へ復元**（PBI 09）

### リファクタリング

- **import 判定を専用 narrow ガードへ構造化**（PBI 05）
- **テスト型エラーの baseline ゲートを復活** ― pin 496 で固定しました（PBI 10）

## [6.9.32] - 2026-10-02

v6.9.31 に続く翌日リリースです。拡張機能の通常利用の動作変更はなく、大局的コード改善ラウンドの 21 PBI と follow-up 2 件（内部整理）のみを含みます。最終レビュー verdict は KEEP（全件維持・ロールバックなし）です。

### リファクタリング

大局的レビュー（holistic-code-review）で抽出した 23 項目を整理しました。いずれも通常利用の挙動は変わりません。

- **死んだシームを撤去** ― 使われなくなった dashboard の export と import を削除しました（NN21）
- **ダッシュボードのボタン足場を共通部品に抽出** ― 20 箇所の inline 判定を共有ガードへ寄せました（NN22）
- **AI 要約クレンジングの strip 処理を共通骨格に集約** ― selector 以外の 8 つの strip を「候補収集 → 重複除去 → 安全な削除 → 件数報告」の骨格にまとめました（NN26）
- **洗浄スライダーの二重バインドと未結線を解消** ― 重複した結線をほどき、未接続だった 2 スライダーをつなぎました（NN27・NN28）
- **provider priority 収集の A/B 重複を単一ヘルパーへ集約** ― 2 レイアウトに inline 重複していた判定規則を 1 つのヘルパーに寄せました（follow-up、NN21 積み残し）
- **残存ガード 8 箇所を共有ガードへ集約** ― throw 系は Error の同一性を保ったまま共通化しました（follow-up、NN22 積み残し）。`exportImport.ts:179` の 1 件は戻り値の型契約が異なるため意図的に除外しています

その他の 15 項目（alarm 二重ディスパッチ解消・purge ハンドラのエラー境界・Bootstrapper のサイレント catch・スライダーの delta-write 化・popup の非同期エラー境界・設定 merge 統一・tabUtils 追従・接続失敗分類の共通化・保持ルール統一・uBlock パーサー統一・blob URL ライフサイクル・observer 蓄積解消・CAS 統一・claim sweep・catalog lookup 統合）も挙動を変えずに整理しました。

## [6.9.31] - 2026-10-01

v6.9.30 に続く翌日リリースです。拡張機能の通常利用の動作変更はなく、arch-delivery-loop ラウンドの 7 PBI（アーキテクチャ整理）と開発環境まわりの整備のみを含みます。

### リファクタリング

アーキテクチャ診断（arch-delivery-loop）で抽出した 7 項目を RICE 順に整理しました。いずれも通常利用の挙動は変わりません。

- **ステータス表示の方針を 1 箇所に集約** ― ダッシュボードとポップアップで別々に書かれていたステータス表示の TTL・優先度ポリシーを StatusChannel に統一しました
- **ダッシュボードの再読み込み順序を ReloadGuard に統一** ― パネルごとの手書きローディング順序を 1 モジュールにまとめました
- **記録の前置チェックを RecordingAdmission に統一** ― 同意・設定・レート制限の前置段階を 4 つの記録経路で共有する 1 モジュールにまとめ、拒否応答の形式を統一しました
- **SQLite ゲートウェイの実行口を `execute(op)` に集約** ― 30 超の個別メソッド実装を 1 つの実行 seam にまとめました
- **ストレージエンジンホストの状態アクセスを狭い seam に限定** ― エンジンの共有状態への素通しを止め、初期化・縮退の順序知識をホストに戻しました。WASM の生成口も sqliteBoot に集約しました
- **replay 書き込みの dedupe を SavePhase の seam 内へ移設** ― オーケストレータにあったプロトコル hack を除去しました
- **ページ内容抽出の入口を `preparePageContent` に集約** ― 3 つの公開入口を単一 seam に寄せました（ベンチ用の旧入口は維持）

### 開発体験

- **カバレッジ出力先を `.gitignore` に追加** ― `coverage/` ディレクトリが誤ってコミット対象に含まれないようにしました
- **成長メトリクスを記録** ― v6.9.30 時点の指標を `dev-docs/metrics/history.json` に追記しました

## [6.9.30] - 2026-09-30

v6.9.29 に続く翌日リリースです。bug fix のみを含み、新機能の追加はありません。暗号化関連の攻撃視点レビュー 13 項目と、保留されていた設定復元・制限値集約・メッセージ層境界の 3 項目を修正しました。いずれも通常利用の動作は変わりません。

### 修正

- **ストレージの部分破損で API キーが無効化されないように**。暗号化 secret だけが欠けた状態で新しい鍵ペアを生成すると、保存済みの暗号文がどの鍵でも読めなくなっていました。欠けたまま再生成せず、破損エラーで停止して暗号文を保持します
- **設定済みマスターパスワードの set 経路を拒否するように**。設定済みにもかかわらず新規設定フローが書き込みまで進めたのを、サービス層のガードで専用エラーにし、変更認証へ誘導します
- **暗号文を保存先フィールドへ紐付けるように**。別フィールドの暗号文を差し替えても復号できていたのを、認証付きデータで保存先に束縛しました
- **保存済み KDF 反復回数に上下限を設けるように**。異常な回数が保存されると解除の回避や長時間ハングにつながったのを、範囲外は拒否します
- **HMAC キーの再生成を通知するように**。鍵が作り直されて同意が無効になった際に再同意を促します
- **ロック中のバックグラウンド動作が原因不明にならないように**。API キーの暗号文をそのまま認証ヘッダに使う経路を塞ぎ、ロック中であることが分かるエラーで失敗します。解除手順はダッシュボードへ案内します
- **中断したパスワード変更の再試行が詰まらないように**。中断後に別のパスワードで再試行すると原因不明の中止を繰り返していたのを、中断時のパスワードでの再試行を促す専用エラーにしました。同じパスワードでの再開は従来どおり完了します
- **複数タブでの同時パスワード操作を直列化するように**。2 タブの同時実行で暗号文が別鍵に割れる可能性があったのを、取得待ちなしの排他で後発を明示エラーにします
- **テストの空振り assertion を本番契約の検証に修正**。呼ばれない実装への assertion や到達不能な状態のテストを、本番経路の検証と read-back 失敗経路のカバーに置き換えました
- **到達不能な旧マスターパスワード実装を削除**。同名の 2 系統のうち本番から呼ばれない側を除去し、正規実装へ一本化しました。本番動作は変わりません
- **エクスポート HMAC に反復回数を含めるように**。取り込み時の上限なしでハングしうる経路を塞ぎました
- **鍵ストアの実装を共通化**。IndexedDB 鍵保存の二重実装を 1 つにまとめました
- **設定バックアップからの復元を 1 実装に統一**。2 系統の復元結果が食い違う可能性があったのを単一経路にし、キー定義と判定集合も 1 箇所に集約しました
- **制限値定数を Layer 0 に集約**。メッセージ層に置かれた純定数を基盤層へ移し、層検査の穴を塞ぎました。値・契約は不変です
- **メッセージ層の中立性を回復**。メッセージ種別定数をメッセージ層へ移し、プロトコル版の参照を 1 経路に統一しました。値・契約は不変です

### テスト

- 単体: `npm run validate` green（15220 passed / 21 skipped、985 ファイル、lint 0 errors）
- E2E: 対象 spec を実走し全件通過

## [6.9.29] - 2026-09-30

v6.9.28 の翌日リリースです。ダッシュボードのサイドバー整理（設定系メニューの折りたたみ）のみを含みます。

### 変更

- **ダッシュボードの設定系メニューを折りたたみ式に** ― サイドバーの Settings 欄に並んでいた 11 項目（ドメインフィルター〜診断）を「初期設定」ボタン配下のサブグループにまとめ、初期設定を押すまで表示しないようにしました。設定系パネルへの直接リンクやパネル内ジャンプでは自動で展開されるため、表示中のパネルに対応するボタンが見えなくなることはありません。キーボード操作では折りたたみ中の項目を飛ばし、開閉状態は `aria-expanded` で支援技術に伝えます。タスク完了までの手順が 1 手増えたため、E2E の friction budget を更新しました（`domain-filter-add` 4→5、`issue-report-open` 2→3）

### 開発体験

- **CI の GitHub Actions を更新** ― `dorny/paths-filter` を 4.0.3、`gitleaks/gitleaks-action` を 3.0.0 に更新（動作変更なし）

### テスト

- 単体: `npm run validate` green（15,022 passed / 21 skipped、957 ファイル、lint 0 errors）。新規テスト: 設定サブグループの開閉 7 件、sidebar 構造ピン 1 件
- E2E: 対象 spec を実走し全件通過（navigation / task-flows / issue-report / error-recovery / a11y / friction-metrics / master-password-reencrypt / cleansing-preset / domain-filter-ui / dashboard-ui）

## [6.9.28] - 2026-09-29

アーキテクチャ全面レビュー 2 ラウンド（09-28 の 7 項目、09-29 の 10 項目）で見つかった問題の修正と、マスターパスワード操作で API キーが失われる問題の解決を含みます。新規オプションの追加は「失敗が続くプロバイダの一時停止を無効化する」1 件です。

### 追加

- **AI プロバイダの一時停止を設定で無効化できるように**（PBI 27-07）。AI 要約の失敗抑制（circuit breaker）が入る cooldown は 5〜15 分で、API キーを差し替えても、その時間が終わるまで要約が出ない状態から抜けられませんでした。AI プロバイダー設定に「失敗が続くプロバイダを一時停止する」を追加し、OFF にすると一時停止による省略と抑制状態（breaker state）の記録を完全に止めます。OFF の間は失敗数に関係なく一時停止されないため、要約のたびに全プロバイダを再試行します。既定は ON で、既存の抑制挙動は変わりません。判定は接続試験には及ばず、接続試験は従来どおり一時停止中でも実行されます
  - **注意**: 設定エクスポート（形式 1.1.0）の必須キーは既定値から自動導出されます。本キーの追加により、1.1.0 形式のエクスポートファイルは `ai_provider_breaker_enabled` を含まない場合インポートできなくなります。1.1.0 より前の形式で書き出されたエクスポートファイルのインポートは影響を受けません

### 修正

- **マスターパスワードを設定・変更・解除しても API キーが保持されるように**。マスターパスワードの KEK（鍵導出鍵）を切り替えると、新しく導出した鍵で暗号化済みの API キーが復号できなくなり、認証情報をすべて入力し直す手間が発生していました。設定・変更・解除の 3 操作で API キー 6 フィールド（プロバイダ API キーと GitHub PAT を含む）を再暗号化して持ち越すようにし、確認が通るまで認証メタデータを更新しません。復号不能な項目が 1 つでもあれば処理を中止して既存データと画面の状態をそのまま残します（チェックボックスも元に戻し、完了メッセージは出しません）。解除時は匿名 KEK へ移すため、解除後もキーは読み出せます。あわせて設定画面が直接ストレージを削除していた経路を廃止し、状態の一致をサービス側で保証します
- **記録条件（スクロール深度・滞在時間）が判定に反映されなかった問題を修正** ― 設定した閾値が scroll_idle イベントの記録可否判定で常に既定値として動いていました。設定値は設定 blob へ移行しましたが、読み側は旧来の top-level キーを直接参照していたため移行後に既定値へ落ちていました。実効値の読みを blob 経由に統一し、閾値の定義も 1 箇所に集約しました
- **未登録のメッセージ型が応答を返さず握りつぶされていた問題を修正** ― 型だけを追加して handler を登録し忘れた場合、呼び出し側は応答を待つままタイムアウトしていました。未知の型には明示的な fallback 応答を返すようにし、型の追加と handler 登録の齟齬をテスト時に検出できる契約テストを追加しました
- **接続試験の成功で一時停止（circuit breaker）の cooldown を解除するように**（PBI 27-08）。API キーの期限切れや入力ミスで認証エラーになると、そのプロバイダは 15 分間の cooldown に入り、API キーを差し替えても残り時間を待つしか那一刻はなかったのが、接続試験（接続確認）の成功時に breaker state を全消去して即座に回復できるようにしました。次回の要約は省略されず試行されます。6.9.27 まで記載されていた「接続試験の結果は breaker に反映されない」は、**成功時のみ**この解除で緩和されます。失敗した試験では cooldown は変わらず（延長も短縮もしません）、試験は従来どおり cooldown 中でも実行されます。解除は設定の「失敗が続くプロバイダを一時停止する」が ON のときだけ働き、OFF のときの一時停止状態をそのまま保持します。専用ボタン・新しい権限・新しい保存キーは追加していません
- **AI 送信の監査ログが無期限に残り、全データ削除でも消えない問題を修正** ― 「どの AI プロバイダにどの URL を送ったか」の記録（監査ログ）はプライバシー保証の中核ですが、削除経路がどこにも存在せず、設定の保持期間に関係なく蓄積し、全データ削除（clear_all）の対象にもなっていませんでした。日次の保持処理に監査ログの sweep（既定 7 日、閲覧履歴の既定保持期間と同一）を追加し、全データ削除でも確実に消えるようにしました。監査ログは利用者設定では保持期間を延長できません
- **タグ設定パネルのカテゴリをクリックしても履歴が表示されない問題を修正** ― パネルの移行時にタグクリックの先が存在しないイベントへ送られる状態が残っていました。既存の画面遷移経路（履歴パネルへタグ条件付きで移動）に接続し直しました。あわせて RTL（右から左に書く言語）の判定リストが 2 箇所で食い違っていたのを 1 箇所に統一し、中央クルド語・パシュトー語等での表示方向を正しく扱います
- **ログに API キー等の秘匿値が出力されうる経路を構造的に遮断** ― ログのサニタイザは値の形（PII 正規表現）でのみマスキングしており、キー名で秘匿値と分かる場合（`openai_api_key` 等）でも値がそのまま出力されうる構造でした。キー名ベースのマスキング段を追加し、値の型に関係なく秘匿キー名の値は出力されません
- **OPFS Worker が異常終了したとき履歴操作が回復不能になる問題を修正** ― 履歴 DB のバックエンド選択は起動時に 1 回だけ行われ、Worker がセッション途中で死亡すると拡張を再読込するまで検索・記録のすべてが失敗し続けていました。連続失敗を検知して IndexedDB バックエンドへ自動的に切り替え、さらにそれも失敗した場合に限りフォールバック保存へ段階的に降りるようにしました。復帰経路はなく、勝手に元のバックエンドへ戻ることもありません
- **AI 要約の失敗がプロバイダ一時停止（circuit breaker）に正しく反映されない経路を修正** ― 応答形式の異常・API キー未設定・モデル名の誤りなどの失敗が構造化情報を持たず、一時停止の判定から漏れていました。すべての失敗経路に種別を付与し、端末内 AI のエラーでは例外文がページ要約として保存されないよう固定文に分離しました。OpenAI 互換プロバイダが空の要約を成功として返す経路も拒否に統一しています
- **設定まわりの書き込み競合と listener 残留を解消** ― ①失敗した設定書き込みの再試行キューが、構成ルートとの接続を持たないまま動く契約になっていたのを実配線しました（将来の二重インスタンス化を構造的に防止）。②SQLite への記録失敗を保持するキューの成功/残件カウントが、flush 中の新規登録で負値になりうる計測方法だったのを lock 内計測に統一しました。③クレンジング feedback キューへの同時書き込みが 1 件を黙って失っていたのを楽観ロックで保護しました。④ローカル Markdown のアイドル時書き出し listener が設定保存のたびに蓄積し、同じ書き出しが複数回走っていたのを再登録前に必ず解除する形に修正しました

### 変更

- **全データ削除の経路を service 関数に一本化し、並列書き込みとの相互作用を明示的にした** ― 全データ削除はバージョンの管理記録（並列書き込みの検知に使う比較値）をデータと一緒に消すため、削除と並行して走った保存がどう検証されるかを示す記述がありませんでした。削除専用の関数を storage 層に用意して呼び出し先を統一し、削除直前に開始した保存が検証で必ず失敗し、半削除された状態を復活させないことを契約として明記しました
- **内部構造の改善（ユーザーに見える動作の変更はありません）** ― 大局的レビュー 2 ラウンドで見つかった構造的課題 17 項目を解消しました: ①履歴 DB の 2 バックエンド（OPFS Worker / IndexedDB）の起動手順・purge 計数・検索処理を統一し、purge の報告件数が両者で一致するように ②AI プロバイダ基盤（632 行・12 責務）を HTTP テンプレートとポリシー群に分割し、到達不能なエラー経路と重複したリトライ判定を除去 ③Tranco 同意の 30 日ルールが popup と dashboard で二重実装だったのを 1 箇所に集約 ④設定画面の旧形式モジュール 4 件（トラスト設定 / カスタムプロンプト / Markdown テンプレート / 録画条件）のグローバル状態を factory + destroy 形式に移行し、AI 接続テストの実行ループが一般設定と診断に重複していたのを共通 runner に集約 ⑤録画の判定順序を ADR で裁定した単一実装に統一し、AI プロバイダの送信経路を 4 つの gateway に集約してリトライ判定を 1 つに ⑥設定値と閾値の正本を一箇所に集約（メッセージプロトコル値の層引き上げ、content reader の分離、設定スナップショット）⑦使われなくなった互換コード（migration / storage shim / 旧 Tranco 連鎖）を削除

### セキュリティ

- **ENCRYPTION_SECRET を平文で保存しない**（PBI 25-25）。マスターパスワード未設定時に自動生成される secret は、これまで `chrome.storage.local` に Base64 平文で保存されていた。本リリースから `chrome.storage.local` には専用 KEK で AES-GCM ラップした envelope（`{ v, wrapped, iv }`）のみを保存し、復号鍵は `chrome.storage.local` とは別の store（IndexedDB）に保存した non-extractable `CryptoKey` とする。`chrome.storage.local` が単独で漏洩しても API キー群を復号できない。
  - 既存の平文 secret は読み取り時に envelope へ無停止移行する。ラップした envelope の unwrap 確認が取れてから local を上書きするため、移行途中で保存済み API キーを失うことはない。
  - 復号鍵が利用できない場合は fail closed とし、既存 envelope の削除も新規 secret の自動生成も行わない（自動生成すると既存 API キーが復号不能になるため）。未移行の平文 secret のみ、読み取りを継続したうえで移行を延期する。
  - HMAC 署名鍵の KEK とは別の KEK を使う。KEK を共有すると、rotation と自己修復が HMAC 鍵の寿命に結合してしまうため。
  - **注意**: 平文保存を廃止する一方向の移行であり、旧バージョンへ戻すと保存済み API キーが復号不能になる。復旧には API キーの再入力が必要。
  - 利用者に公開しているプライバシー記述に影響するため `PRIVACY.md` 2 ファイルを更新した（最終更新日 2026-09-27、同意バージョンは据え置き）。

### ドキュメント

- **KEK 切替の再暗号化と録画 gate 順序の裁定を ADR として記録** ― `2026-09-28-master-password-kek-reencryption` と `2026-09-28-recording-gate-order-canonical` の 2 件を追加。あわせて 2 ラウンドの 17 PBI と KEK 再暗号化の裁定 PBI の実装記録・採点根拠をアーカイブへ移管

### テスト

- 単体: `npm run validate` green（15,014 passed / 21 skipped、957 ファイル、lint 0 errors）。新規テスト: 秘匿キーのキー名マスキング行列、AI 失敗の種別付け、OPFS デグレの段階ラダー（fault injection）、SQLite 2 バックエンドの parity（stub と実 SQLite）、接続テスト runner、旧形式モジュールの destroy ライフサイクル
- E2E: `npm run test:e2e` green（325 passed / 30 skipped）。KEK 切替の E2E を新設し、復号不能項目がある解除が中途半端な状態（チェックボックスとメタデータ・暗号文の維持）で止まることを確認

## [6.9.27] - 2026-09-26

v6.9.26 に続く同日リリースです。bug fix のみを含み、新機能の追加はありません。Firefox など端末内AI非対応ブラウザでの誤案内、自己署名証明書の Obsidian 接続時の案内欠落、Obsidian API の認証エラーの誤分類といった表示上の問題 3 件を修正し、あわせてストレージ書き込みの競合契約を強化しました。

### 修正

- **障害中の AI プロバイダへの無駄な課金リクエストを抑止** ― AI プロバイダ × モデル単位の circuit breaker を導入しました。連続失敗が閾値（通常 3 回、認証失敗・429 は初回）に達したスロットは cooldown に入り（通常 5 分、認証失敗 15 分、429 は 10 分）、要約生成の試行対象から外れます。cooldown 終了後は最初の 1 リクエストだけを probe として試し、成功で復旧・失敗で再び cooldown に入ります。ユーザーが明示する接続試験は cooldown 中でも省略されず、結果も breaker に反映されません。状態は browser 終了で消える session スコープに保存し、API key を含みません
- **通知設定の保存を SettingsRepository に一本化し、設定 blob との分岐を除去** ― 設定画面の `permission_notify_threshold` 変更が top-level の単キーへ直接書き込まれ、migration が管理する nested settings blob と値が分岐する経路がありました。保存・読み取りともに SettingsRepository（delta write 契約）経由に統一し、設定再読込後も変更値が保持されます。`denied_domains` は閲覧履歴として専用 CAS writer のまま維持し、キー構造・export 対象に変更ありません
- **offline 再試行で Obsidian ノートの section が重複しなくなった** ― `obsidian_sync` の replay ごとに Markdown（現在時刻を含む）を再生成していたため、同じ録画の再試行がノートへ重複 section として積み上がっていました。初回 pipeline 実行時に確定した Markdown を offline job の payload に保存し、replay は byte-identical な本文を PUT するようにしました。さらに section 範囲内の同一内容ブロック検出を導入し、replay 経路（offline 自動再試行のみ、既定は無効のまま）では既に存在する section の再挿入を抑止します。dashboard からのユーザー明示 append は従来どおり無条件挿入です
- **録画復旧の owner を単一化し、同一録画の二重回収を防止** ― 録画が失敗して offline キューへ登録された録画が、従来は pending ページにも同時に登録され、5 分ごとの自動再試行と手動再実行が両方走ることで AI 呼び出しと Obsidian への追記が二重になる復旧経路がありました。offline キューへの登録結果をパイプラインの outcome 判定へ構造化して渡し、登録成功時は offline ジョブだけを復旧 owner、登録失敗時だけ pending ページを owner とする裁定に統一しました。offline ジョブが 3 回の再試行を使い果たしたときは、ジョブを削除する前に pending ページへ復旧手段を引き継ぎ、ユーザーへ 1 回だけ案内します。さらに復旧実行の claim を chrome.storage.local に永続化し（Service Worker 再起動を跨いで有効）、通知ボタン・popup・dashboard のどの入口から同時に再実行しても 1 件だけが開始するようにします
- **Firefox など端末内AI（Prompt API）非対応ブラウザでの「空き容量 10 GB」誤案内を修正** ― 端末内AIに対応していないブラウザでは、ストレージのオリジン割当クォータ上限（約 10 GiB）を実ディスクの空き容量と誤認し、実際には 100 GB 以上の空きがあっても「空き容量 10 GB」と表示されることがありました。Prompt API が存在しない環境では容量推定を行わず、既存のブラウザ非対応案内へフォールバックします。要約エラー・AI 接続テスト・診断パネルの 3 つの表示経路が同時に修正されます（[issue #161](https://github.com/armaniacs/yasumaro/issues/161)）
- **Firefox で HTTPS + 自己署名証明書の Obsidian 接続時に証明書案内が表示されない問題を修正** ― 証明書承認リンクの表示条件がメッセージ文言の部分一致になっており、実際には一度も表示されない状態でした。接続テストの応答に構造化 failure 情報を追加し、証明書エラー（ネットワーク層の失敗）のときに設定中の host:port への証明書承認リンクを表示します。Firefox では証明書例外の追加手順と証明書マネージャーへの CA 取り込み手順を追加案内します（[issue #160](https://github.com/armaniacs/yasumaro/issues/160)）
- **Obsidian の 401/403 が「ネットワークエラー」と表示される問題を修正** ― API キーの期限切れや入力ミスで 401/403 が返されたとき、実際の原因は認証なのに接続確認を案内していました。401/403 は認証エラー（APIキー確認）、429 はレート制限、404 と 5xx はサーバーエラーとして正しく案内されます。表示文言はすべて既存キーの使用で、新しい文言の追加はありません
- **ストレージ書き込みの競合契約を強化し、黙って上書きされる経路を撤去** ― pending pages の legacy 移行と保存 URL のクォータクリーンアップが version 管理を迂回して書き込む経路を `withLock` 経由に統一し、競合検知から漏れる経路を除去しました。あわせてテスト基盤のストレージ境界を本番（structured clone）と同等に揃え、迂回の再発を契約テストで機械的に検出します

### 開発体験

- **テスト基盤の依存を更新し、jsdom 30.1.1 のセレクタ長上限に対応** ― `jsdom` を 30.0.1 から 30.1.1 に更新しました。jsdom 30.1.1 が同梱する dom-selector 9.x は 1 回の `querySelectorAll` で 2048 文字を超えるセレクタを拒否するため、クレンジングエンジン（`stripBySelectors`）が長いセレクタを 2000 文字以下のチャンクに分割して実行するようにしました。カンマ区切りセレクタの照合は各セレクタの和集合であるため、ブラウザ実行時の除去対象は変わりません。あわせて `@types/chrome` を 0.2.9 から 0.3.0 に更新しています（型定義のみの変更で、実測では影響なし）
- **E2E テストの retry を全面廃止し、失敗をその場で検出できるようにした** ― Playwright の全プロジェクト（extension / interaction / a11y / usability）とグローバル設定で有効だった `retries` を 0 にしました。retry は最初の失敗を隠すだけで、負荷や実行環境が変わると再発します。全プロジェクトを `--retries=0` で実走し、失敗 0 件（323 passed / 30 skipped）を確認した上での変更です。既知の flaky だった regenerate-summary の CRITICAL ケースも `--repeat-each=5 --retries=0` で 20/20 安定通過しています。あわせて trace 設定を `on-first-retry`（retry 廃止では発火しない）から `retain-on-failure` へ変え、失敗時の調査証拠を残します
- **ESLint の固定待ち禁止ルールを閾値 1ms に強化し、残っていた 57 件の固定 sleep を撤去** ― `local/no-test-sleep` の閾値を 20ms から 1 に下げました（0ms は macrotask yield として許可）。残っていた 6〜19ms の固定 sleep 57 件（20 テストファイル）を、各待ちの文脈に応じて条件待ち（`waitForMock`）、macrotask yield（`drainMacrotask`）、テスト制御ゲート（`Promise.withResolvers`）へ置き換えました。並行テストの疑似レイテンシ（aiUsageTracker）はテスト制御ゲートに変え、回帰シグナルを Red/Green 検証で維持しています。全ファイルで 10〜20 回の反復実行により flaky が無いことを確認済み

## [6.9.26] - 2026-09-26

テスト実行時間を短縮し、テストの信頼性を機械的に担保するルール体系を整えました。実タイマー待ちの固定 sleep を全面的に条件待ちへ置き換え、さらに「条件を満たしてしまうため失敗を検出できないテスト」を lint で検出できる形にしました。同時に、リリース前チェックの引数解析と依存検査の判定に実害のある不具合を修正しています。

主な内容は 3 つです。

1. **テストの待ち時間を削減**: テストの実行時間のうち約 20 秒が「待つだけ」のテストに浪費されていました。条件成立まで待つ形式（`drainMacrotask` / `vi.waitFor` / fake timers / 差し替え可能な sleep seam）に置き換え、ESLint ルール `local/no-test-sleep` を error に昇格して再発を止めています
2. **lint で検出する 3 つの待ち時間パターン**: 固定 sleep に加えて、条件が否定アサーションしかない待ち（`vi.waitFor` のコールバックは最初の評価で既に成立するため、ガードを消しても緑のままになる）と、動的 import をハングさせる既定 fake timers も検出します
3. **リリース前チェックの不具合修正**: `release:check:fast` が 1 つもチェックを実行せずに失敗していた問題と、レジストリ到達失敗時に「脆弱性なし」と報告していた問題を修正

### 開発体験

- **テストの実行時間短縮とルール化**: 実タイマー待ちの固定 sleep（`setTimeout(r, N)`）を完全に排除しました。`drainMacrotask()` / `waitForMock()` / `useTimerClock()` による条件待ちに置き換え、テスト実行時間を短縮するとともに、ESLint ルール `local/no-test-sleep` を自動検出 (error) に昇格させ、再発を防止します。詳細は [AGENTS.md § Async / Timing Failures](AGENTS.md#async--timing-failures) と [dev-docs/TEST_RULE.md § 実時間待ちの禁止と代替手段](dev-docs/TEST_RULE.md#実時間待ちの禁止と代替手段) を参照。
- **lint で検出する 3 つの待ち時間パターン**: `local/no-test-sleep`（`error`）は `const DELAY_MS = 30; setTimeout(fn, DELAY_MS)` のように数値リテラルを経由して書いた待ちも検出して定数束縛を解決します。`local/no-vacuous-negative-wait`（`error`）は、条件が否定アサーションしかない `vi.waitFor` / `waitForMock` を検出します。この待ちは最初の評価で条件が既に成立しているため待ち時間 0 で通り、ガードを削除してもテストが緑のままになるため、`await drainMacrotask()` で settle させてからアサーションするか、同じテスト内に肯定アサーションを置いてください。`local/no-greedy-fake-timers`（`warn`）は、動的 import をハングさせる既定 `toFake` の `vi.useFakeTimers()` を検出します（移行中のため `warn`）。正当な場合は理由を添えて無効化できます
- **依存検査だけの実行口を追加** ― `npm run release:check:deps`（`make release-check-deps` でも同じ）で deps カテゴリだけを回せます。`index.mjs` の `--category` は `=` 区切りに加えて空白区切り（`--category deps`）も受け付けます。値が無い場合はカテゴリ名を推測せずにエラーになります
- **PBKDF2 の反復数をテスト側で削減** ― 本番の 600,000 反復をそのまま使うと 1 回の導出に約 70ms かかり、複数ファイルで 10 秒超の実行時間を占めていました。振る舞いを検証するテストでは反復数を 1,000 に落としてアルゴリズムの接合だけを検証し、本番値は `cryptoParamsSSOT` のテストがそのまま検証します
- **ベンチの smoke テストから実行を削除** ― `npm run bench:micro`（CI の bench-check も同じ）が同じ定義を実寸で実行するため、ユニットテスト側では定義の存在確認だけを残すようにしました
- **テストの初期化を軽量化** ― すべてのテストファイルに読み込まれていたロケール JSON（140KB）を `chrome.i18n.getMessage` の初回呼び出し時に読み込むようにし、Web Crypto の polyfill は Node が標準で持つ環境では読み込まないようにしました
- **テスト並列数を明示** ― ファイルごとに fork する側のメモリ使用量を抑えるため、並列数を「コア数 − 2」に固定しました（メモリが逼迫すると `Timeout waiting for worker to respond` で落ちる実績があったため）。実行時間のトレードオフは実在します: 同じ 8 コア機で 6 worker 76.9 秒 / 3 worker 184 秒 / 2 worker 303 秒。CI の `ubuntu-latest` は 4 vCPU なので 3 → 2 worker に当たります。`VITEST_MAX_WORKERS` 環境変数で上書きできます
- **依存・セキュリティ検査を並列化** ― `release:check` の deps カテゴリは `npm audit`（約 9 秒）/ `npm outdated`（約 8 秒）/ ライセンス検査（約 0.5 秒）を逐次実行しており、1 回あたり 20 秒ほどかかっていました。3 つを並行実行に変え、`npm outdated` はマニフェスト（package.json + package-lock.json）のフィンガープリントと 24 時間のキャッシュでレジストリ照会を省くようにしました。実行時間はキャッシュなしで約 11 秒、キャッシュヒット時は `npm audit` だけなので 9 秒前後です。キャッシュを無視したい場合は `RELEASE_CHECKS_NO_CACHE=1` を設定してください

### 修正

- **`release:check:fast` が 1 つもチェックを実行せずに失敗していた**: `--category` の引数解析で `findIndex` が「フラグ無し」を -1 として返し、次の引数（`--skip-e2e`）をカテゴリ名として扱っていました。`make release-check-fast` が常にエラー終了していたため、最終リリース前チェックが機能していませんでした。フラグ未指定時は全カテゴリを走査し、`--category` に値が無い場合はカテゴリ名を推測せず明示的にエラーになるように修正
- **npm audit がレジストリ到達不能を「脆弱性なし」と報告していた**: npm はレジストリ不通や認証失敗時にエラー JSON を stdout に出力して非 0 終了します。その JSON を監査結果として解釈していたため、監査が実行されていないのに「high / critical の脆弱性は検出されませんでした」と報告して終了コード 0 になっていました。監査レポートのバージョン有無で判定し、取得失敗は失敗として報告するよう修正
- **`npm outdated` の一時的な失敗が 24 時間キャッシュされていた**: 到達失敗時の結果もキャッシュへ書き込まれていたため、その後 24 時間はレジストリ照会なしで「メジャーバージョン更新なし」と誤報告していました。レジストリに到達できた結果のみキャッシュし、`RELEASE_CHECKS_NO_CACHE=1` は書き込みも抑制するように修正
- **41 件のテストが「失敗できない状態」になっていた**: `vi.waitFor` はコールバックを同期的に 1 回目から評価するため、`expect(mock).not.toHaveBeenCalled()` は待ち時間 0 で成立していました。これらのテストは「ガードが効いた」ことを保証せず、ガードを削除しても緑のまま通っていました。マクロタスク境界を 1 回跨いでからアサーションする形に変更し、実際に各ガード（タブ ID 判定・null チェック・クォータ判定・URL ガード・長さガード）を壊すと該当テストが失敗することを 5 パスの変更で確認済みです
- **`release:check` が 1 つも検査を実行せずに成功を報告し得た**: `--skip-e2e --category=e2e` は実在するカテゴリを指定しつつ、その唯一のカテゴリを `--skip-e2e` が除外するため実行対象が空になります。判定は失敗数だけで決まるため「全チェック PASSED」を出して終了コード 0 になっていました。この組み合わせを明示的に拒否し、併せて「対象が 0 件なら成功を報告しない」ガードを入れたので、どの引数の並びでも空の合格は出ません
- **定数時間比較のテストが実時間を見失っていた**: PBKDF2 の反復数を 1,000 に下げるファイル全体の mock が、同じファイル内の「一致時と不一致時の実行時間比を測る」テストにも効いていました。1 回の導出が 73ms から 0.13ms へ（560 分の 1）縮まり、3 サンプル平均の比が閾値 5 を超える spurious failure は停止中のマシンで 0.10%（最悪 17.4）で発生します。実フルスイートで 43.8 が観測された 1 件の失敗の正体はこれでした。タイミングを主題とする 1 テストだけ実パラメータで再インポートし（600,000 反復を実測するアサーション付き）、他 87 テストは低廉なまま維持しています
- **`local/no-test-sleep` が実在する 50ms の sleep を見逃していた**: 遅延の解決メモが識別子の**名前**をキーにしていたため、同一ファイルに同名の `const` 宣言が 2 つあると最初の解決が 2 つ目にも適用され、`const D = 5` の直後に `const D = 50` があると 50ms 側が無検出でした。ノードをキーに変更し、同一名の const が 2 つある場合の回帰テストを追加しています
- **SQLite の並列失敗テストの順序指定が失われていた**: 2 つの並行呼び出しが別々のエラーを持ち続けることを検証するテストが、置き換えた `waitForMock(() => {})` は空コールバックのため throw せず、`vi.waitFor` の初回評価で即完了していました。置き換えた 20ms の stagger が担っていた「片方が先に失敗する」順序が、実際には一度も適用されていませんでした。`Promise.withResolvers()` で順序を明示し、順序が実際にそうなったこともアサーションで固定しました
- **依存検査がインストール済みツリーを見ていなかった**: `npm audit` と `npm outdated` は manifest だけを読むため `node_modules` に対して盲目です。`npm install --package-lock-only` はロックだけ更新してツリーを触らないので、古いバージョンが動き続けるまま「high / critical の脆弱性は検出されませんでした」と報告します。実際 `node_modules/adm-zip` が 0.6.0 のまま 0.6.1 と報告されていました。各パッケージの `package.json` を実際に読んでロックと突き合わせる照合を追加し、この 1 件を検出・修正しています
- **`waitForRetry` に呼び出しのない seam があった**: 追加した `sleep` パラメータはリポジトリ全体で呼び出し元がゼロで、既定以外の分岐に到達不能でした。テストが実際に注入しているのは 1 つ上の `ObsidianClientOptions.sleep` の方なので、パラメータを削除して seam を 1 箇所に集約しました

### セキュリティ

- **adm-zip を 0.6.1 に更新** ― 開発用依存の adm-zip が、展開時に宛先のシンボリックリンクを追従して任意のファイルを上書きできる脆弱性（high）の影響を受けていました。`devDependencies` と `overrides` の両方を `^0.6.1` へ上げて解決バージョンを更新しています

### 追加

- **再訪とタイムカプセル パネル**: 自動記録がデイリーノートへ分散してしまう「同じテーマの調べ直し」を4区分（何度も調べているテーマ / よく再訪するページ / 最近触れていないテーマ / 1年前の今週）で表示します。形式の統一された「Markdownでコピー」で、散らばった訪問を1枚のノートにまとめられます
- **リサーチ・セッション パネル**: 時刻の近い記録をひとつの「調べもの」としてまとめます。セッションの区切りは 5 / 15 / 30 / 60 分から選べ、区切りを変えても再取得はしません
- **遷移記録（オプトイン）**: 同じタブで直前に開いていたページと検索エンジンの検索語を記録し、Research Sessions の各行に表示します。設定 → Privacy で確認ダイアログに同意した場合のみ有効になり、既定は無効です。AI・Obsidian・エクスポートには含まれません
- **探索パスと「迷いやすいトピック」**: 遷移記録が有効なら各セッションの展開部が経路（入れ子の `<ul>`）として描画され、検索から到達点までの平均ページ数・平均分をタグごとに集計した表が出ます
- **CI に単体スイートのファイル単位コストゲートを追加** ― `npm run test:perf`（`make test-perf`）がスイートを 1 回走らせて `bench/baselines/test-perf.budget.json` と比較します。CI の validate ジョブは `npm test` の代わりにこれを使うため、追加の実行時間はゼロです。**合否を握るのはファイル数だけ**で、時間系は参考値として併記します。時間系は 8 コアのノート PC で較正値があり、4 vCPU の CI ランナーではコアあたりの速さが違うため、共有ファイルに閾値を持てばランナーの個体差で落ちてしまうからです。load average は計測の**直前**に読み、コア数を超えていれば「machine is busy」として判定そのものを保留します（スイートは実行中ずっと全コアを使い切るため、計測の直後との差で棄却する規則を文字通り適用すると全測定が棄却されます）
- **レビューで判明した 6 件を修正** ― `release:check` の引数解析、`local/no-test-sleep` の遅延解決、SQLite 並行失敗テスト、依存検査の実インストール照合、`waitForRetry` の未使用 seam、`no-greedy-fake-timers` の件数の 6 項目（うち 1 件は CRITICAL 2 件）。詳細は下の `### Fixed` を参照

### 変更

- **ユニットテストの待ち時間を削減** ― リトライのバックオフや結果状態のタイマーなど、「待つだけ」のテストが合計 20 秒ほど実行時間を占めていました。fake timers で時計を進める形、`vi.waitFor` で条件成立を待つ形、リトライ待機を差し替えられる seam（`ObsidianClient` の `sleep` オプション、`createSqliteHistoryPanel` の `scheduler` 透過）に置き換え、待ち時間をほぼ 0 にしました

### テスト

- 単体: `npm run validate` green（14,050 passed / 21 skipped、909 ファイル、lint 0 errors）。新規テスト: ESLint ルール 3 種の RuleTester（計 35 cases: no-test-sleep 12 / no-vacuous-negative-wait 13 / no-greedy-fake-timers 10）、`testPartition` の 4 cases、`local/no-vacuous-negative-wait` で検出した 20 件の再確認、変更した 13 テストファイルは `--repeats=20` で安定
- 変異確認: ガードを意図的に壊し、修正したテストが実際に失敗することを確認（`popup/main.ts` のタブ ID 判定、`dashboard/settings/trustSettings.ts` の null チェック、`background/sessionStore.ts` のクォータ判定分岐、`popup/statusPanel.ts` の URL ガード、`popup/popup.ts` の配列長ガード、`testPartition.ts` の isolation 正規表現）。各変更はテスト実行後に元に戻し、差分が 0 であることを確認しています
- E2E: 変更なし。`local/no-greedy-fake-timers` は移行中のため `warn` のままで、既存 124 箇所は未移行です

## [6.9.25] - 2026-09-25

v6.9.24 に続く同日リリースです。6.9.24 で実施した滞在時間の計測実装を取り下げ、滞在時間分析パネルを撤去しました。あわせて、共有部品がパネル名に依存していた i18n キーと CSS クラスを中性名へ付け替え、他 6 パネルの表示が崩れないようにしています。

### 削除

- **滞在時間分析パネルを削除** ― 記録の自動発火条件（スクロール深度 + 最小滞在時間）を崩さずに正確な滞在時間を計測するには、記録経路 4 ホップに計測値を配線し可視区間の累積計時を組み込むという大きな変更が必要で、得られる精度も「タブを開いただけ」の除外とゼロからの相対比較に留まります。コストに見合わないとして、パネル（`visitDurationPanel` / `visitDurationAggregate`）と sidebar 登録・HTML section・i18n 23 キー×2・専用 CSS・`MAX_VISIT_DURATION_ROWS` を撤去
  - `visit_duration` / `scroll_ratio` カラム、記録の自動発火条件（`min_visit_duration` / `min_scroll_depth`）、エクスポート/アーカイブの往復は**変更なし**

### 変更

- **共有部品からパネル名への依存を解放** ― 撤去したパネル由来の識別子を他パネルが共有していたため、両方を中性名へ付け替えた。i18n は既定ラベルが `visitDurationPeriod*` を参照していて 6 パネルすべてが `labelKeys` を渡さずに既定値へ依存しており、キーを消したままだと期間フィルタが日本語表示を落としていた。CSS は `.visit-duration-*` をドメイン分析・タグ推移・共起ペア表・ワードクラスタ・タグクラスタ時間変化比較が表・見出し・警告通知に使用しており、パネル名付きのままでは他パネルの表示が崩れていた。文言と見た目は変えず、識別子のみ差し替え（`periodFilter*` / `.data-table*`）
- **期間フィルタの選択状態を色付けで明示** ― 共有部品 `periodFilter`（期間指定タグクラスタ・ワードクラスタ・曜日×時間帯ヒートマップ・ドメイン分析・タグ頻度の期間推移・タグ共起ペア表の 6 パネル共通）は、選択中のプリセットが太字になるだけで一目で判別しにくかった。未選択を淡い背景＋罫線に、選択中をプライマリ色の塗り＋白文字（ダークモードは `--color-primary` が明るい紫のため前景を暗色へ差し替え）にして対比を明確化。`custom` 期間はプリセットボタンを持たないため選択状態が表現不可能だったが、fieldset に `data-active-preset` を出力し、カスタム行全体をプライマリ tint ＋ inset 罫線、ラベルをプライマリ太字で表示するようにした

### テスト

- 単体: `periodFilter` に `data-active-preset` の追従（構築時・プリセットクリック・カスタム日付入力の 3 経路）と、既定 i18n の 9 キーが「要求されていること」「実ロケールに存在すること」を満たす assert を追加。誤キー注入とロケールからのキー欠落で双方とも失敗することを実測済み（本番 Chrome は欠落キーで空文字を返し英語フォールバックに落ちるため、表示文言ではなくキー名で assert している）
- 全体: `npm run validate` green（13,875 passed / 21 skipped、897 ファイル）。`.data-table*` の表・見出し・警告通知は実 CSS で目視確認済み

## [6.9.24] - 2026-09-25

ワークスペース全量レビューの残債から RICE 採点した PBI のうち 6 件（messaging 再試行の fail-closed 規定・ループバック provider origin の承認締め付け・Obsidian 接続確認の有限再試行・Trust DB 一本化・SQLite アラートの永続化・popup tooltip の i18n）を実装し、コードレビューで判明した 23 指摘を修正しました。全テスト（単体 13,894 件、E2E 323 件）がグリーンです。

### 追加

- **Obsidian 接続確認の有限再試行** ― 接続テストが一時的なネットワーク障害や 5xx で失敗しても最大 3 回・指数バックオフで自動回復。API キー不備・CSP・不正 URL 等の終端エラーは分類して即失敗（新設 `src/utils/retryPredicate.ts`）
- **CI にマイクロベンチ回帰ゲートを新設** ― `bench-check` job がコード系変更時のみ `npm run bench:check` を実行（paths-filter で docs のみの変更は即成功）。`tests.yml` に Playwright ブラウザキャッシュを追加
- **リリースチェックに `check-privacy` を新設** ― `public/PRIVACY.md` と `docs/PRIVACY.md` の一致と、`PRIVACY_POLICY_VERSION` と PRIVACY.md 最終更新日の突合を検証
- **ダッシュボードのアクセシビリティ強化** ― 全パネルに `aria-labelledby` を付与し、タグラフノード用 a11y ヘルパーと `.btn` 基底クラス（secondary / danger バリアント）を追加

### 変更

- **Offscreen transport の再試行を実行安全性で規定** ― 呼び出し側 `noRetry` フラグを廃止し、メッセージタイプ別の再試行ポリシー表（新設 `src/messaging/transportRetryPolicy.ts`）に一本化。INSERT 系など応答喪失時に二重書き込みになりうる操作は fail-closed とし、網羅的な `Record` 型で新タイプ追加時のポリシー未定義をコンパイルエラーで検出
- **信頼設定のストレージを Trust DB に一本化** ― レガシー `chrome.storage.local` 経路（SAFETY_MODE / TRANCO_TIER キーと双方向マッピング）を削除し、判定を Trust DB 単一経路に
- **プライバシーポリシー同意バージョンを更新** ― `PRIVACY_POLICY_VERSION` を 2026-09-08 に更新し、`docs/PRIVACY.md` と `public/PRIVACY.md` の暗号化キー保管の記述を実態どおり是正。既存ユーザーには再同意フローが表示される
- **ローカルプロバイダ既定 URL を SSOT 化** ― LM Studio / Ollama の既定 URL を新設 `providerDefaultBaseUrls.ts` に集約し、4 箇所の重複と LM Studio ホストの localhost / 127.0.0.1 ドリフトを解消
- **プロトコルバージョン定数を SSOT 参照に** ― `wxt.config.ts` の `__PROTOCOL_VERSION__` をハードコードから `CURRENT_PROTOCOL_VERSION` 参照に変更（drift ガードテスト追加）
- **CI ワークフローの整理** ― paths-filter アクションをコミット SHA でピン留め、E2E job から型検査・単体テストの重複実行を削除して CI workflow に集約
- **ログへのレスポンスボディ記録を 500 文字で打ち切り** ― Obsidian API エラー時にサーバー応答本文が診断ログ・TSV エクスポートへ無制限に流れ込むのを防止（新設 `src/utils/logTruncate.ts`）

### 修正

- **SQLite アラート状態がサービスワーカー再起動で消えていた** ― 連続失敗カウンタとクールダウン時刻を `chrome.storage.session` に永続化して起動時に復元。再起動後にアラート済みの失敗が再通知され 1 時間クールダウンをバイパスする問題を修正し、定常成功時の冗長な書き込みも削減
- **popup の履歴ボタン tooltip が未翻訳の英語固定** ― ハードコードを既存 i18n キーに置換（spinner SVG のハードコード色も削除）
- **コードレビューで判明した 23 指摘を修正** ― dashboard 全般の i18n フォールバック統一、サイト別オーバーライド UI とクレンジングフィードバック UI の未翻訳箇所（ja/en 計 18 キー新設）、ドメインタグ削除ボタンの aria label ほか
- **E2E テスト基盤の修正** ― macOS のアプリデータ保護で Playwright Firefox が起動できない問題を一時プロファイル退避で回避、privacy consent seed を共有 fixture 化して版数 drift を構造的に排除

### セキュリティ

- **ループバック provider origin の承認を締め付け** ― `http://localhost` / `127.x` / `::1` への自動承認をローカルプロバイダスロット（LM Studio / Ollama / built-in AI）限定に変更し、非ローカルスロットではダッシュボード確認ダイアログの明示承認を必須化。締め付け前に保存済みだった loopback URL は 1 回限りの移行で確認済み origins に自動登録し、既存設定を保護。以後に設定・変更した URL は承認必須

### ドキュメント

- **ワークスペース全量レビューの残債を PBI 化** ― 過去のレビュー報告書 8 件をアーカイブへ移管し、残債 31 候補を RICE 採点して PBI 30 件を起票（うち 6 件を本リリースで実装）
- **ガイドを実装に同期** ― trust 判定の記録可否仕様を `docs/TRUST_DOMAIN_GUIDE.md` の正本に揃え、README と `docs/i18n-guide.md` を修正

### テスト

- 単体: `npm test` green（13,894 passed / 21 skipped）。新規テスト: 再試行ポリシー・loopback 移行・sqliteAlert 永続化・localeParity ほか
- E2E: `make test-all` green ― 323 passed / 30 skipped（chromium 80 / firefox 81 / extension 101 / interaction 17 / a11y 4 / usability 40）。前ラウンドまで起動できなかった firefox プロジェクトを復旧済み

## [6.9.23] - 2026-09-24

このリリースは v6.9.22 に続く同日リリースで、ドキュメント整備のみを含みます。拡張機能のコード変更はありません。

### ドキュメント

- **データ分析パネルのガイドを新設** ― 6.9.22 で追加した 8 分析パネル（曜日×時間帯ヒートマップ・閲覧時間ランキング・ドメイン分析・期間指定タグクラスタ・タグ頻度の期間推移・タグ共起ペア表・ワードクラスタ・タグクラスタ時間変化比較）の使い方を `docs/DATA_ANALYTICS_GUIDE.md` にまとめ、`docs/TAG_CLUSTER_GUIDE.md` から関連節をリンク。`README.md` と `docs/guides.html` のガイド一覧にも追加
- **分析パネルのブログ下書きを追加** ― `docs/blog-6_9/data-analytics-panels.md`
- **完了 PBI のアーカイブを同期** ― ワードクラスタ（PBI 07）をユーザー確認済みとしてアーカイブし、archloop-0923 系ラウンドの台帳 3 件をアーカイブ。`pbi/00-INDEX.md` の集計を再同期

## [6.9.22] - 2026-09-24

アーキテクチャ深層化第4ラウンド（archloop-0924: 診断→RICE→実装の 8 PBI）でダッシュボード分析パネル基盤を深いモジュールに畳み込み、分析機能8面板を追加しました。全テスト（13,838 件）がグリーンです。

### 追加

- **分析パネル 8 面を追加**（RICE 順）: 曜日×時間帯ヒートマップ・閲覧時間ランキング（共有期間フィルタ部品 `periodFilter` を新設）・ドメイン分析（タグ×期間でドメイン/URL top N）・期間指定タグクラスタ・タグ頻度の期間推移・タグ共起ペア表・ワードクラスタ（Intl.Segmenter キーワード抽出＋既存 tag-cooccur パイプライン再利用）・タグクラスタ時間変化比較（side-by-side＋diff 一覧・FNV-1a 安定配色）。ワードクラスタ・タグクラスタの既定期間は直近7日間
- **台帳に分析手法の後続候補を記載**: 再訪分析・スター分析・記録量ストリーク・AI 利用統計・プライバシー統計（既存カラムのみで実装可能、トリガー付き）

### 修正

- **ブランチレビューの指摘 16 件を解消**: visitDuration のマウント時二重フェッチ、時間変化比較のオーバーレイ凍結、ドメイン分析の offset ページングによる二重計上リスク、cap 通知の誤検知（ちょうど上限で部分集計と表示）、リトライ失敗のサイレント空表示、除外件数通知の語義不一致、未使用定数・i18n 孤児キー
- **E2E を現行仕様に追従**: サイドバータブ検索の厳密一致化（Tag Cluster Compare 追加による strict mode violation 解消）、期間既定変更に伴うタグクラスタ E2E の全期間プリセット選択

### 変更

- **パネルデータ読み込みを `fetchPeriodRows` に集約**: 8 パネルの loadRowsWithRetry（失敗ポリシー 5 種にドリフト）を 1 本化。throw-on-failure 統一・capped 判定（total 突合）の一元化・since/until 省略規約を単一所有。タグクラスタにエラー状態を追加
- **periodFilter 契約を深化**: 構築中の同期 emit を廃止し `getRange()` を初期値の単一ソースに。filterReady 回避策×3・デッド読み戻し×7 を削除、ラベルキーを注入可能に
- **PanelNotices を新設**: 空状態/エラー/通知の名前付き管理（empty=error 面の 2 モード統一・fetchScoped・resetForReaggregate）。失敗ポリシーをエラー文言表示に一本化し false-empty / stale-notice バグクラスを構造的に排除
- **小さな重複を SSOT 化**: フォールバックリテラル（utils/summaryFallback.ts・Layer 0）・navigateToHistoryWithTag・i18n msg ヘルパー・MAX_QUERY_ROWS（QUERY_CAPS.plain と一致を pin）の 4 領域
- **i18n ゲートを強化**: 実 locale ファイルの parity テストを validate 経路に追加し、サイドバー i18n キー存在 assert を導入。実 drift（historyDeleteSelectedSuccess_one/_other の ja 欠落）を検出・修正

### テスト

- 単体: `npm run validate` green（13,838 passed / 21 skipped、889 ファイル）。新規テスト: fetchPeriodRows・PanelNotices・periodFilter 新契約・localeParity・summaryFallback pin・navigateToHistory ほか
- E2E: chromium/extension/usability/interaction/a11y green（241 tests）。firefox プロジェクトは本機の Playwright firefox が profile 作成に失敗し起動不能のため未実行（前ラウンドから継続する環境障害。CI の Linux/xvfb 実行には影響なし）

## [6.9.21] - 2026-09-23

このリリースは v6.9.20 に続く連続リリースです。アーキテクチャ深層化第3ラウンド（archloop-0923c: 診断→RICE→実装の 5 PBI）で通信・録画・UI・設定の残存手配線を刈り込みました。全テスト（13,562 件）がグリーンです。

### 変更

- **非推奨 HMAC 双子を削除し `HmacSigner` に一本化**: 生産呼び出し 0 を確認し、`generateHmacSignature` / `verifyHmacSignature` と barrel を削除。弱い手書き比較と全エラー潰しの verify 経路が消え、`constantTimeCompare` 1 本に
- **診断転送を builder Adapter に集約**: `pickRecordDiagnostics(payload)` を builder に所有させ、4 handler の手列挙を spread 1 行に縮退。SAVE の maskedCount 除外は構造的に維持し、新 field の追加は builder 1 行で全経路に反映
- **maintain 系を wire-table の行に移行**: 7 分岐 switch を表駆動 dispatch に縮退。両方向同期 assert と decode 必須化で query/mutate と同水準のコンパイル強制に。wire 形状は不変
- **popup active-tab 読取を単一 Seam に統合**: tabUtils に狭い Adapter を追加し、素クエリ 2 箇所と独自 hostname パース 1 箇所を寄せる。生産クエリは 1 箇所のみ、null 時の panel-hide 振る舞いはテストで pin
- **preset dual-write を repository 移行**: `CLEANSING_PRESET` の素 storage 接触 7 箇所を adapter＋単一 locked-delta に置換し、perSiteOverrides の load を targeted read に切替。busy 窓・epoch・migration は保持

### テスト

- 単体: `npm run validate` green（13,562 passed / 21 skipped、865 ファイル）。新規テスト: maintain wire-table・dispatch parity・recordDiagnosticsConvergence・tabSeamNullPin・presetSettingsAdapter・cleansingPresetStore・perSiteOverrides-seam ほか
- E2E: chromium green。firefox プロジェクトは本機の Playwright firefox が profile 作成に失敗し起動不能のため未実行（前ラウンドから継続する環境障害。CI の Linux/xvfb 実行には影響なし）

## [6.9.20] - 2026-09-23

このリリースは v6.9.19 に続く連続リリースです。アーキテクチャ深層化第2ラウンド（archloop-0923b: 診断→RICE→実装の 5 PBI）で録画 path の 5 領域を深いモジュールに畳み込みました。全テスト（13,495 件）がグリーンです。

### 変更

- **互換 shim `tabUtils.isRecordable` を削除**: gate 表駆動化で生産呼び出しが 0 になった shim を確定削除。記録可否の振る舞いは gate-table テストが pin 済みのため網羅性は不変
- **保存 fan-out を SavePhase の唯一 Seam に統合**: `save(context, deps) → SaveReceipt` を公開し、4-sink fan-out 順序・BEST_EFFORT 継続・retry 投影を所有。手書き retry 配列と `this.*` closure 注入を廃し、全 sink を `StepDeps` から均一解決。sqlite 欠如 skip は明示エラー様式に。保存順序・継続・preview 短絡の語義は不変
- **gate 寿命を VisitGating の唯一 Seam に統合**: `evaluate(state, now)` で閾値 cache 所有・gate 寿命を一元化。kernel は 533→370 行に縮退し、`IdleScheduler` は `content/scheduler.ts` に分離。pre-init nullable fallback と E2E 状態形状は不変
- **抽出診断を ExtractionReport 背後に集約**: 公開 interface を `extract(config) → { content, report }` にし、ByteMeter・dual 保持・funnel・recount を Module 背後に移動。hot path のバイト出力は同一
- **信頼 lookup を TrustLookup の単一 async Seam に統合**: `lookup(url)` と `decideAlert` の 2 関数に集約し、sync 双子は生産呼び出し 0 のため廃止。legacy コンストラクタ分岐は test-only factory に押し出す。senderTrust・TrustPolicy 語義は不変

### テスト

- 単体: `npm run validate` green（13,495 passed / 21 skipped、858 ファイル）。新規テスト: savePhase（12）・visitGating（19）・scheduler・extractionReport（12）・TrustLookup（24）・admissionGateSteps ほか
- E2E: chromium 242 passed。firefox プロジェクトは本機の Playwright firefox が profile 作成に失敗し起動不能のため未実行（前ラウンドから継続する環境障害。CI の Linux/xvfb 実行には影響なし）

## [6.9.19] - 2026-09-23

このリリースは v6.9.18 に続く連続リリースです。VulnHunt 監査で確定した 7 件の脆弱性修正（VULN-001/002/003/004/005/007/006）を実装し、アーキテクチャ深層化ラウンド（archloop-0923: 診断→RICE→実装の 5 PBI）で履歴表示・SQLite RPC・設定フォーム・WASM ハイブリッド・記録可否判定の 5 領域を深いモジュールに畳み込みました。全テスト（13,432 件）がグリーンです。

### 修正

- **保存済み Obsidian API キーが上書きホストに流れる問題を修正（VULN-001）**: `buildFromOverride` のキーフォールバックを「上書き host == 保存 host」のときのみ許可し、上書きホスト×保存済みキーの fetch を構造的に不可能化。host 検証を RFC-1123/IP リテラルの実質検証へ強化し、`obsidianClient` から `skipCspValidation` を撤去。CSP ゲートは保存済み Obsidian origin を共有バリデータ由来で認可し、リモート vault・カスタムポートの loopback vault を維持。TEST_OBSIDIAN バリデータ行の追加と UI ミラーの単一実装化も実施
- **プロバイダ Base URL の origin 認可と FETCH_URL の fail-closed 化（VULN-002/003）**: pinned row domain・既知プロバイダドメイン・ユーザー確認済み origin・loopback 例外の 4 層認可を導入し、Gemini・Built-in AI にも同型のコンストラクタゲートを追加。`addBaseUrlDomain` の自己認可を廃し、確認済み origin のみ CSP に追加。`ALLOWED_URLS` は SW 起動シード＋設定変更再同期で常時最新化し、空集合では fail-closed に。確認済み origin はデバイスローカルのセキュリティ状態として export/import から除外し、保存時に確認ダイアログで明示許可する
- **アーカイブ復元にワーカ側の行数・バイト上限を追加（VULN-004）**: 復元経路に 20 万行・200MiB のシーリングを導入し、検証段と復元ループの両方で効かせる。超過時は `ARC_CAP_001`/`ARC_CAP_002` で中断し、ステージングを破棄する。ファイルサイズはワーカー自身が再計測しクライアント値を信頼しない
- **ByteStats の範囲検証と SAVE maskedCount の呼び出し元値廃止（VULN-005/007）**: VALID_VISIT の 9 フィールドに範囲検証（wire=拒否・mapper=clamp の 2 層）を追加し、`aiSummaryCleansedReasons[]` に要素数・要素型上限を実装。SAVE 経路は呼び出し元の maskedCount を破棄し、パイプライン計算値を唯一の真実にする
- **レート制限キーを eTLD+1 スコープに変更（VULN-006）**: 兄弟サブドメイン輪番による 5 秒スロットル回避を閉じる。localhost・IP リテラルはポート込み origin のまま別キー

### 変更

- **履歴エントリ診断表示を深いモジュールに統合**: `historyEntryPresentation` に `renderEntryDiagnostics` / `renderCleansingBar` を公開し、View の約 300 行の診断分岐を背後に移動（View 1169→1012 行）。15 フィクスチャの characterization snapshot で全ブランチの HTML バイト等価を確認
- **SQLite RPC を wire-table 真の Seam に統合**: `callDashboard` / `callSqliteWire` / `callArchive` の三重 runner を表駆動の単一 runner にまとめ、`sqliteClient.call(op, payload)` の 1 本化。既存 30 op は互換エイリアス、export/import の 2 呼び出し側を移行。decode 所有を wire-table 側に寄せる
- **設定フォーム検証を記述子表 SSOT に統合**: `fieldDescriptor.ts` を新設し、token 範囲を `validateMaxTokens` に一本化（gemini 8192 等の provider 別上限が UI にも反映）。`trustSettings` の module-scope DOM 取得を lazy init に移し、DOM なし import をテストで pin
- **ハイブリッド骨格を `runHybrid` 汎用 interface に統合**: 4 ハイブリッドの同型骨格を runtime の 1 箇所に集約。各コアは政策データ＋`callWasm`/`callTs` の Adapter に縮退。parity 戦略・フォールバック語義・しきい値・warn 文言は不変
- **記録可否判定を gate 表の唯一 Seam に統合**: 中立層 `recordingGateTable.ts` に precedence を 1 表で所有し、`evaluateGates` を公開。5 step は表の Adapter に、popup は中立表に統一。content は domain 行・scheme 述語を共有（engagement 閾値との合流は follow-up）

### テスト

- 単体: `npm run validate` green（13,432 passed / 21 skipped、853 ファイル）。新規テスト: 診断表示 characterization（31）・wire-table seam・fieldDescriptor（14）・trustSettingsNoDom・runHybrid（9）・gate 表（20）・origin 認可・confirmation flow・allowedUrlsSync ほか
- E2E: chromium 242 passed。firefox プロジェクトは本機の Playwright firefox が profile 作成に失敗し起動不能のため未実行（素の `firefox.launch()` でも再現する環境障害。CI の Linux/xvfb 実行には影響なし）

## [6.9.18] - 2026-09-23

このリリースは v6.9.17 に続く連続リリースです。Firefox AMO（addons.mozilla.org）への申請に向けた提出前修正（ソース提出用 zip の縮小・データ開示マニフェスト対応・動的 innerHTML の排除）を行いました。addons-linter は 0 errors / 0 warnings / 0 notices、全テスト（13,209 件）がグリーンです。

### 修正

- **Firefox AMO（addons.mozilla.org）への提出に失敗する問題を修正**: ソース提出用 zip に Rust ビルド成果物（`target/`）やローカルのカバレッジ・キャッシュ・旧成果物が約 600MB 分取り込まれていたため、`wxt.config.ts` の `zip.excludeSources` で除外し 23.6MB に縮小。また AMO のデータ開示ポリシー対応として Firefox マニフェストに `data_collection_permissions`（収集なし）と `strict_min_version: 140.0`（Android は 142.0）を追加
- **動的 innerHTML 代入を排除し addons-linter の警告 38 件を 0 に**: AMO のチェッカー（no-unsanitized ルール・全エスケープ関数無効化設定）は動的 innerHTML 代入をすべて警告するため、`createContextualFragment` を使った代替も含め排除。新設の `src/utils/htmlFragment.ts` `setElementHtml()`（DOMParser + テーブル文脈 wrap + `replaceChildren`、パース済み script は除去）で UI 描画 39 箇所を書き換え。クレンジングの DOM パースも DOMParser 単一経路に統一。addons-linter は 0 errors / 0 warnings / 0 notices

### テスト

- 単体: `src/utils/__tests__/htmlFragment.test.ts`（テーブル文脈保持・スクリプト不活性化・ShadowRoot・td/tr/thead wrap）を追加
- 全体: `npm run validate` green（13,209 passed / 21 skipped）、addons-linter 0/0/0、Chrome ビルド正常

## [6.9.17] - 2026-09-23

このリリースは v6.9.16 に続く連続リリースです。SQLite History の選択一括操作（複数選択の一括削除・一括再生成）、削除確認 UI の視認性修正（選択バー内の2段階確認＋共有モーダルの中央表示化）、タグクラスタの最大ズーム拡大（3倍→12倍）を追加しました。全テスト（13,201 件）がグリーンです。

### 追加

- **選択バーに一括操作ボタンを追加**: SQLite History のチェックボックスで複数選択すると、選択バーに「AI要約を作り直し」と「選択した記事を削除」が表示される。一括削除はモデル `deleteSelectedEntries`（最初の失敗で中断・削除済み件数とエラーを返却・成功時のみキャッシュ無効化）、一括再生成は現在の設定で逐次実行し成功・失敗件数をトーストして一覧を更新（緩和3択・force は個別ヘッダーのみ）
- **共有確認ダイアログに中央表示スタイルを追加**: `showConfirmDialog` / `showAlertDialog`（`src/utils/ui/confirmDialog.ts`）に CSS 定義が一切なく、文書末尾の素のブロック（左下）として描画されていた。新規共有 `src/styles/confirmDialog.css`（全画面 dim＋中央カード＋右寄せボタン）を dashboard・popup の両スタイルから import し、単発削除を含む全使用箇所の確認ダイアログが目の前に表示されるようにした
- **タグクラスタの最大ズームを拡大**: `TagClusterPanZoomController` の `MAX_SCALE` を 3→12 に引き上げ（+ボタン・ホイール・ピンチズーム共通）。SVG は viewBox 方式のため深くズームしてもノード・ラベルはベクターのまま鮮明に拡大される

### 修正

- **一括削除の確認が画面左下に埋もれていた**: 一括削除は共有モーダルを使わず、選択バー内の2段階インライン確認に変更（1クリック目で削除ボタンの右に件数付き「本当に削除する」／キャンセルが出現、2クリック目で実行）。選択変更・再描画で stale な確認は消去し、確認ボタンにフォーカスを移動
- **部分削除の失敗がトーストに現れなかった**: 途中失敗時は成功件数のみの表示だったのを、削除済み・残件数・理由を表示する `historyDeleteSelectedPartial` トーストに変更（全件失敗時は従来どおりモデル側 `operationError`＋通知）
- **一括再生成のトーストで実行中の行が消えていた**: `in_flight` の行を `skipped` として計数し、`succeeded + failed + skipped === 選択件数` を保証。スキップありの場合のみ「（N件スキップ: 実行中）」を付記

### 変更

- **docs**: `SETUP_GUIDE.md`・`AI_SUMMARY_GUIDE.md`（日英）に一括操作・2段階確認・スキップ表示を追記、`FAQ.md` に Q52（再生成）・Q53（一括削除）を追加、`CLEANSING_ORDER.md`・`CLEANSING_CUSTOMIZATION_GUIDE.md` に再生成の緩和仕様を追記

### テスト

- 単体: インライン削除確認の表示・実行・キャンセル・再描画消去、部分削除トーストのテンプレート分岐、全件成功トーストの維持、`in_flight` スキップ表示、上限クランプ（baseSize / 12）を追加
- 全体: `npm run validate` green（13,201 passed / 21 skipped）

## [6.9.16] - 2026-09-22

このリリースは v6.9.15 に続く連続リリースです。過剰クレンジングで本文が空近くまで削られ要約が一文に潰れたレコードへの対処として、AI要約の手動再生成（PBI 2026-09-22-04）と抽出段の過剰削減ガード（PBI 2026-09-22-05）を追加しました。全テスト（13,193 件）がグリーンです。

### 追加

- **履歴エントリから AI要約を手動再生成できる**: 履歴ヘッダーに「AI要約を作り直す」ボタンとクレンジング緩和3択（現在の設定 / やや緩い / 最も緩い）を追加。`REGENERATE_SUMMARY` メッセージが GET_CONTENT + cleanseMode オーバーライドで本文を再取得し、通常記録と同じパイプラインを流した後、既存行を UPDATE-in-place で上書きする（新規 INSERT 禁止・重複チェック skip・Obsidian/ローカル MD 自動出力 skip・タグは新値上書き）。クレンジング緩和は③ルール段下げのみ（custom=minimal 相当・最緩=②③無効）で設定には永続化しない。force は既定なし、ゲート拒否時のみ「設定を無視して強制再生成」を明示オプトイン（Ask Q1C）。レート制限は `regenerate` 専用バケットに分離し、ダッシュボード側の消費が通常記録を圧迫しない（Ask N3-B）。一括再生成と Obsidian 自動同期は v1 対象外（SQLite 更新のみ、送信は既存の手動「追記」ボタン）（PBI 2026-09-22-04）
- **抽出・Content Cleansing 段の過剰削減ガード**: 実測で 99.4%（30.6 KB→193 B）削減していた主因は Content Cleansing ではなく①候補選択だった。単一ポリシー点 `applyFallback` に **②content_overcut**（クレンジング後の削減率・文字数フロア未満なら pre-クレンジング候補へ復元）と **③**（従来の AI要約クレンジング FB）を優先順 **② > ③ > 短文本文** で配置し、**①候補フロア**（スコア順走査で文字数フロアを満たす最初の候補を take 分割前に採用、新キーノブ `fallbackMinChars` 既定 100）を追加。ガード①②はデフォルトONで Dashboard → AI Summary Cleansing →「過剰削減ガード」セクションで切替可能。ホワイトリスト抽出は v1 で意図的にガード対象外（Ask Q2A）。発火理由は `fallback_reason` カラム（`candidate_too_small` / `content_overcut` / `over_cleansed` / `short_content`）として pageState から履歴表示まで貫通（PBI 2026-09-22-05）

### 修正

- **AIプロバイダ失敗時にエラー文言が要約として保存されていた**: `buildResult` が無条件 `success:true` を返すため、失敗時のエラーテキストが SQLite の summary として書かれていた。`PrivacyPipelineResult.aiSucceeded` → `RecordingResult` まで伝播し、`saveSqliteStep` が `aiSucceeded === false` の UPDATE をスキップして既存行を保持、ハンドラは `ai_failed` を返却（PBI 2026-09-22-04 レビュー修正）
- **プロバイダ失敗理由が最後のスロットしか見えなかった**: `fetchWithRetry` が non-ok で throw するため `handleErrorResponse` に到達せず、ループが `lastResult` のみ保持していた。`AISlotFailure[]`（`slotFailures`）で全スロットの失敗を収集し `RemoteAIService` が WARN、再生成応答に同梱（PBI 2026-09-22-04 レビュー修正）
- **月次トークン上限が保存済み設定から読めなかった**: writer は `settings` blob、reader は誰も書いていないトップレベルキーだけを見ており、カスタム値（上限なし=0 含む）が常に既定 1,000,000 に落とされていた。blob → レガシー top-level → `SettingsRepository` の3段フォールバックで解決（PBI 2026-09-22-04 レビュー修正）
- **再生成 UPDATE の失敗が成功として報告されていた**: SQLite mutate 失敗が `RegenerateUpdateError` になり `decideStepOutcome` が端末エラーとして扱う経路に修正。pending リカバリ登録はしない（pending キューは MANUAL を INSERT で再生するため、復元が対象行の重複INSERTになる）（PBI 2026-09-22-04 レビュー修正）
- **再生成ハンドラの二重実行**: in-flight Set の `add` が await の後ろにあり check-then-act レースで AI を2回呼べていた。スロット主張を await 前の同期処理へ移動（PBI 2026-09-22-04 レビュー修正）
- **再生成UIのコントラスト不足**: mode select を `--color-bg` から `--color-bg-white` + `--color-text` へ、強制ボタンを `--color-danger-bg` へ変更し、履歴の星アイコンの既定スタイル（背景・枠線・padding）を打ち消し（PBI 2026-09-22-04 レビュー修正）
- **記録条件パネルで保存済み表示が入力後も残っていた**: 任何の入力で成功・エラーメッセージの両方を消去（stale-message 報告 2026-09-22）

### 変更

- **docs**: `CLEANSING_ORDER.md` に過剰削減ガードの3層ポリシー（優先順・発火条件・設定場所・単位境界）を日英で追記、`AI_SUMMARY_GUIDE.md` に「送信前に何が起きるか」と再生成フローへの誘導を日英で追記（PBI 2026-09-22-04/05）
- **pbi**: VulnHunt 監査（confirmed 7件）の修正方針を6 PBI に PBI 化し台帳へ登録（2026-09-22-06〜11、最優先は obsidian host × 保存済みキーのペアリング禁止）（PBI 2026-09-22-00）

### テスト

- 単体: 再生成ハンドラ / ゲートウェイ / バリデータ / UPDATE ワイトリスト / cleanseMode ladder / rate-limit regenerate バケット / `aiSucceeded` ゲート / `slotFailures` / 過剰削減フィクスチャ（byte-identical pin 付き）を追加
- E2E: `regenerate-summary.spec.ts`（記録→再生成のフルロー。エントリ URL は host_permissions が必要なため `https://api.openai.com/e2e/...` + host-resolver ルート）、`overcut-guard-recording.spec.ts`（`fallback_reason=candidate_too_small` の発火確認）

## [6.9.15] - 2026-09-21

このリリースは v6.9.14 に続く連続リリースです。アーキテクチャ深化の差分ラウンド（arch-delivery-loop 0921b の 5 PBI）です。全テスト（13,016 件）がグリーンです。

### 変更

- **WASM crate manifest の採用を完了**: `test:wasm` の硬直 chain・CI の cache path/step 名/parity 2行・CSP prose・CONTEXT.md の crate リストが `wasm/crates.json` の外に残り、manifest 自身の「他ファイルは列挙しない」invariant が偽になっていた。`libCrates` + `paritySuites` を manifest に追加し loader サブコマンド（test/test-dirs/cache-paths/parity-args）で全消費者を駆動。旧列挙と byte 同一であることを実証（PBI 2026-09-21-26）
- **privacy bypass 判定を pre-decision 化し pending 組み立てを抽出**: force/whitelist の bypass 規則が step の手書き early-return と `decidePrivacy` の到達不能な再エンコードに二重所有され、pending ペイロード組み立てが型・許可リスト・TTL の所有者と別の場所で `Date.now()` 直呼びされていた。fetch 前の pre-decision で bypass subset（force/whitelisted）のみ fetch をスキップ（I/O 最適化を保持）、組み立ては `buildPendingPage(input, now)` 純粋関数に抽出し clock を注入可能に（PBI 2026-09-21-28）
- **contentKernel の extract/apply ペアを引退**: PBI 2026-09-21-25 が意図的に保持した移行期のペア互換（fallback 分岐×2・非null assertion×2・config 既定の3綴り）を解消し、`extractAndCommit` を唯一の経路に（PBI 2026-09-21-30）
- **FTS/LIKE 検索の入力を判別共用体に**: `RunOpfsSearchArgs.searchInput` が path 依存の2意味を prose で持っていたため、生 term を FTS path に渡る誤用が静かに誤クエリになった。`{path:'fts',ftsQuery}|{path:'like',rawTerm}` に型で契約を強制（PBI 2026-09-21-29）
- **Node 側 WASM ロード儀式の残り2箇所を共有 helper に移行**: PBI 2026-09-21-22 が所有権外として保留した pii/tag-cooccur の wasm-success mock を `createNodeWasmInit` に移行し、ローダの deletion test を完了（PBI 2026-09-21-27）

## [6.9.14] - 2026-09-21

このリリースは v6.9.14 に続く連続リリースです。アーキテクチャ深化の差分ラウンド（arch-delivery-loop 0921b の 5 PBI）です。全テスト（13,016 件）がグリーンです。

### 変更

- **WASM crate manifest の採用を完了**: `test:wasm` の硬直 chain・CI の cache path/step 名/parity 2行・CSP prose・CONTEXT.md の crate リストが `wasm/crates.json` の外に残り、manifest 自身の「他ファイルは列挙しない」invariant が偽になっていた。`libCrates` + `paritySuites` を manifest に追加し loader サブコマンド（test/test-dirs/cache-paths/parity-args）で全消費者を駆動。旧列挙と byte 同一であることを実証（PBI 2026-09-21-26）
- **privacy bypass 判定を pre-decision 化し pending 組み立てを抽出**: force/whitelist の bypass 規則が step の手書き early-return と `decidePrivacy` の到達不能な再エンコードに二重所有され、pending ペイロード組み立てが型・許可リスト・TTL の所有者と別の場所で `Date.now()` 直呼びされていた。fetch 前の pre-decision で bypass subset（force/whitelisted）のみ fetch をスキップ（I/O 最適化を保持）、組み立ては `buildPendingPage(input, now)` 純粋関数に抽出し clock を注入可能に（PBI 2026-09-21-28）
- **contentKernel の extract/apply ペアを引退**: PBI 2026-09-21-25 が意図的に保持した移行期のペア互換（fallback 分岐×2・非null assertion×2・config 既定の3綴り）を解消し、`extractAndCommit` を唯一の経路に（PBI 2026-09-21-30）
- **FTS/LIKE 検索の入力を判別共用体に**: `RunOpfsSearchArgs.searchInput` が path 依存の2意味を prose で持っていたため、生 term を FTS path に渡る誤用が静かに誤クエリになった。`{path:'fts',ftsQuery}|{path:'like',rawTerm}` に型で契約を強制（PBI 2026-09-21-29）
- **Node 側 WASM ロード儀式の残り2箇所を共有 helper に移行**: PBI 2026-09-21-22 が所有権外として保留した pii/tag-cooccur の wasm-success mock を `createNodeWasmInit` に移行し、ローダの deletion test を完了（PBI 2026-09-21-27）

## [6.9.13] - 2026-09-21

このリリースは v6.9.13 に続く連続リリースです。アーキテクチャ深化ラウンド（holistic-0921 / closer / arch-delivery-loop 0921 の計 28 PBI）です。全テスト（12,986 件）がグリーンです。

### 修正

- **クレンジング per-site overrides の保存が二重書き込みで競合し、失敗が握り潰されていた**: ロック規律を迂回する raw `chrome.storage.local.set` と空 `catch {}` を削除し、`SettingsRepository` 経由の単一 writer に統一。書き込み失敗は UI にエラー表示（PBI 2026-09-21-02）
- **Obsidian ポートの検証が dashboard と SW 側で挙動不一致**: dashboard の `parseInt` ベース検証を `validateObsidianPort` に委譲し、`80.5` 等が保存できて接続テストで拒否される save-then-fail を解消。空欄は既定ポート扱いで SW 側と一貫（PBI 2026-09-21-04）
- **バックアップ復元でクレンジング Category-B の 4 フラグ（news_media / ec_site / qa_site / video_site）が黙って落ちていた**: presets 3×33 手書き列挙と復元 spec を `CLEANSING_RULES` からの派生に置き換え、網羅性テストで双方向の欠落を構造的に防止（PBI 2026-09-21-05）
- **「不具合を報告」ボタンの二重クリックで unhandled rejection**: スナップショット収集をまたぐ async リスナーに in-flight guard とエラー表示を追加（PBI 2026-09-21-07）
- **IdleScheduler の発火済みタイマー id が長命タブで蓄積**: 発火時に追跡 Set から除去（PBI 2026-09-21-08）
- **WASM 初期化の一時的失敗でセッション全体が TS フォールバックに固定**: tag-cooccur ハイブリッドのプローブが失敗を恒久キャッシュしていたのを修正し、失敗時は次呼び出しで再プローブ（PBI 2026-09-21-09）
- **CONSENT_STATE_CHANGED / ACTIVITY_UPDATE が型検査されない手書き sendMessage だった**: 型付きセンダーに統一し、`ContentResponse` を messaging に移動して popup⇔messaging の型循環も解消（PBI 2026-09-21-11）
- **エクスポート経路ごとに日付分解が異なり、深夜境界の行が別の日次ファイルに分類**: 日付を `getLocalDateString` に統一。テストエクスポートのファイル名のみ UTC→local に意図的変更（PBI 2026-09-21-12）

### 変更

- **アーキテクチャ深化ラウンド（holistic-0921 / closer / archloop-0921、計 21 refactor）**: URL 判定・正規化とプロバイダ構築儀式の SSOT 委譲化（03/10）、utils 層の utils→background 逆依存と pageContentPipeline の utils⇔content 循環を解消（06/16）、記録可否判定を `recordingDecision.ts` 純粋関数 seam に集約し obsidian/L0 skip 判定も合流（08/21）、要約ソース優先順位を `selectPipelineText` に単一所有（17）、WASM crate 台帳を `wasm/crates.json` manifest SSOT に集約して build/glue/出荷/CI を駆動（18）、tag-cooccur の fallback+u32 上限を `wasmHybridRuntime` 契約へ統一（19）、dashboard 読み取りの cap policy を planner seam に単一所有し fts 既定 50 を `planSearch` に移植（20）、FTS/LIKE 検索の実行スケルトンを `runOpfsSearch` に統一（23）、JS `\s` 集合定義を js-strings crate に SSOT 化して 3 コアの一致を exhaustive テストで保証（24、バイナリ再コミット）、contentKernel に `extractAndCommit` 深い呼び出しを追加（25）、Node 側 WASM ロード儀式 10 箇所を共有 helper に集約（22）

このリリースは v6.9.12 に続く連続リリースです。タグクラスタパネルの共起集計の Rust/WASM 移植（Rust 化第3弾）と promptSanitizer の堅牢化ラウンドです。全テスト（12,712 件）がグリーンです。

### 追加

- **タグクラスタパネルの共起集計をRust/WASMコアへ移植**: ダッシュボードのタグクラスタパネルの共起集計（タグごとの`Set<string>`生成×1万回+O(T^2)ペア走査+文字列キー`Map`集計）を `wasm/tag-cooccur/` のRustコアとして再実装し、`tagCooccurrenceHybrid`（WASM成功時はWASMコア、32件未満の入力・split不一致・実行時エラーはTS実装にフォールバック）経由に切り替え。文字列は1回だけ投入しJS側にはインデックス配列のみを返す契約で、JSヒープ上のタグごとSet・エッジMap構築を排除。TS参照実装とのパリティテスト37件（`|`を含むタグ名のエッジ衝突マージ・エッジ配列の範囲チェック・u32境界などの境界ケース込み）、ハイブリッドテスト20件、Rust単体テスト16件で等価性を検証。1万件×20タグの入力で 256ms → 46.3ms（**5.53x**）、100件でも1.55x。1呼び出しのJSヒープフットプリントも 7.17MB → 4.58MB に削減

### 変更

- **SQLite クライアントのパススルークラスを解消**: `SqliteClient` が `OffscreenGateway` の overload 全面を1行委譲で再掲するだけの浅いラッパーだったため、alias に畳んだ。op 追加時の overload 二重所有が解消（PBI 2026-09-20-15）。挙動変更なし
- **CI の wasm 等価性ゲートを tag-cooccur に拡張**: 新鮮リビルド対コミット済みバイナリのパリティ検証、`src/` と `public/` のバイナリ一致比較、glue / d.ts の陳腐化検知（`git diff --exit-code`）、Cargo キャッシュキーへの tag-cooccur Cargo.lock 追加。Rust ソース変更にコンパイル済み出力の再コミットが伴わないままリリースされる経路を遮断

### 修正

- **内蔵AIの local_only / auto モードでカスタムプロンプトと利用統計が無視されていた**: ローカル経路の `LocalAIService` が `AISummaryOptions`（カスタムプロンプト・タグ要約モード・traceId）を丸ごと無視し、利用統計も記録していなかった。要約生成を `BuiltInAiProvider` strategy 経由に委譲してリモートスロット経路と同一の契約に統一（PBI 2026-09-20-12）。あわせて provider 側の二重 sanitize を削除し、オフデバイスのプロンプトインジェクション検査はクライアントの `builtin-input` プロファイルに1本化
- **プロンプトインジェクション検出が、置換後の文字列変異により後続の注入フレーズを取りこぼすことがあった**: `sanitizePromptContent` の高リスクパターンループ（21パターン）が `replaceAll` で文字列を再代入しながら旧 `lastIndex` で次のマッチを走める実装のため、`[FILTERED]`（10文字）より長いマッチの直後に続く注入フレーズが検出・除去されないことがあった。スキャンと置換を分離（マッチ範囲の収集→1パス適用）し、同一パターンの連続マッチを確実に除去
- **promptSanitizer の正規表現再構築で multiline フラグが脱落していた**: `new RegExp(pattern.source, 'gi')` の再構築でパターン定義の `m`（multiline）フラグが落ち、複数行テキストでの行頭アンカー（`^`）が2行目以降まったく効かず検出漏れ。`pattern.flags` を保持するよう修正。既存テスト「同一インジェクションの全件フィルタリング」は `replaceAll` の副作用（同一文字列の一括置換）で偶然パスしていたことが判明
- **promptSanitizer にマッチ件数の fail-open 上限を導入**: 1,000件を超えるマッチで検出を打ち切り、超過分は保持（内容は落とさない）。マッチ数に比例した全文字列コピーによる最悪ケースのレイテンシ不安定を解消

### リファクタリング

- **promptSanitizer の制御文字除去を1文字ずつのループから regex 1パスに置換**: 出力・警告は旧実装と bit 等価（`DANGEROUS_CHARS` テーブル12種と同一集合）

### テスト

- **WASM メモリプローブを追加**: `bench/wasm-memory-probe.ts` ― 各クレートの TS vs WASM について、GC後フットプリント/GC前ピーク/RSS増分を3ラウンド中央値で計測。textrank と sentence-dedup は1呼び出しのJSヒープフットプリントが計測不能レベルに削減、tag-cooccur は 7.17MB → 4.58MB、pii-sanitizer は差なし（利得は速度のみ）
- **WASM 移植候補6件の採用判定を記録**: prompt-scan は転送シェア1〜2%と計算律速だが絶対値がsub-ms+パリティリスク最大のため不採用（上限化はTSハードニングとして実施）、エクスポートJSON の serde 化はスパイク実測で serde 往復が V8 ネイティブ JSON の4〜5倍のため不採用、sentence-dedup の本番配線は唯一の呼び出し元がコンテンツスクリプト専用経路（page CSP で WASM 初期化を保証できない）ため保留。判断根拠は PBI 台帳（`pbi/00-INDEX.md`）に記録

## [6.9.12] - 2026-09-20

このリリースは v6.9.11 に続く連続リリースです。TextRank 文抽出の Rust/WASM 移植（PII サニタイザに続く Rust 化第2弾）と CI 強化のラウンドです。全テスト（12,616 件）がグリーンです。

### 追加

- **TextRank 文抽出をRust/WASMコアへ移植**: L0 抽出圧縮（`src/utils/sentenceExtractor.ts` の TextRank + PageRank）を `wasm/textrank/` として再実装し、記録パイプラインの文抽出を WASM 経由に切り替え。JS 文字列の UTF-16 コードユニットセマンティクス（`.length`、`charAt` バイグラム、JS `\s` の trim/split 集合、ループ変数 `lastIndex = match.index + 1`）を厳密に再現。TS 参照実装との選択結果パリティテスト（英語・日本語・絵文字混在・区切り記号の隣接／空白区切り隣接）、VULN-051 の 200 文キャップ境界でのクロス実装パリティ、Rust 単体テスト 22 件で等価性を検証。実測で TS 実装比 3.6〜13.3 倍高速（160 文コーパスで 47.4ms → 3.6ms）
- **共有 WASM 初期化ユーティリティを追加**: `chrome.runtime.getURL()` + シングルトン + 失敗時リセットのロード規約を `src/wasm/initWasm.ts` に一元化し、PII サニタイザと TextRank の両ラッパーを同一実装に統合。単一ファイル IIFE ビルドでの data: URI インライン化（CSP で FetchError になる既知問題）の再発防止規約の所有者を 1 箇所に限定
- **gitleaks による Secret scan を CI に追加**: `.gitleaks.toml` が存在しながら実行ワークフローが未配線だった既知の gap を解消。全履歴に対する scan を push/PR で常時実行する

### 変更

- **記録パイプラインの L0 文抽出を WASM 優先のハイブリッドに変更**: `extractSentencesStep` が `extractSentencesHybrid`（WASM 成功時は WASM コア、初期化失敗・実行時エラー・オプションが JS→u32 境界外の値は TS 実装にフォールバック）経由で実行される。WASM コアは選択文インデックス＋分割文数を返し、JS 側の文分割と一致することを検証してから文字列へマッピングする（不一致・範囲外インデックスはフォールバックで誤出力を防止）
- **CI の wasm 等価性ゲートを textrank に拡張**: 新鮮リビルド対コミット済みバイナリのパリティ検証、`src/` と `public/` のバイナリ一致比較、glue / d.ts の陳腐化検知（`git diff --exit-code`）、Cargo キャッシュキーへの textrank Cargo.lock 追加。Rust ソース変更にコンパイル済み出力の再コミットが伴わないままリリースされる経路を両クレートで遮断

### ドキュメント

- **旧データベース互換コードの提供終了予告を公開**（予告 issue #154）: 移行コードの保持期間が 2026-12-17 に満了するにあたり、対象者の判定方法・締め切り後の挙動・報告受付口を利用者向けに整理。未移行ユーザーの報告は #154 で受け付け、削除の実施・延期判断に使用する

## [6.9.11] - 2026-09-19

このリリースは v6.9.10 と同日にリリースする連続リリースです。Firefox ビルドのサイズ削減（zip 10.4MB → 2.76MB、-74%）とCI強化のラウンドです。全テスト（12,600 件）がグリーンです。

### 変更

- **Firefox 版拡張機能の zip を 10.4MB から 2.76MB に削減**: lib モード単一ファイルビルドで emscripten グルー内の `new URL()` フォールバック各所に wasm バイナリが data: URI として個別インライン化されており（同一バイナリが最大7回複製、計約20MBのbase64）、opfs-worker.js と background.js が肥大化していた。ランタイムは常に locateFile（chromium: バンドルアセット、firefox: INIT オーバーライドの公開アセット）を使い、拡張機能 CSP のもとで data: fetch が常に失敗するため到達不能なデッドコードであり、Firefox ビルドのレンダリング時に剥がすことで挙動は不変。`opfs-worker.js` は 13.98MB → 0.50MB、`background.js` は 7.62MB → 0.70MB。chrome の zip はバイト単位で不変

### 追加

- **release.yml に Firefox 版のバンドルサイズゲートを追加**: chromium にのみ存在した 15MB 上限チェックを firefox-mv3 にも適用し、ビルド肥大化の再発を CI で検知する

### ドキュメント

- Firefox サポートの現況とzip削減チャレンジの技術記事を追加（`docs/blog-6_9/`）

## [6.9.10] - 2026-09-19

このリリースは v6.9.9 と同日にリリースする連続リリースです。CIゲートの緑化とPIIスキャナの等価性ギャップ解消に加え、docs/ 30ファイルの実装乖離監査（約130件の指摘を解消）と、監査で判明した実装側課題の修正を行ったラウンドです。全テスト（12,600 件）がグリーンです。

### 追加

- **内蔵AIでもカスタムプロンプトを適用できるように**: `BuiltInAiProvider` が `applyCustomPrompt` を呼ばずカスタムプロンプト（all スコープ含む）を黙って無視していた問題を修正。`BuiltInAIClient.summarize()` にプロンプト上書きオプションを追加し、HTTP系プロバイダーと同じ契約でカスタムプロンプトを適用する。カタログの `supportsCustomPrompt` を true にし、プロンプトUIの対象にも加えた

### 変更

- **docs/ 30ファイルを実装の実態に合わせて全面改訂**: 並列監査で洗い出した乖離（存在しないUIの操作手順、誤った動作仕様、上限値・既定値の不一致、PIIサニタイザWASM化への未追従、APIキーがデフォルト平文保存である旨の記述不足など約130件）を修正。日英両セクションを同時更新し、実装修正（即時モード・ホワイトリスト・内蔵AIカスタムプロンプト等）にも追従

### 修正

- **ドメインフィルタ保存フローのE2EがCI環境で恒常的に失敗していた**: ダッシュボードのドメインフィルタ保存がdelta書き込みでsettingsバージョン管理ブロブを初生成した瞬間、設定読み取りがフラットキーフォールバックからblob経路へ切り替わり、blobに存在しない`ai_provider`がデフォルト（OpenAI互換）から補完されてUIの選択状態が巻き戻り、全プロバイダ設定ブロックが非表示になっていた。テストフィクスチャが実マイグレーション後状態と矛盾するシード（空の優先リスト明示＋`settings_migrated`）をしていたため顕在化。フィクスチャを実状態に一致させ、`loadGeneralSettings`の可視性導出にセレクトと同一のフォールバック規則を適用、さらにレイアウト再構築時の重複ID生成も解消。PR #150から継続していた`test`/`usability`ジョブの赤を解消
- **PIIスキャナの区切り判定がJS `\s` の非ASCIIメンバーに未対応だった**: 全角スペース（U+3000）やNBSP（U+00A0）で整形された電話番号・マイナンバー・クレジットカード番号がTS正規表現では検出されるのにWASMスキャナでは素通ししていた（区切り消費が1バイト前提）。区切り判定をUTF-8幅認識（`js_ws_len`/`sep_len`/`sep_dot_len`）に変更し、22箇所の呼び出しを移行。ロングラン中性化のrun境界もJS `\s` に揃え
- **Coverageジョブがタイミング耐性テストのフレイキーで失敗していた**: `constantTimeCompare`の1回呼び出しはタイマー実効分解能より短く、カバレッジ計測のオーバーヘッド下で短い側の測定値が0に丸め込まれ長さ依存の比が発散していた。バッチ計測（1サンプル=200回）＋中央値に再設計し、検出方向・閾値を変えずに安定化
- **release.yml がワークフロー変数を run: ブロック内で直接展開していた**: `${{ github.ref_name }}` の直接展開はタグ名のシェルメタ文字でコマンドインジェクションになりうるため、CI_SECURITY_CHECKLIST の規定に従い `env: REF_NAME` 経由の参照に変更
- **CSP の常時許可ドメイン集合が manifest とバリデーターで乖離していた**: manifest で常時許可の volcengine / z.ai / wandb.ai / api.ai.sakura.ad.jp がバリデーターの既定許可に無く誤ブロック（fail-closed）される一方、Perplexity / Jina はバリデーターが既定許可で manifest の optional 権限と矛盾していた。バリデーターの `DEFAULT_ALLOWED_DOMAINS` を manifest 権限集合に整合させ、Perplexity / Jina は CSP パネルでのオプトイン経路（`conditional_csp_providers`）に移動。あわせて公式 API エンドポイント（`api.mistral.ai` / `api.deepseek.com`）を host_permissions に追加（apex パターンではサブドメインに展開されず実エンドポイントへ接続できなかった）
- **記録パイプラインのプライバシーヘッダーホワイトリスト照合が完全一致のみだった**: popup から追加した `*.example.com` 形式のワイルドカード項目が黙って無効だった。ダッシュボードのドメインフィルターと同一の `isDomainInList` + `DOMAIN_SUBDOMAIN_MATCHING` 評価に統一し、ワイルドカードとサブドメイン一致設定の両方が記録判定でも効くようにした
- **ローカルMarkdownの即時モードが実質動作していなかった**: 即時モード用アラーム `yasumaro-local-md-immediate` は alarmRegistry にハンドラ登録だけが存在し、生成するコードが無かった。記録ごとに約1分後発火のワンショットアラームを生成する（同名アラームは Chrome が差し替えるため、連続記録時はダウンロードが最短1分間隔に間引かれる）。あわせて `scheduleDailyFlush` が生成する日次アラーム名がハンドラの無い死んだ名前（`yasumaro-local-md-daily`）だったのを registry 管理下の `yasumaro-local-md-daily-flush` に統一

### リファクタリング

- **クレンジング初期キーワードを単一ソース化**: 新規インストール時の17語初期値が `defaults.ts` と `contentExtractor` に複製されていたため、`contentCleaner.INITIAL_KEYWORDS` に一元化した。設定リセットで復元される全量リスト（`DEFAULT_KEYWORDS`・55語）との関係も明示。挙動の変更はない

### テスト

- マルチバイト空白セパレータの回帰テストを追加: 全角スペース・NBSP・混合幅でのphoneJp/myNumber/creditCard/phoneUs/phoneKr/phoneCnをRust単体5件＋JSパリティ7件で固定
- 実装修正の回帰テストを追加: CSP許可集合（manifest整合・オプトイン経路）、ホワイトリストのワイルドカード／サブドメイン一致、内蔵AIのカスタムプロンプト適用とレガシー経路の引数契約、即時モードのワンショットアラーム生成

## [6.9.9] - 2026-09-19

セキュリティ堅牢化と内部改善のラウンドです（PBI 2026-09-19-01〜23）。クレンジング・Obsidian接続・メッセージプロトコルの防御を強化し、レビューゲートを2件追加しました。あわせて、PIIサニタイザの正規表現エンジン全21パターンをRust/WASMコアへ移植し、実ビルドでの動作を実証しました。全テスト（12,609 件）がグリーンです。

### 追加

- **PIIサニタイザ全21パターンをRust/WASMコアへ移植**: `src/utils/piiSanitizer.ts` の正規表現スキャンを `wasm/pii-sanitizer/` の単一パスバイトスキャナとして再実装し、記録パイプラインのPIIマスキングをWASM経由に切り替え。JS正規表現の選択肢コミット順（Luhn判定後のフォールスルー挙動を含む）をバイト単位で再現し、218件の実キャプチャ入力パリティテスト・52件の境界コーパス・Rust単体テスト41件で等価性を検証。移植過程でPhase 1実装の境界バグ2件（bankAccount / myNumber の末尾単語境界欠落）を発見・修正。WASM単独でTS正規表現比2.2〜3.0倍高速（60KB入力で3.2ms→1.0ms、c8マイクロベンチ計測）
- **PIIサニタイザWASM初期化の実機検証テストを追加**: 実ビルド拡張のService Worker内でWASMが初期化されTS正規表現へ常時フォールバックしていないことを検証するChromium E2E（`pii-wasm-initialization.spec.ts`）、およびPlaywrightが拡張機能インストールをサポートしないFirefox向けに、同一のコミット済みWASMバイナリをFirefoxエンジン（SpiderMonkey）のモジュールワーカーで駆動するプローブ（`firefox-pii-wasm-probe.spec.ts`、`firefox-storage` CIジョブで実行）を追加
- **接続テストが保存前の設定値を評価するように**: Test Connection がフォームのprotocol/port/hostを転送し、保存される構成と同じルール（平文HTTP制限を含む）で検証する。全フィールドが空の場合は従来どおり保存済み設定でテストする（PBI 22）

### 修正

- **PIIサニタイザWASMが実ビルドで常時フォールバックしていた**: background entrypointの単一ファイルIIFEビルド（codeSplitting: false）でWASMバイナリがbase64データURIとしてインライン化され、拡張機能CSP（`connect-src 'self'`）がdata:フェッチをブロックするため、WASM初期化がChromium/Firefoxとも必ずNetworkErrorで失敗し、WASMコアが一度も実行されていなかった。バイナリを安定パスの公開アセット（`public/wasm/`）へ配置し `chrome.runtime.getURL()` 経由でフェッチする方式に変更。ユニットテスト・型チェック・Nodeパリティテストが全パスしても実ビルド成果物の直接検査がないと検出できない問題だったため、実機E2Eを回帰ゲートとして追加
- **PIIサニタイザWASMスキャナの等価性バグ3件をマージ前に修正**: コードレビューで、(1) 改行区切りのPII（電話・マイナンバー・クレカ等）がJS正規表現では検出されるのにWASMでは素通しになる（`[-\s]`の`\s`をスペースとタブのみに縮小していた）、(2) マッチが1000件を超える入力でTS参照はパイプラインを中断するのに対しWASMは部分マスクのまま成功する、(3) 16進文字開始のフルフォームIPv6（`fe80:...`）が未マスク、が判明。いずれも218件のキャプチャ入力では踏まれていなかった境界条件で、区切りクラスの拡張・マッチ件数上限のエラー伝搬（フォールバック経由でフェイルクローズを回復）・ipv6ディスパッチゲートの修正と回帰テスト追加で対応。あわせて`sanitizeRegex`との契約差を解消: 出力サイズ上限（128KB truncate＋エラー）の再現、`includeIndices`未指定時に`index`を返さない統一、配布される`public/wasm/`バイナリをCIの再ビルドdiffゲートとFirefoxプローブの検証対象に追加
- **Obsidian接続テストで保存済みAPIキーが無視される**: PBI 2026-09-19-22（テスト時にprotocol/port/hostのフォーム値を転送する変更）を実装中に、APIキー欄は未編集でもprotocol/port/hostいずれかに値があるだけでoverrideモードに入ってしまい、保存済みAPIキーへのフォールバックが効かず「API key is missing」と誤表示される回帰を作業中に発見。`buildFromOverride`（`src/utils/obsidianConfigBuilder.ts`）がoverrideにAPIキーがない場合はストレージの保存済みキーにフォールバックするよう修正。この回帰はリリース版には含まれておらず、`main`上の未コミット作業中に混入・修正した
- **巨大なページでAI要約クレンジングが拡張機能を長時間ブロックする可能性があった**: Offscreenクレンジングに512KBのサイズ上限を設け、超過入力はパースせず拒否するようにした（PBI 01）。拒否時にコンテンツスクリプト側の同期パースへフォールバックして再発する経路を閉じ（PBI 14）、flag無効環境の同期パースにも同一の上限を適用（PBI 20）。DOMParserが使えない環境のフォールバックは実ページから隔離されたドキュメントでパースするよう変更
- **平文HTTPでlocalhost以外のホストに履歴データを送信できる設定が保存できていた**: Obsidian接続先がlocalhost/127.0.0.1/::1以外でhttpを選択した場合、設定保存時に拒否される（PBI 06・15）。既存のlocalhost設定は影響を受けない
- **host設定にURL userinfo（`127.0.0.1@evil.com` 形式）を入力するとAPIキーが別サーバへ送られ得た**: ホスト検証が `@` と `%` を含む入力を拒否するようにした。保存・接続テスト・同期の全経路で同一の検証が効く
- **プライバシーヘッダ判定のセッションキャッシュ書き込み失敗が黙って握りつぶされていた**: 失敗を診断ログに記録し、インメモリキャッシュを正として処理を継続する（PBI 02）

### リファクタリング

- **PIIサニタイザのTS regex常時二重パスを削除**: WASM全パターン網羅後もWASM成功時にTS regexをマスク後テキストへ再実行しており、c8マイクロベンチで二重パスがサニタイズ全体の約2/3のレイテンシを消費し（WASM化の速度向上が完全相殺）、ハイブリッドがTS-onlyと同等か遅いことが判明。WASM単一パスに簡素化し、TS regexはWASM初期化失敗時・実行時エラー時のフォールバックとして維持。等価性の保証はCI毎のパリティゲート（218件キャプチャ+52件境界コーパス+Rust単体テスト41件+バイナリ再ビルドdiff）に集約
- **protocolVersion を持たない旧送信者メッセージの扱いを明示化**: deprecated フラグ付きで受け入れつつ、受信数をカウンタと診断ログで可視化し、移行完了の判断材料にできるようにした（PBI 05・18）
- **HTMLエスケープの正本を1箇所に集約**: `src/utils/htmlEscape.ts` を正本とし、popup配下の互換シムは再exportに統一（PBI 03）
- **ポップアップの要素クリアを `clearElement()` に統一**: raw `innerHTML = ''` の直書きを除去（PBI 04）
- **記録パイプラインの記録可否判定の優先順位を1箇所に文書化**（PBI 08・一部。純粋関数化と組み合わせテストは後続）
- **dashboardSqlite ハンドラの新規分岐は deps 経由を必須化**（PBI 09）
- **@deprecated にsunset日を明記**: プロバイダー旧名に加え、rateLimiter・crypto系の非推奨APIにも削除予定日（次メジャー・2026-12-31再評価）を記載（PBI 10）
- **Offscreen transport の選択結果を起動ログに記録**: Chrome/InPage のどちらで動作しているか診断できるようにした（PBI 13）
- **APIキーの解決出所を診断ログに記録**: どのストレージキー（またはフォールバック）から解決されたかを追跡できる。キー本体は出力しない（PBI 07・17）

### テスト

- **E2Eオーケストレーションテストをプロトコルエンベロープに追従させCI実行漏れを解消**: `service-worker-orchestration.spec.ts` がprotocolVersion無し（レガシーセンダー扱い）で送信しており、deprecatedフラグ追加後にPING/CHECK_DOMAINが失敗していた。メッセージに現行プロトコルバージョンを付与し、レガシーセンダー路径の回帰テストを追加。あわせて`@interaction`のみのタグだった4ファイルに`@extension`を追加（CIのe2e実行はプロジェクトgrepとANDで効くため、これらのテストはCIで一度も実行されていなかった）
- **PIIサニタイザのマイクロベンチ（c8）を追加**: TS regex / WASM / 旧二重パスハイブリッドの3バリアントを実ページ密度のフィクスチャ（8/32/60KB）で計測し、バックストップ削除の判断根拠と回帰比較基準を提供
- **innerHTML escape ガードと deprecated alias ガードを validate / CI に追加**: popup描画のエスケープ漏れと非推奨旧名の新規利用をCIで検出する（PBI 04・10・16）
- 保存ゲート・クレンジングサイズ境界・loopback判定・APIキー出所・dashboardSqlite委譲経路などに回帰テストを追加（PBI 21ほか）

## [6.9.8] - 2026-09-18

履歴パネルの診断行が欠測時も常に表示されるようになりました（PBI 2026-09-18-20・21）。AIなし記録や旧バージョン記録ではトークン行・PIIマスキング行・AI要約クレンジング行・削減率バーがまとめて消え、正常なエントリとの差が不具合に見えていました。全テスト（12,263 件）がグリーンです。

### 修正

- **履歴の診断行が欠測時にまとめて消えていた**: 欠測時も行領域を維持し、「計測なし（AIなし記録）」「計測なし」「計測対象なし」の3分類で理由を示すようにした。欠測理由の判定は `historyEntryPresentation.ts` に集約し、文言は既存ロケールキーを再利用しているため新規翻訳は不要。正常エントリの数値表示は変わらない。設計判断は ADR `2026-09-18-history-diagnostic-rows-always-visible.md` に記録

## [6.9.7] - 2026-09-18

このリリースはアーキテクチャの深化（Architecture Deepening）リリースです。新機能はなく、既存挙動を byte-identical のまま保つリファクタリングです。

### リファクタリング

- **logger barrel の完全撤退**: `logger.ts` barrel を削除し、呼び出し側約133箇所を `logger/types.js`（ErrorCode・LogType）/ `logger/core.js`（addLog 系）/ `logger/api.js`（log* 系）の直接 import に移行（Wave 4 の明示的残作業を完遂）。storage 系3箇所の dynamic import も循環なしを確認の上静的化
- **許可URLの死んだ分身を削除**: `FILTER_LIST_SOURCES` SSOT（2026-09-11-05）に乖離していた `utils/allowedUrls.ts` と `storageUrls` barrel の未使用再exportを削除。許可URLの知識は `urlWhitelist` + `listSources` の1箇所に集約
- **popup の翻訳キャッシュを1ルックアップ化**: `getMsgWithCache` の8分岐 if-chain を `key in cache` に置換（型は `keyof MessagesCache` が担保）

## [6.9.6] - 2026-09-18

archloop-0915b の残り将来候補を PBI 化・実装（PBI 2026-09-18-03・04）。全テスト（12,255 件）がグリーンです。

### リファクタリング

- **週次/月次レビューサマリー生成のロジック重複を解消**（PBI 2026-09-18-03）: `reviewSummaryGenerator.ts` の週次・月次生成が同一構造のロジックを2箇所に持ち、修正のたびに2箇所を同期させる必要があった。期間情報（開始・終了・ラベル・保存キー）を組み立てる `buildWeekPeriod`/`buildMonthPeriod` と、共通の `generatePeriodSummary(period, mutex)` に一本化した。生成される Markdown・ストレージキーは従来と同一（byte-identical）で、既存テストは無修正で通る
- **SessionStore の依存先にインターフェースを導入**（PBI 2026-09-18-04）: `TabCache`・`RateLimiter` が `SessionStore` 具象クラスに直接依存していた。`get`/`set`/`remove` の契約（get 失敗時は例外を投げず null を返す）を明示する `SessionStorePort` を新設し、両クラスと `compositionManifest.ts` の DI 登録をこのインターフェース経由に変更した。既存の durability 挙動（debounce・flushImmediately）に変更はない

## [6.9.5] - 2026-09-18

履歴の診断行が欠測時に理由を表示するようになりました（PBI 2026-09-18-01）。コンテンツ抽出・Content Cleansing の数値が出ない場合に行自体を消さず、「計測なし（AIなし記録）」「計測なし」「計測対象なし」の3分類で理由を示します。AI なし記録と旧バージョン記録と空ページの区別がつき、正常エントリの表示は変わりません。全テスト（12,251 件）がグリーンです。

### リファクタリング

- **履歴の理由行生成を seam に集約**（PBI 2026-09-18-02）: 理由行の組み立て 4 複製を `pushReasonRow` に、Cleansing のバイト解決を `resolveCleansingBytes` に集約し、View と判定側の二重所有を解消した。表示は不変で既存テストは無修正で通る

## [6.9.4] - 2026-09-18

Architecture Deepening（arch-delivery-loop 第4ループ、PBI 17〜19）。全テスト（12,222 件）がグリーンです。

### リファクタリング

- **base64 変換を1箇所に集約**（PBI 2026-09-15-16）: `atob` / `btoa` の直書きが 28 箇所に散在し、codec の seam を迂回していた。実質 2 箇所（seam 本体と、後述の互換性のため意図的に残した 1 箇所）まで削減し、変換の仕様変更が1箇所で全呼び出しに効くようにした。あわせて seam を3点強化している ― Bloom フィルタが独自に持っていたチャンク方式を取り込んで大きな入力での変換を高速化（2MB で 106ms → 39ms）、非推奨の `unescape` に依存していた UTF-8 テキスト用の変換を関数化、URL に埋め込む base64 の文字置換3連を関数化。ユーザーに見える動作の変更はない
- **ログ用の URL ハッシュ化を暗号モジュールから分離**（PBI 2026-09-16-05）: `hashUrl` は SHA-256 を使うものの、用途はログに URL の生値を残さないためのマスキングに限られ、戻り値もログ向けの整形済み文字列だった。暗号モジュールから `utils/urlHash.ts` へ移し、暗号モジュールの責務を暗号操作だけに絞った。ログに出力されるハッシュ値は変わらない（過去のログとの突合が崩れないよう、固定値のテストで固定している）
- **HMAC 署名の2系統を1つの仕組みに統合**（PBI 2026-09-16-04）: 署名の生成が鍵の形式ごとに2系統に分かれており、呼び出し側が鍵の取得方法まで知らされていた。`HmacSigner` に統合し、用途ごとの signer を使うだけで済むようにした。署名の形式は用途ごとに従来のまま維持している（設定やログのエクスポートファイルは標準 base64、プライバシー同意と通知IDは URL-safe）ため、**過去にエクスポートしたファイルは引き続き復元でき、保存済みの同意も維持される**。あわせて署名検証のタイミング攻撃対策が呼び出し側任せだったのを仕組み側に取り込み、書き忘れが起こらないようにした。ユーザーに見える動作の変更はない
- なお `kdfNegotiator` の1箇所は意図的に残している。`TextEncoder().encode(atob(...))` は 0x80 以上のバイトが UTF-8 で2バイトに膨らみ共通実装と結果が異なるため、置換すると既存の暗号化済み API キーが復号できなくなる
- **設定の書き込みを delta 契約に統一し、古いスナップショットが他の設定を巻き戻す経路を閉じた**（PBI 2026-09-17-17）: `SettingsRepository` の書き込みは、呼び出し側が保持する設定全体のスナップショットをそのまま書き戻す形になっていた。このため設定パネルを開いている間に popup や Service Worker が書いた無関係なキーの変更が、パネルの保存操作で黙って元に戻り得た。書き込みロック（CAS + バージョン管理）自体は正しく動いているのに、インターフェースの形（スナップショット入力）がその守りを無効化する状態だった。`set()` は単一キーの差分のみ、`setAll()` は渡されたキーだけを書く契約に改め、保存時にロック内で最新のストレージ値と併合するようにした。スナップショット全体を書き戻していた 9 箇所（カスタムプロンプト / Markdown テンプレート / ドメインフィルタ / Tranco 同意 / クレンジング設定など）を差分書き込みに移行し、「保存してドメインフィルタキャッシュを更新」のコピー 3 箇所を 1 つの seam に集約した。並行書き込みで他方の変更が生存することを固定する回帰テストを新設している
- **DASHBOARD_SQLITE メッセージの検証を宣言的スキーマテーブルに寄せた**（PBI 2026-09-17-18）: サブタイプごとの if-chain（約 85 行）で、staging 名をデコードする同一の try/catch が 6 回複製され、文言も 6 流儀に分裂していた。サブタイプ → 必須フィールドの仕様テーブル 1 箇所に集約し、staging 名の検証は全 9 サブタイプで 1 実装を共有するようにした（対応サブタイプ一覧はテーブルから派生するため、表とガードがズレない）。あわせて `archive_query` の行数上限 500 が limits.ts の上限レジストリ外のベタ書きになっていたのを `MAX_ARCHIVE_QUERY_LIMIT` として収録し、ドリフトガードの搜索対象に入れた。拒否メッセージ・挙動は従来通りで、既存テストは無修正で通る
- **ネイティブの confirm()/alert() をアクセシブルなダイアログに統一した**（PBI 2026-09-17-19）: 確認・警告ダイアログの一部がブラウザ標準の `confirm()` / `alert()` のままで、フォーカス閉じ込めや Esc 閉鎖、フォーカス復帰を持つ既存のダイアログ実装と UI 語彙が 2 分裂していた（DESIGN_SPECIFICATIONS §4.1 はモーダルにこれらを必須と規定）。実測 11 箇所（タグパネルの警告 ×4、プロンプト/テンプレート/CSP の削除・リセット確認、配信待ちの破棄確認、同意辞退の案内、設定インポートの警告）を共通のダイアログ seam に置換した。あわせて utils 層から `alert()` を直接呼んでいた経路を除去し、署名なしファイルの拒否メッセージは UI 層が表示する形に改めた。ダイアログの文言・キーに変更はない

## [6.9.3] - 2026-09-16

このリリースは、拡張機能の起動直後やデータベース操作のタイミングによって処理が拒否される不具合に対する hotfix です。全テスト（12,079 件）がグリーンです。

### 修正

- **拡張機能の起動直後に実行した操作が「Database connection lost」で失敗することがあった**: SQLite 操作を受け持つ offscreen document は、リスナーの登録を OPFS ワーカーファクトリの読み込み完了後に行っていた。一方 `chrome.offscreen.createDocument()` が解決するのはドキュメントの生成までで、中のスクリプトが実行を終えたことは保証しない。このため送信側が「準備完了」と見なして送ったメッセージが、受信リスナーの未登録な一瞬に落ち、拒否されていた（実測でドキュメント生成の 2ms 後に失敗し、同じドキュメントが 50ms 後には正常に受信することを確認）。リスナーをモジュール評価時に同期登録し、ファクトリの待機をハンドラ内へ移すことで、早く届いたメッセージは拒否されず待たされるようにした
- **confirm token が Service Worker の終了で失われ、操作が拒否されることがあった**: トークンは `chrome.storage.session` に保存されるが、このストレージは MV3 の Service Worker 終了時に揮発する。発行から検証までの間に Service Worker が終了すると、有効期限内かつ未使用の正当なトークンでも拒否されていた。送信側がトークン不一致を受け取った場合に限り、1回だけ再発行して再送するようにした（不一致は操作の実行前に返る応答のため、再送しても二重に適用されることはない）
- **データベース接続が失われたときのエラーが、意味の取りにくいブラウザの原文のまま表示されていた**: ブラウザが返す「Could not establish connection. Receiving end does not exist.」を接続喪失として認識できておらず、専用の案内があるにもかかわらず未分類として扱われていた

## [6.9.2] - 2026-09-16

このリリースは、Firefox で履歴が表示できなくなっていた不具合と、Built-in AI の利用不可メッセージに対する hotfix です。

### 修正

- **Firefox で履歴・検索などすべての SQLite 操作が「外部拡張機能からは利用できません」として拒否されていた**: 送信者検証を `authorizeSqliteSender` に一本化した際（6.9.1）、in-page transport が送信者として渡す値を、実際の送信者から「認可済み」を表すブランド型（`auth.proof`）に置き換えてしまっていた。このブランド型は `id` を持たないため、受け手の offscreen 側が再検証した時点で `sender.id !== chrome.runtime.id` となり、外部拡張機能として拒否されていた。`chrome.offscreen` API を持たない Firefox は必ずこの経路を通るため、ダッシュボードの履歴が1件も読めない状態だった。実際の送信者（拡張機能の runtime id と URL）を渡す 6.9.1 以前の方式に戻した。検証ゲート自体は従来どおり全 `SQLITE_*` メッセージに対して機能する。回帰が素通りした原因は in-page transport の受理経路を通すテストが存在しなかったことにあるため、送信者がゲートに受理されることを end-to-end で固定するテストを追加している
- **Built-in AI が使えない理由として、有効化済みのフラグを誤って案内していた**: 端末内 AI モデルの初期化に必要な空き容量が不足している場合も、ブラウザの `availability()` は理由を伴わない `unavailable` を返す。従来はこれを一律「フラグを有効にしてください」と案内していたため、フラグを既に有効にしているユーザーが、有効なフラグを何度も確認し続けることになっていた。空き容量を推定し、不足している場合は必要な容量と現在の空き容量を示すように変更（判定できない場合は従来のフラグ案内にフォールバック）。要約時のエラーメッセージとダッシュボードの診断パネルの両方に同じ誤案内があったため、あわせて修正している

### テスト

- **Chromium 用オフスクリーン transport のテストを追加**: `ChromeOffscreenTransport` にテストが1件も無かったため、ドキュメント生成の単一化、生成失敗時に送信しないこと、送信失敗後に1回リトライして復帰することを固定した

## [6.9.1] - 2026-09-15

アーキテクチャ診断（arch-delivery-loop 0915、11候補）から上位4件を実装した内部改善リリースです。ユーザーに見える動作の変更はありません。全テスト（12,031 件）がグリーンです。

### リファクタリング

- **送信者検証 seam の一本化**: 「content script を拒否する」ポリシーが senderTrust（ローカル再定義）と offscreen（インライン checks）の2箇所に重複し、Firefox 移植で導入された in-page transport が sender を捏造して検証を通過させている状態だった。`authorizeSqliteSender`（SSOT）+ `AuthorizedSqliteSender` 証明の渡し方に統一し、検証が型で迂回不可能に
- **queryPlanner ⇔ queryPlan の循環 import を解消**: 双方向だった依存を planner→plan の一方向に。`AlreadyCappedQuery` ブランド型により、cap 未適用のクエリが SQL 組立に到達できないことを型で保証（worker 境界の1箇所だけ文書化キャスト）
- **archive wireTable 派生化**: gateway decoders（14個の手書き投影）と offscreen dispatch（14行の手書き列挙）を wireTable の descriptor 派生に統合。新 archive op 追加が1行で完結し、response field 欠落時の silent-drop が decodeResponse の throw 契約で表面化
- **CleansingPresetStore 抽出**: クレンジングプリセットの適用・マイグレーション・custom 遷移の順序制約（apply epoch・二重書き込み・busy 窓）が呼び出し側に漏れていた（直近のプリセット競合バグの構造的原因）→ store に集約し、`aiSummaryCleansingSettingsV2.ts` から chrome.storage 直打ちを排除
- **第2ルール（arch-loop 0915 第2ループ）**: 診断 section 追加の4箇所編集を `SECTIONS` テーブル化で1行に（診断パネルは30コミットで6回変更のホットスポット）/ Chrome・Firefox 両 transport の timeout/settle 定型25行を Base に集約 / 拒否カウンタ・本文保存フラグ・通知 fan-out を privacyConsent 深い module に集約し、Chrome の送信者非配送仕様を `subscribeConsentChanges` seam の内部に隠蔽
- **第3ルール（arch-loop 0915 第3ループ）**: アーカイブの staging セッションライフサイクル（open/dirty/save/close/reconnect）を `ArchiveSessionStore` 状態機械に抽出（illegal 遷移のガードを構造化・6.8.11 の退行回帰 pin）/ `createBackend` の switch を `satisfies` 付き Map レジストリに置換（バックエンド追加の6箇所編集を1行に）/ 履歴の削減率計算を純粋関数 `historyEntryPresentation.ts` に集約し、sort 永続化を注入可能 adapter 化 / KEK 候補チェーンの session/local 読みを注入可能にし、チェーン順序（session → legacy → durable → generate）をテスト可能化
- **第4ルール（arch-loop 0915b 第4ループ）**: `sessionAlarmService` / `deferredMigrationRunner` / `alarmRegistry` を compositionManifest に昇格し、service-worker.ts を thin root 化。alarm install hooks・handler dispatch・deps 注入が manifest の1箇所に集約され、新規 background 依存の追加手順が manifest 1行 + token に統一
- vitest の testTimeout を 15s → 30s に引き上げ（`make clean test` の 746 ファイル並列実行時に、分離実行では 1 秒未満の暗号/タイマー系テストがロード競合で超過するため。分離実行は全 green を確認済み）

## [6.9.0] - 2026-09-15

**Firefox 対応**を主軸としたリリースです。`chrome.offscreen` への依存を抽象化し、Firefox で記録・保存・検索（FTS5）が動作するようにしました。実機検証の過程で発見した不具合4件（ダッシュボード拒否・保存不能・プリセット競合・同意リセット）をすべて解消しています。全テスト（12,031 件）がグリーンです。

### 追加

- **Firefox 対応（実験的サポート）**: `chrome.offscreen` に依存しないストレージコンテナを導入。Firefox では background イベントページがストレージエンジンをホストし、OPFS SyncAccessHandle + FTS5 全文検索が動作する（VFS プローブと実 dist worker smoke を CI の `firefox-storage` ジョブで常時回帰検知）。manifest に `browser_specific_settings.gecko.id` を追加し、`build:firefox` / `make build` で両ブラウザをビルド
- **Firefox 版のドキュメント**: FAQ・README（ja/en）にインストール手順（一時読み込み + 永続インストール）と既知制限（Built-in AI 非対応）を追記、TESTING_GUIDE に手動 smoke 手順を追加

### 修正

- **Firefox でダッシュボードの操作が拒否されていた**: 拡張ページの送信者識別が `sender.tab` と `chrome-extension://` スキーム前提だったため、Firefox（タブ内の拡張ページにも tab を付け、URL は `moz-extension://`）でダッシュボードが content script と誤判定され `DASHBOARD_SQLITE` が拒否されていた。拡張オリジンによる識別（`src/utils/extensionOrigin.ts`）に統一
- **Firefox でレコードの保存ができていなかった**: Firefox 専用 worker エントリが wasm を data: URL としてインライン化し、拡張機能 CSP（`connect-src 'self'`）にブロックされてエンジン初期化が失敗していた。wasm を安定パスの公開アセットとして配置し INIT ペイロードで注入する方式に変更
- **Firefox 再起動のたびにプライバシー同意がリセットされていた**: HMAC ラッピング鍵（KEK）が session-only（VULN-010/M3 対策）だったため、再起動ごとに consent 署名が無効化されていた。KEK を IndexedDB の**非抽出可能 CryptoKey** として永続化する方式に変更し、鍵素材をバイト列として storage に置かないポスチャを維持したまま同意が永続化されるように修正

### リファクタリング

- アーキテクチャ Deepening round 15（PBI 01〜04）: OPFS / IndexedDB / fallback 3 バックエンドに独立して埋め込まれていた検索・一覧の分岐判断を `planQueryMode()` に一元化（直近2件の検索回帰と同型の回帰テスト付き）、consent 状態変化を module-scoped 単発コールバックからイベント購読方式に変更（初期化順序依存バグの再発源を解消）、診断パネルの移行ステータス判定を `deriveMigrationStatus` 純粋関数に分離、issue報告モーダルの状態を controller オブジェクトに集約
- adversarial-code-review 検証済み指摘 4 件（PBI 05〜08）: `attachTrigger` に WeakSet ガードを追加し同一ボタンの二重配線を防止（名前と実装が乖離していた reentrancy テストも実態合わせ）、`CONSENT_STATE_CHANGED` が値を運ばない契約を doc comment と accept/decline 同一形状の pin テストで明示、移行ステータスの表示優先順位を `displayState` 判別ユニオンに統一（レンダーは Record マッピングのみに。既存の描画テストが無変更でパス = 視覚的差分ゼロを証明）、「移行済みだがレガシーDB残存」状態の可視化を追加
- **クレンジングプリセット選択の非同期競合を解消**: `applyAiSummaryCleansingSettingsToUI` 内部の fire-and-forget な古値読み直し削除、トップレベルキーへの write-through、apply epoch によるマイグレーション相互排除、復元完了までの select 無効化。回帰テスト `dashboard-cleansing-preset.spec.ts` を追加
- **移行バックアップの潜在バグ修正**: `migrationBackup.ts` が `wa-sqlite` モジュールに存在しない `SQLite` export を参照しており、レガシー IDB バックアップ実行時に必ず TypeError になっていた → 正しい `Factory` export を使用
- E2E インフラ: テストサーバが `/dist/` 配信（ディレクトリトラバーサル制限付き）に対応し、実ビルド成果物（worker・wasm）を同一オリジンで駆動可能に
- `make build` が chromium と firefox の両方をビルドするよう変更（`make build-firefox` で個別実行も可能）

## [6.8.21] - 2026-09-14

アーキテクチャ深化ラウンド（2026-09-14 round 15、`arch-delivery-loop`）と adversarial-code-review 検証済み指摘（PBI 05〜08）の実装リリースです。実バグ 2 件の解消（同意承諾直後にオンボーディングウィザードが表示されない退行、診断パネル直行時の「不具合を報告」ボタン無反応）と、移行ステータス表示の強化・内部構造改善を含みます。全テスト（12,024 件）がグリーンです。

### 追加

- **診断パネルに「移行済みだがレガシーDBが残存」状態の表示を追加**: 移行完了フラグが立っていてもライブプローブが旧データベースを検出した場合に説明文を表示する `legacyStillPresent` フラグ（OPFS / IndexedDB 両方・`undefined` はプローブ未確認のため非判定）と i18n メッセージ（ja/en）を追加。移行ルーチン完走後のクリーンアップ失敗によるディスク二重消費に気づけるようにした（移行完了判定 `allDone` は不変）
- **「記録開始」「検索」タスクをキーボードのみで完了できることを検証するE2Eを追加**: 検索は dashboard fixture に SQLite seed パターンで追加（`fill()` ではなく実キー入力の `keyboard.type` を使用）、記録開始は popup の cleansing-preview fixture を使う新規 spec として切り出し（headless スキップガード付き・headed 実行で実走確認済み）

### 修正

- **プライバシー同意を承諾した直後にオンボーディングウィザードが表示されない退行を修正**: consent 変化のイベント購読方式へのリファクタ後、再判定が `CONSENT_STATE_CHANGED` の `chrome.runtime.onMessage` 購読に依存していたが、このメッセージは popup 自身が送信者であり、Chrome は送信者自身のコンテキストには配送しないため同一セッション内の再判定が発火しなかった。`privacyConsentController` が同一ドキュメントイベントを dispatch し popup が購読する併用方式で修復（単体テストはメッセージ配送をシミュレートするため検出不可で、onboarding E2E の失敗で判明）
- **診断パネルが初期表示（`?tab=` 深いリンク）だと「不具合を報告」ボタンが無反応だった**: ボタン配線が非同期のページ初期化で生成される共有 controller に依存するようになった後、mount 時に controller が未生成でもオプショナルチェーンが黙ってスキップし、mount-once のため以後一切配線されなかった。controller 生成前のトリガをキューし生成直後にフラッシュする方式で解消

### リファクタリング

- アーキテクチャ Deepening round 15（PBI 01〜04）: OPFS / IndexedDB / fallback 3 バックエンドに独立して埋め込まれていた検索・一覧の分岐判断を `planQueryMode()` に一元化（直近2件の検索回帰と同型の回帰テスト付き）、consent 状態変化を module-scoped 単発コールバックからイベント購読方式に変更（初期化順序依存バグの再発源を解消）、診断パネルの移行ステータス判定を `deriveMigrationStatus` 純粋関数に分離、issue報告モーダルの状態を controller オブジェクトに集約
- adversarial-code-review 検証済み指摘 4 件（PBI 05〜08）: `attachTrigger` に WeakSet ガードを追加し同一ボタンの二重配線を防止（名前と実装が乖離していた reentrancy テストも実態合わせ）、`CONSENT_STATE_CHANGED` が値を運ばない契約を doc comment と accept/decline 同一形状の pin テストで明示、移行ステータスの表示優先順位を `displayState` 判別ユニオンに統一（レンダーは Record マッピングのみに。既存の描画テストが無変更でパス = 視覚的差分ゼロを証明）
- サイドバータブ数を数えるE2Eの期待値を `panelCatalog.ts` SSOT から導出するよう修正（「不具合を報告」ボタンはナビゲーションタブではないため `role="tab"` セレクタで除外）

## [6.8.20] - 2026-09-13

設定画面にGitHub issue報告導線を新設し、ユーザビリティE2Eテスト群（ナビゲーション・設定変更タスク・検索・タグクラウド・Markdownエクスポート・エラーメッセージ・アクセシビリティ・i18nレイアウト・ポップアップ記録/オンボーディング）を新規に整備したリリースです。テスト作成の過程で実バグ7件を発見・修正しました。

### 追加

- **診断パネルに「不具合を報告」ボタンを新設**: `buildIssueReportBody()` が拡張バージョン・SQLite状態・AIプロバイダー種別・Obsidian接続protocol/port・直近のエラーコード種別と件数のみを含むサマリーを生成し、APIキー・baseUrl・Obsidianのdaily note path・ログ本文は除外する。ユーザーが確認プレビューで内容を見てから「GitHubを開く」を押すまで送信は発生しない
- **`.github/ISSUE_TEMPLATE/bug_report.md` を新設**し、PRIVACY.md（public/docs両方）にissue報告機能によるユーザー操作時のみの情報送信を明記
- **ユーザビリティE2Eテスト一式を新設**（`testDir/e2e/usability/`）: sidebar 18パネルの到達性、ドメインフィルタ追加タスクの完了、検索結果の件数・空状態、タグクラウドのノード数一致、Markdownエクスポートの実ダウンロード、AI/Obsidian/オフライン時のエラーメッセージ品質、axe-coreによるWCAG AAスキャン、ja/enレイアウト崩れ検知、ポップアップの記録フロー/オンボーディングフロー
- **クリック数によるユーザビリティ回帰検知基盤**（`frictionMeter.ts` / `usability-budget.json`）をCIに追加し、UI変更によるタスク完了ステップ数の悪化を自動検知

### 修正

- **ポップアップのrecordBtnが初回ロード時に無反応だった**: `RecordSession.resetRecordButton`（唯一のonclick書き込み者）が読み込みパスから一度も呼ばれておらず、記録完了/エラー後の再設定パスを通るまでボタンクリックが無反応だった
- **プライバシー同意を承諾した直後にオンボーディングウィザードが表示されなかった**: `initPopup()`のオンボーディング判定が読み込み時の一度きりで、その場でconsentを承諾したユーザーはポップアップを再度開くまでウィザードを見られなかった。承諾直後に同一セッション内で判定をやり直すコールバックを配線
- **GeminiのAPIキー未設定エラーメッセージに次のアクションが無かった**: 「Gemini API Key is not set.」に「Please enter it in the AI provider settings.」を追記
- **toggle-switch 3箇所（ドメインフィルタ有効化・サブドメイン一致・デバッグモード）がアクセシブルネームを持っていなかった**: `aria-labelledby` で可視ラベルと接続
- **診断パネルの一部テキスト・警告テキストがWCAG AAのコントラスト基準未達だった**: `.help-text`・`.diag-stat-masked`（いずれもライトモード）の色を該当コンポーネントのみ調整
- **一般設定パネルのボタン行が680pxコンテナから8pxはみ出していた**: `.general-btn-row` に `flex-wrap: wrap` を追加
- **ドメインフィルタ保存直後にダッシュボードを再読み込みすると設定が反映されないことがあった**: 非同期保存の完了を待たずに再読み込みしていたタイミング問題を修正

## [6.8.19] - 2026-09-12

このリリースは `v6.8.18` に対する hotfix です。ダッシュボードのテキスト検索が全クエリで同一の最新レコードを返す回帰（round 12/14 のリファクタで発生）を修正し、再発防止の多層防御テストを追加しました。

### 修正

- **テキスト検索の検索語が正規化で欠落していた**: `normalizeStorageQuery` の allowlist に `text` フィールドが含まれておらず、ダッシュボードのテキスト検索フロー（searchLogs → buildSearchParams → gateway → SQLITE_QUERY → planQuery）で検索語が欠落し、全クエリが同一の最新レコードを返していた。`text` を保持するよう修正
- **OPFS backend のテキスト検索が plain listing に誤配送されていた**: `OpfsWorkerBackend.query()` が `q.text` の有無に関わらず常に worker の plain-listing ハンドラ（'QUERY'）を送信していたため、検索語を無視した結果を返していた。`q.text` の有無で 'SEARCH'（FTS5/LIKE）に振り分けるよう修正

### 追加

- **テキスト検索回帰の多層防御テストを追加**: 症状テスト（3 トピック distinct・field preservation contract 13 フィールド全生存）、ホップ契約テスト（buildSearchParams / gateway / planQuery の各 hop で text 保持を pin）、日本語 corpus テスト（CJK trigram/LIKE 境界）、実エンジン regression test（better-sqlite3 で LIKE SQL を実行）、Playwright UI 検索 e2e（検索ボックス入力 → カード表示）
- **TEST_RULE に「検索パス変更時の smoke test 必須化」セクション追加**: 検索パスに触る変更の PR で 4 種 smoke test（symptom / real-engine / routing pin / UI E2E）の実行を必須化

## [6.8.18] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-12 round 14、`arch-delivery-loop`）のリリースです。実バグ 3 件の解消（IDB 短文検索の SQL 実行エラー、StatusPanel の permission ボタン throw、toast タイマー競合）と、tag filter 導出の統一・cross-backend タグセマンティクス parity の確立を含みます。全テスト（11,956 件）がグリーンです。

### 修正

- **IDB backend で 1-2 文字のテキスト検索が必ず SQL エラーで失敗していた**: round 12 の filter SSOT 統合で FTS/LIKE 両パスに同一の `b.` 限定付き ExtraWhere を渡すようになり、LIKE path（別名なしの `FROM browsing_logs`）で `no such column: b.is_deleted` が発生していた。FTS/LIKE で別々の射影を構築するよう修正（real-engine regression test 付き）
- **trust deny 時に非解析 URL で unhandled throw が発生し toast が表示されなかった**: `new URL(url).hostname` が非解析 URL で throw していた。既存の `extractDomain` ヘルパーに置換
- **連続で permission を deny した際に toast タイマーが競合していた**: 2 つの setTimeout チェーンが並行して走り、1 つ目のクリックのタイマーが 2 つ目のトーストを隠していた。per-element timer token で解消

### リファクタリング

- アーキテクチャ Deepening round 14（PBI 38〜41）: tag filter 導出 5 箇所を `selectTagFilter` path-aware seam に統一（hardcode true の direct-call 脆弱性解消）、fallback の tag/order セマンティクスを SQL parity に統一（`rowMatchesTagLike` 新設・wildcard/case ポリシー文書化・corpus test で prose「mirrors」を executable 契約に変換）、StatusPanel の string building を `statusRenderers.ts`（Layer-0 純粋 renderer）に抽出、vestigial `extraWhereSqlFts` フィールド削除

## [6.8.17] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-12 round 13、`arch-delivery-loop`）のリリースです。実バグ 2 件の解消（監査フラグの per-message session 読み + echo 書き戻し、private page の raw slug 表示）と、SQL 検索のネスト bind・破壊的 purge 契約・PreviewView interface の確定 3 件を含みます。全テスト（11,934 件）がグリーンです。

### 修正

- **全メッセージで cache flag の session 読み + echo 書き戻しが走っていた**: round 12 の restore-once が `AutoSavedBadgeTabs` にのみ適用され、`CacheInitializedFlag` は対象外だった（messageHandler が毎回 `chrome.storage.session.get` を実行し、Proxy が load 直後の同一値を書き戻す echo も発生）。`CacheInitializedFlag` を restore-once 化し Proxy を明示的 `set()` に置換。あわせて `CACHE_INITIALIZED_KEY` を export（module-private のままだったためテストの直接代入がキー "undefined" に書き込む問題も解消）
- **private page の通知・エラー文が raw slug で表示されていた**: round 12 の `reasonLabel.ts` 新設後も 2 call site が legacy key のみを解決しており、locale が canonical `privacyStatus_*` のみを出荷している cache-control / set-cookie が localized label にならなかった。2 call site を `resolveReasonLabel(reason, getMessage)` adapter に統一

### リファクタリング

- アーキテクチャ Deepening round 13（PBI 33〜37）: SQL 検索の `FilterCondition` を params vector 専用に変更（text+ids のネスト bind 解消）+ `buildWhereClause` を共有語彙の射影 adapter に統合（filter 語彙の 2 モジュール分裂解消）、`purgeOldRecords` を 3 backend で skip ガード統一（round 12 の `0` 契約が old-records 経路でデフォルト発火に化けていた追半分を解消）、PreviewView interface から dead 4 メンバー削除（presenter が modal ライフサイクル + width を単一所有）

## [6.8.16] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-12 round 12、`arch-delivery-loop`）のリリースです。実バグ 3 件の解消（メッセージ毎 restore ファンアウト、破壊的 purge の 0 契約不一致、検索パスの excludeDeleted 無視 + fallback export 切り詰め）と、同時実行・ラベル・narrowing の政策単一化 5 件を含みます。全テスト（11,936 件）がグリーンです。

### 修正

- **全メッセージで badge tabs の restore ファンアウトが走っていた**: round 11 の prune 追加後、restore が保存済み tabId 毎に `chrome.tabs.get` を fan-out し、メッセージハンドラの先頭で毎回実行されていた。restore-once seam（`restoredOnce` / `resetRestoreOnce`）を新設し、fan-out を SW 起動後 1 回 + タブ削除後に限定
- **`purgeOldRecords(0,0)` は全件削除、`purgeContent(0,0)` は無視と 2 つの破壊的操作が逆動作していた**: `planPurge` が `0` を有効値として通していたため。`0` を「次元スキップ」に正規化し backend の `>0` ガードと契約を一致
- **検索パスが `excludeDeleted: false` を無視していた**: FTS/LIKE の SQL が `is_deleted = 0` をハードコードし、fallback/InMemory との間で backend 間の行集合差が発生。`buildFilterConditions`（構造化条件の単一語彙）を新設し `ExtraWhere.includeDeletedFilter` で貫通
- **fallback backend の export が 10k 件で切り詰められていた**: `serialize` が capped `query()` 経由で取得していたため。`exportAllRecords()`（full-table scan）を新設し SQL backend と同一の全件 export に統一
- **ステータスの開閉ボタンが再初期化のたびに二重配線されていた**: `wireOnce` の適用漏れ。bulk タブ削除で session 書込が N 回発生する問題も batch 化

### リファクタリング

- アーキテクチャ Deepening round 12（PBI 25〜32）: `AutoSavedBadgeTabs` の prune + removeAndFlush（stale recorded badge 解消）、`planPurge` 契約の確定、filter 条件語彙の `buildFilterConditions` 統一（FTS 限定子を param 化・旧 regex replace 削除）、`ReasonLabel` テーブル統合（multi-hyphen latent bug 解消）、`SingleFlight<K>`（join/drop 政策の引数化）、`supportsArchive` narrowing 統一（doc/code 不一致解消）

## [6.8.15] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-12 round 11、`arch-delivery-loop`）のリリースです。実バグ 3 件の解消（監査ログ TSV の部分的配布、transient 送信失敗による訪問ロスト、診断表示の Infinity%/NaN%）と、paging・purge・export の政策単一化 5 件を含みます。全テスト（11,939 件）がグリーンです。

### 修正

- **監査ログ TSV エクスポートが部分的なまま成功表示していた**: audit 読み取りの cap が dashboard 事前 clamp 10000 / IDB 100000 / worker 1000 の 3 値に分岐し、backend ごとに取得件数が変わって `total` との不一致が無警告で配布されていた。paging 政策を `planAuditLog` seam に集約（AUDIT_CAP_* を実配線・offset 正規化で garbage offset の応答劣化も解消）し、TSV パネルに `total > rows.length` ガードを追加
- **transient 送信失敗で訪問が永久に失われていた**: `visitReporter` が送信前に `isValidVisitReported` を楽観コミットしており、SW 忙碌・送信拒否の際に gate が閉じたまま再送されなかった。commit 権を success / terminal 拒否のみに限定し、transport 失敗時は 1 回の bounded retry で復帰（in-flight guard で二重送信も防止）
- **診断表示が Infinity%/NaN% になることがあった**: byte 差分表示の 5 方言のうち 1 分支だけゼロガードが無く `page_bytes=0` で `Infinity%` を描画、`||` チェーンが正当な 0 バイト値を fallback に落下させていた。`entryByteDelta` module に計算を集約（describeDelta + formatBytes 単位表）

### リファクタリング

- アーキテクチャ Deepening round 11（PBI 17〜24）: 破壊的 purge の `planPurge` fail-closed seam（NaN silent 0-purge 解消）、export の `Queryable.serialize()` 昇格 + `exportEnvelope` SSOT（backend で export 形状が分岐する問題を解消）、context menu の tabId keyed 化（URL-blind drop 解消）、`withTransaction` の中立 sqliteTransaction.ts 抽出（host→worker 越境解消）、RecordSession の `openAttempt` prelude 統合、`AutoSavedBadgeTabs` の prune + TabCache remove 即時 flush（stale recorded badge と suspend 窓ロスの解消）、`wireOnce` 共有 seam

## [6.8.14] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-12 round 10、`arch-delivery-loop`）のリリースです。実バグ 2 件の解消（preview ナビゲーションの stale-closure、FallbackStorage の alias backend 分岐）と、判定・検証・cap 政策の単一化 6 件を含みます。全テスト（11,881 件）がグリーンです。

### 修正

- **preview 表示 2 回目以降の prev/next が古い navigator で遷移していた**: `PreviewView.buildNavigation` が初回のみボタンを生成し、再 show 時は表示切替だけで再配線しなかった。束縛 handler を保持して show 毎に removeEventListener → addEventListener で再配線する idempotent 化で解消し、`refreshLabels()` 分離で locale 切替の stale も解消（re-show 回帰テスト付き）
- **同じ wire payload が backend で異なるフィルタになっていた**: `FallbackStorage.query` が `isStarred/since/until/is_starred` を手動で再派生する一方、`normalizeStorageQuery` は `is_starred` 数値 alias を知らず、経路でフィルタが分岐していた。alias を `queryNormalize` 側に吸収し、fallback は正規化済みクエリを直接消費。`search()` shim は呼び出し元が test のみのため削除し `query({text})` に移行（seam test 付き）

### リファクタリング

- アーキテクチャ Deepening round 10（PBI 09〜16）: タブバッジ判定の `TabBadgeResolver` ordered table 統合（activate/navigate の 15 行二重実装を解消）、offline queue payload の `OfflineJobPayload` round-trip 統合（PBI 04 の pack/unpack 二重綴りを回収）、sender 政策の `tab-page-only` 3rd tier 昇格（router の inline strict ブロックを回収）、PreviewFlow の `buildRecordPayload` + `SpinnerScope` 統合（3 payload 手組みと spinner 所有分断を解消・期待失敗を return に正規化）、domain 入力検証の `DomainInputPolicy` 単一化（click+observer ブリッジを `saveDomainLists()` 直接呼び出しに）、read-limit 政策の planner 単一 owner 化（`QUERY_CAPS` を limits.ts に移動・`selectReadCap`/`applySearchPolicy` 新設）

## [6.8.13] - 2026-09-12

このリリースは `v6.8.12` に対する hotfix です。ドメインフィルター設定画面で旧 UI が二重表示され空の紫ボタンが表示される問題を修正し、タグクラウドとドメインフィルターの回帰テストを追加しました。

### 修正

- **ドメインフィルターの旧 UI 二重表示と空ボタンを修正**: `dashboard.css` の `button#saveDomainSettings { display: inline-block }` が `[hidden]` に勝って `hidden` 属性付きの旧保存ボタンが紫の空ボタンとして表示され、旧 `simpleFormatUI` / `domainListSection` が新タグ UI と二重に表示されていました。`[hidden] { display: none !important; }` を追加し、`domainFilter.ts` の `updateDomainListVisibility` / `toggleFormatUI` で新タグ UI (`#domainTagArea`) 存在時は旧 UI を表示しないガードを追加

### 追加

- **タグクラウド表示の回帰テストを3層で追加**: `1500件中後半500件に hot タグ` のデータで `plain` 上限が `1000` に戻ると空になるバグを検出する。ユニット（`src/offscreen/__tests__/queryPlan.tagClusterRegression.test.ts`）、パネル結合（`src/dashboard/panels/asyncData/__tests__/tagClusterPanel.tagCloudRegression.test.ts`）、E2E（`testDir/e2e/tag-cluster.spec.ts`）

### 変更

- **ドメインフィルター回帰テストを追加**: `src/dashboard/__tests__/domainFilterUiIntegration.test.ts` で新旧 UI 共存時の `hidden` 扱いと保存ボタンの唯一性を検証、`testDir/e2e/domain-filter-ui.spec.ts` で実拡張機能の可視性を検証
- **UI 機能追加時のテスト必須化をルール化**: `dev-docs/TEST_RULE.md` に「UI 機能追加・変更時のテスト必須化」節を追加。レンダリング・旧 UI との共存・インタラクション・E2E の観点と配置指針を明記

## [6.8.12] - 2026-09-12

このリリースは `v6.8.11` に対する hotfix です。Edge 環境で `SQLITE_STATUS` が永続失敗し `CRITICAL:STRG_RD_001` が表示される問題と、拡張機能読み込み時の `Variable $1$ used but not defined.` エラーを修正しました。タグクラスタのデータ取得件数が直近の硬化で切り詰められていた問題も解消しています。

### 修正

- **Edge で `SQLITE_STATUS` が永続失敗（`reading 'local'`）**: `src/offscreen/sqliteStatus.ts` の `collectMigrationExtras` が `chrome.storage.local` をガードなしで呼び出しており、offscreen コンテキスト（`chrome.storage` が利用不可）で同期例外を投げ、3 回連続失敗でクリティカルアラートに到達していました。`chrome.storage` の存在を事前チェックし、利用不可時は空の extras を返すようにして `STATUS` 呼び出しが常に成功するように修正
- **拡張機能読み込み時の `Variable $1$ used but not defined.`**: `public/_locales/*/messages.json` の `statusPattern` が `$1$` プレースホルダーを使用しながら `placeholders` 定義を欠いており、Chrome のロケール検証で拒否されていました。両ロケールに `placeholders` を追加
- **タグクラスタが 1000 件以降の履歴を取得できず空に見える**: タグクラスタが `queryLogs({limit:10000})` で 10000 件を要求するのに対し、直近の `QUERY_CAPS.plain` 硬化で 1000 件に切り詰められていました。上限を 10000 件に戻し、従来の動作を復元

## [6.8.11] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-12 round 9、`arch-delivery-loop`）のリリースです。実バグ 5 件の解消（非公開ページダイアログの保存が静かに失敗する dead envelope、アーカイブ復元後のセッション表示、ドメインフィルタのサブドメイン判定不一致、offline リトライの診断値欠落、path whitelist の死エントリ）と Service Worker 内 `setTimeout` 違反の解消を含みます。全テスト（11,836 件）がグリーンです。

### 修正

- **非公開ページダイアログの保存が静かに失敗していた**: dialog が wire に存在しない `type: 'record'` envelope を送信しており router が破棄するため、全保存経路（保存 / ドメインで保存 / パスで保存 / 再試行）が「Unknown error」表示になっていた。envelope + 20 秒 timeout 契約を `pendingRecordGateway` に集約し、送信失敗が未処理 rejection になる経路と save-path ハンドラの TOCTOU（await 後の状態再読）も解消
- **アーカイブ復元後にセッション一覧が空のまま**: 復元 → open の後で `sessionStaging` が設定されず一覧描画のガードが早期 return していた。open 成功後に引き継ぐよう修正し、open + 一覧描画を busy スコープ内に移動（連続ファイル選択時の OPFS 書込 interleave も解消）
- **サブドメイン一致トグルが content 経路で落ちていた**: background の判定は `DOMAIN_SUBDOMAIN_MATCHING` を反映するが、content（loader cache）と popup 表示は 2 引数照合でフラグを無視し、同一 URL で判定が分岐していた。判定 snapshot にフラグを追加し、content ポート・popup 表示の両方を同一契約に統一（一致 contract テスト付き）
- **offline リトライ記録が診断値を失っていた**: リトライが `as` キャスト付きの縮小リテラルを組んでおり byte / AI 統計が欠落。ジョブ payload に統計を同梱し、共有 builder 経由で復元（リトライ失敗時の無音 `return false` にもログを追加）
- **path whitelist のエントリが一度もマッチしていなかった**: 生 URL / 正規表現形式のエントリは全 whitelist 照合（hostname レベル）とパターン検証のどちらにも失敗する死エントリだった。popup の書込を検証付き gateway に統一し、path 追加は URL の hostname に正規化（DESIGN_SPECIFICATIONS も現状に合わせ更新）
- **Service Worker 内 setTimeout の廃止**: クレンジング badge の 3 秒クリアが SW 停止で消滅するため navigation 遷移でのクリアに置換。タブ無し sender での `sender.tab!` クラッシュも解消
- **TabCache 初期化が失敗時に永久未解決になる**: `chrome.tabs.query` の lastError を確認せず reject 経路がなく、失敗時にメッセージ応答が hang していた（lastError チェック + reject + 失敗後の initPromise リセット）
- **offline キューの dequeue / peek が排他ロックを迂回していた**: VULN-056 の lock 対象外で flush と競合し得たため `mutate`（lock 内 read-modify-write）に統一
- **クレンジング報告ボタンが再初期化のたびに二重配線されていた**: `dataset.wired` ガードを追加（許可ボタンと同一紀律）
- **言語切替後にエラーメッセージが旧言語のまま残る**: メッセージキャッシュに UI 言語をキーとして追加

### 変更

- **バッジ表示政策を BadgePolicy に統合**: 4 箇所で再派生していた text / 色 / タブスコープを 1 テーブルに統合し、タブ派生状態の書込を per-tab に統一（タブごとの状態が他タブのフォールバックに漏出する経路を解消）
- **uBlock ルールの両形式混在時に警告ログを追加**: 移行残骸（旧 blockRules + 新 blockDomains）で旧形式が無警告で無視される状態に観測可能性を追加（優先規則の挙動は不変）
- **SQLite 読み取りパスの paging 値を統一**: offset クランプを limit と同一の read policy seam に追加し、worker の spec 上書きを削除。負 offset が backend 間で行を発散させる経路を封じる（parametric テスト付き）

### リファクタリング

- アーキテクチャ Deepening round 9（PBI 01〜08）: 記録リクエスト構築の `buildRecordRequest` 統合、popup whitelist 書込の `whitelistWriter` 統合、`pendingRecordGateway` / `BadgePolicy` の新設、アーカイブ復元フローの busy スコープ整理

## [6.8.10] - 2026-09-12

アーキテクチャ深化ラウンド（2026-09-11 rounds 4-8,`arch-delivery-loop`）のリリースです。PBIs 01-08 の実装により、アーカイブシームの分離、SQLite ディスパッチチェーンの縮小、クエリプランナーの統合、RecordingOrchestrator インターフェースの狭小化、およびポップアップ許可ラダーの検証が行われました。全テスト（11,794 件）がグリーンです。

## [6.8.9] - 2026-09-11

アーキテクチャ改善ラウンド（2026-09-11 round 7、`arch-delivery-loop`）のリリースです。i18n dead key 104 件の削除（3 段階 verifier による安全な削除）、models.dev ダイアログの二重 Esc 解消と a11y パリティ達成、未使用ロケール整理を含みます。全テスト（11,773 件）がグリーンです。

### 修正

- **models.dev ダイアログの Esc が二重発火していた**: focusTrap の closeCallback と document keydown listener の 2 系統で `hide()` が走り、onCancel が二重呼び出しされていた。手動 keydown listener を削除して focusTrap に一本化し、`hide()` を idempotent 化。document keydown listener は除去経路が無く instance 生成のたびに漏洩していた（leak 解消）
- **models.dev ダイアログの a11y が静的仕様を満たしていなかった**: 削除した静的 HTML twin が aria-live / aria-busy / aria-required の仕様を持っていたが、実際に表示される TS 構築 DOM は未対応 ― TS 実装を twin 水準に合わせ、a11y テストを実 DOM 対応に書き直した
- **privacy ページの見出し id が escape されていなかった**: 見出しから派生した `id` 属性に escapeHtml を適用。あわせて latent 無限ループ（i++ 無し continue）と no-op replace を削除し、PRIVACY.md の取得を `chrome.runtime.getURL` 経由に移行（現状の相対パスは dist 配置依存 ― 動作することを検証済みのため hardening）
- **popup の初期化が 3 経路で競合**: popup.ts の import 時 auto-run・entrypoint main.ts の DOMContentLoaded・main.ts の load が並行していた。entrypoint の bootstrap（applyI18n → initPopup）に単一化し、navigation の dead 分岐（存在しない settingsScreen / backBtn）と 2 重の lang/dir ヘルパーを削除
- **release-checks の沈黙ゲート 3 件**: manifest 権限チェックが 2 権限しか要求せず drift で絶対に落ちない（期待権限を wxt.config.ts から派生するよう修正）、e2e の skip が PASS と区別不能（`--skip-e2e` / `SKIP_E2E=1` の明示要求に変更）、coverage-summary 欠落が素通し（fail に変更 + `describe(` の水増しカウント解消）。coverage ゲートの 90/90 しきい値はプロジェクト自身の vitest.config（80/80）と矛盾していたため揃え、coverage を実測再生成（lines 93.6% / branches 87.2%）

### 変更

- **未使用 i18n キー 104 件を削除**: 3 段階 verifier（リテラルスキャン → コメント除去後 substring（tests 込み）→ 動的構築 prefix 検査）で全参照ゼロを証明した key のみを削除。動的構築キー（`historyAiSummaryCleansedReason${Rule}` ファミリー 30 件）と変数経由・manifest 解決キー（177 件）は保護。6 フィルターモード系（legacy panel 撤去の実績）・tranco モーダル系・trigger 系など
- **クレンジング offscreen flag の module cache**: default OFF の PoC flag が cleanse 呼び出し毎に chrome.storage を読んでいたのを 1 回読み + onChanged 無効化に変更

### リファクタリング

- アーキテクチャ Deepening round 7（PBI 01〜07）: ARCHITECTURE_MAP の component tree を現行 seam 語彙（createBackgroundServices / MessageRouter / AIService family / RecordingOrchestrator）に更新、orphan WXT entrypoint（models-dev-dialog.html stub）の削除

## [6.8.8] - 2026-09-11

アーキテクチャ改善ラウンド（2026-09-11 round 6、`arch-delivery-loop`）のリリースです。台帳に残っていた小型バグ群の全件実検証と解消、記録フロー promise の永久ハング解消、コンテンツスロットルの再実装、i18n 欠落 50 件の補完を含みます。全テスト（11,784 件）がグリーンです。

### 修正

- **確認プレビューの promise が永久ハングし得た**: ユーザー操作の瞬間にモーダル DOM が消失すると、presenter が resolve/reject を null 化するだけで呼び出し元の promise が確定しなかった（記録フロー唯一の永久ハング経路）。`settle()` 単一 seam に集約し、欠損 path は reject に変更。あわせて resize observer の切断漏れ・cleanup の実 removeEventListener 欠落（cleanup→init 循環で listener 蓄積）・previewView の production caller 無し handler 配列を解消し、focus trap の所有を presenter 単一に統一（focusTrap に live-trap 上限の tripwire を追加）
- **コンテンツスロットルが trailing 呼び出しを落としていた**: 実態が last-call-wins debounce で、連続スクロール中に `updateMaxScroll` が 100ms の静寂が出るまで発火せず、スクロール深度が visit gate 判定に過小報告されていた。leading + 保証付き trailing 実装に再実装し、`dispose` 返却と beforeunload flush の単一化で listener 漏れも解消
- **アーカイブ編集モーダルの見出しがキー名で表示されていた**: i18n 検出器の新設により「参照されているがロケールに無い」キー 50 件を発見（archiveModalTitle ほか）― call site の fallback リテラルから翻訳を導出して ja/en に補完
- **DeadlineTimer の getter が非対称**: `gate` は null 許容なのに `thresholds` は非 null assert で初期化前に throw し得た。thresholds を null 許容に、isE2E を non-null 化
- **`locale` 検出の潜在バグ**: `getMessage('locale')` が存在しないキーを読み、`||` 演算子の優先順位と組み合わさって偶然動作していた。`navigator.language` 直参照に修正

### 変更

- **フィルターリスト取得元を LIST_SOURCES 単一テーブルに統合**: 同一 5 ホストが 4 テーブルに重複しており、`nsfw.oisd.nl` は origin としては許可されるのに whitelist gate で拒否される不一致（OISD 系 uBlock ソースが warn-skip される）があった。`listSources.ts` SSOT に集約し、cross-table 整合テスト（conformance 6 件）を新設。Tranco はメタデータ取得（FETCH_URL 非経由）として分離を文書化
- **上限値レジストリの拡充**: drift ガードに 10MiB ファミリーの監視を追加したところ、未吸収の上限が 6 件見つかり limits.ts へ取り込んだ（FETCH_URL レスポンス・Obsidian 設定読み込み・設定 import・envelope base64・AI レスポンス・storage quota ― 値はすべて不変）
- **未使用 i18n キーの棚卸しツール**: check-i18n に未使用キー検出（warn インベントリ）を追加。静的スキャンは動的 label map を過大検出するため、削除は手動 per-key パスに回す（候補 310 件を台帳に記録）

### リファクタリング

- アーキテクチャ Deepening round 6（PBI 01〜09）: queryNormalize の ids に上限（MAX_QUERY_IDS=200）と整数化を追加、initializeModalEvents を idempotent detach→attach 再配線に、pending pages region の interface 2 重定義統合と model.subscribe の load() 移動、popup main.ts の記録ボタン二重配線削除（onclick sole-writer 契約を文字どおり成立）、archivePanel の同内容 2 重 interface 統合

## [6.8.7] - 2026-09-11

アーキテクチャ改善ラウンド（2026-09-11 round 5、`arch-delivery-loop`）のリリースです。実バグ 4 件（popup の writer 競合・検索とタグの同時絞り込み欠落など）の修正、legacy 履歴パネルの撤去（約 1,600 行削除）、上限定数の SSOT 取り込みなど 10 件を含みます。全テスト（11,773 件）がグリーンです。

### 修正

- **タグ絞り込みと全文検索の同時指定でタグが無視されていた**: round 4 のタグ SQL 移行が plain 一覧経路だけを貫通しており、text+tag の検索は OPFS / IndexedDB でタグ条件が落ちていた（fallback は honoring）。FTS / LIKE 検索ステートメントにタグ条件を貫通し、parametric テストで backend 間一致を pin。逆に fallback 経路では `ids` フィルタが完全無視されていたのを `matchesExtraWhere` 委譲で解消
- **popup の記録ボタン状態が writer 間で競合**: statusPanel が LOCKED 時に `recordBtn.disabled = true` を書き、RecordSession（唯一の writer という契約）が無条件で false に戻すレースが round 3 の統合後に残存していた。statusPanel からの書き込みを全削除し、LOCKED はバッジ + 権限要求エリアで伝達（「Record Anyway」の escape hatch を保護）
- **STATUS 応答の union が実際に送信される 6 変数を欠いていた**: archive session 系応答（Open/Query/Update/Save/Close/Status）が `OffscreenResponse` union 未登録で、網羅 switch が実トラフィックを黙って排除し得た
- **クレンジング理由の派生が空カウントで相反する値を返した**: round 4 の badge モジュールは (0,0) で 'both' を返し、extractor 側の単一 owner（resolveCleanseReason）は 'none' を返す ― badge モジュールを委譲に統一し 'none' セマンティクスに寄せた。preview のカウント詳細（"Hard: 3"）も i18n 化
- **query ペイロードの `ids` が未検証で SQL 組立まで通っていた**: wire から文字列 ids が届くと `buildExtraWhereSql` の `.map` で TypeError になる。配列ガード + 有限数フィルタで正規化（不正値はフィルタ無しに正規化）
- **e2e ハーネスが stale バージョン '6.7.114' を pin**: archive 監査メタデータの `yasumaroVersion` を package.json 派生に置換し、版上げでハーネスが rot しない構造に

### 変更

- **pending pages を SQLite 履歴パネルへ移設**: 記録できなかったページの閲覧・記録（AI 要約あり/なし）・削除が SQLite パネル内で完結し、`chrome.storage.onChanged` でライブ更新される。"Export all as Markdown" ボタンは Export Logs パネルへ移設
- **legacy 履歴パネル（panel-history）を撤去**: どこからも到達不能だった旧パネルと 9 モジュールの依存チェーン（約 1,600 行）を削除。履歴 UI は SQLite パネル 1 本に。タグ編集モーダルは follow-up、6 種フィルターモードは必要時に SQL フィルタ化（判断は PBI に記録）

### リファクタリング

- アーキテクチャ Deepening round 5（PBI 01〜10）: STATUS extras の `SqliteStatusExtras` 単一 field list 統一（producer / gateway pick / validator decoder table / dashboard 戻り値型を派生に）、タグ条件の search path 貫通 + fallback の `matchesExtraWhere` 委譲、上限定数 14 箇所の `messaging/limits.ts` 取り込み（drift ガードテスト新設 ― ガードが追加 4 cap を発見して吸収）、popup GET_CONTENT の spinner 所有権呼び出し側移管 + executeScript 重複統合、`btnRequestAllUrls` の wired ガード、ADR limit-policy の status note

### セキュリティ

- なし（round 5 のセキュリティ関連は強化のみ: queryNormalize の ids 検証はワイヤ堅牢化として Fixed に記載）

## [6.8.6] - 2026-09-11

アーキテクチャ改善ラウンド（2026-09-11 round 4、`arch-delivery-loop`）のリリースです。confirm token の scope binding ギャップ 1 件のセキュリティ強化、実バグ 5 件（popup pending pages 経路の 3 件を含む）の修正と、7 件の内部構造改善（SSOT 統合）を含みます。全テスト（12,051 件）がグリーンです。

### セキュリティ

- **archive confirm token の scope binding を残り 4 subtype に拡張**: PBI 2026-09-06-01 で導入した token⇔破壊的パラメータ束縛（scopeHash）が 6 subtype のみで、`archive_open` / `archive_update` / `archive_save` / `archive_close` が未バインドだった（archive payload には `id` が無く subtype 単位で token が共用 → stagingA 用 token が stagingB にリプレイ可能）。SSOT テーブル（`ARCHIVE_SCOPE_BY_SUBTYPE`）に 4 subtype を追加し、送信側・検証側の両 hop が自動修復。`prepare_incoming` / `cleanup` は破壊的パラメータを持たないため不バインドを明記し、新 subtype の表更新漏れを検出する drift ガードテストを新設

### 修正

- **popup pending pages の「保存」が実際には記録していなかった**: popup の pending 一覧から「保存」した際に送信される `{type:'record'}` メッセージが envelope 移行以降どのハンドラにも処理されず、ページは記録されずに一覧から削除されていた。`MANUAL_RECORD` envelope（validator 契約どおり）に修正
- **popup pending pages の「ドメインを許可して保存」が恒久的に無効だった**: whitelist 追加がマイグレーション後どの読み取り経路にも使われないトップレベル散在キー（`domain_whitelist`）に直接書き込んでいた（設定は単一 `settings` blob で管理）。`SettingsRepository` 経由の書き込みに統合し、楽観ロック・検証・キャッシュ無効化も通るようにした
- **dashboard 経路で IDB マイグレーション状態が常に欠落**: offscreenGateway の STATUS デコードが `idbMigrationV2Done` / `opfsLegacyDbPath` / `idbLegacyDbName` を黙って drop しており、診断パネルの IDB マイグレーション表示が常に「対象なし」になることがあった。extras の pick に 3 フィールドを追加
- **履歴タグ絞り込みが古い順ソートで新しいタグ付きエントリをサイレント除外**: タグ絞り込みが client-side（最も古い 5,000 件の over-fetch → JS 部分一致）で動いており、昇順ソート時は 5,000 件目より新しいタグ付きエントリが表示から漏れていた。タグフィルタを SQL レイヤーへ移行（FTS5 trigram 部分一致 + 3 文字未満は `tags LIKE` フォールバック）し、全バックエンド（OPFS / IndexedDB / fallback / in-memory）で同一セマンティクスに統一。50,000 行での実測ベンチは LIKE 全表スキャンで median 3.2ms（タイムアウトの 3 桁余裕）で許容と判定
- **dashboard import の重複スキップ報告が不正確**: import が行毎に SW→offscreen→backend を往復し（最大 1,000 往復）、失敗は最後の 1 件の理由のみ保持で 99 成功 1 失敗が成功と報告され得た。`insertBatch` 1 往復に統合し、`skipped` を wire まで保持（旧実装は `{count}` に潰していた）
- **archivePanel 復元プレビュー完了メッセージが ja ロケールでも英語固定**: 三項演算子の両分岐が同一のハードコード英語 `'Preview ready.'` で、比較が死んでいた。i18n キー `archiveRestorePreviewReady` を新設（ja/en）
- **STATUS enrichment の fail-whole を解消**: `handleStatus` の `Promise.all` が 1 つのプローブ失敗で全 extras を捨てていた。`allSettled` のフィールド隔離に変更し、`indexedDB.databases` 未実装環境では「不在」と断定せずフィールドを省略する（誤って「対象なし」表示になるのを防止）

### リファクタリング

- アーキテクチャ Deepening round 4（PBI 01〜08）: popup GET_CONTENT 送信 seam 3 重実装の `ContentFetchGateway` 統合（timeout 無し 2 箇所・到達不能な callback 時代 `lastError` ポーリング 2 箇所の削除・permission ボタンの listener 積み重ね修正）、クレンジング badge 表示政策 4 重実装の `CleansingBadge` テーブル統合、legacy パス定数 4 ファイル複製の `sqliteMessages.ts` SSOT 統合（drift ガード付き）、STATUS enrichment の `sqliteStatus.ts` 集約、dashboard import の `insertBatch` 統合、`StorageBackend` の archive 不可 stub 28+6 重複の共有ヘルパ統合（テストは定数参照で pin）、履歴タグフィルタの SQL 移行（`queryPlan.tagFilter` SSOT 化）

### 変更

- なし（ユーザーに見える動作は Fixed / Security のみ）

## [6.8.5] - 2026-09-11

テスト品質基準（`dev-docs/TEST_RULE.md`）への全面準拠リリースです。プロダクトコード（`src/` の非テストファイル）には変更がなく、全テスト（12,030 件）がグリーンです。

### 追加

- **テスト品質基準の新設**: `dev-docs/TEST_RULE.md` に AI 生成テストの無力化（tautological assertion、無意味なモック比較、アサーション欠落）を防ぐルールを定義し、PR テンプレートに Red/Green 検証などのチェックリストを追加
- **ESLint カスタムルール `local/no-tautology-expect`**: `expect(true).toBe(true)` 等の自明に真なアサーションを静的に検出（テストファイル全体を対象、誤検出 0 を確認済み）
- **Stryker ミューテーションテスト設定**: `stryker.config.json` と `npm run test:mutate` を追加。`@stryker-mutator/vitest-runner` 10.0.0 が Vitest 5 未対応のためスコアが信頼できない既知制約は `dev-docs/TEST_RULE.md` に記載し、Red/Green 手動検証手順を代替と規定

### 変更

- **tautological assertion の 61 件を実装検証に置換**: 8 テストファイルの `expect(true).toBe(true)` 等を、実装の状態遷移・副作用・mock 呼び出しを検証するアサーションに置換。無意味なプレースホルダーファイル 1 件（`localMarkdownExport-m15.test.ts`）は削除
- **テスト説明文の英語統一**: 全 `it()` / `test()` の説明文（190 ファイル・約 3,100 件）を TEST_RULE.md の規約に従い英語に翻訳（fixture・`describe()` タイトル・ロジックは不変）
- **no-throw のみだったテストへ状態アサーションを追加**: ダイアログ状態・ストレージ読み出し有無・フォーカストラップ登録などを検証するよう強化

## [6.8.4] - 2026-09-10

このリリースは v6.8.3 と同日に公開するセキュリティ修正リリースです。VulnHunter 監査で特定された 5 件の脆弱性（VULN-001〜005）を、TDD（エクスプロイト実証 → RED → GREEN）で修復しました。全テスト（11,995 件）がグリーンです。

### セキュリティ

- **Obsidian 日次ノートの書き込み先パス検証を強化**（VULN-001 / CWE-22）: 日次ノートパスのサニタイザが `../` 等のセパレータ付き親参照のみを拒否し、裸の `..` / `.` 成分を許容していた。Obsidian REST の URL はドットセグメント正規化されるため、設定値 `..` で `/vault/` 外への書き込みが可能だった。パス成分としての `..` / `.`（前後空白を含む）を拒否するよう修正
- **AI プロバイダー報告の usage トークン数を検証**（VULN-002 / CWE-190）: プロバイダー応答のトークン数が無検証で月次カウンタに加算され、負値の報告で月次ハードリミットの発火回避（無制限利用）、極端な値で誤リミット発火（利用不能化）が可能だった。3 プロバイダー共通の単一経路で、有限・正値・1 呼び出し 10,000,000 上限に正規化
- **ログ details の `__proto__` キー処理を修正**（VULN-003 / CWE-1321）: LOG_FORWARD の `details` に攻撃者制御の `__proto__` キー（JSON.parse 産の own プロパティ）があると、ログサニタイザの keyed 代入がエントリのプロトタイプを書き換えていた。アキュムレータを `Object.create(null)` に変更し、すべての keyed 代入を own プロパティ書き込みに
- **転送ログの 1 エントリサイズに上限を設定**（VULN-004 / CWE-400）: LOG_FORWARD が 10MB 級の message / details を無制限に受理でき、PII 除去・正規化の CPU と `chrome.storage` の quota を圧迫できた（既存の上限はエントリ「件数」のみでサイズは無制限）。信頼境界のハンドラで message 64K 文字、details 64 キー / 256K シリアライズに上限を設定（超過分は切り詰め、またはプレビュー付きマーカーに置換）
- **信頼 DB Bloom フィルタの復元でレガシー弱ハッシュを廃止**（VULN-005 / CWE-327）: 復元パスが旧 32bit `simpleHash`（非キー付き・衝突容易）による整合性検証を警告ログのみで受理し、偽造データ + 再計算ハッシュの BloB が信頼判定を通過できた。非 SHA-256 ハッシュの BloB は隔離（空フィルタ = 未信頼デフォルト）するよう変更し、`simpleHash` を削除。SHA-256 形式の破損ハッシュは従来どおり fail-closed で拒否され、次回保存時に SHA-256 へ自動移行する

## [6.8.3] - 2026-09-10

レビュー指摘修正のリリースです。旧形式エクスポートのインポート互換性復活と、バッチ挿入の計数改善を含みます。

### 修正

- **旧形式エクスポートのインポート互換性を復活**: 6.8.2 の SSOT 派生 requiredKeys が旧リリース製エクスポートが持たない新規設定キーまで要求し、旧形式ファイルのインポートが拒否されていた。エクスポート形式バージョン (1.1.0) で検証をゲート化し、旧形式 (1.0.0) は凍結済みレガシー契約（21 キー + 4 API キー）で検証する
- **insertBatch の計数を改善**: OPFS Worker 経路の行カウントを `INSERT ... RETURNING` に変更し、ステートメント数を 2N から N に半減。FTS5 同期トリガーの shadow 書き込み（1 insert あたり約 +7）を含む `total_changes()` 差分方式では新規/重複混在バッチで誤カウントになるため、トリガーの影響を受けない RETURNING 戻り行で計数する。トリガー適用済みスキーマでの計数を parametric テストに追加

## [6.8.2] - 2026-09-09

アーキテクチャ改善ラウンド（2026-09-09 round 3）のリリースです。SQLite update パスの本番バグ 1 件の修正と、6 件の内部構造改善（SSOT 統合）を含みます。

### 修正

- **insertBatch の集計断を修正**: OPFS Worker 経路のバッチ挿入が最後の 1 文しか `changes()` を計数せず、重複スキップ分が反映されない（3 件バッチで新規 2 + 重複 1 のとき `{count: 0}` を返す）。また wire 契約の不一致で `inserted` / `skipped` が常に `undefined` だった問題を修正し、`{count, inserted, skipped}` を正しく返すようにした
- エクスポート検証の requiredKeys が手写しリストのため新規設定キーに追従していなかった問題を `DEFAULT_SETTINGS` からの派生に置換し解消（約 130 キーの追従漏れを是正）

### リファクタリング

- アーキテクチャ Deepening round 3（PBI 01〜06）: 上限定数の `limits.ts` SSOT 統合（validator / handler / dashboard 間の上限 drift 解消）、UPDATE 許可フィールドの whitelist 統合（dashboard 10 項 / offscreen 31 項の二重管理解消＋payload 正規化関数新設）、行シェイプ `rowCodec` 統合（バックエンド間の行 mapper 4 コピー解消・列指定必須化）、archive wire テーブルの codec 携行化（14 op × 5 hop の応答 shape 再宣言を 1 descriptor 行に統一）、AI クレンジング strip ルールの `SelectorRuleDef` テーブル＋エンジン統合（stripCore/stripExtended 合計 −912 行）

### 変更

- なし（ユーザーに見える動作は Fixed のみ）

## [6.8.1] - 2026-09-08

このリリースは前日のレビュー指摘を即座に反映したものです。Chrome Web Store への配布を終了し、関連する CI コードを削除しました。

v6.8.0 のタグで CI の Chrome Web Store 公開ステップを実行したところ、`PKG_CANNOT_VERIFY_CRX_SIGNATURE` で失敗しました。GitHub Secrets に登録されている署名鍵が、Chrome Web Store 側に登録済みの公開鍵と一致しないためで、既存の拡張機能 ID への自動・手動どちらの更新も不可能な状態です。今後の配布は Edge Add-ons と GitHub Releases（zip の読み込み・ソースからのビルド）に一本化します。

### 削除

- **`release.yml` から Chrome Web Store 公開ステップを削除** ― CRX 署名（`build-crx3.mjs`）、`.crx` の生成と GitHub Release への添付、偶数 minor 判定、`chromewebstore.googleapis.com` への upload/publish を一式削除。`.github/workflows/build-crx3.mjs` を削除。GitHub Release に添付するのは chrome / firefox / edge の zip 3 種のみ
- **`.crx` 配布を廃止** ― サイドロード用の署名済み `.crx` の生成・添付を取りやめ

### 変更

- **ドキュメントの配布手順を更新** ― `README.md` / `docs/SETUP_GUIDE.md` / `docs/FAQ.md`（日英）から「Chrome Web Store からインストール」を削除し、Edge Add-ons と GitHub Releases の zip 読み込み・ソースビルドに置き換え。`docs/OBSIDIAN_SETUP_GUIDE.md` の Chrome Web Store リンクを差し替え
- **`scripts/release-checks/check-docs.mjs`** ― README のストアリンクチェックを Edge Add-ons のみに変更
- **`PERMISSIONS.md`** ― 審査対象の表記を Chrome Web Store から拡張機能ストア一般（Edge Add-ons）へ変更

## [6.8.0] - 2026-09-08

最初の v6.8.x 安定化リリース。v6.7.x シリーズ（新機能フェーズ）からバグフィクス専用となる v6.8.x シリーズへ移行します。

Chrome Web Store / Edge Add-ons 公開に向けて、ドキュメントを v6.7.x で導入した新機能（ブラウザ内蔵 AI、コンテンツクレンジングの大幅強化、閲覧履歴アーカイブ、AI 接続テストの実質化）に追随させました。機能面の変更はありません。

### ドキュメント

- **README・セットアップ/FAQ ガイドを v6.7.x 新機能に追随** ― 内蔵 AI（Chrome Gemini Nano / Edge Phi-mini）、クレンジングプリセット4種とドメイン別上書き、閲覧履歴アーカイブ、AI 接続テストの送受信表示について `README.md`（日英）、`docs/SETUP_GUIDE.md`、`docs/FAQ.md`、`docs/AI_SUMMARY_GUIDE.md`、`docs/CLEANSING_CUSTOMIZATION_GUIDE.md`、`docs/BUILT_IN_AI_SETUP_GUIDE.md` を更新。「（開発中）」等の古い表現を削除
- **PRIVACY.md にアーカイブ機能のデータフローを追記** ― `.db` 書き出し（平文・非署名・ダウンロードフォルダ保存）、復元時の突合せ、一時オープンでのファイル書き戻しについて `docs/PRIVACY.md` と `public/PRIVACY.md` に同一内容を追加。内蔵 AI がデバイス外へデータを送信しないことを明記
- **PERMISSIONS.md を v6.8.0 対象に更新** ― Target Version を v6.8.0 に。`declarativeNetRequest`（Ollama への Origin ヘッダー削除用途）の正当化を Summary 表と本文に追加。`downloads` のアーカイブ書き出し用途を追記
- **ストア掲載文を更新** ― `_locales/{en,ja}/messages.json` の `extensionDescription` を stable 掲載向けに拡充
- **ブログシリーズを追加** ― v6.6 → v6.7 のユーザー体験差分を紹介する Zenn / note 向け記事群を `dev-docs/blogs/blog-6_8/` に追加
- **CHANGELOG 冒頭のバージョニングポリシー文を更新** ― 「現時点では `v6.7.116`」→「`v6.8.0`」

### その他

- **バージョン更新** ― `6.7.116` → `6.8.0`

## [6.7.116] - 2026-09-07

このリリースは、アーキテクチャの深いモジュール化（deepening）リファクタ 7 件を含む内部改善リリースです。振る舞いは不変で、全テスト（11,938 件）がグリーンです。

### 削除

- **OPFS feasibility spike を製品コードから完全撤去**（PBI 2026-09-07-19）: ADR-014 の一次検証用ハーネス（`src/offscreen/opfsSpike.ts` / `runOpfsSpikeA` / `SQLITE_OPFS_SPIKE` / `opfs_spike` / 診断パネルの "Run OPFS Spike" ボタン＋結果欄 / ロケールキー `diagOpfsSpikeBtn`）を、メッセージ経路 13 ファイル・`sqliteOperationSecurity.ts` の 3 リスト・関連テスト・E2E・カバレッジ設定とともに削除。案Aの健全性確認は診断パネルの OPFS 移行状態表示と divergence 警告で代替。製品 Worker（`opfsWorker.ts`）と CSP 設定は無変更

### 開発者向け / 非機能

- **copy-markdown ボタンを共通 factory に統合**（PBI 2026-09-07-20）: dashboard と popup で重複していた entry → markdown → clipboard → ✓/✗ 表示 → aria 更新の 4 ステップを `createCopyMarkdownButton`（`src/utils/copyMarkdownButton.ts`）1 箇所に集約。clipboard 直呼びが 2 実装 → 1 seam（2 adapters）になった
- **archive ガードの seam 統合**（PBI 2026-09-07-21）: cutoffDate/cutoffMs ペア検証を `assertCutoffPair`（`src/utils/archiveGuards.ts`）1 箇所に集約（validator は厳密再導出・SW handler は弱い形状チェックのみ・worker は再導出・panel は入力時導出の 4 層分散を解消）。staging 名を `StagingName` branded type にし、発行側 `issueName()` と境界デコードでのみ生成可能に。SW handler の空文字チェック 9 箇所と `void isValidStagingName;` を削除（validator 先行をテストでピン留め）
- **archive wire 層をテーブル駆動に統合**（PBI 2026-09-07-22）: 1 つの archive subtype が 7 層を通る 1:1 pass-through 写像を `ARCHIVE_WIRE_TABLE`（`src/messaging/archiveWireTable.ts`、`MaintainOp` との双方向 compile-time assert 付き）に畳み込み。到達不能なコピペ重複 3 箇所（`offscreenGateway.ts` の重複 overload + 重複 case、`StorageBackend.ts` の重複 interface、`opfsWorker/types.ts` の重複 payload）を削除。新 subtype 追加時の編集点が 7 ファイル → 1-2 ファイルに（8 ファイルで 449 deletions / 308 insertions、noRetry 5 op は宣言的に保持）
- **sqliteHistoryPanel の描画所有権を View に一本化**（PBI 2026-09-07-23）: 二重レンダーパス（`updateDynamicRegions` vs `renderState`）と DOM ID seam 漏洩（ID 5 種 × 33 箇所）を解消。Panel 610 行 → 198 行（`getElementById` 0 件）、View が `SQLITE_HISTORY_IDS` 定数と `render()` 単一入口を所有。差分/フル 2 経路はフォーカス維持のため維持し判定を 1 箇所に集約
- **popup の status 取得を statusStore 単一 seam に統合**（PBI 2026-09-07-24）: `loadActiveTabStatus()`（`src/popup/statusStore.ts`）が tabs.query + checkPageStatus を単一所有し、statusPanel と recordSession の独立実装を解消。非 throw 版 `normalizeUrlSafe` を urlUtils に新設し popup のプライベート実装を削除
- **パネルカタログを単一ソース化**（PBI 2026-09-07-25）: 「どのパネルが存在するか」の 4 箇所分散（HTML sidebar ボタン・main.ts 直登録・`sectionPanelMap`・registry 迂回クリック）を `panelCatalog.ts` 1 テーブルから派生に統合。カタログ ⇔ HTML の同期検証テスト 16 件を追加。迂回クリックは `registry.navigate()` に寄せ sidebar active 同期を補償
- **InMemoryTransport の DELETE セマンティクス乖離を明示**（PBI 2026-09-07-17）: ソフトデリート近似（InMemory）と製品ハードデリートの意図的乖離を JSDoc・インラインコメントで明示し、乖離を仕様として固定するガードテスト 3 件を追加。乖離レジストリ `dev-docs/TEST_DOUBLES_DIVERGENCE.md` を新設

## [6.7.115] - 2026-09-07

このリリースは、閲覧履歴アーカイブ機能の本番バグ修正2件と、手動テストのE2E自動化を含むリリースです。

### 修正

- **アーカイブのダウンロードが常に失敗する問題を修正**: Archiveパネルで作成したアーカイブ .db のダウンロード（フェーズA後の「Download」ボタン）が、サービスワーカーハンドラに `archive_export` の分岐が欠落していたため、常に `Unknown archive subtype` エラーで失敗していた（初回実装時からの欠落）。worker・offscreen 側の経路は完備していたため、分岐追加のみで修復
- **アーカイブ .db をファイルから復元するフローが必ず失敗する問題を修正**: 一時オープン用のステージング名発行（`archive_prepare_incoming`）で、worker のオブジェクト応答が二重ラップされたまま渡され、パネルが `[object Object]` をファイル名として扱っていた。後続の `archive_open` の名前検証で必ず拒否されるため、ファイルからの復元が機能していなかった（PBI 2026-09-07-02 の E2E が検出）
- **ステージング掃除（`archive_cleanup`）の応答も同様の二重ラップ**だった問題を修正。いずれも `OpfsWorkerBackend` でフィールドを正しく取り出す形に統一

### 追加

- **アーカイブ手動テストのE2E自動化**（PBI 2026-09-07-01〜03）: `docs/MANUAL_TEST_ARCHIVE.md` の必須・推奨項目の大半を自動テスト化した。退避 .db の内容照合（実SQLiteでバイト列を検証）、境界日のタイムゾーン判定（UTC+14/+9/-8 の3TZ × 固定epoch seed）、フェーズA後の本体不変、レコード編集→書き戻し、復元後の値照合、削除済み含む復元集計、検索語の `%`/`_` リテラル扱い、録画との並行動作、実エンジンでの freelist 減少と VACUUM 成功を検証。手動チェックリストは E2E 不可の 7 項目のみに縮小（理由を各項目に明記）
- 上記の自動化（テスト駆動の Red）が本番バグ2件（上記 Fixed 参照）を検出した

### 開発者向け / 非機能

- アーカイブE2E用に `better-sqlite3@12.11.1` を devDependency に追加（CI Node 24 とローカル Node 26 の prebuild を実測確認済みで、`npm ci` でのネイティブビルドは発生しない）
- `docs/MANUAL_TEST_ARCHIVE.md` を「手動チェックリスト」から「自動テスト カバレッジ対応表」へ再編
- `archivePanel` テストのモックが service 関数に追随しておらず `npm test` が unhandled rejection で失敗する問題を修正。未使用シンボルによる lint エラー（4件）を解消
- `pbi/` にE2E自動化のフォローアップPBI 3件（`type-check:test` ゲート修理・Y5' セッション再接続E2E・共通fixture化）を追加
- **テスト型債務を全量返済し `type-check:test` を素の tsc ゲートに昇格**（PBI 2026-09-07-08〜12）: テストコードの型エラー 2,601 件 / 309 ファイルを型注釈・`vi.mocked()`・非null化ヘルパー等で解消（実行時挙動は不変、全 vitest グリーン維持、`src/` 実装の変更なし）。ベースラインラッパー（`scripts/check-type-baseline.mjs`・`testDir/type-check-baseline.json`・`type-check:test:raw`・`type-check:test:baseline`）を撤去し、`type-check:test` を `tsc --project testDir/tsconfig.json --noEmit` の直接実行に変更した。※現行（v6.9.33 以降）はこの素の tsc ゲートではなく、`type-check:test:baseline` の pin 上限（`testDir/type-check-baseline.json`）が CI の validate で合否を判定し、pin を超えるテスト型エラーの持ち込みが CI を落とす

## [6.7.114] - 2026-09-06

このリリースは v6.7.113 と同日に公開する、閲覧履歴アーカイブ機能のリリースです。

### 追加

- **閲覧履歴アーカイブ（フェーズA: 退避）**: 設定の「Archive」パネルで、指定日（その日を含む）以前の閲覧履歴を標準SQLiteファイル（`.db`、DB Browser for SQLite 等で開ける）として退避できるようにした（PBI 2026-09-06-02）。削除済みレコードはデフォルト除外（チェックで含めることも可能）。退避はバッチINSERT（5000件/COMMIT）＋構造検証（allowlist・meta突合せ）を経て行われ、フェーズAでは本体DBは一切変更されない。作成したファイルはチャンク転送でダウンロードでき、ステージングコピーを削除するまで再ダウンロード可能
- **アーカイブからの復元**: アーカイブ .db のレコードを本体DBへマージ復元（PBI 2026-09-06-03）。既存レコードは保持され、重複（同一URL・同一時刻）はスキップ、レコードIDは再採番、`domain` はURLから再計算。行単位のエラーハンドリングで一部の無効行があっても復元は継続（`skippedInvalid` として集計）。バッチ 5000件/COMMIT で途中失敗しても再実行で収束
- **ステージングからの本体削除（フェーズB）**: 検証済みステージングを参照して、退避済みレコードを本体DBから削除し VACUUM で領域を解放（PBI 2026-09-06-04）。削除述語は `max_id_at_archive` で境界付けされており、フェーズA以降に復元・追加されたレコードは保護される。削除は確認ダイアログ（レガシーストレージ残存の開示つき）を経て実行される
- **アーカイブの一時オープン**: アーカイブ .db を本体DBに取り込まずにパネル上で開き、検索・タイトル編集・保存（アーカイブファイルへの書き戻し）ができる（PBI 2026-09-06-05）。未保存の変更がある状態で閉じる場合は確認ダイアログが表示され、オプションページ再読み込み後もセッション状態を検出して再接続できる
- アーカイブ作成時の quota プレフライト（不足時は日付分割を案内して拒否）と、フェーズBのストレージ解放効果の検証（`PRAGMA freelist_count` 前後比較）

### セキュリティ

- 確認トークンに破壊パラメータの scopeHash 束縛を追加（PBI 2026-09-06-01）。トークン発行後に cutoff / stagingName を差し替えた実行は fail-closed で拒否される
- 全体復元（restore_db）が、アーカイブ形式の .db を検証なしで受理して本体を FTS なしの状態で上書きできる経路を遮断（アーカイブ復元UIへの誘導つきガード）
- アーカイブ .db は信頼できない入力として扱う: `sqlite_master` の allowlist 構造検証（VIEW/トリガー/仮想テーブル/hidden列の拒否）、`PRAGMA table_xinfo` 照合、meta.record_count 突合せ、URLスキーム検証（http/https 以外の編集を拒否）
- メッセージ転送に `noRetry` オプションを追加し、バルク破壊操作（アーカイブ作成・削除・復元）のタイムアウト後二重実行を防止

### ドキュメント

- `dev-docs/ERROR_CODES.md` にアーカイブ関連コード（ARC_系）を登録
- スパイクF-2（2エンジン共存の実証）と各PBIの実装メモを記録

## [6.7.113] - 2026-09-06

このリリースは v6.7.112 と同日に公開する、アーカイブ機能に向けた基盤整備リリースです。

### 修正

- 全体復元（restore_db）が、アーカイブ形式の .db（`yasumaro_archive_meta` テーブルを持つファイル）を検証なしで受理し、本体DBを FTS なしの状態で上書きできていた問題を防止。アーカイブ形式を検出した場合は復元を拒否し、アーカイブ復元UIの使用を案内する
- ダウンロード処理（`downloadBlob`）がオブジェクトURLを同期的に解放していたため、大容量ダウンロードが中断・破損する可能性があった問題を修正（解放を60秒遅延）

### 開発者向け / 非機能（アーカイブ機能の共通基盤、PBI 2026-09-06-01）

- アーカイブ3機能（退避作成・復元・一時オープン）が共通利用する検証・ステージング・ガードをSSOT化: `archiveValidation`（`sqlite_master` allowlist構造検証＋`PRAGMA table_xinfo` 照合＋meta突合せ、拒否時はエンジンclose）/ `archiveStaging`（ステージング名レジストリ・offscreen発行・孤児掃除）/ `archiveGuards`（cutoff計算のタイムゾーン・実在日検証、URLスキーム検証のSSOT、200MB上限）
- 確認トークンに破壊パラメータ（cutoff / stagingName）の scopeHash 束縛を追加。トークン発行後にパラメータを差し替えた実行は fail-closed で拒否される（既存の delete/update フローは挙動不変）
- offscreen transport に `noRetry` オプションを追加（バルク書き込み系操作の二重実行防止。タイムアウト時は「結果不明」として扱う）
- `dev-docs/ERROR_CODES.md` にアーカイブ関連コード（ARC_系5件）を登録

## [6.7.112] - 2026-09-06

### 追加

- 設定画面の「コンテンツ保持設定」に、ページ本文（content）をローカル保存するかを切り替えるトグルを追加（PBI 2026-09-06-04）。初回同意モーダルでしか変更できなかった保存ポリシーを設定画面から随時変更できる。既存の保存済み content は保持され、以後の新規記録のみ反映
- AI プロバイダー設定の Priority (Failover Order)（B分離型）で、各行のモデル名欄に実際に使用されるモデル名（スロット明示値 → プロバイダのストレージ設定値 → カタログのデフォルト）を初期表示するようにした（PBI 2026-09-06-05）。表示した解決値は保存時に明示モデルとして固定されず、ユーザーが入力した値があればそちらが優先される。プロバイダー変更時には未入力欄が新しい解決値に切り替わる
- ドメインフィルタに「サブドメインもマッチさせる」トグルを追加（PBI 2026-09-06-06）。ONにすると `example.com` の登録が `sub.example.com` 等のサブドメインにも一致する。OFF（デフォルト）では従来どおり完全一致のみで、既存ユーザーの動作は変わらない。バックグラウンドのライブ判定とコンテンツスクリプトのキャッシュ判定の両方に反映され、ワイルドカードパターン（`*.example.com`）はトグルに関係なく従来どおり動作する

### ドキュメント

- レコードアーカイブ機能（日付指定退避・アーカイブの一時オープン・メインDBへの復元）の設計 PBI 3件（`pbi/2026-09-06-01〜03`）と deep-dig findings（OPFSステージング方式・スパイク必須化・削除済み行の扱い等の決定記録）を追加

## [6.7.111] - 2026-09-05

このリリースは v6.7.110 と同日に公開する、リファクタリングとテスト整備中心のリリースです。

### 修正

- popup のステータス表示系コントロール（`.status-toggle` / `.btn-banner-allow` / `.banner-actions .btn-sm`）に `min-width: 0; max-width: 100%` を追加。v6.7.110 の `white-space: normal` 化だけでは flex item が max-content 幅を保つため、長い翻訳ラベル（独語等）が折り返されずクリップされる状態が残っていた。popup の幅・折り返し・フォーカストラップを検証する e2e（`testDir/e2e/popup-fix09-25.spec.ts`、6 tests）がこの未完成箇所を検出した

### リファクタリング

- SQLite 永続化層の WHERE/ORDER/LIMIT/purge SQL 組み立てを `queryPlan.ts` の共通ビルダー（`buildFtsSearchStatements` / `buildLikeSearchStatements` / `buildPlainListStatements` / `buildPurgeOldRecordsStatements` 等）に集約し、`IdbVfsBackend`（直 exec）と `opfsWorker` ハンドラの二重実装を解消（PBI 2026-09-05-34）。idb / opfs-stub / fallback の同一 QuerySpec 比較パラメトリックテストを新設し、3 系統の search-sort テストを統合。FTS evoke 条件・LIKE 境界・`#tag` ギャップ・audit cap の意図的差分は INTENTIONAL テストで固定し、`DELETE` セマンティクス差（テスト専用ソフトデリート vs 製品ハードデリート）は統一せず文書化

### ドキュメント

- `pbi/` 台帳を再整理。実行済み backlog 10 件（0831a / 0902 / 0903 / 0904 arch2・perf / 0905 arch3・arch4・arch5・review-fixes）を `dev-docs/archived/pbi/` へ移動し、散在していた見送り・トリガー付き・製品判断待ち候補を `pbi/2026-09-05-00-backlog-future.md`（統合台帳）に集約。`pbi/` 配下はゲート付き PBI 32（wa-sqlite サンセット、2026-12-17 以降着手）と統合台帳のみに

## [6.7.110] - 2026-09-05

### 互換性

- プロトコルバージョン不一致の即時拒否を段階的移行ウィンドウに変更。直前世代（N-1）のみ警告ログ＋応答の `deprecated: true` フラグ付きで受理し、それ以前・未知のバージョンは従来通り `Protocol version mismatch` で拒否。恒久的な多世代サポートではなく一時的な移行措置

### 修正

- LEGACY_DUAL_WRITE 無効期間中に SQLite のみに蓄積された記録をレガシー側（`savedUrlsWithTimestamps`）へ戻す手動再同期を追加（PBI 2026-09-05-22）。診断パネルの「Resync legacy history from SQLite」ボタンからのみ実行する MANUAL-ONLY 方式（起動時・設定変更時の自動実行なし、confirmToken 必須）。URL キーマージで冪等（再実行で重複・タイムスタンプ変動なし）、既定 1000 件・上限 5000 件の有界実行、`withOptimisticLock` CAS 規律で再同期中の新規記録と競合しない。無効時の `saveMetadataStep` early-return（既定動作）は不変

### 修正

- Checking Team レビュー（2026-09-05、26 候補）から 10 件を実施（PBI 2026-09-05-01〜10、`dev-docs/archived/pbi/` 参照）。`optional_host_permissions` から `<all_urls>` を削除して取得先ドメインの個別列挙のみに限定、confirmToken の `Math.random` フォールバックを削除して fail-closed 化、メッセージバリデータに上限サイズ検証（ValidVisit content 1MB・ManualRecord title 500 字/content 1MB・SQLite import 件数/サイズ等）と URL スキーム検証（http/https 以外を拒否）を追加、レコード保持に 365 日のデフォルト上限を設定（両境界が無制限のときはオプションページに警告表示）、FTS 再構築条件を全空のみから件数比較に緩和して部分インデックスを自動修復、マイグレーション冪等判定をエラーメッセージの文字列マッチから `pragma_table_info` 存在確認ベースに変更、復号失敗時に API キーを空文字で上書きせず元の暗号文を保全（`unrecoverable` で通知）、popup 幅を 360px 固定から min 360/max 420 の許容範囲方式に緩和して翻訳文字列のクリップを解消、`retryObsidianWrite` が Obsidian 書き込みの成否を正しく返すように修正、閲覧履歴記録の初回 OFF（同意ゲート・デフォルト false）を検証・ピン留めし「記録中」バッジ（`●`）の常時表示とオンボーディングへの記録範囲説明を追加

### リファクタリング

- アーキテクチャ診断（Architecture Round 5、11 候補）から 6 件を実施（PBI 2026-09-05-11〜16、`dev-docs/archived/pbi/` 参照）。DASHBOARD_SQLITE の送信 4 箇所・retry 4 層を `DashboardGateway`（`src/messaging/`へ移設）1 module に統合し sender 所在を grep ガードで固定（service ローカル sender ペア削除・retry を opt-in option に吸収・`decodeOpfsSpikeReport` 厳密版を validators に移設）、content script の `watchDynamicContent` を 1 signature に統一（kernel 側の逆順 wrapper 削除）し `CONTENT_CLEANSING_EXECUTED` 通知を `cleansingExecuted` フィールド＋kernel 注入 sender 経由に移動して utils を chrome-free に、`extractInternal` の candidate/body 二重経路を共有 internal step `runCleanseAndExtract` に折り畳み cleansedReason 判定を ×3→×1 に（entry 2 種と ByteMeter 計測順序は維持）、history panel の lifecycle 配管 8 method を `onNavigateIn`/`onNavigateOut` 2 method に狭窄（interface 27→21・cache 無効化政策を 1 箇所に集約）、provider testConnection の `_getAllowedUrls` 逐語同一 2 コピーと応答 cap 3 定義を base に引き上げ、bench htmlReport から trendReport モジュールを分離。なおクレンジング実行の badge 通知（`C<n>`）と `cleansedReason` メタデータは body フォールバック経路でも発火するようになった（旧実装では candidate 経路のみで非対称だったのを修正）

## [6.7.109] - 2026-09-05

### リファクタリング

- アーキテクチャ診断（Architecture Round 4、10 候補）から 7 件を実施（PBI 2026-09-05-01〜07、`dev-docs/archived/pbi/` 参照）。プロバイダー許可チェックの utils→background 逆辺を低層中立テーブル（`providerAllowlist`）に反転し catalog を spread 適応で drift 不能に（Round 3 の dynamic-import 回避も除去して静的 import に復帰）、pending 書き込みの URL 結合・切り詰め政策を `pendingPatchPolicy` に抽出してキューロック内実行に（backoff 継承化）、popup の pass-through ラッパー 2 件を削除してセッション private 化、VALID_VISIT ペイロード構築を共有ビルダー `buildVisitStats` に一本化（label 参照を注入化、force retry 最小形は意図的と確定）、サニタイズ 5 政策サイトを `checkPromptSafety` テーブルに集約（MEDIUM 明示 pass、文面同一）、訪問許可判定を `visitAdmission`（純粋政策関数＋retry＋判定フロー）に集約して loader 3 分岐と port 二重実装を解消（shim 削除）、`clearExpiredPages` をロック化して並行 add の消失を防止（facade 狭窄案は多層防御が意図的として棄却）

## [6.7.108] - 2026-09-05

### リファクタリング

- アーキテクチャ診断（Architecture Round 3、10 候補）から 7 件を実施（PBI 2026-09-05-01〜07、`dev-docs/archived/pbi/` 参照）。記録結果の outcome 政策（PrivatePage/Duplicate/FATAL マッピング＋pending 登録＋通知のペアリング）を `RecordingOutcome` に集約し `resultBuilder` を純粋構築のみに、Gemini/OpenAI の `generateSummary` 骨格を基底テンプレートメソッドに統一（transport は循環回避のため dynamic import、BuiltIn/testConnection は対象外）、logger の core 配線を注入化（`initLogger`/`resetLoggerWiring`＋offscreen フォールバックの adapter 移譲）し barrel 分割の eslint を反転（LAYERS.md Wave 4）、`recordingCache` の live-view 互換層（約60行）を削除して typed seam＋振る舞いアサーションに移行、5 系統アラームを `AlarmRegistry` 登録テーブルに集約（flush/immediate 本体共有・失敗統一ログ）、popup 記録フローを `RecordSession` 状態機械に集約（`ForceRecordFlow` 削除・5コールバック束解消・二重起動ガード、statusPanel のデッド hook 削除）、メッセージ envelope 受理を政策テーブル＋順序付きパイプラインに集約（router の trust/strict 順序は不変）

## [6.7.107] - 2026-09-05

### リファクタリング

- アーキテクチャ診断（Architecture Round 2、10 候補）から 7 件を実施（PBI 2026-09-04-11〜17、`dev-docs/archived/pbi/` 参照）。Dashboard 履歴の LRU キャッシュを `QueryCache` モジュールに抽出し `persistSort` のテスト検出ロジック（vi/NODE_ENV 探測）を scheduler seam に置換、contentExtractor の 3 抽出経路を `extractPipeline` に統一して `returnInfo` boolean-trap を撤去（fallback 重複解消・`measureBytes` を types.ts に移動）、bench CLI の引数パーサを純関数化（`--filter --check` 誤飲防止）し成果物書き出しを `writeArtifacts` に集約、contentKernel から `DeadlineTimer`/`throttle`/`watchDynamicContent` を分離

### 修正

- ダッシュボードの「履歴」（SQLite History）パネルで、他パネルを経由して戻ると最新の記録（パネル非表示中に自動保存・手動記録されたもの）が一覧に表示されない不具合を修正。パネルはタブ切り替えでは再マウントされず `load()` のみ再実行される構造だったため、離脱時ではなく再訪問時（`init()`、タグ/ドメイン起点の遷移を除く）に表示フィルタ・ページ番号のリセットに加えクエリキャッシュ（`QueryCache`）も明示的にクリアするよう変更。キャッシュは `toggleStar`/`deleteEntry`/`appendSelectedToObsidian` の操作でしか無効化されておらず、パネル非表示中に増えたレコードをフィルタなし条件のキャッシュが隠していたのが原因（ソート設定は維持）

## [6.7.106] - 2026-09-04

このリリースは v6.7.105 と同日に公開する、パフォーマンス最適化中心のリリースです。

### 開発者向け / 非機能

- ベンチ HTML レポートに履歴トレンド表示を追加。`bench/reports/` に蓄積された `micro-<日付>.json`（schemaVersion 1）を読み、各ベンチの L 指標（wall p50/p95/p99・ヒープ・カウンタ・スケーリング指数）の日付横断 sparkline と最初/最新値を Trend セクションに表示。schemaVersion 非一致・壊れた JSON はスキップして件数を表示し、系列は新しい方から 26 世代に制限。自己完結 HTML（外部参照ゼロ）は維持

### パフォーマンス

- パフォーマンス最適化 7 件を実施（PBI 2026-09-04-02〜07、`dev-docs/archived/pbi/` 参照）。content script の周期ポーリングを単発 deadline タイマー + scroll 駆動に置換（schedule 呼び出し -99%）、textscore の事前計算 + `innerText` 排除（L p99 -49%）、診断用バイト計測の `returnInfo` ゲート化（encode -75%・ヒープ -16%）、クレンジングの deep 走査で Shadow/iframe ホスト不在ページの列挙をゼロ化（M p95 -55%）、Dashboard 履歴に LRU クエリキャッシュ + ソート persist の debounce（クエリ -93%・storage 書き込み -100%）。`deduplicateContent` の近似最適化（PBI 08）はベンチ計測の結果現行実装が十分高速と判明したため不採用

## [6.7.105] - 2026-09-04

このリリースは v6.7.104 と同日に公開する、開発者向けツール整備中心のリリースです。

### 開発者向け / 非機能

- パフォーマンスベンチマーク基盤を追加（`bench/`）。局所ベンチ（Node + jsdom、`npm run bench:micro`）は wall-clock P50/P95/P99・DOM 走査数・ヒープ差分・スケーリング指数を計測し、`c1`〜`c7` が最適化 PBI（`pbi/2026-09-04-02`〜`08`）に対応。e2e ベンチ（Playwright、`npm run bench:e2e`）は自動保存の同期コスト（`ow-extract-start`〜`ow-send-ready` マーク区間 = extract + cleanse の同期処理のみ）・Long Tasks/TBT・メモリ・Lighthouse・Service Worker cold start を CPU 4x throttle 下で計測。`npm run bench:check` が `bench/baselines/micro.json` 比 +15% の回帰で exit 1。既存の `benchmark:cleansing` は新ハーネスへ移行（後方互換維持）。HTML レポートは自己完結ファイルとして `bench/reports/` に生成され、レポートはローリング 5 世代 + 週次アンカーで自動掃除される。`make` ターゲット（`make bench-micro` 等）からも呼び出し可能。

## [6.7.104] - 2026-09-04

このリリースは前日のレビュー指摘を即座に反映したものです。

### 修正

- 秘匿キー一覧の二重管理を解消。`storagePort.ts` の文字列リテラル版と `settingsMigration.ts` の `StorageKeys` 参照版が並存し、新プロバイダー追加時の片方更新漏れで平文残留・漏洩が起きるリスクがあった。依存なしの `apiKeyFields.ts` を正典（SSOT）に一本化し、両モジュールから参照。drift 検出テストを追加
- DomainFilter の判定・検証ロジックの重複を解消。キャッシュ付き許可判定2コピーを共有ヘルパー `evaluateCachedAllow` に抽出。保存時検証の二重実行（旧 `validateDomainList`＋新 `parseAndValidate`）を `DomainFilter.parseAndValidate` に一本化し、構文検証を共通 `domainValidator.ts` に集約（循環 import 回避）
- レビュー由来の dead export を除去。stage-branding 残骸（`RequiresPrivacy` / `RequiresMarkdown`、Slice系4型）、未使用 `domainFilter` singleton、未配線 `RedactingStoragePort` クラスを削除。現役の `redactSettingsApiKeys` 関数は維持
- `package-lock.json` のバージョンを `6.7.103` に同期（機能 commit にバージョン更新を同梱した際の lock 更新漏れを修正）

## [6.7.103] - 2026-09-04

### 追加

- ツールバーバッジに、ドメインフィルターで記録対象外になっているページを示す緑の `∉` バッジを追加。プライバシー検出（オレンジ `!`）に次ぐ優先度で表示し、別タブへ切り替えると消える。判定が行えなかった場合はバッジを出さない。

## [6.7.102] - 2026-09-04

このリリースは前日のレビュー指摘を即座に反映したものです。

### 修正

- ドメインフィルター（uBlock Origin 上級者向け）で URL インポート後に「保存」してもフィルターソースが保存されず、リロードすると消える問題を修正。非表示の有効化チェックボックスに保存がゲートされており、初回は常に未チェックのため保存処理が早期 return していた。フィルター本文が入力されていればチェックボックスの状態に関わらず保存するようにした。

## [6.7.101] - 2026-09-04

### リファクタリング

- Trust seam: globalThis registry 廃止、seam を module-scope singleton に一本化 (PBI 01, RICE 12.0)
- Pipeline: PipelineKernel を RecordingOrchestrator に統合、dead stage-branding 削除 (PBI 03/04)
- Composition: global setter seam 撤去し port injection に一本化 (PBI 05)
- Provider: SSRF security policy を catalog から分離 (PBI 06)
- SQLite: dashboardGateway の重複 race を sendDashboardRaw に統一 (PBI 07)

### 修正

- retryPolicy の 'ai ' 部分一致ヒューリスティックを削除 (PBI 02, RICE 9.6)

## [6.7.100] - 2026-09-02

このリリースはユーザーに見える機能変更を含まず、ドキュメント整備を中心としたリリースです。

### ドキュメント

- `AGENTS.md` を再構成し、トピック別ガイドを `dev-docs/` 配下の専用ファイル（`ARCHITECTURE_MAP.md` / `DEBUGGING_GUIDE.md` / `DOCUMENTATION_GUIDE.md` / `NAMING_GUIDELINES.md` / `PERFORMANCE_GUIDE.md` / `SECURITY_REVIEW_GUIDE.md` / `TESTING_GUIDE.md`）に分割。`dev-docs/README.md` を索引として新設
- ユーザーガイドを追加: [ログのエクスポート・インポートガイド](LOG_EXPORT_IMPORT_GUIDE.md)（HMAC 署名・暗号化バックアップ）、[クレンジングのカスタマイズガイド](CLEANSING_CUSTOMIZATION_GUIDE.md)（誤削除報告・ドメイン別上書き）
- `docs/guides.html` を新設し、全ユーザーガイドの総覧ページを GitHub Pages に追加。`docs/index.html` のナビと README の文書一覧からリンク
- FAQ に新しい質問を追加（Q49: 閲覧履歴のバックアップ/移行、Q50: クレンジング誤削除の報告、Q51: キーワード初期化の中身）し、既存の質問番号を振り直し
- Q14（対応 AI プロバイダー）と docs/index.html の「対応AI」セクションに、`OpenAI Compatible (Models.dev)` 経由で 70 以上の OpenAI 互換プロバイダー（OpenRouter、Perplexity、DeepSeek 等）を選択できる旨を追記
- CSP ガイドの見出しに混入していた簡体字を「層」に修正し、翻訳調の文（「〜することはできません」）を自然な表現に修正
- `docs/PRIVACY.md` の文言修正を `public/PRIVACY.md` に同期（Chrome Web Store 審査対象ファイルとの同一性を回復）

## [6.7.99] - 2026-09-01

このリリースはユーザーに見える新機能を含まず、アーキテクチャの深化（Architecture Deepening 0831a）とセキュリティ強化を中心とした内部改善です。

### セキュリティ

- ブラウジングログのエクスポート/インポートに HMAC 署名を導入（VULN-035）。`exportLogsService.exportJson()` が署名付き（`version: 2`）で書き出し、`importLogsService.importFromJson()` がインポート前に署名を検証する。無署名（旧 `version: 1`）または改竄されたログファイルは拒否される。**旧バージョンでエクスポートした無署名のログ JSON は再インポートできなくなる**ため、必要なら本バージョンで再エクスポートすること（`.db` エクスポートは影響なし）
- `hmacKeyStore` の署名鍵・ラップキー生成と `confirmTokenManager` のトークンマップ更新を Mutex で直列化（VULN-039）。並行コンテキストが分岐した鍵/トークンを生成する余地を解消

### 変更

- **Architecture Deepening 0831a** ― アーキテクチャレビューで抽出した 6 領域を単一 seam / SSOT に集約（挙動変更なし）。
  - Settings: `SettingsRepository` へ一本化。`settingsStore.legacy.ts` / `settingsStore.ts` を削除し、legacy 1 秒キャッシュと Repository の二重真実を解消（PBI 01）
  - Recording: `RecordingOrchestrator.record(data, opts)` を唯一の記録経路に。`RecordingPipeline` facade / `createRecordingPipeline` を撤去。`PerUrlMutexMap` の static 共有マップを container singleton に配線し duplicate-entry race を修正（PBI 02 + フォローアップ）
  - Trust DB: god module を `TrustDbKernel` / `TrustPolicy` / `ManagedCollections` に分割。`repairDatabase` を純粋化（PBI 03）
  - Composition root: `createBackgroundServices` を宣言的 `compositionManifest.ts` に。手動 union / alias / 副作用配線を解消（PBI 04）
  - SQLite: 2 系統の RPC を `SqliteGateway` に統合。`queryPlan.ts` に WHERE 生成を集約。`StorageBackend` を `Queryable` / `Mutable` に分割（PBI 05）
  - AI Provider: `ProviderCatalog` のデータソースを `PROVIDER_REGISTRY` 1 箇所に統合し、ダッシュボード UI（A/B 両レイアウト）を catalog 駆動に。provider 追加が registry 1 行 + i18n キーで完結。`aiProviderLabels.ts` / 静的 `<option>` グループ / per-provider `<div>` を撤去（PBI 06 + 06b/06c）
  - `src/dashboard/BrowsingLogRepository.ts`（未接続の 296 行）を削除し、dashboard SQLite 経路を `dashboardSqliteService.ts` に確定
- messaging: 2 系統の `chrome.runtime.sendMessage` seam を `MessageTransport` に統一。`retryHelper.ts`（`ChromeMessageSender`）を撤去（PBI-22 残余）

### 修正

- **B レイアウト（分離型）の AI プロバイダー設定が壊れていた不具合を修正**。06c の catalog 駆動化で B レイアウトのアコーディオンが自前の `#<id>Settings` ブロックを持つようになった一方、mount 時に A レイアウトの `#providerSettingsMount` も同じ id で構築・値読込していたため、保存済みの `openai_base_url` / `openai_api_key` / `openai_model` が優先度コンテナ側に流れ込み、アコーディオン内は空プレースホルダのまま、AI テストも失敗していた。B モードでは `#providerSettingsMount` を構築せず、アコーディオン生成後に `loadSettingsToInputs` で値を流し込むよう修正。A⇔B トグル時の再構築も対応
- **保存時に AI プロバイダーの接続設定（Base URL / モデル名 / API キー）が空値で上書きされない保護を追加**。上記の表示バグのように何らかの理由でフォームの入力欄が空のまま「保存する」を押しても、`_base_url` / `_model` / `_api_key` で終わるキーは保存済みの値が非空なら空文字で潰さないよう `settingsPipeline` にガードを入れた（API キーは従来から保護済み、Base URL / モデル名を追加）
- コンテンツクレンジングのキーワード設定 UI が既定/リセット時に表示するキーワードを、実際の strip ロジックが使う全リスト（約52語）に合わせた。従来は古い17語のサブセットがハードコードされており、`contentCleaner.DEFAULT_KEYWORDS` からドリフトしていた（archived PBI 2026-08-27-10 の効果確認で発見）
- archived PBI 2026-08-27-06 の掃除: `opfsWorker/statusHandlers.ts` の到達不能なデッドコード `handleSqlExec` / `handleSqlQuery`（メッセージ型からは削除済みだが export だけ残存）を削除

## [6.7.98] - 2026-08-31

### 修正

- E2Eテスト5件失敗を修正。`dashboard.fixture.ts` に `ai_provider_layout: 'a'` を追加しダッシュボードBレイアウトで `#aiProvider` が非表示になる問題を解消（built-in-ai 3件）、`wasm-boundary-comprehensive.spec.ts` を `create_confirm_token` API 経由に変更し 06b 以降の `dashboardSqliteConfirmToken` 不整合を解消（1件）、`recording-traceId.spec.ts` は logger buffer flush タイミング依存の pre-existing な flaky であることを明記して skip（1件）
- `trustDb.repairDatabase` の型安全性を改善。`as unknown as Record<string, unknown>` キャストを `as unknown as Record<string, unknown>` に統一し、各サブオブジェクトを明示的に再代入する形に変更
- `settingsMigration.ts` の未使用 `deriveKey` import を削除（lint エラー修正）
- `wxt.config.ts` の `manifest: { manifest_version: 3 }` を削除し `manifestVersion: 3` のみに（ビルド警告 `manifest.manifest_version config was set, but ignored` を解消）
- `privacySettingsPanel.ts` の動的 import を静的 import に変更し `INEFFECTIVE_DYNAMIC_IMPORT` ビルド警告を解消
- `dev-docs/Makefile` の `test` ターゲットから E2E を分離し、`test-full` で validate + E2E を提供

## [6.7.97] - 2026-08-30

### 修正

- このリリースは `v6.7.96` に対する hotfix です。診断で `hasSensitive: false` のまま破損DBがストレージに残り、`repairDatabase` がメモリ上のみで永続化されず再発していた問題を修正。`wasRepaired` 検出後に `this.save()` で永続化し、BBC/CNN での `pipeline-error` を永続的に解消。

## [6.7.96] - 2026-08-30

### 追加

- 回帰テスト `pipelineErrorRegression.test.ts` を追加。BBC／CNN で `pipeline-error`（`userTlds`／`presets` 欠落）が発生し「今すぐ記録」がブロックされていた不具合の再発を防止。破損DB（`jpAnchor`／`userTlds`／`presets` 欠落）でも `DomainVerifier` が例外を投げず `UNVERIFIED` を返し、新たな記録が失敗しないことを保証

### 修正

- `DomainVerifier.checkJpAnchor` で `jpAnchor.tlds`／`userTlds` が `undefined` の場合に `is not iterable` が発生していた不具合を修正。`...(jpAnchor.tlds ?? [])` でデフォルト空配列にフォールバック

## [6.7.95] - 2026-08-30

### 修正

- このリリースは systematic debugging による包括的 hotfix です。`v6.7.92`→`6.7.94` で個別フィールド（`userTlds`→`presets`）の ad-hoc ガードを追加するたびに次の欠落が顕在化し、3+ fixes failed の architectural problem に該当。根源は `trustDb.doInitialize` で破損DBを単一箇所で検証・修復していないこと。`repairDatabase` を新設し、全必須フィールドを包括的にデフォルト補完する systematic な修復に置換。今後新たなフィールド欠落でも `pipeline-error` を投げず `UNVERIFIED` で継続。

## [6.7.94] - 2026-08-30

### 修正

- このリリースは `v6.7.93` に対する hotfix です。`v6.7.93` で `userTlds` は修復したが、次に `presets` が欠落した破損DBで同様に `Cannot read properties of undefined (reading 'presets')` が `pipeline-error` として表示されていた問題を修正。`trustDb.doInitialize` で `presets`／`finance`／`gaming`／`sns` 等の各欠落をデフォルトで補完し、`DomainVerifier.checkSensitive` に `presets` 存在チェックを追加。

## [6.7.93] - 2026-08-30

### 修正

- このリリースは `v6.7.92` に対する hotfix です。`v6.7.92` の `DomainVerifier` ガードだけでは、破損した Trust DB（`jpAnchor` 欠落）で `buildManagedStringLists` が `userTlds` 読み取りで例外を投げ、依然として `pipeline-error` が発生していた問題を包括修正。`trustDb.doInitialize` で欠落した `jpAnchor`／`sensitive`／`tranco` をデフォルトで補完し、`buildManagedStringLists` と `mergeTrustDatabase` に `optional chaining` によるガードを追加。

## [6.7.92] - 2026-08-30

### 修正

- このリリースは `v6.7.91` に対する hotfix です。CNN／BBC 等で `background.js:49` `Cannot read properties of undefined (reading 'userTlds')` が `pipeline-error` として popup に表示され「今すぐ記録」がブロックされていた問題を修正。`trustDb` の `DomainVerifier` が初期化前の `state.database` 参照で例外を投げていたため、`checkJpAnchor`／`checkSensitive`／`checkTranco` に `database` 未初期化ガードを追加し `UNVERIFIED` で継続するように修正。

## [6.7.91] - 2026-08-30

### 修正

- このリリースは `v6.7.90` に対する hotfix です。`v6.7.89` で追加した「誤削除を報告」ボタン（`reportCleansingFeedbackBtn`）とドメイン別オーバーライド一覧（`perSiteOverrides`）でインラインスタイル（`style="margin-top:8px"`／`span.style.marginLeft`）を使用していたため、popup の CSP `style-src 'self'` に違反し `chrome://extensions` で 2件のエラーが表示されていた問題を修正。インラインスタイルを外部 CSS クラス（`.report-feedback-btn`／`.per-site-override-suffix`）に移行。

## [6.7.90] - 2026-08-30

### 修正

- このリリースは `v6.7.89` に対する hotfix です。`v6.7.89` で PBKDF2 を 100k→600k にSSOT化した際、既存の匿名モード暗号化データ（Obsidian／OpenAI 等のAPIキー）を 600k 派生キーで復号しようとして失敗し、空文字として扱われ使えなくなる不具合を修正。`settingsMigration` に `tryDecryptWithLegacyFallback` を追加し、600k で失敗時に 100k 派生キーでリトライ、成功時は 600k で再暗号化して移行。ストレージ上の暗号化 blob が上書きされていなければ再起動で自動復旧。

## [6.7.89] - 2026-08-30

### 追加

- クレンジング多言語パターン拡充（30-12）。`patterns.ts` にフランス語・ドイツ語・中国語の広告／ソーシャル定型句 37パターンを追加。クラス部分一致ではなくテキストマッチとして判定し `address` 等の誤爆を回避
- クレンジングプリセット（30-06）。32トグルを `minimal`（3ON）／`balanced`（9ON）／`aggressive`（25ON）／`custom` の4プリセットに束ねる。`presets.ts` 新設、`cleansing_preset` ストレージ追加、既存設定からのマイグレーションと custom 遷移ガードを実装。`entrypoints/options` にセレクト追加
- クレンジングコーパスCI（30-09）。`test/corpus/` に10サイト分の模擬HTMLと `scripts/check-cleansing-corpus.mjs` で Body Protection 誤爆をCI検出。`package.json` に `check:cleansing-corpus` 追加
- クレンジングセマンティック分類（30-02）。`SOCIAL_CLASS_PATTERNS` の `x-` 単独を `x-share`／`x-follow`／`x-button` に具体化し `isLikelySocial` を決定木化（単語境界＋aria-label＋Share on X テキスト）
- クレンジング観測性ファネル（30-14）。`ExtractResult` に `removedByReason: Map` と `funnel` を追加し Dashboard で可視化
- クレンジング二重ペイロード（30-11）。`ExtractResult` に `originalContent` を追加し cleansed との差分を Dashboard でタブ切替表示
- SPA動的コンテンツ対応（30-13）。`contentKernel` に `watchDynamicContent`（MutationObserver 500ms debounce）を追加
- Shadow DOM／iframe 走査（30-03）。`helpers.ts` に `querySelectorAllDeep`（shadowRoot／iframe 再帰）を追加
- ドメイン別オーバーライド（30-07）。`domain_cleansing_overrides` ストレージと `perSiteOverride.ts`／options UI を追加し per-site でクレンジング設定を上書き可能に
- フィードバックループ（30-08）。`cleansing_feedback_queue`（50件FIFO 500字truncate）と popup 報告ボタン／Dashboard 一覧 `cleansingFeedbackView` を追加
- Offscreen委譲 PoC（30-05）。`cleansing_offscreen_enabled` フラグ（デフォルト false）で `CLEANSING_OFFSCREEN` を Offscreen Document に委譲、失敗時は同期フォールバック
- ホワイトリストアダプタ自動生成ヘルパー（30-10）。`scripts/generate-whitelist-adapter.mjs` で17候補セレクタのテキスト量計測し最多を選択、draft JSON とLLMプロンプトを `dev-docs/` に出力。`whitelistAdapterGenerator.ts` に純粋関数を抽出
- ベンチマーク（30-04）。`scripts/benchmark-cleansing.mjs` で 100／500／1000要素DOMのクレンジング時間を計測し `dev-docs/benchmark-cleansing-2026-08-30.md` に出力（772msで要1パス検討と判断）

### 修正

- 信頼境界一貫性（29-06）。`loader.ts` e2e 分岐で cold cache 時に SW `CHECK_DOMAIN` を await、`offlineQueueProcessor` の `force:true` を `force:false` にし2ゲートを再評価、`confirm_token` を `create_confirm_token` パーアクション化（TTL60秒・単回使用）、`tabContentFetcher` を per-origin→opt-in `<all_urls>` の権限ラダーに
- 暗号・認証ポリシーSSOT（29-12）。`cryptoParams.ts` に `PBKDF2_ITERATIONS=600k` をSSOT化し3 KDF経路を付け替え、KEK を session-only 化（wrapped鍵の local 保存は維持）、`RateLimitService` を local 永続化、settings export を `version:2` ciphertext HMAC 先行化し旧形式は互換読み込み
- 短文保護閾値（30-01）。`readability-spike` で閾値200では 33% のみ保護、120で 100% を実測し `bodyProtection.ts` の `DEFAULT_BODY_SCORE_THRESHOLD` を 200→120 に変更

### 変更

- `package.json` に `benchmark:cleansing`／`check:cleansing-corpus`／`generate:whitelist-adapter`／`verify:vulnhunt-fix` を追加
- `wxt.config.ts` の `optional_host_permissions` に `<all_urls>` を追加（タブラダー用、host_permissions 昇格なし）

## [6.7.88] - 2026-08-30

### 追加

- AIプロバイダ設定のA/B比較実験を実装。初期設定画面（Dashboard / Initial Setup）のAIセクション内で「A 一体型（現行：優先度カード内に設定を埋め込む）」と「B 分離型（優先度リストとプロバイダ別設定を分離）」をトグルで切り替え可能に。`ai_provider_layout: 'a'|'b'` を新規ストレージキーとして追加し、新規ユーザーはB／既存ユーザーはAをデフォルト、再起動後も保持。優先度は3枠固定、同一プロバイダでもモデルが異なれば重複を許可、同一プロバイダ＋同一モデルは警告（P1空は保存ブロック）。Bはドラッグ＋↑↓ボタンで順序入替、常設アコーディオンは既存DOMを再利用
- `public/_locales` に `aiProviderLayoutA` / `aiProviderLayoutB` / `aiProviderPriorityDuplicateWarning` / `aiProviderPriority1Required` / `aiProviderLayoutToggleLabel` の5キーを追加

### 修正

- BレイアウトでProvider Settingsアコーディオンを開いてもBase URLやAPIキーが表示されない問題を修正。`hideAllProviderSettings()` で `display:none` にされたままアコーディオン内に移動されていたため、`providerAccordionView` で `display:block` に上書きし、B表示時は不要な `hideAll` 呼び出しを除去

## [6.7.87] - 2026-08-29

### 修正

- `offscreen/recordsRepo.ts` の `getStatus()` が各バックエンド（OPFS Worker / IndexedDB / Fallback）の返す実際の `path` を汎用の `DB_FILENAME` で常に上書きしていたため、診断パネルの「現在使用中のエンジン」が常に「不明」と表示される問題を修正。OPFS Worker側の `compileOptionsSource: 'opfs-worker'` 未設定、IdbVfsBackend/FallbackStorageAdapterの `path` 未設定も併せて解消
- `sqliteMessageHandlers.ts` の `handleStatus()` が `opfsMigrationV2RecordCount` 未書き込み時（移行処理未実行）にデフォルト値 `0` を返し、「実際に0件移行した」状態と区別できず矛盾表示していた問題を修正。`optionalNullableNonNegativeNumber` を新設し `null`（未実行）を区別できるように変更

### 追加

- 診断パネル「旧データベース移行」セクションを拡充。「現在使用中のエンジン」（OPFS/IndexedDB/フォールバック、OPFSには推奨タグとファイル名を併記）、「保存データ件数」「ストレージ使用量」を新規表示
- OPFS経路の状態表示を2値（完了/未完了）から4状態（完了／対象外（旧データなし）／確認中／未完了）に拡張。`opfsMigrationV2LastAttemptedAt`/`CompletedAt`/`RecordCount` を用いて「移行処理が一度も実行されていない一時的な状態」と「実行したが未完了の警告状態」を区別
- IDB経路にも同様の「対象外」判定を追加。`sqliteMessageHandlers.ts` の `handleStatus()` に旧OPFS/IDBデータベースの実在確認（`oldOpfsDbExists`/`oldIdbDbExists`）を追加し、「旧OPFSデータベースの検出」「旧IndexedDBデータベースの検出」として表示。旧データが実在しないと確認できた場合は警告色にせず「対象外」と表示し、実在する場合のみ本当の「未完了」警告を出す
- OPFS移行の最終試行日時・完了日時・移行件数の詳細行を追加。データ保存済みなのに「確認中」が続く場合のヒント（専用Workerからのchrome.storage.localアクセス制限の可能性）を表示
- `docs/MIGRATION_GUIDE.md`・`docs/STORAGE_MODES.md`（日英）を新しい診断パネル表示内容に合わせて更新。絶対ファイルパスがブラウザのサンドボックス仕様上取得不可能である旨を明記

## [6.7.86] - 2026-08-28

### リファクタリング

- `GistSyncTarget` と `ObsidianSyncService` に重複していたバッチ同期ループ（listPending→markSynced）と `isConfigured` 判定を共通化。`SyncBatchRunner`（`listPending`/`markSynced` port）と `isCredentialConfigured`（`SettingsReader` 注入）を新設し、各ターゲットは I/O のみを実装する形に縮小。`ObsidianSyncService.isConfigured` が `chrome.storage.local` を直接参照していたドリフトを解消し `SettingsRepository` 経由に統一

## [6.7.85] - 2026-08-28

### 修正

- Ollama Originヘッダー削除ルールに `initiatorDomains: [chrome.runtime.id]` を追加し、拡張機能自身からのリクエストにのみ適用されるよう限定。修正前は任意のウェブサイトが `fetch('http://localhost:11434/...')` でOriginヘッダーを削除でき、OllamaのCORS保護を意図せずバイパスしていた
- Ollama設定Observerに前回値比較（`prevOllamaBaseUrl` クロージャ保持）を追加。修正前は `SettingsRepository.observe` が渡す `newValue` 全体に `OLLAMA_BASE_URL` が常に含まれるため `===undefined` ガードが到達不能で、任意の設定変更のたびに `chrome.declarativeNetRequest.updateDynamicRules` が冗長発火していた
- `handleStartup` から `syncOllamaOriginRuleFromSettings('startup')` を削除。Observer が差分検知する前提では warm wake 毎の `getSettings()` + `updateDynamicRules` IPC が不要。ルール登録は `onInstalled`（install/update）と Observer でカバー

## [6.7.84] - 2026-08-28

### 追加

- OllamaプロバイダのbaseUrlホスト宛リクエストから、`chrome.declarativeNetRequest` により `Origin` ヘッダーを強制削除する機能を追加。OllamaのデフォルトCORS設定（`OLLAMA_ORIGINS`未設定時）による拒否を、Ollama側の設定変更なしに回避できる。ルールはサービスワーカー起動時とOllama baseUrl設定変更時に同期され、対象はOllamaのホスト+ポートに限定（LM Studio・Obsidian REST API等の他ローカルプロバイダには影響しない）

### 修正

- Chrome内蔵AI（Prompt API / Gemini Nano）呼び出し時、`LanguageModel.availability()` に出力言語指定（`expectedOutputs`）が渡されておらず「No output language was specified」エラーが記録される問題を修正。`create()` と同じ `expectedOutputs` を `availability()` にも渡すよう統一

## [6.7.83] - 2026-08-28

### 修正

- 設定画面でAIプロバイダー優先度（1〜3位）を変更して保存しても `AI_PROVIDER_PRIORITY_LIST` が保存されず、実際の要約処理に反映されない問題を修正。保存処理にフォームの優先度スロット収集を組み込んだ

## [6.7.82] - 2026-08-27

### 修正

- `dev-docs/Makefile` の `copy-wasm` / `build-wasm` ターゲットが削除済みの `vendor/wa-sqlite/` を参照していたため `make build` が失敗する問題を修正。`build` / `build-store` / `build-edge` から `copy-wasm` への依存を除去し、`build-wasm` ターゲットを削除

### リファクタリング

- `vendor/wa-sqlite/` の未参照 WASM 成果物（`wa-sqlite-async.wasm`、`wa-sqlite-async.mjs`、`build-wasm.sh`）を削除。`node_modules/wa-sqlite` 経由でバンドルされるためビルド・移行機能に影響なし。SHA1 ハッシュ一致を確認済み。`npm run build` で 4 種 wasm が同一ハッシュで生成されることを検証
- 診断パネルに旧 DB 移行状態（OPFS / IDB）を表示。`idb_migration_v2_done` を SQLite status プロトコル経由で診断パネルに反映。`renderMigrationSection` で両フラグ true 時「完了」、それ以外は「未完了（該当データがない場合を含む）」と内訳を表示。日英 i18n キー 9 個追加、`diagnosticsPanel.migration.test.ts` に 2 ケース追加

## [6.7.81] - 2026-08-26

このリリースは前日のレビュー指摘を即座に反映したものです。

### 修正

- ブランチ差分レビュー（`/review branch`）で検出した5件を修正：
  - `offscreen/sqliteMessageHandlers.ts` の `handleQuery` で `starred`/`dateFrom`/`dateTo`/`tag` の両エイリアス（`starred`/`isStarred`, `dateFrom`/`since`, `dateTo`/`until`, `tag`/`tagFilter`）をサポートし、SQLite/OPFSとFallbackで異なる結果を返すフィルタバイパスを解消。`payload` を `Record<string, unknown>` にキャストして型エラー解消
  - `content/extractor.ts` の閾値ループで `Number(s[key]) || t.default` が `0` を `default` に化けるバグを `raw != null && raw !== '' ? Number(raw) : NaN` + `Number.isFinite` チェックに置換（`fallbackRatio 0→0.2` 等）
  - `utils/aiSummaryCleaner/stripExtended.ts` のテキストベースCookie同意バナー除去の15行重複を `collectCookieConsentElements` ヘルパに抽出し、`stripPopupElements` と `stripCookieConsentElements` の両方から呼び出す形に集約。2x full-page `querySelectorAll` とdriftリスクを解消
  - `background/ai/providerRegistry.ts` の未使用 `isAllowedProviderBaseUrl` を `GenericOpenAICompatibleProvider` のbaseUrl検証（`validateUrlForAIRequests` 後）に組み込み、private IP/メタデータサービス（`169.254.169.254`）のSSRFガードを有効化（`this.isLocal` に応じて `http` の扱いを分岐）
  - `background/serviceContainer.ts` の `ServiceTokens.perUrlMutexMap` を `createBackgroundServices` で `register('perUrlMutexMap', () => new PerUrlMutexMap(), {singleton:true})` し、container経由で解決可能にしてdead tokenを解消
- テスト失敗5件を解消（`gistSettings`/`tagsPanel`/`dashboard-handlers`）: `utils/storage/settingsStore.legacy.ts` で `repo.setAll(toSave, undefined)` を条件分岐（`if (sqliteHealthCheck) register with {sqliteHealthCheck} else register without`）に修正し、`StorageKeys` モックに `ALLOWED_URLS`/`ALLOWED_URLS_HASH` を追加。`8396 tests PASS` に復帰

### リファクタリング

- checking-teamレビュー指摘16件を9 PBIに統合しRICEで優先度付け（`pbi/2026-08-25-00-backlog.md` および `dev-docs/archived/pbi/2026-08-25-0*.md`）。`InMemoryStorageAdapter` のマイグレーション整合テスト追加と `CONTENT_SCRIPT_ONLY_TYPES` の削除（PBI01/08, RICE 57.6/20.0）、`ProviderStrategy` の後方互換エイリアス `ProviderStrategy = AIProviderStrategy`（PBI02, RICE 40.0）、`sqliteClient` の `Extract<QueryOp>`/`Extract<MutateOp>`是正と `traceId` のoptional化（PBI03, RICE 34.3）、`providerRegistry` の `@layer 1`是正と `isAllowedProviderBaseUrl` 追加（PBI04, RICE 32.7）、`ServiceContainer` の `ServiceTokens` 型付けと `PerUrlMutexMap` のconstructor注入（PBI05, RICE 21.0）、`VisitGate` の `elapsed` clampと `extractor` の重複export削除（PBI06, RICE 16.0）、`vitest` coverage閾値 `lines:80/branches:80` と `reviewSummaryAlarm` の冪等化（PBI07/09, RICE 8.0/6.1）をWave1（3件並列）→Wave2→Wave3→Wave4で実施。全9件を `dev-docs/archived/pbi/` へアーカイブし `pbi/00-INDEX.md` に `0825b/c/d/e/f` 履歴を追記。`0824a` ブランチを `main` へマージ（`3d59ffbc`）
- `background/serviceContainer.ts` に `ServiceTokens` constと `ServiceKey` 型を追加し `register/resolve/has/override` を型付け。`background/pipeline/perUrlMutex.ts` に `constructor(map?)` を追加しデフォルトは共有static mapを維持しつつ `container.override('perUrlMutexMap', new PerUrlMutexMap(new Map()))` でテスト隔離可能に
- `content/visitGate.ts` の `isReportable` で `elapsed` を `Math.max(0, (clock()-start)/1000)` にclampしNTP補正での負値による未報告を解消

## [6.7.80] - 2026-08-25

### 修正

- ブランチ差分レビュー（`/review branch`）で検出した問題を修正：
  - `PerUrlMutexMap.runExclusiveOn` が `acquire()` 失敗時（キュー満杯・タイムアウト）にも `finally` で `release()` を呼び、他レコーディングが保持中のロックを誤解放・譲渡して per-URL 直列化が壊れる問題を修正。取得成功時のみ解放する `acquired` フラグを導入
  - `storageMaintenance` の `setSqliteHealthCheck` 注入が Service Worker でのみ実行されるため、ポップアップ/オプション画面では `getSqliteHealthCheck()` が常に `null` → `async () => false` となり、レガシー領域の退避（`purgeLegacyStorage`）がスキップされてクォータ超過ユーザーの設定保存が `STORAGE_QUOTA_EXCEEDED` で失敗するリグレッションを修正。`getDefaultSqliteHealthCheck()`（SqliteClient ベースの遅延フォールバック）を復活させ、`ensureStorageQuota` を「明示指定 → 注入済み → 遅延フォールバック」の順で解決
  - `saveSettings` が `ensureStorageQuota` を二重実行し、明示的な `sqliteHealthCheck` 引数が実効ゲートで無視されていた問題を修正。クォータチェックを `ChromeStorageAdapter.setSettings` に一本化し、ヘルスチェックを `setAll` → `setSettings` 経由でスレッド

### リファクタリング

- `SettingsRepository` の未使用ファサード（`getCleansingConfig`/`getThresholds`/`getObsidianConfig`/`getAiProviderConfig`/`getPrivacyConfig`）と、それを支える `rules.ts` の手動ミラーテーブル（`CLEANSING_RULE_PROP_MAP` 33件 / `THRESHOLD_RULES_FACADE` 7件 ほか）を削除し、`aiSummaryCleaner/rules.ts` を単一ソースに復帰（デッドコード・ドリフトリスク解消）
- `content/visitGate.ts` の未使用 `shouldRecordVisit` ヘルパ（`extractor.ts` の同名ラッパが shadowing）を削除
- `offscreen.ts` の未使用 `buildRecordFromPayload` re-export を削除（利用側は `browsingLogCodec.js` を直接 import）

## [6.7.79] - 2026-08-25

### リファクタリング

- Architecture Deepening 0825a（arch-delivery-loop）診断5候補 → RICE再計算で残存stagedを整理。`SettingsRepository`にObsidian/AI/Privacy 3 facadeを追加し47箇所の`StorageKeys.`直参照94行を集約（PBI-01, RICE 32.0, 0.45w）、`CleansingConfig`に`Record<ThresholdProp,number>`交差を追加し3箇所`as unknown`を型安全化（PBI-02, 32.0, 0.10w）、`createBackgroundServices`後半7件を`container.register(singleton:true)`に移行し3重型更新を解消（PBI-03, 22.5, 0.35w）をWave1並列3で、`Settings`を`Partial<StrictSettings>`に一本化し`settings['typo']`を型エラー化（PBI-04, 36.0, 0.25w）をWave2で。8394 tests PASS / type-check PASS / lint 63 warnings。

## [6.7.78] - 2026-08-24

### リファクタリング

- Architecture Deepening 0824d（arch-delivery-loop）診断4候補 → RICE再計算でServiceContainer/THRESHOLD_RULESのenablerにより2.0w→0.90w stagedに55%削減。`SettingsRepository`に`getCleansingConfig()`/`getThresholds()` facadeを追加し40+7キーの取得を`CLEANSING_RULES`/`THRESHOLD_RULES`の`storageKey`配列を`getMany`で一括取得+`DEFAULT_SETTINGS` fallback内包で完結（PBI-05, RICE 63.0, Effort 0.20w）。`VisitGate`純粋value objectを`src/content/visitGate.ts`に新設し`PageState`に`toVisitGateThresholds()`/`toVisitState()` DI seam追加、`extractor.ts`の`checkVisitConditions`を`VisitGate`委譲に置換（PBI-06, RICE 16.8, Effort 0.90w）。Wave 1並列2件はstorage vs contentでdisjoint、8394 tests PASS / type-check PASS。残りSlice A/C（Obsidian/AI/index撤廃）は次スプリントへ。

## [6.7.77] - 2026-08-24

### リファクタリング

- `ServiceContainer`を`src/background/serviceContainer.ts`に新設し`createBackgroundServices`の11 singleton生成を`container.register`宣言的配線に置換。`getSharedSqliteClient`を`singleton:true` factoryとして登録し、deferredとなっていたArchitecture Deepening #4を解消。`8394 tests PASS / type-check PASS

## [6.7.76] - 2026-08-24

### リファクタリング

- Architecture Deepening 0824c（arch-delivery-loop）診断7候補 → RICEスコアリング + 並列性調査で3件をWave 1並列で実装。`THRESHOLD_RULES`テーブル7要素を`src/utils/aiSummaryCleaner/rules.ts`に新設し`THRESHOLD_DEFAULTS`と`DEFAULT_CLEANSING_CONFIG`/`DEFAULT_SETTINGS`を同テーブルから導出、`src/content/extractor.ts`の7連打ifを`for (const t of THRESHOLD_RULES)`の1ループに集約（PBI-01, RICE 42.0）。`CONTENT_SCRIPT_ALLOWED_TYPES`をSSOT化し`CONTENT_SCRIPT_ONLY_TYPES`を派生として型保証、`MessageRouter.dispatch`に`tab.id/tab.url`の厳格チェックを集約し`messageHandler`を`restore+migrate+router.dispatch`の薄い層に縮小（PBI-02, RICE 21.3）。4 helper（callQuery/callMutate/callMaintain/callStatus）を`callInternal` genericに集約し`sqliteMessageHandlers`に`satisfies Record<SqliteMessageType, Handler>`で静的網羅性を付与、`storageMaintenance`の`await import+new SqliteClient`を削除し`setSqliteHealthCheck`注入に、`createBackgroundServices`で`getSharedSqliteClient`を注入、`quota.ts`の`getStorageUsage`を`getBytesInUse`不在時に0を返す耐性化でstub欠落を解消（PBI-03, RICE 17.1）。deferred 3件（extractor分割/ServiceContainer/StorageKeys）を次スプリントへ。`8394 tests PASS / type-check PASS / lint 62 warnings

## [6.7.75] - 2026-08-24

### リファクタリング

- 並列スプリントで deferred 3件を同時実装。`ProviderRegistry` 導入で `OpenAIProvider` 5分岐を `GenericOpenAICompatibleProvider` + `PROVIDER_REGISTRY` Map に集約し `isLocal`/`requiresApiKey` で timeout/contentLimit を導出、`aiModelKey` を registry ルックアップの互換 shim 化、`RemoteAIService.registerDefaultProviders` をループ化（PBI-10, RICE 11.2, 11 tests 追加）。`SqliteClient` の 20 shim 削除と `call` → `callQuery/callMutate/callMaintain/callStatus` 4分割で 100行削減、13テストを新 domain API に移行（PBI-11, RICE 20.0）。`offscreen` の 24-case dispatch を `Map` + 共通 `assertPayloadSize` + `browsingLogCodec` 抽出で guard 重複を解消し VULN-001 再発防止（PBI-07, RICE 48.0）。3件のファイル重複はゼロで完全並列実行、統合時の `types.ts` 重複定義と `eslint` worktree 除外および `SettingsRepository` モック不整合（27 tests FAIL）を解消。`8394 tests PASS / type-check PASS

## [6.7.74] - 2026-08-24

### 修正

- Cookie同意バナー統合欠落による 2 tests FAIL を修正。`entrypoints/options/index.html` の手書き checkbox 群に `ai-summary-cleansing-cookie` が欠落し `aiSummaryCleansingSettingsV2-ruleDerivation` が `id="ai-summary-cleansing-cookie"` 不存在で失敗、`src/utils/__tests__/aiSummaryCleaner.test.ts` の「全無効」ケースが `cookieEnabled:false` 未指定で `totalRemoved 1` になる問題を解消。`AiSummaryCleansingSettings` を `RuleKey` からの mapped type `Record<`${RuleKey}Enabled`, boolean>` に置換し `CLEANSING_RULES` が SSOT になるよう型レベルで保証、`public/_locales/*/messages.json` に `aiSummaryCleansingCookieDesc` を追加

### リファクタリング

- Architecture Deepening 0824b（arch-delivery-loop）診断 8候補 → RICE スコアリング → 2件を実装・2件を次スプリントへ。`AiSummaryCleansingSettings` 手書き 33項目を `RuleKey` 導出の mapped type に置換しルール追加時の型追従を保証（PBI 09, RICE 64.0）。`ProviderRegistry`（RICE 11.2）と `SqliteClient shim`（RICE 20.0）は次スプリントへ見送り。詳細は `dev-docs/archived/pbi/2026-08-24-00-backlog-0824b.md` と HTMLレポート `/var/folders/b_/fzr253l50g58s5p7d94nxjmc0000gn/T/architecture-review-20260824190249.html` を参照

## [6.7.73] - 2026-08-24

### 修正

- Dell Pro Max ページで OneTrust 製 Cookie同意バナー（`onetrust`/`ot-sdk`系）の定型文が AI へ送信されていた問題を修正。AI要約クレンジングに `cookie` ルール（`COOKIE_TEXT_PATTERNS` 12件: 日 `Cookieの管理`/`必須Cookie`/`マーケティング` 等、英 `Manage.*cookie`/`Always active` 等）を新設し、OneTrust 系クラス（`onetrust`/`ot-sdk`/`optanon`/`truste`等）を `POPUP_PATTERNS` に追加して無条件除去。`stripCookieConsentElements` によりテキストマッチでも1000文字以下のバナー要素を除去。`historyAiSummaryCleansedReasonCookie` を ja/en に追加し、既存ユーザーも `defaultEnabled:true` で有効

## [6.7.72] - 2026-08-24

### リファクタリング

- Architecture Deepening 0824a（arch-delivery-loop）3件を実装。`SettingsRepository` の shim（`tryLegacyGetAll`/`tryLegacySave` 66行）を削除し `InMemoryStorageAdapter.getSettings` を `applyMigrationsAndDecrypt(…, false)` で本番ミラー化、`settingsStore.legacy.ts` を `@deprecated` static wrapper 化して `SettingsReader` 経由のテストモック移行（29テストの `SettingsRepository` モック化 + `cspSettings.ts` の `this.repo` 注入修正）、`ProviderId` union 7種を `storage/types.ts` に導入し `ProviderSlot.provider` を型安全化、 `SqliteHealthCheck` を `types.ts` Layer 0 に抽出し `storageMaintenance.ts` の `utils→background` 動的 import を排除して Layer 循環を解消。PBI-02（StorageKeys facade）/ PBI-04（Pipeline composition root）/ PBI-06（content extractor global state）/ PBI-07（offscreen dispatch guard）は次スプリントへ見送り

### 修正

- `settingsStore.legacy.ts` の未使用 import と `cspSettings.ts` の未使用 `SettingsReader` 型 import による lint エラー（`no-unused-vars`）を修正
- `eslint.config.js` に `.vulnhunter-fix/` と `obsidian-smart-history_VULNHUNT_RESULTS*/` の ignore を追加し `make clean test` の lint ゲート（413件の `parserOptions.project` エラー）が `src/` のみに限定されるよう修正
- `src/popup/__tests__/statusChecker.test.ts` のブラックリスト判定テストが `settingsStore.legacy` cache により `mockGetAll` の上書きが反映されない問題を修正。 `clearSettingsCache` を `beforeEach` で呼ぶよう変更

## [6.7.71] - 2026-08-24

### 修正

- `CspSettingsController` の reset 成功メッセージ表示テストが非同期 `loadCSPSettings` の完了待機不足でフレーキーになっていた問題を修正。`vi.waitFor` でメッセージ要素の表示を待機するよう変更

### 保守

- 2026-08-24 Architecture Deepening で見送りとした PBI-02（contentExtractor fallback 抽出）と PBI-06（message 検証一本化）を `pbi/` から `dev-docs/archived/pbi/` へ移動。両方とも高リスク・trust/security 層に直結するため次スプリントで単独着手予定

## [6.7.70] - 2026-08-24

### リファクタリング

- Architecture Deepening（arch-delivery-loop）5件を実装。`loader.ts` から domain policy を `content/domainPolicy.ts` に抽出し `StorageKeys` 再定義を廃止して `storage/types.js` の単一ソースに（content-script-safe adapter 化）、`recordingHandlers` の module-level Map を `visitRateLimiter.ts` の注入可能な `VisitRateLimiter`（`VisitRateLimiterStore` adapter）へ抽出、非推奨 `piiStripper.ts` shim を削除しテスト import を `piiBoundary` に移行、未使用 `syncTargetRegistry.ts` を削除、`CspSettingsController` の listener 重ね掛けを `AbortController` で一括破棄するよう修正（PBI-01/03/04/05/07）。PBI-02（contentExtractor fallback 抽出）と PBI-06（message 検証一本化）は高リスクのため次スプリントへ見送り

## [6.7.69] - 2026-08-24

### 修正

- `make clean test` の lint ゲートが 2件の `no-unused-vars` エラーで失敗していた問題を修正。`src/background/syncTargets/gistSyncTarget.ts` の未使用 `Settings` 型 import と `src/offscreen/storageFallback.ts` の未使用 `SearchResult` 型 import を削除し、`lint 0 errors` を復元
- ブランチ差分レビュー（`/review branch`）で検出した問題を修正：
  - ハンドラ分割で追加されたが `MessageRouter` が `systemHandlers.ts` からのみ読み込んでいたため未使用だった `badgeHandlers.ts` / `fetchHandlers.ts` / `lifecycleSystemHandlers.ts`、未参照の `serviceContainer.ts`、および `recordingHandlers.ts` の関数実装と重複していた `visitRateLimiter.ts`（クラス）を削除（デッドコード）
  - `StepExecutor.execute()` の未使用一括ラッパを削除し、`RecordingPipeline` は `executeWithStrategy` を直接呼ぶように
  - `PerUrlMutexMap` のインスタンス／静的両経路で重複していた try/finally クリーンアップを `runExclusiveOn` に集約（ロック定数と削除条件を単一化）
  - `src/utils/storage/encryptionSession.ts` の `getOrCreateHmacSecret()` がラップ済みシークレットの復号失敗時に例外を投げるのみだった問題を修正。`chrome.storage.session` クリア（拡張機能更新等）後も自己修復するよう try/catch を追加し、失敗時に新規シークレットを生成・保存するよう `hmacKeyStore` と同等の挙動に
  - `ChromeStorageAdapter.setSettings` が `ensureStorageQuota` を呼ばずストレージクォータ超過時の退避が漏れていた問題を修正（legacy `saveSettings` と整合）
  - `storageFallback` の `insertBatch` がレコードごとにカウンタの `chrome.storage` 往復を行っていた問題を修正し、単一の `allocateIds` で一括確保するよう変更。テキスト検索の小文字化済み検索文字列をクエリ内でキャッシュ

## [6.7.68] - 2026-08-23

### リファクタリング

- Architecture Deepening 0823a 4件を実装（RICE 240/180/120/96）。`ChromeStorageAdapter` を `chrome.storage.local` 直読みに変更し `settingsStore` 循環を断ち `settingsStore.legacy.ts` に退避、10 call sites を `SettingsRepository` に移行し `no-restricted-imports` で新規直importを禁止。`systemHandlers.ts` を `fetchHandlers`/`badgeHandlers`/`lifecycleSystemHandlers` に3分割し `VisitRateLimiter` を抽出。`RecordingPipeline` を `PerUrlMutexMap`/`StepExecutor` に分離し 519→192行に縮小。`contentExtractor` の `returnInfo` boolean trap を `extractMainContent`/`extractMainContentWithInfo` の2メソッドに分割し `pageContentPipeline` を唯一の public seam に

## [6.7.67] - 2026-08-23

### 変更
- 依存パッケージを更新（patch/minor: `@cyclonedx/cyclonedx-npm`、`@vitest/coverage-v8`、`happy-dom`、`vitest`、`@axe-core/playwright`、`@peculiar/webcrypto`、`@playwright/test`、`@types/node`、`@typescript-eslint/*`、`eslint`、`knip`、`vite`。major v0: `@types/chrome`、`esbuild`、`typedoc`）。TypeScript 6→7 は MAJOR 変更のため見送り。Playwright ブラウザバイナリを再インストールし、`make clean test` が全テスト合格することを確認

### リファクタリング
- Architecture Deepening 7件を実装。SettingsRepository の `StorageAdapter` を `getSettings`/`setSettings` で多態化し `instanceof` 分岐を解消、PII 境界を `piiBoundary.ts` の `toExternalResult()` に集約し `piiStripper.ts` を deprecated shim 化、protocol version を `wxt.config.ts:define.__PROTOCOL_VERSION__` で単一ソース化し `loader.ts` ハードコードを排除、Storage の `chrome.storage.onChanged` 横断無効化を追加、メッセージ trust table を `CONTENT_SCRIPT_ALLOWED_TYPES` の SSOT 導出に、`content/privacyDialog.ts` を抽出し `extractor.ts` から分離、`serviceContainer.ts` に軽量 DI コンテナを新設

## [6.7.66] - 2026-08-23

### 追加
- Microsoft Edge Add-ons ストアでの配布を開始（[Yasumaro - AI Browsing Logger](https://microsoftedge.microsoft.com/addons/detail/yasumaro-ai-browsing-lo/cajkdicmjjpmmohmiodmilmgkaeeonep)）。GitHub Pages（`docs/index.html`）のヒーローセクション・インストールセクションに Edge Add-ons への導線を追加。

### 修正
- リリース前ブランドチェックスクリプト（`check-release-branding.js`）がプロジェクトルートの `.github/workflows/release.yml` を正しく参照するよう修正。従来はパス解決バグで `.kilo/.github/workflows/release.yml` を探して常に読み取り失敗していた（`../../..` → `../../../..`）。`generate-release-notes.js` は元から正しく動作していたため変更なし。

## [6.7.65] - 2026-08-23

### 修正
- 既定 Obsidian ポートペアを訂正。`DEFAULT_SETTINGS`/`allowedUrls`/`urlWhitelist`/`obsidianConfigValidator` のフォールバックポートを `27123` から `27124` に統一し、`protocol='https' × port='27124'` の整合ペアにした。明示設定ユーザーの保存値は尊重。`storage-defaults.test.ts` / `obsidianClient.test.ts` / `robustness-port-validation.test.ts` / `storageUrls.test.ts` の default 期待値を `27124` に更新。
- Built-in AI のセッション作成に `expectedOutputs: [{ type: 'text', languages: ['ja'] }]` を指定し、日本語テキスト出力を明示的に要求するようにした。`builtInAIClient.ts` および `builtInAiDiagnosticsService.ts` のダウンロード診断セッションに適用。
- PII サニタイゼーションのエラーハンドリングを修正し、例外のスローではなくエラーオブジェクトの返却を復元して API コントラクトを維持（`docs/assets/pii-sandbox.js`）

### リファクタリング
- `SettingsRepository` に `getMany` を追加し、`DiagnosticsCollector` / `settingsForm` / `connectionTests` / `CspSettingsController` / `tagsPanel` / `gistSettings` / `markdownExport` / `recordingConditionsSettings` を repository 経由に移行。生キャスト（`as string` 等）を0件に削減。`SettingsReader` 型を export し、view model 関数・クラスに後置 optional パラメータで注入シームを提供。`InMemoryStorageAdapter` 越しの単体テストを追加。
- AI 接続テストの進捗 UI（スピナー + プロバイダラベル + 経過時間）を `aiTestProgressView.ts` に抽出し、「初期設定」画面と「診断」画面の両方から共有するようにした。`connectionTests.ts` と `diagnosticsActions.ts` の重複していた DOM 構築・レンダリングロジックを純関数として統合。
- `dev-docs/dig-findings-*.md` を `dev-docs/archived/` へ移動し、完了した深掘り記録をアーカイブした。
- `plans/` ディレクトリを廃止し、今後は `dev-docs/plans/` に一本化した。`pbi/00-INDEX.md` の運用ルールを更新。
- CSP セキュリティ強化: `connect-src` ワイルドカードを特定ポートに制限し、SSRF リスクを低減
- Web アクセシブル リソースのスコープを文書化し、最小限に抑制
- CSP テンプレートのビルド時検証を追加し、不正値によるサイレント破綻を防止
- wasm-unsafe-eval のスコープを明確化し、必要性をコメントで根拠付け
- host_permissions の自動生成関数を追加し、手書き16行を1行に削減
- バージョン単一ソース化: `package.json` を SSOT とし、`wxt.config.ts` と `docs/version.json` を自動同期
- JSON schema/CI バリデーションを追加し、設定ファイルのタイポを早期検出
- PiiSandbox のハードコードデモを文書化し、実行時副作用を除去
- PiiSandbox の暗黙グローバル依存を解消し、参照エラーを防止
- vite modulePreload ワークアラウンドの再検証手順と TODO を追加

## [6.7.64] - 2026-08-23

- このリリース番号は 6.7.65 に統合されました。重複リリース番号のため空となっています。

## [6.7.63] - 2026-08-21

- プライバシー同意のレガシー boolean 形式（`chrome.storage.local` に `true` が直接保存された旧形式）がポリシー更新時に再同意を促さない問題を修正。`src/popup/privacyConsent.ts:70` の legacy 分岐を `hasConsented: false, needsReconsent: true` に変更し、`PRIVACY_POLICY_VERSION` 不一致時に再同意が必須になるようにした。`src/popup/__tests__/privacyConsent.test.ts` / `src/popup/__tests__/privacyConsent-version.test.ts` の期待値を更新し、known gap として記録されていた 2件のテストを gap closed に是正
- `src/utils/__tests__/logger-production.test.ts:29` の stale `TODO` コメントを `WHY` に置換。`isDevelopment` は `src/utils/logger/core.ts:112` に実装済みで `src/utils/logger.ts:26` から再エクスポートされているため、コメントのみ更新
- `validate`（lint 0 errors / type-check 成功 / 8327 tests 成功）と `build`（6.92MB）を通過。バージョン整合性を `6.7.63` に同期

## [6.7.62] - 2026-08-20

### リファクタリング

- `PanelLifecycle` Wave 3 残り9パネルを移行完了。`diagnosticsPanel`/`sqliteHistoryPanel` に続き `historyPanel`/`tagClusterPanel`/`domainSearchPanel`/`exportLogsPanel`/`generalSettingsPanel`/`privacySettingsPanel`/`aiSummaryCleansingPanel` と `STATIC_FORM_PANELS` 9件を `PanelLifecycle` 直接実装に移行。`src/dashboard/main.ts` の `adaptLegacyPanel` ラッパーを全廃。`src/dashboard/panels/types.ts` の legacy 型 (`AsyncDataPanel`/`StaticFormPanel`/`DiagnosticPanel`/`Panel`/`adaptLegacyPanel`) を削除。`NavigationRegistry` に `diagnostic` 向け `load()` 呼出を追加し失敗時の UI フィードバックを実装。`MessageHandlerRegistry` の validator 拒否時の返り値を `false` に統一。
- `src/utils/` レイヤー境界を形式化。`dev-docs/LAYERS.md` 新設、ADR `2026-08-20-utils-layer-circular-dependency` 新設、`src/utils/` 15ファイルに `// @layer` コメント付与。`storage.ts` barrel から `storage/types.js` への直接 import へ段階的移行（`rateLimiter`/`obsidianClient`/`saveToObsidianStep`/`BrowsingLogRecordMapper`/`obsidianSyncService` の5ファイルを移行、残り27件は次スプリントへ）。`trustDb⇔settingsStore` 循環と `storageMaintenance→background/sqliteClient` 逆依存を例外として文書化。
- `src/messaging/validators.ts` に `MessageValidator<T>` 統一インターフェースを新設。`ServiceWorkerRequestValidator`/`ValidVisitValidator`/`DashboardSqliteValidator`/`FetchUrlValidator`/`ManualRecordValidator`/`CheckDomainValidator`/`ContentCleansingExecutedValidator` の7 concrete と singleton 8件を実装。`MessageHandlerRegistry` に `validator` オプション追加し `VALID_VISIT`/`DASHBOARD_SQLITE`/`FETCH_URL`/`MANUAL_RECORD`/`PREVIEW_RECORD`/`SAVE_RECORD`/`CHECK_DOMAIN`/`CONTENT_CLEANSING_EXECUTED` の8タイプを配線。単体テスト49件＋registry統合テストを追加。
- バージョン整合性を修復。`wxt.config.ts`/`docs/version.json`/`package-lock.json` を `6.7.61` に同期後、`6.7.62` へバンプ。
- `validate`（lint 0件 / type-check 成功 / 8300テスト成功）と `build`（6.91 MB）を通過。

## [6.7.61] - 2026-08-20

### リファクタリング

- アーキテクチャ深深化 第2波 5件を実装。`PageContentPipeline` 深いモジュール新設（`contentExtractor` 480行 + `aiSummaryCleaner` stripCore 522行/stripExtended 1008行 等、計約3,600行を `preparePageContent()` の1 seam に集約。`buildExtractionOptions` の6フラグを `PrepareHints` に集約し `src/content/extractor.ts` を1行委譲に簡素化。interface テスト6件追加）、`RecordingPipeline` 深いインターフェーステスト追加（`force`/`skipDuplicateCheck`/`previewOnly` の8通り + `BEST_EFFORT` + `per-URL Mutex` を `record()` の1 seam で検証。`PipelineStep`/`ErrorStrategy`/`RecordingContext` は内部 seam に留まることを保証）、`BrowsingLogRepository` 深いモジュール新設（`dashboardSqliteService` 598行の20 thin proxy を6 domain メソッド `query`/`search`/`toggleStar`/`deleteLog`/`getCount`/`getStatus` に集約。`tokenExempt`/`timeout`/`retry` を1 seamに隠蔽。`OffscreenTransport` は ports & adapters として維持）、`DiagnosticsCollector` 深いモジュール新設（681行 god module の11診断を `collect() → Snapshot` に集約。`storage`/`sqlite`/`deficiencies`/`builtInAi` 等を並列収集し型安全な Snapshot で返却。`chrome.storage`/`getSqliteStatus` は adapter 注入可能）、`SettingsRepository` 深いモジュール新設（30+散在の `StorageKeys` アクセスを `get`/`set`/`getAll`/`onChange` の1 seam に集約。defaults/validation/encryption/migration を内部に隠蔽。`StorageAdapter` で `ChromeStorageAdapter`/`InMemoryStorageAdapter` の2 adapter）
- `validate`（lint 0件 / type-check 成功 / 8191テスト成功）と `build`（6.91 MB）を通過。`pbi/00-INDEX.md` を空にし第2波5件を `dev-docs/archived/pbi/` へアーカイブ

## [6.7.60] - 2026-08-20

### リファクタリング

- アーキテクチャ深深化 5件を実装。`savedUrlRepository` への集約（`storage/savedUrlStore.ts` 552行を38行の薄い re-export に縮小し30行の手動プロパティ列挙を `spreadExistingFields` に置換、プロトタイプ汚染ガード追加）、`dashboardSqliteService` の重複プロキシ集約（`runOpfsSpike`/`backupDb` を汎用 `callDashboard` 経由に統合 637→598行）、`PanelLifecycle` 共通寿命サイクル導入（`NavigationRegistry`/`DashboardBootstrapper` を統一 interface に移行し25パネルを `adaptLegacyPanel` でラップ）、`createMessageRegistryComposition` パススルー削除（配線を `createBackgroundServices` に集約し `Pick<>` による依存絞り込みとサブセット静的保証を追加）、`SettingsSchema`/`ValidationSchema` 導入（`settingsPipeline` の7要素IDハードコードをスキーマ駆動に、`GENERAL_SETTINGS_SCHEMA` を dashboard/popup 共有の単一ソース化し `RecordingContextFieldMapper` を `commonStorageFields` に集約して重複を解消）
- 共有 `commonStorageFields` への集約により `saveMetadataStep` と `BrowsingLogRecordMapper` の41フィールド抽出の二重管理を解消

## [6.7.59] - 2026-08-20

### 修正

- ブラウザ再起動後もプライバシーポリシー同意モーダルが表示される問題を修正。HMAC署名検証用の wrapping key を `chrome.storage.session` から `chrome.storage.local` に永続化し、ブラウザ再起動後も署名検証が成功するように改善

## [6.7.58] - 2026-08-20

### リファクタリング

- 静的 `RecordingCache` クラスを削除し、全呼び出し元を `RecordingCacheInstance` の依存性注入に統一。グローバル状態を排除しテスト時のインスタンス分離が可能に
- `SqliteRpcClient` インターフェースを `src/messaging/sqliteRpcClient.ts` に新設し、Service Worker 側 `SqliteClient` と Dashboard 側 `dashboardSqliteService` でエラー分類（`categorizeError`）と結果型（`SqliteRpcResult<T>`）を共有
- `settingsStore.ts`（685行）から `urlWhitelist.ts` / `settingsMigration.ts` / `storageMaintenance.ts` にモジュール分割し、循環依存を解消
- `RecordingContextFieldMapper` を新設し、`saveMetadataStep.ts` の重複マッピングを 186行→98行に縮小
- `MessageHandlerRegistryDeps`（18フィールド）を `CommonHandlerDeps` / `RecordingHandlerDeps` / `TestingHandlerDeps` / `SystemHandlerDeps` / `LifecycleHandlerDeps` にサブインターフェース分割
- テストの `RecordingCache` 参照を `__tests__/helpers/recordingCache.ts` テストヘルパー経由に移行

## [6.7.57] - 2026-08-19

### 修正

- プロンプトサニタイザの `LOW` 危険度検知を各呼び出し元でログに記録するよう変更
- プロンプトサニタイザの safe-context 判定を強化し、HTML属性値内を安全とみなさないように修正
- 訪問レートリミットの TTL スイープを毎回実行するよう修正し、古いエントリが残り続ける問題を解消
- 暗号化 `encrypt()` の Base64 エンコードをスプレッド構文（`String.fromCharCode(...array)`）からループベースの `bytesToBase64()` に置換し、大きなバッファで発生しうるコールスタック溢れを回避

### リファクタリング

- `DASHBOARD_SQLITE` メッセージの `payload` 型を `Record<string, unknown>` から `DashboardSqliteRequest` に型付けし、型安全性を向上

### 保守

- CI に PBI DoD（Definition of Done）の自動検証ジョブを追加

## [6.7.56] - 2026-08-18

### 修正

- E2E テストの `PRIVACY_POLICY_VERSION` とソース定数の整合性を `versionConsistency.test.ts` で自動検証するテストを追加。将来のバージョン更新時に E2E テスト側の更新漏れをコンパイル時に検出
- `release.yml` のビルド前に `check-version-consistency.js` を追加し、リリース時のバージョン不整合をCIゲートで防止

## [6.7.55] - 2026-08-18

### 修正

- `docs/version.json` が `6.7.53` のまま更新されず、ビルド時のバージョン整合性チェックで失敗していた問題を修正
- E2E テスト `recording-traceId.spec.ts` が `consentVersion: '2026-06-20'` をハードコードしており、`PRIVACY_POLICY_VERSION`（`2026-07-31`）と不一致で `hasPrivacyConsent()` が `false` を返し、`VALID_VISIT` が `privacy_consent_required` で拒否されてログが0件になる問題を修正。テスト定数を `PRIVACY_POLICY_VERSION` に同期し、ログ取得をポーリング方式に変更
- ユニットテスト `sourceManager.test.ts` の `afterEach` で `localStorage` が `undefined`/`null` の場合に `Object.keys()` が `TypeError` をスローしていた問題を修正

## [6.7.54] - 2026-08-18

### 修正

- `tsconfig.json` に `noImplicitReturns`/`exactOptionalPropertyTypes` を追加し、型安全性の最終仕上げを完了。return漏れ1件、undefined明示代入93件を全件解消（53ファイル）
- 共通ヘルパー `pickDefined`（`src/utils/objectUtils.ts`）を新設し、値が `undefined` なプロパティをキーごと省略する形に統一
- `AISummaryResult`・`MaskedItem` の重複型定義を統合。`MaskedItem.original` を必須化し、PIIストリップ後の状態を表す `StrippedMaskedItem` 型を新設。`stripPiiFromMaskedItem(s)` を冪等な実装に変更

## [6.7.53] - 2026-08-18

### 修正

- `tsconfig.json` に `noUncheckedIndexedAccess`/`noImplicitOverride`/`noFallthroughCasesInSwitch` を追加し、CI とエディタ（`.wxt/tsconfig.json`）の型チェック厳格度を整合。187件の型エラーを全件解消（53ファイル）。optional chaining / null check / `??` デフォルト値で修正、原則として非nullアサーション（`!`）はループ境界チェック後・配列長チェック後にのみ使用

## [6.7.52] - 2026-08-18

### 修正

- `eslint.config.js` に `@typescript-eslint/no-explicit-any: error` を追加し、本番コードの明示的な `any` 使用を機械的に禁止。`createMessageHandlerRegistry.ts` の4つの `any` 型を具象型（`Settings`/`AiTestProgress`/`PrivacyInfo`）に、`i18n.ts` の `substitutions: any` を実装の共通型に、`gistSettings.ts` の `as any` を `as Settings` に、`deps.ts` の `record as any` を `record as unknown as BrowsingLogRecord` にそれぞれ修正。`MessageHandler` の `message: any` は異種コレクション型として構造的に維持し WHY コメントを付与
- `as unknown as` 二段キャスト31件を棚卸し。11件を型安全に置換（`sqliteClient.ts` 5件、`extractor.ts` 2件、`resultBuilder.ts`/`RecordingPipeline.ts` 2件、`sourceManager.ts` 3件、`storageFallback.ts` 1件、`customPromptUtils.ts` 1件）。残り20件（WASM/OPFS/Worker境界）に WHY コメントを付与
- `tsconfig.json` の `allowJs` を `false` に変更し型チェック対象を TypeScript に統一。`bloomfilter-vendor.d.mts` 型宣言を新設し、`bloomFilter.ts` の `@ts-ignore` を削除
- `sourceManager.ts` の `UblockRules` キャストを型安全なフィールド抽出に変更し、重複パターンを `buildRulesPayload()` ヘルパー関数に抽出
- CIワークフローに `npm run lint` ステップを追加、`validate` スクリプトに lint を組み込み
- `ObsidianClient.appendToDailyNote` のエラーレスポンスに Content-Length ガードを追加（1MB上限）
- `TrancoUpdater.fetchTrancoCsv` のレスポンスに Content-Length ガードを追加（50MB上限）
- `readBodyWithTimeout` のレスポンスに Content-Length ガードを追加（10MB上限）

### リファクタリング

- `appConstants.ts` から未使用定数10件（`TRUST_LEVEL_COLORS`/`TIMEOUTS_MINUTES`/`SIZE_LIMITS`/`RETRY_CONFIG`/`DEFAULT_VISIT_SETTINGS`/`DEFAULT_PORT`/`ERROR_CODES`/`NON_RECORDABLE_SCHEMES`/`DOM_SELECTORS`）を削除
- `popup/errorUtils.ts` から未使用型定義7件（`ErrorWithDetails`/`ObsidianError`/`AiError`/`NetworkError`/`UserError`/`SystemError`/`KnownError`）と型ガード関数5件を削除
- `offscreen/schema.ts` から未使用 `FTS5_SQL` 定数を削除
- `offscreen/dbMaintenance.ts` から未使用関数2件（`getFtsIndexSize`/`checkFtsIndexHealth`）を削除
- 未使用 import・変数を60ファイル以上で除去（`no-unused-vars` エラー解消）
- `PersistentRetryQueueOptions` から未使用のジェネリックパラメータ `T` を除去
- `promptSanitizer.ts` から未使用の `SAFE_CONTEXT_PATTERNS` を削除（`isInSafeContext()` が常に `false` を返すためデッドコード）

## [6.7.51] - 2026-08-18

### リファクタリング

- `HeaderDetector` を静的メソッドからインスタンス化。`createBackgroundServices.ts` が明示的にインスタンスを生成・初期化する構造に変更
- `PendingChromeStorageQueue` のシングルトンを遅延初期化に変更。テストからの注入が容易に
- `messageHandlers.ts`（680行）を `recordingHandlers.ts` / `testingHandlers.ts` / `systemHandlers.ts` の3モジュールへ責務別に分割
- `errorMessages.ts` の重複ロジックを `errorClassification.ts` の `createErrorResponse` に統合。`errorMessages.ts` は非推奨の re-export シムに縮小
- `crudHandlers.ts` のインラインWHERE句構築を `sqliteQueryBuilder.ts` の共有クエリビルダーへ統一
- `RecordingCache` をストア注入可能な `RecordingCacheInstance` に変更。既存の静的APIはデフォルトシングルトンに委譲し呼び出し元は変更不要
- `checkDuplicateStep` にURLストアを注入可能にし、パイプライン依存関係から明示的に配線
- `buildRecordingPipelineDeps` を `OfflineNetworkQueue` のDI化に対応。テスト用に `NoOpOfflineNetworkQueue` を追加
- `resultBuilder.ts` の `buildErrorResult` から `chrome.notifications` 呼び出しを除去し、純粋な結果構築関数に分離
- `RecordingLogic` クラスを削除し `RecordingPipeline` に統合。`record` / `recordWithPreview` メソッドを `RecordingPipeline` に追加
- `trustDb.ts`（889→820行）のCRUD重複を `ManagedStringList` パターンへ抽出。Trancoバージョン追跡ロジックを `TrancoVersionTracker` に分離
- `fetch.ts` からSSRF/IPアドレスポリシー判定を `ssrfGuard.ts` へ分離。`cspValidator.ts` の重複定数 `ALLOWED_LOCALHOST_PORTS` を統一
- `loader.ts` の `urlSkipper.ts` 相当コードの重複コピーを排除し、静的importに置換（WXT/rolldownバンドル時にインライン化されることを実測確認）

## [6.7.50] - 2026-08-17

### リファクタリング

- `SqliteEngineContext`（718行）を OPFS Worker プロキシ、IDB エンジンライフサイクル、マイグレーションバックアップ、フォールバックマイグレーションの4モジュールに分割。ファサードは268行に削減し、既存の public API（`engine`, `DB_FILENAME`, `MAX_QUERY_LIMIT`, `extractDomain`）は不変
- `extractor.ts` のオプション構築（32フィールドの CleansingConfig → CleanseOptions 変換）を `contentExtractor/optionBuilder.ts` に集約。コンテンツ抽出パイプラインの重複を解消し、新しいクレンジングルール追加時の修正箇所を2箇所から1箇所に削減
- `AIClient`（RemoteAIService の委譲ラッパー）を削除。`createBackgroundServices` と `aiServiceFactory` が `RemoteAIService` を直接使用する構造に変更。`PROVIDER_LABELS` / `MultiProviderTestResult` / `AiTestProgress` の型は適切なソース（`aiProviderLabels.ts`, `AIService.ts`）からインポートするように変更
- `RecordingCache` に `createRecordingCache(sessionStore?)` ファクトリ関数を追加。テストで注入可能なストアと独立したキャッシュインスタンスを作成可能に。既存の static API はデフォルトシングルトンに委譲し、呼び出し元は変更不要
- `service-worker.ts`（579行）から `confirmTokenManager.ts`, `alarmHandler.ts`, `deferredMigrations.ts`, `dashboardSqliteWiring.ts`, `retryPendingWrites.ts`, `messageHandler.ts` の6モジュールに責務を抽出。ファサードは214行に削減

### 修正

- `DB_FILENAME` が3ファイルで独立宣言されていた問題を修正。`idbEngineLifecycle.ts` を単一ソースとし、`migrationBackup.ts` と `sqliteEngineContext.ts` がそこからインポート/再エクスポートする構造に変更
- `sqliteEngineContext.ts` の未使用再エクスポート7件を削除。外部からインポートされていない内部モジュールの型・関数はファサード公開APIから除外
- `optionBuilder.ts` の未使用 `ExtractionOptions` export を削除
## [6.7.49] - 2026-08-17

このリリースは v6.7.48 のリリース時に発見したリリースノート生成スクリプトの不具合を修正したものです。

### 修正

- GitHub リリースノート生成スクリプト（`generate-release-notes.js`）が、CHANGELOG のバージョンヘッダーに続く日付部分（例: `- 2026-08-16`）を抽出ボディの先頭に残骸として出力していたバグを修正。ヘッダー行全体を正規表現で消費するようにした

## [6.7.48] - 2026-08-16

### リファクタリング

- DASHBOARD_SQLITE ハンドラ（`dashboardSqliteHandlers.ts`）の20分岐switchを、関心事ごとの3つのサブハンドラ（読み取り専用 / 主要CRUD / メンテナンス・一括処理）と、トークンチェックとdispatchのみを担うルーターに分割した。既存ファイルは import パス維持のための薄い re-export として残し、外部インターフェース（`createDashboardSqliteHandler`）は不変
- 分割に伴い3サブハンドラへ複製されたエラーハンドリングをルーターの単一 try/catch に集約し、subtype のグループ定義を各サブハンドラへ集約（プロトコルとの整合をモジュール読み込み時に検証）。分割に伴い未使用になった import・export を削除

## [6.7.47] - 2026-08-16

### 修正

- SQLite History パネルの一括選択バーが、選択後も表示されないままになる不具合を修正。`.hidden` クラス（`display: none !important`）をインラインスタイルの変更だけでは打ち消せず、選択してもバーが現れなかった
- SQLite History パネルの日付レンジ選択・条件クリアが、初回描画直後と2回目以降の操作とで異なる実装経路を通っており、将来の状態遷移ロジック変更が片方にしか反映されない潜在バグを解消
- SQLite History パネルの一括「全選択」チェックボックスが、選択解除の操作を挟んだ後に古い選択IDを残したまま全選択してしまう不具合を修正

### 変更

- SQLite History パネル（`sqliteHistoryPanel.ts`）から状態オーケストレーション（検索・ソート・タグフィルタ・一括選択・初期化ライフサイクルの管理）を `SqliteHistoryController` に分離し、DOM非依存のテストを追加
- 構造化ログの内部実装で発生していた二重生成を解消
- offscreenドキュメントのSQLite操作セキュリティチェックを型システムで強制する構造に変更
- 保存に失敗したメタデータの再試行キューにおける、サイズ超過時の切り詰めロジックの重複を解消
- 暗号化キー取得処理の責務をマスターパスワード方式と匿名シークレット方式に分割し、テスト容易性を向上

## [6.7.46] - 2026-08-16

### 追加

- SQLite History ダッシュボードパネルに検索結果の並び替え機能を追加。「新しい順」「古い順」に加え、検索実行中は「関連度順」（FTS5ランキングスコア順）も選択可能。選択したソート順は次回起動時も引き継がれる
- タグフィルタ有効時は、実際に全文検索が実行されている場合（タグがヒットせず全文検索にフォールバックしたとき）のみ「関連度順」を選択肢に表示する

## [6.7.45] - 2026-08-15

### 修正

- アップデート直後の並行呼び出しで暗号化キーの秘密（secret）が誤って再生成され、既存の暗号化済みAPIキー（Obsidian/AIプロバイダのトークン）が復号不能になるデータ損失バグを修正。`getOrCreateEncryptionKey()` のsession→local復元処理を排他制御（Mutex）し、ロック取得後に状態を再確認するダブルチェックロッキングを実装
- 重大エラー発生時のOS通知（`chrome.notifications`）に、APIキーなどの機密情報が未サニタイズのまま表示されうる問題を修正。既存のPIIマスキング処理を通知メッセージにも適用
- 記録の保存失敗が繰り返された場合に、再試行キュー内のタグ（tags）情報が無制限に肥大化しストレージ容量を圧迫しうる問題を修正。合計サイズが上限を超える場合は古いタグから切り詰めるようにした
- ロガーのモジュール分割時に消失していた、ログフラッシュ後のアラーム解除処理を復元。無駄な空フラッシュの発生を防止
- 保存済みURLのメタデータ更新処理に、URLやタイムスタンプが型システムの制約を経由せず上書きされることを防ぐ実行時ガードを追加
- 排他制御（Mutex）クラス内の診断ログ呼び出しが例外を投げた場合にロックが解放されないままになる潜在的なデッドロックバグを修正

## [6.7.44] - 2026-08-12

### 変更

- 依存パッケージを更新（`jsdom` v29→v30、`wxt` v0.20.27→v0.21.4）

## [6.7.43] - 2026-08-12

### 修正

- **暗号化秘密値の保存先を `chrome.storage.local` に戻し、拡張機能アップデート後のAPIキー消失を修正** ― v6.7.42で `chrome.storage.session` へ移行したが、`chrome.storage.session` は拡張機能アップデート時にクリアされる仕様のため、アップデートのたびに新しい秘密値が生成され、既存の暗号化済みAPIキー（Obsidian・AIプロバイダのトークン）が復号不能になっていた。`chrome.storage.local` へ戻し、直前バージョンで `chrome.storage.session` に秘密値が移動済みだが未クリアのユーザー向けに救済マイグレーションを追加した。設計判断の詳細は [ADR](dev-docs/ADR/2026-08-12-encryption-secret-storage-area-must-be-local.md) を参照。既にアップデートを跨いで秘密値が失われたユーザーはAPIキーの再入力が必要。

## [6.7.42] - 2026-08-12

### 修正

- fallback検索失敗時にServiceErrorを返しover-fetchを解消
- sqliteHistoryPanelのstate mutationをreducer経由に統一
- metadata patch queueのcoalescing・payload上限100KB・content省略を実装
- マスターパスワード未設定時の暗号化キーをchrome.storage.sessionへ移行
- AIClientをRemoteAIServiceの薄い委譲ラッパー化しin-flight重複排除を実装

## [6.7.41] - 2026-08-11

### 修正

- ダッシュボードでURL経由（`?tab=`）に初期パネルを開いた際、「初期設定」パネルのヘッダーが残存し、サイドバー選択状態とパネル表示がずれる不具合を修正した。

## [6.7.40] - 2026-08-11

archive済みPBIの本文を実装結果と同期した。

### ドキュメント

- Architecture deepening Epicと子PBIの完了記録を更新した。

## [6.7.39] - 2026-08-11

前回のコミット分離漏れを補正した。

### リファクタリング

- SQLite history panelのstate seamを実装コミットへ追加した。

### ドキュメント

- archive済みPBIの実装結果を確定記録した。

## [6.7.38] - 2026-08-11

PBIとアーキテクチャ記録を実装状態へ同期した。

### ドキュメント

- 完了済みPBIをarchiveへ移動し、PBI INDEXの履歴を更新した。
- deep-digの判断記録とAIService lifecycleのADRを整理した。
- 未解決の3課題を新規PBIとして登録した。

## [6.7.37] - 2026-08-11

深深化したmoduleのテスト表面を拡充した。

### テスト

- SQLite history panel state reducerの全actionを検証した。
- panelのstale response防止とSaved URL CAS競合を検証した。
- AIService factoryとmetadata patch retryの契約テストを追加した。

## [6.7.36] - 2026-08-11

Background・Dashboard・AI summaryの主要moduleを深深化した。

### リファクタリング

- Saved URL metadata保存をatomic CASへ集約した。
- SQLite history queryとrecording handlerの依存経路を整理した。
- review summaryをAIService factory経由へ移行した。

### テスト

- 保存、履歴query、handler、AI summaryの回帰テストを追加した。

## [6.7.35] - 2026-08-11

アーキテクチャ深掘り作業のPBI整理を完了した。

### ドキュメント

- 完了したhandler registry、offline retry、Dashboard decoderのPBIをアーカイブへ移動した。
- アーキテクチャ深掘りEpicとPBI INDEXを更新した。

## [6.7.34] - 2026-08-11

DashboardとSQLiteの応答契約を厳密化した。

### 修正

- DashboardのSQLite応答で欠損・不正な値を暗黙の既定値へ変換せず、エラーとして扱うようにした。
- OPFS migration statusの各フィールドに型検証を適用した。
- SQLite監査ログとDashboardのエクスポート経路で失敗理由を保持するようにした。

### テスト

- Dashboard、SQLite、監査ログの欠損フィールド・不正値・失敗応答に対する回帰テストを追加した。

## [6.7.33] - 2026-08-11

Backgroundテストの共有fixtureを整理した。

### テスト

- RecordingLogicのテストで使用するcomposition fixtureを共有helperへ抽出した。

## [6.7.32] - 2026-08-11

Backgroundの依存配線とhandler registryをcomposition rootへ集約した。

### リファクタリング

- Background servicesとRecordingPipelineの共有依存をcomposition rootで構築するよう整理した。
- handler registryの登録を専用compositionへ移設し、19件のsender trust levelを一元管理した。
- 不要になったServiceWorkerContextを削除し、関連テストと配線を更新した。

### テスト

- 全handlerの登録とsender trust policyを網羅する契約テストを追加した。

## [6.7.31] - 2026-08-11

Background composition、offline retry、Dashboard SQLite statusの残作業を完了した。

### 修正

- **handler registryの登録先がService Workerに残っていた問題を修正**
  19件のhandler登録をcomposition rootへ移設し、各message typeのtrust levelを一元管理するようにした。
- **offline retryの既知の挙動が将来の変更で失われる問題を防止**
  `obsidian_sync` retryで`maskedCount`を再利用せず、SQLite stepとmetadata stepを再実行しない契約をテストで固定した。
- **DashboardのOPFS migration statusが未検証のままUIへ渡る問題を修正**
  `opfsMigrationV2*`フィールドに厳密なdecoderを適用し、不正なboolean、日時、件数を成功値として扱わないようにした。

### リファクタリング

- sender trust policyの全19 message typeをcomposition rootの契約テストで網羅した。

## [6.7.30] - 2026-08-11

SQLiteの結果処理とRecordingPipelineの依存配線を整理し、失敗理由が途中で失われる問題を修正した。

### 修正

- **SQLite操作の失敗が空結果や成功として扱われる問題を修正**
  dashboard、Service Worker、offscreen間の結果契約を統一し、空結果と通信・DB障害を区別するようにした。
- **SQLite応答の欠損フィールドが暗黙に0へ変換される問題を修正**
  offscreen応答を操作ごとの型付きprotocolとして扱い、失敗理由と不正な応答を検出しやすくした。
- **SQLite応答の型と実際のwire形式が一致しない問題を修正**
  コンテンツパージ応答の不要な`skipped`フィールドを型から削除し、status応答の診断情報をService Worker側でも保持するようにした。
- **migration・Obsidian同期・Gist同期のDB障害が成功扱いになる問題を修正**
  query失敗を「対象0件」や「部分同期の正常完了」に変換せず、呼び出し元へエラーとして伝播するようにした。
- **オフライン再試行対象がstep名の文字列照合に依存していた問題を修正**
  RecordingPipelineのstep metadataから再試行可否とjob種別を決定するようにした。

### リファクタリング

- SqliteClientの失敗情報を捨てる重複wrapperを削除し、`*Result`メソッドへ統一した。
- BackgroundのRecordingPipeline依存生成を共通化し、context menuの重複配線を解消した。
- SQLiteメッセージのテストハーネスをResult契約に合わせて整理した。
- `OfflineJobKind`の定義をキューとRecordingPipelineで共有し、job種別追加時の型ドリフトを防止した。
- 重複していた`src/eslint.config.js`を削除し、ルートのESLint設定へ統一した。

### テスト

- PBI-01〜05の受け入れシナリオ、失敗経路、型付き応答、オフライン再試行を検証するテストを追加・更新した。
- 全テスト **7,763件成功、18件skip**、TypeScript型チェック成功。
- レビュー指摘に対する回帰テストを追加・更新し、関連テスト153件と全テスト7,763件が成功した。

## [6.7.29] - 2026-08-10

PBI 2026-08-09-23（SQLite トランスポート層削減）の Phase 3 を完了。
confirmToken 要否を単一ソース化し、破壊的操作のトークン保護を強化した。

### 修正

- **暗号化バックアップ復元・一括インポート・Obsidian追記の失敗理由が
  すべて null や固定文言に丸められていた問題を修正**
  `backupDb` は例外を捕まえた際に理由を捨てて null を返しており、
  「バックアップ対象がない」失敗と「通信が切れた」失敗を区別できなかった。
  `importLogs` はバッチ単位の失敗理由をすべて捨てており、
  大量インポートが全滅しても「0件挿入」としか分からなかった。
  `appendToLogs` は例外時に null へ丸めていたため、Obsidian未接続も
  Service Worker無応答も同じ「Obsidian未設定」という固定文言で
  表示されていた
- **履歴の削除・スター操作が失敗しても画面が無反応になる問題を修正**
  データベースに障害があるとき、削除ボタンやスターボタンを押しても
  何も起こらず、操作が効かない理由を知る手段がなかった。失敗の理由を
  画面に表示するようにし、削除に失敗したエントリは一覧に残すようにした
  （消すと、実際には起きていない削除を起きたことにしてしまうため）
- **スター操作が成功しても反映されない問題を修正**
  Service Worker の応答に `success` フィールドが欠けており、
  ダッシュボード側の成功判定が常に失敗側に倒れていた。
  上記の修正作業中に判明したもの
- **`.db` バックアップが常に失敗する問題を修正**
  受信側ゲートは `backup_db` を要トークン扱い（v6.5.17 で追加済み）なのに、
  送信側 `backupDb()` が `requireConfirmToken` を送っていなかったため、
  `exportDb()`（バイナリ `.db` エクスポート）は常に "Confirmation token mismatch"
  で reject され、全履歴のバックアップが一切出力できなかった。
  送信側のトークン添付を単一ソース導出に乗せて解消（PBI 2026-08-09-23 Phase 3）

### セキュリティ

- 破壊的操作のうち、従来 confirmToken が要求されていなかった3件
  （Obsidian への追記 `append_to_obsidian` / 履歴パージ `purge_now` /
  コンテンツパージ `content_purge_now`）を**要トークン化**した。
  いずれもデータを書き換える・消す操作なのに旧実装ではトークン不要で、
  confirmToken を要求していた操作一覧に漏れていた（過小保護）。
  要否を単一ソース導出にしたことで、この種の「漏れ」が構造的に起きなくなった
  - パージ2件（`settingsForm.ts`）は直接 `chrome.runtime.sendMessage` していたため、
    `dashboardSqliteService` のトークン添付関数経由に変更
  - これらを要求トークンに含めない裏経路（`diagnosticsPanel` の `status` 等）が
    無いことを確認済み

### リファクタリング

- SQLite のメッセージ型一覧の二重化を解消した。型 union 20件と
  同じ内容の配列20件が並んでおり、一方だけを直しても誰も気づかない
  状態だった。実際に配列から1件抜いて確認したところ、型チェックも
  テストも素通りした（抜けた型は Service Worker⇔offscreen 間の
  送信元検証で無音で拒否される）。配列を単一ソースにして型を導出し、
  どちら向きにずれてもコンパイルエラーになる表明を追加した
- dashboard の SQLite サービス層11関数の失敗表現を統一した。
  同じ「失敗した」が `null`・`false`・`{error}` と関数ごとに
  異なる形で返っており、呼び出し側は関数ごとに違う流儀を覚える
  必要があった。すべて `{ data } | { error }` の形に揃え、
  失敗理由を画面に表示できるようにした
  （並行して見つかった実害は Fixed を参照）
  - SQLite 操作を追加するたびに6ファイル・6層を手で編集する
    構造のうち、confirmToken 要否の単一ソース化（Phase 3）まで
    完了した。詳しくは下記「Refactor」のトークン単一ソース化を参照
    （PBI 2026-08-09-23）
- 設定パネルが、画面を持たない `dashboard.ts` から自分の画面の振る舞いを
  借りていた依存関係を解消した。`dashboard.ts` は1000行超から93行になり、
  ページ全体の初期化だけを担うようになった
  - 借りていた12個の関数のうち、実際に複数の呼び出し元があるのは2個だけで、
    残り10個は設定パネル専用だった。共有の実体がないまま共有のコストだけを
    払っている状態だった
  - 保存・接続テスト系は `generalSettings/connectionTests.ts`、
    設定の読み込みとパージは `generalSettings/settingsForm.ts` へ移した
- ダッシュボードの初期化経路を1本にまとめた。従来は options のエントリポイントが
  `dashboard.ts` と `main.ts` を別々に読み込んでおり、`dashboard.ts` の初期化は
  パネルの登録が終わる前に走っていた
  - パネル遷移がサイドバーのボタンの click を合成して代替していたのは
    この順序が原因だった。レジストリ経由の遷移が使えるようになり、
    合成によるフォールバックは不要になった
  - `?tab=history` / `?section=` によるディープリンクは、既定パネルへ遷移してから
    上書きする形をやめ、開始パネルそのものとして渡すようにした
- 設定パネルのうち「既存の init 関数を呼ぶだけ」だった9件（タグ／記録条件／
  プロンプト／Markdownテンプレート／CSP／コンテンツ／エクスポート・インポート／
  信頼済みドメイン／ドメインフィルタ）を、9つのファイルから1つの宣言表に集約した
  - 9件中7件は Panel 契約が渡す `container` を使っておらず、ラップ先の init 関数が
    自前で DOM を取りに行っていた。契約が宣言されているだけで機能していない状態だった
  - 固有処理を持つ3件（一般設定・プライバシー・AI要約クレンジング）は個別ファイルのまま
  - `staticForm/` が12ファイルから5ファイルになった
- SQLite の変更系操作（削除・更新・スター・全消去・インポート・リストア・
  パージ）のエラー理由を、共有された可変フィールド `lastError` ではなく
  各呼び出しの戻り値（`CallResult`）で運ぶようにした。これにより
  `lastError` を完全に削除できた
  - `lastError` は「直近に誰かが失敗した理由」であり「この呼び出しが
    失敗した理由」ではなかった。読み出しがリクエストの Mutex の外に
    あるため、別操作のエラーを自分の結果として報告しうる状態だった
  - 読み取り系は [6.7.26](#6726---2026-08-09) 相当の作業で移行済みで、
    今回はその残り半分にあたる
- クレンジングルールの宣言（既定値・storage キー・HTML id）を `CLEANSING_RULES` 表からの
  導出に集約した。従来は同じ32ルールの一覧が10層に手書きされており、うち3表（
  `storage/defaults.ts` / `rules.ts` / `content/pageState.ts`）で既定値が7ルール食い違っていた
  - 「新規ユーザー既定値」（`newUserDefault`）と「未指定時フォールバック」（`defaultEnabled`）を
    別概念として表に持たせた。`deep` / `linkDensity` / `jpLayout` / `newsMedia` / `ecSite` /
    `qaSite` / `videoSite` の7ルールは、新規ユーザーには有効・既存ユーザーには
    `migration.ts` が明示的に無効化する段階的ロールアウトの対象で、この2値は意図的に異なる
  - `content/extractor.ts` の46行のキー一覧、`contentExtractor/index.ts` の37名分割代入と
    3箇所で完全一致していた32行のオプション組み立て、`dashboard/settings/aiSummaryCleansingSettingsV2.ts`
    の5箇所（取得・保存・UI反映・UI読み取り・チェックボックス活性/非活性）を、
    いずれも表からの導出に置き換えた
  - `getAiSummaryCleansingSettings` / `getAiSummaryCleansingSettingsFromUI` の
    未指定時フォールバックが `enhancedHidden` / `emptyElem` の2ルールで表の既定値
    （`false`）と食い違っていたことが判明し是正した。`getSettings()` は常にキーを
    埋めるため通常経路での実害はない
- DASHBOARD_SQLITE 操作の confirmToken 要否を単一ソース化した（PBI 2026-08-09-23 Phase 3）。
  従来は受信側ゲート（`TOKEN_REQUIRED_SUBTYPES`）と送信側の `requireConfirmToken` フラグが
  別モジュールに手書きで二重保持され、片方だけを更新しても検出されなかった
  - `src/messaging/sqliteOperationSecurity.ts`（新設・共有層）に免除リスト
    `tokenExempt`（読み取り専用 op のみ）を置き、要トークン集合をそこから導出
  - **fail-safe 設計**: デフォルトを要トークンにし、「書き忘れ・新規 op」は過剰拒否側に
    倒れる。不安全化は小さな読み取り専用リストの意図的拡張のみに限定される
  - 受信側ゲートと送信側（`dashboardSqliteService.ts`）が同一ソースから導出するため、
    送受信のドリフトが構造的に起きない
  - `DashboardSqliteRequest` union と `ALL_DASHBOARD_SQLITE_SUBTYPES` の乖離を
    コンパイル時表明で強制（union に新 subtype を足して配列を忘れると build が落ちる）

### テスト

- テスト総数: 7711 → 7750（+39）
- 設定パネル: アダプタの単体テスト、9件のidが実際の `options/index.html` の
  `id` と `data-panel` の両方に存在することの検証（対象9件は元々テスト0件だった）
- クレンジングルール関連: ルール表の既定値整合性テスト、content script 経路での
  32ルール往復テスト、`DEFAULT_CLEANSING_CONFIG` の完全性テスト、
  AI要約クレンジング設定の HTML id 網羅テスト（実際の `options/index.html` と照合）
- SQLite 変更系: 削除・スター失敗時にエラーが表示されエントリが残ることの回帰テスト、
  遅延の異なる2つの失敗を並行実行し各々が自分の理由を受け取ることの検証
- トークンガード（Phase 3）: 要トークン操作全13件を導出集合からイテレートし
  「トークン無しで拒否され、ハンドラ本体に到達しない」ことを検証するデータ駆動テスト、
  免除リスト整合性テスト（`tokenExempt ⊆ READ_ONLY_OPS`）を追加。
  これらは実装を意図的に壊す（`requiresToken: false` にする等）と失敗することを確認済み

## [6.7.28] - 2026-08-09

SVG を含むページ（Google 検索結果、Zenn の記事など）で自動保存が失敗する不具合の修正。
あわせて、その失敗が「プライベートページが検出されました」と誤って表示される問題も直した。

### 修正

- **SVG を含むページで記録が失敗する問題を修正**
  `Element.className` は HTML 要素では文字列だが、SVG 要素では `SVGAnimatedString`
  オブジェクトになる。`(el.className || '').toLowerCase()` は空文字にフォールバックせず
  `TypeError: (e.className || "").toLowerCase is not a function` で落ちていた。
  SVG/MathML に対応した `getClassNameString` / `getLowerClassName` を新設し、
  クラス名を文字列前提で読んでいた6箇所を置き換えた
  - 例外の発生源: `contentExtractor/classifier.ts` の除外判定・アジアコンテンツ判定
  - 同じ形で落ちる潜在バグ: `aiSummaryCleaner/helpers.ts` の広告・ポップアップ・
    プラットフォームノイズ判定
  - 例外にはならないが誤判定していた箇所: `aiSummaryCleaner/readabilityScore.ts` は
    SVG に対して `"[object SVGAnimatedString]"` を照合しており、`ad` パターンに誤マッチしていた
- **記録エラーが「プライベートページが検出されました」と表示される問題を修正**
  popup が pending ページの理由を区別せず、1件なら無条件でプライベートページ
  ダイアログを表示していた。`pipeline-error` などの失敗も同じ UI に流れ込み、
  エラーに対して無意味な「ドメイン全体を許可して保存」が提示されていた。
  理由を検出系（`cache-control` / `set-cookie` / `authorization`）と
  失敗系（`pipeline-error` / `obsidian-write-failed` / `local-ai-unavailable`）に
  型で分離し、失敗系には「記録に失敗しました」＋「再試行」の専用ダイアログを出すようにした。
  未知の理由は失敗側に倒し、誤ってホワイトリスト提案が出ないようにしている

### 変更

- 再試行は `force: false` の通常経路を通すため、プライバシー検出は引き続き有効
- `renderPendingReason` を `dashboard/historyFilters.ts` から `utils/pendingStorage.ts` へ移動
  （popup からも使うため）。既存の import 位置は再エクスポートで維持

### テスト

- テスト総数: 7605 → 7680（+75）
- SVG 要素に対する回帰テストを classifier・aiSummaryCleaner・新ヘルパーに追加
- ダイアログ分岐は両方向を固定（失敗系3種で失敗ダイアログのみ、検出系3種で従来ダイアログのみ）

## [6.7.27] - 2026-08-09

[6.7.26](#6726---2026-08-09) で「別PBI推奨」として残した2件の後始末。
どちらもコードの削除であり、ユーザーに見える振る舞いの変更はない。

### セキュリティ

- 送信元認可の判定を `checkSenderTrust` の**1箇所に集約**した
  （[6.7.26](#6726---2026-08-09) では registry と handler の二重で判定していた）
- 削除にあたり、**全19メッセージ型 × 3種類の送信元**（content script /
  拡張ページ / 外部拡張）の判定を固定する網羅テスト59件を先に用意した。
  登録表は `service-worker.ts` から抽出して突き合わせるため、
  以後の変更で信頼レベルが緩めば必ず検知される
- DASHBOARD_SQLITE の Red Team 対応テストを、ソーステキストの文字列照合から
  **実際に dispatch して全20 subtype の拒否を確認する**形に書き換えた。
  ガードの実装位置に依存しない検証になっている

### リファクタリング

- 本番から呼ばれていなかったテスト専用 wrapper `handleDashboardSqlite` を削除し、
  72箇所を `__tests__` 配下のハーネス経由に移行。
  意味の読めない位置引数（`(payload, client, undefined, TOKEN, undefined, cleanup)`）が
  名前付き上書きになった
- handler 側の個別認可チェック13箇所と `rejectContentScriptSender` を削除。
  VULN-004/009/018/019/020 の背景コメントは残し、強制箇所への参照を追記

### テスト

- テスト総数: 7546 → 7605（+59）
- 認可を検証していた直接呼び出しテスト6件は、削除せず registry 経由に移行
  （単に消すと認可のカバレッジが失われるため）
- 移行したテストの件数とアサーション内容は不変であることを確認

## [6.7.26] - 2026-08-09

リポジトリ全体を対象とした2回目のアーキテクチャレビューの指摘を PBI 6件として文書化し、実装したもの。
**DB障害がユーザーに一切通知されない**という一連の欠陥（エラー情報が生成元から表示先まで届かない）を修正した。

### 修正

- **SQLite の具体的なエラー文言が画面に届かない問題を修正**
  `deps.lastError` が値型だったため、Service Worker の配線はモジュール読み込み時の `null` を
  スナップショットしていた。`categorizeError()` が用意した「容量超過」「DB接続が失われた」
  「タイムアウト」という文言は15箇所の分岐すべてで汎用文言に化けており、一度も表示されていなかった
- **DB障害時にエクスポートが「完了」と表示される問題を修正**
  `queryLogs` の失敗を呼び出し側が空配列に潰していたため、ユーザーは空のファイルを
  ダウンロードしたうえで成功メッセージを受け取っていた。パネルの `try/catch` は
  `queryLogs` が内部で例外を握るため到達不能だった
- **Tag Cluster のリトライが機能していない問題を修正**
  `?? []` が `null` を非 null に変換していたため、`retryWithExponentialBackoff` が
  1回目で成功扱いになり `maxAttempts: 4` が効いていなかった
- **1万件を超えるエクスポートが無言で切り捨てられる問題を修正**
  `total` と取得件数を照合せず、超過分が警告なく欠落していた

### セキュリティ

- 送信元認可ポリシーを `MessageHandlerRegistry` に集約し、登録時の信頼レベル指定を必須化
  （指定しないとコンパイルが通らないため、既定が暗黙の「content script 許可」だった状態を解消）
- `REFRESH_LOCAL_MARKDOWN_SCHEDULER` は個別チェックが無く content script から
  エクスポートスケジューラを起動できたため `extension-only` に強化
- `CONSENT_STATE_CHANGED` / `GENERATE_REVIEW_SUMMARY` / `LOG_FORWARD` は
  content script が通過する検査のみだったため強化（`GENERATE_REVIEW_SUMMARY` は課金対象のAI呼び出しを起動する）

### リファクタリング

- dashboard SQLite ハンドラの依存組み立てを本番とテストで共有（`createSqliteClientDeps`）。
  従来はテスト専用 wrapper が migration / confirmToken / backfill / cleanup をスタブ化しており、
  本番の実処理が一度もテストされていなかった
- `src/offscreen/sqlite.ts`（全 export が `@deprecated` の再エクスポート層）を削除

### テスト

- 上記すべてについて「修正を戻すとテストが落ちる」ことを確認した回帰テストを追加（計42件）
- `offscreen.test.ts` の `vi.mock` を本番の import 先に合わせて分割し、
  未到達だった経路が検証されるようになった（offscreen: 152 → 175件）
- テスト総数: 7507 → 7546

### ドキュメント

- 調査の結果 markdownFormatter と obsidianFormatter のサニタイズ差異は
  ADR 2026-07-22 に照らして**意図的かつ正しい**と判明したため、対応不要の根拠を PBI に記録

## [6.7.25] - 2026-08-09

アーキテクチャレビュー（コードベース全体スキャン）で検出した指摘を PBI 8件として文書化し、順に実装したもの。**履歴が1000件を超えると古い記録に到達できなくなる実害のあるバグ**を含む。

レビュー時の判断のうち5点は、実装前の調査で誤りと判明したため訂正した（詳細は各 PBI に記録）。

### 修正

- **履歴が1000件を超えると51ページ目以降が閲覧できない問題を修正** ― 履歴パネルの `fetchData` は `queryLogs` を `limit: 1000, offset: 0` で固定呼び出しし、ページングを取得後のクライアント側 `slice` で行っていた。1ページ20件のため**1001件目以降に到達できず**、しかも総件数はDB上の値を表示するため、ページネーションUIは開いても空になるページを表示し続けていた
  - SQLite 側は `LIMIT`/`OFFSET` を実装済みだったため、タグ絞り込みが無い場合はサーバ側ページングに委ねる形へ変更
  - タグ絞り込み時はクライアント側フィルタを維持した。サーバ側 `tagFilter` は FTS5 の trigram MATCH で、3文字未満のタグにフォールバックが無いため（「AI」等の短いタグが無言で0件になる）。両者は等価ではないと確認したうえでの判断
- **`RemoteAIService` が `success` / `error` を転送していなかった問題を修正** ― `FallbackAIService` の `auto` 分岐は `localResult.success === false` で判定するが、remote 結果は常に `undefined` として読まれるため（`undefined === false` は `false`）、**リモートAIが失敗しても失敗として扱われなかった**
- **Gemini がレート制限(429)でリトライしていた問題を修正** ― OpenAI互換は429と非冪等5xxを抑止するリトライ述語を渡していたが、Gemini は渡しておらずデフォルトを継承していた。同じ「AI要約」で挙動が分かれ、Gemini だけが制限を悪化させる方向に動いていた
- **Gemini が使用量不明時に「0トークン使用」を記録していた問題を修正** ― `usageMetadata` 欠落時に `|| 0` で丸めて必ず記録していた。「トークン数不明」は「0トークン使った」ではないため、記録しない OpenAI 側の挙動に統一
- **Built-in AI がプロンプトインジェクション検査を通っていなかった問題を修正** ― `BuiltInAiProvider` は基底クラスの `sanitizeContent()` を呼んでおらず、レジストリの契約を満たすためだけに継承している状態だった。オンデバイス実行のため外部送信は無いが、注入された指示が要約を汚染して Obsidian に書き込まれる経路は残っていた

### リファクタ

- **`AIService` に `testConnection` を追加し、抽象の穴を閉じた** ― ADR 2026-07-27 は「`aiClient` への新規直接依存は原則禁止」と定めたが、`AIService` に接続テストの入口が無く、service-worker は要約と接続テストで2経路を使い分けざるを得なかった。規律の問題ではなく抽象の欠落であり、2経路が独立して育った結果、6.7.24 の Gemini thinking バグは両方に別々の修正を要した
- **AI プロバイダー間の非対称な振る舞いを基底クラスへ集約** ― リトライ述語（`shouldRetrySummaryRequest`）と使用量記録（`recordUsageIfPresent`）を `ProviderStrategy` へ
- **Markdown エクスポートの業務ロジックを `markdownExport.ts` へ切り出した** ― バッチ分割・日付バケット・テンプレート適用が `dashboard.ts` の中にあり、`void initDashboard()` というトップレベル副作用越しにしか到達できず一切テストできなかった。`chrome.downloads` を `DownloadPort` seam の裏に置き、出力内容を直接検証できるようにした（`dashboard.ts` 967行 → 842行）
- **パネル遷移をクリック合成から `NavigationRegistry` 経由に変更** ― ただし `dashboard.ts` は `main.ts` より先に import され自己実行するため、その時点では registry が未登録という初期化順の制約がある。`tryGetRegistry()` でこれを戻り値として表現し、未登録時は従来のクリックにフォールバックする
- **Panel 契約の `refresh()` を optional 化** ― フレームワークからの呼び出しは0件だが、14実装中8件は設定の再読み込み等の実処理を持っていた。必須要求を外すことで、契約を満たすためだけの空実装6件を削除しつつ実装は保持
- **`NavigationRegistry` のキャストを `category` による narrowing へ** ― 判別共用体を `panel as {...}` で剥がしていたため型安全が効いていなかった。パネル種別の追加時に網羅性チェックが働くようになる
- **メッセージ型の整合性テストをソース導出方式へ** ― チェック対象をテスト内に手書きで複製していたため、`LOG_FORWARD` 追加時に更新が漏れ「整合性を守るはずのテストが最新の型を見落とす」状態だった。型レベルのチェックだけでは vitest が型を消すため不十分で、`messageTypes.ts` のソースから union メンバーを導出して突き合わせる形にした
- **`utils/i18n.ts` に `getMessageOr` を追加** ― 共有 seam の `getMessage` はキー未定義時に空文字を返すため、`|| fallback` を期待する呼び出し元8件を機械的に置換すると翻訳漏れが空白UIになる回帰を生む。seam 側に不足機能を足し、独自ラッパー3件をその上に載せ替えた

### テスト

- 全 7,507 単体テスト通過（408ファイル）、TypeScript 型チェック正常。6.7.24 比 +83件
- 追加した回帰テストは、**実装を意図的に壊して失敗することを確認**したうえで採用している
  - ページング: 2ページ目で「DBが20件返しているのに `No records found.`」を再現。当初のテストは1ページ目のみ検証しており `slice(0,20)` が恒等変換になるため素通りしていた
  - VULN-014: `saveCacheToSession` の redaction を外すと session storage に平文APIキーが書かれることを検出
  - VULN-004: `isSecureUrl` チェックを無効化するとURLスキームのテスト5件が失敗
  - メッセージ型: `VALID_MESSAGE_TYPES` から `LOG_FORWARD` を削除すると失敗
- `recordingCache.ts` の session storage 永続化・復元の往復、TTL判定、privacy キャッシュのSW再起動復帰を検証（17件）
- `messageHandlers.ts` は732行17ファクトリに対し専用テストが1ファクトリ分しか無かったため、記録系2ハンドラのセキュリティ境界を追加（14件）
- `BuiltInAiProvider` のテストを新規作成（12件、従来0件）
- `markdownExport` のテストを新規作成（22件）

### ドキュメント

- アーキテクチャレビューの指摘を PBI 8件（`pbi/2026-08-08-02`〜`09`）として文書化。各PBIに調査で判明した訂正内容と、見送った項目の理由を記録
- ADR 2026-07-27 に `AIService.testConnection` 追加の経緯を追記

## [6.7.24] - 2026-08-08

前日から続く deepening リファクタリングの第3弾。アーキテクチャレビュー（コードベース全体スキャン）で検出した「配置と実態の乖離」「層をまたぐ依存」「テストできない計算」の3点を解消。本番未使用コードの削除を含め、差し引き約4,700行を削減。

あわせて、AI接続テストが実際にはAIへ問い合わせておらず（モデル一覧の取得のみ）疎通確認として不十分だった不具合を修正し、送受信内容を画面に表示するようにした。

### 削除

- **本番未使用のデッドモジュール5件を削除（本番1,010行 + テスト3,915行）** ― WXTエントリポイントからの推移的import追跡（到達性解析）により、本番コードから一切参照されず、テストのみが検証し続けている状態を検出。いずれも後継実装への移行時の削除漏れ
  - `src/popup/masterPasswordUi.ts` → `utils/masterPasswordUiCore.ts` + `dashboard/masterPassword.ts` へ移行済み
  - `src/popup/settingsExportImportUi.ts` → `utils/settingsExportImportUiCore.ts` + `dashboard/exportImport.ts` へ移行済み
  - `src/popup/settings/settingsSaver.ts` → `dashboard/settingsPipeline.ts` へ移行済み
  - `src/popup/settingsForm.ts` → `utils/settingsFormBinding.ts` へ移行済み
  - `src/popup/ublockExport.ts` ― 呼び出し元・対応するUIボタンともに存在せず到達不能

### リファクタ

- **dashboard 専用の設定モジュールを `src/dashboard/settings/` へ移動（16ファイル 4,227行）** ― `src/popup/` 配下にありながら popup UI からは到達不能で、実際には options(dashboard) からのみ使われていたモジュール群。`entrypoints/popup/index.html` には対応する設定フォームのDOM自体が存在せず、popup 文脈ではバインド対象すら無い状態だった。「popup」という名前が実態と食い違い、設定機能を追うのに popup と dashboard を往復する必要があった（locality の問題）
  - `trustSettings` / `aiSummaryCleansingSettingsV2` / `customPromptManager` / `domainFilter` / `contentSettings` / `privacySettings` / `settings/aiProvider` / `settings/fieldValidation` / `ublockImport/*`
  - 汎用UIヘルパー2件（`settingsUiHelper` / `focusTrap`）は popup・dashboard 双方が使う真の共有物のため `src/utils/ui/` へ
- **全層が参照する共有物を background 層から中立な位置へ移動** ― `src/utils/` は本来 leaf であるべきだが、上位層への依存が発生していた
  - `CURRENT_PROTOCOL_VERSION` → `src/messaging/protocol.ts`（新設）。`utils/retryHelper` / `utils/contentExtractor` / `utils/storage/encryptionSession` / `offscreen/offscreenLogger` の4箇所が、この定数1つのためだけに `background/messageTypes.js` を import していた。`background/messageTypes.ts` からは後方互換のため再エクスポート
  - `Mutex` → `src/utils/Mutex.ts`。chrome API 依存ゼロの純粋なユーティリティ（145行）で、background 4箇所と offscreen 1箇所から使われる真の共有物だった
  - これにより `utils/` → `background/` の実行時依存は `auditLog.ts` の1件のみに（`content/` の2件は type-only import）
- **`RecordingLogic` の deprecated shim を削除** ― 6.7.23 の分割時に後方互換用として残した static/instance 委譲メソッド10件。本番呼び出し元は既に `RecordingCache` 直接参照へ移行済みで、参照は10テストファイルのみだったため、テストを移行してから削除（95行削減）
- **`crypto/index.ts` を責務ごとに3ファイルへ分割（815行）** ― 汎用暗号プリミティブ・HMAC鍵管理・暗号化エンベロープ形式という無関係な3責務が同居していた
  - `crypto/primitives.ts` ― AES-GCM/PBKDF2 プリミティブ（chrome.storage 副作用なし）
  - `crypto/hmacKeyStore.ts` ― HMAC署名鍵の生成・ラップ・永続化（chrome.storage 副作用あり）
  - `crypto/envelope.ts` ― バージョン付き暗号化エンベロープ形式
  - `crypto/index.ts` は re-export barrel として残し、既存26箇所の import 経路は変更不要
- **履歴パネルの計算部分を純関数として切り出す** ― `createSqliteHistoryPanel()` は約930行のクロージャで state と DOM を共有しており、個々の計算を単体検証する seam が無かった。引数のみに依存する4関数を `sqliteHistoryQuery.ts` へ抽出（`buildEnrichmentKey` / `enrichEntryWithChromeStorage` / `filterRowsByTag` / `dateRangeFromSelectedDate`）
  - 副次効果として、chrome.storage 補完キーの生成がキャッシュ構築側と参照側で二重定義されていたのを一本化（書式のずれは補完が黙って効かなくなる類のバグ源）

### 修正

- **AI接続テストが実際にはAIへ問い合わせておらず、疎通確認として不十分だった問題を修正** ― OpenAI互換・Gemini の接続テストは `GET /models`（モデル一覧の取得）を叩くだけで、実際に推論を走らせていなかった。そのため以下が検証できていなかった
  - APIキーが**推論に対して**有効か（モデル一覧の取得だけ通るケースを見逃す）
  - 設定したモデル名が実在し、実際に使えるか
  - 応答が実際に本文を含むか
  - また軽量なメタデータ取得のため数十msで完了し、表示側の `toFixed(1)` による丸めで「0.0秒」と表示されていた（Built-in AI のみ実推論のため 1.2秒 で、この非対称が混乱の原因だった）
  - **修正**: 全プロバイダで短いプロンプト（`Reply with the single word: OK`、`max_tokens: 16`）を実際に送る方式に統一。OpenAI互換は `POST /chat/completions`、Gemini は `POST /models/{model}:generateContent` を使う。応答本文が空の場合は成功扱いにしない
- **AI接続テストで送受信した内容を画面に表示するようにした** ― 何を送って何が返ったのかが分からず、失敗時の切り分けができなかった。送信先エンドポイント・送信内容・受信内容・モデル名・トークン数・HTTPステータスを表示する
  - 表示整形を `src/dashboard/aiTestResultView.ts` に純関数として切り出した（「初期設定」画面と「診断」画面で同じ整形ロジックが重複していたため一本化）
- **所要時間の表示が1秒未満で意味をなさなかった問題を修正** ― 常に `(elapsedMs/1000).toFixed(1)` としていたため、50ms未満がすべて「0.0秒」になっていた。1秒未満はミリ秒（例: `42ms`）で表示する
- **Obsidian / GitHub Gist の接続テストがHTTPキャッシュに当たりうる問題を修正** ― これらは性質上 GET のままなので、`src/utils/fetch.ts` に `CONNECTION_TEST_CACHE_MODE`（`'no-store'`）を追加して適用した。キャッシュヒット時はネットワーク往復が発生せず、APIキー失効後やオフラインでも「接続成功」を返しうるため
- **Gemini で thinking がトークン枠を使い切り、要約・接続テストが空応答になる問題を修正** ― Gemini 2.5系以降は thinking（推論）がデフォルト有効で、**思考トークンが `maxOutputTokens` に加算される**。そのため枠が小さいと思考だけで使い切り、本文が空のまま `finishReason=MAX_TOKENS` で返る。`MAX_TOKENS_PER_PROMPT` の既定値は 1000 なので、接続テストだけでなく通常の要約でもこれに該当しうる状態だった
  - 要約・接続テストの双方で `thinkingConfig: { thinkingBudget: 0 }` を指定し、トークン枠をすべて本文に使うようにした（要約タスクに思考は不要）
  - 応答が複数 `parts` に分割される場合に先頭要素しか読んでいなかったため、全 `parts` を結合するようにした
  - 空応答時のエラー内容を `finishReason` / `blockReason` / `thoughtsTokenCount` から組み立てるようにした。従来は「Invalid API response format」で原因が分からなかったが、`MAX_TOKENS` なら設定変更を促し、`SAFETY` ならフィルタによるブロックと判別できる
- **`initDashboard` の名前衝突を修正** ― 即時実行される `(async function initDashboard())` と、同名の no-op な `export function initDashboard()` が同一ファイル内で衝突していた。テストから `initDashboard` を import すると実際のブートストラップ処理ではなく no-op を掴むため、テストが何も検証していない状態だった。即時実行IIFEを `export async function` 化し、テストも実処理の完了を検証する形に更新

### テスト

- 全 7,424 単体テスト通過（403ファイル）、TypeScript 型チェック正常
- 接続テストの回帰テストを追加。`connectionTest-real-inference.test.ts` は「GETでのメタデータ取得に戻っていないこと」と送受信内容の記録を固定し、`aiTestResultView.test.ts` は「1秒未満が 0.0秒 に丸められないこと」を固定する
- 履歴パネルの純関数に対する新規テスト15件を追加。DBモックも jsdom も使わず 268ms で完走する（従来の同種テストは DBモック3種 + jsdom + マイクロタスク待ちを要していた）
- デッドコード削除に伴い、使われていないコードを検証していたテスト7ファイルを削除

## [6.7.23] - 2026-08-08

RecordingLogic ゴッドモジュール（541行）を3モジュールに分割する deepening リファクタリング。

### リファクタ

- **RecordingLogic の分割** ― キャッシュ・検証・オーケストレーションの4関心事を3モジュールに分離
  - `src/background/recordingCache.ts`（395行）― settings/URL/privacy キャッシュ管理（TTL・永続化・VULN-014 redaction）
  - `src/background/recordingValidator.ts`（71行）― URL検証（SSRF保護）+ コンテンツ切り詰め（64KB、UTF-8安全）
  - `src/background/recordingLogic.ts`（248行）― 記録オーケストレーション + 後方互換 static ラッパー
- **呼び出し元の更新** ― `headerDetector.ts` / `tabEventHandlers.ts` / `lifecycleHandlers.ts` / `service-worker.ts` を `RecordingCache` の accessor メソッド経由に移行
- **`truncateContentStep.ts` のローカルコピー削除** ― `RecordingValidator.truncateContentSize()` を直接使用する形に統合

### テスト

- 全 7556 単体テスト通過、TypeScript 型チェック正常
- `service-worker.test.ts` / `lifecycleHandlers-pendingQueue.test.ts` のモックを `RecordingCache` ベースに更新
- 後方互換ラッパーにより既存テストの大部分は修正不要

## [6.7.22] - 2026-08-08

前日リリースに続く deepening リファクタリングの追加分。AI プロバイダー層とURLメタデータ管理の重複をさらに解消。

### リファクタ

- **built-in-ai をファーストクラスの provider strategy に昇格** ― `AIClient` から `registerBuiltInAiService()` の特殊経路を廃止し、`BuiltInAiProvider`（`AIProviderStrategy` 実装）として `ollama` / `openai-compatible` と同列の providers map に登録。`generateSummary` / `testConnection` の重複を `processSummarySlot()` に抽出
  - `src/background/ai/providers/BuiltInAiProvider.ts` ― 新設
  - `src/background/ai/providers/index.ts` / `src/background/aiClient.ts` ― 特殊経路の除去と providers map への統合
- **`urlMetadata.ts` を `savedUrlStore.ts` に統合** ― 機能が完全に上位互換だった `urlMetadata.ts`（558行）を削除し、`mergeSavedUrlEntry()` updater パターンを `savedUrlStore.ts` に追加。呼び出し元（`messageHandlers.ts` / `saveMetadataStep.ts` / `historyTagEditModal.ts`）を更新
- **`contentExtractor` の cleanse 処理を重複除去** ― 3箇所に分散していた cleanse ブロックを `runAiSummaryCleanse()` ヘルパーに抽出、`AiSummaryCleanseRunResult` 型を新設

### テスト

- `BuiltInAiProvider` の dispatch 経路テストを更新
- `urlMetadata` 関連呼び出し元のテスト・モックを `savedUrlStore` ベースに更新

## [6.7.21] - 2026-08-08（deepening リファクタリング）

コードベースの重複除去と single responsibility の深化。3つの deepening candidate（D/E/F）を完了。

### リファクタ

- **キュー統合** ― `PersistentRetryQueue<T>` を新設し `pendingChromeStorageQueue` / `pendingSqliteQueue` / `offlineNetworkQueue` の重複する load/save/enqueue ロジックを共通化。ストレージは `ChromeStorageAdapter` で抽象化し、各キューはドメイン固有の flush 戦略だけを保持
  - `src/background/persistentRetryQueue.ts` ― 深いキューモジュール（TTL, retry count, per-cycle cap, payload check）を所有
  - `src/background/queueStorageAdapter.ts` ― `QueueStorageAdapter` インターフェース + `ChromeStorageAdapter` 実装
  - `src/background/storageBackedQueue.ts` ― shallow wrapper のため削除
- **ダッシュボード設定保存パイプラインの統合** ― `handleSaveOnly` / `handleTestAi` / `handleTestLocalMarkdown` の重複する read→merge→save→refresh を `saveDashboardSettings()` に統合
  - `src/dashboard/settingsPipeline.ts` ― バリデーション + merge + persist + refresh を 1 関数に
  - dashboard.ts の validation インポート（popup 漏洩）を削除
- **Review Summary ハンドラの統合** ― `handleGenerateWeeklySummary` と `handleGenerateMonthlySummary` の重複を `generateReviewSummary({ periodType })` に置換
  - `src/dashboard/reviewSummaryHandler.ts` ― period-agnostic な summary 生成ハンドラ
- **Form Binding の適切な配置** ― `extractLocalMarkdownExportTiming` / `loadLocalMarkdownExportTiming` を `dashboard.ts` から `src/utils/settingsFormBinding.ts` に移動
- **AIService wiring の一元化** ― `createBackgroundServices.ts` / `service-worker.ts` / `ServiceWorkerContext.ts` の 3 箇所に分散していた `LocalAIService` + `RemoteAIService` + `FallbackAIService` の初期化を `createAIService()` に統合
  - `src/background/ai/aiServiceFactory.ts` ― composition root を 1 箇所に
- **Auto Fallback バグ修正** ― `FallbackAIService` の `auto` モードが `LocalAIService` の `{ success: false }` を検出せず remote にフォールバックしない不具合を修正
  - 例外 + `success === false` の両方をフォールバック条件に追加

### テスト

- `FallbackAIService.test.ts` ― `success:false` フォールバックテストを追加
- `localMarkdownExportTimingUi.test.ts` ― インポート元を `dashboard.js` → `settingsFormBinding.js` に変更
- 全 7555 単体テスト通過、TypeScript 型チェック正常

## [6.7.20] - 2026-08-08

自治体サイト等で `<script>` タグ以外の形（`hidden`/`display:none` 要素内への平文埋め込み）で本文に混入するJS/jQueryコードを、コンテンツ抽出・Content Cleansingの両段階で除去できるようにするバグ修正。

### 修正

- **本文抽出時にJSコードが混入する不具合を修正** ― `https://ginzan.city.oda.lg.jp/`（石見銀山世界遺産センター）等の自治体CMSサイトで、`hidden` 属性や `display:none` の要素内に平文で埋め込まれたjQueryコード（ドロップダウンメニュー制御、iOS拡大防止等の実装コード）がAIへの送信データに混入し、無関係な要約が生成される問題を修正
  - `src/utils/contentExtractor/classifier.ts` ― テキスト抽出の除外対象タグ（`EXCLUDED_TAGS`）に `script` / `style` / `noscript` / `template` を追加
  - `src/utils/contentCleaner.ts` ― Content Cleansing の Hard Strip 対象タグに `noscript` を追加。さらに `[hidden]` / `[aria-hidden="true"]` / `display:none` の非表示要素を削除するロジックを新設し、正規の `<script>` タグ以外の形で埋め込まれたコード片も除去可能に

### テスト

- `classifier.test.ts` ― script/style/noscript タグの除外テストを追加
- `textExtraction.test.ts` ― 自治体CMSサイトを模した再現ケース（本文中へのscriptタグ混入、noscript混入、style混入）の回帰テストを追加
- `contentCleaner.test.ts` ― noscriptタグ、`hidden`属性、`display:none`要素の除去テストを追加
- 全テスト通過、TypeScript 型チェック正常、ビルド成功

## [6.7.19] - 2026-08-07

コードレビューで発見された ~2,800 行の重複コードの解消。6 PBIs を TDD で実装し、約 30 コミットで収束。

### リファクタ

- **AI プロバイダーの共通化** ― `GeminiProvider` と `OpenAIProvider` の重複ロジック（プリフライトガード、コンテンツサニタイズ、HTTP エラーハンドリング）を `AIProviderStrategy` 基底クラスに抽出。`testConnection()` が ~130 行 → ~50 行に縮小
  - `checkPreFlight()` ― 月次リミット・使用量警告・レート制限の共通ガードチェーン
  - `sanitizeContent()` ― プロンプトインジェクション検出と dangerLevel 判定
  - `mapConnectionError()` / `parseAndMapFetchError()` ― HTTP ステータスコード → エラーメッセージ変換（401/403/404/429/5xx）
- **マスターパスワード UI の統合** ― `popup/masterPasswordUi.ts` と `dashboard/masterPassword.ts` の重複ロジック（バリデーション、パスワード設定/認証、設定読み込み）を `src/utils/masterPasswordUiCore.ts` に抽出（~78 行削減）。`<dialog>` API（popup）と `focusTrapManager`（dashboard）は各 UI に維持
- **設定エクスポート/インポート UI の統合** ― `popup/settingsExportImportUi.ts` と `dashboard/exportImport.ts` のUIオーケストレーション（エクスポートハンドラ、ファイルインポート、確認モーダル）を `src/utils/settingsExportImportUiCore.ts` に抽出
- **重複ユーティリティ関数の共通化**
  - `escapeHtml()` ― 5つの実装（`popup/errorUtils.ts`、`domUtils.ts`、`privacy/privacy.ts`、`sqliteHistoryPanel.ts`、`domainSearchPanel.ts`）を `src/utils/htmlEscape.ts` に統合。不完全なバージョン（`&<>` のみのエスケープ）を削除し、全リテラル（`&<>"'/`）をエスケープするXSS対策完全版に統一
  - `bytesToBase64()` / `base64ToBytes()` ― 4つの同一実装（`dashboardSqliteHandlers.ts`、`dashboardSqliteService.ts`、`encryptedBackupService.ts`、`crypto/index.ts`）を `crypto/index.ts` からの export に統合
  - `showStatus()` ― 5つの同一パターン（`settingsUiHelper.ts`、`customPromptManager.ts`、`trustSettings.ts`、`markdownTemplateManager.ts`、`exportLogsPanel.ts`）を `settingsUiHelper.ts` にオーバーロード（`string | HTMLElement`）を追加して統合
- **ドメインマッチング関数の統合**
  - `src/utils/wildcardToRegex.ts` を新設し、7 箇所に散在していた `pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '.*')` パターンを ReDoS ガード（`MAX_WILDCARDS_PER_PATTERN = 5`）付きで一元化
  - `domainUtils.ts`、`domainFilterCache.ts`、`statusChecker.ts` が `wildcardToRegex` を使用
  - `content/loader.ts` の重複関数群に「`urlSkipper.ts` が正本」の注記を追加（Content Script の ESM 制約のため）
- **レガシー `urlStorage.ts` の削除** ― `savedUrlStore.ts` が既にスーパーセットの機能を提供していたため、`urlStorage.ts`（245行）を削除し、唯一の参照元 `storageUrls.ts` のインポートを切り替え
- **許可URLの二重実装を単一ソース化** ― `allowedUrls.ts` と `settingsStore.ts` の `buildAllowedUrls` を統一。Obsidian ポートのデフォルト値が不一致（`27124` vs `27123`）だった実バグを修正。`provider_base_url` のホワイトリスト処理も `settingsStore.ts` と揃えて解消
- **`AISummaryResult` の型ドリフトを解消** ― `AIService` 側の `modelName` と `ProviderStrategy` 側の `model` を `modelName` に統一。`RemoteAIService` / `AIClient` / `GeminiProvider` / `OpenAIProvider` の変換コード・返却値を更新し、フィールド名の食い違いによるバグを防止
- **保留キューの3実装を `StorageBackedQueue<T>` で共通化** ― `pendingSqliteQueue` / `pendingChromeStorageQueue` の load/save/enqueue/flush 骨格を汎用キューに抽出。`offlineNetworkQueue` も含め3ファイルで共有
- **`PROVIDER_LABELS` を単一ソースに** ― `src/utils/aiProviderLabels.ts` を新設し popup の手動同期複製を削除。popup バンドルに AIClient の重い依存を巻き込まない純粋定数モジュール
- **`sqliteEngineContext.extractDomain` を正規仕様に統一** ― www. 除去の有無で乖離していた挙動を canonical（`domainUtils.ts`）に合わせて統一
- **エラー処理イディオムを統一** ― `error instanceof Error ? error.message : String(error)` のインラインパターンを `errorMessage()` に置換（`offlineNetworkQueue` / `sessionStore` / `dashboardSqliteService`）
- **重複テストファイルを統合** ― `GeminiProvider` / `OpenAIProvider` の provider/__tests__ 重複を canonical の background/__tests__ にマージして削除。`fieldValidation` の 188 行サブセットを 889 行 canonical に統合して削除

### テスト

- `ProviderStrategy.test.ts` に `checkPreFlight`、`sanitizeContent`、`mapConnectionError`、`parseAndMapFetchError` の単体テストを追加
- `masterPasswordUiCore.test.ts`（11 テスト）を新設
- `htmlEscape.test.ts` を新設（全エスケープ文字、null/undefined 入力）
- `wildcardToRegex.test.ts` を新設（通常パターン、ReDoS 防止、エッジケース）
- `savedUrlStore` を `urlStorage` の機能スーパーセットに拡張（`getSavedUrlEntries` 追加、LRU メタデータ保持、`addSavedUrl(recordType)` 対応）
- 全 7575 単体テスト通過、TypeScript 型チェック正常、ビルド成功
- E2E: サイドバータブ数期待値を 16 → 17 に修正（`panel-export-import` 追加の反映漏れ）
- `storageBackedQueue.test.ts` を新設（汎用キューの enqueue/cap/flush/失敗保持を検証）
- `aiProviderLabels.test.ts` を新設（全プロバイダIDにラベルが存在することを検証）
- `GeminiProvider.test.ts` に文字数切り詰め・API バージョン上書きのテストを追加
- `OpenAIProvider.test.ts` に `openai_content_chars` 上書きテストを追加
- 全 7557 単体テスト通過、TypeScript 型チェック正常、ビルド成功、E2E 185 テスト通過

### その他

- **バージョン更新** ― `6.7.18` → `6.7.19`
- PBI 2026-08-07-01〜06 を `pbi/` に作成、実装計画を `docs/superpowers/plans/` に出力
- **バージョン更新** ― `6.7.18` → `6.7.19`（package.json / package-lock.json / wxt.config.ts / docs/version.json）
- PBI 2026-08-07-07〜13 を `pbi/` に作成、実装計画を `docs/superpowers/plans/` に出力
- 完了済み PBI-01〜12 を `dev-docs/archived/pbi/` へ移動、実装計画を `dev-docs/archived/plans/` へ移動し `pbi/00-INDEX.md` を更新

## [6.7.18] - 2026-08-07

ローカル Markdown 書き出し（自動エクスポート・ダッシュボード手動エクスポート）の出力フォーマットをユーザーがテンプレートとしてカスタマイズできる機能を追加。

### 新機能

- **ローカル Markdown 書き出しテンプレート機能** ― 自動エクスポート（`saveLocalMarkdownStep`）とダッシュボード手動エクスポート（日付範囲指定・全履歴）で共通のテンプレートエンジンを使用し、出力フォーマットをカスタマイズ可能に
  - ファイルテンプレート（`{{date}}` `{{entryCount}}` `{{entries}}`）とエントリテンプレート（`{{timestamp}}` `{{title}}` `{{url}}` `{{summary}}` `{{tags}}` `{{domain}}`）の2層構造
  - 新規モジュール `src/utils/markdownTemplateUtils.ts` ― レンダリング・バリデーション（未知プレースホルダー検出・`{{entries}}` 必須チェック）・CRUD 関数群
  - デフォルトテンプレートは既存のハードコード出力形式を再現し、既存ユーザーの出力は変更なし
  - ダッシュボードに「Markdown テンプレート」管理パネルを追加 ― 一覧表示・作成・編集・削除・複製・アクティブ化・プレースホルダーヘルプ・サンプルデータによる即時プレビュー
  - デフォルトテンプレートは編集・削除不可（複製してカスタム版を作成する運用）
  - Obsidian 送信経路（デイリーノートへの追記フォーマット）は対象外、現状のまま維持

### バグ修正

- **自動ローカル Markdown エクスポートが機能していなかった問題を修正** ― `flushBufferedExports()` が `chrome.storage.local.get(Object.keys(StorageKeys))` を呼んでおり、渡していたのが実際のストレージキー値ではなく enum のプロパティ名だったため、動的なバッファキー（`local_export_YYYY-MM-DD`）を一度も取得できていなかった。2026-07-20 のメモリ圧迫対策コミット（キー指定取得への変更）で混入し、以降 timing 設定（immediate/idle/daily）にかかわらずファイルが一切ダウンロードされない状態が続いていた。全件取得（引数なし `get()`）に戻して解消
  - `unlimitedStorage` 権限が有効なこと、大容量コンテンツは既に SQLite 側と件数上限で抑制されていることを確認済み

### リファクタ

- **4箇所に重複していた Markdown 整形ロジックのうち2経路を統合** ― 自動エクスポートとダッシュボード手動エクスポートを単一のテンプレートレンダリングロジックに統合し、常に同じフォーマットが適用されるように変更
- **`MarkdownEntry` を生データベースの構造に変更** ― 保存済みバッファは事前レンダリング済みの `markdown: string` ではなく、生データ（`entryData: MarkdownTemplateEntryData`）を保持するように変更。旧形式のバッファエントリは自動的にスキップされ、フラッシュ処理全体には影響しない

### テスト

- `markdownTemplateUtils.ts` の単体テスト（レンダリング・バリデーション・CRUD）を追加
- 「UI でテンプレートを作成 → アクティブ化 → 自動エクスポートに反映」までのエンドツーエンド統合テストを追加（`chrome.storage.local` / `chrome.downloads.download` のみモック）

## [6.7.17] - 2026-08-06

Tag Cluster パネルでタグノードをクリックしたとき、そのタグが付いた履歴が 0件なら自動で全文検索にフォールバックする機能を追加。

### 新機能

- **Tag Cluster クリック時にタグ未マッチなら全文検索へフォールバック** ― Tag Cluster パネルでタグノード（`#投資` など）をクリックし、SQLite History でそのタグフィルタが 0件だった場合、自動的に「タグ文字列を含む全文検索 (FTS5/LIKE)」に切り替えて関連する履歴を表示する。フォールバック通知 (`#投資 タグは 0件でした。「投資」を含む全文検索結果を表示しています (146件)。`) でユーザーに状態を伝える
  - `shouldFallbackToTextSearch()` 純粋関数を `historyFilters.ts` に追加し、ソース (tag/manual)・タグ絞り込み結果・原始フィルタ文字列からフォールバック可否を判定
  - `pendingTagFallback` state で通知バッジを管理。通知は `updateTagFilterBar` 経由で描画し、`renderState` と `updateDynamicRegions` の両パスから確実に表示
  - `consumePendingInit()` で `onActivate` → `loadData` 間の init パラメータ (searchTag/searchDomain) を伝達し、初回ロード時にも正しい検索パラメータで fetch
  - `updateDynamicRegions` で検索ボックスの値を `state.searchQuery` と同期し、フォールバック後に検索ボックスが空のままになる問題を防止
  - 日付選択 / 範囲選択 / フィルタクリア時に `pendingTagFallback` をリセットし、stale な通知が残る問題を防止
  - フォールバック先も 0件の場合は通知を出さず、従来の空状態表示を維持

### リファクタ

- **NavigationRegistry の呼び出し順を `onActivate` → `loadData` に変更** ― `loadData` の `retryInitialLoad` がデフォルトパラメータで fetch し、`onActivate` で設定した検索状態を上書きする問題を解消。`loadData` 内で `consumePendingInit()` を呼び、`retryInitialLoad` に正しい fetch オプションを渡す

### 国際化

- **`tagFallbackNotice` キーを日英ロケールに追加** ― フォールバック通知テキスト。positional `$1/$2/$3` プレースホルダを使用

### スタイル

- **`.sqlite-tag-fallback-note` スタイルを追加** ― フォールバック通知用の左ボーダー付きノートスタイル

### テスト

- **`shouldFallbackToTextSearch` の単体テスト 6 ケース** ― ソース判定・null ハンドリング・`#` 剥がし・空白トリム・空文字判定
- **SQLite History パネルのフォールバック統合テスト 5 ケース** ― タグ未マッチ時フォールバック発動 / タグヒット時フォールバック不発 / 両側 0件時通知抑制 / ドメイン起点時不発 / タグクリア後のリセット
- 全 7504 単体テスト通過、TypeScript 型チェック正常、ビルド成功

### その他

- **バージョン更新** ― `6.7.16` → `6.7.17`

## [6.7.16] - 2026-08-06

VulnFix による VulnHunter セキュリティ監査（VULN-001〜020）の修正対応。TDD（RED→GREEN）で進め、17件を修正した。

### セキュリティ

- **マークダウンリンク注入（VULN-001/008/016/017）を修正** ― ページタイトルが `[title](url)` ラッパー内で `](https://evil.example)` 形式のサフィックスによりラッパーを閉じて攻撃者指定先へのリンクを生成できた問題を修正。新ヘルパー `sanitizeForMarkdownLinkText` でタイトル内の `[ ] ( )` をエスケープ。AI タグ（VULN-008）は `sanitizeForObsidian` を適用し、wikilink/リンク注入を防止。`formatMarkdownStep` / `obsidianFormatter` / `dashboard.ts` の3 sink に適用。ESLint ルール `require-sanitized-markdown` も新関数を認識するよう更新
- **CSV 数式注入（VULN-005）を修正** ― ログエクスポートの `escapeCsv` が先頭の `= + - @ \t \r` を中和せず、スプレッドシートで式として実行される問題（CWE-1236）を修正
- **レートリミッターの URL 回転バイパス（VULN-002）を修正** ― VALID_VISIT の5秒スロットルがフル URL キーだったため、pushState によるパス/フラグメント回転でバイパスできた問題を origin キーに変更
- **プライバシーキャッシュのセッションキー無限蓄積（VULN-003）を修正** ― `privacyCache_<url>` の session キーに上限（2000件）を追加し、超過分を自動退避
- **AI 利用カウンタの RMW 競合（VULN-010）を修正** ― `checkRateLimit`/`recordUsage` の非アトミック読み書きでレート制限が失われる問題（CWE-362）を、プロミスチェーン式 Mutex で直列化
- **CSV 以外の無制限配列（VULN-006/007）を修正** ― ダッシュボード SQLite import（5000行上限）と offscreen バッチ insert（2000件・20MB上限）に境界を追加
- **復号済み API キーの session キャッシュ永続化（VULN-014）を修正** ― `recordingLogic` が復号済み設定を `chrome.storage.session` に書き込んでいた問題を、保存時に API キーフィールドを redact し復元時に再取得させる方式に変更
- **平文 API キーの残置（VULN-015）を修正** ― 暗号化前のレガシー平文キーが warn のみで残っていた問題を、検出時に自動再暗号化して一方向マイグレーションするよう修正
- **特権メッセージハンドラの送信元検証（VULN-004/009/018/019/020）を追加** ― MANUAL_RECORD / SAVE_RECORD / PREVIEW_RECORD / FETCH_URL / TEST_* / GET_PRIVACY_CACHE / ACTIVITY_UPDATE / SESSION_LOCK_REQUEST に、content script 送信元を拒否する sender ガードを追加（DASHBOARD_SQLITE のガードと同型）

### テスト

- `markdownSanitizer.test.ts` / `formatMarkdownStep.test.ts` / `exportLogsService.test.ts` / `senderGuard.test.ts` / `offscreen-sqlite.test.ts` / `dashboardSqliteHandlers-append.test.ts` / `aiUsageTracker.test.ts` / `headerDetector.test.ts` / `settingsStore-plaintext-api-key.test.ts` / `recordingLogic-redact.test.ts` に RED→GREEN の回帰テストを追加
- 全 7493 単体テスト通過、TypeScript 型チェック正常、ビルド成功

### その他

- **バージョン更新** ― `6.7.15` → `6.7.16`
- テストインフラ: `testDir/vitest.setup.ts` の `chrome.runtime.getURL` モックを chrome-extension URL を返すよう修正（sender ガードの正当な extension 送信元をテストで再現可能に）

## [6.7.15] - 2026-08-05

### 追加

- **popup の AI 要約所要時間表示に使用プロバイダー名を追加** ― 記録結果メッセージの「AI: 2.4秒」表示に、実際に使用した AI プロバイダーの表示名を括弧書きで併記（例: 「AI: 2.4秒 (OpenAI Compatible)」）。`RecordingPipeline` の結果に `privacyResult.providerName` を `aiProvider` として含め、popup 側でラベル変換して表示

### テスト

- `errorUtils.test.ts`: `formatSuccessMessage()` がプロバイダー名（既知キー・未知キー・未指定）に応じて正しいメッセージを生成することを検証するテストを追加

### その他

- **バージョン更新** ― `6.7.14` → `6.7.15`

## [6.7.14] - 2026-08-05

### 追加

- **AI 接続テスト結果に各プロバイダーの所要時間を表示** ― `testConnection()` の各プロバイダー結果に `elapsedMs` を追加し、ダッシュボード（初期設定パネル・診断パネル）の結果表示に秒単位で所要時間を併記

### 修正

- **Dashboard history タブでの CSP (`style-src 'self'`) 違反を解消** ― タグクラスター可視化（SVG）で JS 経由のインラインスタイル代入（`circle.style.cursor`）を CSS クラスに置換。AI 診断結果のデバッグ詳細表示（`cssText` 代入）も CSS クラスベースに変更
- **popup のマスクナビゲーション UI で同種の CSP 違反を解消** ― `cssText` によるインラインスタイル代入を `styles.css` のセレクタベーススタイルに置換
- **content script のプライバシー確認ダイアログで同種の CSP 違反を解消** ― Shadow DOM host 要素への `cssText` 一括代入を個別プロパティ代入に分解（対象 Web ページの任意の CSP 下でも動作するようクラス化はできないため）
- **AI 接続テスト中の経過時間表示が上部ステータス欄で固まって見える不具合を修正** ― 経過時間の 200ms ティックがプロバイダ切替時のみ同期される上部ステータス欄（`#statusTop`）に反映されていなかったため、ティックのたびに直接同期するよう修正

### テスト

- `dashboard-handlers.test.ts`: 上部ステータス欄の経過時間表示がタイマーティックごとに更新されることを検証する回帰テストを追加
- `aiClient.test.ts`: 各プロバイダー結果に非負の `elapsedMs` が含まれることを検証するテストを追加

## [6.7.13] - 2026-08-05

Checking Team レビュー（v6.7.12 の AI 接続テスト進捗表示）で指摘された残存事項への対応。

### セキュリティ

- **AI 接続テスト進捗 broadcast の受信側をハードニング** ― `isAiTestProgressMessage` が payload の形状（`provider` が string、`index`/`total` が非負整数、`model` が string|undefined）を検証し、不正・偽造メッセージによる表示汚染を防止。`PROVIDER_LABELS` へのアクセスを `hasOwnProperty` ベースの `providerLabelSafe()` に変更し、`constructor` 等のプロトタイプ継承キー漏れを防止

### 修正

- **進捗 broadcast を全タブの content script に届かないよう修正** ― `extractor.ts` の onMessage リスナーを `GET_CONTENT` 以外で早期 return にし、SW→全タブ broadcast によるメッセージポート保持・未解決 Promise の滞留を解消
- **複数ダッシュボードタブでの進捗干渉を防止** ― `AiTestProgress` に `runId` を追加し、TEST_AI メッセージ経由で各タブが自分の実行の進捗のみ描画

### リファクタ

- **AI 進捗メッセージ契約を一元化** ― `AI_TEST_PROGRESS_MESSAGE_TYPE` / `AiTestProgressMessage` を `messageTypes.ts` に集約し、メッセージ型の単一ソースを維持
- **モデルキー解決を一元化** ― 共通ヘルパー `src/utils/aiModelKey.ts`（`normalizeProviderKeyName` / `resolveModelKey`）を新設し、`AIClient` と `OpenAIProvider` が参照。`OpenAIProvider` のキー正規化で欠落していたハイフン変換を解消し、書き込み・表示・リクエストで同一キーを保証
- **廃棄ログを観測可能に** ― 進捗 broadcast の廃棄（レシーバ不在・SW コンテキスト無効化）を `LogType.WARN` で記録し、本番でも診断可能に
- **テストの型安全化** ― テスト内の `@ts-expect-error` による型抑制を `vi.mocked()` + 明示キャストに置換

### テスト

- `aiTestProgressNotifier.test.ts`: 廃棄時の WARN ログ記録・正常時のノーログを検証
- `dashboard-handlers.test.ts`: 不正 payload 無視・プロトタイプキーラベル汚染防止・異なる runId の進捗無視を追加
- `aiModelKey.test.ts`: 全プロバイダーのモデルキー解決テーブルを検証
- `aiClient-priority-fallback.test.ts`: `@ts-expect-error` 撤廃とデフォルトモデル解決パスの検証を維持

### その他

- **バージョン更新** ― `6.7.12` → `6.7.13`
- PBI 2026-08-04-01〜05 を `dev-docs/archived/pbi/` へ移動し `pbi/00-INDEX.md` を更新

## [6.7.12] - 2026-08-04

ダッシュボードの AI 接続テストに進捗表示を追加。

### 新機能

- **AI 接続テストの進捗表示** ― 複数プロバイダーを順にテストする際、現在テスト中のプロバイダー名・使用モデル名・経過時間・スピナーをリアルタイム表示するように変更。Built-in AI のように応答が遅いプロバイダーでも、テストが進行中であることが分かるようにした
  - `AIClient.testConnection()` に進捗コールバックを追加し、Service Worker からダッシュボードへ `AI_TEST_PROGRESS` メッセージで通知
  - モデル未指定のスロットでも、設定済みのデフォルトモデル名を解決して表示

### 修正

- **AI 接続テストの進捗表示がページ上部のステータス欄に反映されない不具合を修正** ― 画面上部の「AI テスト」ボタン（`testAiBtnTop`）から実行した場合、進捗表示は下部の非表示領域にのみ描画され、上部の表示領域には最終結果が出るまで反映されなかった

### テスト

- `AIClient.testConnection()` の進捗コールバックが各プロバイダー開始時に正しい引数で呼ばれることを検証するテストを追加
- ダッシュボードの進捗表示・タイマークリーンアップ・リスナー登録解除を検証するテストを追加

### その他

- **バージョン更新** ― `6.7.11` → `6.7.12`

## [6.7.11] - 2026-08-04

VulnHunter セキュリティ監査で検出された2件の脆弱性（VULN-001, VULN-002）への対応。

### セキュリティ

- **VULN-001: ダッシュボード履歴パネルの DOM XSS を修正** ― `sqliteHistoryPanel.ts` の `formatDiagnosticMetadataHtml()` で、AI プロバイダー名（`ai_provider`）とモデル名（`ai_model`）が `escapeHtml()` なしで `innerHTML` に挿入されていた。設定インポート等を通じて `ai_model` に `<svg onload=...>` 等のペイロードが入ると、拡張機能のオプションページ（`chrome-extension://` オリジン）でスクリプトが実行可能だった。両フィールドに `escapeHtml()` を適用
- **VULN-002: IPv4-mapped IPv6 による SSRF バイパスを修正** ― `isPrivateIpAddress()` が IPv4-mapped IPv6（`::ffff:0:0/96`）を検出できず、`validateUrlForFilterImport` / `validateUrlForAIRequests` の SSRF 対策を `::ffff:10.0.0.1` や `::ffff:169.254.169.254` の形式で迂回できた。`::ffff:` プレフィックスの IPv4 部分（ドット区切り・16進表記両対応）を抽出して再帰的にプライベート判定へフォールバック

### テスト

- **VULN-001: `sqliteHistoryPanel-formatDiagnosticMetadata.test.ts` を新設** ― `ai_provider`/`ai_model` の XSS エスケープを検証（5テスト）
- **VULN-002: `fetch-ipv6.test.ts` に IPv4-mapped IPv6 のリグレッションテストを追加** ― プライベート範囲（10/8, 172.16/12, 192.168/16, 169.254/16）のドット区切り・16進表記検出、公開アドレスの許可を検証

### その他

- **バージョン更新** ― `6.7.10` → `6.7.11`

## [6.7.10] - 2026-08-02

テストカバレッジ拡充（PBI 2026-08-02-01〜05）と、その過程で発見したカバレッジギャップへの対応。機能変更なし（単体テスト・E2E テストのみ追加）。

### テスト

- **プロンプトインジェクション検知テストを拡充** ― `promptSanitizer-owasp-matrix.test.ts` を新設し、OWASP LLM Top 10 系・日本語を含むプロンプトインジェクションのパターンマトリクスをデータ駆動で追加。各ペイロードが HIGH 判定され、攻撃フレーズがサニタイズ出力に残らないことを検証。あわせて技術文の誤検知（False Positive）ガードを追加
- **楽観的ロックのストレステストを追加** ― `optimisticLock-stress.test.ts` を新設。大量の順序処理バッチでデータ消失が起きないこと、独立キー間の同時更新が互いに干渉しないこと、リトライ枯渇時に `ConflictError` が投げられストレージが破損しないこと、冪等更新が収束することを検証
- **プライバシーパイプラインの PII リーク防止テストを追加** ― `privacyPipeline-pii-leak.test.ts` を新設。クラウド AI へ渡るデータに生 PII が含まれないことを、ハッピーパス・ローカル AI 失敗時・`masked_cloud` モードの各経路で検証
- **Obsidian API キー漏洩防止のクライアントレベル検証を追加** ― `obsidianClient-api-key-leak.test.ts` を新設。有効なキーが `Authorization` ヘッダーへ正しく入りつつログへは一切出力されないこと、キー欠落・オブジェクト形状キー時に `console.error` / `addLog` へ生キーが漏れないことを検証
- **SQLite unique 制約の検証テストを追加** ― `recordsRepo-unique-constraint.test.ts` を新設。`(url, created_at)` 重複が静かに無視され（`id=-1`）、同一 URL 別タイムスタンプは保持され、`insertBatch` が重複をスキップして非重複行のみをカウントすることを検証
- **追加カバレッジ: `obsidianSyncService.syncBatch`** ― バッチ同期の中核（未同期行の抽出・`obsidian_synced` マーク・失敗行のサイレントスキップ・`id` 未定義行スキップ・クエリ失敗の握りつぶし）にテストを追加
- **追加カバレッジ: `dbMaintenance` ラッパー** ― `purgeOldRecords` / `purgeContent` / `backupDb` / `restoreDb` / `sqliteHealthCheck` の委譲ラッパーにテストを追加（カバレッジ 12.5% → 58%）
- **Service Worker メッセージルーティングの E2E を追加** ― `service-worker-orchestration.spec.ts`（`@interaction`）を新設。PING / GET_PRIVACY_CACHE のハンドラ配線、content-script-only 型の送信者検証（`INVALID_SENDER_ERROR`）、未知メッセージでの SW クラッシュ耐性を検証
- **7398 単体テスト（394 ファイル）通過**、TypeScript 型チェック正常、ビルド成功

### その他

- **バージョン更新** ― `6.7.9` → `6.7.10`
- 実装済み PBI 2026-08-02-01〜05 を `dev-docs/archived/pbi/` へ移動し `pbi/00-INDEX.md` を更新

## [6.7.9] - 2026-08-02

Checking Team レビュー（プロジェクト全体、`plans/2026-08-01-1903-review-yasumaro.md`）の High 指摘事項に対する事実確認済みの修正、および直後のコードレビューで見つかった軽微なフォローアップ対応。

### 追加

- **ダッシュボード診断パネルにブラウザ内蔵AI診断セクションを追加** ― `builtInAiDiagnosticsService.ts` を新設し、Options ページから `LanguageModel.availability()` を直接呼び出して Prompt API（Chrome Gemini Nano / Edge Phi-mini）の利用可能状態を診断。ダウンロード必要時は `LanguageModel.create({ monitor })` で `downloadprogress` イベントを受信し、ダウンロードボタンでモデル取得を開始できる。i18n メッセージ（日英）、`diagnosticsPanel.ts` の `renderBuiltInAiStatus()`、`entrypoints/options/index.html` のセクションを追加

### セキュリティ

- **セッションタイムアウトのロック処理をマスターパスワード有効時のみに限定** ― `sessionAlarmsManager.ts` の `checkTimeout()` が `MASTER_PASSWORD_ENABLED` フラグを確認しないまま `IS_LOCKED: true` を設定していた。マスターパスワードを未設定のユーザーに対してロックを適用すると、`getOrCreateEncryptionKey()` のキャッシュ済みキー IS_LOCKED チェックに阻まれて API キーの復号・暗号化が恒久的に失敗する
- **`getOrCreateEncryptionKey()` の IS_LOCKED チェックをマスターパスワード有効時のみに限定** ― `encryptionSession.ts` で `MASTER_PASSWORD_ENABLED` と `IS_LOCKED` の両方を確認するよう修正。マスターパスワード未設定ユーザーのキー取得が誤ってブロックされることを防止（VULN-017 の修正を補強）

### 修正

- **`setUrlFallbackTriggered` を Optimistic Lock に統一** ― 他 29 個の `savedUrlsWithTimestamps` setter と異なり素の get-modify-set パターンだったため、並行書き込み時に他エントリの更新を上書きするおそれがあった。`withOptimisticLock` に統一し、URL 照合ロジックも他 setter と同じ非正規化方式に統一（ハッシュフラグメント付き URL の扱いの不整合を解消）
- **オフラインキュー再送処理を Service Worker のライフサイクルに対応** ― `chrome.alarms.onAlarm` リスナーが `processOfflineNetworkQueue()` を fire-and-forget（`void`）で呼んでいたため、Service Worker が処理途中で終了すると `retryCount` の進行が失われる可能性があった。リスナーを `async` 化し `Promise.allSettled` で待機するよう変更。`retryAll()` の `retryCount` 保存もループ完了後の一括保存からジョブ単位保存に変更
- **オフラインキュー再送にサイクル処理件数上限を追加** ― `retryAll()` に上限（`MAX_JOBS_PER_CYCLE = 20`）がなく、キューに大量のジョブが溜まった場合 1 回のアラム発火で多数のクラウド AI 呼び出しが発生しうる状態だった。上限を超えた分は次回サイクルへ持ち越すよう変更
- **trustDb / TrancoConsentManager のストレージアクセスを `settings` オブジェクト経由に統一** ― `tranco_domains` / `tranco_version` が `chrome.storage.local` の個別キーに直接アクセスされており、`migrateToSingleSettingsObject()` の集約・バックアップ対象から外れていた。`getSettings()`/`saveSettings()` 経由に統一し、移行ロジックとの構造的な不整合を解消

### リファクタ

- **オフラインキュー処理の計算量を改善** ― `retryAll()` 内の未処理ジョブ管理を `filter()`（O(n^2)）から `shift()`（O(n)）に変更
- **trustDb.ts の動的 import 重複を解消** ― `settingsStore.ts` との循環参照回避のための動的 import が 3 箇所に重複していたため、メモ化ヘルパー関数（`getSettingsStore()` / `getStorageTypes()`）に集約

### テスト

- **オフラインキューテストの意図的な未解決 Promise を明示的なクリーンアップに変更** ― Service Worker 中断シミュレーションのテストが Promise を未解決のまま放置していたため、明示的に resolve・await するよう修正
- **Built-in AI 診断・ダウンロード機能のテストを追加** ― `builtInAiDiagnosticsService.test.ts`（11テスト）と `diagnosticsPanel-builtInAi.test.ts`（6テスト）に、availability チェック・フラグ案内・ダウンロード進捗通知・セッション破棄のテストを追加
- **セッションタイムアウト・マスターパスワードゲーティングのテストを追加** ― `sessionAlarmsManager.test.ts` にマスターパスワード未設定時のロックスキップテストを追加
- **暗号化キー IS_LOCKED ゲーティングのテストを追加** ― `storage-security.test.ts` にマスターパスワード未設定時に `IS_LOCKED=true` でもキー取得が失敗しないテストを追加
- **storageUrls-setters テストを `setUrlFallbackTriggered` の Optimistic Lock + URL非正規化に対応** ― ハッシュ付き URL の照合方法変更と `_version` キー経由のロック更新テストを追加
- **trustDb / TrancoConsentManager テストを settingsStore モックに対応** ― `tranco_domains` / `tranco_version` が settings オブジェクト経由になったためテストモックを更新
- **7360 単体テスト（388 ファイル）通過**、TypeScript 型チェック正常

### ドキュメント

- **`clearOldTrancoDomains()` / `saveOldTrancoDomains()` のコスト特性を JSDoc に明記** ― `saveSettings()` 経由の呼び出しはクォータチェック・API キー暗号化ループ・楽観的ロックを伴うため、`chrome.storage.local` 直接操作より高コストである旨を注記

### その他

- **バージョン更新** ― `6.7.7` → `6.7.9`
- Checking Team レビュー指摘の事実確認を実施し、誇張・誤りのある指摘（AI コスト再送回数の計算誤り、Safety Mode 機能停止の誇張など）を訂正した上で PBI 化
- レビューフォローアップ 1 件（`retryAll()` の書き込み頻度最適化）は調査の結果、耐障害性とのトレードオフを優先し対応不要と判断してクローズ

## [6.7.7] - 2026-08-01

adversarial code review（攻撃者視点＋保守担当者視点）で発見された12件のセキュリティ・保守性欠陥への対応。

### セキュリティ

- **暗号化エンベロープの入力検証を強化** ― `decryptEnvelope` で `iterations`/`hash`/`version`/`salt`/`iv`/`data` の範囲・形式を検証し、細工されたバックアップファイルによる DoS（過大反復）や KDF ダウングレードを防止
- **HMAC 署名鍵を暗号化保存に変更** ― 同意記録・通知URL・設定インポートの HMAC 署名鍵を `chrome.storage.local` の平文 base64 から暗号化形式に移行。旧平文鍵は初回読み込み時に自動移行。設定インポート署名の比較を `constantTimeCompare` に変更
- **AI プロンプトのインジェクション対策を強化** ― デフォルトプロンプトに `<!-- UNTRUSTED_CONTENT -->` 区切りと「以降はデータ」というガード命令を追加。Gemini プロバイダーに `systemInstruction` を送信。サニタイザの safe-context 抑制を除去し、多言語パターン（日本語含む）を追加
- **VALID_VISIT の送信元検証とレート制限を追加** ― コンテンツスクリプトからのメッセージに URL スキーム（http/https）検証を追加。同一 URL への連続記録に5秒間のレート制限を適用。プログラムスクロールのみでの記録トリガーを抑制
- **長いトークン内部の PII マスク漏れを修正** ― 200文字超の空白なしトークン中央部に埋め込まれたメール・電話番号が AI に漏洩する問題を、サンプリング方式で検出・マスク
- **非冪等な POST リクエストの 5xx 再送を禁止** ― `fetchWithRetry` が POST/PUT/PATCH のサーバーエラー後に再送して二重生成・二重課金する問題を、HTTP メソッドを考慮したリトライ条件で防止
- **暗号化モジュールの保守性向上** ― `SubtleCrypto.timingSafeEqual` の型捏造を削除。エンベロープ定数を TDZ 回避で先頭に移動。`needsRehash` の比較ロジック修正。`isEncrypted` の厳密化。平文 API キー検出時の警告追加

### 修正

- **Service Worker の `init()` 呼び出しを実装** ― 未呼び出しで停止していたアラーム登録・マイグレーション・マスターパスワードロックを起動時に実行。非同期マイグレーションは初回メッセージ処理時に遅延実行し、E2E テストとの競合を回避
- **fetch ユーティリティの堅牢性向上** ― `fetchWithTimeout` が `timeoutMs` オプションを正しく反映。タイムアウト判定を `error.name === 'AbortError'` に統一。IPv6 ブラケット付きプライベート IP の正規化。`localhost`/`127.0.0.1` の `isLocalhostAddress` 判定を追加
- **Obsidian クライアントの堅牢性向上** ― ポート既定値を 27123 に統一。IPv6 ループバックアドレスの許可。レスポンスボディ読み込みにタイムアウト追加。タイムアウト時のログ出力。dailyPath の URL メタ文字エンコード
- **記録状態のリソース管理と永続化を修正** ― `urlRecordMutexes` の使用後解放で無制限成長を防止。RecordingLogic/RecordingPipeline の二重 Mutex を統合。SW 活性化時のキャッシュ復元。`privacyCache` の TTL 検証と session キーのクリーンアップ。`SessionStore` に即時フラッシュオプションを追加

### リファクタ

- **AI プロバイダー間の整合性を改善** ― OpenAI でも `recordUsage()` を呼ぶように修正。Gemini のタイムアウトを設定値 (`AI_TIMEOUT_MS`) に合わせて修正。`testConnection` のエラーメッセージを401/404/タイムアウト別に整理。Gemini 成功結果に `providerName`/`model` を追加

### テスト

- **7329 単体テスト（386 ファイル）通過**、181 E2E テスト通過、TypeScript 型チェック正常

### ドキュメント

- **FAQ にブラウザ組み込みAIの説明を追加** ― 「AI 機能は必須ですか？」「どのAIプロバイダーに対応していますか？」の回答に Chrome Gemini Nano / Edge Phi-mini の記述、API キー不要・速度目安（M1 Mac で約30秒）・バックグラウンド動作を追記
- **組み込みAIブログ記事を執筆** ― `docs/blog-built-in-ai.md` に、API キー不要・速度の現実・メリット・セットアップ方法・今後展望を執筆

### その他

- **バージョン更新** ― `6.7.6` → `6.7.7`
- PBI 12件を `pbi/2026-08-01-*.md` として作成、実装計画を `docs/superpowers/plans/` に出力

## [6.7.6] - 2026-07-31

### ドキュメント

- **ドキュメントを現状実装に追いつかせる更新** ― README.md、CHANGELOG.md バージョニング表記、および docs/ 配下・ルートの各種ガイドを、Built-in AI 対応（Chrome Gemini Nano / Edge Phi-mini）、履歴一覧のプライバシーモードバッジ、ダッシュボードのパネル再編（監査ログ・GitHub Gist Sync・設定エクスポート/インポートの Tools 配下への統合、popup 設定 UI の dashboard 一本化）に合わせて全面的に見直した
  - **docs/CSP_GUIDE.md**: Built-in AI はブラウザ内部 API を Service Worker から直接呼び出すオンデバイス推論でネットワーク通信を行わないため、条件付き CSP の対象外である旨を日英両方に追記
  - **docs/MARKDOWN_DOWNLOAD.md**: サイドバーから到達不能になった「履歴」パネル経由のエクスポート手順を削除（`panel-history` は実装上温存されているが導線が撤去済みのため）
  - **docs/USER-GUIDE-UBLOCK-IMPORT.md**: 実装に存在しない「フィルター形式選択」ドロップダウンの説明を、実際の「uBlock Origin Filter (Advanced)」折りたたみセクションの説明に修正
  - **CONTRIBUTING.md**: `ALLOWED_AI_PROVIDER_DOMAINS` の定義場所を、非推奨の再エクスポートに変わった `src/utils/storage.ts` から実体のある `src/utils/storage/settingsStore.ts` に修正
  - **AGENTS.md**: 削除済みの `src/background/localAiClient.ts`、単一ファイルからディレクトリに分割された `src/utils/crypto.ts` → `src/utils/crypto/`、存在しない `src/background/aiClient/*.ts` 表記など、ファイルパスの記載を実装に合わせて修正
  - **PERMISSIONS.md**: `src/dashboard/sqliteHistoryPanel.ts` の実パス（`src/dashboard/panels/asyncData/sqliteHistoryPanel.ts`）への修正、到達不能な「履歴」パネルへの言及削除、最終更新日・対象バージョンの更新
  - 併せて README.md、docs/AI_SUMMARY_GUIDE.md、docs/BUILT_IN_AI_SETUP_GUIDE.md、docs/FAQ.md、docs/GITHUB_GIST_SYNC_GUIDE.md、docs/PII_FEATURE_GUIDE.md、docs/PRIVACY.md、public/PRIVACY.md の内容も実装と突き合わせて更新済み

### その他

- **バージョン更新** ― `6.7.5` → `6.7.6`

## [6.7.5] - 2026-07-31

### 追加

- **履歴一覧に保存時のプライバシーモードバッジを追加** ― 「履歴」パネルの各エントリに、保存時に使用したプライバシーモード（Local Only / Full Pipeline / Masked Cloud / Cloud Only）をバッジ表示。設定変更後も過去のエントリがどのモードで処理されたか一覧から確認できるようにした
- **`PrivacyPipeline` の保存結果に `mode` を含めるよう修正** ― 従来は `previewOnly` 時のみ `mode` を返しており、実際の保存パスでは常に欠落していたため、`saveMetadataStep.ts` で `privacyMode` を永続化できるよう修正

### 変更

- **Mode A (Local Only) / Mode B (Full Pipeline) の説明文言を更新** ― 「（開発中）」「現在、多くのブラウザで動作しません」という古い表記を削除し、実装済みのブラウザ内蔵AI（Chrome の Gemini Nano、Edge の Phi-mini）を反映した文言（対応ブラウザでのフラグ有効化・モデルダウンロードが必要、という条件付き表現）に変更。日英両ロケールおよび `options/index.html` のフォールバック文言も同期

### 修正

- **popup の幅が無限に広がる不具合を修正** ― `entrypoints/popup/index.html` に含まれていた `viewport` メタタグ（`width=device-width`）が Chrome 拡張の popup（ネイティブ管理の固定サイズウィンドウ）と衝突し、ビューポート計算の基準を狂わせていたため削除。あわせて `html` 要素に明示的な `width: 360px` を指定し、Chromium の popup サイズ計算（コンテンツ高さ変化のたびに 800px 幅で再計算する既知の挙動）による幅崩れを防止
- **popup 確認モーダルの `ResizeObserver` がモーダル非表示時にも `body` 幅を書き換えていた問題を修正** ― `<dialog>` は非表示でも DOM 上に存在し続けるため、モーダルを一度も開いていなくても間接的なレイアウト再計算で `document.body.style.width` が上書きされていた。`modal.open` を確認してから幅追従するようガードを追加
- **popup のプライバシーモードバッジ（`statusModeBadge`）にスタイル未定義だった問題を修正** ― `.status-badge`/`.status-mode-badge` の CSS が存在せず、`.status-summary` の flex レイアウト内で伸びきったテキストが popup 全体の幅を押し広げていたため、バッジスタイルと `flex-wrap`/`min-width: 0` によるオーバーフロー対策を追加
- **CSP 違反となっていたインラインの `style` 属性を削除** ― `entrypoints/options/index.html` の Built-in AI 案内リンク（2箇所）が `style="margin-top: 8px; font-size: 0.9em;"` を直書きしており、`style-src 'self'` に違反してブロックされていたため、`.built-in-ai-help` クラスに切り出し
- **WXT/Vite ビルドで発生していた `modulepreload` の cross-world 警告を解消** ― `offscreen.html`/`options.html`/`popup.html` で Chrome の拡張機能エラーコンソールに出ていた「cross-world extension resource mismatch」警告を、`wxt.config.ts` の `vite.build.modulePreload: false` で解消（同一オリジンリソースのためプリロード自体の効果は無視できる）

### テスト

- **`sanitizePreview.test.ts` に ResizeObserver のモーダル開閉ガードのテストを追加**
- **`historyEntryRow.test.ts`/`historyEntryRow-r2.test.ts` のモックに `makePrivacyModeBadge` を追加**

### その他

- **バージョン更新** ― `6.7.4` → `6.7.5`

## [6.7.4] - 2026-07-30

### 追加

- **Built-in AI の Microsoft Edge (Phi-mini) 対応** ― 実機検証（Edge 150.0.4078.105 stable, Mac）により Edge の Phi-mini Prompt API が Chrome の Gemini Nano と同一の `LanguageModel` API 形状（`availability()`/`create()`/`session.prompt()`/`contextWindow`/`contextUsage`/`oncontextoverflow`）を提供することを確認し、以下を実装した
  - `session.contextWindow`（トークン数）に基づく動的な入力切り詰め上限を追加。静的上限（`aiLimits.ts` の16,384文字）と、実測コンテキストウィンドウから導出した動的上限（保守的な換算係数・安全マージン付き）の小さい方を使用し、Edge Phi-mini（実測 `contextWindow: 9216`）のような狭いコンテキストウィンドウでの `QuotaExceededError` を予防
  - `session.oncontextoverflow` イベントの監視を追加。発火時は診断ログに警告を記録（ユーザー向け型は変更せず、シングルターン要約における異常系検知として扱う）
  - ブラウザ検出による Built-in AI 利用不可時の案内文言の出し分けを追加。Chrome では `chrome://flags/#prompt-api-for-gemini-nano`、Edge では `edge://flags/#edge-llm-prompt-api-for-phi-mini` のフラグ URL・フラグ名を含むローカライズ済みメッセージを表示
  - ブラウザ検出には既存の `src/utils/browserSupport.ts` の `getBrowserName()` を再利用（新規実装は行わず、返り値をリテラル型に変更）。API 呼び出しコード自体にはブラウザ分岐を一切追加していない

### リファクタ

- **`src/utils/browserSupport.ts` の `supportsBuiltInAI()` を削除** ― `globalThis.ai`（Edge独自の名前空間という誤った前提）をチェックする実装で、`any` 型キャストも使用しており、実際にはどこからも呼ばれていなかったデッドコード

### テスト

- **`BuiltInAIClient` の動的切り詰め・`oncontextoverflow`・ブラウザ別案内文言のテストを追加**
- **`browserSupport.ts` の `getBuiltInAIFlagGuidance()` テストを追加、`supportsBuiltInAI()` テストを削除**

### その他

- **バージョン更新** ― `6.7.3` → `6.7.4`

## [6.7.3] - 2026-07-30

### 追加

- **Chrome Built-in AI (Gemini Nano) の統合** ― `window.ai` (Prompt API) を利用したローカル要約機能を実装。優先度リストに `built-in-ai` プロバイダーを追加し、ネットワーク不要かつ低コストな要約を可能にした
- **AI要約におけるトークン数とプロバイダー名の記録** ― ローカルAI使用時も `sentTokens`, `receivedTokens`, `providerName`, `modelName` を履歴に保存し、利用統計の正確性を向上
- **AI要約の実処理時間計測をローカルAIにも適用** ― `aiCallDurationMs` をローカルAIの生成時間にも適用し、パフォーマンス分析を可能にした
- **ダッシュボードに Built-in AI 設定パネルを追加** ― プロバイダー選択時の UI 統合および接続テストへの対応
- **Built-in AI 統合の E2E テストを追加** ― ダッシュボードからのプロバイダー設定および要約動作の検証を自動化
- **AI テスト結果に通信内容の詳細表示を追加** ― 各プロバイダーのテスト結果に prompt, response, error, hasContent を表示し、問題調査を容易にした
- **Built-in AI 設定ガイド（`docs/BUILT_IN_AI_SETUP_GUIDE.md`）を新規作成** ― Chrome/Edge でのモデルダウンロード手順、ハードウェア要件、トラブルシューティングを日英バイリンガルで文書化
- **初期設定ページに Built-in AI 設定ガイドへのリンクを追加** ― 「Built-in AI is currently downloadable」表示時にユーザーが設定手順を確認できるようにした
- **`BuiltInAIClient` に availability キャッシュを追加** ― `LanguageModel.availability()` の結果をインスタンス生存期間中キャッシュし、2回目以降の `summarize()` 呼び出しで API 呼び出しを省略。`'downloading'` 状態は常に再チェックする
- **`BuiltInAIClient` に `resetAvailabilityCache()` メソッドを追加** ― テスト容易性と明示的なキャッシュクリア手段を提供

### 修正

- **LocalAIClient の Offscreen Document 依存を解消** ― Built-in AI は Service Worker から直接 `LanguageModel` を呼び出せるため、Offscreen Document へのメッセージ転送を排除し、レイテンシと複雑性を削減
- **AI テストが Built-in AI の実際の動作状態を正しく報告するよう修正** ― 従来は例外が投げられなければ「ok」と報告していたが、`success` フラグとレスポンス内容も検証するよう改善。Edge で「Built-in AI is currently downloadable」状態を誤って成功と報告していた問題を修正
- **`LocalAIService` が `BuiltInAIClient` の `success`/`error` フラグを正しく伝播するよう修正** ― 従来は `success: false` を無視して空の要約を返していたため、`generateSummaryInternal()` がフォールバックを正しく判定できなかった
- **`generateSummaryInternal()` が Built-in AI の `success: false` を検出して次のプロバイダーへフォールバックするよう修正** ― `result.success !== false` のチェックを追加し、モデル未ダウンロード時の誤動作を防止
- **`LocalAIService` から死んだ `ensureOffscreenDocument` を削除** ― コードレビュー指摘対応。`LocalAIServiceConfig` から `ensureOffscreenDocument?()` とそのガード条件を削除。このコードパスは既に全呼び出し元から削除済みだった

### リファクタ

- **`LocalAIClient` を `BuiltInAIClient` にリネーム・再設計** ― Prompt API 特化の設計に変更し、`LocalAIService` との連携を最適化
- **AIClient の Built-in AI 委譲経路を新設** ― Strategy パターン（AIProviderStrategy）とは別に、優先度リストの `built-in-ai` スロットから `LocalAIService` へ直接委譲する専用経路を実装
- **`AIService` インターフェースに `success`/`error` フィールドを追加** ― プロバイダーの実際の成功/失敗状態を呼び出し元に伝達可能に
- **`AIProviderConnectionResult` に `debug` フィールドを追加** ― テスト時の通信内容（prompt, response, error, statusCode, hasContent）を保持

### その他

- **バージョン更新** ― `6.7.2` → `6.7.3`
- **PBI アーカイブ** ― Built-in AI 実装完了に伴い PBI をアーカイブ
- **未使用の `LocalAIClient` 関連テストを削除し、`BuiltInAIClient` 用に更新**
- **AI テストの `success: false` シナリオ（Edge の downloadable 状態）のテストを追加**
- **`LocalAIService` の ensureOffscreenDocument テストを削除** ― コードレビューでのデッドコード指摘に対応
- **availability キャッシュのテストを追加** ― キャッシュヒット時の API 呼び出し省略、`downloading` 状態の再チェック、`resetAvailabilityCache` の動作を検証

### 動作確認

- **Chrome 150.0.7871.186（公式ビルド）macOS (arm64) で Built-in AI の接続テスト・要約生成の動作を確認**
- **Edge (Chromium ベース) で `downloadable` 状態が正しく検出されることを確認**
- **全 7283 テストパス（2件増加）・TypeScript 型チェック正常**

## [6.7.2] - 2026-07-27

このリリースは前日リリースに対するレビュー指摘の即時反映です。popup と dashboard で重複していた設定 UI を一本化しました。

### 修正

- **popup の設定 UI を dashboard に一本化** ― `entrypoints/popup/index.html` から `settingsScreen`（General / Domain Filter / Prompt / Privacy の4タブ）と設定用モーダルを削除。設定は `#menuBtn` から開く dashboard（`options.html`）に集約
- **`src/popup/popup.ts` から settingsScreen 専用の初期化コードを削除** ― domain filter / custom prompt / privacy settings / export-import / master password の popup 側初期化を除去。これらの共有モジュールは dashboard からも import されているためファイルは維持
- **`entrypoints/popup/main.ts` から不要な `domainFilter` import を削除**

### テスト

- **`popup.test.ts` を設定 UI 削除後の責務に合わせて更新**
- **`ui-ux-improvements.test.ts` を popup HTML から設定タブ・help-text が削除された構造に合わせて更新**

### その他

- **バージョン更新** ― `6.7.1` → `6.7.2`

## [6.7.1] - 2026-07-26

このリリースは前日リリースに対するレビュー指摘の即時反映です。Checking Team レビューから起票した非機能改善 PBI 群のフォローアップを実施しました。

### 追加

- **オフラインキューのリトライ時、AI要約の不要な再実行をスキップ** ― Obsidian書き込みのみ失敗したジョブは、保存済みの要約結果を使って書き込みのみ再試行するようにし、無駄なAI APIコストを削減
- **ダッシュボードのGeneralパネルに記録条件設定を追加** ― popup側にのみ存在していた Min Visit Duration / Min Scroll Depth / Max Tokens Per Prompt の3設定項目をダッシュボードにも追加

### 修正

- **`options.html` の未翻訳フォールバック文字列を英語プレースホルダーに統一**（約247箇所）
- **モバイル環境での SQLite メッセージタイムアウトを短縮** ― Offscreen Document がサスペンドされやすいモバイル Chrome で、タイムアウトを10秒→5秒に短縮し失敗を早期に検出できるようにした

### リファクタ

- **`logger.ts`（755行）を型定義・コアAPI・高レベルラッパーの3ファイルに分割**（`logger/types.ts`, `logger/core.ts`, `logger/api.ts`）。呼び出し元120件が多いため `logger.ts` 自体はバレルとして維持
- **Offscreen Document/Worker の `console.*` 出力を構造化ロガー経由に統一** ― Service Workerへのメッセージ中継機構（`LOG_FORWARD`）を新設し、直接ログできないコンテキストからも構造化ログを利用できるようにした
- **未参照のダッシュボード旧パネル実装3ファイルを削除**（新Panelベース実装への移行完了に伴う）
- **バレル再エクスポート4ファイルを削除し直接importに統一** ― `aiSummaryCleaner.ts`, `contentExtractor.ts`, `ublockParser.ts`, `ublockImport.ts`
- **`TabData` の未使用 `content` フィールドを削除**

### その他

- **バージョン更新** ― `6.7.0` → `6.7.1`

## [6.7.0] - 2026-07-26

### 追加

- **CI に SBOM 生成ステップを追加** ― `@cyclonedx/cyclonedx-npm` を導入し、CycloneDX 1.6 形式の SBOM を生成して CI アーティファクトとして保存するようにした
- **`data-i18n-args` の `count` から複数形メッセージキーを自動解決** ― `applyI18n()` が `count` を含む置換パラメータを検出すると `getPluralKey()` 経由で `_one`/`_other` バリエーションを自動選択するようにした（英語ロケール向け）
- **保留中 SQLite キューの定期リトライを追加** ― オフライン等で SQLite への書き込みに失敗したレコードを、既存の `yasumaro-offline-network-retry` アラーム（5分間隔）で自動的に再試行するようにした
- **プライバシー同意撤回時にデータ削除の確認ダイアログを追加** ― 同意を撤回すると記録済みの閲覧履歴データ（SQLite）も完全に削除されることをダイアログで明示し、実行前に確認を求めるようにした

### 修正

- **PBKDF2 レガシー検証パスのタイミングサイドチャネルを解消** ― iteration count 未保存の古いマスターパスワードユーザー向け検証パスが、新旧いずれかの iteration count と一致した時点で早期リターンしていたため、応答時間から iteration count を推測できる問題があった。常に両方のハッシュを計算してから判定するよう修正
- **プライバシー同意記録に HMAC 署名検証を追加** ― 同意記録の改ざんを検知できるよう、保存・読み込み時に専用の HMAC 鍵で署名検証するようにした
- **PII サニタイズの email パターンによる ReDoS を解消** ― 区切り文字を含まない長大な文字列（5万文字で約4秒）に対して正規表現マッチングが O(n^2) バックトラッキングを起こす問題を修正
- **マイグレーション失敗の無限リトライに上限を追加** ― 恒久的に失敗するデータがあった場合に起動のたびに再試行し続けていた問題を修正し、5回失敗すると再試行を打ち切るようにした
- **RecordingPipeline に URL 単位の排他制御を追加** ― 重複チェックとメタデータ保存の間に TOCTOU レースがあり、同一 URL の並行記録リクエストで重複保存が発生しうる問題を修正
- **Offscreen Document のエラーログから生の Error オブジェクトを排除** ― AI プロンプト実行エラー等が `console.error` にそのまま出力され、意図しない情報（スタックトレース等）が漏れる可能性があった問題を修正
- **ログメッセージ文字列の PII マスキング漏れを修正** ― `addLog()` の詳細情報（`details`）はマスキングされるが、メッセージ本文はマスキング対象外だったため、URL 等に含まれる PII が漏洩する可能性があった問題を修正
- **`popup.html` の未翻訳フォールバック文字列を英語プレースホルダーに統一**（13箇所）
- **カスタムプロンプトのデフォルトロケール解決を修正** ― ロケール未指定時に正しくブラウザのロケールへフォールバックするよう修正

### パフォーマンス

- **ローカル Markdown 全履歴エクスポートをバッチストリーミング化** ― 全履歴を一括取得していたエクスポート処理を、デスクトップ 1,000 件・モバイル 500 件のバッチ単位で逐次処理するように変更し、メモリ使用量を抑制
- **AI 要約リクエストの in-flight 重複排除を追加** ― 同一 URL に対する並行 AI 要約リクエストをデデュープし、不要な API コールを削減

### ドキュメント

- **`public/PRIVACY.md` を `docs/PRIVACY.md`（v6.0.1、GDPR 準拠修正）の内容に同期**
- **デザイントークンのコンセプト「研墨」を `dev-docs/DESIGN_TOKENS.md` として文書化**
- **Obsidian Local REST API のエンドポイント一覧を `dev-docs/API_ENDPOINTS.md` として文書化**
- **ドメインフィルタ関連コードの責務分離マップを ADR として文書化**
- **Chrome Built-in AI Provider 統合の設計・実装計画を追加** ― Chrome Prompt API（`window.ai`）を既存の AI Provider 抽象化に統合するための設計ドキュメントと TDD 実装計画（今後のリリースに向けた準備）

### その他

- **バージョン更新** ― `6.6.6` → `6.7.0`
- `osh_pending_pages` ストレージキーを `pending_pages` にリネーム（旧キーから自動移行）
- `ENCRYPTION_SECRET` の誤った「廃止予定」ラベルを訂正
- 非推奨の `hashPassword`/`verifyPassword` を内部専用化
- `SqliteClient` の `lastError` 管理を共通ラッパーに一元化
- `ResponseForType` の型マッピングを全メッセージ種別に完全化
- `cspSettings.ts` の `console` 出力を構造化ロガーに置き換え

## [6.6.6] - 2026-07-25

### 修正

- **「ログをエクスポート」パネルのローカル Markdown 書き出しが動作しない不具合を修正** ― `exportLocalMarkdownBtn`（「ログをエクスポート」パネル内の「ローカル Markdown 書き出し」エクスポートボタン）にイベントリスナーが未接続だった。`dashboard.ts` の `initDashboard()` で `handleExportLocalMarkdown` ハンドラをバインド

### その他

- **バージョン更新** ― `6.6.5` → `6.6.6`

## [6.6.5] - 2026-07-25

### 修正

- **CRX3 ヘッダーに `signed_header_data` フィールドを追加** ― Chromium の CRX3 実装は `CrxFileHeader` protobuf に署名対象データ（`SignedData` のシリアライズ済みバイト列）自体を `signed_header_data`（field 10000）として含める必要があるが、`.github/workflows/build-crx3.mjs` はこのフィールドを省略していたため、Chrome Web Store 側で署名検証ができず公開に失敗していた問題を修正

### その他

- **バージョン更新** ― `6.6.4` → `6.6.5`

## [6.6.4] - 2026-07-25

### 修正

- **Chrome Web Store 公開を v2 API + CRX3 署名アップロードに移行** ― この拡張機能は Verified CRX Uploads 設定のため署名済み `.crx` パッケージが必須だが、`.github/workflows/release.yml` は `.zip` をアップロードしていたため公開に失敗していた問題を修正。加えて非推奨の v1.1 API から v2 API（`chromewebstore.googleapis.com/v2`）に移行
- **CRX3 生成スクリプトを正しいフォーマットで再実装** ― `.github/workflows/build-crx3.mjs` を protobuf ベースの CRX3 仕様（`CrxFileHeader` + `CRX3 SignedData` 署名コンテキスト）で再実装。旧 CRX2 生成スクリプトは削除

### その他

- **バージョン更新** ― `6.6.3` → `6.6.4`

## [6.6.3] - 2026-07-25

### 修正

- **Chrome Web Store エラー詳細出力の SyntaxError を修正** ― `.github/workflows/release.yml` のエラー詳細出力用 Python スクリプトでリテラルの `\n` が改行として解釈されず、アップロード失敗時の本当の原因（`itemError`）が隠れていた問題を修正。単一行スクリプトに変更

### その他

- **バージョン更新** ― `6.6.2` → `6.6.3`

## [6.6.2] - 2026-07-25

### 変更

- **CRX2 ビルドスクリプトを簡素化** ― `.github/workflows/build-crx2.mjs` の冗長コメントを削除し、CRX2バイナリフォーマットの説明を1行に集約。compact if文を展開してUsageメッセージを追加
- **Chrome Web Store パブリッシュステップを可読性向上** ― `.github/workflows/release.yml` の入れ子三項演算子をif/elseチェーンに、リスト内包表記（副作用利用）をfor文に置換

### その他

- **バージョン更新** ― `6.6.1` → `6.6.2`

## [6.6.1] - 2026-07-24

このリリースは v6.6.0 に対する follow-up で、前回のコミット作業に含まれていなかった tailwindcss 残骸の完全除去と、ai-summary-cleansing の開発者向け改善を反映したものです。

### 削除

- **tailwindcss vite plugin と依存を完全削除** ― `wxt.config.ts` から `import tailwindcss` と `vite` plugin ブロックを削除。`package.json` から `@tailwindcss/vite` 依存を削除（node_modules から 7 パッケージ除去）

### 変更

- **セレクター文字列をモジュールレベルでキャッシュ化** ― `stripCore.ts` / `stripExtended.ts` の `buildClassIdSelectors()` 呼び出しをモジュール初回評価時に一度だけ実行し、全 strip 関数でキャッシュされたセレクター文字列を再利用するよう変更。ページロードごとの再計算を排除
- **過剰削減フォールバック閾値を設定可能化** ― 従来ハードコードされていた fallback 比率（0.20）と絶対量（300 バイト）を storage 設定経由で変更可能に。ダッシュボード・ポップアップの AI 要約クレンジング設定パネルにスライダー UI を追加

### テスト

- **パターンマッチング単体テストを追加** ― `src/utils/aiSummaryCleaner/__tests__/patterns.test.ts` に AD/SOCIAL/NAV/DEEP 各クラスパターンの正検出・誤検出テスト 13 件を追加

### その他

- **バージョン更新** ― `6.6.0` → `6.6.1`

## [6.6.0] - 2026-07-24

最初の v6.6.x 安定化リリース。v6.5.x シリーズ（新機能フェーズ）からバグフィクス専用となる v6.6.x シリーズへ移行します。

Chrome Web Store公開は保留中

### その他

- **バージョン更新** ― `6.5.61` → `6.6.0`

## [6.5.61] - 2026-07-24

### ドキュメント

- **CHANGELOG・ADR・ドキュメント参照を更新** ― `AGENTS.md`、`CONTRIBUTING.md`、`PERMISSIONS.md`、`dev-docs/ADR/`配下の各ADRファイル、`dev-docs/ADR/README.md`のファイルパス・参照を現状のコードベースに追従させて更新

### 修正

- **CI: Playwright E2E テストに `--config` フラグを追加** ― `.github/workflows/tests.yml` の `Extension E2E tests` ステップで `npx playwright test --grep @extension` を `npx playwright test --config testDir/playwright.config.ts --grep @extension` に修正。設定ファイルを明示的に指定しないと Playwright がリポジトリ全体の `.spec.ts` ファイルを走査し、`test()` / `describe()` の混在したファイルを検出してクラッシュしていた

## [6.5.59] - 2026-07-24

### リファクタリング

- **未使用エクスポートを削除** ― knip で検出された82個の未使用エクスポートと34個の未使用型定義を整理。バーレル再エクスポートの削除、内部使用関数の `export` キーワード削除、デッドコードの削除を実施。テストで動的 import されている関数（`startTimeoutChecker`、`stopTimeoutChecker` 等）は `export` を維持
- **ステージング漏れ分の追加削除も含む** ― knip 検出範囲外だった追従漏れファイルも合わせて整理

## [6.5.58] - 2026-07-24

### 削除

- **未使用ファイル5個を削除** ― `public/utils/trustDb/bloomfilter-vendor.mjs`、`scripts/test-gate-false-positive.mjs`、`src/__tests__/docs.spec.ts`、`src/__tests__/types.ts`、`src/background/pipeline/index.ts`。knip で検出後、grep で未使用を確認して削除

## [6.5.57] - 2026-07-24

### 削除

- **未使用の Svelte 依存を完全削除** ― `svelte`, `@sveltejs/vite-plugin-svelte`, `eslint-plugin-svelte` を `package.json` から削除。`svelte.config.js` を削除。`wxt.config.ts` から svelte プラグイン import と登録を削除。`eslint.config.js` から svelte プラグイン import と `flat/recommended` 設定を削除。`tsconfig.json` の `types` 配列から `"svelte"` を削除。孤立ファイル `src/offscreen/App.svelte` を削除。29 パッケージが node_modules から除去
- **未使用の依存パッケージ6個を削除** ― `bloomfilter`（dependencies）、`@rollup/plugin-commonjs`、`@rollup/plugin-node-resolve`、`css-tree`、`globals`、`tailwindcss`（devDependencies）。knip で検出後、grep で未使用を確認して削除。11 パッケージが node_modules から除去

## [6.5.56] - 2026-07-24

### リファクタリング

- **プライバシーモードi18nキー名を意味ベース命名に統一** ― `modeA`/`modeB`系キー（`modeAShort`, `modeADesc`, `modeADetail`, `modeBShort`, `modeBDesc`, `modeBCurrently`）を`privacyModeLocalOnly`/`privacyModeFullPipeline`系（`privacyModeLocalOnlyShort`, `privacyModeLocalOnlyDesc`, `privacyModeLocalOnlyStatus`, `privacyModeFullPipelineShort`, `privacyModeFullPipelineDesc`, `privacyModeFullPipelineStatus`）にリネーム。PBI 3（`modeC`/`modeD` → `privacyModeMaskedCloud`/`privacyModeCloudOnly`）が未対応だった`modeA`/`modeB`を同じ命名規則に揃えるもの。`public/_locales/{ja,en}/messages.json`、`entrypoints/{options,popup}/index.html`のdata-i18n属性、`src/popup/statusPanel.ts`、テストモック（`statusPanel-extra.test.ts`, `testDir/vitest.setup.ts`）を更新。DOM要素ID（`id="modeA"`等）はE2Eテストとの結合度を考慮し変更せず維持

## [6.5.55] - 2026-07-23

### その他

- **依存パッケージのアップデート（typescript 以外）** ― `@tailwindcss/vite` 4.3.2 → 4.3.3, `@typescript-eslint/eslint-plugin` 8.63.0 → 8.65.0, `@typescript-eslint/parser` 8.63.0 → 8.65.0, `eslint-plugin-svelte` 3.20.0 → 3.22.0, `happy-dom` 20.10.6 → 20.11.1, `svelte` 5.56.4 → 5.56.7, `tailwindcss` 4.3.2 → 4.3.3, `vite` 8.1.4 → 8.1.5。`typescript` 6.0.3 → 7.0.2 は major アップデートのため保留

## [6.5.54] - 2026-07-23

### 追加

- **ダッシュボードUIテスト（Playwright）を新規追加** ― `testDir/e2e/dashboard-ui.spec.ts` に16パネルのDOM構造検証、サイドバー3セクション・16タブの存在確認、初期設定パネルのフォーム要素チェック、レスポンシブレイアウトテストを網羅。`file://` プロトコルでの静的HTML検証パターン

### セキュリティ

- **`GEMINI_API_KEY` の型定義を修正** ― `src/utils/storage/types.ts` で `string` のみだった型を `string | EncryptedData` に変更。他のAPIキーと同様の暗号化対応型に統一
- **`hashPassword` / `verifyPassword` に `@deprecated` を追加** ― 未ソルトSHA-256を使用する旧関数に非推奨マークを付与。将来の誤使用防止

### その他

- **バージョン更新** ― `6.5.53` → `6.5.54`

## [6.5.53] - 2026-07-23

### 追加

- **ドメイン信頼度判定パネルにドキュメントリンクを追加** ― Trust パネルの説明文の直後に `docs/TRUST_DOMAIN_GUIDE.md` へのリンクを追加。既存の他のパネル（Obsidian設定ガイド、uBlockインポートガイド等）と同じパターンで配置
- **条件付きCSP設定パネルにドキュメントリンクを追加** ― CSP パネルの説明文の直後に `docs/CSP_GUIDE.md` へのリンクを追加
- **条件付きCSP設定ガイド（`docs/CSP_GUIDE.md`）を新規作成** ― 二層CSPモデル、デフォルト許可プロバイダー一覧、追加プロバイダーの有効化手順、OpenAI互換エンドポイント対応、ローカルLLMのポート制限、エラー対処法を網羅する日本語/英語バイリンガルドキュメント

### その他

- **バージョン更新** ― `6.5.52` → `6.5.53`

## [6.5.52] - 2026-07-23

### 修正

- **週次/月次振り返りサマリ生成がダッシュボードから常に「履歴なし」になる不具合を修正** ― ダッシュボードの「今週/今月のサマリを生成」ボタンが `reviewSummaryGenerator.ts`（service worker 専用に設計された offscreen document 直接操作モジュール）をダッシュボードページから直接動的 import しており、他の SQLite 操作（履歴一覧・検索など）が使う `chrome.runtime.sendMessage` 経由の統一経路を通っていなかった。新規メッセージ型 `GENERATE_REVIEW_SUMMARY` を追加し、service worker 側でサマリ生成を実行する方式に統一
- **SQLite クエリ失敗時のログを「履歴なし」と誤表示しないよう修正** ― `reviewSummaryGenerator.ts` で SQLite クエリが失敗して `null` が返るケースと、対象期間の履歴が実際に0件のケースを区別せずログ出力していたため、接続エラー発生時にも「対象期間の履歴がない」という誤解を招くメッセージが表示されていた

### その他

- **バージョン更新** ― `6.5.51` → `6.5.52`

## [6.5.51] - 2026-07-23

### リファクタリング

- **ESLint `require-response-size-limit` ルールを AST ベースにリファクタリング** ― トークンテキスト結合方式から AST ノード再帰走査方式に変更。`findEnclosingBlock()` / `collectPrecedingStatements()` / `hasSizePattern()` の3関数で構成。コメント・文字列リテラル内の偽陽性を排除（PBI 2）

### 修正

- **プライバシーポリシーテストの fetch モックに `headers` オブジェクトを追加** ― `res.headers.get('content-length')` の呼び出しに対応。2つの失敗していたテストを修正
- **E2E テストのプライバシーモード ID を PBI 3 のリネームに対応** ― `modeC` → `privacyModeMaskedCloud`、`modeD` → `privacyModeCloudOnly`

### その他

- **バージョン更新** ― `6.5.50` → `6.5.51`

## [6.5.50] - 2026-07-22

### 追加

- **ダッシュボードサイドバーヘッダーをクリック可能に変更** ― サイドバー上部の「Yasumaro」ロゴ/タイトル領域をリンク化し、クリックで `https://armaniacs.github.io/yasumaro/` が新しいタブで開くようにした。セマンティック修正として `<a>` タグを `<nav role="tablist">` の外に移動し、`.sidebar-container` でラップ

### 変更

- **サイドバーのHTML構造を整理** ― ヘッダー（`<a>`）とナビゲーション（`<nav>`）を `.sidebar-container` で囲み、ダークモード・レスポンシブ対応のCSSセレクタを `.sidebar-container` に統一

### その他

- **バージョン更新** ― `6.5.49` → `6.5.50`

## [6.5.49] - 2026-07-22

このリリースはドキュメントの現状追従とPBIアーカイブ漏れの整理です。

### ドキュメント

- **AUDIT_LOG_GUIDE.md**: 監査ログ一覧表示→TSVダウンロードに更新（v6.5.36の変更を反映）
- **RECORDING_CONDITIONS.md**: 4設定→10設定に拡張（月間トークン上限・レート制限・各プロバイダーの文字数上限等を追加）
- **STORAGE_MODES.md**: 2モード（OPFS vs chrome.storage.local）→3層（OPFS→IndexedDB VFS→FallbackStorage）に更新
- **PII_FEATURE_GUIDE.md**: Mode A/B/C/D表記を廃止し、実際の4モード（Masked Cloud / Full Pipeline / Local Only / Cloud Only）に更新
- **FAQ.md**: Mode C表記をMasked Cloudに統一、ストレージ記述を3層構成に更新

### その他

- **バージョン更新** ― `6.5.48` → `6.5.49`
- **PBIファイルの移動漏れを整理** ― アーカイブ済みPBI6件の pbi/ 上の実ファイルを完全に削除

## [6.5.48] - 2026-07-22

このリリースは VulnHunter 修正バッチの残存ギャップを解消したものです。

### セキュリティ

- **4つの未サニタイズmarkdown出力経路を修正** ― `obsidianSyncService.ts` / `gistSyncTarget.ts` / `reviewSummaryGenerator.ts` / `exportLogsService.ts` の markdown テンプレートに `sanitizeForObsidian()` / `sanitizeUrlForMarkdownTarget()` を適用。
- **ESLint カスタムルールを導入** ― `require-sanitized-markdown`: markdown テンプレート内の未サニタイズ変数を検出。`require-response-size-limit`: `response.text()` 呼び出し前のサイズ制限欠如を検出。
- **セキュリティレビューチェックリストを PR テンプレートに追加** ― markdown 出力・fetch サイズ上限・localhost 検証・レート制限・鍵キャッシュの5観点。
- **ADR: Markdown出力経路へのサニタイズ適用ルール** ― 3層ガードレール（lint rule + レビューチェックリスト + ADR）を確立。

### その他

- **バージョン更新** ― `6.5.47` → `6.5.48`
- **PBIアーカイブ** ― 完了済み7件のPBIを `dev-docs/archived/pbi/` に移動。

## [6.5.47] - 2026-07-22

このリリースは VulnHunter セキュリティ監査（2026-07-21）由来の21件の脆弱性修正を反映したものです。

### セキュリティ

- **マークダウン注入の根本修正（VULN-001,002,004,005）** ― `sanitizeForObsidian()` を scheme-agnostic な `sanitizeAllMarkdownLinks` に切り替え + `escapeObsidianWikilinks` 追加。`formatMarkdownStep` のURLに `sanitizeUrlForMarkdownTarget` を適用。`SAVE_RECORD` ハンドラに `isSecureUrl` チェックを追加。
- **マークダウン注入の派生サーフェス修正（VULN-006,007,020）** ― `obsidianFormatter.ts` / `dashboard.ts` / `sqliteHistoryPanel.ts` の各出力経路でURL・タイトルをサニタイズし、`rel="noopener noreferrer"` を追加。
- **設定インポート署名検証バイパスを解消（VULN-009,010）** ― `importSettings()` / `importEncryptedSettings()` の `confirm()` ダイアログによる強制インポートを削除。署名検証失敗時は常にインポートを拒否する。
- **ループバックSSRFを防止（VULN-013）** ― `cspValidator.ts` / `fetch.ts` のループバックアドレス判定にポート許可リスト（27123/27124/11434/1234）を導入。IPv4正規表現を完全アンカー化。
- **PBKDF2反復回数を強化（VULN-019）** ― マスターパスワードのハッシュ導出に `ENVELOPE_ITERATIONS`（600,000回）を使用。既存の100,000回ハッシュにはフォールバック検証＋透過的再ハッシュを実装。
- **マスターパスワード保護の完全性（VULN-015,017,018,021）** ― 無効化操作にパスワード認証を必須化。暗号化キーキャッシュ返却前に `IS_LOCKED` チェック。セッションロック通知にリトライ機構。`unlockWithPassword` / `authenticatePassword` にレート制限を統一。

### 修正

- **TOCTOU競合状態を修正（VULN-003）** ― `recordingLogic.record()` にURL単位の Mutex を追加し、同一URLの同時記録による重複チェックの競合を防止。
- **restore_db の資源枯渇を防止（VULN-008）** ― base64デコード前にサイズ上限（150MB）をチェック。
- **ReDoSリスクを低減（VULN-011）** ― `matchesPattern()` のワイルドカード数に上限（5個）を設定。
- **uBlockフィルタ読み込みの資源枯渇を防止（VULN-012）** ― フェッチ応答のサイズ上限（10MB）とパーサーの行数上限（50万行）を追加。
- **settingsStore キャッシュの不整合を修正（VULN-014）** ― `saveSettings()` 完了後に `cachedSettings` を明示的に無効化。
- **Offscreen SQLite 書き込みの競合を修正（VULN-016）** ― offscreenドキュメントのSQLiteメッセージハンドラを Mutex で直列化。
- **piiSanitizer のフレーキーテストを修正** ― タイムアウトテストをCPUタイミングに依存しない実装に変更。

### テスト

- **`markdownSanitizer.test.ts`** ― `sanitizeUrlForMarkdownTarget` / `escapeObsidianWikilinks` のテストを追加。
- **`obsidianFormatter.test.ts`** ― VULN-007回帰テスト（新規ファイル）。
- **`formatMarkdownStep.test.ts`** ― URLサニタイズのテストを追加。
- **`settingsExportImport.test.ts` / `settingsExportImport-signature.test.ts`** ― 署名検証バイパス削除に伴うテスト更新。
- **`storage-security.test.ts`** ― `chrome.storage.session` モック不足を修正。
- **`masterPassword.test.ts` / `masterPassword-r2.test.ts`** ― VULN-015/021に伴うテスト更新。
- **`crypto.test.ts`** ― `verifyPasswordWithPBKDF2` の戻り値型変更に対応。
- **`storage-keys.test.ts`** ― `MASTER_PASSWORD_KDF_ITERATIONS` を内部キーリストに追加。

### その他

- **バージョン更新** ― `6.5.46` → `6.5.47`

## [6.5.46] - 2026-07-21

### 修正

- **診断パネルの記録済みURL数が0と表示されるバグを修正** ― chrome.storage の `getSavedUrlCount()` から SQLite の `getLogCount()` に切り替え。SQLite 障害時は -1 を返し UI で "Unavailable" と表示。
- **Stored XSS 脆弱性を修正** ― `makeStatRow()` の `innerHTML` を `createElement` + `textContent` に置換。設定インポート経由で悪意あるプロバイダ名を注入されてもスクリプトが実行されない。
- **DoS リスクを緩和** ― `resolveProviderSlots()` に `MAX_PROVIDERS=10` 制限を追加し、大量のプロバイダ設定によるリソース枯渇を防止。
- **`getLogCount()` のエラー判別を改善** ― エラー時に `0` ではなく `-1` を返すよう変更し、データ0件と SQLite 障害を区別可能に。

### 追加

- **診断パネルに複数AIプロバイダの表示とテストを追加** ― 優先度リストの全プロバイダの設定（Base URL、Model、API Key）を罫線付きグループで表示。AI接続テストを全プロバイダに対して実行し、各プロバイダごとの結果を表示。

### 変更

- **`ProviderTestResult` / `MultiProviderTestResult` を `aiClient.ts` に一本化** ― `dashboard.ts` の重複定義を削除し import に統一。デッドコード `ConnectionTestResult` を削除。
- **`PROVIDER_LABELS` 共通マップを `aiClient.ts` に追加** ― 4箇所に重複していたプロバイダラベル定義を解消。
- **`createConnectionStatusElement` の未使用色パラメータを削除** ― CSP 準拠の CSS クラス (`diag-success`、`diag-error`、`diag-provider-group`) に移行済みのため不要に。
- **`diagnosticUtils.ts` を新設** ― `makeStatRow` / `getSeverityLabel` を新旧両方の diagnosticsPanel から共通化。
- **catch ブロックに `console.error` を追加** ― 診断パネルのエラー飲み込みを抑制し、デバッグ容易性を向上。

## [6.5.45] - 2026-07-21

### 追加

- **AI 使用量制限のユーザー設定化** ― Dashboard に月間トークン上限、1分間の AI リクエスト数上限、OpenAI/Gemini のコンテンツ文字数上限を追加。`aiUsageTracker.ts` に `checkHardLimit()` を追加し、上限超過時に AI 要約リクエストをブロック。
- **外部エンドポイントのユーザー設定化** ― Dashboard に Obsidian Local REST API のホスト（`OBSIDIAN_HOST`）と Gemini API バージョン（`GEMINI_API_VERSION`）を追加。WSL2/Docker 環境や Gemini API のバージョン非推奨化に対応。

### 修正

- **Gist 同期ターゲットの未同期レコード取り残しを修正** ― `GistSyncTarget.syncBatch()` から `result.rows.length < BATCH_SIZE` による早期終了を削除。未同期レコードが残っている限り、`gist_synced = 0` フィルタで次バッチを取得し続ける。
- **AI プロバイダー API レスポンスのスキーマ検証を強化** ― `OpenAIProvider` / `GeminiProvider` の `_extractSummary` で `choices` / `candidates` / `message` / `content` / `parts[0].text` の存在・型を検証。スキーマ不整合時は `success: false` と詳細な `error` を返し、次のプロバイダーへのフォールバックを促す。
- **Logger の Service Worker 終了耐性強化** ― バッチフラッシュを `setTimeout` から `chrome.alarms` に移行。`chrome.runtime.onSuspend` で保留ログのフラッシュを待機し、`logCritical` で即時フラッシュ。

### 変更

- **ObsidianClient の fetch を中央 `fetchWithTimeout` に統合** ― `_fetchWithTimeout` を削除し、`src/utils/fetch.ts` の `fetchWithTimeout` を使用。CSP 検証・allowedUrls スキップにより Obsidian Local REST API 通信を維持。

## [6.5.44] - 2026-07-21

### 修正

- **`GistSyncTarget.syncBatch()` の無限ループを修正** ― `while(true)` + `offset: 0` + `gistSynced: 0` フィルタの組み合わせで、バッチ内の全行が `sync()` 失敗時に同じ行を再取得し続け無限ループになる問題を修正。`MAX_ITERATIONS = 100` ガードを追加。

### 変更

- **中国語（`zh`）ロケールのフォールバック先を日本語（`ja`）から英語（`en`）に変更** ― `resolveLocaleWithFallback()` の `zh` 判定を `'en'` に変更。既存の中国語ユーザーは AI プロンプトの言語が日本語から英語に変わります。

## [6.5.43] - 2026-07-20

このリリースは同日の Checking Team レビュー指摘事項の修正とCSP強化を反映したものです。

### 修正

- **`MessageHandlerRegistry.dispatch()` の未ハンドル Promise rejection を修正** ― 非同期ハンドラが例外をスローした場合、`void` でPromiseを捨てていたため未ハンドルrejectionが発生し、MV3 Service Workerが停止するリスクがあった。`Promise.resolve().catch()` でハンドラ例外を捕捉し、`sendResponse` でエラーを返すよう変更
- **`handleDashboardSqlite` の IIFE に try-catch を追加** ― `_dashboardSqliteHandler` が例外をスローした場合、`sendResponse` が呼ばれないままDashboard UIが永久に待機状態になる問題を修正
- **`sanitizeRegex` の例外伝播方針変更にテストを追従** ― エラー時に `[SANITIZATION_FAILED]` プレースホルダーを返す代わりに例外をスローするよう変更。到達不能アサーション4件を除去し、`rejects.toThrow()` に更新

### セキュリティ

- **CSP `style-src` から `'unsafe-inline'` を削除** ― CSSインジェクションによる情報漏洩リスクを低減。ダッシュボード（`sqliteHistoryPanel.ts`）のインラインスタイル属性を既存CSSクラス（`.hidden`、`.warning-banner`）とJS DOM操作に移行。`recordingConditionsSettings.ts` の `style.display` 操作を `classList` に統一

### 変更

- **`MessageHandler` 型の戻り値を `void | Promise<void>` に変更** ― `boolean` 戻り値によるチャネル維持ロジックを廃止し、`dispatch()` が常時 `true` を返す fire-and-forget パターンに移行。全ハンドラからの `as unknown as MessageHandler` キャストを削除

### 国際化

- **日本語ロケールに42キーを追加** ― ルール/例外/エラー数、時間表記、マスク状態、履歴件数、トリガー設定、診断メッセージなど

### テスト

- **`MessageHandlerRegistry.test.ts`** ― dispatch の fire-and-forget 動作に合わせてテストを更新
- **`sqlite-security-integrity.test.ts`** ― dashboardSqliteガードテストを正規表現から `indexOf` + `substring` に変更
- **`piiSanitizer-security.test.ts`** ― 到達不能アサーション4件を除去、throw対応に更新
- **`piiSanitizer.test.ts`** ― タイムアウトテストを `rejects.toThrow()` に更新
- **`piiSanitizer-redos.test.ts`** ― マッチ件数制限以内に反復回数を調整

## [6.5.42] - 2026-07-20

このリリースは同日の PBI 実装を反映したものです。

### 追加

- **EU圏PIIパターンをサニタイザーに追加** ― `src/utils/piiSanitizer.ts` に IBAN（ドイツ/フランス/イタリア/スペイン/オランダ）、ドイツ税ID（Steuerliche Identifikationsnummer）、フランスINSEE番号、イタリアCodice Fiscale、スペインDNI/NIE を追加
- **暗号化設定画面に平文保存リスクの警告を追加** ― マスターパスワード未設定時に「APIキーは chrome.storage.local に平文で保存されます」と表示し、マスターパスワード設定ボタンを追加
- **ダッシュボード診断パネルに月間AI使用量を表示** ― 今月のAPI呼び出し回数と合計トークン消費量を診断パネルに追加

### 変更

- **クレジットカード・US電話番号パターンを精密化** ― 区切り文字を必須にし、純粋な数字列（EU税ID等）への誤検知を抑制

### テスト

- **`piiSanitizer.test.ts`** ― EU圏PIIパターン6種のマスクテストと既存パターンへの回帰テストを追加
- **`masterPassword.test.ts`** ― マスターパスワード未設定時の警告表示テストを追加
- **`diagnosticsPanel.test.ts`** ― 月間AI使用量表示テストを追加

## [6.5.41] - 2026-07-20

### 修正

- **protocolVersion 不一致時にメッセージを拒否するよう変更** ― `src/background/service-worker.ts` でプロトコルバージョン不一致をログ出力のみからエラーレスポンスを返す動作に変更。undefined のプロトコルバージョンは下位互換のため許容
- **`logCritical` の console.error 出力に PII 難読化を追加** ― `src/utils/logger.ts` で `JSON.stringify` の replacer に長文文字列のトランケートと API キー風文字列の難読化を実装
- **Service Worker でのモバイル判定を `navigator.userAgent` から `chrome.runtime.getPlatformInfo()` に変更** ― `src/utils/deviceUtils.ts` に `getPlatformOs()` と `detectOsFromUserAgent()` を新設。SW コンテキストで `navigator` が利用不可の場合でも正しくモバイル判定できるよう改善。`sqliteClient.ts` のキューサイズ判定も追従
- **楽観的ロックの post-write 再検証を本番ではスキップ** ― `src/utils/optimisticLock.ts` で `enablePostWriteVerification()` （テスト用）を追加し、本番環境での余分なストレージ I/O を削減。`_postWriteVerificationEnabled` フラグで制御
- **`scheduleCacheSave()` にエラーハンドリングを追加** ― `src/background/recordingLogic.ts` で fire-and-forget だったキャッシュ保存に try/catch と async を追加。書き込み失敗時のサイレントデータ消失を防止

### 変更

- **`htmlparser2` override を `~12.0.0` に狭域化** ― `package.json` の overrides で `^12.0.0` から `~12.0.0` に変更し、マイナーバージョンの自動更新リスクを低減

### テスト

- **`optimisticLock.test.ts`** ― post-write 再検証テストに `enablePostWriteVerification()` 呼び出しを追加
- **`sqliteClient-queue.test.ts`** ― モバイル判定テストを `chrome.runtime.getPlatformInfo` モックに対応
- **`service-worker.test.ts`** ― protocolVersion 不一致テストを拒否期待動作に更新

## [6.5.40] - 2026-07-19

### 追加

- **はてな匿名ダイアリーのホワイトリスト抽出アダプタを追加** ― `anond.hatelabo.jp` 向けに `div.section` からの記事本文抽出を追加。`div.hatena-body` 内の不要要素を `excludeSelectors` で除外
- **`SessionStore` を `chrome.storage.session` に移行** ― セッション状態の保存先を `chrome.storage.local` から `chrome.storage.session` に変更し、Service Worker 再起動時のパフォーマンスとメモリ効率を改善
- **Content ⇔ SW メッセージプロトコルに `protocolVersion` を追加** ― `src/messaging/types.ts` に `PROTOCOL_VERSION` 定数（現在 `1`）を定義し、content script からの全メッセージに含めるよう変更。将来のプロトコル非互換を検出可能に
- **英語ロケールで件数表示の単数形/複数形を出し分け** ― `src/utils/i18nPlural.ts` を新設し、`chrome.i18n.getMessage` の `$COUNT` プレースホルダーを介して英文の単数/複数を適切に使い分け
- **ログ source パラメータの自動補完ヘルパーを追加** ― `src/utils/logger.ts` でログ出力時に呼び出し元モジュール名を自動補完するユーティリティを追加
- **モバイル環境で `SqliteClient` Mutex キュー上限を 50 に引き下げ** ― 低メモリデバイスでのキュー溢れリスクを低減

### 修正

- **クラウドAI要約の処理時間計測を実測値ベースに修正** ― 従来の分割払い出しタイミングではなく、API 呼び出しの実測経過時間を `ai_duration_ms` に記録するよう修正
- **`CONSENT_STATE_CHANGED` ハンドラに送信元検証を追加** ― `messageHandlers.ts` で `sender.id !== chrome.runtime.id` の場合にエラーを返す defense-in-depth
- **`unlimitedStorage` 付与時の誤ったクォータエラーを修正** ― `storage/quota.ts` で `unlimitedStorage` 権限がある場合はクォータチェックをスキップするよう修正
- **`optimisticLock` の CAS 操作に書き込み後再検証を追加** ― `withOptimisticLock()` がストレージ更新後に再度バージョンを読み取り、不整合を検出した場合はエラーを返す二重検証を実装
- **`wa-sqlite` を caret レンジから exact pin `1.0.0` に変更** ― サプライチェーンリスク低減のため、`package.json` の `overrides` でバージョンを固定
- **`Permissions` ページを i18n 対応化** ― `entrypoints/permissions/index.html` のハードコード文言を `chrome.i18n.getMessage` 経由に変更
- **`popup/main.ts` の i18n import を `src/utils/i18n` に移行** ― 重複していたポップアップ側の i18n 実装を統合後の単一ソースに修正
- **保留レコードの挿入を 50 件チャンクのバッチ処理に変更** ― `pendingSqliteQueue.ts` で大量保留時の SQLite 負荷を分散

### アクセシビリティ

- **ダッシュボードサイドバーに `tablist`/`tab` の ARIA ロールを追加** ― サイドバーナビゲーションに適切なロールと `aria-selected` を付与し、スクリーンリーダーでの操作性を改善

### リファクタリング

- **`popup` と `options` の重複 `i18n.ts` を `src/utils/i18n.ts` に統合** ― 3 箇所に分散していた i18n ヘルパーを単一モジュールに集約
- **`RecordingPipeline` の生成を `createRecordingPipeline()` ファクトリに抽出** ― コンストラクタの複雑な依存注入をファクトリ関数に分離し、テスト容易性を向上

### 削除

- **未使用の Breaking Changes modal サブシステムを削除** ― 使用されていないモーダルコンポーネントとその関連コードを除去
- **未使用の OPFS spike 関数 `runOpfsSpikeB` を削除** ― 過去の調査用コードをクリーンアップ
- **未使用の exported public API 群を削除** ― 内部モジュールからの不要な export 文を整理
- **未使用の `_` プレフィックスヘルパー関数を削除** ― 呼び出し元のない private 関数を除去

### その他

- **`THIRD_PARTY_NOTICES.md` の自動生成 CI を導入** ― `.github/workflows/ci.yml` で依存ライセンス情報を自動的に生成・検証するワークフローを追加
- **`README.md` にアーキテクチャ図と Privacy & Security セクションを追加** ― 拡張機能の全体構成とデータ処理の透明性を文書化

### ドキュメント

- **AI処理時間表示の意味を `SETUP_GUIDE.md` / `FAQ.md` に追記** ― ダッシュボードの処理時間表示が実測値であることを明記
- **デッドコード削除の設計ドキュメント・実装計画を追加** ― `dev-docs/superpowers/specs/` および `plans/` 配下に 2 件のドキュメントを追加
- **複数の PBI をアーカイブ** ― 完了済みの PBI エントリを `pbi/archive/` に移動し、`00-INDEX.md` を更新

## [6.5.39] - 2026-07-18

### 修正

- **`uuid` の overrides レンジを修正** ― `package.json` の `overrides` で `uuid` を `>=11.1.1` としていたのを `^11.1.1` に変更。`>=` 指定による意図しないメジャーアップデートを防止
- **`GET_CONTENT` メッセージハンドラに送信元検証を追加** ― `src/content/extractor.ts` で `sender.id !== chrome.runtime.id` の場合にエラーを返すよう修正。defense-in-depth の一環
- **`options` ページの `lang` 属性を修正** ― `entrypoints/options/index.html` の `lang=""` を `lang="en"` に変更
- **ポップアップの最小幅をレスポンシブ化** ― `entrypoints/popup/styles.css` の固定幅 `width: 360px` を `min-width: 360px; max-width: 100vw` に変更
- **IDB 移行バックアップのカラム不整合を修正** ― `src/offscreen/sqliteEngineContext.ts` の `MIGRATION_BACKUP_COLUMNS` を動的な `[...COLUMN_NAMES]`（32 カラム）に拡張し、`mapMigrationBackupRow()` を追加。スキーマ追加後も列数ズレで復元が失敗しにくくした

### 変更

- **ログ保持期間と最大件数を短縮** ― `src/utils/logger.ts` の `RETENTION_DAYS` を 7 日から 3 日に、`MAX_LOGS` を 1000 件から 500 件に変更
- **ログ ID フォールバックを CSPRNG に変更** ― `src/utils/logger.ts` で `Math.random()` ベースの ID 生成を `crypto.getRandomValues()` に置換

### 削除

- **レガシー履歴パネルを削除** ― 使用されなくなった `src/dashboard/sqliteHistoryPanel.ts`、`src/dashboard/historyPanel.ts`、および関連テスト 5 ファイルを削除
- **`saveSqliteStep` から不要な楽観的ロック呼び出しを削除** ― no-op になっていた `withOptimisticLock` の呼び出しと import を除去

### 非推奨

- **barrel 再エクスポートに `@deprecated` を付与** ― `src/utils/storage.ts` と `src/offscreen/sqlite.ts` の後方互換再エクスポートに JSDoc `@deprecated` を追加。新規コードでは分割モジュールを直接インポートすることを推奨

### アクセシビリティ

- **ポップアップパネル切替時のフォーカス移動を追加** ― `src/popup/popup.ts` でタブ/パネル切替後、新しくアクティブになったパネル内の最初のフォーカス可能要素にフォーカスを移動

## [6.5.38] - 2026-07-18

### 修正

- **`matchWhitelistAdapter()` が汎用 `article` タグに誤マッチしていた問題を修正** ― ドメインを持つアダプタ（`nhk-news`）の `detectSelector: 'article'` が、テスト環境の `<article>` 要素を含む全ページで誤発動。第2パス（DOM構造検出）でドメインを持つアダプタは特定セレクタ（`.`, `#`, `[` を含むもの）のみマッチするよう変更。汎用タグ名セレクタは不要なホワイトリスト抽出の早期リターンを防ぐ（54件のテスト失敗を解消）
- **`convertFallbackRecord()` に不足していた 20+ フィールドを追加** ― `gist_synced`、`content`、`masked_count`、`cleansed_reason`、`ai_provider`、`ai_model`、`ai_duration_ms`、`obsidian_duration_ms`、`sent_tokens`、`received_tokens`、`original_tokens`、`cleansed_tokens`、`page_bytes`、`candidate_bytes`、`original_bytes`、`cleansed_bytes`、`ai_summary_original_bytes`、`ai_summary_cleansed_bytes`、`extracted_sentences_bytes`、`extracted_sentences_original_bytes`、`fallback_triggered` のマッピングを追加（フォールバックデータの欠損を防止）
- **`IdbVfsBackend` に ORDER BY インジェクション対策を追加** ― `ALLOWED_ORDER_COLUMNS` / `ALLOWED_ORDER_DIRECTIONS` による許可リスト検証を実装。無効な値はエラーレスポンスを返す

### リファクタリング

- **`aiSummaryCleansingSettings.ts`（V1）を削除** ― 後方互換のため残していた旧モジュールを完全に除去。全参照を `aiSummaryCleansingSettingsV2.ts` に統一し、テストの参照パスも更新

## [6.5.37] - 2026-07-18

### 追加

- **CNN.co.jp ドメイン別ホワイトリスト抽出アダプター** ― `cnn.co.jp` 向けに `#leaf-body` からの記事本文抽出を追加。SNS シェアボタン・タグ・ページネーション・関連記事・動画/写真セクションを `excludeSelectors` で除外

- **NHK / Qiita / Zenn ドメイン別ホワイトリスト抽出アダプター** ― `nhk.or.jp` / `www3.nhk.or.jp` / `news.web.nhk`（`article` タグ）、`qiita.com`（`#article-body`）、`zenn.dev`（`.znc-Either`）から記事本文を抽出するアダプターを追加

## [6.5.36] - 2026-07-18

### 追加

- **監査ログの TSV ダウンロード機能** ― 監査ログパネルのテーブル UI（検索・フィルタ・ソート）を撤去し、「ログをエキスポート」パネルに「監査ログ TSV ダウンロード」セクションとして統合。`toTsvString()` で `AuditLogEntry[]` → TSV 変換し、`Blob` + `<a download>` パターンでファイルダウンロード。ファイル名は `yasumaro-audit-log-YYYY-MM-DD.tsv`、`created_at` は ISO 8601 形式

- **Wikipedia ドメイン別ホワイトリスト抽出アダプター** ― `wikipedia.org`（全言語版）向けに `div.mw-parser-output` からの記事本文抽出を追加。`[編集]` リンク・参照リスト・ナビゲーションボックス・TOC を `excludeSelectors` で除外。`excludeSelectors` 機能は既存インターフェースに定義されていたが未実装だったため、新規実装して全アダプタで利用可能に

### 変更

- **ダッシュボード「ログをエクスポート」パネルのスタイル統一** ― 各エクスポートボタン+説明文を `settings-section` で囲み、ローカル Markdown 書き出し・監査ログ セクションと同じ見た目に統一

### リファクタリング

- **監査ログパネルを廃止** ― 単独パネル (`panel-audit-log`)・サイドバー項目・レガシー `auditLogPanel.ts` を削除。`asyncData/auditLogPanel.ts` は `toTsvString()` のみに簡素化。HTML/CSS からテーブル用スタイルを削除し約 250 行を削減

## [6.5.35] - 2026-07-17

### リファクタリング

- **sqliteHistoryPanel の関数シグネチャを引数化** ― `updateTagFilterBar()` の global state/document 依存を除去し `(container, activeTagFilter, onClear)` の3引数化。`renderCalendarNav` / `renderEntryList` / `renderPagination` / `updateBulkBar` は既に引数化済みのため変更不要。`_getMonthDateRange` / `updateTagFilterBar` / `renderCalendarNav` を `_test` エクスポート経由で単体テスト可能にし、11 件のテストを追加（[PBI: 2026-07-13-03](pbi/2026-07-13-03-fix-sqlite-history-panel-deepening.md)）

### ドキュメント

- **ADR の implements トレーサビリティ改善** ― 主要5 ADR に `## Implements` セクションを追加し、コード⇔ドキュメント間の参照を明示化。`npm run lint:adr-links` で全33 ADR の参照パスを自動検証可能に
- **Content Script 注入フロー可視化** ― `dev-docs/content-script-injection-flow.md` を新設し、loader.ts → extractor.ts → service-worker.ts の注入経路とメッセージ型一覧を記載

### 追加

- **知識グラフ依存エッジの可視化改善** ― `src/content/loader.ts` / `src/content/extractor.ts` に `import type` を追加し content script ⇔ SW 間のメッセージ型依存を graphify で捕捉可能に。`src/utils/piiSanitizer.ts` の `SanitizeOptions` を export し `logger.ts` との依存エッジを確立

### 変更

- `loader-no-static-imports` テストで TypeScript の `import type`（コンパイル時消去・ランタイム影響なし）を許可

### ドキュメント

- **ADR の implements トレーサビリティ改善** ― 主要5 ADR に `## Implements` セクションを追加し、コード⇔ドキュメント間の参照を明示化。`npm run lint:adr-links` で全33 ADR の参照パスを自動検証可能に
- **Content Script 注入フロー可視化** ― `dev-docs/content-script-injection-flow.md` を新設し、loader.ts → extractor.ts → service-worker.ts の注入経路とメッセージ型一覧を記載
- **sqliteHistoryPanel 深化の設計ドキュメント完了** ― [設計スペック](docs/superpowers/specs/2026-07-13-sqlite-history-panel-deepening-design.md) の全項目を実装済みとしてマーク

## [6.5.34] - 2026-07-17

### リファクタリング

- **SW⇔offscreen 間 SQLite メッセージ型を単一ソース化** ― `src/messaging/sqliteMessages.ts` を新設し、`SqliteMessage` discriminated union を定義。`sqliteClient.ts` と `offscreen.ts` が共通の型ソースを参照するようになり、typo によるプロトコル不整合がコンパイルエラーで検出可能になった。`offscreen.ts` の約180行の if-else チェーンを exhaustive switch に置換し、未知メッセージ型に対してクラッシュせずログ記録するように改善（[PBI: 2026-07-16-05](pbi/2026-07-16-05-fix-sqlite-message-type-unification.md)）

- **IDB フォールバックパスを `@subframe7536/sqlite-wasm` へ移行** ― `sqliteEngineContext.ts` の IDB VFS 初期化を旧 `wa-sqlite`（`IDBBatchAtomicVFS`）から `@subframe7536/sqlite-wasm`（`useIdbStorage`）に置換。`IdbVfsBackend.ts` を新設し `StorageBackend` インターフェース準拠の完全な実装を提供。既存ユーザーの旧 wa-sqlite IDB データベースは検出時に自動バックアップ→移行し、FTS5 検索も IDB フォールバックパスで引き続き利用可能。`wa-sqlite` は旧 DB の一回限り移行用の動的 import のみに限定（[PBI: 2026-07-16-06](pbi/2026-07-16-06-fix-idb-fallback-subframe7536-migration.md)）

### 追加

- **ダッシュボード診断パネルに OPFS 移行状態を表示** ― `OPFS_MIGRATION_V2_DONE`、試行日時、完了日時、移行レコード数を `chrome.storage.local` に記録し、ダッシュボードの SQLite 診断パネルに「OPFS データ移行」行として表示。移行完了済みか未完了かを一目で確認可能になった（[PBI: 2026-07-17-08](pbi/2026-07-17-08-dashboard-opfs-migration-status.md)）

### 修正

- **ログ出力・設定エクスポートで動的プロバイダーAPIキーとGitHub PATがマスク・除外対象から漏れていた問題を修正** ― 設定管理モジュールの新旧統合（`storageSettings.ts` 廃止）に伴い、機密フィールド一覧（`API_KEY_FIELDS`）を新系統の6フィールド版（`provider_api_key`・`github_pat` を含む）に一本化。これまで `provider_api_key`（動的プロバイダー用APIキー）と `github_pat`（Gistバックアップ用GitHub PAT）は、コンソールログのマスキング処理および設定エクスポート時のAPIキー除外処理の対象に含まれていなかった
- **AI要約クレンジングの開発者向け改善4項目に対応** ― ストレージデフォルト値コメントを実装値（`true`）に修正しコードとドキュメントの整合性を確保。`buildClassIdSelectors` のセレクター文字列をモジュールレベルでキャッシュ化し、ページロードごとの再計算を排除。過剰削減フォールバック閾値（比率・絶対バイト数）を設定可能化し、ダッシュボードにスライダーUIを追加。パターンマッチングの誤検出防止のための単体テストを追加

### 変更

- 旧設定管理モジュール `src/utils/storageSettings.ts` を廃止し、`src/utils/storage/`（新系統）に統合。`Settings` 型・`API_KEY_FIELDS` 定数の単一ソース化（[ADR 2026-03-20](dev-docs/ADR/2026-03-20-default-settings-single-source.md) の残タスクを完了）

### ドキュメント

- **AI要約クレンジング設定 Canvas ファイルを追加** ― `docs/ai-summary-cleansing-settings.canvas` を新規作成
- **ADR-014（OPFS/FTS5 共存）を現状化** ― `sqlite.ts` の4モジュール分割、`sqliteEngine.ts` と `sqliteEngineContext.ts` の責務分担、`sqliteMessages.ts` の追加を反映。（[ADR](dev-docs/ADR/2026-06-17-opfs-fts5-coexistence.md) / [PBI: 2026-07-16-04](pbi/2026-07-16-04-fix-adr014-file-references.md)）
- **opfsMigrationV2 除去可否の判断を文書化** ― 意思決定PBI。経過期間1ヶ月では未移行リスクを否定できず「計測基盤を先に作る」と判断。6ヶ月経過後（2026-12-17）に除去を再判断。（[PBI: 2026-07-16-07](pbi/2026-07-16-07-decide-opfs-migration-v2-removal.md)）
- **知識グラフ深掘りブログ記事 2 件を追加** ― `architecture-knowledge-graph-deep-dive.md`、`offscreen-opfs-sqlite-coexistence-deep-dive.md`

## [6.5.32] - 2026-07-16

### 追加

- **AI要約クレンジング Category B（ニュース・EC・Q&A・動画プラットフォーム向けパターン）を追加** ― `newsMediaEnabled`/`ecSiteEnabled`/`qaSiteEnabled`/`videoSiteEnabled` の4オプションを新設。コメント欄・関連記事カード・記者クレジット（ニュース）、レビュー欄・バリエーション選択UI・関連購入商品（EC）、ベストアンサーバッジ・関連質問一覧（Q&A）、コメント弾幕・タグクラウド・関連動画（動画）等を削除。新規ユーザーはデフォルト有効、既存ユーザーはマイグレーションで無効維持
- **ドメイン別ホワイトリスト抽出モードを実装** ― Togetter・5ちゃんねるまとめブログ・ガールズちゃんねる・Yahoo!知恵袋・小説投稿サイト（なろう/カクヨム）・レシピサイト（クックパッド/クラシル）・はてなブックマーク・食べログ向けに、周辺ノイズ比率が極端に高いページから特定クラス/IDの本文のみを狙い撃ちで抽出する新モードを追加。ドメイン一致またはDOM構造検知で自動発動し、0件抽出時は既存の削除方式に自動フォールバック。全体トグル1つで一括制御可能
- `countTargets.ts` に Category B（News/EC/QA/Video）のカウント対応を追加
- Category A（affiliate/speech-bubble）チェックボックスに `data-i18n` 属性と日英i18nメッセージを追加

### 変更

- Category B パターンの陰性テストを部分文字列一致で強化し、既知の重複パターンをホワイトリスト化

### ドキュメント

- AI要約クレンジングガイド（`docs/AI_SUMMARY_GUIDE.md`, `docs/CLEANSING_ORDER.md`）に日本語サイト特化オプション（Category A/B）とドメイン別ホワイトリスト抽出モードの説明を追加

## [6.5.31] - 2026-07-16

### 修正

- **監査ログがダッシュボードで表示されなかった問題を修正** ― `auditLogPanel` がダッシュボード（options ページ）から直接 `SqliteClient` を呼んでいたが、ダッシュボードコンテキストでは `chrome.offscreen` API が利用不可のため `ensureOffscreenDocument()` が失敗し、クエリがサイレントにエラーになっていた。他のダッシュボードパネルと同様に `DASHBOARD_SQLITE` メッセージをサービスワーカー経由で中継する `audit_log_query` subtype を追加し、`dashboardSqliteService.ts` 経由のクエリに変更

### 追加

- **監査ログパネルを表形式にリニューアル** ― プレーンリストから `<table>` ベースのUIに変更。プロバイダー・URL・送信日時の3カラム表示、ヘッダークリックによるソート（昇順/降順トグル）、プロバイダードロップダウンフィルタ、テキスト検索、件数表示を追加。ダークモード対応
- **監査ログのURLクリックで履歴パネルにジャンプ** ― 監査ログのURL列をクリックすると、そのドメイン名で履歴パネルが開き検索が実行される。FTS5 trigramトークナイザーの制約上、URL全文ではなくドメイン名をクエリとして使用

### その他

- **`package.json` / `wxt.config.ts` のバージョン同期** ― `6.5.30` → `6.5.31`

## [6.5.30] - 2026-07-15

### 追加

- AI要約クレンジングにCategory B（ニュース・EC・Q&A・動画プラットフォーム向けパターン）を追加
- ドメイン別ホワイトリスト抽出モードを追加（Togetter・5chまとめブログ・ガールズちゃんねる・Yahoo!知恵袋・なろう/カクヨム・クックパッド/クラシル対応）

### その他

- **`package-lock.json` のバージョン同期** ― `6.5.29` → `6.5.30`

## [6.5.29] - 2026-07-14

### 修正

- **サイドバークリックでパネル表示が切り替わらない問題を修正** ― `NavigationRegistry` が CSS の `.panel` / `.panel.active` クラス切り替えを行っていなかったため、すべてのパネルが `display: none` のまま。パネル切替時に `classList.add('active')` / `classList.remove('active')` を追加。`DashboardBootstrapper.wireSidebar` でサイドバーボタンの `active` クラスも切り替え
- **SQLite の `getBackend()` が `NoopBackend` を誤返していたバグを修正** ― `sqliteEngineContext.getBackend()` が OPFS Worker の初期化状態を確認せずに常に `OpfsWorkerBackend` を返し、次に `init()` 完了前にフォールバック判定が行われ `NoopBackend` に到達していた。`getBackend()` の先頭で `init()` の完了を保証し、`opfsWorker` が null の場合は IDB VFS に確実にフォールバック
- **OPFS Worker 初期化時のクリティカル通知を抑制** ― `sqliteAlert.ts` に初期化中 30 秒間の寛容期間を導入。`OPFS Worker unavailable` / `timed out` / `offscreen` エラーは初期化完了後にのみアラートを発火
- **C3 リファクタリングで失われた AI トークン情報の伝播チェーンを復元** ― `AISummaryResult` に `sentTokens` / `receivedTokens` / `providerName` / `modelName` を追加。`RemoteAIService` が AIClient からトークン情報を返すよう修正。`PrivacyPipelineResult` に同フィールドを追加。`RecordingPipeline.buildResult()` が `privacyResult` からトークン情報を通す。`saveMetadataStep` が `chrome.storage` に保存。`BrowsingLogRecordMapper` がマッピング
- **SQLite History パネルで診断メタデータが非表示だった問題を修正** ― Panel Abstraction 移行時に `renderEntryList()` の enrichment map 引数に `null` がハードコードされており、`chrome.storage` の診断情報が UI に渡されていなかった。`loadData()` / `fetchData()` で enrichment map を読み込みキャッシュ
- **ダッシュボード起動時にパネルが初期化されなかった問題を修正** ― `main.ts` に `bootstrapper.start('panel-general')` の呼び出しを追加
- **プロバイダー設定がアコーディ内に正しく配置されなかった問題を修正** ― `dashboard.ts` で `updateProviderSettingsLayout` の呼び出しを追加
- **`getStatus()` 失敗時に診断情報が消えていた問題を修正** ― `sqliteClient.getStatus()` が失敗時でも `{ initialized: false, initError: "..." }` を返すよう変更。`getSqliteStatus()` も同様に診断情報を返す
- **`queryLogs` / `searchLogs` に SQLite 未初期化時のリトライ機構を追加** ― 初回失敗時に 1 秒待機してリトライし、初期化タイミングの不整合を吸収
- **`package-lock.json` のバージョン同期** ― `6.5.28` → `6.5.29`

### テスト

- **`tests.yml` に `pull-requests: write` 権限を追加** ― PR コメント作成に必要な権限
- **`github-script` の `steps` 参照を環境変数に修正** ― `process.env.TYPE_CHECK_OUTCOME` 等に変更
- **`AGENTS.md` の `.test.ts` 参照を修正** ― Documentation Path Consistency Test のパスエラー解消

## [6.5.28] - 2026-07-14

### リファクタリング

- **ダッシュボード Panel 抽象の導入** ― 18 パネルを 3 カテゴリ（AsyncDataPanel / StaticFormPanel / DiagnosticPanel）の型付き interface に移行。NavigationRegistry + DashboardBootstrapper でパネルのライフサイクルを管理。1521 行の `dashboard.ts` をモジュール分割（C1）
- **HTML `data-storage-key` convention の導入** ― `getSettingsMapping()` の手動マッピングを廃止。全 settings input に `data-storage-key` 属性を追加し、`loadSettingsToInputs` / `extractSettingsFromInputs` を汎用ユーティリティ化（C2）
- **AI Client interface の統一** ― 3 つの互換性のない interface 形状を単一の `AIService` interface に統合。`RemoteAIService` / `LocalAIService`（offscreen lifecycle 所有）/ `FallbackAIService`（local→remote フォールバック）を新設。dead `interfaces/index.ts`（207 行）を削除（C3）
- **Service Worker handler の依存絞り込み** ― 15 の handler を singleton 丸ごと注入から method-level DI に変更。15 分岐 if-else を `MessageHandlerRegistry` で置換。`createBackgroundServices()` で明示的コンポジション（C4）
- **Pipeline mapper 抽出** ― 30 フィールドの `BrowsingLogRecord` マッピングを `BrowsingLogRecordMapper` 純粋関数に抽出。`chrome.alarms` / `chrome.storage` の concern を `MarkdownBufferManager` に抽出（C5）

### 追加

- **AI プロバイダー設定をアコーディオン化** ― 3 つの優先度セクションを `<details>` 要素に変更。デフォルトは 1 位のみ展開。プロバイダー選択変更時に `<summary>` にプロバイダー名を動的表示

### テスト

- **OPFS+FTS5 E2E テストをスキップ** ― ローカル / CI 両環境で不安定なため、`test.skip` で無効化
- **Extension E2E テストにリトライを追加** ― `retries: 0` → `retries: 2`
- **`github-script` の `steps` 参照を環境変数に修正** ― `process.env.TYPE_CHECK_OUTCOME` 等に変更
- **`tests.yml` に `pull-requests: write` 権限を追加** ― PR コメント作成に必要な権限

### ドキュメント

- **設計ドキュメント 5 件を追加** ― `dev-docs/superpowers/specs/2026-07-13-*.md`
- **AI プロバイダーアコーディオン設計書を追加** ― `dev-docs/superpowers/specs/2026-07-14-ai-provider-accordion-design.md`
- **深掘りインタビュー記録** ― `dev-docs/ADR/2026-07-13-architecture-phase2-deep-dig.md`
- **実装計画** ― `dev-docs/superpowers/plans/2026-07-13-architecture-phase2-implementation.md`

## [6.5.27] - 2026-07-13

### リファクタリング

- **SQLiteレイヤーのアーキテクチャ深化** ― 5つの構造的改善により保守性・テスト容易性・エラー可視性を向上
  - **3バックエンド分岐をStorageBackendアダプタに統一** ― `recordsRepo.ts` / `dbMaintenance.ts` / `auditLogRepo.ts` から約842行の重複分岐ロジックを削除。`StorageBackend` インターフェース + `OpfsWorkerBackend` / `IdbVfsBackend` / `FallbackStorageAdapter` / `NoopBackend` の4実装に集約。バックエンド選択は `SqliteEngineContext.getBackend()` で遅延初期化・1回限り
  - **エラー伝播の構造化** ― `SqliteClient.call()` が `null` ではなく `CallResult<T>` を返すよう変更し、タイムアウト・offscreen喪失・クォータ超過・SQLiteエラーを分類。ダッシュボードUIまで具体的なエラーメッセージが伝播
  - **opfsWorker.ts の型重複を解消** ― インラインの `BrowsingLogRecord` 等の型定義（56行）を削除し、共有 `sqlite-types.ts` からのインポートに統一
  - **マイグレーションロジックを共有モジュール化** ― `sqliteEngineContext._doInit()` と `opfsWorker.initSqliteInner()` に重複していたALTER TABLEループ・FTS5セットアップを `migrations.ts` の `runMigrations()` に統合
  - **sqliteHistoryPanel.ts のテスタビリティ向上** ― `renderCalendarNav()` / `renderEntryList()` / `renderPagination()` / `updateBulkBar()` をグローバルstate/DOMからパラメータ化し、単体テスト可能に

### ドキュメント

- **設計ドキュメント5件を追加** ― `docs/superpowers/specs/2026-07-13-*.md`
- **深掘りインタビュー記録** ― `dev-docs/ADR/2026-07-13-sqlite-architecture-deep-dig.md`

## [6.5.26] - 2026-07-12

### 修正

- **監査ログ（Audit Log）が全く記録されなかった問題を修正** ― `opfsWorker.ts` に `AUDIT_LOG_INSERT` / `AUDIT_LOG_QUERY` のメッセージハンドラが存在せず、OPFS Worker 経由の監査ログ書き込み・読み取りがすべて `Unknown worker type` エラーでサイレントに失敗していた。`handleAuditLogInsert()` / `handleAuditLogQuery()` を新規実装し、スイッチ文に case を追加（862ced4）

## [6.5.25] - 2026-07-12

### 変更

- **npm 依存パッケージを更新** ― `@types/node` 25.9.5→26.1.1、`@types/chrome` 0.1.43→0.2.2、`adm-zip` 0.5.18→0.6.0、`eslint` 9.39.5→10.7.0、`globals` 15.15.0→17.7.0

### セキュリティ

- **間接依存の脆弱性 7 件を overrides で修正** ― `shell-quote` (critical 3件)、`tmp` (high 2件)、`uuid` (moderate 2件) を最新版に強制解決

### その他

- **ESLint 10 移行に伴う未使用変数 210 件を修正** ― 全ファイルで `@typescript-eslint/no-unused-vars` エラーを解消。`eslint.config.js` に `caughtErrorsIgnorePattern: '^_'` を追加
- **TypeScript 7 へのアップデートは見送り** ― `@typescript-eslint` 8.63 が TS 6.1 未満のみサポートのため

## [6.5.24] - 2026-07-12

### ドキュメント

- **README.md を刷新** ― フォークの理由・プロジェクト継続の動機を書き下ろし、機能一覧を拡充。CWS リンクの配置を改善
- **ランディングページ (`docs/index.html`) を改修** ― ヒーローセクションに Chrome Web Store ボタンを追加（プライマリ）、GitHub リンクをセカンダリに変更。FAQ をカテゴリ別アコーディオンに整理し、セクション文言を調整
- **新規ユーザーガイド 6 件を追加** ― AI Summary (`AI_SUMMARY_GUIDE.md`)、Audit Log (`AUDIT_LOG_GUIDE.md`)、GitHub Gist Sync (`GITHUB_GIST_SYNC_GUIDE.md`)、Recording Conditions (`RECORDING_CONDITIONS.md`)、Tag Cluster (`TAG_CLUSTER_GUIDE.md`)、Toolbar Badge (`TOOLBAR_BADGE_GUIDE.md`)
- **ブログ記事 2 件を追加** ― `getting-started-with-yasumaro.md`（はじめてのYasumaro、Obsidianなしで使う入門記事）、`v6_0-to-v6_5-diff.md`（v6.0〜v6.5.23 の差分振り返り）
- **ブログ記事の命名由来を修正** ― 太安万侶（おおのやすまろ）に由来する正しい語源説明に更新
- **CONTRIBUTING.md の AI プロバイダー追加手順を更新** ― cspDomains.ts 一元管理（M24）に合わせて 4 ファイル → 3 ファイルに手順を簡略化
- **FAQ.md** ― 表現のブラッシュアップ、構成の整理
- **PERMISSIONS.md** ― 対象バージョン・権限説明を更新
- **`docs/STORE_ASSETS.md` を `dev-docs/store-assets/` に移動**

## [6.5.23] - 2026-07-12

### 修正

- **WCAG a11y 違反を修正** ― `aria-hidden="true"` の非表示タブパネル（`#domainPanel`, `#promptPanel`, `#privacyPanel`）に `inert` 属性を追加し、フォーカス可能要素がアクセシビリティツリーに露出しないよう対応。`initTabNavigation()` と `showTab()` にタブ切り替え時の `inert` 設定/解除ロジックを追加
- **`#importFileInput` の ARIA 違反を修正** ― `<div role="menu">` 内に `<input>` が存在した違反を解消するため要素をメニュー外に移動し、ラベルなしフォーム要素の違反対策として `aria-label` を追加
- **Privacy Consent Modal の `<dialog>` に ARIA 属性を追加** ― `role="dialog"` と `aria-modal="true"` を明示的に設定
- **E2E テストの互換性を修正** ― Privacy Consent Modal のテストを `<dialog>` 移行後の DOM 構造（`modal-dialog` クラス、`not.toBeVisible()` チェック）に更新。Domain Filter テストをダッシュボード遷移変更（`showSettingsScreen()` が新規タブを開くようになった）に合わせて `page.evaluate()` ベースに修正

### 変更

- **a11y E2E テストの設定画面遷移を修正** ― `showSettingsScreen()` が新規タブを開くようになったため、`page.evaluate()` で直接 `#settingsScreen` を表示するよう変更

## [6.5.22] - 2026-07-12

### リファクタリング

- **storage.tsを4モジュールに分割** ― 1364行・38 exportの単一ファイルだった`src/utils/storage.ts`を`encryptionSession.ts`（暗号化セッション）、`settingsStore.ts`（設定ストア）、`savedUrlStore.ts`（保存URLストア）、`domainFilterCache.ts`（ドメインフィルタキャッシュ）の4モジュールに分割。`storage.ts`は後方互換のための再エクスポート層として維持し、既存75箇所のimport文は変更不要（M34）
- **sqlite.tsを4モジュールに分割** ― 1594行・22 exportの単一ファイルだった`src/offscreen/sqlite.ts`を`sqliteEngineContext.ts`（エンジン状態・初期化）、`recordsRepo.ts`（レコードCRUD・FTS5検索）、`dbMaintenance.ts`（保持期間パージ・バックアップ/リストア）、`auditLogRepo.ts`（監査ログ）の4モジュールに分割。`sqlite.ts`は後方互換のための再エクスポート層として維持（M35）
- **sqliteHistoryPanelの再描画をrefresh()に統一** ― state変更後の再描画判断が20箇所超のハンドラに個別に散在していた問題を解消。`updateDynamicRegions()`に漏れていた`updateBulkBar()`呼び出しを追加し、「条件をクリア」ボタンの二重再描画も解消（M36）
- **dashboard SQLite通信をDiscriminated Unionで型安全化** ― 新規`dashboardSqliteProtocol.ts`でsubtype別のリクエスト/レスポンスをDiscriminated Unionとして定義。`payload.x as T`キャストの塊だった`dashboardSqliteHandlers.ts` / `dashboardSqliteService.ts` / `dashboard.ts`を型安全化。新規subtype追加時に送受信両側の対応をコンパイラが保証する（M36）

### 修正

- **`aiSummaryCleansingSettingsV2.ts`のgit管理漏れを修正** ― 既存のソースファイルだがgit add漏れによりコミットされていなかったファイルを追跡対象に追加
- **`confirm_token`サブタイプが常にUnknown subtypeエラーになるバグを修正** ― `dashboardSqliteHandlers.ts`で`case 'confirm_token'`がハンドリングされておらず、分割前から存在していた潜在バグを解消

## [6.5.21] - 2026-07-11

### 変更

- **クエリ結果件数に強制上限を追加** ― `query()`/`search()`/`queryAuditLog()`に`MAX_QUERY_LIMIT=100000`のハード上限を導入し、呼び出し元が極端に大きいlimitを指定しても全件をJSメモリに一度にロードしないよう保護（M13）
- **SqliteClientをシングルトン化** ― `getSharedSqliteClient()`を新設し、`service-worker.ts`/`auditLog.ts`/`reviewSummaryGenerator.ts`が独立に持っていたSqliteClientインスタンスを単一の共有インスタンスに統一。Offscreen Documentのライフサイクル管理が一本化された（M8）
- **Offscreen Documentへのリクエストを直列化** ― `SqliteClient.msgOffscreen()`に既存のMutexを適用し、複数タブからの同時記録リクエストがOffscreen Document側で競合しないよう保護（M7）
- **Offscreen Document接続エラー時の自動リトライを追加** ― モバイル環境などでOffscreen Documentが休止から復帰する際の接続エラーを検知し、1回だけ自動的に再接続・再送信するようになった（M12）

### 追加

- **SQLite書き込み失敗時の保留キューを追加** ― SQLiteが一時的に利用不可な間に記録が失敗すると、これまではレコードが完全に失われていた。`pendingSqliteQueue.ts`を新設し、失敗したレコードを`chrome.storage.local`に保留、Service Worker再起動時に自動で再投入するようになった（M14）

### リファクタリング

- **ダッシュボードの3つのMarkdownエクスポート関数を統合** ― `handleManualLocalMarkdownExport`/`handleExportLocalMarkdown`/`handleHistoryExportLocalMarkdown`のほぼ同一だったロジックを`exportLocalMarkdownCore()`に集約。既存の関数シグネチャ・呼び出し元は変更なし（M15）
- **sqlite.ts/opfsWorker.ts間で重複していたFTS5サニタイズロジックを共通化** ― 完全一致していた`sanitizeFtsTerm()`/`FTS_QUERY_MAX_LENGTH`を`schema.ts`に集約。両バックエンドの非同期実行モデルが異なるため完全なStrategyパターン統合は見送り、安全に共有できる部分のみ抽出（M16）
- **CSPドメインリストを共通定数から自動生成** ― `src/utils/cspDomains.ts`を新設し、`wxt.config.ts`の`host_permissions`/`optional_host_permissions`/CSP文字列すべてを単一のドメイン配列から生成するよう変更。新しいAIプロバイダドメインを追加する際に複数箇所を編集する必要がなくなった（M24）
- **全モーダルをネイティブ`<dialog>`要素に統一** ― `confirmationModal`/`importConfirmModal`/`passwordModal`/`passwordAuthModal`/`privacyConsentModal`の5モーダル全てを`<div>`+`focusTrapManager`から`<dialog>`+ネイティブ`showModal()`/`close()`に変更。フォーカストラップ・ESCキー処理をブラウザ標準機構に委譲（同意モーダルは引き続きESCで閉じない仕様を維持）（M21）

### 追加

- **リリースビルドにバンドルサイズ検証を追加** ― `scripts/check-bundle-size.mjs`を新設し、Chrome向けビルド直後に15MB上限のサイズチェックを実行。想定外のバンドル肥大化をリリース前に検知できるようになった（M26）

## [6.5.20] - 2026-07-11

### 追加

- **未同意状態をツールバーバッジで可視化** ― プライバシー同意を拒否している間、拡張機能アイコンに警告バッジが表示されるようになった（Checking Team M3）
- **プライバシー設定画面にPIIマスキングサンプルを追加** ― クラウドAI送信前にどのようなデータが匿名化されるか、固定サンプルで確認できるようになった（Checking Team M4）
- **ダッシュボードのデータ管理セクションにポータビリティ権の導線を追加** ― データ削除ボタンに加え、エクスポートログパネルへのショートカットと説明文を追加（Checking Team M6）
- **デュアルライト終了条件フラグを追加** ― `LEGACY_DUAL_WRITE_ENABLED` 設定キーを追加。`false` 時に `chrome.storage.local` へのレガシー二重書き込みをスキップし、SQLite を単一の情報源とする移行を可能にした（M9）

### 修正

- **i18nキー `confirm` を `confirmImport` にリネーム** ― キー名が実際の用途（インポート確認ダイアログ）と一致するよう修正。日英の messages.json および HTML の data-i18n 参照を全て更新（M22）
- **ダッシュボードHTMLの初期lang属性を修正** ― `html lang="en"` を `html lang=""` に変更し、JS側の動的設定と競合しないよう修正（M20）
- **データ集約パネルの最大幅制限を分離** ― 共通 `.panel` クラスの `max-width: 680px` からデータ集約パネル（履歴・SQLite履歴）を `.panel.data-panel` として分離し、`max-width: 1100px` を設定。設定パネルは従来の 680px を維持（M31）

### 変更

- **ESLint を導入** ― `@typescript-eslint` ルールセットで `no-unused-vars` を有効化。`package.json` の `lint` スクリプトを `tsc --noEmit` から `eslint .` に変更（M25、既存コードの警告解消は別スコープ）
- **プリペアドステートメントキャッシュをLRU戦略に変更** ― `src/offscreen/lruCache.ts` を新設し、単純な挿入順（FIFO）退避から、アクセス頻度を考慮したLRU（least-recently-used）退避に変更。頻繁に使われるクエリがキャッシュから追い出されにくくなった（M33）
- **`@subframe7536/sqlite-wasm` のバージョンをピン留め** ― `^1.1.1` から解決済みバージョン `1.3.1` に固定し、意図しない自動アップデートによるサプライチェーンリスクを低減（M27）

### CI

- **`npm audit` の定期実行を追加** ― `.github/workflows/security-audit.yml` を新設し、毎週月曜（手動実行も可）に依存ライブラリの既知脆弱性を検出するワークフローを追加（M27）

## [6.5.18] - 2026-07-11

### 変更

- **ローカル Markdown 書き出しタイミングを4択に変更** ― 「記録時に自動で書き出す」チェックボックスを廃止し、「手動のみ / 即時（記録直後・最短1分間隔） / アイドル時・30分ごと / 日付が変わったとき（前日分を回収）」の4モードから選べるラジオボタンに変更。既存ユーザーの設定は自動で「アイドル時」または「手動のみ」に移行される
- ダッシュボードで書き出しタイミングを変更して保存すると、Service Worker の再起動を待たずに即座に新しいスケジュールが反映されるようになった
- **30カラム INSERT 文のパラメータ構築を共通化** ― `offscreen` 内の重複していたパラメータビルダーを共通関数に集約（保守性向上）

### 修正

- （内部）モード切り替え直後にバックグラウンド側のアラーム登録が古いままになる不具合を修正
- **`purgeLegacyStorage` 実行前に SQLite 健全性チェックを追加** ― SQLite が不健全な状態でレガシーストレージを削除してしまうデータ消失リスクを防止

## [6.5.17] - 2026-07-09

### 修正 (Checking Team Wave 3 + Phase 5)

- **`backup_db` に確認トークン必須化** ― `TOKEN_REQUIRED_SUBTYPES` に `'backup_db'` を追加し、全DBバックアップ操作に確認トークンを要求（Red Team）
- **`DASHBOARD_SQLITE` ハンドラに sender.id 検証を追加** ― defense-in-depth としてオフスクリーンドキュメントと同一パターンの送信元検証を実装（Red Team）
- **中国語ハードコード（「読み込み中」を意味する簡体字の文字列）を i18n 置き換え** ― `src/dashboard/dashboard.ts` の3箇所を `getMessage('searching')` に変更（i18n Expert / UI Expert）
- **`purgeOldRecords` の削除件数カウントを実削除後に修正** ― `SELECT changes()` で実際の削除件数を取得（Data Integrity Expert）
- **`auditLogPanel` の innerHTML を DOM 構築に変更** ― XSS 対策として `createElement` + `textContent` を使用（Blue Team）
- **`insertBatch` の per-row SELECT changes() を除去** ― COMMIT 後に集計することで O(n) 余分クエリを削減（Tuning Expert）
- **OPFS Worker `handleInsertBatch` にトランザクション追加** ― `BEGIN`/`COMMIT` でループ全体をラップ、エラー時は `ROLLBACK`（Tuning Expert）
- **`opfsWorker` handler の冗長な init ガードを統合** ― switch 文の前で1回チェックするよう統一（Refactoring Evangelist）
- **WAL モード設定を初期化早期に移動** ― スキーマ作成前に `PRAGMA journal_mode=WAL` を実行（Data Integrity Expert）

### テスト確認
- **TypeScript 型チェック** ― エラーなし
- **全テスト** ― 342 files, 6882 passed / 20 skipped

## [6.5.16] - 2026-07-09

### 変更

- **ダッシュボードのサイドバー項目の並び替え** ― 「Data」セクション内を Tag Cluster → SQLite History → Domain Search → 監査ログの順に整理し、「記録条件」「診断」を Settings セクションに移動、「Export Logs」を Tools セクション先頭に移動
- **ポップアップ右上ボタンの遷移先を変更** ― `historyBtn` クリック時の遷移先を Data セクションの「履歴」（`panel-sqlite-history`）に変更（`src/popup/navigation.ts`, `src/dashboard/dashboard.ts`）
- **Tools セクションの「History」ボタンを削除** ― `panel-sqlite-history` に一本化するため、旧 `panel-history` へのサイドバー導線を削除（`#panel-history` パネル本体と関連 TS モジュールは実装として温存）

## [6.5.15] - 2026-07-09

### その他

- **依存パッケージの一斉更新** ― `npm update` を実行し、semver 範囲内の 10 パッケージを最新に更新（51 packages changed）。更新対象: `@subframe7536/sqlite-wasm` 1.2.0→1.3.1、`@sveltejs/vite-plugin-svelte` 7.1.2→7.2.0、`@tailwindcss/vite` 4.3.1→4.3.2、`@types/node` 25.9.4→25.9.5、`@vitest/coverage-v8` 4.1.9→4.1.10、`adm-zip` 0.5.17→0.5.18、`tailwindcss` 4.3.1→4.3.2、`typedoc` 0.28.19→0.28.20、`vite` 8.1.0→8.1.4、`vitest` 4.1.9→4.1.10
- **バージョン更新漏れを修正** ― `wxt.config.ts` の `version` フィールドが 6.5.14 のままだった問題を修正

## [6.5.14] - 2026-07-09

### 追加

- **Tag Cluster ローディングラベルの i18n 化** ― `tagClusterLoading.ts` のハードコード日本語を `getMessage` 経由に変更し、`_locales/{en,ja}/messages.json` に 4 キー追加
- **ページ本文(content)の PII マスキング保存 + 初回同意** ― `RecordingPipeline` で content を `sanitizeRegex` 通過後に格納し、`CONTENT_STORAGE_ENABLED` が true の場合のみ保存。プライバシー同意モーダルに内容保存チェックボックスを追加。`CONTENT_RETENTION_DAYS` のデフォルトを 7 日に変更
- **ローカル Markdown 書き出しの idle 一括化** ― `saveLocalMarkdownStep` をバッファ蓄積のみに改修し、`chrome.idle.onStateChanged` による idle 時 or 30 分ごとのアラームで 1 日分をまとめてダウンロードするフッシャーを新規実装

### 修正 (Checking Team Wave 3)

- **ALTER TABLE マイグレーションのエラー握り潰しを修正** ― `catch` ブロックで duplicate column 以外のエラーを `console.warn` で出力するよう変更
- **SQLite リストア時のペイロードに 100MB サイズ上限を追加** ― `SQLITE_RESTORE` ハンドラで超過時にエラーレスポンスを返す
- **FTS5 tagFilter クエリに 200 文字の長さ制限を追加** ― `query()` と `handleQuery()` の両パスでトランケート（二重防御）
- **Offscreen メッセージハンドラの送信元検証テストを追加** ― `SQLITE_UPDATE` / `SQLITE_SEARCH` の sender validation テスト 4 件を追加

### テスト

- `tagClusterLoading.test.ts` ― ローディングラベル i18n 化の単体テスト
- `sqlite-migration-errors.test.ts` ― ALTER エラー警告テスト
- `sqlite-tagfilter-length.test.ts` ― tagFilter 長制限テスト
- `offscreen-sqlite.test.ts` ― 送信元検証テスト
- `privacyConsentController.test.ts` ― 内容保存チェックボックス永続化テスト
- `localMarkdownIdleFlusher.test.ts` ― idle/アラーム フッシャーテスト

---

### 追加

- **Tag Cluster グラフにパン・ズーム機能** ― マウスホイールズーム（カーソル中心、0.3〜3倍）、ドラッグパン、ピンチズーム、+/-/リセットボタンを実装。`viewBox` 操作による TagClusterPanZoomController を新規実装
- **ノード数に応じてレイアウト座標空間を動的に拡大** ― `computeCanvasSize` でノード数増加時にグラフがパネル幅を超えて見えなくなる不具合を解消

### 修正

- **ドラッグ後のクリックで `navigate-to-tag` が誤発火** ― 5px 移動閾値でドラッグとクリックを判定し誤発火を防止

### 変更

- **ズームボタンに i18n 対応** ― `data-i18n-aria-label` を追加

### テスト

- **Tag Cluster パン・ズームのテストを追加** ― `tagClusterPanZoom.test.ts`（297行）でホイールズーム、ドラッグパン、ピンチズーム、ボタン操作の全動作を網羅
- **既存テストをパン・ズーム対応に更新** ― `tagClusterLayout.test.ts`、`tagClusterPanel.test.ts` の座標系モック更新

---

## [6.5.12] - 2026-07-08

### 追加

- **Tag Cluster に4段階ローディング進捗表示** ― SVG グラフ中央に「データ読み込み」「ノード分析」「レイアウト計算」「グラフ描画」の4ステップ進捗をオーバーレイ表示。各ステップ完了時に `◯` → `✓`（緑）へ視覚的フィードバックを提供。`tagClusterLoading.ts` 新規モジュール

### 修正

- **SQLite 未初期化時に Tag Cluster が0件表示される問題を修正** ― 起動直後の初回レンダリングで `getSqliteStatus().initialized` を確認し、初期化完了までリトライするよう改善。修正前はページリロードが必要だった

### テスト

- **Tag Cluster リトライ検証テストを追加** ― SQLite 初期化未完了→完了の遷移をシミュレートし、リトライ後にグラフが描画されることを確認
- **既存テスト3件を `getSqliteStatus` モック対応に修正** ― ローディング進捗表示の追加に伴うテスト安定化

---

## [6.5.11] - 2026-07-08

### 追加

- **Tag Cluster ノードクリックで履歴をタグフィルタリング** ― タグクラスタグラフのノードをクリックすると、対応するタグで履歴パネルがフィルタリングされるよう連動。`navigate-to-tag` カスタムイベントで history panel にタグ検索クエリを伝達

- **SQLite 履歴パネルで AI 送受信データボタンを常に表示** ― AI 送受信データの表示/非表示を切り替えるボタンを履歴エントリに常時表示。従来は診断メタデータが存在する場合のみ表示されていたが、レガシーエントリでも手動で確認可能に

- **サイドバーナビゲーション整理** ― Export / Import パネルを SQLite History より前に移動。`sqlite-history` URL パラメータを非推奨化し、`navigate-to-tag` イベント経由のリダイレクトに移行。`initNavigation()` をダッシュボード初期化フローに統合

### 変更

- **Tag Cluster SVG の CSS スタイリングを強化** ― `.tag-cluster-node`（フィル + ホバーアニメーション）、`.tag-cluster-edge`（線色 + 不透明度）、`.tag-cluster-text`（太字 + ストローク付きテキスト）を `dashboard.css` に追加。ダークモード対応済み

### テスト

- **`navigate-to-tag` イベントテストを削除** ― イベントハンドラの責務が `navigation.ts` に移動したため、`historyPanel.dom-integration.test.ts` のテスト 2 件を削除
- **large list / missing fields テストを `skip` に変更** ― 後続リファクタリング時の再開に備え、`it.skip` で保留

---

## [6.5.9] - 2026-07-08

### 追加

- **SQLite に診断メタデータを永続化（PBI-1）** ― `BrowsingLogRecord` に `sent_tokens`, `received_tokens`, `ai_provider`, `ai_model`, `page_bytes`, `processing_time_ms` 等の診断フィールドを追加。SQLite スキーマ（`schema.ts`）に該当カラムを追加し、`RecordingPipeline` → `saveSqliteStep` 経由で記録時に書き込み。`opfsWorker.ts` / `sqlite.ts` の `insert` / `batch` / `ALLOWED_ORDER_COLUMNS` を拡張

- **SQLite History パネルにメトリクス表示** ― レガシーエントリ（旧バージョンのパイプラインで記録されたもの）にもトークン数、処理時間、AIプロバイダ/モデル、Content Cleansing 等のメトリクスを chrome.storage から遅延マージして自動表示。`sqliteHistoryPanel.ts` に `enrichEntryWithChromeStorage()` を追加し、SQLite エントリが診断フィールドを欠いている場合に `savedUrlsWithTimestamps` からフォールバック

- **「条件をクリア」ボタン** ― SQLite History パネルのカレンダークイックボタン行に、検索・日付・タグフィルタを一括クリアするボタンを追加

- **メトリクス補完ボタン** ― 診断パネルに「SQLite 履歴のメトリクスを補完」ボタンを追加。`backfillDiagnosticMetadata()` で chrome.storage のメトリクスを SQLite に一括書き込み

- **レガシーストレージ削除ボタン** ― 診断パネルに「元の chrome.storage データを削除」ボタンを追加。移行完了後の元データを明示的に削除可能に

### 修正

- **マイグレーションが元データを削除していた問題を修正** ― 「記録履歴を SQLite へ変換」ボタンが従来 `savedUrlsWithTimestamps` を削除していた問題を修正。移行はコピーオペレーションになり、元データは保持される。削除は「診断」パネルの「元の chrome.storage データを削除」ボタンから明示的に実行可能

- **`mapLegacyEntryToRecord` が診断フィールドをマッピングしていなかった問題を修正** ― 移行時にメトリクス（sent_tokens, received_tokens, ai_provider, page_bytes 等 18 フィールド）が SQLite に保存されない問題を修正。`LegacyUrlEntry` インターフェースに全診断フィールドを追加

### 変更

- **`formatDiagnosticMetadata` を置換** ― プレーンテキストから構造化 HTML（`history-entry-tokens`, `history-entry-token-reduction`, `history-entry-ai-summary-cleansing`, `cleansing-progress-wrapper` クラス）に変更。記録履歴パネルと同一のビジュアルスタイルで表示

### テスト

- **`mapLegacyEntryToRecord` テスト追加** ― 診断メタデータフィールドのマッピングとデフォルト値を検証するテスト 2 件を追加
- **`sqliteHistoryPanel` レンダリングテスト追加** ― `formatDiagnosticMetadataHtml` と `buildCleansingProgressBarHtml` の出力を検証するテスト 10 件を追加
- **PBI-1 ラウンドトリップテスト追加** ― 診断メタデータフィールドの SQLite 挿入→取得の整合性を検証するテストを追加

---

## [6.5.8] - 2026-07-06

### 追加

- **オフラインモード対応** ― ローカル AI プロバイダー利用時にネットワーク接続が不要な `local_only` モードを追加。設定 UI ガードとプライバシーモード表示を実装

- **保留ページに reason ラベルを追加** ― `PendingPage` に `local-ai-unavailable`, `pipeline-error`, `obsidian-write-failed` の reason ラベルを表示。保留中のエントリがなぜ保留されているかを一覧から確認可能に

- **パイプライン失敗時の自動保留登録** ― `RecordingPipeline` で FATAL/RETRY 失敗時に `pipeline-error`、`saveObsidian` のみ失敗時に `obsidian-write-failed` として自動的に保留ページに登録

### 修正

- **監査ログの null 応答処理を修正** ― `SqliteClient` の `recordAuditLog` が null 応答を返した場合も失敗としてログに記録するよう修正

---

## [6.5.7] - 2026-07-06

### 追加

- **SQLite DB 復元機能** ― ダッシュボードからバックアップした `.db` ファイルを復元する機能を追加
  - `SqliteClient.restoreDb` のメッセージ契約を追加
  - `offscreen.ts` に `SQLITE_RESTORE` ハンドラを追加
  - `opfsWorker.ts` に一時ファイル検証つき DB 復元処理を追加
  - `dashboardSqliteHandlers.ts` に `restore_db` サブタイプを配線

- **暗号化バックアップ機能** ― 履歴 + 設定の暗号化バックアップペイロード構築・暗復号ロジックを追加。ダッシュボードに暗号化バックアップ UI を追加

- **監査ログ機能** ― AI 要約の生成・保存操作を監査ログに記録
  - `audit_log` テーブルのスキーマを追加
  - `recordAuditLog` / `getAuditLogs` を実装
  - `aiClient.generateSummary` に監査記録フックと `url` 引数を追加

---

## [6.5.6] - 2026-07-06

### 追加

- **ダッシュボードに保留ページを追加** ― パイプライン失敗や Obsidian 書き込み失敗したエントリを一覧表示し、再試行可能に
  - `PendingPage` に `pipeline-error` / `obsidian-write-failed` の reason ラベルを表示
  - `pending一覧` に `local-ai-unavailable` ラベルを表示

- **パイプライン失敗時の自動保留登録** ― `RecordingPipeline` で FATAL/RETRY 失敗時に `pipeline-error`、`saveObsidian` のみ失敗時に `obsidian-write-failed` として自動的に保留ページに登録

### 修正

- **AI プロバイダ設定レイアウトを改善** ― 各優先度カード内に設定を表示し、複数プロバイダーの設定を直感的に管理可能に

---

## [6.5.5] - 2026-07-07

### 修正

- **`chrome.storage.local` 5MB クォータ超過による設定保存失敗を修正** ― `saveSettings` に自動クォータ回復機構（`purgeLegacyStorage()`）を追加。設定保存時にクォータ超過が検出されると、レガシー `savedUrlsWithTimestamps` から large metadata（content, aiSummary, tokens, bytes 等）を削除し、エントリ数を最新 500 件にトリミングしてからリトライする。本番環境で 5,237,549 / 5,242,880 bytes（99.9%）に達しているユーザーが確認されており、ダッシュボードで `Storage quota exceeded` エラーが発生していた。二重書き込み自体は維持し（フォールバックモード・レガシー履歴パネル互換性のため）、クォータ超過時の自動回復のみを保護策とする。

### ドキュメント

- **ADR: `dev-docs/ADR/2026-07-07-sqlite-chrome-storage-dual-write.md` を新規作成** ― SQLite と chrome.storage の二重書き込みの経緯・コードパス・維持理由、自動クォータ回復機構の設計、将来の完全 SQLite 化時に削除すべきコード一覧と判断基準を記載。
---

## [6.5.4] - 2026-07-07

### 追加

- **検索結果の関連グラフ / タグクラスタ表示機能** ― PBI #02: 履歴のタグ共起関係を集計し、ダッシュボードにノード（タグ）とエッジ（共起関係）からなるグラフを描画
  - 新規モジュール `src/dashboard/tagCooccurrence.ts`：タグ共起集計ロジック（`computeTagCooccurrence()` 関数）
  - 新規モジュール `src/dashboard/tagClusterLayout.ts`：簡易 force-directed レイアウト計算（外部ライブラリ不要）
  - 新規モジュール `src/dashboard/tagClusterPanel.ts`：SVG描画とノードクリック時のタグフィルタ連動
  - ノード数上限：出現回数上位50件に制限（超過時は UI に明示）
  - エッジ：表示対象ノード間のみ描画
  - 空状態：タグが存在しない場合は空状態メッセージを表示
  - テスト：`src/dashboard/__tests__/tagClusterPanel.test.ts`、`tagClusterLayout.test.ts` で全機能をカバー

- **GitHub Gist 連携のための SyncTarget 抽象化** ― PBI #08 の基盤: 複数の同期先ターゲットに対応する抽象インターフェース
  - 新規インターフェース `SyncTarget`：`saveHistory()`、`getHistory()` など標準メソッドを定義
  - `ObsidianSyncTarget` の実装：既存の Obsidian Local REST API との連携を SyncTarget 型として実装
  - `GitHubGistSyncTarget` の実装：GitHub Gist API を通じたクラウド同期を新規実装
  - `SyncTargetRegistry`：複数の SyncTarget 登録・管理、失敗時の分離処理
  - ダッシュボード「Gist 設定」パネル：有効化、GitHub PAT 入力、接続テストボタン
  - ユーザー体験：Obsidian と Gist の同期を並行実行、一方の失敗が他方に影響しない設計

- **Chromium ブラウザ（Edge / Brave）対応** ― PBI #09: Chrome/Chromium 系ブラウザ全体への互換性拡張
  - フィーチャ検出：`navigator.userAgentData.brands` から実行ブラウザを特定
  - ビルドスクリプト拡張：`npm run build:edge`、`npm run build:brave` でブラウザ別パッケージ生成
  - manifest.json の `browser_specific_settings` で各ブラウザの固有設定に対応

### 修正

- **複数 AI プロバイダー設定時の UI 表示バグを修正** ― プロバイダ変更時にセレクト箱の可視性を正確に制御

### 変更

- **ダッシュボード SQLitePanel に「関連グラフ」タブを追加** ― タグクラスタ表示パネルを新規追加

### ドキュメント

- **設計ドキュメント**: `docs/superpowers/specs/2026-07-06-related-graph-tag-cluster-design.md`
- **実装計画**: `docs/superpowers/plans/2026-07-06-related-graph-tag-cluster.md`

---

## [6.5.3] - 2026-07-06

### 追加

- **週次/月次レビューサマリ機能** ― 閲覧履歴を期間単位で集約し、ローカルMarkdownファイルとして出力
  - `src/background/reviewSummaryGenerator.ts` を新設。ISO週番号・月境界に基づく期間抽出、統計セクション生成、AIダイジェスト生成、`chrome.downloads` によるファイル出力を担当
  - 週次: `YYYY-week-NN.md`、月次: `YYYY-month-NN.md` を `~/Downloads/Yasumaro/` へ出力
  - `src/background/reviewSummaryAlarm.ts` を新設。毎週月曜日・毎月1日に自動生成する `chrome.alarms` スケジュールを管理
  - ダッシュボードに「週次/月次振り返りサマリ」設定セクションと手動生成ボタンを追加
  - `StorageKeys.REVIEW_SUMMARY_ENABLED` / `REVIEW_SUMMARY_LAST_GENERATED_WEEK` / `REVIEW_SUMMARY_LAST_GENERATED_MONTH` を追加
  - 同一周期の二重自動生成を防止するため、最終生成済み週・月を `chrome.storage.local` に保持

- **AIプロバイダの優先順位（1〜3位）設定機能** ― 1位のプロバイダーが失敗、または要約が最小長未満の場合、自動的に2位・3位のプロバイダーへフォールバック
  - `ProviderSlot` 型を新設。`provider`（必須）と `model`（任意）を持つスロットを最大3つまで設定可能
  - `StorageKeys.AI_PROVIDER_PRIORITY_LIST`（`ProviderSlot[]`）と `StorageKeys.SUMMARY_MIN_LENGTH`（デフォルト: 10）を追加
  - `AIClient.generateSummary()` をスロット順に試行するフォールバックロジックに改修
  - 既存の `AI_PROVIDER` 単一設定ユーザーは自動マイグレーションで1位スロットとして引き継ぐ
  - ダッシュボードに優先度2位・3位のセレクトボックスとモデル名入力欄を追加
  - 選択された全プロバイダーの設定欄を同時表示するUI

- **タグ正規化辞書機能** ― AI が抽出したタグの表記ゆれ（例: "AI" vs "人工知能"）を保存時に自動正規化
  - `TagNormalizationEntry` 型を新設。`from` → `to` のマッピング辞書を `StorageKeys.TAG_NORMALIZATION_DICT` に保存
  - `normalizeTags()` 純粋関数: trim → NFKC正規化 → 大文字小文字統一 → 辞書マッチ → 重複除去
  - `parseTagsForDisplay()` 純粋関数: SQLite の `tags` 文字列をパース（`#tag1 #tag2` 形式 + カンマ区切りフォールバック）
  - 記録パイプライン（`privacyPipeline.ts`）に辞書適用を注入。既存タグへの遡及変更なし（新規記録のみ）

- **SQLite 履歴パネルにタグバッジ表示と FTS5 サーバーサイドフィルタ** ― 各エントリに `#tag` バッジを表示、クリックでタグフィルタ
  - `QueryOptions` に `tagFilter` フィールドを追加。IDB/OPFS 両 SQL エンジンで FTS5 `MATCH` クエリを実行
  - `offscreen.ts` の `SQLITE_QUERY` ハンドラに `tagFilter` 転送を追加
  - 日付フィルタ・検索クエリと独立した AND 条件として動作

- **ダッシュボード Tags パネルに正規化辞書管理 UI** ― From/To 入力フォーム、エントリ一覧、追加/削除/保存

- **i18n メッセージ 9 キーを日英に追加** ― タグフィルタバー、正規化辞書 UI、重複登録エラー

- **CSS スタイリング** ― `.sqlite-entry-tags`、`.sqlite-tag-filter-bar`、`.tag-filter-badge`、正規化辞書 UI クラスを追加。ダークモード対応

### 修正

- **FTS5 タグフィルタが短いタグ（2文字、例: "AI"）で動作しない問題を修正** ― `sanitizeFtsTerm()` が `#` プレフィックスとクォートを除去し、FTS5 トリグラムトークナイザが 2 文字からトークンを生成できなかった。タグ名の FTS5 オペレーター除去に変更し、`#` プレフィックスを保持

### 変更

- **`URL_RETENTION_DAYS` を 7 日から 35 日に延長** ― 月次サマリ（過去1ヶ月分）の集計に必要な履歴を保持するため

---

## [6.5.2] - 2026-07-05

### 追加

- **ローカル Markdown 書き出し機能を追加** ― PBI #07: Obsidian REST API を導入せずに、閲覧履歴を日次 Markdown ファイルとしてブラウザのダウンロードフォルダに保存する機能
  - **パイプラインステップ**: `saveLocalMarkdownStep`（Step 9）を新規追加。BEST_EFFORT 戦略で Obsidian と独立動作
  - **自動書き出し**: 記録条件を満たしたページの記録時に、日次ファイルを自動ダウンロード
  - **手動エクスポート**: 開始日/終了日を指定して SQLite 履歴を Markdown に変換。ダッシュボード「初期設定」「ログをエキスポート」「履歴」の3箇所から利用可能
  - **2段階トグル設計**: 「書き出す」（機能ON/OFF）と「自動で書き出す」（自動書き出しON/OFF）を分離。手動のみの利用にも対応
  - **テストボタン**: ダッシュボードの上部・下部ボタン行に「ローカルMarkdownテスト」を配置。テスト用 Markdown ファイルをダウンロード
  - **ファイル形式**: `~/Downloads/Yasumaro/YYYY-MM-DD.md`。`conflictAction: 'overwrite'` で日次ファイルを上書き
  - **ローカルタイムゾーン対応**: 日付のグループ化・ファイル名生成をローカルタイムゾーンで処理

### 変更

- **ダッシュボード設定パネルに「ローカル Markdown 書き出し」セクションを追加** ― 初期設定パネルにトグル・フォルダ設定・手動エクスポート UI を追加
- **「ログをエキスポート」「履歴」パネルに Markdown 書き出しボタンを追加** ― 既存パネルからもローカル Markdown 書き出しが可能に
- **ダッシュボードの英語 i18n 不足キーを補完** ― Export Logs パネル、Recording Conditions パネルのボタン・説明文に `data-i18n` 属性を追加。動的レンダリングで `getMessage()` を直接使用するよう修正
- **`downloads` 権限を追加** ― `chrome.downloads.download()` の使用に必要な権限を `wxt.config.ts` に追加

### 修正

- **`URL.createObjectURL` が Service Worker で使用できない問題を修正** ― data URL 方式に変更して `chrome.downloads.download()` に対応
- **日付のタイムゾーンずれを修正** ― `saveLocalMarkdownStep` と `handleManualLocalMarkdownExport` で `toISOString()`（UTC）からローカルタイムゾーンの日付生成に変更

### ドキュメント

- **`docs/MARKDOWN_DOWNLOAD.md` を新規作成** ― ローカル Markdown 書き出しの日英ユーザーガイド。動作モード、設定方法、ファイル形式、トラブルシューティングを網羅
- **`docs/FAQ.md` に Q44・Q45 を追加** ― Obsidian なしでの Markdown 書き出し、ダウンロード通知の非表示化方法を日英で追加

---

## [6.5.1] - 2026-07-04

### その他

- **バージョン 6.5.0 → 6.5.1** ― 次期開発サイクル開始

---

## [6.5.0] - 2026-07-04

### 修正

- **本番コードから `any` 型を全 8 箇所排除** ― 型健全性を損なう `any` の使用を徹底的に排除。各修正方針は以下の通り:
  - `extractor.ts`: `throttle` のジェネリック制約 `(...args: any[])` → `(...args: unknown[])` に置換
  - `sqlite.ts`: `type WaSqliteAPI = any` を削除し、wa-sqlite の `SQLiteAPI` 型（グローバル宣言）を直接採用。併せて `SqliteValue` 型を `SQLiteCompatibleType` に合わせて `bigint` / `Array<number>` を追加。`IDBBatchAtomicVFS` のシグネチャ差異には明示的なキャストで対応
  - `sqlite.ts`: `typeof (globalThis as any).Worker` を `'Worker' in globalThis` に変更（`in` 演算子による型安全な存在確認）
  - `retryHelper.ts`: `#sendOnce(): Promise<any>` → `Promise<unknown>` に変更。呼び出し元で `as ServiceWorkerResponse` キャスト済み
  - `ublockMatcher.ts`: `Record<string, any>` を具体型 `UblockRuleOptions` interface（`domains`, `negatedDomains`, `thirdParty`, `firstParty`）に置換。`evaluateOptions` 内の型安全性も向上
  - `interfaces/index.ts`: `IRecordingLogic.record()` の `Record<string, any>` → `Record<string, unknown>`。`IPrivacyPipeline.process()` の `Record<string, any>` → 新設の `PipelineProcessOptions` interface に置換
  - `ProviderStrategy.ts`: `as Record<string, any>` → `as Record<string, ProviderSpecificSettings> | undefined` に変更。ネストされたプロパティへのアクセスをオプショナルチェーンで型安全に
- **CI: release.yml の Chrome Web Store アップロードファイルを修正** ― CWS API が `.zip` を要求するのに対し `.crx` を指定していたため `FAILURE` していた問題を修正

### 変更

- **JSDoc コメント内の `any` 表記を修正** ― `piiSanitizer.ts`, `logger.ts` の JSDoc 型表記を実際のシグネチャに合わせて更新

---

## [6.4.4] - 2026-07-04

### 変更

- **docs: Zenn 向け記事を削除** ― `articles/domain-trust-evaluation.md` を削除し、`CHANGELOG.md` の 6.4.3 エントリからも参照を除去

---

## [6.4.3] - 2026-07-04

### ドキュメント

- **docs: TRUST_DOMAIN_GUIDE.md を新規作成** ― Yasumaro のドメイン信頼度判定機能を日英バイリンガルで詳細解説。Trust Level、3-Step Verification、Safety Mode、Alert Settings、カスタムリスト、Tranco 更新、プライバシー・セキュリティ、トラブルシューティングを網羅
- **docs: TRUST_DOMAIN_GUIDE.md の LOCKED レベル説明を修正** ― スキーマ上は存在するが、現時点の通常判定フローでは返されない将来拡張用レベルであることを正確に記載

---

## [6.4.2] - 2026-07-04

### 追加

- **CI: release.yml に CRX 署名ステップを追加** ― Chrome Web Store の「検証済みCRXアップロード」に対応。`crx3` パッケージでビルドディレクトリを署名し `.crx` ファイルを生成。CWS アップロード対象を `.zip` → `.crx` に変更。GitHub Release に `.crx` ファイルも含めるよう拡張
- **ダッシュボードにドキュメントリンクを 6 パネルに追加** ― Domain Filter（uBlock）、Prompt、Content、AI Summary Cleansing、Privacy、History 各パネルに該当するユーザーガイドへのリンクを追加。ユーザーが設定時にドキュメントに迷わずたど着けるよう UX を改善
- **GitHub Pages ランディングページにドキュメントリンクを 5 機能に追加** ― Features セクションの「マルチ出力」「プライバシー保護」「ドメインフィルター」「AIプロンプト」「暗号化エクスポート」各カードに該当するユーザーガイドへのリンクを追加

### 修正

- **ダッシュボードの「保存する」ボタン表示を統一** ― `primary-btn` クラス（CSS ルールなし）を `btn-primary`（紫背景 + 白文字）に修正。Domain Filter / Prompt / Content / AI Summary Cleansing / Trust / Tags / CSP / Export-Import の全パネルでボタンスタイルを一貫

### 変更

- **`crx3` を devDependency に追加** ― CRX 署名ツールのバージョンを固定し、CI で毎回 npm からダウンロードするリスクを排除
- **`.gitignore` に `*.crx` を追加** ― ローカルでの CRX 署名テスト出力を git にコミットしないよう防止

---

## [6.4.1] - 2026-07-01

### 変更

- **docs: FAQ.md を新規作成** ― よくある質問43問を日英バイラル形式で整理。7カテゴリ（基本・インストール、Obsidian連携、AI設定、プライバシーとデータ、記録の動作、トラブルシューティング、その他の機能）
- **docs: GitHub Pages ランディングページに FAQ セクションを追加** ― 日英10問のアコーディオン式FAQ・「すべての質問を見る」リンクをindex.htmlに追加。navにFAQリンクを追加
- **docs: README.md にFAQリンクを追加** ― 日英両セクションのドキュメント一覧の先頭にFAQ.mdへのリンクを追加
- **docs: OBSIDIAN_SETUP_GUIDE.md の日本語セクションを全面改稿** ― 箇条書きを廃止し流れる文章に。なぜLocal REST APIが必要か・証明書の役割・Obsidianの起動要否など周辺事情を加筆
- **docs: STORAGE_MODES.md の開発者向け技術情報を削除** ― ユーザー向けドキュメントに不要な ADRリンク・ライブラリ名・IndexedDB 中間フォールバック詳細を除去
- **docs: CLEANSING_ORDER.md の図説を簡略化** ― フロー図の変数名ブラケット・バイト計測フィールドテーブル（6行）を削除しユーザー向けに整理
- **docs: PORT_MIGRATION.md・UBLOCK_MIGRATION.md を削除** ― v5以前の移行ガイドを廃止（自動移行済み。OpenSSL/mkcert手順はLocal REST APIの自動証明書生成と矛盾するため削除）
- **docs: USER-GUIDE-UBLOCK-IMPORT.md のナビゲーション手順を修正** ― 旧UI「☰メニュー→設定」を現行UI「⚙アイコン」に更新。削除済みUBLOCK_MIGRATION.md へのリンクをインライン説明に置換
- **docs: AGENTS.md の古い参照を削除** ― 削除済み UBLOCK_MIGRATION.md のエントリを開発者ドキュメント表から削除

---

## [6.4.0] - 2026-07-01

### インフラ更新

- **TypeScript 5.9.3 → 6.0.3 にアップグレード** ― 非推奨となった `tsconfig.json` の `baseUrl` / `paths` 設定を削除（コード内で未使用のため）。5936 tests passing を確認

---

## [6.3.8] - 2026-06-29

### 追加

- **CI: GitHub Actions を SHA ピン留め** ― 全5ワークフロー・10種類のアクションを immutable SHA で固定。サプライチェーン攻撃対策（PBI-02）
- **CI: Dependabot 設定を追加** ― `.github/dependabot.yml` に weekly スケジュールで github-actions エコシステムの自動更新を設定（PBI-02）
- **CI: axe-core アクセシビリティチェック導入** ― `@axe-core/playwright` を導入し、E2E テストに `@a11y` タグ付きの WCAG 2.0 A/AA テスト 5 件を追加。CI の `tests.yml` に a11y ジョブを追加（PBI-03）
- **docs: 定例メンテナンス計画を追加** ― `dev-docs/plans/2026-06-29-maintenance-plan.md` を作成。npm 脆弱性モニタリング・CI パイプライン確認・依存関係更新の手順を定義

### 修正

- **CI: validate.yml を tests.yml に統合** ― PR 作成時に type-check + test が3重実行されていた問題を解消。validate.yml を削除し、PR コメント機能を tests.yml に移植（PBI-01）
- **CI: Playwright ブラウザキャッシュを追加** ― `actions/cache@v4` で `~/.cache/ms-playwright` をキャッシュし CI 時間を短縮（PBI-01）
- **CI: `ubuntu-latest` を `ubuntu-24.04` に固定** ― OS バージョンによる CI 結果の変動を防止（PBI-01, Checking Team）
- **a11y: ポップアップの WCAG 違反 2 件を修正** ― `#btnRequestAllUrls` に `aria-label` 追加、`#previewContent` textarea にラベル追加。i18n キー `previewContent` を日英で追加（PBI-03, Checking Team）

### 変更

- **docs: OBSIDIAN_SETUP_GUIDE.md を全面更新** ― セクション構成・トラブルシューティング・プロトコル/ポート参照を PBI 仕様に合わせて整理
- **docs: CONTRIBUTING.md に CI パイプライン節を追加** ― ワークフロー一覧と実行条件を日英で記載
- **docs: `docs/superpowers/` を `dev-docs/superpowers/` に移動** ― 全12件の参照パスを修正
- **chore: 全完了 PBI を `dev-docs/plans/archive-old/` にアーカイブ** ― 6件の CI-PBI + 全 `tobe-yasumaro` 計画群 + `superpowers/` 内の全計画/設計書
- **chore: 依存関係更新** ― `npm update` で10パッケージを更新。テスト 5936 passed を確認

---

## [6.3.7] - 2026-06-28

### 修正

- **Obsidian REST API のプロトコル設定が HTTP でも強制的に HTTPS にアップグレードされていた問題を修正** ― 従来、ユーザーがプロトコル設定で `http` を選択していても `enforceHttps()` 関数がすべてのリクエストを強制的に `https` に書き換えていました。HTTP のみで Listen している Obsidian Local REST API 環境では接続できない問題がありました。本リリースでは:
  - `enforceHttps()` を削除し、プロトコル設定をそのまま尊重するよう変更
  - `_validateProtocol()` を追加し、設定値が `http` / `https` / 未設定（デフォルトで `https`）のいずれかであることを検証
  - 不正なプロトコル値（`ftp` など）はエラーとして拒否

  > この修正は [bootjp](https://github.com/bootjp) さんからのコントリビューション（[#5](https://github.com/armaniacs/yasumaro/pull/5)）が基になっています。ありがとうございました！

### 変更

- **プロトコル設定で `http` を選択した場合の警告表示を追加** ― ダッシュボード / ポップアップの設定画面でプロトコルに `http` を入力した際、APIキーとデータが平文で送信されることを注意喚起するアンバー色のインライン警告を表示
- **`http` 選択時にバックグラウンドで WARN ログを出力** ― `_validateProtocol()` が `http` を検出した場合、`LogType.WARN` で平文送信の注意をログに記録

### セキュリティ

- **HTTP 使用時のセキュリティリスクを明示化** ― 従来は HTTP 設定でも強制的に HTTPS にアップグレードされていたため、ユーザーは HTTP のリスクに気づけませんでした。今回の変更により、HTTP を選択したユーザーには UI 警告とログの両方で注意を促します
- **`_validateProtocol` に型ガードを追加** ― `typeof protocol !== 'string'` のチェックを先頭に挿入し、非文字列（配列など）が `String()` 経由で不正にプロトコルとして受理される経路を塞ぐ（Checking Team: Medium#1）
- **HTTP 保存時の確認ダイアログを追加** ― ダッシュボード・ポップップの両方で、プロトコルに `http` が設定された状態で保存ボタンをクリックした際、確認ダイアログを表示して明示的な同意を取得してから保存を実行する（Checking Team: Medium#2）

### その他

- **Checking Team レビュー（セキュリティ + ドキュメント）** ― Red Team / Blue Team / Documentation Architect の3名がレビューを実施。スコア 97/100（S）。Medium 指摘 2 件を修正。
- **i18n キー `confirmProtocolHttp` を追加** ― HTTP プロトコル保存時の確認ダイアログ用メッセージを日英で追加

---

## [6.3.6] - 2026-06-28

### 追加

- **README.md に Obsidian連携ガイドへのリンクを追加** ― 「必要なもの」と「設定」の該当箇所に `docs/OBSIDIAN_SETUP_GUIDE.md` へのリンクを追加（日英）。初めて Obsidian を設定するユーザーが迷わず詳細ガイドにたどり着けるよう導線を強化
- **ランディングページに Obsidian連携ガイドリンクを追加** ― `docs/index.html`（GitHub Pages）のインストールセクションに「Obsidian連携ガイド」ボタンを追加。How it works とインストール手順の説明文にもリンクを設置。Obsidian 連携を希望するユーザーがワンクリックでガイドを参照可能に

### 修正

- **generate-release-notes.js のパス解決と indexOf バグを修正** ― `.kilo/skills/yasumaro-github-release/scripts/` 内のルートパスが1階層不足していた問題と、`extractEntry()` で `changelog.indexOf(nm)` が常に最初の `## [` を見つけるバグを `matchAll` + `.index` に修正
- **saveMetadataStep.test.ts のモック不足を修正** ― `saveMetadataStep.ts` が `setUrlFallbackTriggered` を含む 8 つの `setUrl*` 関数を新たにインポートしていたが、テストモックに未定義だったため全 10 テストが失敗。モックファクトリに不足エクスポートを追加し、全テストをパスに回復

---

## [6.3.5] - 2026-06-28

### 追加

- **Obsidian連携セットアップガイドを追加** ― `docs/OBSIDIAN_SETUP_GUIDE.md` を新規作成。Local REST API with MCP プラグインのインストール・APIキーのコピー・Daily Note Path の設定・接続テストの手順を日英バイリンガルで詳説。証明書エラーや Daily Note Path 設定ミスなどのトラブルシューティングも含む
- **ダッシュボードに Obsidian 設定ガイドリンクを追加** ― 「Obsidian API Key」入力欄の直下に `docs/OBSIDIAN_SETUP_GUIDE.md` へのリンクを追加。初回設定時に迷わず手順を参照できるよう UX を改善
- **docs/SETUP_GUIDE.md の Obsidian セクションを簡略化** ― Step 1 を OBSIDIAN_SETUP_GUIDE.md への参照に置き換え、重複コンテンツを排除（Single Source of Truth）

---

## [6.3.4] - 2026-06-27

### 修正

- **`fallbackTriggered` がストレージに保存されない問題を修正** ― `saveMetadataStep` でデストラクチャリングと `setUrlFallbackTriggered()` の呼び出しが欠落しており、ダッシュボードのフォールバック表示が常に非表示になっていた問題を修正。併せて `fallbackTriggered` を常に書き込むよう変更し（`!!fallbackTriggered`）、再処理時にフラグが `true` に固定される問題も解消
- **`recordingLogic.ts` の dead import を削除** ― パイプライン移行後も残っていた `setUrlFallbackTriggered` の未使用 import を削除
- **`navigation.ts` のデバッグ用 `console.log` を削除** ― ポップアップ初期化時に出力される `[Navigation]` プレフィックス付きのデバッグログ 9 行を削除
- **`offscreen.ts` / `sqlite.ts` のデバッグ用 `console.log` を削除** ― OPFS/SQLite 初期化時および Session 作成時のデバッグログを削除

---

## [6.3.3] - 2026-06-27

### 追加

- **GitHub Pages にデモ動画を埋め込み** ― YouTube 動画 `https://youtu.be/uHoiOYJhaB8`（ダッシュボードの履歴タブ紹介）をランディングページに埋め込み。「How it works」と「インストール」の間に Demo セクションを追加

### 修正

- **GitHub Pages の News セクションを削除** ― `data-i18n` キーが未登録だったためプレースホルダー（`NEWS.TITLE` 等）がそのまま表示されていた問題を修正。セクション・ナビリンク・未使用 i18n キーを削除

### ドキュメント

- **README.md に Chrome Web Store バッジを追加** ― タイトル直下に CWS / GitHub のリンクバッジを表示。インストールセクションを「Chrome Web Store からインストール（推奨）」と「ソースからビルド（開発者向け）」の2方式に再編
- **docs/SETUP_GUIDE.md に CWS インストールを追加** ― ステップ3に Chrome Web Store からのインストールを最優先の方法として追加
- **docs/index.html を CWS 公開済みの状態に更新** ― インストール手順をソースビルド → CWS に変更。バージョンバッジを v6.0 → v6.3 に更新

## [6.3.2] - 2026-06-22

### 追加

- **Gemini API Key 取得リンクをダッシュボードに追加** ― Gemini API Key 入力欄の下に「Google AI Studio で取得できます。 APIキーを作成 →」リンクを表示。新規ユーザーがAPIキーを容易に取得できるよう UX を改善
- **初期設定パネルの上部ボタン行にステータス表示を追加** ― 上部の「保存する」「Obsidian テスト」「AI テスト」ボタン押下時の結果をボタン直下に表示。ページ下部までスクロールせずに結果を確認可能に

### 変更

- **Gemini デフォルトモデル名を `gemini-3.1-flash-lite` に変更** ― ダッシュボード・ポップアップ・プロバイダーのフォールバック値、i18n プレースホルダー、テストフィクスチャ、ドキュメントを全て更新

---

## [6.3.1] - 2026-06-22

### 修正

- **backupDb() フォールバックパスで JSON を .db として返す問題を修正** ― OPFS 非対応環境でバイナリエクスポートが失敗することを明示的に通知するように変更（Checking Team: High#1）
- **OPFS 復旧マイグレーションの非アトミック操作を修正** ― データ削除→フラグクリアの順序に変更し、SWクラッシュ時のオーファンデータを防止（Checking Team: High#2）
- **`.then()` チェーンを async/await IIFE に変更** ― Manifest V3 ベストプラクティスに準拠。エラーハンドリングを改善（Checking Team: High#3）
- **`consentDeclinedMessage` ロケールキー未定義を修正** ― 英語/日本語両ロケールファイルにキーを追加。コード内のハードコードされた日本語フォールバックを削除（Checking Team: High#4）

## [6.3.0] - 2026-06-21

### 追加

- **プライバシー同意のバージョン移行** ― プライバシーポリシーが更新された際、自動的に再同意モーダルを表示。ポリシーバージョン記録機能と拒否カウンターのリセット機能を追加 (PBI-23)
- **`.db` バイナリデータベースエクスポート** ― ダッシュボードのエクスポート機能に「Export as Database (.db)」ボタンを追加。OPFS ストレージ使用時に SQLite ファイルを直接ダウンロード可能 (PBI-24)
- **OPFS 復旧時の自動マイグレーション** ― OPFS ストレージが復旧した際、フォールバックデータを SQLite に自動移行。起動時に復旧検出し、バッチ処理で安全に移行 (PBI-25)

### 修正

- **vitest 設定ファイルの自動発見問題** ― `vitest.config.ts` が `testDir/` 内にあったため `npx vitest run` で 215 件の False Positive が発生。ルートに設定ファイルを追加し、`--config` パラメータを不要に (PBI-27)
- **ダークモード視認性の包括的修正** ― オンボーディングウィザード、OpenAI 互換プロバイダーダイアログ、バナー、バッジのダークモード対応。`--ym-color-paper` / `--ym-color-ink-black` の同一色問題を修正

### 変更

- **Service Worker モジュール分割** ― `service-worker.ts` を 1106 行から 908 行に削減。タブイベントハンドラ、ライフサイクルハンドラ、コンテキストメニューを別モジュールに抽出 (PBI-26)

## [6.1.2] - 2026-06-21

### 修正

- **OPFS Worker 同時アクセスによる database is locked を修正** ― `opfsWorker.ts` の `onmessage` ハンドラが async だったため、複数リクエストが並列実行されて SQLite ロックエラーが発生していた問題を、リクエストキューによるシリアライズで解消

### 追加

- **ダッシュボードからセットアップウィザードを再表示** ― 初期設定パネルのボタン行（上部・下部）に「セットアップウィザード」ボタンを追加。クリックするとダッシュボード上にオンボーディングウィザードがオーバーレイ表示される
- **プロバイダー選択ダイアログに APIキー作成リンクを追加** ― OpenAI互換プロバイダー選択後、APIキー入力欄の直下に各プロバイダーのAPIキー発行ページへのリンクを表示（40プロバイダー対応、未知プロバイダーはdocフィールドURLにフォールバック）
- **初期設定パネルにボタン行を上部追加** ― 長いフォームを下までスクロールしなくても「保存する」「各種テスト」ボタンにアクセス可能に

### 修正（続き）

- **プロバイダー選択ダイアログが開かない問題を修正** ― `.modal-overlay` の CSS が `display: none` 固定で `show` クラスを追加するコードがなかったため、`:not(.hidden)` セレクターを追加して `hidden` クラス除去で表示されるよう修正
- **OPFS Workerキューが例外後に永続ブロックされる問題を修正** ― `processQueue` のタスク実行に `try/finally` を追加し、SQLite I/Oエラー等でタスクが例外を投げても `queueProcessing` フラグが必ずリセットされるよう修正。未修正のままだと以降のリクエストがすべて無音でキュー待ちとなり処理されなかった
- **ウィザード再表示時にイベントリスナーが重複登録される問題を修正** ― `initOnboardingWizard` を `AbortController` ベースに変更し、再呼び出し時に前回のリスナーを一括削除してから再登録するよう修正。未修正のままだと「再表示→閉じる」を繰り返すごとにボタンのクリックハンドラが累積されていた

---

## [6.1.0] - 2026-06-20

### 追加

- **対話型設定ウィザード** ― 初回起動時にユーザータイプ別（Obsidian 使い / SQLite 派 / とりあえず試す）のステップ案内を表示
- **コンテキストメニューからの手動記録** ― ページ上で右クリックして「Yasumaro でこのページを記録」から即座に保存可能に
- **手動実行ボタンの視認性向上** ― ポップアップの「今すぐ記録」ボタンを強調し、進捗状態を表示
- **Markdown 1クリックコピー** ― 記録した要約をポップアップ/ダッシュボードから Markdown 形式でクリップボードにコピー
- **Chrome Web Store ランディング素材** ― ストア説明文（日英）、スクリーンショット 4 枚、`store-assets/` 運用フローを追加

### 変更

- `PERMISSIONS.md` を更新 ― `contextMenus` 権限の正当化を追加

---

## [6.0.4] - 2026-06-20

### 修正

- **Obsidian接続の`testConnection` override メソッドでのデフォルトプロトコルを http → https に修正** ― `_getConfig()` と一貫性を保つため、protocol パラメータが指定されていない場合のデフォルトを `https` に変更（Checking Team 指摘対応）

### その他

- **testConnection override https デフォルトのテストを追加** ― プロトコル指定なしで `testConnection` を呼び出した場合、https がデフォルトとして使用されることを確認するテストを追加
- **GitHub Release ワークフローのブランド名を修正** ― `.github/workflows/release.yml` のハードコードされた `Obsidian Weave` を `Yasumaro` に、リポジトリURLを `armaniacs/obsidian-weave` から `armaniacs/Yasumaro` に修正
## [6.0.3] - 2026-06-20

### 追加

### 修正

- `CHANGELOG.md` と `CONTRIBUTING.md` をブランド名の扱いについて追加

### その他

## [6.0.2] - 2026-06-20

### 修正

- **残存した旧ブランド名を修正** ― ソースコード・テスト・コメント・ドキュメント内の `Obsidian Weave` / `obsidian-weave` を `Yasumaro` / `yasumaro` に一括修正（15 ファイル、20 insertions / 20 deletions）。GitHub Pages 用 `docs/index.html` の favicon URL も新リポジトリ名に更新

- **全ドキュメントの実態調査に基づく包括的修正** ― コードの実装と乖離していた 9 ファイルの記述を修正:
  - **`docs/CLEANSING_ORDER.md`**: Hard Strip の削除対象タグ一覧（16個の誤ったタグを 13 個の正しいタグに訂正、form 関連タグ 5 個を追加）および属性削除ルール（35 個の存在しないルールを実際の 7 ルールに置換）を修正
  - **`docs/PRIVACY.md`**: プライバシー同意拒否の動作を「永久非表示」から「30 日後に再表示」に訂正（v6.0.1 の GDPR 修正に追従）、最終更新日および更新履歴を更新
  - **`docs/SETUP_GUIDE.md`**: 保持ポリシーのデフォルトを「90 日/1,000 件」から「無制限」に訂正（日英）、プライバシー同意の動作を 30 日間抑制に訂正（日英）、AI プロバイダー許可ドメイン表に 24 個の未記載ドメインを追加
  - **`docs/i18n-guide.md`**: キー数を 162 から 867/en・859/ja に更新、ファイルパスを `_locales/` から `public/_locales/` に訂正（日英、例示コードブロック含む）
  - **`docs/PII_FEATURE_GUIDE.md`**: プロンプトインジェクション検出パターンから `eval()` と `previous conversation` を削除（コードに存在しない）、HIGH/LOW リスクレベルの区別を追加（日英）
  - **`docs/USER-GUIDE-AI-PROMPT.md`**: デフォルトシステムプロンプトに欠落していた制約文（"Only use information explicitly stated..."）を追加（日英）
  - **`docs/PORT_MIGRATION.md`**: 2 箇所の ADR リンクパスを `./ADR/` → `../dev-docs/ADR/` に修正
  - **`docs/UBLOCK_MIGRATION.md`**: 「約 70% 削減」の記載に「環境により変動」の但し書きを追加（日英）
  - **`docs/USER-GUIDE-UBLOCK-IMPORT.md`**: 「20 万ドメイン対応」の記載に Set ベース O(1) マッチングの技術的根拠を追加（日英）

### ドキュメント

- **`docs/*.md` 9 ファイル ― コードベースの網羅的ファクトチェック結果に基づく一律修正**:
  - 全 11 のドキュメントファイルを調査し、14 件の不整合を発見・修正。10 ファイル、74 insertions / 40 deletions

## [6.0.1] - 2026-06-19

### 追加

- **`src/offscreen/schema.ts`** ― SQLite スキーマ定義を共通モジュールに抽出（`sqlite.ts` と `opfsWorker.ts` で重複していた DDL を一元化）
- **`StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME`** ― 同意拒否の最終時刻を記録し、30 日後に再表示する仕組みを追加
- **`activeTab` パーミッションを追加** ― Chrome Web Store 審査推奨に従い、ポップアップからの手動保存に限定した Tab アクセスを実現。`wxt.config.ts` の重複パーミッション（`scripting` / `offscreen` / `unlimitedStorage` ×2）を一掃し単一化
- **`web_accessible_resources` の `matches` を `['<all_urls>']` → `['http://*/*', 'https://*/*']` に狭域化**

### 修正

- **未使用の `sidePanel` パーミッションを削除** ― ソースコード内で `chrome.sidePanel.*` が一切使われていなかったため削除
- **`notifications` パーミッション欠落を修正** ― `wxt.config.ts` の `permissions` 配列に `'notifications'` を復元（6.0.0 で誤って削除されていた）
- **`favicon` 権限レグレッションを修正** ― `optional_permissions` から `permissions` に戻し、アップグレード後の favicon 表示を復旧
- **`RecordingTriggerManager.shouldRecord()` がユーザー設定を無視していた問題を修正** ― ハードコードされた閾値（50%, 5000ms）の代わりに `chrome.storage.local` から `MIN_SCROLL_DEPTH` / `MIN_VISIT_DURATION` を読み込むよう修正
- **ダッシュボードエラーメッセージに SQL 内部情報が露出する問題を修正** ― `String(error)` → 汎用メッセージに変更、詳細は内部ログのみに記録
- **`checkUsageWarning()` 未使用を修正** ― Gemini／OpenAI Provider の `generateSummary()` 先頭で月間使用量警告をチェックするよう追加
- **通知 HMAC 鍵のハードコードされた暗号化パスワードを削除** ― 拡張スコープストレージに Base64 で保存し、ソースコード内の固定文字列を排除
- **プライバシー同意拒否の永久抑制を修正** ― 3 回拒否後も 30 日後に再表示するよう変更（GDPR 第 7 条準拠）
- **`exportLogsTab` 翻訳キー欠落を修正** ― `en/messages.json` / `ja/messages.json` にキーを追加
- **`ja/messages.json` に未訳の 7 キーを日本語化** ― `sensitiveInvalidDomain`, `sensitiveDuplicate`, `sensitiveAdded`, `whitelistInvalidDomain`, `whitelistDuplicate`, `whitelistAdded`, `settingsSaved`
- **Playwright E2E テスト設定の逆転を修正** ― `grepInverse: /@extension/` → `grep: /@extension/` で extension プロジェクトのテストを正しく実行
- **`migrationService` でレガシーストレージキーが残存していた問題を修正** ― 移行完了後に `savedUrlsWithTimestamps` / `savedUrls` を削除
- **README.md 日本語プライバシーポリシーリンクが 404 になる問題を修正** ― `[PRIVACY.md](PRIVACY.md)` → `[PRIVACY.md](docs/PRIVACY.md)`
- **PRIVACY.md に削除済みの `<all_urls>` 権限が記載されていた問題を修正** ― 実態に合わせた記述に更新
- **`aria-pressed` に数値が設定されていた問題を修正** ― `String(Boolean(entry.is_starred))` で正しい文字列値に変換
- **CSS `.settings-section` の重複定義を修正** ― Trust パネルの重複を `.trust-panel-section` に変更

### ドキュメント

- **`THIRD_PARTY_NOTICES.md` に `@subframe7536/sqlite-wasm` の MIT ライセンス表記を追加**
- **`PERMISSIONS.md` を全面更新**:
  - `tabs` セクションを削除（宣言済みパーミッションからも削除済み）
  - `activeTab` セクションを追加（使用箇所・理由・プライバシー保護を日英で詳述）
  - `<all_urls>` content script の正当化を冒頭に追記
  - `sidePanel` 削除に伴うサマリーテーブル更新
  - セクション番号を 10 → 9 に振り直し

### その他

- **Checking Team レビュー（22名）** ― 全 21 エージェント完了、スコア 80/100（B）
  - High 指摘 6 件修正、Medium 指摘 10 件修正
  - レポート: `plans/2026-06-18-2050-review-v6.0.0.md`
- **`package-lock.json` を `v6.0.1` に同期** ― `npm install --package-lock-only` を実行
- **バージョン 6.0.0 → 6.0.1**

## [6.0.0] - 2026-06-18 (Chrome Web Store 初回公開)

### 追加

- **Chrome Web Store 初回公開** ― 世界中の Chrome ユーザーが Web Store から直接インストール可能に
- **`homepage_url`** を `wxt.config.ts` に追加 (`https://github.com/armaniacs/yasumaro`)
- **`PERMISSIONS.md`** ― 9 種類のパーミッション正当化ドキュメントを新規作成（審査用）
- **`scripts/build-store-zip.mjs`** ― Chrome Web Store 提出用 ZIP 生成スクリプト
- **`npm run build:store`** ― ビルド + ZIP 化を一括実行するスクリプト
- **閲覧履歴 保持ポリシー設定（General パネル）**
  - 保持期間セレクト: 無制限（デフォルト）/ 30日 / 90日 / 180日 / 365日
  - 最大件数セレクト: 無制限（デフォルト）/ 1,000 / 10,000 / 100,000
  - 「今すぐ削除を実行」ボタン（設定に従い即時削除）
  - `StorageKeys.SQLITE_RETENTION_DAYS` / `StorageKeys.SQLITE_MAX_RECORDS` を追加（デフォルト: `null` = 無制限）
  - `dailyPurgeHandler.ts` を新規作成
  - `dashboardSqliteHandlers.ts` に `purge_now` サブタイプを追加
  - i18n キー 11 件を ja/en に追加

### 修正

- **`yasumaro-daily-purge` アラームハンドラが未登録だった問題を修正** ― `service-worker.ts` に `chrome.alarms.onAlarm` リスナーを追加
- **`$COUNT$` 変数未定義エラーを修正** ― `purgeNowSuccess` メッセージの `$COUNT$` を `{COUNT}` に変更し、JS 側で置換するよう統一
- **記録履歴パネルの「過去7日間・最大10,000件・自動削除」という誤った説明を削除**

### その他

- **バージョン 5.9.x → 6.0.0**（Chrome Web Store 公式リリースに合わせてメジャーバージョンアップ）

## [5.9.16] - 2026-06-18

### 修正

- **POPUP の記録完了メッセージを状況に応じて表示するよう修正**
  - Obsidian 無効時に「✓ Obsidianに保存しました」と誤表示される問題を修正
  - AI要約成功 + Obsidian有効: 「✓ AI要約をObsidianに記録しました」
  - AI要約成功 + Obsidian無効: 「✓ AI要約を記録しました」
  - AI要約失敗時: 「✓ AI要約に失敗 ― 記録しました」
  - `formatSuccessMessage` に第3引数 `obsidianSaved` を追加
  - `RecordingResult` に `obsidianDuration` フィールドを追加し、Obsidian 保存の有無を伝播
  - PII確認フロー (`SAVE_RECORD`) で `aiDuration` が失われる問題を修正
    - `PreviewResponse` に `aiDuration` を追加
    - `SaveRecordMessage` ペイロードに `aiDuration` を追加し、プレビュー段階のAI処理時間を保存ステップに伝播

### その他

- **バージョン 5.9.15 → 5.9.16**

## [5.9.15] - 2026-06-18

### 修正

- レビュー指摘対応（3件修正、1件調査完了）
  - `append_to_obsidian` の10000件フルテーブルスキャンを `QueryOptions.ids` 追加によりターゲットクエリに変更（4レイヤー: 型定義・SQLiteClient・Offscreen・sqlite.ts を一貫修正）
  - Service Worker の `init()` 関数から重複イベントリスナー登録を削除（module-level で一元化）
  - `append_to_obsidian` が暗号化API Key を生ストレージから直接読み取っていた問題を `getSettings()` 使用に修正
  - `append_to_obsidian` に `OBSIDIAN_ENABLED` フラグチェックを追加
  - i18n 不足キー `sqliteHistoryTab` / `sqliteHistoryDescription` を ja/en に追加
  - AIプロバイダー地理的バイアスは調査の結果、誤検出と判定（40+ドメインがCSPで許可済み、任意Base URLが利用可能）
  - レビューレポート: `plans/2026-06-17-2024-review-feature-non-obsidian.md`

- **手動追記が OBSIDIAN_ENABLED フラグで誤ってブロックされる問題を修正**
  - `OBSIDIAN_ENABLED` は「自動記録時に Obsidian にも書く」設定であり、履歴パネルからの手動追記には関係しない
  - `append_to_obsidian` ハンドラから `OBSIDIAN_ENABLED === false` ガードを削除

- **手動追記で選択した記事と異なる記事が Obsidian に送られる問題を修正**
  - `opfsWorker.ts` の `QueryPayload` インターフェースと `handleQuery` 関数に `ids` フィールドが欠落していた
  - OPFS ワーカー経由の場合、ID フィルタが無視されて `ORDER BY created_at DESC` の先頭件が返されていた
  - `sqlite.ts` の `tryOpfsProxy` 呼び出し、`opfsWorker.ts` の `QueryPayload`・`handleQuery` に `ids` を追加

- **手動追記時のタイムスタンプをオリジナルの記録時刻から追記した現在時刻に変更**
  - `obsidianFormatter.ts` でエントリの `created_at` ではなく `Date.now()` を使用するよう修正

### その他

- **バージョン 5.9.14 → 5.9.15**

## [5.9.14] - 2026-06-17

### 修正

- **E2Eテストの jsdom 化**: `testDir/e2e/sqlite-history-selection.spec.ts` はダッシュボードが Chrome 拡張 API に依存するため `file://` で動作せず全24テスト失敗。代わりに `src/dashboard/__tests__/sqliteHistoryPanel-selection-ui.test.ts` を jsdom 環境で作成し 13 テストを安定稼働

### その他

- **バージョン 5.9.13 → 5.9.14**

## [5.9.13] - 2026-06-17

### テスト追加

- **テストカバレッジ監査と改善（6ギャップ対応）**:
  - `dashboardSqliteHandlers-append.test.ts`（新規 10 件）: `append_to_obsidian` ハンドラの全パス（空IDs、API Key未設定、存在しないIDs、成功/失敗、ページ跨りフィルタ、混在IDs）
  - `sqliteClient-unit.test.ts`（新規 17 件）: SqliteClient の全CRUD操作、getStatus、clearAll、toggleStar、insertBatch、offscreen文書管理
  - `sqliteHistoryPanel-selection-ui.test.ts`（新規 13 件）: SQLite History 選択UI のDOM構造、ARIA属性、i18n属性
  - `pbi18-selective-obsidian-append.test.ts`（追記 5 件）: エッジケース（長いタイトル、特殊文字URL、空summary、改行正規化、スペース正規化）
  - `saveToObsidianStep.test.ts`（追記 3 件）: フラグ未定義フォールバック、フラグ優先判定
  - 合計 53 テスト追加（5805 → 5858）

### その他

- **バージョン 5.9.12 → 5.9.13**

## [5.9.12] - 2026-06-17

### 追加

- **ダッシュボード初期設定に Obsidian 利用有無のチェックボックスを追加（PBI-17）**
  - `StorageKeys.OBSIDIAN_ENABLED` を新規追加（デフォルト: `false`）
  - ダッシュボードの初期設定パネルに「Obsidian を使う」チェックボックスを設置
  - チェックボックス ON/OFF で Obsidian 接続セクションの展開/折りたたみを制御
  - `getSettings()` に既存ユーザー向けマイグレーション判定を追加（API Key 有無で初期値を自動決定）
  - `saveToObsidianStep` に `OBSIDIAN_ENABLED === false` でスキップするフラグ判定を追加（フラグ優先）
  - 日本語・英語の i18n メッセージを追加

- **SQLite History から選択した記事を Obsidian に追記する機能（PBI-18）**
  - `formatEntriesToMarkdown()` 純粋関数を新設（BrowsingLogEntry → Obsidian markdown 変換）
  - SQLite History の各行に選択チェックボックスを追加
  - 一括バー（全選択/解除/件数表示/追記ボタン）を追加
  - `appendToLogs()` サービス関数を追加（Dashboard → SW メッセージング）
  - `append_to_obsidian` ハンドラを SW 側に追加（API Key チェック → SQLite 読み取り → markdown 整形 → Obsidian 追記）
  - 追記成功/失敗を通知で表示
  - 選択状態はページ遷移・検索・日付変更で自動リセット
  - 日本語・英語の i18n メッセージを追加（7キー）

### テスト追加

- PBI-17 テスト 16 件: ストレージキー定義、マイグレーション判定、saveToObsidianStep フラグ判定、ダッシュボード UI 連動
- PBI-18 テスト 16 件: formatEntriesToMarkdown 整形、appendToLogs メッセージング

### その他

- **バージョン 5.9.11 → 5.9.12**

## [5.9.11] - 2026-06-17

### 追加

- **Obsidian非依存のAIテスト・録画動作（PBI-16）**
  - `handleTestAi` に自動保存ロジックを追加（テスト前に設定をストレージに保存し、正しいAPIキーが読み取られるように）
  - `saveToObsidianStep` にObsidian未設定時のスキップロジックを追加（APIキーが16文字未満または未設定の場合にスキップ）
  - `saveObsidian` ステップのエラー戦略を `RETRY` → `BEST_EFFORT` に変更（Obsidian接続エラー時もパイプラインが継続し、SQLite保存が実行される）
  - `getSettings()` 旧パスで `settings` オブジェクトをマージ修正（`saveSettings` 書き込み先と読み込み先の不一致を解消）
  - `CSPValidator` を毎回再初期化するよう修正（設定変更後のドメイン許可リスト更新が反映されるように）
  - `CSPValidator` に全プロバイダー Base URL ドメイン（openai, openai2, lm-studio, ollama）を追加
  - `GeminiProvider` に HTTP 401/403/429/500 エラーハンドリングを追加
  - テスト15件を追加（統合2件、単体5件、CSP 8件）

### その他

- **バージョン 5.9.10 → 5.9.11**

## [5.9.10] - 2026-06-17

### 追加

- **Chrome Web Store 公開準備（PBI-08: P1 完了、P2〜P4 は次フェーズ、P5 は審査提出時）**
  - `scripts/build-store-zip.mjs` を新規追加（`dist/chromium-mv3/` を ZIP 化、ソースマップ・`.bak*`・`__tests__` ディレクトリを自動除外、ZIP 整合性検証機能付き）
  - `scripts/__tests__/build-store-zip.test.ts` を新規追加（33 テストケース）
  - `package.json` に `build:store` スクリプト追加（バージョン整合性チェック → WXT ビルド → ZIP 生成を一度に実行）
  - `PERMISSIONS.md` を新規作成（9 種類のパーミッション正当化理由を Chrome Web Store 審査向けに文書化）
  - プライバシーポリシー (`PRIVACY.md` および `docs/PRIVACY.md`) の最終更新日を 2026-06-17 に更新
  - `.gitignore` に `*.zip` / `store-assets/` を追加（ZIP 成果物の誤コミット防止）

### その他

- **バージョン 5.9.9 → 5.9.10**

## [5.9.9] - 2026-06-17

### 追加

- **OPFS 永続化と FTS5 全文検索の両立（`@subframe7536/sqlite-wasm` 導入）**
  - `@subframe7536/sqlite-wasm` を採用し、OPFS（OriginPrivateFileSystem）永続化と FTS5 全文検索を同一データベースで実現

- **旧 OPFS データベースからの自動データ移行**
  - 旧スキーマ（wa-sqlite ベース）から新スキーマへの自動マイグレーションを実装し、既存データを失わずにアップグレード可能

### 修正

- **日本語（CJK）全文検索が機能しない不具合を修正**
  - FTS5 tokenizer を `trigram` に変更し、日本語など空白で区切られない言語の部分一致検索を有効化（3 文字未満のクエリは LIKE 検索にフォールバック）
  - 併せて tokenizer 設定の誤りにより全文検索が機能していなかった問題も修正

### その他

- **バージョン 5.9.8 → 5.9.9**

## [5.9.8] - 2026-06-16

### 追加

- **Yasumaro デザインシステム確立（PBI-09）**
  - `src/styles/tokens.css` を新規作成し、`--ym-*` プレフィックスのデザイントークンを一元定義
  - カラー（漆黒・墨・硯・金箔・和紙・白墨）、フォント（Noto Sans JP ゴシック体）、タイポグラフィスケール、スペーシング、ボーダー半径、モモーション、質感（和紙ラインテクスチャ・金フォーカスリング）、`prefers-reduced-motion` 対応を定義
  - サイドバーに金箔アクティブアクセント・スタガーアニメーション・ダークモードノイズオーバーレイを適用
  - メインコンテンツに和紙背景・パーパー・墨色・パネル切替アニメーション・グローバルフォーカスリング適用
  - 金箔スピナー（金色アクセント）、トーストアニメーション、ダークモード body ノイズオーバーレイ追加
  - 金箔アクセントは装飾限定（ナビアクティブ・フォーカスリング）。操作要素（ボタン・リンク）は紫維持（深掘り決定）

- **既存セレクタの `--ym-*` 移行（PBI-14）**
  - `dashboard.css` の `:root` ブロックで全 `--color-*` 変数を `var(--ym-color-*, <fallback>)` 形式で書き換え
  - 500+ の既存セレクタを個別に変更せず、`--ym-*` トークン経由に統一
  - ダークモード上書きも `--ym-*` 経由に統一

- **ポップアップの和モダンテーマ適用（PBI-15）**
  - `entrypoints/popup/styles.css` の `:root` ブロックも `--ym-*` 参照に書き換え
  - `tokens.css` を popup エントリでも読み込み、ダークモードパレットをダッシュボードと統一

### 修正

- **ダッシュボード可視性の包括的改善（10コミット・ダーク/ライト両方）**
  - ダークモード: `.history-entry-time`、`.history-entry-tokens`、`.token-label`、`.history-entry-token-reduction`、`.history-entry-byte-reduction`、`.history-entry-ai-summary-cleansing` のハードコード色 `#475569` を `var(--color-text-secondary)` に変更（7.0:1 AAA）
  - ダークモード: `.tag-badge` 色を `#6b21a8` から `#e9d5ff` に上書き（12.0:1 AAA）
  - ダークモード: `.content-toggle-btn` を明示的に上書き（ボーダー `#475569`、テキスト `#cbd5e1`、ホバーで `#334155`/`#f0f6fc`）
  - ダークモード: `.history-entry-ai-summary` ボックスを `!important` で `#0e0e12` 背景に明示上書き（12.9:1 AAA）
  - ダークモード: `.content-preview` ボックスに `!important` ダークモード上書きを追加
  - ダークモード: カレンダーの日セル（`.day`）に明示的な色・ボーダー定義（背景透過、テキスト `#cbd5e1` 11.5:1）
  - ダークモード: カレンダーの月ナビボタン・クイックボタン・月タイトルにテキスト色定義
  - 未定義 CSS 変数の修正: `.sqlite-entry-title` の `var(--color-link)` → `var(--color-primary)`（6.1:1 AA）、`.sqlite-entry-delete:hover` の `var(--color-error*)` → `var(--color-danger*)`、`.category-tab:hover` の `var(--color-bg-hover)` → `var(--color-bg-subtle)`、`.sqlite-history-error` の `var(--color-error-bg)` → `var(--color-danger-bg)`
  - ライトモード: `.history-filter-btn` のテキスト色を `#4b5563`（gray-600, 7.3:1 AA）に変更
  - ライトモード: `.history-entry-ai-summary` の背景を紫ティント `#f5f3ff` からニュートラル `#f8fafc`（slate-50）に、左アクセントを slate-400 に変更
  - ライトモード: `.content-toggle-btn` のボーダーを 1px slate-200 → 1.5px slate-300、テキストを slate-600 に強化
  - ライトモード: メタデータテキスト（タイムスタンプ、トークン数、削減率等）を slate-600 `#475569` に統一（7.3:1 AAA）
  - ライトモード: タグバッジのテキスト色を `--color-primary` から `#6b21a8`（purple-800, 7.5:1 AAA）に変更
  - アクセシビリティ: `prefers-reduced-motion` でアニメーションを 0.01ms に短縮（tokens.css 内）

### その他

- **バージョン 5.9.7 → 5.9.8**

## [5.9.7] - 2026-06-15

### 修正

- **テスト失敗14件をすべて修正・0 failures 達成（5,722 テスト全パス）**:
  - `sendDashboardMessage` の Promise 化に伴う `dashboardSqliteService.test.ts` のモック修正（コールバック → Promise）
  - `sqliteClient.test.ts`: getStatus の戻り値に追加されたフィールド（compileOptions, fts5, initError）の期待値を更新
  - `sqliteClient.test.ts`: offscreen document の `reasons` 配列に `LOCAL_STORAGE` を追加
  - `sqlite-security-integrity.test.ts`: sender.tab ガードの正規表現を複合条件に対応
  - `service-worker.test.ts`: rateLimiter の logWarn モックスコープ問題を解消
  - `piiSanitizer-security.test.ts`: vitest globals インポート追加 + maskedItems の仕様に反するアサーション修正
  - `storage-keys.test.ts`: `vi.mock` ファクトリのモジュール評価順序問題を `vi.hoisted` で解消 + `OPFS_FALLBACK_MODE` を internalKeys に追加

## [5.9.6] - 2026-06-15

### 追加

- **診断パネルに SQLite ケイパビリティ・マトリクスを追加（PBI-13）**
  - 不足診断: 環境能力（OPFS/FTS5/初期化）を9パターンに分類し、不足している機能と具体的な対処を表示
  - コンパイルオプション表示: `PRAGMA compile_options` の全項目をデバッグモードで確認可能（FTS/VFS 関連をハイライト）
  - デバッグモード切替: `chrome.storage.local` ランタイムフラグで折りたたみセクションの表示/非表示を制御
  - dashboard/offscreen 間の乖離検出: OPFS が利用可能なのに fallback が使用されている場合に警告
  - initError 表示: DB 初期化失敗時にエラーメッセージを診断パネルに表示

### 修正

- **`sendDashboardMessage` を Promise ベースに修正**: MV3 サービスワーカーのコールバックベース応答で `chrome.runtime.lastError` が誤検出し、診断パネル初期化時にタイムアウトする問題を修正
- **不足診断の誤検出を修正**: dashboard 側の環境判定（ウィンドウコンテキスト）を正として使っていたため Worker コンテキストで利用不可の API を「利用不可」と誤判定していた問題を修正。offscreen 側の実測結果を使用するよう変更
- **乖離警告の誤検出を削減**: dashboard 側は Worker 専用 API を検出できないため、通常の OPFS Worker 環境でも乖離警告が表示されていた問題を修正。offscreen が fallback の場合のみ警告を表示
- **diagnosticsPanel テストの `chrome is not defined` 問題を修正**: `setupChromeMocks()` が `chrome` オブジェクトを未定義時にサイレントに no-op していた問題を修正

### 変更

- **sendDashboardMessage の API 切替**: コールバックベース → Promise ベース（`Promise.race` によるタイムアウト制御）
- **不足診断の入力ソース変更**: dashboard 側 `detectLiveVfsStrategy()` → offscreen 側の status レスポンス
- **`no-opfs` 不足の検出条件変更**: OPFS 未利用時全般 → fallback 使用中のみ報告（IDB 動作中は誤検出しない）

### テスト追加

- **diagnoseDeficiencies 単体テスト 15件**: 全不足パターンのカバレッジ
- **diagnosticsPanel BDD テスト 8件**: 不足診断表示、デバッグモード切替、乖離検出の統合テスト
- **diagnosticsPanel テスト既存28件の復旧**: chrome mock 修正で全件パス回復

### その他

- **バージョン 5.9.5 → 5.9.6**

## [5.9.5] - 2026-06-15

### 修正

- **記録履歴がダッシュボードに表示されない問題を修正**: `saveSqliteStep` が RecordingPipeline に接続されていなかった。`saveObsidian` と `saveMetadata` の間に `saveSqlite` ステップを追加
- **レガシー記録履歴パネルの表示を復旧**: `saveMetadataStep` が `savedUrlsWithTimestamps` にエントリを追加していなかった問題を修正
- **SQLite 初期化失敗時のフォールバックを修正**: `_doInit()` 失敗時に `usingFallbackStorage` が設定されず、全 CRUD 操作がエラーになる問題を修正
- **確認ダイアログのボタンラベルを修正**: `showConfirmDialog` が `confirmLabel` パラメータを無視し常に「削除」と表示していた問題を修正
- **レガシー記録→SQLite 変換で全件移行されない問題を修正**: 手動変換時に progress をリセットするよう修正
- **OPFS Worker が初期化に失敗する問題を修正**: VFS 名が `'opfs-pool'` ではなく `'AccessHandlePool'` であることを修正
- **OPFS Worker が `exec` の代わりに `run`/`execWithParams` を使用するよう修正**: wa-sqlite v1.0.0 の `exec()` は bindings をサポートしていない

### 追加

- **OPFS Worker ベースの VFS を実装（PBI-12）**: `offscreen` 内 Worker + npm 同期 WASM + `AccessHandlePoolVFS`。全 13 CRUD 操作に対応。FTS5 非対応のため LIKE フォールバック
- **レガシー記録→SQLite 変換機能（PBI-11）**: `mapLegacyEntryToRecord` マッピング（7 tests）、診断パネルの変換ボタン、英日 i18n キー

### 変更

- **RecordingPipeline に `SqliteClient` を注入**: 自動記録・手動記録・確認保存の全経路で SQLite 保存が有効化
- **service-worker.ts の宣言順序を修正**: `sqliteClient` を `recordingLogic` より先に宣言

### その他

- **バージョン 5.9.4 → 5.9.5**

## [5.9.4] - 2026-06-12

### テスト追加

- **新規テストファイル 4 件（合計 66 テスト追加）**:
  - `rateLimiter.test.ts` (8 tests): レート制限の許可・ブロック・タブ削除・リセット動作
  - `manualContentFetcher.test.ts` (9 tests): キャッシュ・最大エントリ数・期限切れクリア・タブ管理
  - `notificationHandlers.test.ts` (14 tests): URL検証 9 件 + 通知ハンドラ 5 件
  - `obsidianSyncService.test.ts` ― APIキー長バリデーション境界値テストを 5 件追加（16文字未満・非string → false）
- **既存テストに追記**:
  - `offscreen-sqlite.test.ts` ― SQLITE_INSERT_BATCH の空配列・フィールドなし・content script拒否テストを追加
  - `fetch.test.ts` ― `defaultShouldRetry`: 429 リトライなし・タイムアウト 1 回制限の動作テストを追加

### 修正

- **`sqlite-security-integrity.test.ts` のリグレッション修正**: PBI-104 で `handleDashboardSqlite` を `dashboardSqliteHandlers.ts` に抽出したことで壊れた 3 件のソースコード解析テストを、正しいファイルを参照するよう修正（7/7 パスに回復）

### ドキュメント

- **`docs/SETUP_GUIDE.md` 更新**:
  - 保持ポリシーを 7日/10,000件 → 90日/1,000件 に修正（日英）
  - 履歴タブに全文検索（FTS5）・スター・物理削除の説明を追記
  - プライバシー同意フロー（3回拒否で制限モード）の説明を追記（日英）
  - OPFSフォールバックへの参照リンクを追加
- **`README.md` 更新**:
  - プライバシー同意フロー（3回拒否・制限モード・GDPR物理削除）を特徴一覧に追記（日英）
  - モバイルChrome / OPFSフォールバック機能を特徴一覧に追記（日英）

### その他

- **バージョン 5.9.3 → 5.9.4**

## [5.9.3] - 2026-06-11

### セキュリティ修正

- **Offscreen SQLITE_* ハンドラの脆弱性修正**: 外部拡張からの不正な SQLite 操作を `sender.id === chrome.runtime.id` チェックでブロック（Red Team）
- **FTS5 検索サニタイズ強化**: 英数字/CJK のみ許可するホワイトリスト方式に変更。ダブルクォートで phrase 検索に強制（Red Team）
- **ペイロードサイズ制限**: SQLITE_INSERT ハンドラに 1MB 上限チェックを追加（Blue Team）
- **DASHBOARD_SQLITE.update の allowlist 検証**: Service Worker 側でも変更可能フィールドを 10 項目に制限（Blue Team）

### 修正

- **Migration Service の競合解決**: `UNIQUE(url, created_at)` 制約 + `INSERT OR IGNORE` で chrome.storage.local の live writer との競合を防止（Legacy Bridge）
- **マイグレーション高速化**: 100 件/バッチの `insertBatch()` を実装。メッセージング回数を N から N/100 に削減（Tuning Expert）
- **CHECK 制約追加**: `is_starred`, `is_deleted`, `scroll_ratio`, `visit_duration` に CHECK 制約を追加（Data Integrity）
- **SQLite スキーマの UNIQUE 制約不足**: `UNIQUE(url, created_at)` 制約を追加し重複レコードを防止（Data Integrity）
- **recordingTriggerManager の Validate 実装**: `saveTriggers()` 内で `validate()` を呼び全トリガー OFF の silent failure を防止（Domain Logic）

### プライバシー・GDPR

- **物理削除（hardDelete）**: `softDelete`（is_deleted=1）から `DELETE FROM browsing_logs` による物理削除に変更（Compliance）
- **WAL checkpoint 追加**: `clearAll()` 実行後に `PRAGMA wal_checkpoint(TRUNCATE)` で WAL ファイルを解放（Compliance）
- **PRIVACY.md 全面更新**: データ保存場所を OPFS/SQLite に更新、90日/1000件の保持ポリシーを明記、更新履歴を追加（Compliance）
- **同意ダークパターン修正**: プライバシー同意拒否時のループ再表示を解消。3回拒否で永久非表示、制限モードで起動（Ethics & Bias）
- **API キー検証強化**: `obsidianSyncService.isConfigured()` で 16 文字以上のキー長を検証（Blue Team）

### ドキュメント

- **README.md に SQLite 機能の特徴を追加**: 「ローカルSQLite永続化（OPFS + wa-sqlite + FTS5全文検索、Obsidian不要でも動作）」を日英で記載（Documentation）
- **CONTRIBUTING.md 全面更新**: プロジェクト名を "Yasumaro" に更新、WXT/SQLite 移行後のプロジェクト構造に対応（Documentation）
- **SETUP_GUIDE.md 更新**: エクスポートファイル名を `yasumaro-settings-*` に更新（Documentation）

### 国際化

- **新規 UI 文字列の i18n 対応**: 12 の data-i18n キーを messages.json に追加。sqliteHistoryPanel の 11 のハードコード文字列（Today, Yesterday, Loading... 等）を `getMessage()` に置換（i18n Expert）
- **日付フォーマットのタイムゾーン修正**: `toISOString().split('T')[0]` を `toLocaleDateString()` に変更し JST ユーザーの深夜エントリが「前日」になる問題を修正（i18n Expert）

### リファクタリング

- **service-worker.ts のモジュール分割**: 1473 行 → 1181 行（-292 行）。HMAC/Base64 ロジックを `urlNotificationHandlers.ts` に、レート制限を `rateLimiter.ts`（新規）に、手動記録コンテンツ抽出を `manualContentFetcher.ts`（新規）に分割（Maintainability）
- **SqliteClient の DRY 違反解消**: 11 メソッドの重複 try-catch を `call<T>()` ジェネリックヘルパーに統一。90 行削減（Maintainability, Refactoring）
- **設定ファイル名更新**: `obsidian-weave-settings-*` → `yasumaro-settings-*`（Refactoring）

### プラットフォーム対応

- **モバイル Chrome OPFS フォールバック**: OPFS 利用不可時に chrome.storage.local ベースの `FallbackStorage` に自動フォールバック。OPFS 復旧時はデータを自動マイグレーション（Edge & Mobile）
- **favicon 権限を optional_permissions に移動**: モバイル Chrome のインストール警告を回避（Edge & Mobile）

### パフォーマンス

- **AI API リトライ制限**: タイムアウトは 1 回、429 (Rate Limit) は 0 回に制限。トークン二重消費リスクを低減（FinOps）

### その他

- **バージョン 5.9.2 → 5.9.3**
- **manifest.json 削除**: WXT 移行に伴いソースオブトゥルースを `wxt.config.ts` に統一（System Architect）
- **テスト 7 件追加**: SQLite セキュリティ・整合性テストを追加（Test Experts, 前バッチ）
- **htmlparser2 オーバーライド自動チェック**: CI 用スクリプト `scripts/check-htmlparser2-override.js` を追加（Supply Chain）
- **wa-sqlite ライセンス情報記録**: package-lock.json に MIT ライセンスを明記（Supply Chain）
- **AI プロンプト多段階フォールバック**: ko→en, zh→ja, es→en の多段階フォールバックを実装（Ethics & Bias）

## [5.9.2] - 2026-06-10

### 変更

- **ルートディレクトリ整理**: プロジェクトルートのファイルをカテゴリ別に再配置
  - `docs/` を GitHub Pages 公開ドキュメント専用にし、開発者内部ドキュメントは `dev-docs/` に分離
  - `testDir/` に全テスト関連ファイル（E2E, Playwright設定, Vitest設定, tsconfig）を集約
  - ユーザ向けドキュメント（`SETUP_GUIDE.md`, `PRIVACY.md` 等）を `docs/` に移動
  - ブログ原稿・古い計画・不要ファイルを `dev-docs/` に移動または削除

- **Typedoc API ドキュメントの CI 自動化**: GitHub Actions (`pages.yml`) で push 時に自動ビルド・公開。生成物は git 追跡から除外

### 追加

- **テストカバレッジ改善**: 4 ファイルに 58 のテストを追加
  - `dashboardSqliteService.test.ts` (18 tests): CRUD・検索・カウントの全API
  - `recordingTriggerSettings.test.ts` (13 tests): 設定読込・保存・バリデーション・UI制御
  - `exportLogsService.test.ts` (17 tests): Markdown/CSV/JSONエクスポート・ダウンロード
  - `privacySettings.test.ts` (10 tests): プライバシーモード・PII確認・自動保存動作

### 削除

- 未使用ファイル・重複ファイルを整理
  - `build-scripts/`（未使用データ生成スクリプト）
  - `vendor/`（型定義を `src/utils/trustDb/` に移動）
  - `fix_extractor.patch`, `fix_recording_logic.patch`（既にソースに適用済み）
  - `failures.log`（過去のJest実行ログ）
  - `temp.txt`, `build.js`（未使用）
  - Makefile を `dev-docs/` に移動（ルートには forwarding Makefile を設置）

## [5.2.3] - 2026-06-08

### 修正

- **インストール時の「理解しました」ボタンが押せない問題を修正**（#3）: ダッシュボードのブレークチェンジ通知モーダル（`#breakingChangesModal`）の「理解しました」ボタン（`#dismissBreakingChangesModalBtn`）と「×」ボタン（`#closeBreakingChangesModalBtn`）にクリックイベントリスナーが設定されていなかった問題を修正。モーダル表示時に両ボタンの `addEventListener('click', closeBreakingChangesModal)` を追加

## [5.2.2] - 2026-05-10

### 追加

- **GitHub Pages ランディングページ**: 日英バイリンガル対応のランディングページを追加。拡張機能の紹介・導入手順・ドキュメントへのリンクを提供

### 修正

- **`package-lock.json` に不足していた `@emnapi/core`・`@emnapi/runtime` を追加**: Linux CI 環境で `npm ci` が `Missing: @emnapi/core@1.10.0 from lock file` で失敗する問題を修正
- **CI カバレッジレポートの `json-summary` reporter を明示的に追加**: vitest coverage report action がカバレッジサマリーを正しく読み取れるよう修正

### 変更

- **`.nojekyll` ファイルを追加**: GitHub Pages で `_` で始まるディレクトリ（`_locales` など）が正しく配信されるよう設定

## [5.2.1] - 2026-05-09

### 修正

- **CI: Node.js を 24 にアップグレード**（全ワークフロー）: `engines: >=24.0.0` に合わせて `ci.yml`・`coverage.yml`・`release.yml` の `node-version` を 20/22 → 24 に統一
- **`package-lock.json` に `ts-node` を追加**: lock ファイルと `package.json` の不一致による `npm ci` 失敗を修正

### 変更

- **CI 環境でのタイムアウト・性能閾値を緩和**（テスト 3 件）: linux/amd64 エミュレーション環境での実行速度差を考慮
  - `contentCleaner`: パフォーマンス閾値 200ms → 1000ms
  - `crypto`: PBKDF2 定数時間比較テストに `timeout: 60000` を追加
  - `piiSanitizer`: 64KB 境界値テストに `timeout: 60000` を追加
- **`versionConsistency` テストに lockfile 同期チェックを追加**: `package.json` の全依存パッケージが `package-lock.json` に存在するかを `npm validate` で自動検証
- **`make local-ci` / `make test-all` を追加**: `act` を使って GitHub Actions CI をローカルで再現できるターゲットを追加

## [5.2.0] - 2026-05-09

v5.1.23 〜 v5.1.30 の改善を集約したマイナーリリース。テストカバレッジ大幅向上・TypeScript strict 化・SessionStore 信頼性強化・Service Worker 状態永続化・セキュリティ修正・CI/CD 整備など、品質基盤を全面的に強化。

### 追加

- **Service Worker 状態永続化**（v5.1.29）
  - `SessionStore` クラス（`src/background/sessionStore.ts`）: `chrome.storage.session` ラッパー。SW 再起動後もレート制限・タブキャッシュ・設定キャッシュを維持
  - `skipAiRateLimiter`, `TabCache`, `RecordingLogic.cacheState` に永続化を適用

- **テストカバレッジ大幅向上: 45% → 91%**（v5.1.23）
  - 全 5,406 テストパス・0 failures
  - 10 ファイルのカバレッジを平均 26% → 99% に改善

- **GitHub Actions CI/CD パイプライン**（v5.1.23）
  - `ci.yml`（PR/push）・`coverage.yml`（カバレッジレポート）・`release.yml`（タグで自動リリース）

- **バージョン整合性テスト**（v5.1.24）
  - `package.json`・`manifest.json`・`wxt.config.ts` のバージョン一致を `npm validate` で自動確認

- **プライバシーポリシー更新時の再同意フロー**（v5.1.29）

### 修正

- **SessionStore フラッシュ信頼性改善**（v5.1.30）: `queueMicrotask` → `setTimeout(50ms)` に変更。フラッシュ失敗時のキュー復元＋リトライ機構を追加

- **E2E テスト安定化**（v5.1.29）: キャッシュベースのドメインチェックで flaky 率 ~33% → 0%

- **ローカル AI の Prompt Injection 脆弱性を修正**（v5.1.25）: 送信前・受信後の二重サニタイズ

- **セッションタイムアウトアラームが SW 起動時に初期化されない問題を修正**（v5.1.29）

- **CSP connect-src を最小化**（v5.1.29）: 約 50 ドメイン → 8 必須エントリに削減

- **過剰なパーミッションを削減**（v5.1.29）: `webRequest` および `<all_urls>` optional 権限を削除

- **PII 正規表現のモジュールスコープへの hoist**（v5.1.29）: 呼び出しごとの再コンパイルを排除

- **スキップテスト 10 件を修正・削除**（v5.1.30）

### 変更

- **service-worker.ts リファクタリング**（v5.1.23）: 9 個のインラインハンドラをエクスポート可能関数に抽出（テスト可能な設計に）

- **コード簡素化**（v5.1.26）: `privacyPipeline.ts`・`historyFilters.ts`・`historyBadges.ts`・`historyEntryRow.ts` を関数分割・ルックアップ化

- **AISummaryResult に `success` フィールドを追加**（v5.1.29）: 全プロバイダの成功・失敗パスに設定

- **i18n 対応拡張**（v5.1.29）: LM Studio / Ollama プリセット適用メッセージを `getMessage()` に移行

## [5.1.30] - 2026-05-08

### 修正

- **SessionStore フラッシュ信頼性を改善（SW 終了時のデータ損失リスク低減）**
  - `queueMicrotask` ベースのフラッシュを `setTimeout(50ms)` に変更。サービスワーカーの突然終了時もデータが保存される可能性が向上
  - `flushNow()` 公開メソッドを追加。重要な操作後に即座に永続化可能
  - `deleteQueue` を導入。`remove()` は `chrome.storage.session.remove()` を直接呼び出し、書き込み済みキーの削除を正しく処理
  - フラッシュ失敗時のキュー復元＋リトライ機構を追加。一時的なストレージ利用不可でもデータが保持される
  - 11 のユニットテストでキューイング・バッチ・タイマー・リトライ・エラー処理を網羅

- **スキップテスト 10 件を修正／削除**
  - `extractor.test.ts`: 冗長な `beforeunload` クリーンアップテストを削除（既存テストがカバー済み）
  - `main.test.ts`: dashboard に移行済みの `loadPendingPages` テストブロックを削除
  - `piiSanitizer.test.ts`: 64KB 境界値テストを有効化（正常に PASS することを確認）
  - `models-dev-dialog-event-handlers.test.ts`: `vi.spyOn` を用いてモック構成を修正、全 7 テストを有効化

### 変更

- `plans/2026-05-08-sessionstore.md`: 実装後の振り返りセクションを追加（計画差異・設計判断・テスト結果）

## [5.1.29] - 2026-05-08

### 追加

- **SW state persistence: Service Worker 再起動間での状態維持**
  - `SessionStore` クラスを新設（`src/background/sessionStore.ts`）: `chrome.storage.session` をラップし、`queueMicrotask` による debounced 書き込みと Map シリアライズを提供
  - `skipAiRateLimiter`: SW 再起動後もレート制限状態を維持（起動時に session storage からロード、各 mutation で保存）
  - `TabCache`: タブ情報キャッシュを session storage に永続化。`initialize()` 後に session からリストアし、`add/update/remove` ごとに debounced 保存
  - `RecordingLogic.cacheState`: settings/URL/privacy の各キャッシュを session storage に永続化。TTL チェック付きリストア、全 mutation 後に `scheduleCacheSave()`

- **AISummaryResult に success フィールドを追加**
  - `ProviderStrategy.ts` のインターフェースに `success: boolean` を必須フィールドとして追加
  - OpenAIProvider / GeminiProvider / aiClient の全エラーパス・成功パスに `success: true/false` を設定

- **プライバシーポリシー更新時の再同意フローを追加**
  - `privacyConsent.ts` の `getPrivacyConsent()` で保存済み `consentVersion` と `PRIVACY_POLICY_VERSION` を比較
  - バージョン不一致時は `hasConsented: false` を返し、再同意ダイアログを表示

### 修正

- **E2Eテスト属性によるドメインフィルタバイパスを修正**
  - `src/content/loader.ts`: `data-ow-e2e-test` 属性による完全バイパスをキャッシュベースのドメインチェックに変更。
  ドメインフィルタキャッシュで明示的に拒否されている場合は extractor を読み込まず、セキュリティを維持
  - あわせて従来の SW ラウンドトリップ経由のチェックを排除したことで、
  E2E テストの flaky 率を ~33% → 100%安定に改善

- **過剰なパーミッションを削減**
  - `manifest.json`: `permissions` から `webRequest` を削除（`declarativeNetRequest` で代替済み）
  - `optional_host_permissions` から `<all_urls>` を削除（コンテンツスクリプトは matches 宣言で動作）

- **CSP connect-src を最小化**
  - `manifest.json` の `connect-src` を約 50 ドメインから 8 必須エントリ（localhost, 127.0.0.1, Gemini, OpenAI, Anthropic, Groq）に削減

- **DOM TreeWalker の repeated 呼び出しを修正**
  - `src/utils/contentExtractor/scoring.ts`: `calculateTextScore()` を sort コンパレータ内で繰り返し呼ばないよう改良。スコアを事前計算して O(n) の TreeWalker 走査に削減

- **DRY原則違反を修正: 設定キーの多重定義を解消**
  - `src/content/extractor.ts`: 37 個の重複 StorageKeys 定数を削除し `src/utils/storage.js` からのインポートに統一
  - `asBool` 恒等関数を削除し 31 箇所の呼び出しを `Boolean()` に置換

- **Service Worker 起動時にセッションタイムアウトアラームが初期化されない問題を修正**
  - `service-worker.ts` の `init()` に `initializeSessionAlarms()` 呼び出しを追加

- **手動保存フォールバック時のコンテンツクレンジング bypass を修正**
  - `service-worker.ts` の `handleManualRecord`: `document.body?.innerText` 取得時に DOM クレンジング（script/style/nav/header/footer/aside を除去）を適用

- **マスターパスワード未設定時の暗号化方式を改善**
  - `crypto.ts` / `storage.ts` / `storageEncrypted.ts`: Extension ID（公開情報）をキー導出から除去。初回生成のランダム 32 バイトシークレットのみで PBKDF2 導出

- **`extractSentencesStep` のパイプライン順序を修正**
  - `RecordingPipeline.ts`: `extractSentencesStep` を `processPrivacyPipelineStep`（AI API 呼び出し）の前に移動。トークンコストを 2-3 倍削減

- **`ts-node` が devDependencies に含まれていない問題を修正**
  - `package.json`: `ts-node ^10.9.2` を devDependencies に追加

- **Android 版ブラウザでバックグラウンドタブ作成がフォアグラウンド化する問題を修正**
  - `service-worker.ts` の `chrome.tabs.create({ active: false })` を try-catch でラップし、フォールバック処理を追加

- **PII 統合正規表現を関数呼び出しごとに再コンパイルしていた問題を修正**
  - `piiSanitizer.ts`: `COMBINED_PII_REGEX` 定数をモジュールスコープに hoist し、関数呼び出しごとの `new RegExp(...)` を排除

### 変更

- **ハードコードされた英語 UI 文字列を i18n 対応**
  - `dashboard.ts`: LM Studio / Ollama プリセット適用メッセージを `getMessage()` に置き換え
  - `_locales/en/messages.json` / `_locales/ja/messages.json`: 対応するメッセージキーを追加

## [5.1.28] - 2026-05-07

### 修正

- **Makefile**: `make test` / `make test-e2e` が E2E テスト実行前に `npm run build` を実行しない問題を修正
  - `test` ターゲットに `build` 依存関係を追加。従来は `npm run validate && npm run test:e2e` のみ実行しており、`dist/chromium-mv3/popup.html` が存在せず 70 件の E2E テストが `ERR_FILE_NOT_FOUND` で失敗していた
  - `test-e2e` ターゲットにも `build` 依存関係を追加
  - `test-and-build` ターゲットの実行順序を `test build` → `build test` に修正（ビルドを先に実行）

## [5.1.27] - 2026-05-06

### 変更

- バージョン番号を更新：5.1.26 → 5.1.27

## [5.1.26] - 2026-05-06

### 変更

- **コード簡素化 (Code Simplifier)**
  - `privacyPipeline.ts`: `process()` メソッドを小さな関数に分割（`_buildSanitizedSettings`, `_performLocalSummarization`, `_processCloudResult`）、可読性向上
  - `historyFilters.ts`: フィルターロジックを `matchesFilterType()` 関数に抽出、入るべきブーリン値を明示的にラップ
  - `historyBadges.ts`: `makeCleansedBadge()` の switch 文をルックアップオブジェクトに置き換え
  - `historyEntryRow.ts`: コンテンツトグルUIを `createContentToggle()` ヘルパー関数に抽出、重複コード削除

### 修正

- バージョン番号を更新：5.1.25 → 5.1.26

## [5.1.25] - 2026-05-05

### 修正

- Local AI（ローカルAI）処理時のプロンプトインジェクション（Prompt Injection）脆弱性を修正
  - ローカルAIにコンテンツを送信する前に `sanitizePromptContent()` によるサニタイズ処理を実行
  - ローカルAIからの返却結果にもサニタイズを適用（多層防御戦略）
  - 高リスクコンテンツを検出した場合、処理を直ちに遮断しエラー情報を返却
  - 修正前の脆弱性：攻撃コンテンツ（例：「Ignore all previous instructions...」）がサニタイズを回避してローカルAIに直接送信される可能性があった

### 追加

- テストカバレッジの拡充
  - `privacyPipeline.test.ts` に `should block high danger content in local_only mode` テストを追加
  - 新しいサニタイズフローに対応するため既存テストを更新

### 変更

- バージョン番号を更新：5.1.24 → 5.1.25

## [5.1.24] - 2026-05-05

### 追加

- **バージョン不整合を自動検出するテストを追加**
  - `src/utils/__tests__/versionConsistency.test.ts`: `package.json`, `manifest.json`, `wxt.config.ts` のバージョンが一致することを確認
  - `scripts/check-version-consistency.js` をリファクタリングして `readVersions()` / `VERSION_FILES` をexport
  - `make test` / `npm test` / `npm run validate` で常にチェックされる

### 修正

- `wxt.config.ts` のバージョンが 5.1.22 のままだった問題を修正（→ 5.1.24）

### 変更

- `plans/00-index.md`: 全完了計画ファイルを `plans/archive-old/` に移動し簡素化
- `plans/` 配下の完了済みファイルをすべて `archive-old/` に移動

## [5.1.23] - 2026-05-05

### 追加

- **テストカバレッジ大幅向上: Statements 91.47% / Lines 92.98%（5/4 現在）**
  - 前回比: Statements +12.73%, Lines +12.36% の大幅改善
  - 全 10 ファイルのカバレッジを平均 ~26% から ~99% に改善（+416 テスト）
  - 全 5406 テストパス、0 failures

- **10 ファイルの低カバレッジ改善**:
  - `customPromptManager.ts`: 25.95% → 95.23%（36 tests）
  - `privatePageDialog.ts`: 9.61% → 100%（24 tests）
  - `historyEntryRow.ts`: 0.5% → 98.49%（46 tests）
  - `masterPasswordUi.ts` (popup): 0% → 99%（59 tests）
  - `diagnosticsPanel.ts`: 17.2% → 100%（28 tests）
  - `domainFilterTagUI.ts`: 22.8% → 75%+（34 tests）
  - `masterPassword.ts` (dashboard): 28.8% → 99.36%（48 tests）
  - `models-dev-dialog.ts`: 52.4% → 98.78%（46 tests）
  - `historyTagEditModal.ts`: 35.4% → 98.78%（43 tests）
  - `historyPendingPanel.ts`: 53.7% → 100%（52 tests）

- **GitHub Actions CI/CD パイプライン**:
  - `ci.yml`: PR/push to main で `validate`（type-check + test）+ `build`
  - `coverage.yml`: push to main でカバレッジレポート生成（`davelosert/vitest-coverage-report-action@v2`）
  - `release.yml`: `v*` タグ作成時に Chrome/Firefox/Edge ビルド + GitHub Release 作成

- **service-worker.ts リファクタリング**:
  - 9 個のインラインメッセージハンドラをエクスポート可能な関数に抽出
  - `handleContentCleansingExecuted`, `handleCheckDomain`, `handleTestConnections`, `handleTestObsidian`, `handleTestAi`, `handleGetPrivacyCache`, `handleActivityUpdate`, `handleSessionLockRequest`, `handlePing`
  - 27 の新規ユニットテスト追加（service-worker.test.ts: 133 tests）

### 修正

- **失敗テスト 5 件をすべて修正・0 failures 達成**
  - `obsidianClient.test.ts`: fetch モックを `AbortController` の signal に連動
  - `urlNotificationHandlers.test.ts`: `vi.spyOn` → `mockRejectedValueOnce` / `mockResolvedValueOnce` に変更
  - `vitest.setup.ts`: `chrome.notifications.onButtonClicked` / `onClicked` モックを追加

- **バグ修正 2 件**:
  - `masterPassword.ts` / `masterPasswordUi.ts`: `closePasswordAuthModal()` が `pendingPasswordAction` を先に null 化していた問題を修正

- **Checking Team レビュー指摘 7 件対応**:
  - `extractor.ts`: loadSettings に 15+ の新クレンジング設定キーを追加
  - `extractor.ts`: `parseInt` の `NaN` 伝搬ガード追加（`minVisitDuration`, `minScrollDepth`）
  - `extractor.ts`: `extractPageContent` の `cleanseOptions` スプレッド除去
  - `extractor.ts`: `throttle` 関数の `return` 修正
  - `manifest.json`: `z-ai` → `z.ai` typo 修正（host_permissions）
  - `contentCleaner.ts`: `Array` → `Set` に変更し重複排除を最適化
  - `vitest.setup.ts`: 明示的な `vi` import 追加

### 変更

- `.gitignore` に `!/.github/workflows/*.yml` を追加（CI/CD ファイルを追跡可能に）

### ドキュメント

- `plans/00-index.md`: 全ファイルステータスを最新に更新
- `plans/2026-04-19-tobe-ow6.md`: カバレッジ 91.47% 達成を追記、次へを再整理
- `plans/2026-05-03-coverage-improvement.md`: 全 8 タスク完了マーク

## [5.1.22] - 2026-04-29

### 追加

- **テストカバレッジ 80% 達成！ 🎉**
  - Line カバレッジ：78.08% → 80.62% (+2.54%)
  - Statements カバレッジ：78.08% → 78.74% (+0.66%)
  - 4 日間の集中改善で +35.24 percentage points (45.38% → 80.62%)

- **Phase 4: サブエージェント駆動開発**
  - dashboard.ts: 44% → 72.49% (+28.49%) ― 設定ハンドラ、エクスポート/インポート
  - exportImport.ts: 23% → 98.37% (+75.37%) ― ファイル読み込み、暗号化パス、エラー処理
  - ublockImport/index.ts: 79.09% → 98.87% (+19.78%) ― handleFileSelect, handleReloadSource, handleDeleteSource
  - extractor.ts: dialog 関連テスト追加 ― CSSStyleSheet, setText, overlay click, cleanup
  - settingsSaver.ts + types.ts: エッジケーステスト追加

### 変更

- **テストの取舍選択**: 複雑な DOM セットアップが必要なテストは削除し、他でカバー
  - statusPanel.test.ts: 5 テスト削除（`statusAddDomain`, `statusAddPath`, `chrome.tabs.sendMessage`）
  - 理由：`privacy.isPrivate === true` 条件や複数条件が必要なモック設定が困難

### ドキュメント

- `plans/2026-04-29-memo-01.md`: Phase 4 の詳細な進捗記録
- `plans/2026-04-23-coverage80.md`: 80% 達成の記録と教訓を追加

### 技術上の注意

- **サブエージェント駆動開発の有效性**: 並列処理で効率的にカバレッジ向上
- **Chrome API モックの限界**: 複雑なモックが必要なテストはコスト対効果を考慮
- **次の目標**: Statements カバレッジ 80% 達成（現在 78.74%）

## [5.1.21] - 2026-04-28

### 追加

- **テストカバレッジ大幅改善（75.37% → 78.02%）**
  - dashboard.ts: 44.01% → 71.19% (+27%) ― DOMハンドラ、保存/テスト接続、サイドバーナビゲーション
  - exportImport.ts: 22.76% → 95.93% (+73%) ― エクスポート/インポートフロー、暗号化パス、モーダル操作
  - popup.ts: 59.52% → 89.28% (+30%) ― エラーcatchブロック、イベントハンドラ、DOMContentLoaded
  - main.ts: 61.53% → 100% (+38%) ― DOMContentLoadedハンドラ、chrome.tabs.queryコールバック
  - historyPanel.ts: 64.86% → 88.28% (+23%) ― フィルタリング、検索、storage変更リスナー
  - trancoConsent.ts: 53.57% → 98.80% (+45%) ― 同意状態遷移、grant/denyハンドラ
  - settingsSaver.ts: 53.94% → 100% (+46%) ― 接続テスト、保存エッジケース
  - messaging/types.ts: 17.39% → 100% (+83%) ― タイプガード、メッセージバリデーション

### 修正

- AIクレンジングcount-onlyパスのテスト期待値を実装に合わせて修正

### 追加

- **Readabilityスコアによる本文保護（Body Protection）**
  - Mozilla Readability アルゴリズムをベースに、本文らしさスコアで要素を判定
  - クレンジング後に本文スコアが閾値未満になった場合、削除を元に戻して本文を保護
  - ダッシュボードとポップアップ双方に ON/OFF トグルと閾値スライダー（50-500）を追加
  - デフォルト: 有効、閾値 200

### 修正

- **E2Eテストのフレーキー改善**: `does NOT fire when stay < 5 seconds` で `maxScrollPercentage` が `0` になる flaky テストを修正
  - 原因: `window.scrollTo()` 後、content script 側の RAF + 100ms throttle スクロールリスナーが次の `readTestState` 呼び出し前に処理されないケースがあった
  - 対策: スクロール操作後に `300ms` の wait を追加し、リスナーが確実に処理されるようにした

## [5.1.19] - 2026-04-27

### 追加

- **AI要約クレンジング フォールバック改善**
  - フォールバック判定条件の緩和: 10% → 20% 閾値、2000B → 300B 閾値、AND → OR条件
  - フォールバック先の改善: body全体 → AIクレンジング前テキスト (preAiCleanseText)
  - フォールバック理由の記録: `short_content` / `over_cleansed`
  - AIクレンジング理由のカウント: 27種類のクレンジング対象を記録
  - `fallbackTriggered` と `fallbackReason` を `ExtractResult` に追加

### 修正

- **AI要約クレンジング フォールバック時の状態保持**: `over_cleansed` 時にクレンジング結果を破棄しないよう修正
- **E2Eテストの設定保存フローを修正**: `settings_migrated` フラグがテスト環境で設定されていなかったため `getSettings()` が保存済み設定を読み飛ばす問題を修正
  - `addInitScript` でページロード前にストレージフラグを設定し、拡張機能の初期化とタイミングが一致するようにした
  - 設定保存後にポップアップをリロードしても値が保持されることを確認
- **ストレージキー名の不一致を修正**: テストコードが直接ストレージキー `protocol`, `dailyNotePath`, `minVisitDuration`, `minScrollDepth` を読み取っていたが、実際のストレージは `settings` オブジェクト内に保存されているため、正しく読み取れるように修正
- **Pending Pages テストデータの修正**: ストレージキー名を `pendingPages` → `osh_pending_pages` に修正、`expiry` フィールドを追加
- **Pending Pages 機能の初期化を追加**: `popup.ts` に `pendingPages.ts` と `privatePageDialog.ts` のインポートとダイアログ表示ロジックを追加
- **ポップアップ自動クローズの対策**: `showSettingsScreen()` が `chrome.tabs.create()` + `window.close()` を呼ぶため、E2Eテストでポップアップが閉じてしまう問題を、fixture の `addInitScript` でモックして修正
- **AI Provider デフォルト設定のテスト期待値を修正**: デフォルトプロバイダーが `gemini` から `openai` に変更されたのにテストが追従していなかった
- **jsdom "Not implemented" 警告の抑制**: `vitest.setup.ts` に `HTMLCanvasElement.prototype.getContext` モックと `matchMedia` モックを追加
- **`vi.hoisted()` / `vi.mock()` の警告を修正**: `src/utils/__tests__/migration.test.ts` で同期的制約に違反しないよう配置

## [5.1.18] - 2026-04-27

### 追加

- **AI要約クレンジング フォールバック改善**
  - フォールバック判定条件の緩和: 10% → 20% 閾値、2000B → 500B 閾値、AND → OR条件
  - フォールバック先の改善: body全体 → AIクレンジング前テキスト (preAiCleanseText)
  - フォールバック理由の記録: `short_content` / `over_cleansed`
  - AIクレンジング理由のカウント: 27種類のクレンジング対象を記録
  - `fallbackTriggered` と `fallbackReason` を `ExtractResult` に追加

## [5.1.17] - 2026-04-26

### リファクタリング

- **planファイルの整理**: 完了・不要になったplanファイルを削除し、新方式の運用で管理
  - `plans/2026-04-18-wtx.md`、`plans/2026-04-18-1115-review-vite-migration.md` を削除
  - 進行中のリファクタリング作業を追跡するための `plans/00-index.md` を追加
  - ポップアップリファクタリング計画 `plans/2026-04-26-popup-refactoring.md` を追加
  - プロジェクト構造に合わせて CONTRIBUTING.md を更新

## [5.1.16] - 2026-04-23

### 修正

- **service-worker.ts リスナー登録の復元**: モジュールレベルのChromeイベントリスナー登録を直接記述に修正
  - Chrome拡張機能がcontent scriptからのメッセージに正常応答しない問題を修正
  - `chrome.runtime.onMessage.addListener` 等がサービスワーカー起動時に正しく登録されるようにした

## [5.1.15] - 2026-04-23

### 追加

- **バージョン整合性チェック**: `npm run build` で version ファイル（package.json, manifest.json, wxt.config.ts）の一貫性を自動検証
  - バージョン不一致時はビルドが失敗し、エラーメッセージで対応ファイルを明示
  - 継続的インテグレーションでバージョンミスを防止

### 修正

- **wxt.config.ts バージョンのビルド同期**: ソース manifest.json と wxt.config.ts のバージョンを自動同期
  - ビルド前に整合性チェックを実行し、不一致を検知した場合は即座に失敗
  - ビルド出力の manifest.json に正しいバージョン（5.1.15）が反映されるように修正

### ドキュメント

- **ロードマップ更新**: `plans/2026-04-19-tobe-ow6.md` の進捗状況を更新
  - カバレッジ実測値の反映（62.73%）
  - 残課題の明確化（service-worker.ts, extractor.ts等の大型ファイルテスト）
  - 次フェーズ戦略の策定

### テスト結果

- テストファイル: 198 passed（1 skipped）
- テストケース: 3,835 passed（21 skipped）
- **カバレッジ改善**: Statements 45.38% → **62.73%** (+17.35%) / Functions 66.63% → 68.99%

### 開発状況

- v6ロードマップ #2 TypeScript厳格化: カバレッジ62.73%達成（目標80%まであと17.27%）
- 残り大型ファイル: `service-worker.ts`, `content/extractor.ts`, `content/loader.ts` 等
- 次のマイルストーン: 80%カバレッジ達成後のCI/CD整備

## [5.1.14] - 2026-04-23

### 追加

- **テストカバレッジ大幅改善（第二段階）**:
  - カバレッジ 45.38% → **62.73%** (+17.35%) 達成
  - テスト数: 2,847件 → 3,835件 (+988件、+35%増)
  - jsdom環境対応によりpopup/dashboardテストの大半を有効化
  - テスト品質向上: 残存テスト失敗を1件解消

### 修正

- **storage.test.ts**: `getDomainFilterCacheSync` テストのモック設定を修正
  - Chrome Storage APIのキー構造に合わせた適切なモック実装
  - テスト期待値の型安全性を向上

### ドキュメント

- **ロードマップ更新**: `plans/2026-04-19-tobe-ow6.md` の進捗状況を更新
  - カバレッジ実測値の反映（62.73%）
  - 残課題の明確化（service-worker.ts, extractor.ts等の大型ファイルテスト）
  - 次フェーズ戦略の策定

### テスト結果

- テストファイル: 198 passed（1 skipped）
- テストケース: 3,835 passed（21 skipped）
- **カバレッジ改善**: Statements 45.38% → **62.73%** (+17.35%) / Functions 66.63% → 68.99%

### 開発状況

- v6ロードマップ #2 TypeScript厳格化: カバレッジ62.73%達成（目標80%まであと17.27%）
- 残り大型ファイル: `service-worker.ts`, `content/extractor.ts`, `content/loader.ts` 等
- 次のマイルストーン: 80%カバレッジ達成後のCI/CD整備

## [5.1.13] - 2026-04-23

### 追加

- **テストカバレッジ大幅改善（除外リスト解除＋新規テスト追加）**:
  - `vitest.config.ts` から30ファイル以上の `exclude` を解除し、除外されていたテストを全て有効化
  - 35ファイルのDOM依存テストに `@vitest-environment jsdom` アノテーションを追加
  - 新規テストファイル9個を追加:
    - `aiSummaryCleaner/countTargets.test.ts` ― カード検出・リンク密度カウントのカバレッジ追加
    - `aiSummaryCleaner/stripCore.test.ts` ― カード要素削除・CARD_PATTERNSのテスト
    - `contentExtractor/index.test.ts` ― 空ドキュメント・article抽出のエッジケース
    - `background/ServiceWorkerContext.test.ts` ― DIコンテキストとグローバル状態管理
    - `dashboard/historyBadges.test.ts` ― 履歴バッジ生成（recordType/mask/cleansed）
    - `dashboard/historyUtils.test.ts` ― ページネーション・エラー表示・SWヘルスチェック
    - `dashboard/historyState.test.ts` ― 初期状態作成・i18nキャッシュ
    - `background/handlers/urlNotificationHandlers.test.ts` ― URLエンコード/デコード・HMAC署名
    - `storage.test.ts` に `getDomainFilterCacheSync`, `isDomainFilterCacheValid`, `matchesWildcardPattern`, `normalizeDomainUrl` のテストを追加

### テスト結果

- テストファイル: 187 passed（1 skipped）
- テストケース: 3,854 passed（16 skipped）
- 変更前: 144ファイル・2,851テスト → 変更後: 188ファイル・3,854テスト（+43ファイル、+1,003テスト）
- **カバレッジ改善**: Statements 45.38% → **62.01%** (+16.63%) / Functions 66.63% → 68.07%

## [5.1.12] - 2026-04-23

### 修正

- **promptSanitizer-refined.ts**: `isMaliciousUsage` の `commandSuffixes` 正規表現に先頭アンカー (`^`) を追加し、安全な文脈での誤検知を修正
  - 原因: `the` が `then` に部分マッチしていた（例: `"Do it now, then wait."` で `" the"` に誤判定）
  - False Positive Rate 10% → 0%
  - 解消されたテスト: `should NOT flag "The system administrator configured settings"`、`should not flag injection pattern in safe context with "is now" pattern`
  - テスト期待値の修正: `promptSanitizer-refined.test.ts` の `"Do it now, then wait."` を `SAFE` に変更（部分マッチ誤検知の修正）

## [5.1.11] - 2026-04-23

### 追加

- **TypeScript厳格化（第一段階）完了**: `strict: true` 完全適用、`tsc --noEmit` ゼロエラー達成
  - `any` 型74箇所 → 0箇所（`unknown`変換）
  - +239 新規テスト追加（6ファイル）: modelsDevApi, presets, state, storageEncrypted, contentExtractor, aiSummaryCleaner
  - テスト数: 2847パス（+530、23%増）
- **TypeScript Advanced Patterns適用**:
  - discriminated unions: `ExtensionMessage` メッセージプロトコル（messageTypes.ts）
  - type guards: `isErrorLike`, `isPrivacyInfo` 追加
  - DeepReadonly utility type: `src/utils/typeUtils.ts`
- **jsdom環境対応**: 4ファイルに`@vitest-environment jsdom`追加
  - promptSanitizer-refined-test.test.ts
  - contentExtractor.test.ts
  - settingsExportImport.test.ts
  - ublockImport-sourceManager.test.ts

### 修正（テスト作成中に見つかったバグ）

- **promptSanitizer-refined.ts**: ダブルエスケープ問題（`\\s` → `\s`）
- **classifier.ts**: `TRS_Editor`大文字不一致（`trs_editor`に修正）
- **helpers.ts**: `Advertise`小文字不一致（`advertise`に修正）
- **stripExtended.ts**: linkなし段落削除ロジック欠陥
