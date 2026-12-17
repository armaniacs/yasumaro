# PBI: エクスポート時暗号化の fail-closed 判定を単一述語へ集約する

## ユーザーストーリー
yasumaro の保守担当者として、「エクスポート時に暗号化する」という fail-closed 判定が 1 本の純粋な述語だけに存在してほしい、なぜなら同じ意味の `!== false` がエクスポート実行分岐 (`src/utils/settingsExportImportUiCore.ts:106`) と設定画面のチェックボックス表示 (`src/dashboard/masterPassword.ts:643`) に手書きで 2 回書かれており、片方だけを直す変更が「表示はオンなのに平文で書き出す」あるいはその逆を無検査で通してしまうから。

## 優先度
- RICE スコア: 10.00 (Reach 5 x Impact 2 x Confidence 1.0 / Effort 1)
  - Reach 5: エクスポート設定はマスターパスワード利用者の全員が通り、以後の保守でこのフラグに触る変更すべてに効く
  - Impact 2: PBI 2026-12-09-01 が塞いだ平文エクスポート事故クラスの再発防止を、2 箇所の手書き一致から 1 本の述語と pin に移す
  - Confidence 1.0: 2 箇所の行、既定値、HTML 属性、既存テストの pin 位置を実コードで確認済み
  - Effort 1: 述語 1 本 + 呼び出し 2 箇所 + pin 1 本 + 層リスト登録
- 実行順 NN01 (本ラウンド先頭)。依存なし
- 出所: [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) の「様子見から昇格」

## 背景 (2026-12-18 調査)
- 判定 1 (実行): `src/utils/settingsExportImportUiCore.ts:102-106`。102 行目が `const isMpEnabled = settings.mp_protection_enabled === true;`、106 行目が `const isMpEncryptOnExport = settings.mp_encrypt_on_export !== false;`。両者を使う分岐は 108 行目。106 行目の直前のコメントが PBI 2026-12-09-01 の fail-closed 意図 (未設定・破損値なら暗号化する) を記録している
- 判定 2 (表示): `src/dashboard/masterPassword.ts:643` の `this.dom.encryptOnExport.checked = settings[StorageKeys.MP_ENCRYPT_ON_EXPORT] !== false;`。同じ意味の比較が別ファイルに手書きされている
- 既定値: `src/utils/storage/defaults.ts:98` が `[StorageKeys.MP_ENCRYPT_ON_EXPORT]: true`
- HTML: `entrypoints/options/index.html:1841` の `<input type="checkbox" id="encryptOnExport" checked ...>` が `checked` 属性でも同じ既定を表現している。HTML は TS の定数を import できないため、この 1 点は不可避な二重管理として明示する
- 既存テスト: `src/dashboard/__tests__/encryptOnExport-wiring.test.ts:124` が `DEFAULT_SETTINGS` の true を、`:133` が表示の checked を別々に固定している。2 サイトを個別に pin しており、共有述語が存在しないことを検出できない。非 boolean の破損値を通すケースは現状ない
- 前例: `src/utils/storage/encryptionSessionCore.ts:209-212` の `isMasterPasswordEnabled()` は同種の導出関数だが、`chrome.storage.local` を読む async 関数であり、純粋述語の置き場所としてはそのまま流用できない (設計の参照のみ)
- 非対称は維持: `mp_protection_enabled === true` (102 行目) は未設定を「保護なし」に倒す fail-open で、暗号化フラグとは意図的に非対称。ここは変更対象外で、混同しない
- 別軸: `src/utils/storage/settingsClassification.ts:183` は同キーを `NON_RESTORABLE_SETTINGS_KEYS` (暗号化バックアップ復元の除外) に分類している。エクスポート時の暗号化判定とは別の軸であり、今回は触らない
- 依存: node-forge 関連は `docs/DEPENDINGS.md` §6.1 に記録済み (2026-12-13 に受容終了)。今回は依存を追加しない

## ビジネス価値
- 平文エクスポート事故クラスの再発防止が、2 箇所の手書き一致ではなく 1 本の述語と pin に依存するようになる
- 「false だけが平文を意味する」という判定の意味が 1 つの truth table として読めるようになり、次にこのフラグを触る人が表示側と実行側の両方を探さなくて済む
- 測定方法: 述語の `!== false` を `!== true` に変えると破損値系の pin が赤になること、2 ファイルのどちらかが述語を通らない形に戻すと SSOT pin が赤になること、`npm run validate` 緑

## BDD受け入れシナリオ

```gherkin
Scenario: 破損値は表示でも実行でも暗号化側に倒れる
  Given 保存値 mp_encrypt_on_export が boolean ではない ('false' 文字列 / null / 0 / {})
  And マスターパスワード保護が有効
  When 設定画面を開く
  Then チェックボックスはオンで表示される
  When エクスポートを実行する
  Then 暗号化エクスポート経路に入る (平文経路に入らない)

Scenario: false だけが平文を意味する
  Given 保存値 mp_encrypt_on_export が false
  And マスターパスワード保護が有効
  When 設定画面を開く
  Then チェックボックスはオフで表示される
  When エクスポートを実行する
  Then 平文エクスポート経路に入る

Scenario: 未設定は既定で暗号化される
  Given 保存値 mp_encrypt_on_export が存在しない
  And マスターパスワード保護が有効
  When 設定画面を開いてからエクスポートを実行する
  Then 表示はオンで、実行は暗号化エクスポート経路に入る
```

## 受け入れ基準
- [x] `src/utils/` 配下に純粋な述語 (`isEncryptOnExportEnabled` など) が 1 本だけ存在し、保存値の解釈 (`!== false`) がそこにのみ書かれている
- [x] `src/utils/settingsExportImportUiCore.ts` のエクスポート実行分岐がその述語を通る (106 行目相当のインライン比較が消えている)
- [x] `src/dashboard/masterPassword.ts:643` 相当の表示判定が同じ述語を通る (インライン比較が消えている)
- [x] 述語の truth table が pin テストで固定される: `false` のみ false を返し、`undefined` / `null` / `'false'` / `0` / `''` / `{}` / `[]` / `true` は true を返す
- [x] 表示と実行が同じ述語を通ることを 1 本のテストで示す (同じ入力表を表示経路と実行経路に適用し、結果が一致する)
- [x] `entrypoints/options/index.html:1841` の `checked` が `DEFAULT_SETTINGS` の値と同値であることを 1 点だけ固定し、それ以上の二重管理を増やしていない (テストかコメントのどちらか一方)
- [x] 新規ファイルを層宣言の SSOT に登録済み (`eslint/rules/utils-layer-boundary.mjs` のリストと `dev-docs/LAYERS.md` の分類表の両方、`npm run lint:layers-docs` 緑)
- [x] 挙動 byte-identical: 既存テストを無変更で緑に保ち、`npm run validate` 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし。保存値の解釈を 1 箇所に寄せるだけで、生成されるエクスポートファイルは変えない

### 統合テスト
- `src/dashboard/__tests__/encryptOnExport-wiring.test.ts` の既存 9 件を無変更で緑に保つ。特に `:187` の「未保存値 + 保護有効でエクスポートすると暗号化経路に入る」と `:208` の「オフでは平文で保存し API キーを含まない経路に入る」が parity の基準
- 新規の共有テスト: 同じ入力表 (`true` / `false` / 未設定 / 非 boolean) を表示経路 (`loadSettings`) と実行経路 (`handleExport`) に通し、両者の暗号化可否が一致することを 1 本で示す
- Red: 述語が無い状態では新規テストが import 解決で赤。述語を置いた直後も、呼び出し側を付け替えるまでは「両経路が同じ述語を通る」pin が赤のままであることを確認する

### 単体テスト
- truth table: `false` のみ false。`undefined` / `null` / `'false'` / `0` / `''` / `{}` / `[]` / `true` は true
- テスト名に意味を書く (`false だけが平文`)。将来 `!== true` へ書き換える変更が必ず落ちる形にする
- ソース走査 pin: 2 ファイルが述語を参照していること (または当該キーに対するインライン `!== false` が無いこと) を固定する

## 実装アプローチ
- **Outside-In**: 新規 pin (truth table + 両経路の共有 + SSOT) を先に書き、赤を確認してから述語を置く。呼び出し側の付け替えで Green にする
- **述語の形**: 保存値そのものを受け取る純粋関数 (例 `isEncryptOnExportEnabled(storedValue: unknown): boolean`) とし、引数型は `unknown` にする。`boolean` に絞ると破損値を型で表現できず、呼び出し側にキャストが生えて fail-closed の前提が型で嘘になる。ストレージ読み取りは各呼び出し側に残し、述語は解釈だけを持つ
- **SSOT pin**: 単体テストだけでは「片方だけ元に戻す」変更が緑のまま通るため、2 ファイルの参照をソース走査で 1 本固定する
- **parity**: 既存テストを 1 行も変えずに緑であることを挙動不変の証拠にする。期待値の書き換えが必要になった時点で挙動が変わっているため、手を止めて設計に戻る
- **HTML の 1 点固定**: `index.html:1841` の `checked` と `DEFAULT_SETTINGS` の同値をテストで固定するか、1841 行の近くに「値の SSOT は defaults.ts:98、ここは不可避な二重管理」とコメントする。どちらか一方だけ行い、両方はしない

## 見積もり
1 ストーリーポイント (台帳の確定値)

## 技術的考慮事項
- 依存関係: なし。本ラウンド先頭 (NN01) で単独実施可。他 PBI と触るファイルが重ならない
- 非機能要件: 権限・CSP・manifest の変更なし。外部通信の追加なし。暗号アルゴリズム・KDF・エンベロープ形式の変更なし
- privacy: エクスポート内容は変わらない (暗号化するか否かの判定だけを共有化)。API キー handling の変更なし
- 型: `Settings` 型は当該キーを `boolean` と宣言している (`src/utils/storage/types.ts:462`)。破損値は型の外から来るため、述語の引数は `unknown` にする
- 層: 述語は I/O を持たない純粋関数。`src/utils/storage/` の Layer 0 前例 (`apiKeyTransition.ts` / `apiKeyFields.ts`) に倣える。`Settings` 型を参照する場合も `import type` は層ゲートの対象外
- 失敗時表示: `masterPassword.ts:645-648` の catch は「表示を保持し、実行時に再読込する」設計を維持する。述語の導入でこの分岐の意味を変えない

## 実装者向け注記

### 着手前の確認コマンド
(行番号は 2026-12-18 時点。必ず実コードで再確認すること)
```bash
sed -n '100,110p' src/utils/settingsExportImportUiCore.ts
sed -n '636,652p' src/dashboard/masterPassword.ts
sed -n '94,102p' src/utils/storage/defaults.ts
sed -n '1838,1846p' entrypoints/options/index.html
sed -n '118,136p' src/dashboard/__tests__/encryptOnExport-wiring.test.ts
sed -n '203,213p' src/utils/storage/encryptionSessionCore.ts
grep -rn "MP_ENCRYPT_ON_EXPORT\|mp_encrypt_on_export" src entrypoints --include="*.ts" --include="*.html"
sed -n '30,90p' eslint/rules/utils-layer-boundary.mjs
npm run lint:layers-docs
```

`grep` の結果が上の 7 行 (defaults / types 2 行 / settingsClassification / masterPassword 2 行 / UiCore / 既存テスト) より増えていたら、既に別の呼び出し元がある。述語の適用範囲を広げるか、増えた行が判定の複製かを 1 行ずつ判断する。

### 実装手順
1. 上のコマンドで 2 箇所の判定と既定値・HTML 属性を確認する
2. `src/utils/storage/` に純粋述語を新設する。`Settings` を引かず、保存値だけを受ける
3. 述語の truth table テストを書き、Red を確認する。実装して Green にする
4. 2 ファイルが述語を参照していることを固定する SSOT pin を書き、Red (現状はインライン比較) を確認する
5. `settingsExportImportUiCore.ts` と `masterPassword.ts` を述語経由に付け替えて Green にする
6. 同じ入力表を両経路に通す共有テストを追加する
7. 新規ファイルを `eslint/rules/utils-layer-boundary.mjs` のリストと `dev-docs/LAYERS.md` の分類表に登録し、`npm run lint:layers-docs` を緑にする
8. `npm run validate` 全緑。既存テストの差分が 0 行であることを確認する

### 落とし穴
- **`!== false` を `!== true` に書き換えない**: 既定オン・破損値オンという fail-closed の意味が反転する。truth table の pin がこれを検出できる形にする
- **HTML を SSOT にしない**: `checked` は初期描画用の複製。値の SSOT は `defaults.ts:98`。二重管理をこれ以上増やさない
- **`mp_protection_enabled` と混ぜない**: あちらは `=== true` の fail-open で意図的に非対称。述語を 1 本に統合しない
- **キャストで型を黙らせない**: 述語の引数を `boolean` にするとテストが `as unknown as Settings` だらけになる。`unknown` で受ける
- **既存テストの期待値を書き換えない**: 書き換えが必要なら挙動が変わっている。parity が崩れた合図として扱う
- **層リスト登録を忘れない**: 新規ファイルは未登録だと逆辺検査しか効かず、`lint:layers-docs` の双方向照合で drift になる

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする
- [x] カバレッジ: 既存を維持 (述語は truth table で全分岐)
- [x] コードレビュー完了
- [x] ドキュメント更新: `dev-docs/LAYERS.md` の分類表 (新規ファイル登録)、必要なら CHANGELOG [Unreleased]。`node scripts/check-docs-chars.mjs` 0 違反
- [x] `npm run validate` 緑 + `npm run lint:layers-docs` 緑
