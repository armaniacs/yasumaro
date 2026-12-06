# PBI: DASHBOARD_SQLITE 4-hop codec/retry の単一 owner 化

## ユーザーストーリー
yasumaro の保守担当者として、DASHBOARD_SQLITE の 1 op の記述が wire row の 1 箇所に集約されることがほしい、なぜなら現在は同一 op が sqliteWireTable 行・archiveWireTable 行・dashboardGateway hop policy・dashboardSqliteService 変換の 4 箇所に記述され、retry/timeout も transportRetryPolicy / sendRetryDefaults / dashboardGateway の 3 箇所 2 語彙に分散しており、新規 SQLITE_* op の追加が 4 記述を要求するから。

## 優先度
- RICE スコア: 0.19 (Reach 3 × Impact 1 × Confidence 0.5 ÷ Effort 8)
  - Reach 3: sqlite op の追加・変更のたびに 4 記述が必要
  - Impact 1: 開発コストの削減のみ (実行時効果なし)
  - Confidence 0.5: 4-hop の責務 (codec / transport / service 変換) が分離すべき層の可能性があり、単一 owner 化の正しさが不確か
  - Effort 8: wire row の拡張 + gateway の dumb 化 + service の生成委譲 + 3 箇所 retry の統一 (最大規模)
- 依存: PBI 2026-12-06-02 (message envelope home) の完了後に着手すること。02 で型の home が定まらないと row の serviceDecode 型が定まらない
- 出所: 2026-12-06 arch-delivery-loop Phase 0 診断 (候補 4、推奨強度: 弱)。RICE 採点表は [2026-12-06-00-backlog-archloop-1206.md](2026-12-06-00-backlog-archloop-1206.md) を参照

## 背景 (2026-12-06 調査)
- 4 記述の実態: `src/messaging/sqliteWireTable.ts:44-79` (7-seam fan-in の 1 テーブル。DashboardRetryPolicy + SqliteDashboardHop)、`src/messaging/archiveWireTable.ts` (同一 op の第二テーブル)、`src/messaging/dashboardGateway.ts:10-21` (hop policy + 内側 MessageTransport + runWithRetryPolicy)、`src/dashboard/dashboardSqliteService.ts:7-24` (手書き per-op serviceDecode switch)
- retry 2 語彙: `src/messaging/transportRetryPolicy.ts:25-72` (`Record<SqliteMessageType, RETRY_SAFE|UNSAFE|UNCONFIGURED>`) と gateway budgets (`sendRetryDefaults.ts` を `gatewayFactory.ts:48-57` が再エクスポート)。呼び出し側 flag retry (`retryAttempts`) は `sqliteWireTable.ts:72-78` のコメントで既に問題視されている
- 前例の制約: archive/restore の staging チャンク輸送 (PBI 2026-11-26-01) と backup byte 予算 (PBI 2026-11-27-04) が現行 4-hop の挙動に依存している。owner 化は挙動不変が条件
- 診断の結論: 方向性は妥当だが規模が大きく (Effort 8)、02 の先行が必須。RICE 最下位のため wave 最後尾

## ビジネス価値
- 新規 SQLITE_* op の追加が 1 行 (row) + 1 handler になる
- retry/timeout 予算が単一源になり、呼び出し側 flag retry が消える
- 測定方法: 新規 op 追加の手順書が 1 row + 1 handler になること、全既存テスト無変更通過、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: wire row が op の単一 owner になる
  Given 1 つの SQLITE_* op について記述箇所を数える
  When row ({subtype, codec, retry, timeout, serviceDecode}) を見る
  Then op の全記述が row に集約され、dashboardGateway は dumb な send(row, payload) 実行になっている

Scenario: retry/timeout が単一源になる
  Given 任意の SQLITE_* op の retry/timeout 設定
  When 設定箇所を数える
  Then 単一源 (row または row が指す 1 テーブル) のみで、呼び出し側 flag retry が無い

Scenario: 既存の輸送挙動は変わらない
  Given archive/restore staging チャンク輸送と backup byte 予算の既存テスト
  When owner 化後にテスト群を実行する
  Then 全テストが無変更で通る (parity pin)
```

## 受け入れ基準
- [ ] wire row が `{subtype, codec, retry, timeout, serviceDecode}` を所有し、同一 op の archiveWireTable 側の重複記述が row 参照に一本化されている
- [ ] `dashboardGateway` が dumb executor (`send(row, payload)`) になっている (hop 固有 policy の手書きが無い)
- [ ] `dashboardSqliteService` の手書き per-op switch が row からの生成委譲になっている (手書き switch が無い)
- [ ] retry/timeout が単一源で、呼び出し側 `retryAttempts` flag が 0 件になる (grep で凍結)
- [ ] archive/restore staging チャンク輸送と backup byte 予算の既存テストが無変更で緑 (parity)
- [ ] dev-docs/LAYERS.md の該当節が更新されている
- [ ] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (挙動不変のリファクタリング)

### 統合テスト
- dashboardSqliteService / sqliteWireTable / archive / backup 系の既存テスト群が無変更で緑 (parity/golden 先行。pbi-delivery-loop 共有規律)
- 既存 pin 群 (transportRetryPolicy / sendRetryDefaults / triangle) が無変更で緑

### 単体テスト
- row 所有化の前後で同一入力→同一 codec/retry/timeout の parity テストを追加する (移設の効果検証)

## 実装アプローチ
- **Outside-In**: service 側の生成委譲の要求から開始し、row 所有化で依存を満たす
- **Refactor parity pin 先行**: 現行 4-hop の挙動を parity/golden テストで固定してから owner 化する。決して assertion を弱めない

## 見積もり
8 ストーリーポイント (要チームでの見積もり。Epic 規模のため着手前にシニアと設計相談すること)

## 技術的考慮事項
- 依存関係: PBI 2026-12-06-02 の完了が必須 (先行)。並列実施不可
- transportRetryPolicy の `Record<SqliteMessageType, ...>` と gateway budgets の統合線は実装者の判断。判断を PBI に記録すること
- 非機能要件: 輸送挙動・予算値の不変 (値の変更は仕様変更として別扱い)
- privacy: 記録データの経路変更なし。暗号化・fail-closed 挙動の不変

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-06 時点)
```bash
sed -n '44,100p' src/messaging/sqliteWireTable.ts          # wire row と hop 定義
sed -n '10,24p' src/messaging/dashboardGateway.ts          # hop policy
sed -n '7,24p' src/dashboard/dashboardSqliteService.ts    # 手書き switch
sed -n '25,72p' src/messaging/transportRetryPolicy.ts      # retry テーブル
grep -rn "retryAttempts" src --include="*.ts" | grep -v __tests__  # 呼び出し側 flag
```

### 実装手順
1. 現行 4-hop の挙動を parity/golden テストで固定する (02 完了後の型で書く)
2. row に `{subtype, codec, retry, timeout, serviceDecode}` を所有させる
3. archiveWireTable 側の重複を row 参照に一本化する
4. dashboardGateway を dumb executor にする
5. dashboardSqliteService を生成委譲にする
6. retry/timeout を単一源にし、呼び出し側 flag を 0 件にする
7. LAYERS.md を更新する
8. `npm run validate` 全緑

### 落とし穴
- **02 の前に着手しない**: 型 home が未定のまま row を拡張すると serviceDecode 型が定まらず二度手間になる
- **予算値を変えない**: retry/timeout の値変更は本 PBI の範囲外 (値変更は仕様変更 PBI として分離)
- **staging チャンク輸送を壊さない**: archive/restore の輸送テストが無変更で緑であることが先行条件

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: LAYERS.md、CHANGELOG。check-docs-chars 緑
- [ ] npm run validate 緑
