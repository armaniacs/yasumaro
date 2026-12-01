# 台帳: 2026-12-02 夜間型負債返済フォローアップ followup-1202 (2件) ― ✅ 2件完了・アーカイブ済み

## 概要

夜間自律ループ (2026-12-02 深夜完了) でテストコードの型エラー baseline を
437 → 1 まで返済した (7 バッチ、全 CI 緑)。そのあとのなぜなぜ分析 30×3
(テーマ 3 本 × 各 10 段) で成因を構造化し、PBI 化が適切な根本対策 2 件を
起案したラウンド。

- ブランチ: main 直 push (夜間返済と同じ規律、PR なし)
- 出所: なぜなぜ分析テーマ A (手組み立てモックと実装詳細型依存の温床) と
  テーマ B (GET_CONTENT never-pin と PBI 2026-09-22-04 optional payload の意図対立)
- 残る 1 件の型エラー: 02 完了で解消。baseline は 1 → 0

## 実行結果 (2026-12-02)

- 02 → 01 の順 (RICE 降順どおり) で実施。02 は Option A 採用 (ユーザー指示
  「01と02を実施」による推奨案採用)、01 は MessageRouterDeps ファクトリ新設 +
  hotspot 置換 7 ファイル。
- 02: コミット `bf41d90` / 01: コミット `32e8135`。validate 全緑 (19,504 tests)、
  baseline 0、CI/Coverage は push 後に確認。

## RICE 採点 (降順が実行順)

| PBI | R | I | C | RICE | SP | 逸脱理由 |
|---|---:|---:|---:|---:|---:|---|
| 02 GET_CONTENT never-pin 整合 | 2 | 2 | 1.0 | 2.0 | 2 | なし。Option A で実施 |
| 01 port 単位型安全モックファクトリ | 4 | 2 | 0.8 | 1.3 | 5 | なし |

## PBI 一覧

| NN | PBI | 種別 | RICE | SP | 状態 |
|---|---|---|---:|---:|---|
| 01 | [2026-12-02-01-refactor-port-mock-factories.md](2026-12-02-01-refactor-port-mock-factories.md) | 🔧非機能追加 | 1.3 | 5 | ✅ 完了 (フェーズ 1 + バッチ 1、残置は継続候補) |
| 02 | [2026-12-02-02-fix-uniformity-pin-get-content.md](2026-12-02-02-fix-uniformity-pin-get-content.md) | 🔧非機能追加 | 2.0 | 2 | ✅ 完了 (Option A) |

## 台帳送り (本ラウンドの対象外)

- テーマ A 派生: 型 ⇔ テスト依存対応表 (SSOT) の自動化 ― 01 のファクトリ整備を
  先に実施。port 単位に寄せられた時点で依存対応表そのものが不要になる見込み
- テーマ B 派生: DESIGN_SPECIFICATIONS 契約表と型の機械突合 ― 契約の SSOT を
  型へ寄せる変更を伴うため、02 の Option 選定後に再評価
- テーマ C (E2E 環境差) は PBI 化せず docs で対応済み (2026-12-02):
  dev-docs/TESTING_GUIDE.md に E2E environment differences 節を新設、
  testDir/e2e/similarity-cluster.spec.ts の locale コメントを補正
