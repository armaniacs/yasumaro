# PBI: 5 分周期の常駐アラームを Service Worker 起動のたびに再作成しない

## 優先度
- 順位: 7
- RICE: 12.00 (R=4, I=3, C=1.0, E=1)
- 根拠: アクティブなブラウザでは SW 起動ごとに 5 分アラームのカウントダウンがリセットされ、オフライン再試行と週次ダイジェストのバッチが進まない実害を塞ぐ
- 依存: なし

## ユーザーストーリー
ユーザーとして、ブラウザを使い続けている間もオフライン再試行とダイジェストのバッチが予定どおり動いてほしい。なぜなら、Service Worker が起きるたびに次の 5 分が先送りされると、保留中の記録がいつまでも再送されないから。

## 背景
- `src/background/scheduling/alarmRegistry.ts:345-352` の `installAll` は `staticSchedule` を持つ全ジョブで `chrome.alarms.create` を無条件に呼ぶ。5 分周期の `yasumaro-offline-network-retry` と `yasumaro-review-digest-batch` が該当する。
- `entrypoints/background/index.ts:27-36` と `src/background/service-worker.ts:95-111` は SW の起動ごとに `init()` → `installAll()` を走らせる。Chrome は同名の periodic alarm を再作成すると初回発火を現在時刻から再計算するため、アクティブな利用中は 5 分が繰り返し先送りされる。
- `src/background/scheduling/standingAlarmGuard.ts:6-12` はこの罠を明文化し、`installDailyPurge` は既に get-then-create ガードを使っている。`src/background/__tests__/alarmRegistry.test.ts:309-329` が 5 分アラームの無条件再作成を残存仕様として pin しているが、バッチ starvation の実害があるため今回解消する。

## BDD受け入れシナリオ

```gherkin
Scenario: 既に登録済みの 5 分アラームを再作成しない
  Given chrome.alarms.get が同じ名前のアラームを返す
  When alarmRegistry.installAll() を実行する
  Then 5 分周期の offline-retry / review-digest-batch の alarms.create は呼ばれない

Scenario: アラームが消えていれば再作成する
  Given chrome.alarms.get が undefined を返す
  When alarmRegistry.installAll() を実行する
  Then 5 分周期の各アラームが 1 回だけ作成される

Scenario: 既存の他の install hook は変わらない
  Given installAll() を実行する
  When 日次 purge や review summary、session reminder の install hook が走る
  Then 既存の get-then-create と条件判定の挙動は維持される
```

## 受け入れ基準
- [x] `installAll` の `staticSchedule` 作成を `chrome.alarms.get` + `shouldCreateStandingAlarm` の get-then-create に変更する
- [x] 既存アラームがある場合に `chrome.alarms.create` を呼ばない回帰テストを追加する
- [x] アラームが無い場合・get が失敗した場合の挙動を既存の一様エラー処理の範囲で検証する
- [x] `alarmRegistry.test.ts` の旧仕様 pin を新しい仕様に更新する
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `alarmRegistry.test.ts` の既存 stubChromeAlarms を使い、登録済み/未登録/取得失敗の 3 ケースを確認する
- 日次 purge と session reminder の既存 install テストを回帰として実行する

## 見積もり
1 SP / 副作用: なし (起動時に既存アラームを尊重するのみ)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
