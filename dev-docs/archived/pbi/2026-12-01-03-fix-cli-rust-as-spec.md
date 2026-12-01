# PBI: Rust 版 CLI を仕様とし、存在しない JS 実装への参照を除去する

## ユーザーストーリー
CLI のコントリビュータとして、CLI の振る舞いの根拠を Rust のコードとテストだけで辿れるようにしてほしい、なぜなら現状は main に存在しない JS 実装 (`tools/yasumaro-cli/`) を仕様として参照しており、確認不能だから

## ビジネス価値
- 仕様の所在を一意にする (README・コメント・テスト名)
- 測定: `grep -rn "JS\b\|tools/yasumaro-cli\|parity" cli/` の該当が 0 件 (WHY として必要なものを除く)

## BDD受け入れシナリオ

```gherkin
Scenario: README が Rust 版を仕様と宣言する
  Given cli/README.md を開いた読者
  When  実装の位置づけを読む
  Then  この crate 自身 (コードとテスト) が仕様であると書かれている
  And   JS 版やブランチ feature/yasumaro-cli への言及がない

Scenario: コメントから確認不能な参照が消える
  Given cli/src のソース
  When  JS 実装への言及を検索する
  Then  0 件である
  And   挙動の理由 (例: 空の環境変数はフォールバックする) は WHY コメントとして残っている

Scenario: 振る舞いは変わらない
  Given コメントとテスト名だけを変更した状態
  When  cargo test を実行する
  Then  既存テスト 134 件が全てパスする
```

## 受け入れ基準
- [x] README の「Rust port of the JS reference」段落を、Rust 版が仕様である旨に置換
- [x] cli/src の `JS ... parity` / `Mirrors the JS reference` コメントを WHY のみに書き換え、または削除
- [x] テスト名 `validation_messages_mirror_js_reference` 等を挙動ベースの名前に改名
- [x] ロジックの変更なし (diff はコメント・テスト名・README のみ)

## テスト戦略（t_wadaスタイル）

### E2Eテスト
- 既存 `cli/tests/e2e.rs` がそのままパス

### 統合テスト
- なし

### 単体テスト
- 既存ユニットテストがそのままパス (改名のみ)

## 実装アプローチ
- 振る舞いを変えないリファクタリング。既存テストを安全網にする

## 見積もり
2 （要チームでの見積もり）

## 技術的考慮事項
- 依存関係: PBI 05 (main.rs 分割) より先に行う (同じファイルを触るため衝突回避)
- コメント規約: WHY のみ。経緯 (「JS から移植した」) は書かない

## 実装者向け注記

### 現状コードの確認
```bash
grep -rn "JS\b\|tools/yasumaro-cli\|parity\|feature/yasumaro-cli" cli/
```
2026-12-01 時点で 8 ファイル 124 件 (確認済み)。

### 実装手順
1. README の該当段落を書き換え
2. ファイルごとにコメントを WHY 化 (例: 「JS `||` operator と同じく」→「空文字は未設定扱いにする: XDG 仕様で空値は無効なため」)
3. テスト名改名、cargo test

### 落とし穴
- `copy.rs` は `process.platform` 語彙 (darwin/win32) を内部タグに使っている。名前だけでなく語彙自体を残すかは判断が要る。本 PBI では語彙は維持しコメントのみ修正 (変えるなら別 PBI)

## Definition of Done
- [x] 全BDDシナリオ確認済み
- [x] コードレビュー完了
- [x] README 更新済み
