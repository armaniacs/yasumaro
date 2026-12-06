# 台帳: arch-delivery-loop round 2026-12-06 (5 件)

2026-12-06 のアーキテクチャ診断 (arch-delivery-loop Phase 0。codebase-design 語彙 + 設計約束との乖離の 2 本立て) で確定した改善候補の PBI セット。診断報告書は `/tmp/architecture-review-2026-12-06.md`。診断の主眼は「round3 でコードの重複は大きく減り、round4 (11 PBI) で宣言と実装・検査の乖離の主峰を潰した。残る主峰は wire 層の中立性を巡る二重定義と、層ゲートの未検査方向」。

## 診断方法と根拠

- 一次情報: `AGENTS.md`、`dev-docs/DESIGN_SPECIFICATIONS.md`、`dev-docs/ARCHITECTURE_MAP.md`、`dev-docs/LAYERS.md` を先読みし、変更頻度上位 (`git log --oneline -n 60` の file 統計: CHANGELOG / 00-INDEX / raw-owned-keys-audit-pin / settingsExportImport / LAYERS.md / MessageRouter) と突合した
- 2 本立ての物差し: (a) 設計約束との乖離 (providerAllowlist の自己警告、LAYERS.md の中立 wire 層宣言、pin の除外条件)、(b) モジュールの深さ (seam 集約度、deletion test)
- 全候補を実コード (`file:line`) で裏取り済み (2026-12-06 時点の行番号。各 PBI の「現状コードの確認」に再現手順あり)
- round4 完了領域 (validator pin、audit alias、webhook 中立化、dashboard-background ゲート、settings 分類、provider 追加面、staging factory、sqlite 語彙、tier 表、panel micro-infra) と様子見リスト (sqliteHistoryModel 分割、settingsExportImport 分割、chrome retry 統一) は除外した

## RICE 採点 (全 5 件)

RICEスコア = (Reach × Impact × Confidence) / Effort(SP)。全候補を同じ基準で相対比較。

| NN | PBI | 診断候補 | R | I | C | E | スコア | 種別 |
|---|---|---|---:|---:|---:|---:|---:|---|
| 01 | layer-edge-pins | 候補 5 (未検査方向) | 3 | 2 | 1.0 | 2 | 3.00 | fix |
| 02 | message-envelope-home | 候補 2 (union 二重定義) | 3 | 2 | 0.8 | 3 | 1.60 | refactor |
| 03 | provider-catalog-neutral | 候補 1 (catalog fan-out) | 4 | 2 | 0.8 | 5 | 1.28 | refactor |
| 04 | ask-report-response-seam | 候補 3 (5 分散、調査先行) | 2 | 1 | 0.5 | 5 | 0.20 | refactor |
| 05 | sqlite-hop-codec-unify | 候補 4 (4-hop、Epic) | 3 | 1 | 0.5 | 8 | 0.19 | refactor |

採点の要点:
- 01 が最高スコア: コード確定 (Confidence 1.0) で Effort 2 の Quick Win。層宣言と検査の乖離を 2 方向分塞ぐ
- 02 は 05 の前提 (型 home が定まらないと row の serviceDecode 型が定まらない) のため依存順を優先する
- 03 は PBI 2026-12-05-07 (provider 追加面) の実接触面を狭める方向に整合するが、03 自体は独立実施可。01 の逆辺 pin 方針 (テスト内 import の扱い) とだけ整合させる
- 04 は Confidence 0.5 のため調査先行 (スパイク分離)。集約実装は別 PBI
- 05 は Effort 8 の Epic。02 完了が必須。RICE 最下位のため wave 最後尾

## 依存関係と推奨実装順

- 02 → 05 (05 は 02 完了後に着手。並列不可)
- 01 → 03 の順序推奨 (03 のテスト内 import の扱いは 01 の逆辺 pin 方針に従う)
- 04 はいつでも可 (調査のみ。他 PBI と非干渉)
- バッチ並列の目安: [01, 02] → [03, 04] → [05]。各バッチ境界で validate ゲート
- 既存積み残しとの関係: `feat/export-folder-save-validation` ブランチの着陸 (rebase 競合中) と PBI 2026-12-02-03 (db-export chunked、RICE 0.7 / SP 5) は本ラウンドの前段 (pre-queue) で処理する。新規 5 件の RICE (01: 3.00、02: 1.60) はいずれも既存 03 (0.7) を上回るため、新規 wave を優先してよい
- 最終ゲート: `npm run validate` 全緑 + `node scripts/check-docs-chars.mjs` 0 違反 + `make clean test` (ビルド影響がある場合)

## 様子見リスト (本ラウンドで判断し PBI 化しない)

- 前ラウンドの様子見 (sqliteHistoryModel 分割、settingsExportImport 分割、chrome retry 統一) は今回も新規証拠なしのため継続様子見
- 候補 3 の集約実装 (04 の裁定で集約となった場合の後続 PBI) は 04 の完了後に起票する

## 成果物

- PBI 5 件: pbi/2026-12-06-01-fix-layer-edge-pins.md 〜 pbi/2026-12-06-05-refactor-sqlite-hop-codec-unify.md
- 計画: dev-docs/plans/2026-12-06-archloop-1206-plan.md
- 本台帳と pbi/00-INDEX.md の round 2026-12-06 節
