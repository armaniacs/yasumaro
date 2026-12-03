# PBI: trustSettings の構造化

## ユーザーストーリー

保守担当者として、render 中の storage 書き込み (副作用融合) を分離し、boilerplate をヘルパー化したい。なぜなら 826 行の UI モジュールで描画・読み出し・削除が 1 関数に融合していると、返り値の契約と表示が同時に変わる事故を起こしやすく、責務の輪郭が読み取れないから。

## 優先度

- RICE スコア: 5.4 (Reach 6 / Impact 2 / Confidence 0.9 / Effort 2人日)
- 根拠: render 中の storage 書き込み (副作用融合) を分離し、boilerplate をヘルパー化。826 行 UI モジュールの責務を明確化。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 許可検討リストの表示出力は分離後も同一
  Given denied_domains に 3 件の記録があり、うち 1 件は既に許可済みホストである
  When 許可を検討するサイトリストを描画する
  Then 変更前と同一の行 (既に許可済みホストは allow / dismiss ボタンなし) が表示される

Scenario: しきい値の境界は変わらない
  Given しきい値入力に 1 以上 50 以下の値がある
  When change イベントが発火する
  Then 変更前と同一の保存と再描画が行われる (0 や 51 は無視)

Scenario: Enter キーと追加ボタンの挙動は変わらない
  Given jpAnchor / sensitive / whitelist の各入力に値がある
  When Enter キーを押す
  Then 変更前と同一の追加処理が preventDefault 付きで 1 回走る
```

## 受け入れ基準

- [ ] renderPermissionSuggestList が read → render → purge に分離され、render 中の removeDeniedDomain 呼び出しが描画ループから出る
- [ ] 分離後も全呼び出し側 (:545, :648, :657, :661, :692, :700 + モジュール委譲 :820-822) の表示出力が変更前と同一であることを pin する
- [ ] renderPermissionSuggestList がインスタンスの dom バンドルを使い、document.getElementById の再解決 (:711-713) が消える
- [ ] しきい値の既定 3 が名前付き定数 (DEFAULT_THRESHOLD) に 1 箇所化される (:642 の境界 1..50 はリスナー側に保持)
- [ ] Enter キー追加ハンドラ 3 箇所が wireAddOnEnter(input, fn) ヘルパーに置換される
- [ ] 6 つの add / remove 関数の getTrustDbAdmin + initialize boilerplate が withTrustDb(fn) ヘルパーに置換される
- [ ] npm run validate が緑 (trustSettings 系テスト無変更で通ることを原則とする)

## テスト戦略 (t_wadaスタイル)

- E2E: なし (ダッシュボード UI モジュールの内部構造整理)
- 統合: trustSettings.test.ts / trustSettings-r2.test.ts のパネル操作フロー (追加・削除・再描画) が無変更で通ること
- 単体: trustSettings-r3.test.ts のしきい値 fallback (:588-596) と境界。分離後の render 戻り値契約の pin (purge 済み行を含むかを明示)

## 実装アプローチ

- **Red-Green-Refactor**: 先に「表示出力が同一」の pin (既存テストで代替 + 必要なら戻り値契約の pin を追加) を置き、分離後に無変更で通ることを確認する
- **挙動不変**: read → render → purge の順序変更で見た目と返り値の両方を凍結する。返り値に purge 済み行が含まれる現状契約は、呼び出し側の期待を確認してから凍結する
- **ヘルパー化は機械的置換**: wireAddOnEnter / withTrustDb は 3 箇所 / 6 箇所の直書きをそのまま移すだけ。ロジックの改良を混ぜない

## 見積もり

3 ストーリーポイント (Effort 2人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)。PBI 2026-12-03-15 が trustSettings.ts:221-225 の tier 型に触るが、本 PBI の対象行とは隣接しない (同時着手なら行衝突に注意)
- テスタビリティ: withTrustDb は TrustDbAdmin の fake を注入済みの既存テストでそのまま検証できる
- 非機能要件: 挙動不変 (表示・返り値・storage 書き込み順は不変)。権限・CSP・manifest 変更なし。storage key 変更なし。destroy() によるリスナ解放範囲を広げない

## 変更点の概要

renderPermissionSuggestList を read / render / purge の 3 段に分け、描画中の storage 書き込みを出す。DOM 再解決・既定値の重複・Enter キー handler・TrustDbAdmin boilerplate を各ヘルパーに集約する。

## 現状と問題 (file:line 付き)

- `src/dashboard/settings/trustSettings.ts:743-760` ― render のループ内で storage を書き換える (既に許可済みホストに対する `await removeDeniedDomain(domain)` が :759)。返り値がデータ照会 (描画した entries 配列) を兼ねており、render / purge / read が融合している。返り値には直前に denied_domains から削除した行も含まれ得る。呼び出し側は :545 (loadTrustSettings), :648 (しきい値 change), :657, :661 (dismissAllPermissions), :692, :700 (委譲 click) + モジュール委譲 :820-822
- `src/dashboard/settings/trustSettings.ts:710-713` ― renderPermissionSuggestList が生の document.getElementById で DOM を再解決し、インスタンスの dom バンドルを無視する (thresholdInput は dom (:153) と :711 で二重解決)
- `src/dashboard/settings/trustSettings.ts:642, 718-719` ― しきい値の既定 3 が 2 箇所に直書き (境界 1..50 は :642 のリスナーのみに生きる)
- `src/dashboard/settings/trustSettings.ts:579-586, 605-614, 624-631` ― Enter キー追加ハンドラ (keypress → preventDefault → runQuietly(add)) が jpAnchor / sensitive / whitelist の 3 入力に copy-paste されている
- `src/dashboard/settings/trustSettings.ts:259-281, 315-339, 345-371` ― 6 つの add / remove 関数がすべて `getTrustDbAdmin(); await db.initialize()` の boilerplate で始まる

## 変更の理由

同じ理由 (許可検討リストの仕様変更) で同時に読む関係が 1 関数に融合しており、分離は過度な抽象化ではない。boilerplate 6 箇所と 3 箇所の copy-paste は同期漏れの温床。YAGNI フィルタ通過。

## 実装手順

1. 呼び出し側 6 箇所の返り値の期待を確認し、purge 済み行を含む現状契約を pin するテストを書く (現行で緑)
2. renderPermissionSuggestList を read (denied 取得) / render (行生成) / purge (許可済みの denied 削除) に分離。purge は render 後にまとめて実行し、見た目と返り値を凍結
3. DOM 解決を dom バンドル経由に統一 (section / list / thresholdInput)
4. DEFAULT_THRESHOLD 定数を導入し :718-719 の 2 箇所を置換 (:642 の境界はそのまま)
5. wireAddOnEnter(input, fn) を追加し 3 箇所を置換
6. withTrustDb(fn) を追加し 6 関数の boilerplate を置換
7. npm run type-check → npm run validate

### 落とし穴

- **返り値契約**: render / purge / read 分離は、返り値の entries に purge 済み行が含まれる現状契約を変える可能性がある。呼び出し側 6 箇所の期待を先に確認し、表示出力が同一であることを pin してから分離する (dismissAllPermissions は返り値で recordDomainDismissal を回すため、purge 済み行の扱いが変えると dismiss 記録が変わる)
- **purge の順序**: 分離で purge を render 後に寄せると、ループ中の isHostPermitted 再判定のタイミングがわずかに動く。同一イベント内で許可状態が変わるケースは実質ないが、pin テストで凍結してから動かす
- **dom バンドル統一の初期化順**: renderPermissionSuggestList は init() 前直呼びにも耐える現状契約 (resolve on first use) がある。dom バンドル経由に統一してもこの耐性を残す
- **runQuietly の外さ**: ヘルパー化で runQuietly の位置を動かすと、未処理 rejection の観測経路 (PBI 03) が変わる。wrapper は最外殻に保持する
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲

- 含める: render / purge / read 分離、dom バンドル統一、DEFAULT_THRESHOLD 定数、wireAddOnEnter / withTrustDb ヘルパー化
- 含めない: trustSettings.ts の機能追加・UI 変更、TrustDbAdmin 側の API 変更、permissionManager の契約変更、モジュール委譲関数 (:804-826) の外部形状変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] renderPermissionSuggestList から storage 書き込み (removeDeniedDomain) が出ている
- [ ] document.getElementById の再解決と既定値の重複が解消されている
- [ ] 既存テスト全通過 (trustSettings / -r2 / -r3 / trustSettingsNoDom / trustSettings-xss)
- [ ] npm run validate が緑
- [ ] ドキュメント更新済み (check-docs-chars 緑)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `385ee7c`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: 戻り値契約 (purge 行を戻り値に含む、dismissAllPermissions の記録対象) を pin-first で固定してから分離。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
