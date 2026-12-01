# PBI: GET_CONTENT uniformity never-pin を現行 wire 契約へ整合 (baseline 最後の 1 件)

## ユーザーストーリー
このリポジトリの型ゲート (type-check:test:baseline) を運用する開発者として、uniformity pin と製品型の意図対立を解消して baseline を 0 にしたい、なぜなら baseline 1 では gate が「1 件まで常時許容」となり、退行検出力が 1 件分落ちたままになるから。

## 優先度
- 順位: 01/02 (followup-1202 ラウンド内、RICE 降順)
- RICE スコア: 2.0 (Reach 2 × Impact 2 × Confidence 1.0 ÷ Effort 2)
  - Reach 2: 型ゲートと uniformity テストを触る開発者・CI のみ
  - Impact 2: baseline 1 → 0 化。gate が純粋な「0 固定」となり退行検出力を回復
  - Confidence 1.0: 対象・契約・修正パターンすべて実装済みコードで確認済み
  - Effort 2: 型 pin の書き換え + コメント + baseline 引き下げ。ただし Option 選定の意思決定が前提
- 根拠: なぜなぜ分析テーマ B の根本対策の第一歩。契約の SSOT を型へ寄せる (機械突合の実現) は派生候補として台帳送り
- 種別: 🔧非機能追加
- 難易度: 🟡中 (2 SP 目安、意思決定込み)
- 副作用: 🟡軽微 (Option A は「うっかり payload 付与」への型レベル防御を GET_CONTENT 限定で緩める。実行時防御は維持。Option B なら回復するが変更が大きい)

## 背景と事実 (2026-12-02 時点で確認済)

- 残置エラー (`npm run type-check:test` のみで検出。`npm run type-check` は 0 エラー):
  `src/__tests__/messaging-types-uniformity.test.ts(37,11): error TS2322: Type '{ cleanseMode?: RegenerateCleanseMode; }' is not assignable to type 'never'.`
- pin 側: 同テスト 34-43 行目が `PayloadForType<'GET_CONTENT'>` を never と pin (37 行目 `const assertNever: never = 1 as Payload`)
- 製品側: `src/background/messageTypes.ts:63-67` の GetContentMessage は 2026-09-22 (v6.9.16、コミット 5239d7c2d、アーカイブ済 PBI 2026-09-22-04) から `payload?: { cleanseMode?: RegenerateCleanseMode }` を持つ。tabs.sendMessage 専用の one-shot cleanseMode override で、実送信者は `src/background/regenerateContentFetcher.ts`
- 契約の二層構造: GET_CONTENT は content script へ chrome.tabs.sendMessage で直接配送され、SW registry は処理しない (`src/messaging/messageTypeRegistry.ts` のコメント参照)。実行時契約 (NO_PAYLOAD_TYPES に GET_CONTENT が含まれる、SW 境界で payload 付きを拒否) は正しいまま不変。衝突は型レベルの pin 選択に限られる

## 意思決定ゲート (実装前の必須判断)

| Option | 内容 | 長所 | 短所 | 推奨度 |
|---|---|---|---|---|
| A: pin 更新 | never-pin を「payload は optional かつ `{ cleanseMode?: RegenerateCleanseMode }` に限定」へ更新。実行時断言は全維持 | tabs path の実態に型が合う。変更最小。baseline 0 化 | GET_CONTENT 限定で型レベルの「うっかり payload 防御」が緩む (実行時防御は残る) | ◎ 推奨 |
| B: 型分割 | tabs 専用 envelope と SW envelope を分離し、PayloadForType は SW 側のみ対象化 | SW registry 契約の型意味論を純化。防御力も回復 | payloadMap / registry / types.ts の配線変更が大きい (Effort 5 以上に膨らむ) | ○ 将来拡張時 |
| C: 現状維持 | baseline 1 を pin し続ける | 変更ゼロ | gate が 1 件を常時許容し、offsetting な悪化 (古い 1 件を消して新しい 1 件を足す) を見逃す | × 非推奨 |

推奨: Option A。never-pin の目的 (うっかり payload 付与の検出) は実行時断言と narrowed literal 型 `{ cleanseMode?: RegenerateCleanseMode }` でも維持され、tabs path の実態と一致するから。

## BDD受け入れシナリオ (Option A 採用時)

```gherkin
Scenario: 型 pin が tabs path の現行契約と一致する
  Given uniformity テストの GET_CONTENT pin が Option A で更新されている
  When  npm run type-check:test を実行する
  Then  型エラーは 0 件である

Scenario: 実行時契約 (SW 境界) は 1 行も変わらない
  Given uniformity テストの GET_CONTENT pin が更新されている
  When  同テストの実行時断言を確認する
  Then  NO_PAYLOAD_TYPES に GET_CONTENT が含まれる断言が維持されている
  And   bare envelope が isServiceWorkerRequest を通る断言が維持されている
  And   payload 付きが isServiceWorkerRequest に拒否される断言が維持されている

Scenario: baseline が 0 になる
  Given 型エラーが 0 件になった
  When  testDir/type-check-baseline.json を確認する
  Then  maxErrors は 0 に引き下げられている
```

## 受け入れ基準 (Option A 採用時)
- [x] `PayloadForType<'GET_CONTENT'>` の pin が「optional かつ `{ cleanseMode?: RegenerateCleanseMode }` に限定」を表現し、テスト名とコメントも二層契約 (tabs path / SW 境界) を説明する形に更新
- [x] 実行時断言 (NO_PAYLOAD_TYPES contains / bare envelope 通過 / payload 拒否 / キー ['type']) は 1 行も変更しない
- [x] CHECK_DOMAIN 等の他型の never-pin は変更しない
- [x] `src/background/regenerateContentFetcher.ts` の実送信挙動は不変 (製品コード無変更)
- [x] `npm run type-check:test` が 0 エラー、`testDir/type-check-baseline.json` を maxErrors 0 に引き下げ、`npm run validate` 全緑

## 実装結果 (2026-12-02)

- 採用: Option A (ユーザー指示「01と02を実施」による推奨案採用)。コミット `bf41d90` (test(messaging))
- `expectTypeOf<Payload>().toEqualTypeOf<{ cleanseMode?: RegenerateCleanseMode }>()` で pin し、テスト名と二層契約コメント (tabs path は型レベル / SW 境界は実行時) を更新
- 実行時断言 4 件は 1 行も変更なし。他型 never-pin、製品コード無変更
- `type-check:test` 0 エラー、baseline maxErrors 1 → 0、validate 全緑 (19,504 tests)

## 技術的考慮事項

- Option A の pin 表現案: expectTypeOf (vitest 組み込み、新規依存なし) で `PayloadForType<'GET_CONTENT'>` が `{ cleanseMode?: RegenerateCleanseMode }` と等しいことを pin、または optional プロパティの存在を型で断言するパターン。現行の TS2322 文面が期待型をそのまま示すため、実装者は上記「背景と事実」から期待型を確認できる
- 実行時契約を動かさない理由: SW 境界での payload 拒否は「GET_CONTENT は SW で処理しない」という配送設計の pin であり、tabs path の型緩和とは無関係。両者を混同しないようテスト内コメントで層を明記する
- 意思決定の記録: 採用 Option と理由を本 PBI か 00-INDEX 備考に残す

## 実装者向け注記
- フェーズ 0 (既実装確認) 2026-12-02 実施済み: 製品型は既に optional payload を持つ (v6.9.16 から)。本 PBI は「新規実装」ではなく「pin と製品型の整合」タスク
- 本 PBI は意思決定ゲート通過まで実装しない (Option 選定はリポジトリオーナー判断)
- 出所: なぜなぜ分析テーマ B。台帳: [2026-12-02-00-backlog-followup-1202.md](2026-12-02-00-backlog-followup-1202.md)
