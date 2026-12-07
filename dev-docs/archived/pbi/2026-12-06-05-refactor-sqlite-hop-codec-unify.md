# PBI: DASHBOARD_SQLITE 4-hop codec/retry の単一 owner 化

## ユーザーストーリー
yasumaro の保守担当者として、DASHBOARD_SQLITE の 1 op の記述が wire row の 1 箇所に集約されることがほしい、なぜなら現在は同一 op が sqliteWireTable 行・archiveWireTable 行・dashboardGateway hop policy・dashboardSqliteService 変換の 4 箇所に記述され、retry/timeout も transportRetryPolicy / sendRetryDefaults / dashboardGateway の 3 箇所 2 語彙に分散しており、新規 SQLITE_* op の追加が 4 記述を要求するから。

## 優先度
- RICE スコア: 0.19 (Reach 3 × Impact 1 × Confidence 0.5 ÷ Effort 8 → 再見積もりで 8+α。wave 分割・fake 基盤分を加算すること)
- シニア裁定 (2026-12-07): 全面実施。ただし下記「着手の前提条件」6 項目をすべて DoD に格上げすることが条件。縮小（retry 統一のみ）・凍結は不採用
- 着手の前提条件（5 Whys 立場別 30×3 の一致要求）:
  1. LAYERS.md 層定義との整合性裁定を着手の前提にする（立場1）。調査結果：wire row の serviceDecode 所有は中立性を壊さない（loose な wire 形状のみ扱い、background/dashboard/offscreen への import なしが条件）。精密型は dashboard 層に置く現行規律を維持する
  2. validator / token / staging 系の変更を明示的に範囲外化し、レビュー項目化する（立場2）
  3. retry/timeout の値をバイト同一で凍結する（変更は別 PBI）（立場2。PBI 既述を DoD に格上げ）
  4. wire row から派生する contract-derived fake 基盤を先行整備する（立場3。Wave 0）
  5. sqlite / archive / maintain のグループ単位 wave に分割する（立場3）
  6. 型 pin の弱化を禁止する（row 型は union-optional 化しない。弱化はコンパイルエラーで検出する assert を維持）（立場1）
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
- [x] wire row が `{subtype, codec, retry, timeout, serviceDecode}` を所有し、同一 op の archiveWireTable 側の重複記述が row 参照に一本化されている (DashboardHopSpec + dashboardHopFor。archive は adapter + メモ化で同一性まで固定)
- [x] `dashboardGateway` が dumb executor (`send(row, payload)`) になっている (hop 固有 policy の手書きが無い。hop/subtype mismatch の fail-closed 検査つき)
- [x] `dashboardSqliteService` の手書き per-op switch が row からの生成委譲になっている (手書き switch が無い。ClientRow 廃止→DashboardHopSpec 一本化)
- [x] retry/timeout が単一源で、呼び出し側 `retryAttempts` flag が 0 件になる (grep で凍結。dashboardCallerFlags-freeze.test.ts)
- [x] archive/restore staging チャンク輸送と backup byte 予算の既存テストが無変更で緑 (parity。輸送テスト・byte 予算テストとも無変更)
- [x] dev-docs/LAYERS.md の該当節が更新されている (dashboard-hop triple の単一 owner 節を追加)
- [ ] npm run validate 緑 (Wave 3 PR の CI で確認。Wave 0-2 は各 PR で緑済み)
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
8 ストーリーポイント + α（Wave 0 の fake 基盤 + wave 分割の parity/E2E 追加分。再見積もり必須。着手前にシニアと設計相談すること→ 2026-12-07 全面実施の裁定済み）

## Wave 計画（立場3 W27-W29 の要求）
- Wave 0: contract-derived fake 基盤（row の serviceDecode で scripted 応答を検証する helper）+ 現行挙動の parity テスト（値凍結 pin の再確認）。実装移動なし
- Wave 1: sqlite 系（SQLITE_WIRE_TABLE 10 rows + DASHBOARD_SERVICE_TABLE の sqlite 由来行）の hop 集約。gateway dumb executor 化はここで実施
- Wave 2: archive 系 14 ops の dashboard triple 命名統一（backend 固有部は不変。型弱化禁止）
- Wave 3: maintain 系 16 rows + 呼び出し側 retry flag の全廃（grep 凍結）。LAYERS.md 更新・CHANGELOG [Unreleased] 追記はここで実施
- 各 wave は独立 PR・マージ後に次へ。E2E（encrypted-backup-split）は Wave 1・3 で実経路確認に使用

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
- [x] 全 BDD シナリオが自動テストとして実装されパスする
- [x] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [x] コードレビュー完了 (Wave 0-3 の各 PR で実施)
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: LAYERS.md、CHANGELOG。check-docs-chars 緑
- [x] npm run validate 緑 (Wave 3 PR #249 の CI で確認。validate 3m30s + test 9m3s 全緑)

## 実装記録

### Wave 0 完了 (2026-12-07): 単一 owner 基盤 + parity 先行
- 新規: `src/messaging/dashboardHop.ts`（`DashboardHopSpec` + `dashboardHopFor(op)`。3 Way解決の単一 owner。validator/token/staging に触れない中立層）
- 新規: `src/messaging/__tests__/dashboardHop.test.ts`（6 tests: 39 op 解決 + 参照同一性 + retry 凍結 + timeout 実効値 10s 凍結 + 未知 op fail-closed）
- 新規: `src/dashboard/__tests__/helpers/rowDerivedResponse.ts`（`givenRowSuccess(op, fields)`。row の実 decode で scripted 形状を検証する contract-derived fake）
- 移行: `dashboardSqliteService.test.ts` 成功系 14 件を helper 化（失敗系・decode 拒否系は意図的に raw のまま）。`resolveClientRow` は `dashboardHopFor` への委譲に縮退（既存 tests 無変更で緑＝parity 実証）
- 構造修正: `StageBackupBeginResult` / `StageBackupChunkResult` を `opfsWorker/types.ts` に新設し、worker handler 戻り値型＋`OpfsWorkerBackend.callWorkerOk<T>`＋テスト fake 注釈の3点を同一契約に固定（2026-12-07 空チャンク事故の再発防止）
- 層裁定の確定: wire row の serviceDecode 所有は中立性を壊さない（loose 形状＋background/dashboard/offscreen 非依存＋精密型は dashboard 層）。`timeoutMs` は row に optional field として用意し全 row absent（hop default 10s に凍結）

### Wave 1 完了 (2026-12-07): gateway dumb executor + sqlite 系集約
- `DashboardGateway.callDashboard(payload, decode, defaultError, retry?)` を `callDashboard(payload, hop: DashboardHopSpec, opts?: { sleep })` に変更。gateway は hop をそのまま実行する dumb executor となり、per-op 設定を持たない。`DashboardRetryOptions` は削除（`DashboardRetryPolicy` に一本化。sleep は test-only の `DashboardCallOptions` に分離）
- hop/subtype mismatch の fail-closed 検査を追加（policy の異なる op への誤送を送信前に拒否＋新規テスト）
- `timeoutMs` を thread 化（hop 値 or hop default 10s）。全 row absent のため挙動不変（golden pin で凍結済み）
- gateway テスト 6 ファイル 41 件を hop 形式に機械移行（payload の subtype を hop に複写）。service 側は `ClientRow` を廃止し `DashboardHopSpec` に一本化（tier-cast は `callClientRow` の1箇所に集約）
- 受け入れ基準の対応: BDD シナリオ1（wire row の単一 owner）の sqlite 系が完了。archive 系 adapter の形式化は Wave 2、maintain 系＋grep 凍結＋LAYERS/CHANGELOG は Wave 3

### Wave 2 完了 (2026-12-07): archive 系 adapter 形式化
- `archiveDashboardHop(entry)` を `dashboardHop.ts` に新設し、archive row→triple 変換の唯一の所有者に。`dashboardHopFor` は委譲のみ。backend 固有部（backendMethod/backendArgs/project）・SW-hop の decodeResponse 使用には触れない
- adapter を op 単位でメモ化し、wire/service 行の参照同一性と同等の保証に。golden pin で `dashboardHopFor(op) === archiveDashboardHop(entry)`（複数回解決も同一参照）を固定
- `decodeResponse` の改名は見送り（同関数が SW-hop でも使われるため改名は誤表示になる。意図的判断として記録）
- 監査結果: archive dashboard triple の再スペルは他に存在しない（`decodeResponse` 使用は table 定義・dashboardHop adapter・offscreenGateway SW-hop・既存 pin のみ）

### Wave 3 完了 (2026-12-07): 呼び出し側 flag 凍結 + docs
- 新規: `src/messaging/__tests__/dashboardCallerFlags-freeze.test.ts`（ツリー走査ゲート。非テストコードの `retryAttempts` 出現を row 定義＋gateway 実行点のみに限定。コメント・文字列は除外）
- `dev-docs/LAYERS.md` に dashboard-hop triple 単一 owner 節を追加。`CHANGELOG.md [Unreleased]` のリファクタリング節に集約エントリを追記（バージョン bump なし）
- maintain 系の dashboard 覆盖は Wave 0 ですで完了（service rows 経由で `dashboardHopFor` が解決。SW→offscreen hop の maintain rows は dashboard-hop の範囲外のため対象外）
- 受け入れ基準・DoD のチェックを更新（`npm run validate` 緑のみ Wave 3 PR の CI で確認）
