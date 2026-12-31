# PBI: コンテンツカーネルの dispose で停止購読リスナーを解除する

## 優先度
- 順位: 12
- RICE: 2.00 (R=2, I=1, C=1.0, E=1)
- 根拠: init 成功後の pause 購読が disposers に登録されず、dispose() 後も storage.onChanged リスナーが残る
- 依存: なし

## ユーザーストーリー
拡張機能の保守担当者として、content script の init/dispose が対称になり、テストや再初期化でリスナーが漏れないようにしてほしい。なぜなら dispose のドキュメントは pause 購読の解除を約束しているから。

## 背景
- `src/content/contentKernel.ts:592` で `const unsubscribePause = this.subscribePauseChanges();` を作るが、失敗経路 `:611-614` で直接呼ぶだけで、成功経路の `this.disposers.push(...)` (`:661-665`) に含めていない。
- `dispose()` (`:695-699`) は `disposers` を実行するだけなので、成功後の dispose で pause 購読が解除されない。
- 既存テスト `src/content/__tests__/contentKernel.halfInit.test.ts:81-96` は失敗時の解除と成功時の残存だけを pin しており、成功後の dispose を確認していない。

## BDD受け入れシナリオ

```gherkin
Scenario: init 成功後に dispose すると pause 購読が解除される
  Given init() が成功し pause リスナーが登録されている
  When dispose() を呼ぶ
  Then 同じリスナー関数が chrome.storage.onChanged.removeListener に渡される

Scenario: init 失敗時の既存ロールバックは変わらない
  Given init() が途中で失敗する
  When 例外が外へ出る
  Then pause リスナーは従来どおり 1 回だけ解除される
```

## 受け入れ基準
- [x] init 成功時のみ `unsubscribePause` を `this.disposers` に登録する
- [x] init 失敗時は従来どおり catch 内で解除し、disposers には残さない
- [x] dispose() で pause リスナーが解除される回帰テストを追加する
- [x] 既存の halfInit テストと objectURL / listener teardown テストが緑
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `contentKernel.halfInit.test.ts` の成功ケースで `kernel.dispose()` を呼び、`removeListener` が登録時と同じ関数で呼ばれることを確認する
- 失敗ケースの既存アサーションを回帰として維持する

## 見積もり
1 SP / 副作用: なし (dispose の対称性修正)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
