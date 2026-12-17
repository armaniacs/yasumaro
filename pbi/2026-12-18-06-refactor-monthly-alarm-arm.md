# PBI: 月次レビュー alarm の設置手順を単一関数へ集約し、再予約に有効判定を通す

## ユーザーストーリー
yasumaro の保守担当者として、月次レビュー alarm の「次の 1 日 09:00 に据える」手順が 1 関数だけに存在してほしい、なぜなら install (`installReviewSummary`) と発火後の再予約 (run 行の `finally`) がそれぞれ clear + create を手書きしており、再予約側が `REVIEW_SUMMARY_ENABLED` の有効判定を通らないため、機能を無効化した後も毎月 1 回空振りの起床が残り、時刻リテラル `9, 0` も 3 箇所に散っているから。

## 優先度
- RICE スコア: 4.00 (Reach 4 × Impact 1 × Confidence 1.0 ÷ Effort 1)
  - Reach 4: alarm 設置は SW 起動のたびに全ユーザーで走る
  - Impact 1: 無効化後の空振り起床と重複 install の解消。ユーザー可視の生成内容は変えない
  - Confidence 1.0: コードで確定 (install と再予約の二重実装、install フックの二重、事実誤認コメントはいずれも実在を確認済み)
  - Effort 1: 単一関数への集約 + 定数化 + install フック整理 + コメント修正
- 実行順 NN06。NN03 が同じ `reviewSummaryGenerator.ts` の本体を触るため、コメント修正のみの本 PBI を NN03 より先に実施する
- 出所: [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) テーマ5

## 背景 (2026-12-18 調査)
- install 経路: `src/background/scheduling/alarmRegistry.ts:177-193` の `installReviewSummary(settingsReader)`。`:179-183` で `REVIEW_SUMMARY_ENABLED` が false なら週次・月次を `clear` して return。`:190-191` で月次を `clear` してから `create({ when: getNextMonthFirstDayAt(9, 0) })` (periodInMinutes なしの one-shot)
- 再予約経路: 同ファイル `:232-247` の `REVIEW_MONTHLY_ALARM` run 行。`generateMonthlySummary()` を呼び、`finally` の `:243-244` に同じ `clear` + `create({ when: getNextMonthFirstDayAt(9, 0) })` を手書きしている。ここに有効判定が無いため、無効化後も毎月 1 回起床し、生成側は `disabled` を返して終わる
- 時刻リテラル `9, 0` が 3 箇所: `:185` (週次 `getNextMondayAt`)、`:191` (install 月次)、`:244` (再予約月次)
- install フックの二重: `:228-231` (週次行) と `:233-235` (月次行) の両方に `install: () => installReviewSummary(deps.settingsReader)` が付く。`installAll` (`:301-313`) は行を順に回すだけで重複排除しないため、起動ごとに `installReviewSummary` が 2 回走り、clear + create が計 4 回、INFO ログも 2 行出る。この二重は 2026-10-03 (commit c5821fa9) から既存
- 事実誤認のコメント: `src/background/reviewSummaryGenerator.ts:529-535` は「buildCompletedMonthPeriod is the monthly counterpart: the generator and the alarm re-arm derive the same completed-month 'YYYY-MM' marker from it」と主張するが、alarm 側は `getNextMonthFirstDayAt` (`alarmRegistry.ts:206-213`) しか使っておらず `buildCompletedMonthPeriod` を import していない。import しているのはテスト `src/background/__tests__/reviewSummaryMonthlyPeriod.test.ts:12-15` のみ
- 週次の対比: `getNextMondayAt` (`:195-204`) は `periodInMinutes: 7 * 24 * 60` の定期 alarm。月次だけが one-shot + 再予約という違いは本物であり、統合対象ではない。再予約から install 全体を呼ぶと週次まで clear + create され、定期スケジュールがリセットされる
- SW 起動経路: `entrypoints/background/index.ts:30-33` と `src/background/service-worker.ts:109-111` が `init()` 経由で `alarmRegistry.installAll()` を呼ぶ。alarm 自体は SW 終了後も残る
- 既存テスト: `src/background/__tests__/alarmRegistry.test.ts` が install の clear/create と月次再予約を固定している。再予約系の 2 件 (`:452-518`) は `makeDeps()` 既定の `settingsReader: makeReader(false)` のまま create を期待しており、本修正で有効側 (`makeReader(true)`) に切り替える必要がある

## ビジネス価値
- 無効化した機能が毎月 1 回 SW を起こす経路が消える (無効時は alarm を作らない)
- 起動ごとの重複 install が消え、clear + create の回数とログ行が半分になる
- 時刻リテラルの単一情報源化により、発火時刻の変更が 1 行の編集で済む
- 測定方法: 無効設定での `installAll` と `handleAlarm` が create を 0 回にすること、`installAll` 1 回あたりの review alarm の create が各 1 回であること、`grep -n "9, 0" src/background/scheduling/alarmRegistry.ts` が 0 行、`npm run validate` 緑

## BDD受け入れシナリオ

```gherkin
Scenario: 無効化された状態で月次 alarm が発火しても再予約されない
  Given REVIEW_SUMMARY_ENABLED が false である
  When yasumaro-review-monthly の発火が registry に届く
  Then generateMonthlySummary が呼ばれる
  And yasumaro-review-monthly は clear される
  And yasumaro-review-monthly の create は呼ばれない

Scenario: 有効な状態での発火は次の 1 日 09:00 に再予約される
  Given REVIEW_SUMMARY_ENABLED が true である
  When yasumaro-review-monthly の発火が registry に届く
  Then yasumaro-review-monthly が clear された後に create される
  And create の spec は when のみを持ち periodInMinutes を持たない
  And when は未来の 1 日 09:00 である

Scenario: 起動時の install が alarm ごとに 1 回だけ走る
  Given REVIEW_SUMMARY_ENABLED が true である
  When installAll を 1 回実行する
  Then yasumaro-review-weekly の create は 1 回である
  And yasumaro-review-monthly の create は 1 回である
  And "Review summary alarms installed" のログは 1 行である

Scenario: 無効な状態の起動は両方の alarm を消して作らない
  Given REVIEW_SUMMARY_ENABLED が false である
  When installAll を 1 回実行する
  Then yasumaro-review-weekly と yasumaro-review-monthly が clear される
  And どちらの create も呼ばれない
```

## 受け入れ基準
- [ ] `armMonthlyReviewAlarm(settingsReader)` が存在し、「clear -> 有効判定 -> create (次の 1 日 09:00)」を 1 箇所に持つ。install フックと月次 run の再予約の両方がこの関数を呼び、clear + create の手書きが他に残っていない
- [ ] 発火時刻が `REVIEW_FIRE_HOUR` / `REVIEW_FIRE_MINUTE` の名前付き定数 1 箇所に集約され、`grep -n "9, 0" src/background/scheduling/alarmRegistry.ts` が 0 行になる
- [ ] 再予約が有効判定を通る。無効設定で月次発火を流すと `generateMonthlySummary` は呼ばれるが `create` は呼ばれず、既存 alarm が clear されたままになる
- [ ] install フックの二重が解消される。`installAll` 1 回あたりの `yasumaro-review-weekly` と `yasumaro-review-monthly` の create が各 1 回、INFO ログが 1 行になる
- [ ] 週次 alarm の spec (`when` + `periodInMinutes: 7 * 24 * 60`) と、再予約が週次 alarm に触れないことが既存テストで維持される
- [ ] `src/background/reviewSummaryGenerator.ts:529-535` のコメントが実装に一致する (alarm 側は `getNextMonthFirstDayAt` のみを使い、`buildCompletedMonthPeriod` を共有しない)。generator の diff はコメント行だけで、関数本体と export に変更がない
- [ ] 無効設定での `installAll` は両 alarm を clear し create を呼ばない (既存テストの期待値を維持)
- [ ] `npm run validate` 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (alarm の設置手順の集約と有効判定の追加のみ。発火時刻・生成内容は不変)

### 統合テスト
- `src/background/__tests__/alarmRegistry.test.ts` の review-summary 節を拡張し、`installAll` 経由で「有効: 各 alarm の create が 1 回」「無効: clear のみ」を固定する
- 月次発火の再予約 2 件 (`:452-518`) を `makeReader(true)` に切り替え、無効版の新規 1 件 (create されない) を追加する
- 生成失敗時 (`generateMonthlySummary` が reject) でも有効なら再予約される既存期待を維持する

### 単体テスト
- `getNextMonthFirstDayAt` の既存テスト (`src/background/__tests__/reviewSummaryMonthlyPeriod.test.ts`) を無変更で緑のまま通す (日時計算は触らない)
- `armMonthlyReviewAlarm` の判定マトリクス (有効 / 無効) を clear と create の呼び出しで固定する

## 実装アプローチ
- **Outside-In**: 「無効設定で月次発火 -> create が呼ばれない」を Red で先に書き、`armMonthlyReviewAlarm` を導入して Green にする。次に「`installAll` 1 回で create 各 1 回」を Red にして install フックの二重を外す
- **Refactor parity pin**: `getNextMonthFirstDayAt` の計算と `generateMonthlySummary` の呼び出し位置は動かさない。既存の日時テストと生成テストが無変更で緑であることを parity とする
- 統合方針の判断: 週次の install と月次の install を `installWeeklyReviewAlarm` / `armMonthlyReviewAlarm` に分け、各 table 行が自分の alarm だけを install する形にする。単一の `installReviewSummary` を週次行だけに残す案も取れるが、月次行の install が表から消えて「1 行 = 1 alarm の所有」という本モジュールの前提が崩れるため採らない。分割後は設定読み出しが install あたり 2 回になるが、現状も二重 install で 2 回読んでおり、回数は増えない

## 見積もり
1 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。NN03 (同 generator の本体変更) より先に実施し、コメント修正の衝突を避ける
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。SW の起床回数は減る方向にのみ変化する
- privacy: 閲覧履歴・記録データの移動なし。保存キーの追加・変更なし
- 失敗時の扱い: `armMonthlyReviewAlarm` が設定読み出しで throw すると、再予約は行われず alarm は消えたままになる。これは無効時と同じ fail-closed の帰結で、次の SW 起動時の `installAll` が復旧させる (5 分周期の offline-retry / digest batch alarm が SW を起こすため、停止は長く続かない)。この帰結をコメントに残し、無言の握りつぶしは行わない

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-18 時点)
```bash
sed -n '177,193p' src/background/scheduling/alarmRegistry.ts       # installReviewSummary と有効判定
sed -n '227,247p' src/background/scheduling/alarmRegistry.ts       # 週次・月次の table 行と再予約
sed -n '301,313p' src/background/scheduling/alarmRegistry.ts       # installAll (重複排除なし)
sed -n '529,535p' src/background/reviewSummaryGenerator.ts         # 事実誤認コメント
sed -n '440,520p' src/background/__tests__/alarmRegistry.test.ts   # 月次再予約のテスト 2 件
sed -n '548,600p' src/background/__tests__/alarmRegistry.test.ts   # install のテスト 3 件
sed -n '84,108p' src/background/__tests__/alarmRegistry.test.ts    # makeDeps の既定は makeReader(false)
grep -n "9, 0" src/background/scheduling/alarmRegistry.ts          # 時刻リテラル 3 件
grep -n "install: () => installReviewSummary" src/background/scheduling/alarmRegistry.ts
grep -rn "buildCompletedMonthPeriod" src/ --include="*.ts"         # generator とテストのみ
grep -rn "installAll()" entrypoints/background/index.ts src/background/service-worker.ts
```

### 実装手順
1. `REVIEW_FIRE_HOUR = 9` / `REVIEW_FIRE_MINUTE = 0` を alarm 名定数の隣に置き、`getNextMondayAt` と `getNextMonthFirstDayAt` の呼び出しを定数に置き換える
2. `armMonthlyReviewAlarm(settingsReader)` を追加する: `REVIEW_MONTHLY_ALARM` を clear -> `settings[StorageKeys.REVIEW_SUMMARY_ENABLED]` を見る -> 有効なら `create({ when: getNextMonthFirstDayAt(REVIEW_FIRE_HOUR, REVIEW_FIRE_MINUTE) })`、無効なら何も作らない
3. 週次側を `installWeeklyReviewAlarm(settingsReader)` に切り出し、無効時は週次だけを clear する
4. 週次行の install を `installWeeklyReviewAlarm`、月次行の install を `armMonthlyReviewAlarm` に差し替える (これで起動時の二重 install が消える)
5. 月次 run の `finally` を `await armMonthlyReviewAlarm(deps.settingsReader)` に置き換える。`generateMonthlySummary` の呼び出し位置と `try` / `finally` の構造は変えない
6. `src/background/reviewSummaryGenerator.ts:533-534` の 2 行を実装に合わせて書き換える (alarm 側は `getNextMonthFirstDayAt` のみを使い、`buildCompletedMonthPeriod` は generator とテストが使う)。他の行は触らない
7. テスト: 月次再予約の 2 件を `makeReader(true)` にし、無効時に create されない 1 件と、`installAll` 1 回で create が各 1 回になる 1 件を追加する
8. `npm run validate` 全緑

### 落とし穴
- **月次発火中の無効化は install が回収する**: 設定を無効化した直後に月次 alarm が発火すると、再予約はその時点の設定を読む。無効を読めば作らないが、有効を読んだ場合は alarm が作り直される。最終的な回収は次回 SW 起動時の `installAll` の install フック (無効判定で clear) が担う。テストで固定するのは「無効を読んだら作らない」であり、「無効化と発火の同時刻競合」を排他制御で解こうとしないこと
- **週次 alarm の定期スケジュールを再予約経由でリセットしない**: `armMonthlyReviewAlarm` から `installWeeklyReviewAlarm` を呼ばない。呼ぶと毎月 `yasumaro-review-weekly` が clear + create され、`when` と periodInMinutes の起点が作り直されて曜日がずれる。月次の再予約が触るのは `REVIEW_MONTHLY_ALARM` のみ
- **再予約テストの既定設定を取り違えない**: `makeDeps()` の既定 `settingsReader` は `makeReader(false)`。既存の再予約テスト 2 件はこの既定のまま create を期待しているため、修正後は必ず `makeReader(true)` を明示する。既定のまま緑になる書き方 (create を緩く期待する) にしない
- **alarm 名の文字列を変えない**: `yasumaro-review-weekly` / `yasumaro-review-monthly` は既存テストで固定されている。本 PBI は設置手順の集約であり、名前の変更は挙動変更 PBI の領分

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: CHANGELOG [Unreleased]。check-docs-chars 緑
- [ ] `npm run validate` 緑
