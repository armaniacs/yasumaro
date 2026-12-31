# PBI: リマインダー候補のしきい値・上限・日次ゲートを中立モジュールに集約する

## 優先度
- 順位: 5
- RICE: 2.50 (R=5, I=1, C=1.0, E=2)
- 根拠: dashboard 集計と background 通知 provider の間に定数と日次ゲートの複製があり、コメントで parity 複製を認めている
- 依存: なし

## ユーザーストーリー
保守担当者として、読みかけリマインダーのしきい値・候補上限・1 日 1 回ゲートの定義が 1 つであってほしい。なぜなら、パネル表示と通知の判定が別々に更新されて食い違うのを防ぎたいから。

## 背景
- `src/dashboard/sessionTimelineAggregate.ts:47-50` が `UNREAD_SCROLL_RATIO = 0.9` と `REMINDER_MAX_CANDIDATES = 3` を定義し、`:100-110` で候補抽出と並べ替え・切り詰めを行う。
- `src/background/scheduling/sessionReminderCandidates.ts:39-45` が `REMINDER_UNREAD_SCROLL_RATIO = 0.9` と `REMINDER_CANDIDATES_MAX = 3` を独立定義し、コメントで dashboard 側の定数と parity を取っていると明記している。
- 日次ゲート `lastFiredDay === today` は `src/dashboard/sessionTimelineAggregate.ts:117-120`、`src/utils/sessionReminder/reminderNotify.ts:55-58` (コメントで dashboard の関数を複製と明記)、`src/background/scheduling/sessionReminderAlarms.ts:160` の 3 箇所に存在する。
- 背景から dashboard への import は層ルールで禁止されているため、中立層 `src/utils/sessionReminder/` に共有モジュールを置く。

## BDD受け入れシナリオ

```gherkin
Scenario: しきい値と上限が 1 つの定義を共有する
  Given dashboard の集計と background の候補 provider が同じリマインダー候補を扱う
  When しきい値未満のレコードを複数渡す
  Then 両者は同じ 0.9 しきい値と最大 3 件の上限で同じ候補集合を返す

Scenario: 日次ゲートが 1 つの判定を共有する
  Given lastFiredDay と今日の日付が同じである
  When ダッシュボードの shouldFireReminderToday、通知の pickReminderToFire、alarm の checkToday を評価する
  Then すべて同じ判定で今日の発火を止める
  And 日付が異なる場合は全経路が発火可能になる

Scenario: 既存の公開 API と表示順が変わらない
  Given 既存のテストが import する定数名と関数名を使う
  When 内部実装を共有モジュールへ移す
  Then 既存の export 名・値・候補の並び順・返却型はそのまま維持される
```

## 受け入れ基準
- [x] `src/utils/sessionReminder/reminderPolicy.ts` を新設し、しきい値・候補上限・日次ゲート関数を単一所有にする
- [x] dashboard の `sessionTimelineAggregate.ts` と background の `sessionReminderCandidates.ts` は共有定数を使い、既存の export 名 (互換エイリアスを含む) を維持する
- [x] `reminderNotify.ts` と `sessionReminderAlarms.ts` の日次ゲートを共有関数呼び出しに置き換える
- [x] `src/utils/sessionReminder/` は chrome API に依存しない純粋モジュールのままにする
- [x] 既存の `sessionTimelineAggregate.test.ts`、`reminderNotify.test.ts`、`sessionReminderCandidates.test.ts`、sessionReminderAlarms テストが緑
- [x] `npm run type-check`、`npm run lint` が緑

## テスト戦略
- 既存の両側 parity pin (定数値・候補順・日次ゲート) を維持して回帰にする
- 新共有モジュールの日次ゲートと定数の単体テストを追加する
- 候補抽出の入力型が異なるため、無理に共通化せずポリシー定数とゲートだけを共有したことをテストで確認する

## 見積もり
2 SP / 副作用: なし (純粋関数・定数の移動と参照置換)

## Definition of Done
- [x] 共有モジュールと参照置換、テスト追加が完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に変更を追記
