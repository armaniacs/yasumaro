# Yasumaro - AI Browsing Logger

[日本語](#日本語) | [English](#english)

<p align="center">
  <a href="https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc" target="_blank" rel="noopener">
    <img src="https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome Web Store" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/yasumaro-ai-browsing-lo/cajkdicmjjpmmohmiodmilmgkaeeonep" target="_blank" rel="noopener">
    <img src="https://img.shields.io/badge/Edge_Add--ons-Install-0078D4?style=for-the-badge&logo=microsoftedge&logoColor=white" alt="Edge Add-ons" />
  </a>
  <a href="https://addons.mozilla.org/ja/firefox/addon/yasumaro-ai-browsing-logger/" target="_blank" rel="noopener">
    <img src="https://img.shields.io/badge/Firefox_Add--ons-Install-FF7139?style=for-the-badge&logo=firefox&logoColor=white" alt="Firefox Add-ons" />
  </a>
  <a href="https://github.com/armaniacs/yasumaro/releases/latest" target="_blank" rel="noopener">
    <img src="https://img.shields.io/badge/GitHub_Releases-Download-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Releases" />
  </a>
  <a href="https://github.com/armaniacs/yasumaro">
    <img src="https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" />
  </a>
</p>

<p align="center">
  <strong>流動的なブラウジング体験を、構造化された不変の記録に変換する</strong><br/>
  <em>Turn fluid browsing into structured, immutable records.</em>
</p>

---

## 日本語

### 概要

**「流動的なブラウジング体験を、構造化された不変の記録に変換する」**

技術ドキュメントや論文、長文記事をよく読むエンジニアやリサーチャーにとって強力なツール。ブラウザの閲覧履歴を、AIによる要約付きでObsidianのデイリーノートに自動保存するブラウザ拡張機能です。ObsidianやAPIキーがなくても、端末内への記録と検索は使えます。無料のオープンソースです。

### はじめかた

お使いのブラウザのストアからインストールします。

- **Chrome**: [Chrome Web Store](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc) で「Chrome に追加」
- **Edge**: [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/yasumaro-ai-browsing-lo/cajkdicmjjpmmohmiodmilmgkaeeonep) で「入手」
- **Firefox**: [Firefox Add-ons](https://addons.mozilla.org/ja/firefox/addon/yasumaro-ai-browsing-logger/) で「Firefox へ追加」（ブラウザ内蔵 AI は非対応。外部の AI プロバイダーは利用できます。Obsidian へ HTTPS で接続する場合は、証明書を Firefox 自身の証明書ストアに登録してください。手順は [Obsidian 連携ガイド](docs/OBSIDIAN_SETUP_GUIDE.md) を参照）

ストア版は審査を経て公開されるため、GitHub Releases の最新版より反映が遅れる場合があります。

インストール後の初回画面で「まず試す」「Obsidian連携」「AI要約」から始め方を選びます。次の2つは必要になったときに追加できます。

- **Obsidian連携**: [Obsidian](https://obsidian.md/) と [Local REST API プラグイン](https://github.com/coddingtonbear/obsidian-local-rest-api) を使います（[Obsidian連携ガイド](docs/OBSIDIAN_SETUP_GUIDE.md)）
- **AI要約**: ブラウザ内蔵 AI（Chrome の Gemini Nano / Edge の Phi-mini。API キー不要）、[Groq](https://console.groq.com/keys)（無料枠あり・推奨）、[Google Gemini](https://aistudio.google.com/app/apikey)、[OpenAI](https://platform.openai.com/api-keys)、[Anthropic](https://console.anthropic.com/)、Ollama などのローカルLLM

設定はポップアップ右上の「⚙」から開くダッシュボードで行います（[セットアップガイド](docs/SETUP_GUIDE.md)）。

#### その他の方法

GitHub Releases の zip を読み込む（Chrome / Brave など）:

1. [最新リリース](https://github.com/armaniacs/yasumaro/releases/latest) から `yasumaro-<version>-chrome.zip` をダウンロードして展開します（[リリース成果物の検証](docs/RELEASE_VERIFICATION.md)）。
2. `chrome://extensions` を開き、「デベロッパーモード」を有効にします。
3. 「パッケージ化されていない拡張機能を読み込む」で、展開したフォルダを選びます。

Firefox に一時読み込みする（開発中のビルドを試す場合）: `yasumaro-<version>-firefox.zip` を展開し、`about:debugging#/runtime/this-firefox` の「一時的なアドオンを読み込む…」で `manifest.json` を選びます。Firefox を再起動すると消えます。

ソースからビルドする場合は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

### 最初の使い方

- **自動記録**: 既定では、ページを5秒以上閲覧し、50%以上スクロールすると記録されます。同じURLの自動記録は1日1回です。
- **手動記録**: ツールバーのアイコンを開き、「📝 今すぐ記録」を押します。同じページを何度でも記録できます。ページの一部を選択していれば、その範囲だけを記録します。
- **ショートカット**: アドレスバーに `y` と入力し、Space または Tab を押してから Enter、または `Alt+Shift+Y` で表示中のページを記録します（キーは `chrome://extensions/shortcuts` で変更できます）。除外設定のページは記録されず、ポップアップの「それでも記録」でのみ記録できます。

記録されないときは [記録条件ガイド](docs/RECORDING_CONDITIONS.md) を参照してください。

### できること

#### 記録する

- AIによる自動要約（プロンプトの編集とプリセットに対応）
- 読んだページを判定するスマート検出、手動記録、自動保存の一時停止（最大120分）
- 広告やナビゲーションを取り除いてから要約するクレンジング
- ツールバーバッジで保存の完了などを表示

詳しくは [AI要約ガイド](docs/AI_SUMMARY_GUIDE.md) と [クレンジングのカスタマイズガイド](docs/CLEANSING_CUSTOMIZATION_GUIDE.md)。

#### 振り返る

- 履歴の全文検索（日本語対応）、一括スター、タグ正規化の提案
- データ分析パネル、タグの関連グラフ、類似記事クラスタ
- セッション再生（読みかけの復元）と通知、週次・月次サマリ（有効にすると、期間内の記録の要約をAIプロバイダーに送ります）
- 保存済みコレクション、履歴に聞く（いずれも開発中の機能）

詳しくは [データ分析ガイド](docs/DATA_ANALYTICS_GUIDE.md)。

#### 守る

- 4つのプライバシーモードとPIIマスク
- プライベートページの検出（保存（既定）・スキップ・確認から動作を選択）
- ドメインフィルター（uBlock Origin形式のリストも利用可）、ドメイン別のAI送信政策
- AIへの送信を追える監査ログ、マスターパスワード保護

詳しくは [PII保護ガイド](docs/PII_FEATURE_GUIDE.md) と [監査ログガイド](docs/AUDIT_LOG_GUIDE.md)。

#### 持ち出す

- Obsidianのデイリーノートへの追記、Obsidian不要のMarkdown書き出し
- 履歴のエクスポート（JSON・CSV・Markdown・SQLite）、アーカイブ、暗号化バックアップ
- 設定のエクスポート（JSON。保護が有効で「エクスポート時に暗号化」がオンなら暗号化。APIキーは含みません）
- GitHub Gistとの同期
- 調査レポート一発生成、Webhookエクスポート、MCPブリッジ（いずれも開発中の機能）

詳しくは [ログのエクスポートガイド](docs/LOG_EXPORT_IMPORT_GUIDE.md) と [暗号化バックアップガイド](docs/ENCRYPTED_BACKUP_USER_GUIDE.md)。

### 安心して使うために

6.8 系（最終版 v6.8.21）のサポートは 2027-01-30 までです。v6.10.x へ更新してください。手順は [6.8 系からの移行ガイド](docs/MIGRATION_GUIDE_FROM_6_8.md) を参照してください。

#### 保存場所

- 閲覧履歴は端末内の SQLite（OPFS）に保存します。OPFS が使えない環境では代わりの保存先を使います（[ストレージモード](docs/STORAGE_MODES.md)）。
- 設定はブラウザのローカルストレージに保存し、APIキーは AES-GCM で暗号化します。
- 開発者はサーバーを運営していません。

#### 外部に送るもの

- **AIプロバイダー**: 要約を作るときにページ本文を送ります。週次・月次サマリを有効にすると、記録の要約も送ります。ブラウザ内蔵 AI は端末内で処理します。マスクするモードでは、メールアドレス、クレジットカード番号、電話番号などを置き換えてから送ります。
- **Obsidian / GitHub Gist**: 連携を設定した場合に記録を送ります。
- **その他**: 信頼ドメイン判定用のドメインリスト（Tranco）の取得などがあります。一覧は [プライバシーポリシー](docs/PRIVACY.md) を参照してください。
- **Webhook 宛先許可リスト**（Webhook エクスポートは開発中の機能で、既定はオフ）: Webhook エクスポートの送信先は、Webhook 専用許可リストの初期集合(16 件固定: https ループバック 8 と http ループバック 8)内の origin のみ保存・送信できます。https ループバックのみ送信され、http は送信時の https 要件で拒否されます。既存の AI プロバイダ・Gist 宛先は保存値を維持しますが、新規保存は許可リスト外として理由付きで拒否されます。

初回起動時に同意を確認します。同意しない間は記録しません。

#### 権限

- **ページへのアクセス**: 記録するページのタイトル、URL、本文を読み取ります。
- **webRequest**: 応答ヘッダーなどを読み取り、プライベートページを判定します。通信の変更やブロックはしません。
- **declarativeNetRequest**: Ollama へのリクエストから `Origin` ヘッダーを取り除くためだけに使います。

### ガイド

すべてのガイドは [ドキュメントガイド総覧](https://armaniacs.github.io/yasumaro/guides.html) で読めます。

- [セットアップガイド](docs/SETUP_GUIDE.md) / [よくある質問](docs/FAQ.md) / [6.8 系からの移行ガイド](docs/MIGRATION_GUIDE_FROM_6_8.md)
- [Obsidian連携ガイド](docs/OBSIDIAN_SETUP_GUIDE.md) / [Built-in AI 設定ガイド](docs/BUILT_IN_AI_SETUP_GUIDE.md)
- [AIプロンプトカスタマイズ](docs/USER-GUIDE-AI-PROMPT.md) / [uBlockフィルターインポート](docs/USER-GUIDE-UBLOCK-IMPORT.md)
- [ローカル Markdown 書き出し](docs/MARKDOWN_DOWNLOAD.md) / [GitHub Gist 連携](docs/GITHUB_GIST_SYNC_GUIDE.md)
- [ツールバーバッジ](docs/TOOLBAR_BADGE_GUIDE.md) / [プライバシーポリシー](docs/PRIVACY.md)

### 由来と経緯

Yasumaroは、[こちらの記事](https://note.com/izuru_tcnkc/n/nd0a758483901)で紹介されている Obsidian Smart History をフォークして作成しました。シンプルながら実用的なアイデアを形にしてくれたオリジナル作者に感謝します。

フォークのきっかけは、Groq や Ollama などの OpenAI 互換 API を使いたいという単純な理由でした。毎日使ううちに、手動で今すぐ記録したい、プライベートなページは残したくない、Obsidian を開いていなくても記録は止めたくない、と直したい点が増えていきました。自分自身が毎日使うツールだから手を抜きたくない。それがこのプロジェクトを続けている一番の理由です。

---

## English

### Overview

**"Turn fluid browsing into structured, immutable records."**

A powerful tool for engineers and researchers who read technical documentation, papers, and long-form articles ― a browser extension that automatically saves your browsing history to Obsidian with AI-generated summaries. Recording and search on your device also work without Obsidian or an API key. Free and open source.

### Getting Started

Install from your browser's store.

- **Chrome**: click "Add to Chrome" on the [Chrome Web Store](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc)
- **Edge**: click "Get" on [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/yasumaro-ai-browsing-lo/cajkdicmjjpmmohmiodmilmgkaeeonep)
- **Firefox**: click "Add to Firefox" on [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/yasumaro-ai-browsing-logger/) (browser Built-in AI is not supported; external AI providers work. To connect to Obsidian over HTTPS, register the certificate in Firefox's own certificate store; see the [Obsidian Integration Guide](docs/OBSIDIAN_SETUP_GUIDE.md))

Store releases go through review, so they may lag behind the latest GitHub Releases build.

On first launch, choose how to start: "Try it first", "Obsidian", or "AI summaries". You can add the following two whenever you need them.

- **Obsidian**: uses [Obsidian](https://obsidian.md/) with the [Local REST API plugin](https://github.com/coddingtonbear/obsidian-local-rest-api) ([Obsidian Integration Guide](docs/OBSIDIAN_SETUP_GUIDE.md))
- **AI summaries**: Built-in AI (Chrome's Gemini Nano / Edge's Phi-mini, no API key), [Groq](https://console.groq.com/keys) (free tier, recommended), [Google Gemini](https://aistudio.google.com/app/apikey), [OpenAI](https://platform.openai.com/api-keys), [Anthropic](https://console.anthropic.com/), or local LLMs such as Ollama

Settings live in the dashboard, opened with the "⚙" icon at the top right of the popup ([Setup Guide](docs/SETUP_GUIDE.md)).

#### Other Methods

Load the GitHub Releases zip (Chrome / Brave, etc.):

1. Download `yasumaro-<version>-chrome.zip` from the [latest release](https://github.com/armaniacs/yasumaro/releases/latest) and unzip it ([Release Artifact Verification](docs/RELEASE_VERIFICATION.md)).
2. Open `chrome://extensions` and enable "Developer mode".
3. Click "Load unpacked" and select the unzipped folder.

Temporarily load in Firefox (to try a development build): unzip `yasumaro-<version>-firefox.zip`, then use "Load Temporary Add-on…" at `about:debugging#/runtime/this-firefox` and select `manifest.json`. It is removed when Firefox restarts.

To build from source, see [CONTRIBUTING.md](CONTRIBUTING.md).

### First Steps

- **Automatic recording**: by default, a page is recorded when you view it for 5+ seconds and scroll 50%+. The same URL is auto-recorded once a day.
- **Manual recording**: open the toolbar icon and click "📝 Record Now". You can record the same page any number of times. If you have text selected, only the selection is recorded.
- **Shortcuts**: type `y` in the address bar, press Space or Tab, then Enter, or press `Alt+Shift+Y`, to record the current page (change the key at `chrome://extensions/shortcuts`). Pages matching an exclusion setting are not recorded; only the popup's "Record anyway" records them.

If a page is not recorded, see the [Recording Conditions Guide](docs/RECORDING_CONDITIONS.md).

### What You Can Do

#### Capture

- AI-powered summaries, with editable prompts and presets
- Smart detection of pages you read, manual recording, pause auto-save (up to 120 minutes)
- Cleansing that removes ads and navigation before summarizing
- Toolbar badges that show completed saves and more

See the [AI Summarization Guide](docs/AI_SUMMARY_GUIDE.md) and the [Cleansing Customization Guide](docs/CLEANSING_CUSTOMIZATION_GUIDE.md).

#### Revisit

- Full-text history search (including Japanese), bulk star, tag normalization proposals
- Data analytics panels, tag relationship graph, similar stories
- Session playback with reminders, weekly and monthly summaries (when enabled, the summaries of records in the period are sent to your AI provider)
- Saved collections and Ask history (both in development)

See the [Data Analytics Guide](docs/DATA_ANALYTICS_GUIDE.md).

#### Protect

- Four privacy modes plus PII masking
- Private page detection (choose save (default), skip, or confirm)
- Domain filter (uBlock Origin format lists supported), per-domain AI egress policy
- Audit log of what was sent to AI, master password protection

See the [PII Protection Guide](docs/PII_FEATURE_GUIDE.md) and the [Audit Log Guide](docs/AUDIT_LOG_GUIDE.md).

#### Take out

- Append to Obsidian daily notes, or export Markdown without Obsidian
- History export (JSON, CSV, Markdown, SQLite), archive, encrypted backup
- Settings export (JSON; encrypted when protection is enabled and "Encrypt settings on export" is on; contains no API keys)
- GitHub Gist sync
- One-shot research report, webhook export, MCP bridge (all in development)

See the [Log Export Guide](docs/LOG_EXPORT_IMPORT_GUIDE.md) and the [Encrypted Backup Guide](docs/ENCRYPTED_BACKUP_USER_GUIDE.md).

### Using It With Confidence

Support for the 6.8 line (last release v6.8.21) ends on 2027-01-30. Please update to v6.10.x; see the [Migration Guide from 6.8](docs/MIGRATION_GUIDE_FROM_6_8.md).

#### Where Data Is Stored

- Browsing history is stored in SQLite (OPFS) on your device. Where OPFS is unavailable, a fallback storage is used ([Storage Modes](docs/STORAGE_MODES.md)).
- Settings are stored in the browser's local storage, and API keys are encrypted with AES-GCM.
- The developer runs no server.

#### What Is Sent Externally

- **AI provider**: page text is sent to create a summary. With weekly and monthly summaries enabled, record summaries are sent too. Built-in AI processes on your device. In the masking modes, email addresses, credit card numbers, phone numbers, and the like are replaced before sending.
- **Obsidian / GitHub Gist**: records are sent when you set up the integration.
- **Other**: for example, downloading a domain list (Tranco) for trust checks. See the [Privacy Policy](docs/PRIVACY.md) for the full list.
- **Webhook destination allowlist** (webhook export is in development and off by default): webhook export destinations can be saved and used only when their origin is in the initial set of the webhook-specific allowlist (16 fixed entries: 8 https loopback plus 8 http loopback). Only https loopback is sent; http is rejected by the send-time https rule. Existing AI-provider and Gist destinations keep their saved values, but new saves outside the list are rejected at save time with a reason.

Consent is requested on first launch. Nothing is recorded until you agree.

#### Permissions

- **Page access**: reads the title, URL, and text of pages to record.
- **webRequest**: reads headers to detect private pages. It does not change or block traffic.
- **declarativeNetRequest**: used only to remove the `Origin` header from requests to Ollama.

### Guides

All guides are in the [Guides Catalog](https://armaniacs.github.io/yasumaro/guides.html).

- [Setup Guide](docs/SETUP_GUIDE.md) / [FAQ](docs/FAQ.md) / [Migration from 6.8](docs/MIGRATION_GUIDE_FROM_6_8.md)
- [Obsidian Integration](docs/OBSIDIAN_SETUP_GUIDE.md) / [Built-in AI Setup](docs/BUILT_IN_AI_SETUP_GUIDE.md)
- [AI Prompt Customization](docs/USER-GUIDE-AI-PROMPT.md) / [uBlock Filter Import](docs/USER-GUIDE-UBLOCK-IMPORT.md)
- [Local Markdown Export](docs/MARKDOWN_DOWNLOAD.md) / [GitHub Gist Sync](docs/GITHUB_GIST_SYNC_GUIDE.md)
- [Toolbar Badge](docs/TOOLBAR_BADGE_GUIDE.md) / [Privacy Policy](docs/PRIVACY.md)

### Origin and Background

Yasumaro is a fork of Obsidian Smart History, introduced in [this article](https://note.com/izuru_tcnkc/n/nd0a758483901). Credit goes to the original author for a simple, genuinely useful idea.

The fork started from a simple wish to use OpenAI-compatible APIs such as Groq and Ollama. Using it every day, the list of things to fix kept growing: record a page right now, never keep private pages by accident, keep recording even when Obsidian is not open. I use this tool myself every day, so I don't want to cut corners on it. That is the main reason I keep working on it.

---

## For Developers / 開発者向け

- [CONTRIBUTING.md](CONTRIBUTING.md) - Contributing / コントリビューション
- [CHANGELOG.md](CHANGELOG.md) - Changelog / 更新履歴
- [AGENTS.md](AGENTS.md) - Agent configuration / エージェント設定
- [ACCESSIBILITY.md](docs/ACCESSIBILITY.md) - Accessibility / アクセシビリティ
- [i18n-guide.md](docs/i18n-guide.md) - i18n / 多言語化
- [dev-docs/](dev-docs/README.md) - Internal design docs / 内部設計

## License / ライセンス

MIT License ([LICENSE.md](LICENSE.md))

---

## 応援する / Support My Work

このプロジェクトが役に立ったら、コーヒーをおごっていただけると嬉しいです！
If you find this project useful, consider buying me a coffee!

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Donate-orange?style=flat-square&logo=buy-me-a-coffee)](https://www.buymeacoffee.com/yasumaro)
