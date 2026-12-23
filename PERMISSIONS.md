# Permissions Justification / パーミッション正当化

**Purpose**: This document provides detailed justifications for each permission requested by Yasumaro in its `manifest.json`. It is intended for the extension store review process (Chrome Web Store and Edge Add-ons) to demonstrate that each permission is necessary and used appropriately.

**目的**: このドキュメントは Yasumaro の `manifest.json` で要求する各パーミッションの正当化理由を記載します。拡張機能ストアの審査プロセス（Chrome Web Store・Edge Add-ons）において、各パーミッションが必要かつ適切に使用されていることを示すことを目的としています。

**Last Updated / 最終更新日**: 2026-10-16
**Target Version / 対象バージョン**: v6.9.45

---

## Summary / サマリー

| Permission | Type | Used In | Required? |
|-----------|------|---------|-----------|

| `storage` | required | `src/utils/storage.ts` (settings, encrypted API keys) | Yes |
| `scripting` | required | `src/content/` (content script injection) | Yes |
| `notifications` | required | `src/background/notificationHelper.ts` | Yes |
| `offscreen` | required | `src/background/` (wa-sqlite worker host) | Yes |
| `unlimitedStorage` | required | OPFS + chrome.storage.local backup | Yes |
| `webRequest` | required | `src/background/headerDetector.ts` (privacy header detection) | Yes |
| `alarms` | required | `src/background/scheduling/sessionAlarmsManager.ts` (session timeout) | Yes |
| `activeTab` | required | Popup "Record Now" + manual content fetch | Yes |
| `favicon` | required | Popup current page + dashboard/history favicon display | Yes |
| `contextMenus` | required | `src/background/service-worker.ts` (manual record trigger) | Yes |
| `downloads` | required | `src/background/pipeline/steps/saveLocalMarkdownStep.ts` (local Markdown export), `src/background/` (history archive `.db` export) | Yes |
| `declarativeNetRequest` | required | `src/background/net/ollamaOriginRule.ts` (strip `Origin` header on requests to a user-configured Ollama endpoint) | Yes |

---

## Required Permissions / 必須パーミッション

> **Note on content_scripts / コンテンツスクリプトについて**: This extension declares `content_scripts` with `matches: ['<all_urls>']` to detect page visits, track engagement (scroll depth, visit duration), and optionally extract page content when recording conditions are met. The content script is the entry point ― it first checks domain filters, and only activates the full extractor on allowed domains. This design ensures automatic browsing log recording works on any page the user visits, which is the extension's core feature. No content is extracted or transmitted without passing through domain allowlist/blocklist checks and user-configured thresholds.
>
> **コンテンツスクリプトについて**: 本拡張機能は `content_scripts` に `matches: ['<all_urls>']` を宣言しています。これはページ訪問の検出、エンゲージメント（スクロール深度、滞在時間）の追跡、記録条件が満たされた場合のコンテンツ抽出のために必要です。コンテンツスクリプトは入口として機能し、まずドメインフィルタをチェックし、許可されたドメインでのみフルの抽出機能を有効化します。この設計により、拡張機能の核心機能である自動ブラウジングログ記録がユーザーの訪問先すべてで動作します。コンテンツの抽出や送信は、ドメインの許可リスト/拒否リストとユーザー設定の閾値を通過した場合のみ行われます。

### 1. `storage`
### 2. `scripting`
### 3. `notifications`
### 4. `offscreen`
### 5. `unlimitedStorage`
### 6. `webRequest`
### 7. `alarms`
### 8. `activeTab`
### 9. `favicon` (required)

**Why we need it / なぜ必要か**

- ポップアップの現在ページ表示およびダッシュボードの履歴一覧で、各サイトの favicon を表示するために使用
- 視覚的に記録対象ページを識別しやすくするため

**What it enables / 有効化される機能**

- `chrome-extension://_favicon/` 経由でファビコン画像を取得
- ポップアップ、ダッシュボードの各履歴項目でサイトアイコンを表示

**Privacy safeguards / プライバシー保護**

- ファビコン取得以外の用途には使用しない
- 取得した画像は UI 表示にのみ使用し、外部に送信しない

**Code references / コード参照**

- `src/popup/recordCurrentPage.ts` (popup favicon)
- `src/dashboard/panels/asyncData/sqliteHistoryPanel.ts` (history favicon display)

---

## 10. `contextMenus`

**用途**: ユーザーが Web ページ上で右クリックしたときに、「Yasumaro でこのページを記録」メニューを表示し、手動記録を実行できるようにする。

**理由**: 拡張機能アイコンのクリック以外にも、ページ閲覧中に手動で要約・保存をトリガーする手段を提供するため。

**プライバシー保護**: コンテキストメニューはユーザーが明示的に右クリックしたときのみ表示される。自動で記録は行われない。

---

## 11. `downloads`

**Why we need it / なぜ必要か**

- Obsidian を使わずに閲覧履歴を利用できる「ローカル Markdown 書き出し」機能のため。閲覧記録を日次の Markdown ファイルとしてブラウザのダウンロードフォルダ（デフォルト: `~/Downloads/Yasumaro/`）に保存する
- ダッシュボードの「初期設定」→「ローカル Markdown 書き出し」で ON にしたユーザーのみが対象。デフォルトは OFF

**What it enables / 有効化される機能**

- `chrome.downloads.download()` による日次 Markdown ファイル（`YYYY-MM-DD.md`）の書き出し（`conflictAction: 'overwrite'`）
- 書き出しタイミングは「手動のみ / 即時 / アイドル時・30分ごと / 日付が変わったとき」から選択可能
- ダッシュボードの「ログをエキスポート」パネルからの手動 Markdown エクスポート
- ダッシュボードの「Archive」パネルからの閲覧履歴アーカイブファイル（`yasumaro_archive_<date>.db`）の書き出し。いずれもユーザーの明示操作でのみ実行される

**Privacy safeguards / プライバシー保護**

- 機能自体がオプトイン（デフォルト OFF）
- ダウンロード先はユーザーのローカルファイルシステムのみで、外部送信は行わない
- ダウンロードしたファイル一覧の読み取りや、他の拡張機能・サイトが行ったダウンロードへのアクセスは行わない

**Code references / コード参照**

- `src/background/pipeline/steps/saveLocalMarkdownStep.ts`
- `src/background/localMarkdownIdleFlusher.ts`
- `docs/MARKDOWN_DOWNLOAD.md`（ユーザー向けガイド）

---

## 12. `declarativeNetRequest`

**Why we need it / なぜ必要か**

- ローカル LLM の Ollama を AI プロバイダーに設定したユーザー向け。Ollama はデフォルトで `Origin` ヘッダーを見て CORS 拒否することがあり、拡張機能からのリクエストが弾かれる。Ollama 側の `OLLAMA_ORIGINS` 設定を変更させずに接続できるようにするため、拡張機能側で `Origin` ヘッダーを削除する
- Ollama needs its `OLLAMA_ORIGINS` reconfigured to accept requests from a browser extension; instead of asking the user to change server-side settings, the extension removes the `Origin` header on its own requests to the configured Ollama endpoint

**What it enables / 有効化される機能**

- `chrome.declarativeNetRequest.updateDynamicRules()` で動的ルールを1件だけ登録し、`modifyHeaders` アクションで `Origin` リクエストヘッダーを `remove` する
- ルールの対象はユーザーが設定した Ollama の baseUrl のホスト＋ポートに厳密限定（`urlFilter: "||host:port/"`、`initiatorDomains` は当拡張機能のみ、`resourceTypes` は `xmlhttprequest` / `other`）
- ルールは Ollama の baseUrl が設定されているときのみ登録され、設定変更時は毎回 remove してから再登録する（冪等）

**Privacy safeguards / プライバシー保護**

- リクエストのブロック・リダイレクト・内容の読み取りは一切行わない。ヘッダー1つの削除のみ
- 対象は Ollama エンドポイントに限定。同一ホスト上の他のローカルプロバイダー（LM Studio、Obsidian REST API 等）には適用されない（ポートまで含めた厳密指定）
- SSRF allowlist（`isAllowedProviderBaseUrl`）を通らない baseUrl の場合はルールを登録しない

**Code references / コード参照**

- `src/background/net/ollamaOriginRule.ts`
- `src/background/net/ollamaSettingsObserver.ts`
- `src/background/service-worker.ts`（設定変更の監視とルール同期の配線）

---

## 13. `host_permissions`

**Why we need it / なぜ必要か**

- AI プロバイダー API ホストとして `https://api.mistral.ai/*`（Mistral）と `https://api.deepseek.com/*`（DeepSeek）を宣言。ユーザーがそのプロバイダーを選んだときの要約生成リクエスト専用で、他の用途には使わない（`src/utils/storage/providerAllowlist.ts` の `permissionTier: 'required'` 行から `cspDomains.ts` の `AI_PROVIDER_HOST_PERMISSIONS` に導出される）
- ユーザーが選択した AI プロバイダーへの要約生成リクエスト、ユーザーが設定した Obsidian Local REST API へのデイリーノート保存、および Gist 同期機能の `https://api.github.com/*`（接続テストの GET /user、Gist 作成の POST /gists、Gist 更新の PATCH /gists/{id}）のために宣言
- Gist egress は閲覧リストの allowlist でも AI プロバイダでもない独立の同期ターゲット由来の egress であり、`cspDomains.ts` の `GIST_EGRESS_HOST_PERMISSIONS` から導出される（`ALL_LIST_SOURCES` / `PROVIDER_ALLOWLIST_ROWS` には置かない）

**What it enables / 有効化される機能**

- Gist 同期機能（オプトイン・PAT をユーザーが設定した場合のみ）による Gist の作成・更新と接続テスト
- リクエスト先は `api.github.com` のみ。任意サイトへの読み書きは含まない

**Privacy safeguards / プライバシー保護**

- Gist 機能はオプトインで、PAT を設定したユーザーのみが対象
- 送出するのは PAT・Gist本文（ユーザーが明示的に選択した同期対象）のみで、PAT がログやエラーメッセージへ漏れない（既存の describeHttpFailure と i18n 経路を維持）
- 宣言されていない origin へのリクエストは引き続き CSPValidator とブラウザ宣言で遮断される（fail-closed 回帰ガード pin 済み）

**Code references / コード参照**

- `src/utils/cspDomains.ts`（`GIST_EGRESS_HOSTS` / `GIST_EGRESS_HOST_PERMISSIONS`）
- `src/background/syncTargets/gistSyncTarget.ts`
- `src/utils/cspValidator.ts`（runtime gate 側の egress static set）

---

## 14. `content_security_policy`: `'wasm-unsafe-eval'`

**Why we need it / なぜ必要か**

- 拡張ページ CSP の `script-src 'self' 'wasm-unsafe-eval'` は、同梱の WebAssembly を実行するために必要。`eval` や外部スクリプトの許可ではなく、`script-src` は `'self'` のまま
- 使用箇所: offscreen の wa-sqlite（履歴 SQLite の OPFS / IndexedDB 保存）、service worker の PII サニタイザ、service worker の TextRank 文抽出、ダッシュボードのタグ共起計算

**What it enables / 有効化される機能**

- 閲覧履歴のローカル保存、PII マスキング、要約対象文の抽出、タグクラスタ表示。いずれも端末内で完結し、WASM は拡張に同梱されたものだけをロードする

**Code references / コード参照**

- `wxt.config.ts`（`content_security_policy.extension_pages` と用途コメント）
- `src/background/pipeline/piiSanitizeHybrid.ts`
- `src/utils/sentenceExtractorHybrid.ts`
- `src/utils/tagCooccurrenceHybrid.ts`

---

## Permissions We Do NOT Request / 要求しないパーミッション

以下は明示的に要求**しない**パーミッションです。透明性のため記載します:

| Permission | Why we don't need it |
|-----------|---------------------|
| `cookies` | セッション管理は外部サービス（AI / Obsidian）が担当。当拡張は Cookie にアクセスしない |
| `history` | 閲覧履歴の記録は独自 SQLite で完結。`chrome.history` API は使用しない |
| `bookmarks` | ブックマーク機能なし |
| `geolocation` | 地理位置情報は一切使用しない |
| `clipboardRead` / `clipboardWrite` | クリップボード操作は限定的なエクスポート機能のみ（`navigator.clipboard.writeText` で Web API 経由） |
| `nativeMessaging` | 外部アプリとの連携なし（Obsidian は REST API） |
| `proxy` | プロキシ設定の変更なし |
| `vpnProvider` | VPN 機能は提供しない |
| `debugger` | DevTools への干渉なし |
| `pageCapture` / `tabCapture` | ページ全体のキャプチャなし |
| `<all_urls>` host_permission | host_permissions で個別ドメインのみ宣言 |

---

## Reviewer Notes / 審査担当者向け注記

1. **本拡張機能は Manifest V3 のみを使用**しています。MV2 への後方互換は提供しません。
2. **データ送信先は 4 種類のみ**: ユーザーが選択した AI プロバイダー（要約生成時）、ユーザーが設定した Obsidian Local REST API（デイリーノート保存時）、Gist 同期機能の `api.github.com`（オプトイン・PAT を設定した場合のみ）、および最小 Webhook エクスポート（オプトイン・既定OFF）: 利用者が設定した https URL にマスク済みタイトル・マスク済み要約・タグ・URLのみをPOSTする。送信先は https かつ Webhook 専用許可リスト(16 件の固定 entries: https ループバック 8 と http ループバック 8。http は送信時の https 要件で拒否)に含まれる場合のみ保存・送信する。リスト外は保存時に理由付きで拒否し、送信時はネットワークに出さず遮断して理由を履歴と通知に残す。manifest の host_permissions 変更はリストを自動で広げない。拡張ページ CSP connect-src は二層目の防御である。送信前にタイトルと要約の両方に PII マスキングを適用し、プライバシー判定が取得できない記録は送信しない。ページ本文は送らない。開発者のサーバーには一切送信しません。AI 送信はドメイン別の送信政策（送信を許可・要約なしで記録・マスク必須）に従い、送信時刻・送信先・文字数・政策判定がデバイス内の監査ログに記録されます。
3. **すべての主要機能はローカル完結**で、AI 要約を無効化しても閲覧ログの SQLite 保存は可能です。「履歴に聞く」と調査レポートは端末内のデータだけで動作し、外部へは送信しません。アドレスバー（omnibox キーワード `y`）とキーボードショートカット（`Alt+Shift+Y`）による記録は manifest キーで実現しており、追加のパーミッションを必要としません。
4. **ソースコードは公開リポジトリ**で管理: <https://github.com/armaniacs/yasumaro>
5. **プライバシーポリシー**: <https://armaniacs.github.io/yasumaro/PRIVACY.md>
6. **問い合わせ先**: GitHub Issues（リポジトリ参照）

---

## Update History / 更新履歴

- **2026-10-30**: Reviewer Notes のデータ送信先に最小 Webhook エクスポート（オプトイン・既定OFF）を追記し、4 種類に更新（PBI 2026-10-22-05）。未宣言 origin は fail-closed で遮断される。
- **2026-10-23**: AI 送信にドメイン別の送信政策（送信を許可・要約なしで記録・マスク必須）を導入（PBI 2026-10-23-01）。Reviewer Notes のデータ送信先に政策と監査ログの記録内容を追記。
- **2026-10-21**: host_permissions に Gist 同期の `https://api.github.com/*` を追加（PBI 2026-10-21-11）。Gist egress の節を新設し、Reviewer Notes のデータ送信先を 3 種類に更新。
- **2026-10-16**: 対象バージョンを v6.9.45（`package.json` / `manifest.json` と一致）に更新。冒頭文の重複語を修正。
- **2026-10-14**: Chrome Web Store 配布を再開（6.9.42 でタグ push ごとの CRX3 署名付き自動アップロードを追加、6.9.43 で署名の不具合を修正）。本書の配布案内を Chrome Web Store / Edge Add-ons の両対応に更新。配布は 2026-09-08（v6.8.1）に終了していたため、終了→再開の経緯はこの追記行に記録する（過去エントリの遡及編集はしない）。
- **2026-09-08**: 対象バージョンを v6.8.0 に更新。`declarativeNetRequest`（Ollama への `Origin` ヘッダー削除）を文書化。`downloads` に閲覧履歴アーカイブファイルの書き出し用途を追記。
- **2026-07-12**: `downloads` パーミッションを追加（ローカル Markdown 書き出し機能、v6.5.14）。実装との乖離を修正
- **2026-06-17**: 初版作成（v6.0.0 Chrome Web Store 初回公開向け）
