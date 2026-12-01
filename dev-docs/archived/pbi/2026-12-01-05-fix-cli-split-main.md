# PBI: CLI の main.rs を引数定義とコマンド実装に分割する

## ユーザーストーリー
CLI のコントリビュータとして、サブコマンドを追加・修正するときに 1,000 行超の main.rs を読まずに済むようにしてほしい、なぜなら引数定義・共通処理・コマンド実装・テストが 1 ファイルに混在し、変更箇所の特定に時間がかかるから

## ビジネス価値
- 変更の局所化 (引数の形を変える変更とコマンドの振る舞いを変える変更が別ファイルになる)
- 測定: main.rs が 50 行前後 (mod 宣言とエントリポイントのみ)、既存テストが全てパス

## BDD受け入れシナリオ

```gherkin
Scenario: 分割後も振る舞いが変わらない
  Given main.rs を cli.rs と commands.rs に分割した状態
  When  cargo test を実行する
  Then  既存のユニットテストと e2e テストが全てパスする

Scenario: help と終了コードが変わらない
  Given 分割前後のバイナリ
  When  --help と各サブコマンドの --help、不正フラグを実行する
  Then  出力と終了コードが分割前と同一である
```

## 受け入れ基準
- [x] `cli.rs`: clap 定義と `Env` (現 main.rs 17〜251 行相当)
- [x] `commands.rs`: `run_*` と共通処理 (`fail` / `with_db` / `build_query` / `emit_or_fail` / `render_rows`)
- [x] `main.rs`: mod 宣言・`real_main`・`main` のみ
- [x] 各テストは対象関数と同じファイルの `#[cfg(test)]` へ移動
- [x] 公開範囲は必要最小 (`pub(crate)`)
- [x] ロジック変更なし

## テスト戦略（t_wadaスタイル）

### E2Eテスト
- 既存 e2e.rs がパス
- 分割前後で `--help` 系出力の差分がないことを手動比較

### 統合テスト
- なし

### 単体テスト
- 既存ユニットテストを移動してパス

## 実装アプローチ
- 振る舞いを変えないリファクタリング。移動のみのコミットと、可視性調整のコミットを分ける

## 見積もり
3 （要チームでの見積もり）

## 技術的考慮事項
- 依存関係: PBI 03 の後 (同じファイルのコメントを触るため)。PBI 04 の後だと安全網が厚い
- サブコマンドごとのファイル分割 (commands/search.rs 等) は、各 run_* が 15〜60 行と小さいため見送り。commands.rs が 600 行を超えたら再検討

## 実装者向け注記

### 現状コードの確認
```bash
grep -nE "^(pub )?(fn|struct|enum|impl|mod)" cli/src/main.rs
wc -l cli/src/main.rs
```
2026-12-01 時点で 1,084 行、うちテストは 642 行目以降 (確認済み)。

### 実装手順
1. 分割前の `--help` 出力を保存
2. cli.rs を切り出し → cargo test
3. commands.rs を切り出し → cargo test
4. テストを移動 → cargo test、`--help` 出力を比較

### 落とし穴
- テストが private 関数を直接呼んでいる場合、テストを関数と同じモジュールに置けば可視性を広げずに済む
- repl.rs が main.rs の関数を呼んでいる場合は import 先を更新

## Definition of Done
- [x] 全BDDシナリオ確認済み
- [x] コードレビュー完了
- [x] dev-docs/ARCHITECTURE_MAP.md の cli ファイル一覧を更新
