# コントリビューションガイド / Contributing Guide

[日本語](#日本語) | [English](#english)

---

## 日本語

### 概要

Yasumaroへのコントリビューションに感謝します。このガイドでは、開発環境のセットアップ、コーディング規約、テスト手順、プルリクエストのフローについて説明します。

### 開発環境のセットアップ

#### 前提条件

- Node.js (LTS推奨)
- Chromeブラウザ (またはChromium派生ブラウザ)
- Git

#### 手順

1. プロジェクトをクローン
```bash
git clone https://github.com/armaniacs/yasumaro.git
cd yasumaro
```

2. 依存関係をインストール
```bash
npm install
```

3. テスト環境の確認
```bash
npm test
```

4. ビルドしてブラウザに読み込む
```bash
npm run build
```
`chrome://extensions` で「デベロッパーモード」を有効にし、「パッケージ化されていない拡張機能を読み込む」から `dist/chromium-mv3` フォルダを選択します。

#### 開発サーバ (`npm run dev`)

`npm run dev` は WXT の開発サーバを起動し、既定の Chromium 向けに `dist/chromium-mv3-dev` を生成します。依存削減のため `web-ext` を devDependencies から削除しているため、ブラウザは自動起動せず、WXT が `Load "dist/chromium-mv3-dev" as an unpacked extension manually` と案内します。`chrome://extensions`（または `edge://extensions`）の「パッケージ化されていない拡張機能を読み込む」から、表示されたフォルダを手動で選択してください。Chrome 以外は `npx wxt -b firefox` のようにブラウザを指定します（出力先は `dist/<browser>-mv3-dev`）。

`web-ext` は `publish-browser-extension` への移行で削除しており、`package.json` や lockfile へ戻しません（戻すと Dependabot の css-what / domutils 検出が再発します）。AMO 提出前の任意の lint は lockfile 外の `npx --yes web-ext@10.10.0 lint --source-dir dist/firefox-mv3` を使います。

#### ビルド出力の警告

ビルドは設計上避けられない警告を 2 種類出します（Firefox 専用 entrypoint のスキップと、単一ファイル IIFE の `background` が 500 kB を超える件）。`scripts/buildWarningContract.mjs` に理由つきで登録し、`scripts/wxt-build.mjs` が次の 3 つを検査します。

- 登録に無い警告が出たらビルドを失敗させる
- 登録した警告が出なくなったらビルドを失敗させる（登録の陳腐化を検出する）
- ビルドされた JS がファイル別のサイズ予算（`CHUNK_BUDGETS`）を超えたらビルドを失敗させる

予算や登録を変えるときは、実測値と理由を同じコミットで更新します。警告を見えなくするためにログレベルは下げません。

### CI パイプライン

このプロジェクトには以下の2つの CI ワークフローが定義されています：

| ワークフロー | トリガー | 内容 |
|------------|---------|------|
| **ci.yml** | PR（main宛て）/ main への push | lint・type-check などのゲート（`validate`）+ ユニットテスト（`unit-tests` 2 シャード → `test-perf-gate` が統合判定）+ `npm run build` |
| **tests.yml** | PR（全ブランチ） | Playwright E2E テスト（`test` 3 シャード、usability、firefox-storage）+ PR コメント投稿 |

- テスト実行前に `npm ci` で依存関係をインストールします
- すべて Node.js 26 上で実行されます
- PR 作成時・更新時は `tests.yml` の `e2e-summary` が E2E の結果を PR コメントとして自動投稿します（既存コメントは上書き更新されます）
- ユニットテストと E2E は別ワークフローで並列に走ります。ユニットテストは 2 シャード、E2E は 3 シャードに分かれ、どちらも別ランナーで実行されます
- `tests.yml` の E2E テスト（Playwright）は `xvfb-run` でヘッドレス実行されます
- テスト成果物（Playwright レポート、ファイル別コストレポート）は 7〜30 日間保持されます

ユニットテストのシャードは計測だけを行い、予算判定は `test-perf-gate` が全シャードの計測を統合して行います。シャード単位で判定すると、ゲートが数える「スイート全体のファイル数」が半分になり、常に合格してしまうためです。

#### `ci.yml` のジョブは変更 path で起動する

`ci.yml` は `Classify changed paths` ジョブが変更ファイルのパスを分類し、各ジョブは
自分が必要とする入力が変更されたときだけ起動します。docs だけの変更で WASM の
再ビルドやビルド成果物の生成が走ることはありません。

| ジョブ | 起動する条件 |
|---|---|
| `Classify changed paths` | 常に実行（分類のため） |
| `gitleaks` | **常に実行**（secret scan。path で絞らない） |
| `validate` | `.md` / `docs/**` / `LICENSE` 以外のファイルが1つでも変更された場合 |
| `wasm-test` | `wasm/**`、`scripts/wasm-crates.mjs`、`package.json`、`package-lock.json`、CI 設定 |
| `dod-check` | `pbi/**`、`scripts/check-pbi-dod.js`、CI 設定 |
| `cli` | `cli/**`、`.github/workflows/ci.yml` (`cargo fmt --check` / `cargo clippy -D warnings` / `cargo test`) |
| `build` | `src/**`、`entrypoints/**`、`public/**`、`wasm/**`、依存ファイル、CI 設定（**かつ `validate` の成功が前提**） |

設計上の要点として、`validate` の判定は「検証対象の許可リスト」ではなく
**「すべてのファイルから docs の一覧を引いたもの」**です。後から追加された
未知の拡張子や新しいトップレベルディレクトリは自動的に `validate` に入るため、
新しい入力が黙って検証されずに素通りすることはありません。

`tests.yml`（`a11y` / `usability` / `firefox-storage` / `test`）は path で絞らず
無条件に実行されます。

**検証を自分で回したい場合**: `.github/workflows/ci.yml` に一時的なコメントを
1 行入れるか、分類に含まれるファイル（`package.json` など）を触ってください。
これらは `validate` / `wasm-test` / `dod-check` / `build` のすべてを起動させます。

#### テストの実行

```bash
npm test              # 全テスト実行（Vitest）
npm run test:watch    # ウォッチモードでの実行（Vitest）
npm run test:coverage # カバレッジレポート付き実行（Vitest）
npm run test:e2e      # E2Eテスト実行（Playwright）
npm run test:e2e:ui   # E2EテストUIモード（Playwright）
npm run test:e2e:debug # E2Eテストデバッグモード（Playwright）
npm run test:e2e:headed # E2Eテストヘッドフルモード（Playwright）
```

#### テストの種類

このプロジェクトでは2種類のテストを使用しています：

1. **Vitest テスト**: ユニットテスト、統合テスト
   - 位置: `src/**/__tests__/`
   - 用途: 個別の関数、クラス、モジュールのテスト

2. **Playwright テスト**: E2E（エンドツーエンド）テスト
   - 位置: `testDir/e2e/`
   - 用途: 拡張機能のポップアップUI、コンテンツスクリプトの統合テスト

#### テストの追加

**Vitest テスト**:
新しいテストは、対応するソースファイルと同じディレクトリの`__tests__`サブディレクトリに配置してください。

```
src/
  popup/
    utils/
      focusTrap.ts
      __tests__/
        focusTrap.test.ts
```

**Playwright テスト**:
E2Eテストは `testDir/e2e/` ディレクトリに配置してください。

```
testDir/e2e/
  extension.spec.ts
```

#### テストの命名規則

- テストファイル: `{filename}.test.ts`
- テストスイート: 関数名やモジュール名を記述
- 個別テスト: テスト内容を簡潔に記述（日本語可）

```typescript
describe('FocusTrapManager', () => {
  describe('trap', () => {
    test('ESCキーで閉じる', () => {
      // test implementation
    });
  });
});
```

### コーディング規約

#### JavaScript/ES Modules

- ES6+のみを使用（CommonJSは避ける）
- アロー関数、const/let、テンプレートリテラルを使用
- インポート順: ライブラリ → ローカルモジュール

```javascript
// Good
import { getMessage } from '../utils/i18n.js';
import { focusTrapManager } from './utils/focusTrap.js';
```

#### TypeScript / ES Modules

このプロジェクトは TypeScript で書かれており、ESM（ECMAScript Modules）を使用しています。

**インポート構文**:
- ソースコードのファイル拡張子は `.ts` または `.test.ts` です
- しかし、TypeScript は ESM モジュール解決のためにインポート文に `.js` 拡張子を使用します

```typescript
// ファイル: src/popup/main.ts
import { getMessage } from '../utils/i18n.js';  // i18n.ts を参照
import { focusTrapManager } from './utils/focusTrap.js';  // focusTrap.ts を参照
```

**重要なルール**:
- インポート文の拡張子は常に `.js` を使用してください
- 実際のファイルは `.ts` または `.test.ts` です
- これは TypeScript ESM の仕様で、ビルド時に `.js` ファイルが生成されるため

**テストファイル**:
- テストは `.test.ts` 拡張子を使用します
- 同様にインポート時は `.js` を使用します

#### 命名規則

- クラス: PascalCase (e.g., `FocusTrapManager`)
- 関数・変数: camelCase (e.g., `loadDomainSettings`)
- 定数: UPPER_SNAKE_CASE (e.g., `StorageKeys`)
- プライベート: 先頭にアンダースコア (e.g., `_internalHandler`)

#### アクセシビリティ

WCAG 2.1 Level AA準拠を目指してください：

- フォーム要素には`aria-label`またはラベルを付与
- アイコンボタンには`aria-label`を付与
- 動的コンテンツには`aria-live="polite"`を使用
- キーボードナビゲーションをサポート

```html
<button class="icon-btn"
        aria-label="設定"
        data-i18n-aria-label="settings">
  ⚙
</button>
```

#### i18n（国際化）

- すべてのユーザー向けテキストはi18n化
- data属性を使用: `data-i18n`, `data-i18n-aria-label`, `data-i18n-input-placeholder`

```html
<!-- Good -->
<div data-i18n="dropFileHere">Drop file here</div>
<input data-i18n-input-placeholder="apiKeyPlaceholder">
<button data-i18n-aria-label="closeModal">×</button>

<!-- Bad -->
<div>Drop file here</div>
```

### セキュリティとAIプロバイダーの追加

この拡張機能は、ユーザー設定のURLへのアクセスを制限する動的URL検証機能を備えています。新しいAIプロバイダーの追加は、1 プロバイダーあたり表 1 行と属性の追記で完結します。**ファイル単位の最新のチェックリストは `src/utils/storage/providerCatalogData.ts` の先頭コメントに集約されています** (PBI 2026-12-05-07)。このセクションは手順の概要であり、正確な一覧はヘッダコメントを正としてください。

#### 手編集しない派生済みの定数

次の定数は allowlist の行から自動派生されるため、**手で編集しません** (手編集は無意味か、pin テストを赤にします)。

- `wxt.config.ts` の `host_permissions` と CSP の `connect-src`: `src/utils/cspDomains.ts` が `src/utils/storage/providerAllowlist.ts` の行 (`domain` + `permissionTier`) から生成します (M24)。`AI_PROVIDER_HOST_PERMISSIONS` / `OPTIONAL_AI_PROVIDER_HOST_PERMISSIONS` 自体も派生定数です。
- トークン上限 `PROVIDER_MAX_TOKENS`: `src/utils/aiLimits.ts` が allowlist 行の `maxTokens` 属性から派生します (PBI 2026-12-05-07)。`aiLimits.ts` への手編集は不要です。
- ビュー固有のメタデータ `PROVIDER_VIEW_METADATA`: catalog のキーから派生します。

これらの整合 (cap / CSP / host_permissions の 3 隅) は `src/__tests__/providerTrianglePin.test.ts` が自動検証します。

#### 追加手順

1. **中立テーブルに行を追加** (`src/utils/storage/providerAllowlist.ts`):
   - `PROVIDER_ALLOWLIST_ROWS` に 1 行追加します。`domain` + `permissionTier: 'required' | 'optional'` が host_permissions / CSP の派生源、`labelI18nKey` の宣言が UI 表示の条件、`maxTokens` がトークン上限です。

   ```typescript
   // 例: DeepSeek
   {
     id: 'deepseek',
     isLocal: false,
     label: 'DeepSeek',
     labelI18nKey: 'deepseek',
     domain: 'deepseek.com',
     permissionTier: 'required',
     maxTokens: 16000,
   },
   ```

2. **catalog 行を追加** (`src/utils/storage/providerCatalogData.ts`):
   - `PROVIDER_CATALOG` に `defineCatalogEntry()` で 1 行追加します (ストレージキー、モデル、プレースホルダー、`supportsCustomPrompt`、`settingsBlockKind`)。allowlist 行との不整合 (`labelI18nKey` / `maxTokens` なし、`requiresApiKey` なのに `apiKeyKey` なし) はモジュール読み込み時に例外で止まります。

3. **型と既定値**:
   - `src/utils/storage/types.ts`: `ProviderId` union と、新しいキーの `StorageKeys` / `Settings` 定義。
   - `src/utils/storage/defaults.ts`: モデルの既定値など (モデルの有効性は四半期レビュー PBI `pbi/2026-11-07-backlog-ai-model-review.md` が追跡します)。
   - `src/utils/storage/providerDefaultBaseUrls.ts`: ローカルプロバイダーのみ既定 URL を追加。

4. **設定の保存と検証**:
   - `src/utils/storage/apiKeyFields.ts`: API キーを持つ場合は `API_KEY_FIELD_NAMES` に追加 (マスキング / 移行 / エクスポートのサニタイズが流用します)。
   - `src/utils/settingsSchemas.ts`: `GENERAL_SETTINGS_SCHEMA` に詳細フィールドをバインド (API キーは `password`)。
   - `src/dashboard/settings/customPromptManager.ts`: カスタムプロンプトに対応する場合、`asPromptProvider` の union とガードに追加。
   - `src/utils/settingsExportImport.ts`: 通常は編集不要 (`DEFAULT_SETTINGS` に追加したキーは必須キーに自動反映)。旧バックアップに存在しないフィールドのみ `ADDITIVE_OPENAI_EXPORT_KEYS` への追加を検討。

5. **i18n** (`public/_locales/ja/messages.json` と `public/_locales/en/messages.json`):
   - ラベル (`labelI18nKey`) とフィールドのプレースホルダーを追加。

6. **ドキュメントの更新** (`docs/SETUP_GUIDE.md`):
   - 日英両方の「💡 サポートされているAIプロバイダー」テーブルに行を追加します。

   ```markdown
   | **DeepSeek** | `deepseek.com` |
   ```

#### テストの追加

- `src/__tests__/providerTrianglePin.test.ts` が 1 行追加の波及を自動検証するため、派生定数側のテスト追記は不要です。
- 新しいドメインが正しく検証されることを `src/utils/__tests__/storage.test.ts` に追加してください。

```typescript
test('deepseek.com が許可される', () => {
  expect(isDomainInWhitelist('https://deepseek.com/v1/chat/completions')).toBe(true);
});
```

#### 🙏 新しいAIプロバイダーの追加、お待ちしています！

OpenAI互換APIを提供するプロバイダーは多数あります。上記の手順に従ってPull Requestを送っていただければ、積極的にマージします。追加したいプロバイダーがある場合は、まずGitHub Issuesで提案していただくか、直接PRを作成してください。

対応プロバイダーの追加は比較的簡単な作業です。コントリビューション大歓迎です！

### プライバシーステータスコードの追加

この拡張機能は、プライベートページ検出理由を識別するためにプライバシーステータスコード (PSH-XXXX) を使用します。新しいプライバシーステータスコードを追加する場合は、以下の **6つのファイル** を同時に更新してください。1つでも漏れると、コードとドキュメントの不一致が生じます。

#### 追加手順

1. **ステータスコード定数の更新** (`src/utils/privacyStatusCodes.ts`):
   - `PrivacyStatusCode` オブジェクトに新しい定数を追加します:
   ```typescript
   export const PrivacyStatusCode: Record<string, PrivacyStatusCodeValue> = {
       CACHE_CONTROL_PRIVATE: 'PSH-1001',
       SET_COOKIE: 'PSH-2001',
       AUTHORIZATION: 'PSH-3001',
       UNKNOWN: 'PSH-9001',
       NEW_REASON: 'PSH-4001',  // ここに追加
   };
   ```
   - `statusCodeToMessageKey()` 関数を更新します:
   ```typescript
   case 'PSH-4001':
       return 'privacyStatus_newReason';
   ```

2. **英語翻訳の追加** (`public/_locales/en/messages.json`):
   - 国際化キーを追加します:
   ```json
   "privacyStatus_newReason": {
       "message": "New detection reason",
       "description": "Privacy status message for new reason"
   }
   ```

3. **日本語翻訳の追加** (`public/_locales/ja/messages.json`):
   - 対応する日本語の翻訳を追加します:
   ```json
   "privacyStatus_newReason": {
       "message": "新しい検出理由",
       "description": "新しい検出理由のプライバシーステータスメッセージ"
   }
   ```

4. **検出ロジックの追加** (`src/utils/privacyChecker.ts`):
   - `PrivacyInfo.reason` 型を更新します:
   ```typescript
   reason?: 'cache-control' | 'set-cookie' | 'authorization' | 'new-reason';
   ```
   - `checkPrivacy()` 関数に検出ロジックを追加します:
   ```typescript
   // 検出条件を追加
   if (/* あなたの条件 */) {
       return {
           isPrivate: true,
           reason: 'new-reason',
           // ...
       };
   }
   ```

5. **日本語ドキュメントの更新** (`docs/PRIVACY.md`):
   - 日本語セクションのPrivacy Status Codesテーブルに行を追加します:
   ```markdown
   | PSH-4001 | 新しい検出理由 | 検出対象の説明 |
   ```

6. **英語ドキュメントの更新** (`docs/PRIVACY.md`):
   - 英語セクションのPrivacy Status Codesテーブルに行を追加します:
   ```markdown
   | PSH-4001 | New detection reason | Detection target description |
   ```

#### 重要な注意点

- ステータスコードは `PSH-XXXX` のパターンに従い、最初の桁がカテゴリーを示します:
  - 1xxx: Cache-Control ヘッダー
  - 2xxx: Cookie/セッション関連
  - 3xxx: 認証関連
  - 9xxx: 不明/その他の理由
- 既存のコードと競合しない適切なコード番号を選択してください
- 必ず日本語と英語の両方のドキュメントセクションを更新してください
- `privacyChecker.ts` の検出ロジックは、`reasonToStatusCode()` を経由してステータスコードにマッピングされる `reason` 文字列を返す必要があります

### プロジェクト構造

```
yasumaro/
├── entrypoints/       # WXT エントリポイント（popup, options, background 等）
├── src/
│   ├── background/    # Service Worker
│   ├── content/       # Content Scripts
│   ├── popup/         # Popup UI
│   ├── dashboard/     # Dashboard UI
│   └── utils/         # 共通ユーティリティ
├── public/
│   └── _locales/      # 翻訳キー
│       ├── en/
│       │   └── messages.json
│       └── ja/
│           └── messages.json
├── testDir/
│   └── e2e/           # E2Eテスト（Playwright）
├── docs/              # 公開ドキュメント (GitHub Pages)
├── dev-docs/          # 開発者内部ドキュメント
├── wxt.config.ts      # WXT 設定（マニフェスト生成）
└── package.json       # npm設定
```

### プルリクエストのフロー

1. ブランチの作成
```bash
git checkout -b feature/your-feature-name
```
   - バグ修正の場合は `feature/` の代わりに `fix/` または `hotfix/` を、ドキュメント更新の場合は `docs/` を選択します。

2. 変更をコミット
```bash
git add -p
git commit -m "feat: 功能の説明"
```

3. テストと型チェックを実行
```bash
npm run validate
```

> **ヒント**: 小さな修正の確認には `npm run validate:fast` を使えます。
> type-check / lint / JSON 検証に加え、未コミットの変更に関連するテストのみ
> （`vitest run --changed`）を実行します。変更前にコミット済みの場合はテストが
> 0 件になるため、コミット前の最終ゲートは必ず `npm run validate` を使ってください。

4. プッシュ
```bash
git push origin {ブランチ名}
```

5. プルリクエストを作成

#### コミットメッセージ規約

Conventional Commitsに従ってください：

```
<type>(<scope>): <subject>

<body>

<footer>
```

- type: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`
- subject: 簡潔な説明（50文字以内）
- body: 詳細な説明（必要な場合）

例：
```
feat(domainFilter): uBlock形式のフィルターインポート機能

- ファイルからの読み込み
- URLからのインポート
- ドラッグ＆ドロップ対応
```

#### ブランチ命名規則

本プロジェクトではシンプルなブランチ運用を採用しています。`CHANGELOG.md` のバージョニングポリシーに従い、v6.偶数.x はバグ修正のみ、v6.奇数.x は新機能実装となります。

- `main` ― 次期開発ライン(6.11 系)。
- `support/6.10` ― stable ライン。バグ修正とセキュリティ修正のみ受け入れます。
- `feature/<名前>` ― 新機能開発用ブランチ。例: `feature/ai-provider-improvements`
- `fix/<名前>` ― 通常のバグ修正用ブランチ。例: `fix/notification-crash`
- `hotfix/<名前>` ― 緊急のバグ修正用ブランチ。例: `hotfix/critical-security-patch`
- `docs/<名前>` ― ドキュメント更新用ブランチ。例: `docs/api-guide`
- `refactor/<名前>` ― リファクタリング用ブランチ。例: `refactor/extractor-cleanup`

新機能は `feature/` ブランチで開発し、準備ができたら `main` へマージしてリリースします。v6.偶数.x はバグ修正のみで、`support/6.10` へは `main` からの cherry-pick で入れます。プルリクエストやコミットメッセージは各ブランチ種別に応じた Conventional Commits タイプを使用してください。

### コードレビュー

レビューの時は以下を確認してください：

- [ ] テストが通っている (`npm run validate`)
- [ ] 新しいコードにテストが含まれている
- [ ] セキュリティレビューを実施した（CSP・入力検証・機密情報の露出がないか）
- [ ] i18nが適切に実装されている
- [ ] アクセシビリティ要件を満たしている
- [ ] モバイル端末でのメモリ使用量・パフォーマンスへの影響が評価されている
- [ ] オフライン/低速回線での動作が検証されている
- [ ] ドキュメントが更新されている

### バグ報告と機能リクエスト

バグ報告や機能リクエストはGitHub Issuesを使用してください。

バグ報告には以下を含めてください：
- 再現手順
- 期待される挙動
- 実際の挙動
- スクリーンショット（可能であれば）
- 使用環境（ブラウザバージョンなど）

### リリースフロー

GitHub Release を作成する際は、`CHANGELOG.md` の該当セクションをリリースノートとして使用し、冒頭には `docs/RELEASE_POLICY.md` 記載の Yasumaro ブランド案内を含めてください。

Rust 製 CLI(`cli/`)は Beta の間 crates.io へ公開しません(`cli/Cargo.toml` の `publish = false`)。それでも `cli/Cargo.toml` と `cli/Cargo.lock` の版は `package.json` と一致させてください(`node scripts/sync-version.mjs` が両方を同期します。`docs/index.html` のバージョンバッジ表記のみ手動更新です)。公開を再開するときは `publish = false` を外し、`scripts/publish/cargo.mjs` を実行するステップを `release.yml` に戻します(secrets の `CARGO_REGISTRY_TOKEN` を使います)。

Chrome Web Store / Edge Add-ons / Firefox Add-ons (AMO) へのアップロードは stable ラインの更新時のみ行います。2027-01-01 時点の最新 stable は `v6.10` (最新版 `v6.10.0`) で、当面の間はリリース責任者が明確に指示しない限り 3 ストアへアップロードしません。`release.yml` は stable ライン (偶数マイナー) のタグ push でのみストアへアップロードし、開発ライン (奇数マイナー、`6.11.x` など) のタグ push ではストアアップロードをスキップします。詳細は [docs/RELEASE_POLICY.md](docs/RELEASE_POLICY.md) を参照してください。

ストアへのアップロードは 3 チャネル(CWS / Edge Add-ons / AMO)が独立して動きます。失敗時の再実行は各チャネルの冪等性が前提です。CWS は同版再アップロードを成功扱いにしますが(`scripts/publish/cws.mjs`)、**AMO は同版再提出を `Conflict` で拒否するため、リリースジョブの再実行は AMO ステップを赤のままにします**(AMO 自体の提出は済んでいるので実害なし)。Edge Add-ons の publish は、ストア側で別の提出が処理中のとき `InProgressSubmission` で失敗することがあります(スクリプトは 60 秒間隔で最大 3 回リトライします)。zip のアップロード自体は成功しており下書きは Partner Center に登録済みのため、2026-11-29 以降の方針として、この場合は再実行せず **Edge Partner Center から後日手動で publish します**。公開後に重大な不具合が見つかった場合の止め方と hotfix の出し方は [docs/HOTFIX_ROLLBACK_RUNBOOK.md](docs/HOTFIX_ROLLBACK_RUNBOOK.md) を参照してください。

依存更新を含むリリースでは、事前に `npm run generate:dependings` で `docs/DEPENDINGS.md` の数値を更新し、`npm run check:dependings`(または `npm run release:check -- --category=dependings`)が通過することを確認してください。数値の再生成では「最終確認日」行は保持され、実際に確認を行った日にだけ `npm run generate:dependings -- --confirm-date` で当日へ更新します。§5 の判定文と §6 の受容記録は手書きで更新します。

---

## English

### Overview

Thank you for contributing to Yasumaro. This guide covers development environment setup, coding conventions, testing procedures, and pull request workflows.

### Development Environment Setup

#### Prerequisites

- Node.js (LTS recommended)
- Chrome browser (or Chromium-based browser)
- Git

#### Steps

1. Clone the repository
```bash
git clone https://github.com/armaniacs/yasumaro.git
cd yasumaro
```

2. Install dependencies
```bash
npm install
```

3. Verify test environment
```bash
npm test
```

4. Build and load into the browser
```bash
npm run build
```
Enable "Developer mode" at `chrome://extensions`, click "Load unpacked", and select the `dist/chromium-mv3` folder.

#### Dev server (`npm run dev`)

`npm run dev` starts the WXT dev server and builds `dist/chromium-mv3-dev` for Chromium by default. Because `web-ext` was removed from devDependencies to reduce vulnerable dependencies, WXT no longer opens a browser automatically; it prints `Load "dist/chromium-mv3-dev" as an unpacked extension manually`. Open `chrome://extensions` (or `edge://extensions`), choose "Load unpacked", and select the printed folder manually. For other browsers, pass the target to WXT, for example `npx wxt -b firefox` (the output directory is `dist/<browser>-mv3-dev`).

`web-ext` was removed as part of the move to `publish-browser-extension`; do not add it back to `package.json` or the lockfile (doing so reintroduces the Dependabot css-what / domutils findings). For optional pre-AMO linting, use the on-demand `npx --yes web-ext@10.10.0 lint --source-dir dist/firefox-mv3`.

#### Build output warnings

The build emits two warnings that the project's design makes unavoidable (a Firefox-only entrypoint being skipped, and the single-file IIFE `background` chunk exceeding 500 kB). Both are registered with a reason in `scripts/buildWarningContract.mjs`, and `scripts/wxt-build.mjs` fails the build when:

- a warning is not registered
- a registered warning no longer appears (a stale entry would normalize the next real occurrence)
- a built JS file exceeds its per-file budget in `CHUNK_BUDGETS`

When changing a budget or a registration, update the measured value and the reason in the same commit. Do not lower the log level to hide warnings.

### CI Pipeline

This project defines two CI workflows:

| Workflow | Trigger | Description |
|----------|---------|-------------|
| **ci.yml** | PR (against main) / push to main | lint/type-check gates (`validate`) + unit tests (`unit-tests`, 2 shards → `test-perf-gate` owns the verdict) + `npm run build` |
| **tests.yml** | PR (all branches) | Playwright E2E tests (`test`, 3 shards, plus usability and firefox-storage) + PR comment posting |

- Dependencies are installed via `npm ci` before running tests
- All workflows run on Node.js 26
- On PR creation/update the `e2e-summary` job in `tests.yml` posts the E2E outcome as a PR comment (existing comments are updated in-place)
- Unit tests and E2E run in separate workflows, in parallel. The unit suite is split into 2 shards and E2E into 3, each on its own runner
- E2E tests (Playwright) in `tests.yml` run headlessly via `xvfb-run`
- Test artifacts (Playwright reports, the per-file cost report) are retained for 7 to 30 days

A unit-test shard only measures; `test-perf-gate` merges every shard and judges the budget. Judging per shard would halve the file count the gate compares, so it would always pass.

#### `ci.yml` jobs only start when their inputs change

A `Classify changed paths` job classifies the changed files, and every other job
starts only when something it actually reads has changed. A docs-only change no
longer triggers a WASM rebuild or an extension build.

| Job | Starts when |
|---|---|
| `Classify changed paths` | Always (it does the classification) |
| `gitleaks` | **Always** (secret scan; never path-gated) |
| `validate` | At least one file outside `.md`, `docs/**` and `LICENSE` changed |
| `unit-tests` | Same classification as `validate` (the suite is sharded across 2 runners) |
| `test-perf-gate` | Same classification as `validate`, after every `unit-tests` shard succeeded |
| `wasm-test` | `wasm/**`, `scripts/wasm-crates.mjs`, `package.json`, `package-lock.json`, or CI config changed |
| `dod-check` | `pbi/**`, `scripts/check-pbi-dod.js`, or CI config changed |
| `cli` | `cli/**` or `.github/workflows/ci.yml` changed (`cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`) |
| `build` | `src/**`, `entrypoints/**`, `public/**`, `wasm/**`, dependency files or CI config changed ― **and only if `validate` and `test-perf-gate` succeeded** |

The design point worth knowing: `validate` is decided by *subtracting* a docs
list from "every file", not by allowlisting the inputs it is known to read. A new
file extension or a new top-level directory therefore lands in `validate`
automatically, so newly added inputs cannot slip through unvalidated.

`tests.yml` (`usability` / `firefox-storage` / `test` / `e2e-summary`) is never
path-gated and always runs. The axe-core specs run inside the `usability` job:
they were 6s of tests behind ~45s of setup that this job already pays.

**To run the gates yourself**: add a throwaway comment line to
`.github/workflows/ci.yml`, or touch any file the classification covers (such as
`package.json`). Either one starts `validate`, `wasm-test`, `dod-check` and
`build`.

#### Running Tests

```bash
npm test              # Run all tests (Vitest)
npm run test:watch    # Run in watch mode (Vitest)
npm run test:coverage # Run with coverage report (Vitest)
npm run test:e2e      # Run E2E tests (Playwright)
npm run test:e2e:ui   # Run E2E tests in UI mode (Playwright)
npm run test:e2e:debug # Run E2E tests in debug mode (Playwright)
npm run test:e2e:headed # Run E2E tests in headed mode (Playwright)
```

#### Test Types

This project uses two types of tests:

1. **Vitest Tests**: Unit tests, integration tests
   - Location: `src/**/__tests__/`
   - Purpose: Test individual functions, classes, and modules

2. **Playwright Tests**: E2E (End-to-End) tests
   - Location: `testDir/e2e/`
   - Purpose: Test extension popup UI, content script integration

#### Adding Tests

**Vitest Tests**:
Place new tests in a `__tests__` subdirectory alongside the corresponding source file.

```
src/
  popup/
    utils/
      focusTrap.ts
      __tests__/
        focusTrap.test.ts
```

**Playwright Tests**:
Place E2E tests in the `testDir/e2e/` directory.

```
testDir/e2e/
  extension.spec.ts
```

#### Test Naming Conventions

- Test files: `{filename}.test.ts`
- Test suites: Describe function or module name
- Individual tests: Describe test content briefly

```typescript
describe('FocusTrapManager', () => {
  describe('trap', () => {
    test('closes on ESC key', () => {
      // test implementation
    });
  });
});
```

### Coding Standards

#### JavaScript/ES Modules

- Use ES6+ only (avoid CommonJS)
- Use arrow functions, const/let, template literals
- Import order: Libraries → Local modules

```javascript
// Good
import { getMessage } from '../utils/i18n.js';
import { focusTrapManager } from './utils/focusTrap.js';
```

#### TypeScript / ES Modules

This project is written in TypeScript and uses ESM (ECMAScript Modules).

**Import Syntax**:
- Source files use `.ts` or `.test.ts` extensions
- However, TypeScript imports must use `.js` extension for ESM module resolution

```typescript
// File: src/popup/main.ts
import { getMessage } from '../utils/i18n.js';  // References i18n.ts
import { focusTrapManager } from './utils/focusTrap.js';  // References focusTrap.ts
```

**Important Rules**:
- Always use `.js` extension in import statements
- Actual files are `.ts` or `.test.ts`
- This is TypeScript ESM specification - `.js` files are generated during build

**Test Files**:
- Tests use `.test.ts` extension
- Likewise, use `.js` in imports

#### Naming Conventions

- Classes: PascalCase (e.g., `FocusTrapManager`)
- Functions/Variables: camelCase (e.g., `loadDomainSettings`)
- Constants: UPPER_SNAKE_CASE (e.g., `StorageKeys`)
- Private: Prefix with underscore (e.g., `_internalHandler`)

#### Accessibility

Aim for WCAG 2.1 Level AA compliance:

- Use `aria-label` or labels for form elements
- Add `aria-label` for icon-only buttons
- Use `aria-live="polite"` for dynamic content
- Support keyboard navigation

```html
<button class="icon-btn"
        aria-label="Settings"
        data-i18n-aria-label="settings">
  ⚙
</button>
```

#### i18n (Internationalization)

- Internationalize all user-facing text
- Use data attributes: `data-i18n`, `data-i18n-aria-label`, `data-i18n-input-placeholder`

```html
<!-- Good -->
<div data-i18n="dropFileHere">Drop file here</div>
<input data-i18n-input-placeholder="apiKeyPlaceholder">
<button data-i18n-aria-label="closeModal">×</button>

<!-- Bad -->
<div>Drop file here</div>
```

### Security and Adding AI Providers

This extension features dynamic URL validation to restrict access to user-configured URLs. Adding a new AI provider comes down to one table row plus its attributes across a handful of files. **The canonical per-file checklist lives in the header comment of `src/utils/storage/providerCatalogData.ts`** (PBI 2026-12-05-07). This section is the walkthrough; the header comment is the source of truth.

#### Derived Constants You Must Not Hand-Edit

The following constants derive from the allowlist rows, so **never edit them by hand** (the edit is either a no-op or turns the pin tests red):

- `wxt.config.ts`'s `host_permissions` and the CSP `connect-src`: `src/utils/cspDomains.ts` generates them from the `domain` + `permissionTier` fields of `src/utils/storage/providerAllowlist.ts` (M24). `AI_PROVIDER_HOST_PERMISSIONS` / `OPTIONAL_AI_PROVIDER_HOST_PERMISSIONS` are themselves derived.
- The token cap `PROVIDER_MAX_TOKENS`: `src/utils/aiLimits.ts` derives it from the `maxTokens` attribute of the allowlist rows (PBI 2026-12-05-07). No hand edit in `aiLimits.ts`.
- The view-only metadata `PROVIDER_VIEW_METADATA`: its keys derive from the catalog.

The triangle pin (`src/__tests__/providerTrianglePin.test.ts`) verifies all three corners (cap / CSP / host_permissions) automatically.

#### Steps to Add a Provider

1. **Add a row to the neutral table** (`src/utils/storage/providerAllowlist.ts`):
   - Append one row to `PROVIDER_ALLOWLIST_ROWS`. The `domain` + `permissionTier: 'required' | 'optional'` fields drive the host_permissions / CSP derivation, declaring `labelI18nKey` makes the row displayable, and `maxTokens` sets the token cap.

   ```typescript
   // Example: DeepSeek
   {
     id: 'deepseek',
     isLocal: false,
     label: 'DeepSeek',
     labelI18nKey: 'deepseek',
     domain: 'deepseek.com',
     permissionTier: 'required',
     maxTokens: 16000,
   },
   ```

2. **Add the catalog row** (`src/utils/storage/providerCatalogData.ts`):
   - Append one `defineCatalogEntry()` row to `PROVIDER_CATALOG` (storage keys, model, placeholders, `supportsCustomPrompt`, `settingsBlockKind`). Inconsistencies against the allowlist row (missing `labelI18nKey` / `maxTokens`, `requiresApiKey` without `apiKeyKey`) throw at module load.

3. **Types and defaults**:
   - `src/utils/storage/types.ts`: extend the `ProviderId` union plus the new `StorageKeys` / `Settings` entries.
   - `src/utils/storage/defaults.ts`: the model default and similar values (model liveness is tracked by the quarterly review PBI, `pbi/2026-11-07-backlog-ai-model-review.md`).
   - `src/utils/storage/providerDefaultBaseUrls.ts`: local providers only, add the default URL.

4. **Settings plumbing**:
   - `src/utils/storage/apiKeyFields.ts`: if the provider has an API key, add it to `API_KEY_FIELD_NAMES` (masking, migration and export sanitizing reuse the list).
   - `src/utils/settingsSchemas.ts`: bind the detail fields in `GENERAL_SETTINGS_SCHEMA` (`password` for API keys).
   - `src/dashboard/settings/customPromptManager.ts`: if the provider supports custom prompts, extend the `asPromptProvider` union and guard.
   - `src/utils/settingsExportImport.ts`: usually no edit needed (keys added to `DEFAULT_SETTINGS` become required export keys automatically). Only consider `ADDITIVE_OPENAI_EXPORT_KEYS` when the field is absent from older backups.

5. **i18n** (`public/_locales/ja/messages.json` and `public/_locales/en/messages.json`):
   - Add the label (`labelI18nKey`) and the field placeholders.

6. **Update documentation** (`docs/SETUP_GUIDE.md`):
   - Add a row to the "Supported AI Providers" table in both the Japanese and English sections.

   ```markdown
   | **DeepSeek** | `deepseek.com` |
   ```

#### Adding Tests

- `src/__tests__/providerTrianglePin.test.ts` verifies the one-row ripple automatically, so the derived constants need no extra test edits.
- Add a test case to `src/utils/__tests__/storage.test.ts` to verify the new domain is correctly validated:

```typescript
test('deepseek.com is allowed', () => {
  expect(isDomainInWhitelist('https://deepseek.com/v1/chat/completions')).toBe(true);
});
```

#### 🙏 Pull Requests for New AI Providers Are Welcome!

There are many providers offering OpenAI-compatible APIs. If you follow the steps above and send a Pull Request, we'll be happy to merge it. Feel free to open a GitHub Issue to propose a new provider, or submit a PR directly.

Adding support for a new provider is a straightforward contribution ― we'd love your help!

### Adding Privacy Status Codes

This extension uses Privacy Status Codes (PSH-XXXX) to identify different privacy detection reasons. To add a new Privacy Status Code, you must update **6 files simultaneously**. Missing any one will cause inconsistencies between code and documentation.

#### Steps to Add a Status Code

1. **Update Status Code Constants** (`src/utils/privacyStatusCodes.ts`):
   - Add the new constant to the `PrivacyStatusCode` object:
   ```typescript
   export const PrivacyStatusCode: Record<string, PrivacyStatusCodeValue> = {
       CACHE_CONTROL_PRIVATE: 'PSH-1001',
       SET_COOKIE: 'PSH-2001',
       AUTHORIZATION: 'PSH-3001',
       UNKNOWN: 'PSH-9001',
       NEW_REASON: 'PSH-4001',  // Add here
   };
   ```
   - Update the `statusCodeToMessageKey()` function:
   ```typescript
   case 'PSH-4001':
       return 'privacyStatus_newReason';
   ```

2. **Add English Translation** (`public/_locales/en/messages.json`):
   - Add the internationalization key:
   ```json
   "privacyStatus_newReason": {
       "message": "New detection reason",
       "description": "Privacy status message for new reason"
   }
   ```

3. **Add Japanese Translation** (`public/_locales/ja/messages.json`):
   - Add the corresponding Japanese translation:
   ```json
   "privacyStatus_newReason": {
       "message": "新しい検出理由",
       "description": "新しい検出理由のプライバシーステータスメッセージ"
   }
   ```

4. **Add Detection Logic** (`src/utils/privacyChecker.ts`):
   - Update the `PrivacyInfo.reason` type:
   ```typescript
   reason?: 'cache-control' | 'set-cookie' | 'authorization' | 'new-reason';
   ```
   - Add detection logic in the `checkPrivacy()` function:
   ```typescript
   // Add your detection condition
   if (/* your condition */) {
       return {
           isPrivate: true,
           reason: 'new-reason',
           // ...
       };
   }
   ```

5. **Update Japanese Documentation** (`docs/PRIVACY.md`):
   - Add a row to the Privacy Status Codes table in the Japanese section:
   ```markdown
   | PSH-4001 | 新しい検出理由 | 検出対象の説明 |
   ```

6. **Update English Documentation** (`docs/PRIVACY.md`):
   - Add a row to the Privacy Status Codes table in the English section:
   ```markdown
   | PSH-4001 | New detection reason | Detection target description |
   ```

#### Important Notes

- Status codes follow the pattern `PSH-XXXX` where the first digit indicates the category:
  - 1xxx: Cache-Control headers
  - 2xxx: Cookie/session related
  - 3xxx: Authentication related
  - 9xxx: Unknown/other reasons
- Choose an appropriate code number that doesn't conflict with existing codes
- Always update both Japanese and English documentation sections
- The detection logic in `privacyChecker.ts` must return a matching `reason` string that maps to the status code via `reasonToStatusCode()`

### Project Structure

```
yasumaro/
├── entrypoints/       # WXT entrypoints (popup, options, background, etc.)
├── src/
│   ├── background/    # Service Worker
│   ├── content/       # Content Scripts
│   ├── popup/         # Popup UI
│   ├── dashboard/     # Dashboard UI
│   └── utils/         # Shared Utilities
├── public/
│   └── _locales/      # Translation keys
│       ├── en/
│       │   └── messages.json
│       └── ja/
│           └── messages.json
├── testDir/
│   └── e2e/           # E2E tests (Playwright)
├── docs/              # Public docs (GitHub Pages)
├── dev-docs/          # Internal developer docs
├── wxt.config.ts      # WXT configuration (manifest generation)
└── package.json       # npm configuration
```

### Pull Request Workflow

1. Create a branch
```bash
git checkout -b feature/your-feature-name
```
   - Use `fix/` or `hotfix/` for bug fixes, `docs/` for documentation updates.

2. Commit changes
```bash
git add -p
git commit -m "feat: description of feature"
```

3. Run tests and type-check
```bash
npm run validate
```

4. Push
```bash
git push origin {branch-name}
```

5. Create a pull request

#### Commit Message Convention

Follow Conventional Commits:

```
<type>(<scope>): <subject>

<body>

<footer>
```

- type: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`
- subject: Concise description (under 50 characters)
- body: Detailed description (when needed)

Example:
```
feat(domainFilter): uBlock format filter import feature

- Import from file
- Import from URL
- Drag and drop support
```

#### Branch Naming Convention

This project uses a simple branch workflow aligned with the versioning policy in `CHANGELOG.md` (v6.even.x = bug fixes only, v6.odd.x = new features).

- `main` ― The next development line (6.11 series).
- `support/6.10` ― The stable line. Accepts bug fixes and security fixes only.
- `feature/<name>` ― New feature branches. Example: `feature/ai-provider-improvements`
- `fix/<name>` ― Regular bug fix branches. Example: `fix/notification-crash`
- `hotfix/<name>` ― Urgent bug fix branches. Example: `hotfix/critical-security-patch`
- `docs/<name>` ― Documentation update branches. Example: `docs/api-guide`
- `refactor/<name>` ― Refactoring branches. Example: `refactor/extractor-cleanup`

Develop new features in `feature/` branches and merge them into `main` when ready for release. The v6.even.x line is bug fixes only, and fixes reach `support/6.10` by cherry-pick from `main`. Use the appropriate Conventional Commits type for each branch type.

### Code Review Checklist

When reviewing code, check for:

- [ ] Tests pass (`npm run validate`)
- [ ] New code includes tests
- [ ] Security review completed (CSP, input validation, no sensitive data exposure)
- [ ] i18n is properly implemented
- [ ] Accessibility requirements are met
- [ ] Mobile memory/performance impact has been evaluated
- [ ] Offline/slow-network behavior has been verified
- [ ] Documentation is updated

### Bug Reports and Feature Requests

Use GitHub Issues for bug reports and feature requests.

Include for bug reports:
- Steps to reproduce
- Expected behavior
- Actual behavior
- Screenshots (if possible)
- Environment details (browser version, etc.)

### Release Process

When creating a GitHub Release, use the corresponding section in `CHANGELOG.md` as the release notes and include the Yasumaro brand notice from `docs/RELEASE_POLICY.md` at the top.

The Rust CLI (`cli/`) is not published to crates.io during Beta (`publish = false` in `cli/Cargo.toml`). Still keep `cli/Cargo.toml` and `cli/Cargo.lock` in sync with `package.json` (`node scripts/sync-version.mjs` syncs both; only the version-badge fallback in `docs/index.html` is a manual edit). To re-enable publishing, remove `publish = false` and restore the `release.yml` step that runs `scripts/publish/cargo.mjs` (it uses the `CARGO_REGISTRY_TOKEN` repository secret).

Store uploads to Chrome Web Store, Edge Add-ons, and Firefox Add-ons (AMO) happen only for stable-line updates. As of 2027-01-01 the latest stable line is `v6.10` (latest release `v6.10.0`); until the release owner explicitly instructs otherwise, do not upload to any of the three stores. `release.yml` uploads to stores only on stable-line (even minor) tag pushes and skips store uploads on development-line (odd minor, e.g. `6.11.x`) tag pushes. See [docs/RELEASE_POLICY.md](docs/RELEASE_POLICY.md) for details.

Store uploads run through three independent channels (CWS / Edge Add-ons / AMO), and re-running a failed release assumes each channel is idempotent. CWS treats a same-version re-upload as success (`scripts/publish/cws.mjs`), but **AMO rejects a same-version re-submission with `Conflict`, so re-running the release job leaves the AMO step red** (harmless in practice: the original submission is already under review). The Edge Add-ons publish step can fail with `InProgressSubmission` while the store still processes another submission (the script retries up to 3 times, 60 s apart). The zip upload itself has already succeeded and the draft is on Partner Center, so per the policy set on 2026-11-29, do not re-run in that case: **publish the pending version manually from Edge Partner Center later.** For stopping a release and shipping a hotfix after a serious defect is found, see [docs/HOTFIX_ROLLBACK_RUNBOOK.md](docs/HOTFIX_ROLLBACK_RUNBOOK.md) (Japanese).

For releases containing dependency updates, refresh the figures in `docs/DEPENDINGS.md` with `npm run generate:dependings` beforehand and confirm `npm run check:dependings` (or `npm run release:check -- --category=dependings`) passes. The `- 最終確認日:` (final check date) line is preserved by the generator; advance it to today with `npm run generate:dependings -- --confirm-date` only after an actual review. Update the §5 verdict and §6 acceptance records by hand.