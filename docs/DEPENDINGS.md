# 依存ライブラリ管理状況（DEPENDINGS）

依存パッケージの棚卸し、ライセンスポリシーとの照合結果、アップデート確認の仕組みと最終確認日、現在の運用方針をまとめた文書。

- 最終確認日: 2026-12-31（web-ext を廃止して publish-browser-extension へ置換し、htmlparser2 12 / semver 7 の override を追加。npm audit は prod / フル監査とも 0 件。監査スコープは §3 の二層化定義に従う）
- 対象: `package.json` の `dependencies` / `devDependencies` / `overrides`、および lockfile 上の推移依存

## 1. 依存の全体像

- ランタイム依存（配布物に同梱）: 1 件のみ。いずれも SQLite WASM 関連
- 開発依存: 29 件。ビルド・テスト・静的解析ツールチェーンで、配布物には含まれない
- lockfile 上のパッケージ総数: 734（うち `node_modules` に実インストールされてライセンス走査の対象になるのは 549）
- 動作環境: Node.js >= 24、npm >= 10（`engines` フィールド）

### ランタイム依存

| パッケージ | 要求バージョン | インストール済み | ライセンス | 用途 |
|---|---|---|---|---|
| `@subframe7536/sqlite-wasm` | ~1.4.1 | 1.4.1 | MIT | SQLite 本体。OPFS / IndexedDB VFS + FTS5 全文検索 |

### 開発依存の主要グループ

| グループ | パッケージ（インストール済みバージョン） |
|---|---|
| ビルド | `wxt` (0.21.5), `vite` (8.4.6), `esbuild` (0.28.2), `typescript` (7.1.2) |
| テスト | `vitest` (5.1.2), `@playwright/test` (1.66.1), `happy-dom` (21.0.4), `jsdom` (31.3.0), `@stryker-mutator/core` / `vitest-runner` (10.2.0), `better-sqlite3` (13.2.0) |
| 静的解析 | `oxlint` (1.99.0), `eslint` (10.17.0), `knip` (6.58.0) |
| コンプライアンス | `license-checker` (25.0.1), `@cyclonedx/cyclonedx-npm` (7.0.1) |

### overrides（ピン留め）

互換性・セキュリティ上の理由で 10 件を `overrides` に固定している。

- `adm-zip`: ^0.6.1
- `minimatch@>=10 <12`: ^11.0.25（10.x と 11.x を修正版 11 系へ寄せる。3.x は対象外）
- `qs`: ^6.16.1（typed-rest-client が 6.15.1 に厳密固定しているため）
- `css-what@8`: ^8.1.0（wxt の linkedom 経由の css-select 7 が使う 8 系を修正版へ固定）
- `domutils@4`: ^4.1.0（同上。htmlparser2 12 / css-select 7 経由の 4 系を修正版へ固定）
- `htmlparser2`: 12.0.0（linkedom の ^10.1.0 を domutils 4 / css-what 8 を使う 12 系へ寄せ、domutils 3 系の検出を解消）
- `semver`: ^7.8.6（license-checker 配下の 5.7.2 を 7 系へ寄せ、ReDoS 検出 GHSA-rfgr-cjwv-66j6 を解消）
- `shell-quote`: >=1.10.0
- `tmp`: >=0.2.6
- `uuid`: ^11.1.1

`overrides.htmlparser2` は 2026-12-19 に不要と確認して削除したが、2026-12-31 に linkedom の domutils 3 系を解消するため 12.0.0 で再導入した（検証用の `npm run check-htmlparser2` スクリプトは残置。同スクリプトはテスト互換のみを判定するため、domutils 3 系の検出が戻ることを理由に override は解除しない）。

### 自前 Rust / WASM

`public/wasm/` の `pii_sanitizer` / `tag_cooccur` / `textrank` は npm 依存ではなく、`wasm/` 配下の自前クレートを `npm run build:wasm`（wasm-pack）でビルドした成果物。ライセンスは本プロジェクトの MIT に従う。

- 2026-12-19 (PBI 2026-12-19-02): 5 クレートの `Cargo.lock` を patch 更新し (`wasm-bindgen` 0.2.130、`serde` 1.0.230、`rustc-hash` 2.1.5、`syn` 3.0.10、`bumpalo` 3.20.4、`once_cell` 除去)、Rust 1.98.1 / wasm-pack 0.15.0 で成果物を再ビルドした。出荷 WASM サイズは pii-sanitizer 58,423B / textrank 37,469B / tag-cooccur 80,098B / sentence-dedup (STAGED) 27,682B で全て `maxBytes` 内。`cli/Cargo.lock` は別クレートのため別途。

## 2. ライセンスポリシーとの照合

- 本プロジェクトのライセンス: MIT（`LICENSE.md`）
- ポリシーの実装: `scripts/check-licenses.mjs`（`npm run check-licenses`）
  - 許容ライセンス: MIT, ISC, BSD, Apache-2.0, CC0 / CC-BY, WTFPL, Unlicense, MPL-2.0, BlueOak-1.0.0, 0BSD, Python-2.0, MIT-0 など
  - 禁止ライセンス: GPL, AGPL, LGPL, SSPL, OSL, EUPL, NPL, Commons Clause。ただし `(MIT OR GPL-3.0-or-later)` のように許容側を選択できるデュアルライセンスは例外
  - ライセンス不明（UNKNOWN）は警告のみで失敗にはしない

### 照合結果（2026-12-31 実測）

- `npm run check-licenses` → 549 パッケージ、違反 0 件で PASS（2026-12-31 に再実行）
- ランタイム依存 1 件は MIT であり、配布物への同梱にライセンス上の問題はない

## 3. アップデート確認の仕組みと最終確認日

| 確認経路 | 内容 | 実行タイミング | 最終確認日 |
|---|---|---|---|
| `npm run release:check:deps` | 二層判定。prod スコープ（`--omit=dev`、配布物に混入しうる範囲）の critical / high は失敗。dev-only（フル監査にのみ現れる）は §6 の到達可能性メモがあれば警告（通過）、なければ失敗 + `npm outdated` による重大パッケージのメジャードリフト警告（warn のみ）+ ライセンス検査 + 実インストールと lockfile の一致検査 | リリース時（`release:check`） | 2026-12-19（prod / dev-only high 0 件、PASS） |
| `npm run check:deps:audit-warn`（`validate` に組込） | 上と同じ二層分類を fail→warn に読み替えて常時 exit 0 で報告。日常ゲートでの早期認知用。ネットワーク到達不能時も警告のみ | `npm run validate` の一部として毎回 | 2026-10-25（導入） |
| `npm run check:dependings`（`release:check --category=dependings` に組込） | 本書 §1 の数値（ランタイム表・主要群表・件数・`THIRD_PARTY_NOTICES.md` 件数・最終確認日）と `package.json` / `package-lock.json` の突合。不一致は FAIL。数値の再生成は `npm run generate:dependings` | リリース時（`release:check`） | 2026-12-19（更新） |
| CI（`.github/workflows/ci.yml`） | `npm audit --audit-level=high --omit=dev`（= prod スコープ。release gate の prod 層と同義）、`npm run check-licenses`、SBOM 生成とアーティファクト保存 | `package.json` / `package-lock.json` 等の変更を含む PR・push | 常時 |
| `.github/workflows/security-audit.yml` | フル `npm audit`（devDependencies 含む、high 以上で失敗） | 毎週月曜 03:00 UTC + 手動起動 | 定期 |

### 直近の依存更新（2026-12-31・Dependabot 残件の解消）

- 対象: Dependabot #36（css-what）、#40 #43 #44（domutils）と、同じ web-ext → addons-linter → cheerio 経由の parse5 / htmlparser2 / linkedom / cheerio 系検出。npm audit のベースラインは 14 件（high 12 / moderate 2）、変更後は 0 件（prod スコープも 0 件）
- 変更: `web-ext@10.10.0` を devDependencies から削除し、AMO 提出を `publish-browser-extension@6.2.0`（WXT の既存依存を直接 devDependency 化）の `publish-extension` に置換。`scripts/publish/amo-submit.mjs` は firefox zip / sources zip / extension ID を渡す形に更新し、資格情報の環境変数を `FIREFOX_JWT_ISSUER` / `FIREFOX_JWT_SECRET` へ変更。`overrides.htmlparser2` 12.0.0 で linkedom の htmlparser2 10 系を 12.0.0 に統一し、domutils 4.1.2 / css-what 8.1.0 に収束。`overrides.semver` ^7.8.6 で license-checker 配下の semver 5.7.2 を解消
- 検証: `npm ci`、`npm audit`（prod / フルとも 0 件）、`npm run check-licenses`（549 packages PASS）、`npm run check:deps:audit-warn`（critical/high 0 件）、`npx vitest run scripts/__tests__/publish-stores.test.ts`（54 件 PASS）、`OW_E2E_PROBE=0 npx wxt build -b firefox` の出力 SHA-256 が変更前と完全一致（linkedom / htmlparser2 のビルド時挙動に差なし）。lockfile 総数 979→734、THIRD_PARTY_NOTICES は 549 パッケージで再生成
- 付随影響: `web-ext` は WXT の optional peer であり `npm run dev` の既定ランナーだったため、削除後はブラウザが自動起動せず `ManualRunner` が `dist/chromium-mv3-dev` を手動で読み込むよう案内する（開発手順は `CONTRIBUTING.md` に追記）
- 不採用: cheerio 1.2.0 配下の domutils / css-what を 4 / 8 系へ上げる override は `web-ext lint` が `adapter.isTag is not a function` で失敗する（cheerio-select 2.1.0 が domutils 3 の API に依存）ため継続不可。代わりに web-ext 依存自体を削除した。手動の `npx web-ext lint` は lockfile 外のオンデマンド実行に限定し、出荷物とインストール依存には含めない

### 直近の依存更新（2026-12-19）

- 反映済み（本書 §1 の数値に反映）: 開発依存 18 件を最新化。`typescript` 7.0.2→7.1.2、`vite` 8.3.8→8.4.4、`vitest` / `@vitest/coverage-v8` 5.1.1→5.1.2、`@playwright/test` 1.65.1→1.66.1、`jsdom` 31.0.1→31.3.0、`@stryker-mutator/core` / `vitest-runner` 10.1.1→10.2.0、`eslint` 10.15.0→10.17.0、`oxlint` 1.94.0→1.98.0、`oxc-parser` 0.156.0→0.163.0（exact pin）、`knip` 6.47.0→6.56.2、`@axe-core/playwright` 4.14.0→4.14.1、`@types/chrome` 0.3.7→0.3.10、`@types/node` 26.6.6→26.6.12、`web-ext` 10.8.0→10.10.0、`@peculiar/webcrypto` 1.7.2→2.0.0（メジャー）、`puppeteer-core` 25.18.1→26.3.0（メジャー）
- 保留の解除: `@peculiar/webcrypto` 2.0.0 は crypto を含む全テストと型チェックの実測が通ったため適用した（ESM-only 化、peer の webcrypto-core 2 系への追随。ライセンス適合・ESM 環境で問題なし）
- メジャー・注目点: `puppeteer-core` 26 は `installExtension()` の戻り値が Extension オブジェクトに変わったが、GA smoke の呼び出しは戻り値未使用。実 Firefox での `npm run smoke:ga` を次回リリース前に確認する。`@playwright/test` 1.66 はブラウザが Chromium 161 / Firefox 162 系へ上がるため、ローカルと CI でブラウザの再取得が必要。`oxc-parser` 0.163 と `knip` 6.56 の組み合わせで lockfile に knip 用の入れ子コピー（0.162.0）ができる
- `@types/node` の基準: `engines` と CI の最小サポート Node 26 に合わせ、26 系 (^26.6.12) を使う。型検査を実ランタイムの範囲に揃える。
- 同日追加: `overrides.htmlparser2` を削除（`npm run check-htmlparser2` で不要と確認。htmlparser2 は 12.0.0 → 10.1.0 に戻る）。検証スクリプトの早期 exit で `finally` が走らずバックアップを残す不具合も修正し、`.github/dependabot.yml` に npm の週次監視（minor/patch はグループ化）を追加。lockfile 総数 979→982
- 同日追加 (旧 DB サンセット): PBI 2026-09-05-32 で `wa-sqlite` 依存と旧 OPFS/IDB 移行コードを削除し、旧「データベース移行」診断セクションと i18n・status extras も撤去。runtime 依存 2→1 件、lockfile 981、notices 765 パッケージ、`LICENSE_CORRECTIONS` は空になった
- 検証: `npm run validate`、`npm run build`、`npm run check-licenses`、`npm run release:check:deps`、PR の CI 3 シャード E2E。`npm audit` は prod 0 / dev-only moderate 17（high・critical 0）
- 履歴として残す: 2026-11-26 時点の記録は以下に据え置く

### 直近の依存更新（2026-11-26）

- 反映済み（本書 §1 の数値に反映）: `typescript` ^7.0.2（oxlint 化で `@typescript-eslint/*` 撤去）、`@subframe7536/sqlite-wasm` ~1.4.1、`happy-dom` 21.0.4、`eslint` 10.15.0、`@stryker-mutator/*` 10.1.1、`vite` 8.3.8、`vitest` 5.1.1 / `@vitest/coverage-v8` 5.1.1、`jsdom` 31.0.1、`@playwright/test` 1.65.1
- 意図的に未反映の残り 1 件: `@peculiar/webcrypto` 2.0.0（§5 参照）
- 履歴として残す: 2026-11-08 時点の記録は以下に据え置く

### 直近の依存更新（2026-11-08）

- 反映: `eslint` 10.9→10.14、`@typescript-eslint/*` 8.67→8.72.1、`wxt` 0.21.4→0.21.5、`vite` 8.2→8.3.6、`vitest` 5.0.3→5.1.0（`@vitest/coverage-v8` とlockstepで同時更新）、`@playwright/test` 1.62→1.65、`@types/node` 26.2→26.6、`jsdom` 30.1→31.0（メジャー更新。フルスイート18579件緑・型・lint・ライセンス・ビルド緑で回帰なし）
- 意図的に未反映の残り 1 件と理由（2026-09-26 から変更なし）

- 更新を検出: 12 件。うち 11 件は同日中に反映済み（`@types/chrome`, `@types/node`, `@typescript-eslint/*`, `@vitest/coverage-v8`, `eslint`, `happy-dom`, `jsdom`, `knip`, `vite`, `vitest`）
- `vitest` と `@vitest/coverage-v8` は互いに厳密な peer pin（`vitest@5.0.2` ⇔ `@vitest/coverage-v8@5.0.2`）を持つため、必ず同時に更新する
- 意図的に未反映の残り 1 件と理由

| パッケージ | 現在 → 最新 | 未反映の理由 |
|---|---|---|
| `typescript` | 6.0.3 → 7.0.2 | メジャー更新。test プロジェクトの型チェックに大規模な修正が必要（移行判断待ち） |

- 脆弱性: critical / high 0 件。moderate 2 件（開発ツールチェーンの推移依存 `qs`。ランタイム監査 `--omit=dev` の対象外）

### 既知の限界

- release gate の outdated チェックは current と wanted（要求範囲内の最新）を比較するため、範囲外メジャーは警告対象にならない。範囲外メジャーの把握は `npm outdated` の手動確認に依存する
- メジャードリフト警告の監視対象（`CRITICAL_PACKAGES`）: `wxt`, `@subframe7536/sqlite-wasm`, `vitest`, `@playwright/test`, `typescript`, `vite`, `eslint`

### 依存の実質的な更新

- ランタイム依存は 2026-06-09（`wa-sqlite`）、2026-06-17（`@subframe7536/sqlite-wasm`）に導入。2026-12-19 の旧 wa-sqlite サンセット (PBI 2026-09-05-32) で `wa-sqlite` を削除し、現行は `@subframe7536/sqlite-wasm` ~1.4.1 のみ
- 開発依存の構成変更は 2026-07-24（未使用依存と Svelte ツールチェーンの削除）以降、oxlint 移行と TypeScript 7 移行（`@typescript-eslint/*` 撤去、`oxc-parser` 追加等）を反映済み
- 2026-09-26: 範囲内の minor / patch 更新 9 件を lockfile に反映（vitest ペアは要求範囲を ^5.0.2 に更新）。反映後、`npm run validate` と `npm run release:check:deps` が PASS
- 2026-12-19: 開発依存 18 件（minor / patch 16 と exact pin の oxc-parser、メジャー 2 件の @peculiar/webcrypto 2.0.0 / puppeteer-core 26.3.0）を lockfile に反映。lockfile 総数は 938→979、ライセンス走査対象は 756→766（knip の oxc-parser 入れ子と webcrypto の peer 群が主因）。全テスト・型・lint・ライセンス・ビルド・E2E の実測後に適用
- 実効バージョンは lockfile で固定し、`npm ci` で再現する。lockfile と実インストールの不一致は release gate が失敗させる

## 4. 現在の扱い

- ランタイム依存は配布物に同梱される。Firefox ビルドでは現行 `@subframe7536/sqlite-wasm` の資産 `wasm/wa-sqlite-async.wasm` を同一オリジンからロードする
- `THIRD_PARTY_NOTICES.md`: `npm run generate-notices` で手動生成する。CI での自動検証は生成結果が macOS / Linux で差異を出すため 2026-07-19 に削除済み。最終生成は 2026-12-31（549 パッケージ分）で、現在の 549 パッケージと一致
- `sbom.json`: CycloneDX 形式。`.gitignore` 対象でコミットしない。CI が生成し、90 日間アーティファクトとして保管する
- 更新運用: lockfile を事実源とし、バージョン範囲内の更新は lockfile の更新で取り込む。脆弱性は CI（prod スコープ）+ 日常 gate（`validate` 内 audit warn）+ 週次監査（フル）+ リリースゲート（二層判定）+ 文書鮮度検査（`check:dependings`）の 5 層で検出する。各層のスコープ定義は §3 の表を正とし、CI と release で「監査」の意味がずれないようにする。文書数値の更新は `npm run generate:dependings` で行い、§5 の判定文と §6 の受容記録は手書きのままとする

## 5. 判定と注意点

- 判定: ライセンスポリシー上の問題なし。全 549 パッケージが許容ライセンスに適合（2026-12-31 実測）。prod スコープ・フル監査とも脆弱性は 0 件（critical / high / moderate とも 0、`npm audit` 実測）
- `THIRD_PARTY_NOTICES.md` は 2026-12-31 に 549 パッケージ分で再生成済みで、lockfile 由来の件数と一致している
- 未反映の更新は 0 件。`@peculiar/webcrypto` 2.0.0 は 2026-12-19 に crypto テスト群の再実測を経て適用し保留を解除した。`typescript` 7 は移行完了済み（`typescript` ^7.1.2、oxlint 化で `@typescript-eslint/*` 撤去）

## 6. リスク受容記録

修正版が存在しない脆弱性は「直す」のではなく「評価して受容する」。以降の受容は 6.2 の様式で記録する。

### 6.1 node-forge RSA 署名検証バイパス（2026-10-25 受容）

- 対象: GHSA-86w9-cpqp-85rv（CVSS 7.5）。node-forge@1.4.0 の RSA PKCS#1 v1.5 検証不備
- 経路: node-forge@1.4.0 ← @devicefarmer/adbkit@3.3.9 ← web-ext@10.8.0 ← wxt@0.21.4（全て devDependencies）
- 到達不能の根拠:
  - 出荷物（dist / ストア zip）に devDependencies は同梱されない。本番依存の監査は 0 件
  - 当拡張は Android で動作しない（wxt.config.ts に明記）。`web-ext run` の Android 経路は未使用
  - node-forge が実行されるのは adbkit の ADB 認証路のみで、通常の build では発火しない
- 受容内容: `release:check:deps` の HIGH 4 件（同一原因の重複検出）を既知・受容として出荷を継続する
- 解消: node-forge 1.4.4 で GHSA-86w9-cpqp-85rv の検出が消滅（2026-12-13 に `npm audit` フル監査で HIGH 0 件を確認、node-forge 自体の検出なし）。本受容は終了し、今後の検出は新規として扱う
- 期限・再評価トリガー: wxt / web-ext の次回更新時、または node-forge に修正版・後継が出た時。月次トリアージで確認する
- 記録日: 2026-10-25（受容）、2026-12-13（解消確認）

### 6.2 受容書ひな形

ゲートは本文中に GHSA / CVE 識別子（アドバイザリ URL 由来、表記揺れ吸収のため大文字照合）が存在するかでメモ有無を判定する。識別子がない検出はパッケージ名で照合する。ひな形の各項目を埋め、識別子行を必ず残すこと。

- 対象（CVE / GHSA・CVSS）:
- 経路（バージョン付きチェーン・dev / prod の別）:
- 到達不能の根拠（出荷物混入の有無・未使用機能の裏付け・発火条件）:
- 受容内容（何を・どこまで許容するか）:
- 期限・再評価トリガー:
- 記録日:
- 承認（リリース責任者）:

### 6.3 parse5 低サロゲート処理による DoS（2026-12-22 受容）

- 対象（CVE / GHSA・CVSS）: GHSA-WP8C-JM64-5G84（CVSS v4 8.7、CWE-248）。`parse5` の `Preprocessor#_processSurrogate` が、連続する低サロゲート 2 つ（例 U+DC00 U+DC00）を範囲外コードポイントとして解釈し、`RangeError` を未捕捉で投げる。影響範囲は parse5 7.0.0 以上 8.1.1 未満で、修正は 8.1.1。同一原因で `parse5-htmlparser2-tree-adapter`、`parse5-parser-stream`、`cheerio`、`addons-linter`、`web-ext` が HIGH として連鎖検出される（フル監査の HIGH 6 件）
- 経路（バージョン付きチェーン・dev / prod の別）: parse5@7.3.0 ← cheerio@1.2.0（および parse5-htmlparser2-tree-adapter@7.1.0、parse5-parser-stream@7.1.2）← addons-linter@10.17.0 ← web-ext@10.10.0（全て devDependencies）。`npm audit --omit=dev` は 0 件
- 到達不能の根拠（出荷物混入の有無・未使用機能の裏付け・発火条件）:
  - 出荷物（dist / ストア zip）に devDependencies は同梱されない
  - web-ext は `scripts/publish/amo-submit.mjs` の AMO 署名提出でのみ使われ、addons-linter が検査するのは自前でビルドした拡張の zip だけ。信頼できない HTML を渡す経路はない
  - 発火には不正なサロゲート列を含む HTML の解析が必要で、解析対象が自リポジトリ由来の固定成果物であるため攻撃者が入力を差し込めない。起きうる最悪の結果は lint プロセスの異常終了で、出荷物への影響はない
  - 実行環境は開発者のローカルと GitHub Actions のリリース job に限られ、拡張の実行時には存在しない
- 受容内容（何を・どこまで許容するか）: フル監査の dev-only HIGH（上記 GHSA-WP8C-JM64-5G84 の連鎖 6 件: parse5、parse5-htmlparser2-tree-adapter、parse5-parser-stream、cheerio、addons-linter、web-ext）を既知・受容として出荷を継続する。lint に信頼しない HTML を渡す運用は行わない
- 期限・再評価トリガー: web-ext が parse5 8.1.1 以上を含む addons-linter へ更新された時、または lint 対象に外部由来の HTML を加える時。月次トリアージで確認する
- 記録日: 2026-12-22
- 承認（リリース責任者）: 2026-12-22 のオーナー判断（到達性確認の上で受容記録を登録）
- 解消（2026-12-31）: web-ext 廃止により parse5 7.3.0 / cheerio 1.2.0 / addons-linter 10.17.0 の経路が lockfile から消滅。`npm audit` の parse5 検出は 0 件

### 6.4 HTML / DOM 解析系・node-forge の dev 依存 HIGH（2026-12-31 受容）

- 対象（CVE / GHSA・CVSS）: フル監査の HIGH 5 件（cheerio-select、css-select、domutils、linkedom、node-forge）。識別子は次のとおり
  - domutils（<=4.0.2。cheerio-select / css-select / linkedom への連鎖の原因）: GHSA-42H4-GPJH-8XHF（`removeSubsets()` の CPU 過大消費）、GHSA-67QX-9G9R-35QR（`getFeed()` で入れ子の feed item がメディアを増殖）。ほか moderate の GHSA-QX47-VPJG-465W、GHSA-F3VC-4W2G-4762、GHSA-5PWF-QWQ7-CWXJ、GHSA-PVQX-4GHW-X6GP
  - cheerio-select、css-select、linkedom: 上記 domutils と css-what の moderate 検出に由来する連鎖検出で、固有の識別子はない
  - node-forge（<=1.4.6）: GHSA-Q5XR-2C22-5QFR、GHSA-WH4R-FJR5-FJ52、GHSA-7V6X-962F-PQ9P、GHSA-9QHM-WQ3J-J774、GHSA-6JP5-WPXX-G65C、GHSA-54MV-5QQW-JJMG（証明書検証・TLS・DoS 系。修正は 1.5.0）
- 経路（バージョン付きチェーン・dev / prod の別）: 全て devDependencies
  - domutils / css-select / linkedom: wxt@0.21.5 ← linkedom@0.18.14 ← css-select@7.0.0 / domutils
  - cheerio-select / css-select / domutils: web-ext@10.10.0 ← addons-linter@10.17.0 ← cheerio@1.2.0 ← cheerio-select@2.1.0 ← css-select@5.2.2 ← domutils
  - node-forge@1.4.5: web-ext@10.10.0 ← @devicefarmer/adbkit@4.2.1、および jsdom@31.3.0 ← undici@8.14.1
  - `npm audit --omit=dev` は 0 件
- 到達不能の根拠（出荷物混入の有無・未使用機能の裏付け・発火条件）:
  - いずれも devDependencies で、出荷物（dist / ストア zip）に同梱されない。本番依存の監査は 0 件
  - wxt の linkedom はビルド時に自前の HTML エントリを解析するだけ、web-ext / addons-linter / cheerio は自前でビルドした拡張の検査と AMO 提出だけ、jsdom は単体テストの DOM 実装だけに使われる。いずれも信頼できない入力を渡す経路がない
  - 当拡張は Android で動作せず、adbkit の ADB 認証路は未使用。node-forge の TLS・証明書検証機能を呼ぶ処理は当リポジトリにない
  - 発火には深く入れ子になった DOM や細工した証明書が必要で、入力が自リポジトリ由来の固定成果物であるため攻撃者が差し込めない。起きうる最悪の結果は開発者ローカルまたは CI job の異常終了・遅延で、出荷物への影響はない
- 受容内容（何を・どこまで許容するか）: 上記 5 件の dev-only HIGH を既知・受容として v6.10.0 の出荷を継続する。lint・ビルド・テストに信頼しない HTML や証明書を渡す運用は行わない
- 期限・再評価トリガー: v6.10.0 リリース後の最初の月次トリアージ。wxt / web-ext / jsdom の更新で修正版を含む domutils・node-forge 1.5.0 以上が入った時
- 記録日: 2026-12-31
- 承認（リリース責任者）: オーナー判断（dev 依存の警告は受容リスクとして記録する方針）
- 解消（2026-12-31）: web-ext 廃止と `overrides.htmlparser2` 12.0.0 により domutils 3 系 / cheerio / linkedom / node-forge の経路が lockfile から消滅。`npm audit` は 0 件

### 6.5 css-what 6 系・domutils 3 系の dev 依存 moderate（2026-12-31 受容）

- 対象（CVE / GHSA・CVSS）: Dependabot alert #36（css-what、修正は 8.1.0）と #40 #43 #44（domutils、修正は 4.1.0。識別子は §6.4 の GHSA-42H4-GPJH-8XHF、GHSA-67QX-9G9R-35QR ほか）。同日に minimatch #62 #61 #50 #33 #28 #16（11.0.25 / 10.2.6 から 11.0.31 へ）、qs #4 #1（6.17.2）、linkedom 経由の css-what 8.1.0 / domutils 4.1.2 は `overrides` で解消済み
- 経路（バージョン付きチェーン・dev / prod の別）: css-what@6.2.2 / domutils@3.2.2 ← css-select@5.2.2 / cheerio@1.2.0 / htmlparser2@10.1.0 ← addons-linter@10.17.0 ← web-ext@10.10.0、および domutils@3.2.2 ← htmlparser2@10.1.0 ← linkedom@0.18.15 ← wxt@0.21.5（全て devDependencies）。`npm audit --omit=dev` は 0 件
- 到達不能の根拠（出荷物混入の有無・未使用機能の裏付け・発火条件）:
  - devDependencies で出荷物に同梱されない
  - 6 系を 8 系へ、3 系を 4 系へ上げる override を試験したところ、`web-ext lint` が `adapter.isTag is not a function` で失敗した（cheerio 1.2.0 と cheerio-select 2.1.0 が domutils 3 / css-what 6 の API を前提とするため）。互換のある修正経路がない
  - web-ext lint が検査するのは自前でビルドした拡張だけで、信頼できない HTML を渡す経路はない
- 受容内容（何を・どこまで許容するか）: 上記 4 件を既知・受容として出荷を継続する。cheerio に信頼しない HTML を渡す運用は行わない
- 期限・再評価トリガー: cheerio / addons-linter が domutils 4 系・css-what 8 系へ更新された時。月次トリアージで確認する
- 記録日: 2026-12-31
- 承認（リリース責任者）: オーナー判断（dev 依存の警告は受容リスクとして記録する方針）
- 解消（2026-12-31）: web-ext 廃止（#36 / #40 / #43 / #44 の cheerio 経路を削除）と `overrides.htmlparser2` 12.0.0（linkedom 経路）で全 4 件が解消。`npm audit` は 0 件。受容は終了
