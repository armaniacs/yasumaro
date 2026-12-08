# PBI: サマリを作れなかった理由が分かり、AI の失敗はやり直せる

## ユーザーストーリー
振り返りサマリを使う利用者として、生成されなかった理由を知りたい。なぜなら、何を直せばよいか分からないから。

## ビジネス価値
設定ミスや一時的な失敗から利用者が自分で復旧できる。

## 現状
- `generatePeriodSummary` は理由によらず `false` を返し、画面は常に「対象期間の履歴がないため」と表示する(`src/dashboard/reviewSummaryHandler.ts`)。
- AI の要約が失敗すると、定型文を本文にしたファイルを保存して「生成済み」を記録する。同じ期間は再生成できない(コード読みで確認。実機では未再現)。

## BDD受け入れシナリオ

```gherkin
Scenario Outline: 生成しない理由を表示する
  Given <状態>
  When  手動でサマリ生成を押す
  Then  <理由> に対応する文言が表示される

  Examples:
    | 状態             | 理由       |
    | サマリがオフ     | 無効       |
    | 同意がない       | 同意なし   |
    | 同じ期間を生成済み | 生成済み |
    | 記録がない       | 履歴なし   |
    | 検索に失敗する   | 失敗       |

Scenario: AI の要約に失敗する
  Given AI プロバイダーがエラーを返す
  When  サマリを生成する
  Then  失敗が表示され、生成済みにはならない
  And   次の実行でやり直せる
```

## 受け入れ基準
- [x] 理由は文字列の列挙で返し、画面側で日英の文言に対応づける
- [x] 記録に要約文が1件もない場合の扱いは現状を保つ

## テスト戦略
- E2E: オフの状態で押すと「無効」の文言が出る
- 統合: `GENERATE_REVIEW_SUMMARY` の応答に理由が含まれる
- 単体: 各分岐の理由、AI 失敗時に保存値が変わらないこと

## 実装手順
1. 理由ごとの単体テストを書いて失敗を確認する
2. 戻り値を `{ generated, reason }` にし、呼び出し元(アラーム、ダイジェスト、handler)を合わせる
3. 応答型と validator、`_locales`(日英)を更新する
4. ガイドと CHANGELOG を更新する

## 落とし穴
- 戻り値が boolean 前提の呼び出し元は、オブジェクトを真と判定してしまう
- AI 失敗を未生成にすると定期実行のたびに再送する。再送回数に上限を設ける

## 見積もり
3pt / 依存: 02 と同じファイルを触るので、02 の後に着手する

## 実装メモ(PBI 03 実施記録)
- 理由の型は `ReviewSummaryResultReason`(`src/messaging/types.ts` が owner。messaging から background への import は層境界 pin で禁止のため)。値は `generated | disabled | no-consent | already-generated | no-history | query-failed | ai-failed | download-failed`。
- E2E の代替: 実ブラウザ E2E の代わりに dashboard の統合テスト(`reviewSummaryHandler.test.ts` の reason 別表示テスト 7 件 + 不明理由フォールバック + 旧応答互換)で置き換えた。環境に実ブラウザがなく、応答から表示までの経路は同一テスト内で往復している。
- 再送上限の決定: 同一期間の自動再送は 3 回まで。根拠は既存の前例(`offlineNetworkQueue` の `MAX_RETRY_COUNT = 3`、`trancoUpdater` の `maxRetries = 3`)に合わせた。試行回数は設定キー `review_summary_ai_retry_week/month`(`"<periodKey>:<回数>"`)に残し、期間が変わると自然に初期化される。手動ボタンは上限到達後も AI 呼び出しを行う(利用者が直後にやり直せることが受け入れ条件のため)。自動実行だけが上限で止まる。
- 新設定キー 2 件は実行時状態のため `NON_RESTORABLE_SETTINGS_KEYS` に入れ、輸出面は追加扱い(`ADDITIVE_EXPORT_KEYS` + 凍結テストの `FROZEN_ADDITIVE` を同時更新。古い 1.1.0 バックアップは取り込み可のまま)。
- validator について: 要求側の `GenerateReviewSummaryValidator`(payload の `periodType` 検査)は変更不要で据え置き。応答側の型(`ResponseForType`)に `reason` を追加した。
- 意図的な仕様変更(旧テストの更新): AI 失敗時に定型文ファイルの保存と生成済み記録を行っていた旧テストは、新仕様(保存しない・記録しない)に書き換えた。`CHANGELOG.md [Unreleased]` に記載済み。
- 「AI 失敗時に保存値が変わらないこと」の扱い: 完了標識(`REVIEW_SUMMARY_LAST_GENERATED_*`)とファイル出力が変わらないことを単体テストで確認した。試行回数カウンタ自体は上限管理のために書き込む(上記)。
- `digestBatchAlarm.ts` の `publishDigest` は `.generated` を取り出すよう修正(boolean として読むと常時真になる落とし穴の対象)。アラームの `run` 2 件は戻り値を捨てるため変更なし。
- ドキュメント更新: `docs/SETUP_GUIDE.md`(日英)、`docs/DATA_ANALYTICS_GUIDE.md`(日英)、`CHANGELOG.md [Unreleased]` を更新。`docs/FAQ.md` は振り返りサマリの生成条件を述べていないため変更なし。

## Definition of Done
- [x] 全シナリオが自動テストでパスする(対象 9 ファイル 313 件 + 全体 19932 件が緑)
- [x] `npm run validate` が通る(EXIT=0。1421 ファイル / 19932 テスト)
- [x] コードレビューと文書更新が完了（タスクレビュー Spec PASS / Quality APPROVED。Low 1 件とカウンタ加算の手動除外を反映済み、validate 19933 件緑。実機でのボタン操作確認は未実施のため PR に記録）
