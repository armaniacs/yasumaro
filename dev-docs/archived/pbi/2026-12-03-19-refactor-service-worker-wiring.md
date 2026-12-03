# PBI: service-worker の配線整理

## ユーザーストーリー

保守担当者として、handleX boilerplate と no-op フォールバックの重複を整理したい。なぜなら 28 行の手書き export と 7 箇所の degrade 用 no-op リテラルが、ルーターにハンドラを追加するたびに機械的な追記と参照漏れのリスクを生むから。テスト移行コストが大きいため着手は慎重に、ただし整理価値は確実。

## 優先度

- RICE スコア: 2.0 (Reach 4 / Impact 1 / Confidence 1.0 / Effort 2人日)
- 根拠: handleX boilerplate 28 行と no-op フォールバックの重複整理。テスト移行コストが大きいため RICE は最下位だが、実施価値は確実。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: degraded startup の no-op フォールバックは現状と同一
  Given ルーターや tab cache が無い degraded startup である
  When handleX を参照する
  Then 変更前と同一の undefined または no-op が返り、呼び出し側の存在確認が壊れない

Scenario: 名前付き export は移行中も維持される
  Given service-worker.test.ts が handleX の名前付き参照を使う
  When アクセサ整理を行う
  Then 既存の export 名が 1 行 alias として残り、テストは無変更で通る

Scenario: onRemoved の 2 登録の順序と挙動は変わらない
  Given タブが閉じられる
  When chrome.tabs.onRemoved が発火する
  Then handleTabRemoved の prune と nav trail の clear が変更前と同一の順序で走る
```

## 受け入れ基準

- [ ] ルーター経由の handleX 19 行 (service-worker.ts:278-296) がアクセサ化されるか、アクセサ化しない判断と理由が本 PBI に記録される
- [ ] 移行する場合、既存の export 名が 1 行 alias として維持され、service-worker.test.ts (handle 参照 292 行) が無変更で通る
- [ ] no-op フォールバック 7 箇所 (6 async + 1 sync) が型付き noopHandler 定数 2 つ (async / sync) に置換される
- [ ] chrome.tabs.onRemoved の 2 登録 (:528 と :540-547) について、統合するか分離維持かを判断し、判断をコメントで記録する
- [ ] 分離維持の場合、現在の登録順序 (guard(handleTabRemoved) が先) が保持される
- [ ] npm run validate が緑 (service-worker 系テストの期待値変更は原則なし)

## テスト戦略 (t_wadaスタイル)

- E2E: なし (配線整理のみで degraded startup の挙動は不変)
- 統合: service-worker.test.ts の handle 存在確認と degrade 経路 (:1156 handleTabRemoved describe 含む) が無変更で通ること
- 単体: navTrail/__tests__/navTrailTracker.test.ts の trail clear 契約。no-op フォールバックの形状 (async / sync) を pin する軽量テスト

## 実装アプローチ

- **Red-Green-Refactor**: 既存の service-worker 系テストが pin になる。まず現行で緑を確認し、整理後に無変更で通す
- **挙動不変**: degraded startup での undefined / no-op 返却、リスナ登録順、void-catch のエラーログをすべて凍結
- **alias 移行を標準に**: 名前付き export の消費 (テスト 292 行参照) を一括置換せず、1 行 alias で維持してから段階的に内側だけ差し替える

## 見積もり

3 ストーリーポイント (Effort 2人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)。ルーターに新ハンドラを追加する作業が進行中なら、そのマージ後に着手する (コンフリクト回避)
- テスタビリティ: service-worker.test.ts が動的 import (:2857 以降、複数箇所) と static import (:529) で参照。accessor 化はこの面を変えない
- 非機能要件: 挙動不変 (degraded startup・リスナ順・ログは不変)。権限・CSP・manifest 変更なし。storage key 変更なし。service worker のステートレス性を壊す状態持ち込みをしない

## 変更点の概要

ルーター経由 handleX の手書き export 群、degrade 用 no-op リテラル 7 箇所、chrome.tabs.onRemoved の 2 重登録を整理する。テスト互換のため名前付き export は 1 行 alias として維持し、onRemoved の統合は optional として判断を記録する。

## 現状と問題 (file:line 付き)

- `src/background/service-worker.ts:278-296` ― `export const handleX = messageRouter?.getHandler('TYPE')` が 19 行連続で手書きされている (handleValidVisit から handleDashboardSqlite まで)。ファイル全体では export const handle 行が 28 行 (残り: :322-324, :334-335, :355-356, :402-403)。テストは service-worker.test.ts で handle 参照 292 行 (grep -c 'handle' 実測) に依存する
- `src/background/service-worker.ts:322-324, 334-335, 355-356` ― no-op フォールバックのインラインリテラルが 7 箇所 (`(async (): Promise<void> => {})` が 6 箇所 :322, :323, :324, :334, :335, :355、`((): void => {})` が 1 箇所 :356)。同一の degraded startup 慣用句の重複で、async / sync の 2 形がある
- `src/background/service-worker.ts:528, 540-547` ― chrome.tabs.onRemoved への登録が 2 つ (:528 の guard(handleTabRemoved) と :540-547 の nav trail clear 用インライン listener、独自の void-catch 付き)。1 つのタブ削除関心事が 2 登録に分かれている。handleTabRemoved の prune と trail clear は独立しているが、統合するとコールバック順序が変わるため厳密な挙動不変には分離維持の選択肢がある
- テスト側の実測: service-worker.js を named / dynamic import するテストは service-worker.test.ts (:529 static、:2857 以降 dynamic) ほか service-worker-message-validation.test.ts / service-worker-startup.test.ts / wxt-build.test.ts。参照の本体は service-worker.test.ts の 292 行

## 変更の理由

同じ理由 (ルーターのハンドラ追加) で同時に伸びる boilerplate であり、accessor 化は過度な抽象化ではない。no-op リテラルの重複は degrade 契約 (存在確認の慣習) を 1 箇所に名前を与える効果がある。YAGNI フィルタ通過 (ただし RICE 最下位のため、round3 内の着手順は最後でよい)。

## 実装手順

1. 先に波及範囲を確定: service-worker.test.ts の handle 参照 292 行と import 面を読み、accessor 化するか否かを判断する (判断と理由を本 PBI の受け入れ基準に記録)
2. accessor 化する場合: ルーターに getHandler を束ねた accessor を用意し、既存 export 名を 1 行 alias として維持する (`export const handleValidVisit = handlers.validVisit;` 形)。一括置換でテストを壊さない
3. no-op フォールバック: 型付き `const noopAsyncHandler = async (): Promise<void> => {}` と `const noopSyncHandler = (): void => {}` を定義し、7 箇所を置換。export 側の型注釈 (:322-324, :334-335, :355-356 の明示型) はそのまま残す
4. onRemoved の 2 登録: 統合する場合は同一 listener 内で現行順序 (prune → trail clear) を保持し、分離維持の場合はその理由を NN18 コメント (:533-539) の隣に追記する
5. npm run type-check → npm run validate

### 落とし穴

- **handleX accessor 化の波及**: テスト参照が 292 行に及ぶ。名前付きエイリアスを維持する移行形 (1 行 alias) を標準にし、一括置換でテストを壊さない。dynamic import のテスト (:2857 以降) も alias で吸収される
- **no-op は 2 形ある**: async 6 箇所と sync 1 箇所で、1 つの定数には寄せられない。sync 側 (:356 handleNotificationClicked) を async に寄せると戻り値型が変わり、呼び出し側の void チェーンが変わるため、2 定数に分ける
- **export の型注釈**: :322-324 などは export 側に明示型がある。accessor 化・no-op 定数化のどちらでも、export の型が 1 文字も変わらないことを type-check で確認する
- **onRemoved 統合は optional**: 統合はコールバック順序を変える。handleTabRemoved の prune と trail clear は独立だが、厳密な挙動不変を優先するなら分離維持 + 理由記録でよい。統合する場合のみ service-worker.test.ts:1156 と navTrail/__tests__ で順序 pin を追加する
- **degraded startup の契約**: no-op / undefined の使い分け (ルーター経由は undefined、ハンドラ群は no-op) はコメント (:273-277, :310-313) が文書化している。整理でこの契約を混同しない
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲

- 含める: handleX の accessor 化 (または不採用判断の記録)、no-op 定数 2 つへの置換、onRemoved の判断と記録、必要最小限の pin
- 含めない: テストの一括置換 (alias で維持)、メッセージ契約・trust level・ルーター本体の変更、_sessionReminderClickHandlers 系 (:402-403) の再編、guard ラッパーの変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] no-op インラインリテラルが 0 箇所になり、2 定数 (async / sync) が残っている
- [ ] handleX accessor 化の判断 (実施 / 不採用) が記録され、実施なら export 名が維持されている
- [ ] onRemoved の判断 (統合 / 分離維持) がコメントで記録されている
- [ ] 既存テスト全通過 (service-worker / service-worker-startup / service-worker-message-validation / navTrail 系)
- [ ] npm run validate が緑
- [ ] ドキュメント更新済み (check-docs-chars 緑)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `0755a4b`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: accessor bundling は不採用 (19 export が既に目標の 1 行 alias 形状、テスト 292 参照は 0 行変更で生存)。onRemoved はエラー分類差のため分離維持。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
