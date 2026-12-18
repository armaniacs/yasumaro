# PBI: E2E の extension context 起動コストを共有して削る

## ユーザーストーリー
変更を出す開発者として、E2E の待ち時間をテストの中身に見合う長さにしてほしい。なぜなら、253 テストの大半が 1〜2 秒で、そのほとんどが毎回のブラウザ起動に消えていると、テストを足すほど待ち時間だけが増えるから。

## ビジネス価値
E2E の wall 時間の約 6 割はテスト本体ではなく extension context の起動。PR ごとの待ち時間を削り、テスト追加の心理的コストを下げる。

## 実測（2026-12-18、run 50298519844 の `test` ジョブ）

| 指標 | 実測 |
|---|---|
| E2E ステップ | 528s（テスト本体の合計 519.5s、実質直列） |
| テスト数 | 253（`--grep @extension` 時代。現行は project 明示 + `grepInvert` + `--grep-invert @requires-ai` で 185。重複 68 を除去、未実行だった `@interaction` 単独の 4 は実モデルが要るためタグで除外） |
| 1 テストの中央値 / 平均 / p90 | 1.60s / 2.05s / 2.70s |
| 2 秒未満のテスト | 181 件（251.9s） |
| context 起動の見積もり | 1 テストあたり 1.0〜1.3s（SW 登録待ち 200ms ポーリング込み） |
| 起動に消えている時間の見積もり | 253 × 約 1.2s = 約 300s（519.5s の約 58%） |

シャード化（同日の CI 変更。ADR 2026-09-26 追記 2026-12-18）で wall は分散したが、テスト本体の総量は変わっていない。1 シャードあたりの時間をさらに削るには起動回数そのものを減らす必要がある。

## BDD受け入れシナリオ

```gherkin
Scenario: 同じファイル内の複数テストが context を共有する
  Given storage を初期化した extension context がある
  When  同じ spec ファイルの次のテストを実行する
  Then  前のテストが書いた storage は観測されず、初期状態から始まる
  And   起動はファイルあたり 1 回に収まる

Scenario: 共有が安全でない spec は従来どおり分離される
  Given テストが extension の storage やブラウザ状態を復元不能に変える
  When  その spec を実行する
  Then  テストごとに新しい context が起動される（明示的なオプトアウト）

Scenario: 計測が退行を検知する
  Given 共有化を入れた実装がある
  When  E2E を実行する
  Then  テスト本体の合計時間と起動回数が計測され、起動回数がテスト数を超えない
```

## 受け入れ基準
- [ ] 共有 context を使う fixture が追加され、既定は「ファイル単位で 1 context」になる（テストごとの起動は明示オプトアウト）
- [ ] 共有 context を使う spec は、テスト間に storage のリセット（またはスナップショット復元）を挟み、前のテストの書き込みが次に漏れない
- [ ] `launchExtensionContext` の seed policy（`synthesize` / `empty`）が共有時にも保たれる。`addInitScript` は context 単位なので、テストごとに種を変える spec は分離を選ぶ
- [ ] 計測値を出す仕組みがある（起動回数 / テスト本体合計）。退行時に気づけること
- [ ] `testDir/e2e` の主要 spec が緑のまま。共有で落ちる spec は理由つきで分離側へ戻す
- [ ] シャード数と `workers: 1` の制約（許可 loopback 4 ポート）を壊さない

## テスト戦略
- Red: 共有 context fixture を使う最小 spec を追加し、2 つ目のテストで前のテストの storage が見えてしまうことを再現する
- Green: テスト間リセットを入れて通す
- 退行: 既存 spec 群を共有 fixture へ移すのは段階的に行い、各段階でフル E2E（3 シャード）を回して所要時間を記録する

## 実装手順
1. `testDir/e2e/fixtures/launchExtensionContext.ts` の起動経路を worker-scoped fixture から呼べる形に分ける
2. ファイル単位の context fixture を追加し、テスト間の storage リセット（または初期スナップショット復元）を実装する
3. 既に `popup-shared.fixture` / `dashboard-shared.fixture` を使っている spec から移す（共有の前提が既にある）
4. 起動回数とテスト本体合計を計測して ADR 追記に記録する
5. 移せない spec を列挙し、理由を fixture 側のコメントに残す

## 落とし穴
- **storage のシードが context 単位。** `addInitScript` はページ生成のたびに走るが、`chrome.storage` の書き込みは context に残る。テストごとに種が違う spec を共有すると、前のテストの種が次に効く
- **service worker の状態。** alarm・checkpoint・再試行マーカーが context に残る。時間に依存する spec（stay/scroll/flood-guard）は分離を維持する
- **失敗時の切り分けが難しくなる。** 共有 context では失敗が前のテストに由来しうる。失敗テストの直前で storage をダンプするなど、診断材料を先に入れる
- **PID/ポート。** 共有しても 1 プロセスなのでポート制約は悪化しないが、`workers` を上げる変更と混ぜない

## 見積もり
8pt / 依存: なし（CI のシャード化とは独立）。着手前に 3〜5 spec で試作し、実測で削減幅を確認してから全件展開する

## Definition of Done
- [ ] 共有 fixture と分離オプトアウトが実装され、既定が共有になっている
- [ ] E2E 3 シャードが全緑。所要時間の前後比較が PR 本文にある
- [ ] 起動回数・テスト本体合計の計測が記録されている
- [ ] ADR 2026-09-26 に実測と判断を追記
