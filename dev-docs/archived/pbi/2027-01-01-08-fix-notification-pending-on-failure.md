# PBI: プライバシー確認通知の記録失敗で保留ページを消さない

## 優先度
- 順位: 8
- RICE: 9.00 (R=3, I=3, C=1.0, E=1)
- 根拠: 通知から記録に失敗したときに保留ページを削除してしまい、パイプラインが作った回復導線ごと失われる実害を塞ぐ
- 依存: なし

## ユーザーストーリー
プライバシー確認通知から保存しようとした利用者として、記録に失敗したら保留ページを残して再試行できるようにしてほしい。なぜなら、失敗直後に回復用の保留ページが消えると記録をやり直す手段がなくなるから。

## 背景
- `src/background/handlers/notificationHandlers.ts:119-132` は `deps.record(...)` の戻り値を無視し、`try/finally` の後に無条件で `removePendingPages([url])` を呼ぶ。
- `src/background/pipeline/recordingOutcome.ts:292-320` は FATAL/RETRY 失敗時に保留ページを再登録する (`addPending`) 経路を持つ。通知ハンドラが失敗結果でも削除すると、その回復エントリを直ちに消すことになる。
- `src/background/handlers/__tests__/notificationHandlers.test.ts:166-169` のコメントは「成功後にのみ削除」と書くが、モックは常に成功を返しており失敗ケースの pin がない。

## BDD受け入れシナリオ

```gherkin
Scenario: 記録が失敗したら保留ページを残す
  Given 保留ページがあり、deps.record が success: false を返す
  When プライバシー確認通知の保存ボタンが押される
  Then removePendingPages は呼ばれない
  And 保留ページを再試行できる

Scenario: 記録が成功したら従来どおり保留ページを消す
  Given 保留ページがあり、deps.record が success: true を返す
  When 保存ボタンが押される
  Then removePendingPages が URL 付きで 1 回呼ばれる
```

## 受け入れ基準
- [x] `deps.record` の `RecordingResult` を受け取り、`result.success === true` のときだけ `removePendingPages` を呼ぶ
- [x] recovery claim の `releaseRecoveryOwner` は成功・失敗の両方で従来どおり finally 実行する
- [x] `record` が reject した場合も保留ページを削除しない
- [x] 失敗結果・成功結果の両方をテストで pin する
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `notificationHandlers.test.ts` に `record` が `{ success: false }` を返すケースを追加し、`removePendingPages` が呼ばれないことを確認する
- 既存の成功ケースと consent 拒否ケースを回帰として実行する

## 見積もり
1 SP / 副作用: 低 (記録失敗時に保留ページが残るだけ)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
