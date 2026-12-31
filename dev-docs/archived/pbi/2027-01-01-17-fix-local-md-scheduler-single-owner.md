# PBI: local Markdown scheduler の install を単一 owner にする

## 優先度
- 順位: 17
- テーマ: A2 実行基盤
- 依存: なし

## ユーザーストーリー
利用者として、ブラウザを使っている間に local Markdown の経時 flush が予定どおり動いてほしい。なぜなら、Service Worker 起動のたびに alarm が clear/create されると flush 時刻が先送りされるから。

## 背景
`service-worker.ts` の起動処理と `alarmRegistry.ts` の 2 行が同じ `initExportScheduler` を呼び、その実装も毎回 clear/create する。SW が起きるたびに alarm の scheduledTime が更新される。`localMarkdownIdleFlusher.ts` の `initExportScheduler` を timing 変更時だけ再作成する idempotent 実装にする。

## BDD受け入れシナリオ

```gherkin
Scenario: 同じ timing で連続起動しても alarm を作り直さない
  Given LOCAL_MARKDOWN_EXPORT_TIMING が idle で idle 用 alarm が登録済みである
  When initExportScheduler を 2 回呼ぶ
  Then 2 回目は chrome.alarms.create を呼ばず既存 alarm を維持する

Scenario: timing を変更すると旧 alarm を消して新 alarm を作る
  Given 現在 idle で idle 用 alarm が登録済みである
  When timing を daily に変えて initExportScheduler を呼ぶ
  Then idle 用 alarm が clear され daily 用 alarm が 1 回 create される

Scenario: SW 起動で install は 1 回だけ
  Given service-worker を起動する
  When init() を 1 回実行する
  Then initExportScheduler は 1 回だけ呼ばれる
```

## 受け入れ基準
- [x] `service-worker.ts` を唯一の install owner にし、`alarmRegistry.ts` の重複 install hook を削除する
- [x] `initExportScheduler` が同一 timing では既存 alarm を維持し、timing 変更時は旧 alarm を clear して新 alarm を作る
- [x] 連続起動・mode 切替・失敗時のテストを追加する
- [x] 既存の alarm registry / localMarkdown テストを更新または維持する

## テスト戦略
- `localMarkdownIdleFlusher` の mode 別 alarm create/clear 回数テスト
- `alarmRegistry.test` と service-worker 起動 phase テスト
- build/validate

## 見積もり
2 SP

## Definition of Done
- [x] 実装・テスト完了
- [x] `npm run validate` / `npm run build` 緑
- [x] PBI をアーカイブし INDEX/CHANGELOG 更新
