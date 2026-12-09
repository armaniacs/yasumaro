# PBI: ショートカットなどからの記録が除外設定をどう扱うかを決めて揃える

## ユーザーストーリー
除外設定をしている利用者として、どの操作で除外ページが記録されるかを予想できるようにしたい。なぜなら、意図せず機微なページを記録・AI 送信したくないから。

## ビジネス価値
プライバシー設定への信頼を保つ。

## 現状
- アドレスバー、`Alt+Shift+Y`、右クリックの記録は `force: true`(`src/background/handlers/activeTabRecorder.ts:84`)で、ドメインフィルター、プライバシーヘッダー判定、信頼ドメイン判定を適用せず、AI 要約も行う。確認は出ない。
- ポップアップは除外理由を示してから「それでも記録」を押させる。
- アドレスバーは `activeTab` を受け取らず、URL を読めないのが普通(`entryFrictionHandlers.ts` のコメント)。実機では未確認。

## 決定事項
アドレスバー、`Alt+Shift+Y`、右クリックの記録は、除外に当たる場合は記録せず、理由を通知してポップアップへ案内する。除外ページを記録する操作は、ポップアップの「それでも記録」だけにする。

アドレスバーが実機で記録できない場合の扱い(入口の削除か案内の変更)は、実機確認の結果を見て決める。権限追加は manifest の高リスク変更になる。

## BDD受け入れシナリオ

```gherkin
Scenario: 除外ドメインでショートカットを押す
  Given 現在のページが除外ドメイン
  When  Alt+Shift+Y を押す
  Then  記録も AI 送信もされず、理由が通知される

Scenario: 通常のページ
  Given 現在のページは除外に当たらない
  When  Alt+Shift+Y を押す
  Then  記録される
```

## 受け入れ基準
- [x] 3つの入口が同じ規則になる
- [ ] アドレスバー記録の実機結果が記録されている(この環境にブラウザがなく未実施。入口は残し、読めない URL は記録せず案内する縮退のまま。実機を持つ人間が確認して記録すること)

## テスト戦略
- E2E: 除外ドメインと通常ページでショートカット相当の経路を実行する
- 統合: 入口 → 記録パイプラインの判定
- 単体: payload の組み立て

## 実装手順
1. 実機でアドレスバー記録を試し、結果を書く
2. テストを書いて失敗を確認してから `activeTabRecorder.ts` を直す
3. README、`docs/SETUP_GUIDE.md`、`docs/RECORDING_CONDITIONS.md`、CHANGELOG を更新する

## 落とし穴
- `force` は同日の重複記録の許可など、除外以外の判定にも使われていないか先に確認する

## 見積もり
3pt / 依存: なし

## Definition of Done
- [x] 全シナリオが自動テストでパスする(E2E の代替として統合テスト `src/background/pipeline/__tests__/recordingExclusionEntries.test.ts` 6 件で固定。実ブラウザ E2E 未実施の理由は実装メモ参照)
- [x] `npm run validate` が通る
- [x] コードレビューと文書更新が完了（タスクレビュー Spec PASS / Quality APPROVED、変更要求なし。漏洩面も審査済み。実機項目は未実施のため PR に記録）

## 実装メモ(PBI 06 実施記録)
- `force` 監査(落とし穴への回答):
  - `src/background/handlers/activeTabRecorder.ts:84` の `force: true` ― 3入口(アドレスバー/`Alt+Shift+Y`/右クリック)が送る唯一の force。ドメインフィルター・信頼ドメイン・プライバシーヘッダーの3ゲートをバイパスしていた。→ 削除(キー自体を送らない)。同日重複には無関係(`checkDuplicateStep` は `force` を読まず `skipDuplicateCheck` だけを見る。manual 系は従来どおり重複スキップ)。
  - `recordingHandlers.ts:243` Google Sites + force の fetch スキップ、`:246` の fetch 無効時の警告分岐 ― force を送る呼び出しが popup「それでも記録」と notification-confirm だけになり、3入口は通常の fetch 経路(無効時は警告応答)に倒れる。安全側のため据え置き。
  - `recordRequestBuilder.ts` の `notification-confirm: force:true`(確認後の再記録)、`offline-retry: force:false`、`regenerate` の caller-explicit force ― popup 明示操作の範囲のため据え置き。`contextBuilder.ts` の retry `force:true` は再送専用のため対象外。
- 3入口は `force` なし・`skipAi: false` のまま。除外ページはゲートで止まるため AI 段に到達しない(テストで AI 未呼出を pin)。通常ページは従来どおり AI 要約される。
- 理由通知+ポップアップ案内は `recordingOutcome.decideStepOutcome` に集約(入口側で二重通知にしないため)。`DOMAIN_BLOCKED`/`DOMAIN_NOT_TRUSTED` の FATAL と `PrivatePageError` の manual 経路(`recordType === 'manual'`)で除外カード(理由ラベル+「ポップアップのそれでも記録」案内)を通知。auto 経路(自動記録)は従来の文言・無通知のまま。`PERMISSION_REQUIRED`/`INVALID_URL` は除外判定ではないため対象外。
- 新規文言キー(日英): `excludedRecordBlockedTitle`/`excludedRecordBlockedBody`/`excludedReasonDomainBlocked`/`excludedReasonDomainNotTrusted`。
- 意図的な仕様変更(旧テストの更新): `entryFrictionHandlers.test.ts` の payload 期待を `force: true` 込みから force なしに変更。`CHANGELOG.md [Unreleased]` に記載済み。
- E2E の代替: 実ブラウザ・実機がこの環境にないため、入口→パイプライン判定の統合テストで置き換えた(PBI 2026-12-09-01/03/04/05 と同前例)。ショートカット相当の payload(`buildRecordRequest('manual', {force なし})`)を実オーケストレーターに通し、除外時 NO record・NO AI・理由通知、通常時記録、force 時記録(逃げ道の存続)を固定。
- 未実施(人間の実機待ち): 実装手順 1(実機でアドレスバー記録を試す)と受け入れ基準「アドレスバー記録の実機結果」。読めない URL は記録せず案内する既存の縮退を残し、入口の削除・案内変更は実機結果を見て判断する(本 PBI の決定事項どおり)。
