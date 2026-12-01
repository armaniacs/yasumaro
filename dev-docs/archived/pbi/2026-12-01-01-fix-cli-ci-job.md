# PBI: CI で Rust CLI のテスト・lint・format を検証する

## ユーザーストーリー
CLI の保守者として、`cli/` を変更した PR で `cargo test` / `clippy` / `fmt` が自動で走ってほしい、なぜなら CLI が壊れても現状は誰も気づけないから

## ビジネス価値
- CLI の退行を PR 時点で検出する (現状の検出手段はゼロ)
- 測定: `cli/**` を変更した PR で cli ジョブが実行され、失敗時に PR がマージ不可になる

## BDD受け入れシナリオ

```gherkin
Scenario: cli を変更した PR で検証が走る
  Given cli/src 配下のファイルを変更した PR がある
  When  CI が実行される
  Then  cli ジョブが cargo test・cargo clippy -D warnings・cargo fmt --check を実行する
  And   全て成功すればジョブは成功になる

Scenario: テストが壊れた PR は失敗する
  Given cli のテストが 1 件失敗する変更を含む PR がある
  When  CI が実行される
  Then  cli ジョブが失敗し、失敗したテスト名がログに出る

Scenario: cli と無関係な PR では走らない
  Given cli/ 配下を一切変更していない PR がある
  When  CI が実行される
  Then  cli ジョブはスキップされる (必須チェックはスキップを成功として扱う)
```

## 受け入れ基準
- [x] `.github/workflows/ci.yml` に cli ジョブがある
- [x] パスフィルタは `cli/**` と `ci.yml` 自身
- [x] cargo キャッシュのキーは `cli/Cargo.lock` のハッシュ (wasm 用キャッシュと分離)
- [x] 既存コードで clippy 警告・fmt 差分がゼロ (あれば本 PBI 内で修正)
- [x] action は既存 workflow と同様に commit SHA で pin

## テスト戦略（t_wadaスタイル）

### E2Eテスト
- 意図的にテストを壊したブランチで cli ジョブが赤になることを 1 回確認 (確認後に破棄)

### 統合テスト
- `scripts/__tests__` 等の既存 workflow 検査テストがあれば、cli ジョブの存在と pin を検査に追加

### 単体テスト
- なし (CI 設定のみ)

## 実装アプローチ
- **Outside-In**: 先にローカルで `cargo clippy -D warnings` / `cargo fmt --check` を流して赤を潰し、その後ジョブを追加
- **Red-Green-Refactor**: 壊したブランチで赤 → 戻して緑を確認

## 見積もり
2 （要チームでの見積もり）

## 技術的考慮事項
- 依存関係: なし (最初に着手。後続 PBI 02〜05 の安全網になる)
- テスタビリティ: ジョブは `cargo test --manifest-path cli/Cargo.toml` で cwd 非依存にする
- 非機能要件: ジョブ時間はキャッシュ込みで 3 分以内を目安

## 実装者向け注記

### 現状コードの確認
```bash
grep -n "cargo\|cli/" .github/workflows/ci.yml
cargo clippy --manifest-path cli/Cargo.toml -- -D warnings
cargo fmt --manifest-path cli/Cargo.toml --check
```
2026-12-01 時点で ci.yml の Rust は wasm/ のビルドのみ。cli は未検証 (確認済み)。

### 実装手順
1. ローカルで clippy / fmt を実行し、指摘があれば修正
2. ci.yml に paths フィルタ付き cli ジョブを追加 (dtolnay/rust-toolchain は release.yml と同じ SHA)
3. 壊したブランチで赤を確認、戻して緑を確認

### 落とし穴
- `ci.yml` の poll/watch 系 interval は 10 秒以下 (agent-poll-interval.test.ts が検査)
- 必須チェックにする場合、paths フィルタでスキップされたジョブの扱いを確認する

## Definition of Done
- [x] 全BDDシナリオが CI 上で確認済み
- [x] コードレビュー完了
- [x] CONTRIBUTING.md の CI パイプライン説明に cli ジョブを追記
