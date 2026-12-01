# 台帳: 2026-12-02 夜間型負債返済フォローアップ followup-1202 (2件)

## 概要

夜間自律ループ (2026-12-02 深夜完了) でテストコードの型エラー baseline を
437 → 1 まで返済した (7 バッチ、全 CI 緑)。そのあとのなぜなぜ分析 30×3
(テーマ 3 本 × 各 10 段) で成因を構造化し、PBI 化が適切な根本対策 2 件を
起案したラウンド。

- ブランチ: 未定 (着手時に main 先端から分岐)
- 出所: なぜなぜ分析テーマ A (手組み立てモックと実装詳細型依存の温床) と
  テーマ B (GET_CONTENT never-pin と PBI 2026-09-22-04 optional payload の意図対立)
- 残る 1 件の型エラー: `src/__tests__/messaging-types-uniformity.test.ts(37,11)`
  error TS2322: Type '{ cleanseMode?: RegenerateCleanseMode; }' is not assignable
  to type 'never' (`npm run type-check:test` のみで検出。`npm run type-check` は 0 エラー)

## RICE 採点 (降順が実行順)

| PBI | R | I | C | RICE | SP | 逸脱理由 |
|---|---:|---:|---:|---:|---:|---|
| 02 GET_CONTENT never-pin 整合 | 2 | 2 | 1.0 | 2.0 | 2 | なし。ただし意思決定ゲートあり (Option A/B/C、PBI 内に判断材料) |
| 01 port 単位型安全モックファクトリ | 4 | 2 | 0.8 | 1.3 | 5 | なし |

実行順: RICE 降順で 02 → 01。02 は意思決定ゲート通過まで実装しない。
01 は単独で着手可能。相互依存なし。

## PBI 一覧

| NN | PBI | 種別 | RICE | SP | 状態 |
|---|---|---|---:|---:|---|
| 01 | [2026-12-02-01-refactor-port-mock-factories.md](2026-12-02-01-refactor-port-mock-factories.md) | 🔧非機能追加 | 1.3 | 5 | ⬜ 未着手 |
| 02 | [2026-12-02-02-fix-uniformity-pin-get-content.md](2026-12-02-02-fix-uniformity-pin-get-content.md) | 🔧非機能追加 | 2.0 | 2 | ⬜ 未着手 (意思決定待ち) |

## 台帳送り (本ラウンドの対象外)

- テーマ A 派生: 型 ⇔ テスト依存対応表 (SSOT) の自動化 ― 01 のファクトリ整備を
  先に実施。port 単位に寄せられた時点で依存対応表そのものが不要になる見込み
- テーマ B 派生: DESIGN_SPECIFICATIONS 契約表と型の機械突合 ― 契約の SSOT を
  型へ寄せる変更を伴うため、02 の Option 選定後に再評価
- テーマ C (E2E 環境差) は PBI 化せず docs で対応済み (2026-12-02):
  dev-docs/TESTING_GUIDE.md に E2E environment differences 節を新設、
  testDir/e2e/similarity-cluster.spec.ts の locale コメントを補正
