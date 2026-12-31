# PBI: レガシー移行で失敗バッチを飛ばして完了扱いにしない

## 優先度
- 順位: 11
- RICE: 3.00 (R=2, I=3, C=1.0, E=2)
- 根拠: 一部バッチ失敗後に後続成功で progress が上書きされ、未移行エントリを残したまま completed になるデータ損失を塞ぐ
- 依存: なし

## ユーザーストーリー
旧バージョンから更新した利用者として、移行中に一部の書き込みが失敗しても未移行の履歴が黙って捨てられないでほしい。なぜなら、再起動時に completed 扱いになると二度と取り戻せないから。

## 背景
- `src/background/migration/legacyMigration.ts:137-202` は 100 件ごとのバッチで、失敗時に `progress + i` を保存するが、その後の成功バッチが `progress + i + normalized.data.count` で progress を上書きする。
- `:204-212` は `hasErrors` なら失敗記録をして return するが、progress が `entries.length` まで進んでいる場合、次回の `remaining = entries.slice(progress)` は空になり、ループを飛ばして `setStatus('completed')` に到達する。
- 例: 250 件で先頭バッチが失敗し後続 2 バッチが成功すると progress=250、次回起動で未移行 100 件がスキップされ完了になる。

## BDD受け入れシナリオ

```gherkin
Scenario: 先頭バッチ失敗後に後続バッチが成功しても完了にしない
  Given 250 件のレガシー履歴がある
  And 最初の insertBatch が失敗し、後続は成功する
  When 移行を実行する
  Then status は completed にならず、progress は失敗した位置より先へ進まない

Scenario: 失敗後に再起動すると失敗バッチから再開する
  Given 上記の失敗状態が保存されている
  When 移行を再実行する
  Then 先頭バッチから再試行され、全件成功したときだけ completed になる
```

## 受け入れ基準
- [x] バッチ失敗 (result.success=false / 例外) の後は後続バッチへ進まず、失敗位置の progress を保存してループを抜ける
- [x] 部分成功 (count < batch.length) でも同じく後続バッチで progress を上書きしない
- [x] 全件成功時は従来どおり progress が entries.length になり completed になる
- [x] 250 件中先頭バッチ失敗の回帰テストを追加し、1 回目で complete にならないことと再実行で完了することを pin する
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `legacyMigration.test.ts` に 250 件を用意し、1 回目失敗→2 回目全成功の fake mutate で成否を検証する
- 既存の interval progress、partial batch、retry limit テストを回帰として実行する

## 見積もり
2 SP / 副作用: 低 (失敗時の移行が早期に止まり、次回先頭から再試行する)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
