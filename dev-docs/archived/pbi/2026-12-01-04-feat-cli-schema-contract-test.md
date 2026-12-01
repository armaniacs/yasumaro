# PBI: 拡張機能の DB スキーマと CLI の契約テスト

## ユーザーストーリー
CLI の利用者として、拡張機能を更新してエクスポートした `.db` でも CLI がそのまま読めてほしい、なぜなら拡張機能側のスキーマ変更に CLI が黙って追従できず壊れるリスクが現状放置されているから

## ビジネス価値
- エクスポート `.db` を公開インターフェースとして扱い、スキーマのずれを CI で検出する
- 測定: schema.ts に列を追加・改名した変更で、CI が赤になる (片側だけの更新を検出)

## BDD受け入れシナリオ

```gherkin
Scenario: 最新スキーマの db を CLI が読める
  Given 拡張機能の現行スキーマとマイグレーションで作られた db がある
  When  CLI で search・list・show・stats・export を実行する
  Then  全て終了コード 0 で期待どおりの結果を返す

Scenario: スキーマ定義の片側更新を検出する
  Given 拡張機能側の schema.ts だけが変更され、CLI 用のスキーマ fixture が古いままである
  When  テストを実行する
  Then  fixture が古いことを示して失敗する
  And   fixture の再生成コマンドがメッセージに出る

Scenario: 列が欠けた db は明示的に失敗する
  Given CLI が必要とする列が無い db がある
  When  CLI で list を実行する
  Then  終了コード 1 で、欠けている列名を含むエラーを出す
```

## 受け入れ基準
- [x] `src/offscreen/schema.ts` (+ 必要な migration) から `cli/tests/fixtures/schema.sql` を生成するスクリプトがある
- [x] vitest で「生成結果 == コミット済み fixture」を検査 (drift 検出)
- [x] `cli/tests/e2e.rs` の手書き CREATE TABLE を廃し、fixture の schema.sql を読む
- [x] CLI が使う列の一覧が schema.ts の `COLUMN_NAMES` の部分集合であることを検査
- [x] 列欠落時のエラーが列名を含む (現状確認のうえ、なければ実装)

## テスト戦略（t_wadaスタイル）

### E2Eテスト
- fixture schema で作った db に対し、全サブコマンドを `cli/tests/e2e.rs` で実行

### 統合テスト
- vitest: 生成 schema.sql とコミット済み fixture の一致
- vitest: CLI が参照する列名 (fixture 側に列挙) が COLUMN_NAMES に含まれる

### 単体テスト
- Rust: 列欠落時のエラーメッセージ (境界値: 0 列欠落 / 1 列欠落)

## 実装アプローチ
- **Outside-In**: まず e2e を fixture 読み込みに切り替え (現行と差があれば赤) → 生成スクリプト → drift テスト → 列欠落エラー

## 見積もり
5 （要チームでの見積もり）

## 技術的考慮事項
- 依存関係: PBI 01 (CI で cargo test が走ること) が前提。drift テストは既存 vitest 経路で走る
- cargo test から node を呼ばない (Rust 側は静的 fixture のみ読む) ことで、ツールチェーン依存を一方向に保つ
- FTS テーブル (`browsing_logs_fts`) の有無で検索経路が変わるため、FTS あり / なし両方の fixture を用意

## 実装者向け注記

### 現状コードの確認
```bash
grep -n "CREATE TABLE" cli/tests/e2e.rs src/offscreen/schema.ts
grep -n "export const" src/offscreen/schema.ts
grep -n "fts" src/offscreen/migrations.ts
```
2026-12-01 時点で e2e.rs:29 `fixture_db` が browsing_logs を手書き定義している (確認済み)。

### 実装手順
1. `scripts/gen-cli-schema-fixture.mjs` で SCHEMA_SQL と FTS DDL を `cli/tests/fixtures/schema.sql` に書き出す
2. vitest で生成結果と fixture の一致を検査
3. e2e.rs の fixture_db を schema.sql 読み込みに変更 (rusqlite execute_batch)
4. 列欠落エラーのテストと実装

### 落とし穴
- migrations.ts は ALTER 系を含む。最終形スキーマは「SCHEMA_SQL + 全 migration 適用後」なので、生成は sql.js 等で実際に適用してから `sqlite_master` をダンプする方が正確
- 生成物は OS 非依存の改行 (LF) で固定する

## Definition of Done
- [x] 全BDDシナリオが自動テストとして実装されパスする
- [x] コードレビュー完了
- [x] cli/README と dev-docs (TESTING_GUIDE) に fixture 再生成手順を追記
