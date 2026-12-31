# PBI: ナビゲーション軌跡のセッションストレージ失敗で記録本体を止めない

## 優先度
- 順位: 1
- RICE: 6.00 (R=4, I=3, C=1.0, E=2)
- 根拠: 任意機能であるナビゲーション軌跡の保存失敗が、記録本体 (VALID_VISIT) の失敗として伝播する実害経路を塞ぐ
- 依存: なし

## ユーザーストーリー
記録機能を使う利用者として、ナビゲーション軌跡の一時的な保存失敗があってもページ記録そのものは失われてほしくない。なぜなら軌跡は補助情報であり、本体の記録を巻き込んで止める理由がないから。

## 背景
- `src/background/navTrail/navTrailTracker.ts:51-66` は `readMap` の失敗を握って空マップを返す一方、`writeMap` の `chrome.storage.session.set` 失敗をそのまま上位へ投げる。
- `src/background/handlers/recordingHandlers.ts:116-117` は `recordVisit` の前に `await onTabUrlChanged(...)` を呼ぶため、軌跡の書き込み失敗が VALID_VISIT ハンドラ全体を例外終了させ、記録本体に到達しない。
- `src/background/navTrail/navTrailTracker.ts:161-165` の `clearAllNavTrail` は `remove` 失敗を投げ、同意取消 watcher (`:192`) が `void clearAllNavTrail()` で呼ぶため未処理 rejection になりうる。
- `src/background/service-worker.ts:577` は `onTabRemoved` の失敗を catch しているが、VALID_VISIT 側と watcher 側には同等の隔離がない。

## BDD受け入れシナリオ

```gherkin
Scenario: 軌跡の保存に失敗しても記録本体は続行する
  Given ナビゲーション軌跡の同意が有効で、chrome.storage.session.set が拒否される
  When VALID_VISIT ハンドラがページを処理する
  Then onTabUrlChanged は reject せず、recordVisit が呼ばれて記録処理が進む
  And 失敗は警告ログに残る

Scenario: 同意取消時の削除失敗で未処理 rejection を出さない
  Given 同意取消の onChanged イベントが発火し、chrome.storage.session.remove が拒否される
  When watcher が clearAllNavTrail を呼ぶ
  Then 例外は外へ漏れず、未処理 rejection にならない

Scenario: 保存成功時の軌跡は従来どおり
  Given 同意が有効で storage.session が正常である
  When 同じタブで連続してページを訪問する
  Then 以前と同じ形式で previous/current が保存される
```

## 受け入れ基準
- [x] `writeMap` またはその呼び出し境界で保存失敗を隔離し、`onTabUrlChanged` と `onTabRemoved` は storage 書き込み失敗で reject しない
- [x] `clearAllNavTrail` の削除失敗も隔離し、同意取消 watcher が未処理 rejection を出さない
- [x] 失敗時は `logWarn` で観測可能にする (成功時の挙動・保存形式は不変)
- [x] storage.session の失敗を注入する回帰テストを追加し、既存の navTrailTracker テストと recordingHandlers-navTrailSupply テストが緑
- [x] 本 PBI の範囲外のファイル (他 PBI 担当) は変更しない

## テスト戦略
- `navTrailTracker.test.ts` で `chrome.storage.session.set` / `remove` が reject するケースを追加し、公開関数が reject しないこととログ呼び出しを確認する
- `recordingHandlers-navTrailSupply.test.ts` で軌跡保存失敗時も `recordVisit` が呼ばれることを確認する
- 既存の連続訪問・リロード・同意オフ・除外ドメインのテストを回帰にする

## 見積もり
2 SP / 副作用: 低 (補助機能の失敗隔離のみ。成功パスの出力は変えない)

## Definition of Done
- [x] 実装と回帰テストが追加され、対象テストが緑
- [x] `npm run type-check`、`npm run lint` が緑
- [x] 最終ゲート (`npm run validate`、`npm run build`) が緑
- [x] CHANGELOG の `[Unreleased]` に変更を追記
