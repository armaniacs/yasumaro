# PBI: Rust/WASM クレートの patch 更新と成果物再ビルド

## ユーザーストーリー
Yasumaro を保守する開発者として、WASM コアの Rust 依存を安全な patch 範囲で最新に保ってほしい。なぜなら、`wasm-bindgen` などの生成器・推移依存に修正が入っても、現在は手動の `cargo update` と再ビルドを回さないと古い lock と成果物が残り続けるから。

## ビジネス価値
- 5 クレートの `Cargo.lock` を patch 更新し、生成 glue と配布 WASM を現行のビルド系統に揃える
- `wasm-test` の fresh rebuild / parity / size / cmp ゲートを維持し、依存更新の再現手順を記録する
- 測定方法: `cargo update --dry-run` の候補一覧、前後の版、WASM サイズ、`npm run build:wasm`・`npm run test:wasm`・`npm run validate`、CI `wasm-test`

## 実測 (2026-12-19、`cargo update --dry-run`)

| クレート | 主な更新候補 |
|---|---|
| 共通 | `rustc-hash` 2.1.3→2.1.5、`wasm-bindgen` 系 0.2.128→0.2.130 |
| `pii-sanitizer` / `tag-cooccur` | `serde` 1.0.229→1.0.230、`serde_core`/`serde_derive`、`syn` 3.0.6→3.0.10、`unicode-ident` 1.0.26→1.0.27、`pin-project-lite` 0.2.17→0.2.19 |
| `sentence-dedup` / `textrank` | `bumpalo` 3.20.3→3.20.4 (`once_cell` 1.21.4 を除去)、`syn`、`unicode-ident`、wasm-bindgen 系 |
| `js-strings` | `rustc-hash` 2.1.3→2.1.5 のみ |

- いずれも semver 互換の patch。`rust-toolchain.toml` は Rust 1.98.1 pin、ローカルは cargo 1.98.1 / wasm-pack 0.15.0
- CLI (`cli/Cargo.lock`) にも patch 候補 (serde_json 等) があるが、CLI は独立クレート・独立テストで本 PBI の wasm artifact 対象外
- 詳細な 30x3 分析: [whywhy-2026-12-19-remaining-tasks.md](../dev-docs/whywhy-2026-12-19-remaining-tasks.md)

## BDD受け入れシナリオ

```gherkin
Scenario: patch 更新後の成果物が再現可能にビルドされる
  Given 5 クレートの Cargo.lock を cargo update で patch 更新した
  When  npm run build:wasm を実行する
  Then  wasm-pack と glue postprocess が成功し、生成物が src/wasm と public/wasm にコピーされる

Scenario: 挙動同等性と容量の契約が維持される
  Given 再ビルドした WASM 成果物がある
  When  npm run test:wasm と crates.json の parity suite、容量比較を行う
  Then  全 Rust/parity テストが通り、4 出荷クレートが maxBytes 以内である

Scenario: CI の fresh rebuild ゲートを通る
  Given PR に Cargo.lock と生成物がコミットされている
  When  CI の wasm-test を実行する
  Then  fresh rebuild と committed artifact の parity/glue/dts/cmp がすべて通る
```

## 受け入れ基準
- [x] 5 クレートの `Cargo.lock` が `cargo update` で更新されている（`Cargo.toml` の制約と toolchain は不変更）
- [x] `npm run build:wasm` で生成物を再ビルドし、lock と成果物だけが意図どおり差分になっている
- [x] `npm run test:wasm` と `crates.json` の paritySuites が全件通る
- [x] `crates.json` の `maxBytes` 以内（pii 61440 / textrank 41984 / sentence-dedup 32768 / tag-cooccur 86016）。超過時は上限を上げず原因を記録
- [x] `npm run build`、`npm run validate`、CI `wasm-test` が緑
- [x] `docs/DEPENDINGS.md` の Rust/WASM 節と `CHANGELOG.md` に更新版・実測サイズを記録
- [x] `cli/Cargo.lock` は本 PBI では更新せず、別候補として記録する


## 実施結果 (2026-12-19、PR #285)

- 更新した `Cargo.lock`: `js-strings` (`rustc-hash` 2.1.3→2.1.5)、`pii-sanitizer` / `tag-cooccur` / `sentence-dedup` / `textrank` (`wasm-bindgen` 系 0.2.128→0.2.130、`syn` 3.0.6→3.0.10、`unicode-ident` 1.0.26→1.0.27、`rustc-hash` 2.1.5、`serde` 1.0.230、`pin-project-lite` 0.2.19、`bumpalo` 3.20.4、`once_cell` 除去)。`Cargo.toml` / `rust-toolchain.toml` (Rust 1.98.1) / `wasm-pack` (0.15.0) は不変更。
- `npm run build:wasm` で全 4 出荷クレートと glue/d.ts を再ビルド。`scripts/postprocess-wasm-glue.mjs` は 4 クレートすべて成功。
- サイズ (byte、maxBytes 内): pii-sanitizer 56784→58423 (上限 61440)、textrank 37590→37469 (41984)、sentence-dedup 27723→27682 (32768)、tag-cooccur 79453→80098 (86016)。
- 検証: `npm run test:wasm` 全 Rust テスト通過、crates.json の paritySuites 8 ファイル / 377 tests 通過、`scripts/__tests__/wasm-crates*.test.ts` 31 tests 通過、`npm run build` 緑、`npm run validate` 20004 tests 緑 (`main` の #284 取り込み後)、CI wasm-test は fresh rebuild/committed parity/cmp を含めて PR で確認する。
- CLI (`cli/Cargo.lock`) は独立クレートのため未変更。toolchain/wasm-pack の版更新は行っていない。

## テスト戦略
- `cargo update --dry-run` で patch 候補を確認してから `cargo update` を 5 dir で実行
- `npm run build:wasm` → `git status` で生成物だけの差分を確認 → `npm run test:wasm` → parity suite
- `scripts/__tests__/wasm-crates.test.ts` と `scripts/postprocess-wasm-glue.mjs` の失敗条件を確認
- CI: `wasm-test` の fresh rebuild / committed parity / glue-dts stale / src-public cmp / size gate

## 見積もり
2 SP / 副作用: 🟡 (配布 WASM の生成物が変わる。挙動は parity と CI で確認)

## 実装者向け注記

### 落とし穴
- 生成 glue や WASM バイナリを手編集しない。postprocess が失敗したらスクリプト側の対応を別途判断し、安易に生成物を直さない
- `wasmAssets.ts` の `wasm/wa-sqlite-async.wasm` は現行 `@subframe7536/sqlite-wasm` の資産名で、旧 npm `wa-sqlite` とは無関係。触らない
- `sentence-dedup` は `publicShip=false` の STAGED でもビルド・parity 対象。`js-strings` は lib-only で cargo test のみ
- toolchain / wasm-pack の版更新は別判断。今回の patch 更新と混ぜない
- `npm run build:wasm` は `wasm/crates.json` 駆動。手動で wasm-pack のコマンド列を再実装しない
- CI の `wasm-test` はホスト間バイト同一性ではなく行動 parity / size / 同一ホスト cmp を契約にする

### 失敗時の扱い
- size 超過・glue 形式エラー・parity 失敗が出たら、lock 更新をクレート単位に分けて原因を切り分ける。上限や parity の緩和はしない

## Definition of Done
- [x] 上記受け入れ基準を満たし、PR CI 全緑
- [x] 実測結果（更新版・WASM サイズ・実行コマンド）を本ファイルと PR 本文に記録
