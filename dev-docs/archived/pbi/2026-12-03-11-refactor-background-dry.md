# PBI: background 領域の DRY バッチ

## ユーザーストーリー

保守担当者として、background 領域に分散した小粒の重複 (死んだ委譲メソッド・リテラル重複・同一形状のブロック) を 1 回のバッチで整理したい。なぜなら個々は軽微でも 10 箇所に分散しており、バラバラに直すとそのたびに背景確認とテスト確認のコストがかかるから。

## 優先度

- 順位: 11 / round3 全4件 (11-14)
- RICE スコア: 6.7（Reach = 10 / Impact = 1 / Confidence = 1.0 / Effort = 1.5人日）
- 根拠: background 領域の小粒重複を一括整理。個々は軽微だが 10 箇所に分散し、一括の方が確認コストが低い。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 検証メソッドの委譲先統一後も判定は同一
  Given ObsidianClient の検証系委譲メソッドが削除されテストが utils 直参照に移行している
  When 有効ポート・無効ポート・IPv6 ホスト・無効ホストの同一入力を与える
  Then 戻り値と例外メッセージが変更前と同一である

Scenario: アラーム名の定数化後も同じアラームが張られる
  Given レビュー要約が有効な設定がある
  When installReviewSummary が実行される
  Then 変更前と同一のアラーム名で chrome.alarms.create される

Scenario: しきい値リテラルの定数参照化後も判定値は同一
  Given scroll 以外のトリガーイベントが発生する
  When shouldRecord が記録判定を行う
  Then スクロール 50% と滞在 5000ms という同一しきい値で判定される
```

## 受け入れ基準

- [ ] obsidianClient.ts から validateProtocol / validateHost / isIpv6Address / validatePort の 4 委譲メソッドが削除され、テスト約 30 assertion が obsidianConfigValidator 直参照に移行している
- [ ] `_readBodyWithTimeout` とローカル別名 `MAX_ERROR_BODY_SIZE` が削除され、utils の関数と定数を直接使用している
- [ ] 'yasumaro-review-weekly' / 'yasumaro-review-monthly' のリテラルが alarmRegistry.ts 内で 0 件になり、モジュール定数 2 個に集約されている (値は不変)
- [ ] recordingTriggerManager.ts:142 の `50, 5000` が DEFAULT_MIN_SCROLL_DEPTH / DEFAULT_MIN_VISIT_DURATION 参照になり、判定値が不変
- [ ] recordingCache / tabCache / offlineNetworkQueue の重複が各 1 箇所に集約され、recordingCache-session.test.ts 等の既存テストが無修正で通る
- [ ] sessionStore.ts の 'sw:' フィルタが SESSION_KEY_PREFIX 派生になり、全 storage key の文字列値が 1 バイトも変わらない
- [ ] npm run validate が通る

## テスト戦略 (t_wadaスタイル)

- E2E: なし (挙動不変のリファクタリングのみ)
- 統合: alarmRegistry.test.ts (install/run のアラーム名 pin)、sessionStore.test.ts (migration の key 文字列 pin)
- 単体: obsidianConfigValidator 直参照化した検証テスト、recordingTriggerManager のしきい値判定、offlineNetworkQueue の dequeue/peek 契約、tabCache の fromChromeTab

## 実装アプローチ

Red-Green-Refactor を挙動不変の形で適用する。先に現行挙動を pin する既存テスト (例外メッセージ・アラーム名・しきい値・key 文字列) を緑のまま保ち、参照の切り替えのみを行う。obsidianClient の shim 削除だけはテスト移行が本体のため、「テストの参照先を先に変えて緑確認 (Red なし) → メソッド削除 → 全テスト」の順で 1 項目ずつ独立に確認する。

## 見積もり

3SP（Effort 1.5人日 ≒ 0.5人日/SP 換算）

## 技術的考慮事項

- 依存関係: なし (単独完結)。obsidianClient のテスト移行が diff の主体のため最初に実施する。
- 非機能要件: 挙動不変 (全差分が参照の切り替え)。権限追加なし。CSP 影響なし。storage key の文字列値変更なし ('sw:' の定数派生化は値不変)。Service Worker の無状態性に依存しない純粋整理。

## 変更点の概要

background 領域の 10 箇所の小粒重複を整理する: 死んだ委譲メソッドと 1 行ラッパーの削除、アラーム名・しきい値・'sw:' prefix の定数化、TabData 生成とキャッシュ復元・オフラインキューの同一形状ブロックの helper 化、動的 model キー読み出しの AiModelKey.readModel 再利用。

## 現状と問題 (file:line 付き)

- `src/background/obsidianClient.ts:214-245` ― validateProtocol (:214-216) / validateHost (:223-225) / isIpv6Address (:233-235) / validatePort (:243-245) の 4 メソッドが `src/utils/obsidianConfigValidator.ts` (:43, :84, :242, :255) への純粋な 1 行委譲。本番呼び出しはクラス内外のどこにもない (src 全体 grep でテスト外参照ゼロ、クラス内部の this.validate* / this.isIpv6 もゼロ)。消費者はテストのみ: `obsidianClient.test.ts:362` (validatePort describe)、`obsidianClient-ipv6.test.ts:9-76` (validateHost 17 assertion)、`pipeline/__tests__/failureTaxonomy-contract.test.ts:181` (validatePort)。shim 削除で約 30 assertion の参照先が utils に移る。
- `src/background/obsidianClient.ts:345-347` ― `_readBodyWithTimeout` は readBodyWithTimeout (utils) への 1 行委譲ラッパで付加価値ゼロ。呼び出し元は同ファイル :325, :329 とテスト `obsidianClient-failureTaxonomy.test.ts:301` (private 直呼び)。
- `src/background/obsidianClient.ts:369` ― `const MAX_ERROR_BODY_SIZE = MAX_ERROR_BODY_LIMIT` の無意味なローカル別名。使用は :375 の 1 回のみ。
- `src/background/scheduling/alarmRegistry.ts:174-181, 214-219` ― 'yasumaro-review-weekly' / 'yasumaro-review-monthly' の文字列リテラルが 8 箇所 (:174, :178, :179, :214 と :175, :180, :181, :219)。`DAILY_PURGE_ALARM` (:89) が既に定数の先行例。テスト `alarmRegistry.test.ts:444-536` はリテラル pin で値不変なら有効のまま。
- `src/background/recording/recordingTriggerManager.ts:142` ― `decideRecordingTrigger(event, triggers, 50, 5000)` のリテラルが `DEFAULT_MIN_SCROLL_DEPTH` (50) と `DEFAULT_MIN_VISIT_DURATION` (5 秒、5000 = 5 * 1000) (`src/utils/visitThresholds.ts:10-11`) を複製。直上の scroll_idle 分岐 (:135-139) は既に同じ定数を import して使用。
- `src/background/recording/recordingCache.ts:250-263` ― loadCacheFromSession が timestamp-TTL チェック + setState のブロックを 3 回繰り返す (settings :250-257 は hasApiKeys ガード付き、url :258-260、privacy :261-263)。差分はフィールド名と追加ガードのみ。テスト: `recordingCache-session.test.ts`。
- `src/background/scheduling/sessionStore.ts:725` ― migrateFromLocalStorage の filter が `'sw:'` を直書き。`SESSION_KEYS` (:6-12) が同一 prefix をエントリ毎に埋め込み (:7-11)。SESSION_KEY_PREFIX 定数を export し keys と filter の双方を派生させる。
- `src/background/tabCache.ts:47-54 vs 119-125` ― initialize() の tab probe と add() が同一ガード (`tab.id && tab.url && tab.url.startsWith('http')`) の下で同一 TabData リテラル (url / lastUpdated / isValidVisit: false + pickDefined({title, favIconUrl})) を手組み。
- `src/background/queue/offlineNetworkQueue.ts:118-142 vs 183-201` ― dequeue() と peek() がロック内の TTL フィルタ + dropped ログ (:127-129 / :186-189) + 非永続化ガード (:137-140 / :196-199) の同一形状。差分は shift と [0]、返却リスト、ガード時のログ文言のみ。
- `src/background/ai/RemoteAIService.ts:135, 143` ― 動的 model キーの cast 読み書き。:143 は `(settings as unknown as Record<string, unknown>)[key] as string | undefined` で `AiModelKey.readModel` (`src/background/ai/aiModelKey.ts:61-64`) と同型 (readModel は空文字を未設定扱い、:143-144 の truthy チェックと結果は整合)。:135 は書き込み側の `as Settings`。`providerCatalog.ts:350` も同型の cast 読み (単一 cast、対象は DEFAULT_SETTINGS[entry.modelKey])。

## 変更の理由

アラーム名・しきい値・storage prefix は「値を 1 箇所で定義すべき対象」であり、リテラル分散は定義変更時の同期漏れを生む。委譲メソッドと 1 行ラッパーは層をまたぐ呼び出し経路を増やすだけで、消滅しても契約は変わらない。同一形状ブロックの helper 化は、TTL ポリシーや非永続化時の扱いが 1 箇所で読めるようにするための整理で、過度な抽象化ではない (差分がパラメータとして明示できる範囲に留める)。

## 実装手順

1. obsidianClient の 4 委譲メソッド削除: 先に 3 テストファイルの参照を obsidianConfigValidator の関数呼び出しに置換 (引数・戻り値・例外メッセージは同一) して緑確認し、その後メソッドを削除する。
2. `_readBodyWithTimeout` を削除し、:325 / :329 を readBodyWithTimeout 直呼びに、`obsidianClient-failureTaxonomy.test.ts:301` を utils 直呼びに移行する。
3. :369 の `MAX_ERROR_BODY_SIZE` をインライン化し (:375 へ MAX_ERROR_BODY_LIMIT 直参照)、PBI 2026-09-11-08 のコメントは呼び出し行に移す。
4. alarmRegistry.ts に REVIEW_WEEKLY_ALARM / REVIEW_MONTHLY_ALARM を定義し 8 箇所を置換する。
5. recordingTriggerManager.ts:142 を `DEFAULT_MIN_SCROLL_DEPTH` と `DEFAULT_MIN_VISIT_DURATION * 1000` に置換し import を追加する (:139 と同一式に揃える)。
6. recordingCache.loadCacheFromSession を記述子テーブル (field / timestamp field / TTL / 追加ガード) 化し 3 ブロックを 1 ループにする。
7. sessionStore.ts に `SESSION_KEY_PREFIX = 'sw:'` を export し、SESSION_KEYS の各値と :725 の filter を派生させる。
8. tabCache.ts に private `fromChromeTab(tab)` を抽出し initialize() と add() から使用する (ガード条件は各呼び出し側に残す)。
9. offlineNetworkQueue.ts の dequeue/peek から mutate 内共通部 (filterExpiredAndOverRetry + dropped ログ) を helper 化する。shift / [0] / 返却リストの差分と非永続化ガードは各メソッドに明示のまま残す。
10. RemoteAIService.ts:143 を `AiModelKey.for(slot.provider).readModel(settings)` に置換する (:135 の書き込みは現状維持、providerCatalog.ts:350 は同型 read の共有 helper を評価して適否判断)。
11. npm run validate を通す。

### 落とし穴

- **obsidianClient shim 削除の本体はテスト移行**: 約 30 assertion (obsidianClient.test.ts:362-390、obsidianClient-ipv6.test.ts:9-76、failureTaxonomy-contract.test.ts:181) の参照先変更を先に行う。メソッド削除を先にすると Red の山になる。
- **定数値は pin リテラルと同一であること**: alarmRegistry.test.ts:444-536 はアラーム名リテラル、sessionStore.test.ts:935-1066 は 'sw:rateLimiter' 等を直書き pin。定数化で値が 1 バイトでも変わるとテスト群が全滅する。
- **offlineNetworkQueue の非永続化分岐は明示のまま**: dequeue は取得ジョブを破棄、peek は null 返却でログ文言も異なる。helper への吸収は mutate 内フィルタ部までに留め、persisted チェックとログは各メソッドに残す。
- **AiModelKey.readModel の空文字扱い**: readModel は空文字を未設定扱いにする。現行 :143-144 も truthy チェックで同結果だが、置換後に空文字入力の pin を 1 本追加して確認する。
- **visitThresholds は content script からも使われる Layer 0**: background 側で値を再定義せず import に寄せる (新設ヘルパーは置かない)。

### 範囲

- 含める: 上記 10 項目。挙動不変の機械的整理と、それに付随するテストの参照先移行。
- 含めない: 検証ロジック自体の変更 (obsidianConfigValidator の仕様変更)、アラームスケジュール仕様の変更、storage key の値変更、recordingCache の TTL 値変更、RemoteAIService の slot 解決仕様変更、:135 の書き込み経路の新規 API 化。

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (obsidianClient / alarmRegistry / recordingCache / sessionStore / tabCache / offlineNetworkQueue / RemoteAIService 系)
- [ ] npm run validate 通過
- [ ] 現状と問題の 10 項目が全て解消され、該当リテラル・重複ブロックの grep が 0 件
- [ ] 挙動不変の確認 (アラーム名・しきい値・storage key・例外メッセージの pin テストが無修正で通る)
- [ ] ドキュメント更新の要否を確認 (本 PBI では ARCHITECTURE_MAP 等の更新は不要見込み)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `984f7ae`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: providerCatalog :350 は DEFAULT_SETTINGS の単一キャストで真の重複なしと判断し不変更。テスト 29 assertion を本質実装へ移行。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
