# PBI: レビューサマリ結果の語彙を dashboard の 1 表へ集約し、型防護の外にある 3 表を廃止する

## ユーザーストーリー
yasumaro の保守担当者として、レビューサマリの結果 reason を dashboard が 1 つの表だけで解釈するようになってほしい、なぜなら現状は `ReviewSummaryResultReason` (8 値 union) の語彙が `src/dashboard/reviewSummaryHandler.ts` で 3 つの表 (`KNOWN_REASONS` / `REASON_MESSAGES` / `ERROR_REASONS`) に再定義され、うち 2 つは手書きの `ReadonlySet<string>` で型と機械的に対応しておらず、新 reason を追加したときに「一律 no-history と誤案内」「失敗が info 表示」のどちらも型検査で止まらないから。

## 優先度
- RICE スコア: 6.00 (Reach 6 × Impact 2 × Confidence 1.0 ÷ Effort 2)
  - Reach 6: サマリ生成は dashboard と週次バッチの両導線に効き、reason 追加のたびに再発する
  - Impact 2: 失敗が「履歴なし」と誤案内される表示バグの再発を型で止める
  - Confidence 1.0: コードで確定 (3 表・手書きキャスト・兄弟 gateway の流儀はいずれも実在を確認済み)
  - Effort 2: handler 1 ファイルの表統合 + テスト 2 本 + 型 pin
- 実行順 NN04。依存なし (NN03 は wire 契約を変えないと確定済み)
- 出所: [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) テーマ2

## 背景 (2026-12-18 調査)
- 型 owner: `src/messaging/types.ts:332-346` の `ReviewSummaryResultReason` (8 値 union: generated / disabled / no-consent / already-generated / no-history / query-failed / ai-failed / download-failed) と `ReviewSummaryResult { generated: boolean; reason: ReviewSummaryResultReason }`。中立 messaging 層が owner である理由 (background への import が層 pin で禁止) は `:325-331` のコメントに明記されている
- wire 契約: `src/messaging/types.ts:375` の `ResponseForType<'GENERATE_REVIEW_SUMMARY'>` は `{ success: true; generated: boolean; reason: ReviewSummaryResultReason }`。`reason` が必須なので `generated` は判別子の重複 (本 PBI では契約を変えない)
- dashboard 側の二重・三重定義: `src/dashboard/reviewSummaryHandler.ts`
  - `:27-36` `KNOWN_REASONS: ReadonlySet<string>`: union の 8 値を手書きで再スペル。型と機械的に対応していない
  - `:39-66` `REASON_MESSAGES: Record<ReviewSummaryResultReason, { key; fallback }>`: 型が網羅を強制する唯一の表
  - `:69` `ERROR_REASONS: ReadonlySet<string>`: 同じ語彙の部分集合 (3 値) を手書き。severity がこの表だけにある
  - `:85-97` `messageTransport.send(...)` の戻りを `as { success: boolean; generated?: boolean; reason?: string }` で受けてから `KNOWN_REASONS.has()` で絞る。`ResponseForType` を捨てている
  - `:92-97` 未知 reason は `generated === true` なら `'generated'`、そうでなければ `'no-history'` に落ちる。失敗を「履歴なし」と誤案内する
- 兄弟 gateway は `ResponseForType` を基に受ける: `src/messaging/regenerateSummaryGateway.ts:29`、`src/messaging/researchReportGateway.ts:32`、`src/messaging/askHistoryGateway.ts:26`。この 1 箇所だけ流儀から外れている
- 送信側: `src/background/handlers/systemHandlers.ts:375-386` が generator の結果をそのまま返す。`src/background/reviewSummaryGenerator.ts` は 9 箇所の return すべてで `{ generated, reason }` を対で返す (`:387,397,408,418,423,443,467,495,498`)
- 消費者ごとに信じる項目が違う: dashboard は reason 優先、バッチは `generated` のみ (`src/background/scheduling/digestBatchAlarm.ts:247`)
- 3 表を参照するテストは 0 件 (grep 済み)。既存 `src/dashboard/__tests__/reviewSummaryHandler.test.ts:104-126` は reason ごとに個別断言するだけで、表のキー集合一致を pin していない。`:128-140` は未知 reason を「no-history 文言」に固定しており、`:142-154` は reason 無し + `generated: true` を generated として扱う互換を固定している
- 既知の仕様: 古い service worker と新しい dashboard の組み合わせでも表示が壊れないよう、未知 reason は汎用文言へフォールバックする必要がある (互換の維持は必須。クラッシュ禁止)

## ビジネス価値
- 語彙の定義箇所が 3 表から 1 表に減り、新 reason 追加時の必須編集点が「union + 表 1 行」に固定される
- 「失敗を履歴なしと誤案内する」表示バグの再発経路が型で塞がれる (未知 reason は汎用の失敗文言 + 診断ログへ)
- 兄弟 gateway と同じ `ResponseForType` 由来の受け方に揃い、wire 契約の変更が dashboard に型エラーとして届くようになる
- 測定方法: union に 9 値目を足すと `satisfies` の網羅検査とキー集合 pin が赤になること、未知 reason の応答で汎用文言 + error 表示になること、既知 7 reason の表示が byte-identical であること、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: 新 reason が表に無ければ pin が赤になる
  Given ReviewSummaryResultReason に 9 値目 'quota-failed' を追加した
  When 型検査とレビューサマリ handler のテストを実行する
  Then REASON_MESSAGES の網羅検査 (satisfies) が不足キーとして失敗する
  And 表のキー集合と union の一致を pin するテストが赤になる
  And 表に行を追加しなければ npm run validate は緑にならない

Scenario: 古い service worker が未知 reason を返してもクラッシュせず汎用文言を出す
  Given dashboard が知らない reason 'something-new' を返す service worker が動いている
  When 生成ボタンを押して応答を受け取る
  Then 例外を投げずに汎用の失敗文言 (既存キー reviewSummaryFailed) を表示する
  And className は 'error' になる
  And 診断用に未知 reason の値がログに残る

Scenario: 既知 reason の表示は従来と同一のまま
  Given service worker が disabled / no-consent / already-generated / no-history / query-failed / ai-failed / download-failed / generated のいずれかを返す
  When 生成ボタンを押して応答を受け取る
  Then 表示文言と className (success / info / error) は変更前と 1 文字も変わらない

Scenario: reason 無しの成功応答は従来どおり生成成功として扱う
  Given 旧 service worker が { success: true, generated: true } のみを返す
  When 生成ボタンを押して応答を受け取る
  Then 'Summary generated.' と className 'success' を表示する (互換維持)

Scenario: severity が表から決まり ERROR_REASONS が不要になる
  Given ERROR_REASONS を削除し行ごとの severity に畳んだ
  When query-failed / ai-failed / download-failed を返す
  Then 3 件とも className 'error' になる
```

## 受け入れ基準
- [ ] `REASON_MESSAGES` が唯一の表になり、各行が `key` / `fallback` / `severity` ('success' | 'info' | 'error') を持つ。`ERROR_REASONS` は削除され、className は表の severity から決まる
- [ ] `KNOWN_REASONS` は手書き Set ではなく `REASON_MESSAGES` のキーから導出される (`Object.keys` 由来)。union の値を handler 内で再スペルした箇所が 0 になる
- [ ] 表のキー集合と `ReviewSummaryResultReason` の一致が型 (`satisfies Record<ReviewSummaryResultReason, ...>`) とテスト (キー集合 pin) の両方で固定される。union に値を足すとどちらかが赤になることを Red で確認済み
- [ ] レスポンスは `ResponseForType<'GENERATE_REVIEW_SUMMARY'>` を基に受け、legacy 互換のため `reason` のみ `string` へ widen する。手書きの shape 再宣言 (`as { success: boolean; generated?: boolean; reason?: string }`) が消える
- [ ] 未知 reason のときの表示が「履歴なし」ではなく汎用の失敗文言になり、className は 'error'、未知の reason 値は 1 回だけログに残る。例外は投げない
- [ ] reason 無し + `generated: true` は従来どおり generated として扱う (旧 service worker 互換を落とさない)
- [ ] 既知 7 reason + generated の文言と className が変更前と byte-identical であることがテストで固定される
- [ ] npm run validate 緑 (新規テストは Red→Green を確認、既存テストの期待値変更は「未知 reason の文言」1 件のみ)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (dashboard 内の表示ロジックのみ。wire 契約・background の生成経路は不変)

### 統合テスト
- 既存 `src/dashboard/__tests__/reviewSummaryHandler.test.ts` の `describe.each` (既知 7 reason) が無変更で緑。これが parity の本体
- `:128-140` の未知 reason テストだけを新しい期待値 (汎用失敗文言 + 'error') に書き換える。削除はしない
- `:142-154` の reason 無し + generated 互換テストは無変更で緑のまま残す

### 単体テスト
- 表のキー集合 pin: `Object.keys(REASON_MESSAGES)` が `ReviewSummaryResultReason` の全値と一致することを断言する。union に 9 値目を足すと赤になることを先に確認する (Red)
- 表の全域走査: 全キーについて `key` が空でないこと、severity が 3 値のいずれかであることを断言する (表の行追加漏れを実行時にも検出)
- 未知 reason 経路: `{ success: true, generated: false, reason: 'something-new' }` で汎用失敗文言 + 'error' + ログ 1 回
- 未知 reason + `generated: true` 経路: generated として扱う (互換の境界値)

## 実装アプローチ
- **Outside-In**: まずキー集合 pin を書き、union に一時的な 9 値目を足して赤を確認してから実装に入る (pin が本当に効いていることの証明)。次に未知 reason の期待値を新しい文言へ書き換えて赤にし、handler を直して緑にする
- **Refactor parity pin**: 既知 7 reason の `describe.each` が無変更で緑であることを、リファクタ前後で同じ期待値のまま通すことで parity とする。期待値を緩めない
- 表の統合後、`generateReviewSummary` の分岐は「reason を narrow する」「行を引く」「severity を className に写す」の 3 段に揃え、`if (reason === 'generated')` の特例を消す

## 見積もり
2 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。NN03 は wire 契約 (`types.ts:375`) を変えないと確定済みのため、本 PBI とファイルが重ならない
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。バンドルサイズは微減 (Set 2 つ削除)
- privacy: 閲覧履歴・記録データの移動なし。API キー handling の変更なし
- i18n: 未知 reason の文言は既存キー `reviewSummaryFailed` (`public/_locales/en/messages.json:203` / `ja/messages.json:203`) を再利用する。新キーを足す場合のみ両 locale の追加が必要で、`check-docs-chars` と i18n キー検査の対象になる
- `generated: boolean` と `reason` の重複は本 PBI では解消しない。バッチ消費者 (`digestBatchAlarm.ts:247`) が `generated` のみを読むため、契約変更は別 PBI の範囲
- severity の値を 'success' まで含めるのは、現行の `if (reason === 'generated') 'success'` 特例を表へ畳んで byte-identical を保つため。'info' / 'error' の 2 値にすると generated の分岐が残る

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-18 時点)
```bash
sed -n '332,346p' src/messaging/types.ts        # ReviewSummaryResultReason (8 値 union) と ReviewSummaryResult
sed -n '375p' src/messaging/types.ts            # wire 契約 (reason 必須)
sed -n '22,105p' src/dashboard/reviewSummaryHandler.ts   # 3 表と手書きキャスト、未知 reason の倒れ先
sed -n '25,35p' src/messaging/regenerateSummaryGateway.ts # 兄弟 gateway の ResponseForType の使い方
sed -n '380,388p' src/background/handlers/systemHandlers.ts # 送信側 (generated と reason を対で返す)
sed -n '240,250p' src/background/scheduling/digestBatchAlarm.ts # generated のみを読む消費者
sed -n '100,155p' src/dashboard/__tests__/reviewSummaryHandler.test.ts # 既存の reason 別断言と互換テスト
sed -n '203,205p' public/_locales/en/messages.json # reviewSummaryFailed (未知 reason の再利用候補)
sed -n '203,205p' public/_locales/ja/messages.json
grep -rn "KNOWN_REASONS\|ERROR_REASONS\|REASON_MESSAGES" src   # 3 表の参照箇所 (現状 handler のみ)
grep -rn "ReviewSummaryResultReason" src | head -n 20          # union の利用者全数
grep -rn "GENERATE_REVIEW_SUMMARY" src --include="*.ts" | head -n 20 # 送受信の全経路
```

### 実装手順
1. キー集合 pin テストを書く。union に一時的な 9 値目を足して赤を確認し、追加を戻す (pin の有効性を先に証明する)
2. `REASON_MESSAGES` を `satisfies Record<ReviewSummaryResultReason, ReviewSummaryMessageRow>` で宣言し、各行に severity を足す。`ERROR_REASONS` を削除する
3. `KNOWN_REASONS` を `Object.keys(REASON_MESSAGES)` 由来に置き換える (手書きの 8 値リストを消す)
4. 未知 reason の期待値を汎用失敗文言 + 'error' に書き換えて赤を確認し、フォールバック行 + 診断ログを実装して緑にする
5. レスポンス受け取りを `ResponseForType<'GENERATE_REVIEW_SUMMARY'>` 由来の型に置き換え、`reason` だけ widen する
6. `describe.each` の既知 7 reason が無変更で緑であることを確認し、`npm run validate` 全緑

### 落とし穴
- **`Object.keys` の型を過信しない**: `Object.keys` は `string[]` を返すため、絞り込み側で `as ReviewSummaryResultReason` のキャストが 1 箇所残る。キャストは「表のキー由来である」ことが型で自明な 1 行に閉じ込め、union の値をもう一度手書きしない
- **互換の倒れ先を消さない**: reason 無し + `generated: true` は generated として扱う経路を残す。ここを汎用失敗に倒すと旧 service worker で成功表示が壊れる
- **未知 reason を握り潰さない**: 汎用文言に倒すだけでなく reason の値をログに残す。残さないと次に語彙が増えたとき原因が追えない
- **既知 reason の期待値を緩めない**: `toContain` の検索語を短くする・className の断言を消すといった緩和は parity を壊す。文言変更は未知 reason の 1 件に限定する
- **`generated` の重複解消に手を出さない**: バッチ消費者が `generated` を読むため、契約からの削除は別 PBI

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: 必要なら CHANGELOG [Unreleased] のリファクタリング節。check-docs-chars 緑
- [ ] npm run validate 緑
