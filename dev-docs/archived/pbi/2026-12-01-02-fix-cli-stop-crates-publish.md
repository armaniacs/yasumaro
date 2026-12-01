# PBI: Beta 期間中は CLI を crates.io に公開しない

## ユーザーストーリー
CLI の保守者として、Beta の間は crates.io への公開が仕組みで止まっていてほしい、なぜなら interface が不安定なまま拡張機能の版上げごとに新版が公開され、利用者に誤った安定性を示してしまうから

## ビジネス価値
- 不安定な CLI がレジストリに積み上がるのを防ぐ (yank の手間とユーザー混乱の回避)
- README の記述とリリースの実態を一致させる
- 測定: リリース workflow 実行後に crates.io の新版が増えない / `cargo publish --dry-run` が拒否される

## BDD受け入れシナリオ

```gherkin
Scenario: リリースしても CLI は公開されない
  Given 拡張機能の新しい版のタグが push された
  When  リリース workflow が実行される
  Then  拡張機能の各ストアへのアップロードは従来通り行われる
  And   crates.io への公開ステップは存在しない

Scenario: 手動で公開しようとしても止まる
  Given 保守者が手元で cli ディレクトリにいる
  When  cargo publish を実行する
  Then  publish = false により cargo が公開を拒否する

Scenario: manifest 警告が出ない
  Given cli/Cargo.toml
  When  cargo build を実行する
  Then  homepage と repository の重複警告が出ない
```

## 受け入れ基準
- [x] `cli/Cargo.toml` に `publish = false`、`homepage` 行を削除
- [x] `release.yml` から `Publish CLI to crates.io` と CLI 用 cargo cache ステップを削除
- [x] `scripts/publish/cargo.mjs` とそのテストは正式版での再開用に残し、未使用である旨を cargo.mjs 冒頭の WHY コメントに書く
- [x] README の「crates.io 公開後は cargo install yasumaro」を削除し、Beta 中は未公開・`cargo install --path cli` のみと明記
- [x] 既存の publish-stores.test.ts がグリーン

## テスト戦略（t_wadaスタイル）

### E2Eテスト
- `cargo publish --dry-run --manifest-path cli/Cargo.toml` が publish = false で失敗することを手動確認

### 統合テスト
- release.yml を検査するテストがあれば、cargo publish ステップ不在を assert する

### 単体テスト
- なし

## 実装アプローチ
- **Outside-In**: dry-run が通る (赤相当) ことを確認 → publish = false で拒否 (緑)

## 見積もり
1 （要チームでの見積もり）

## 技術的考慮事項
- 依存関係: なし
- `CARGO_REGISTRY_TOKEN` secret は削除しない (再開時に必要。削除判断はリポジトリ管理者)
- 正式版での再開手順は CONTRIBUTING.md のリリースフローに 1 行で残す

## 実装者向け注記

### 現状コードの確認
```bash
grep -n "crates\|cargo" .github/workflows/release.yml
grep -rn "cargo.mjs\|crates.io" CONTRIBUTING.md cli/README.md scripts/
```
2026-12-01 時点で release.yml 121〜143 行に CLI 公開ステップがある (確認済み)。

### 実装手順
1. Cargo.toml を修正し dry-run で拒否を確認
2. release.yml のステップ削除
3. README / CONTRIBUTING を更新

### 落とし穴
- CONTRIBUTING のリリースフローが「Cargo.toml 版を同期」を要求している点は維持 (版の同期自体は続ける)
- docs は Shift-JIS 範囲の文字のみ (check-docs-chars)

## Definition of Done
- [x] 全BDDシナリオ確認済み
- [x] コードレビュー完了
- [x] README / CONTRIBUTING 更新済み
