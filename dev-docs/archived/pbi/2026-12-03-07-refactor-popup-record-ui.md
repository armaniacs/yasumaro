# PBI: popup 記録 UI の重複統合とエラー可視化

## ユーザーストーリー

保守担当者として、popup のダイアログ表示構造とボタン後始末の重複を 1 箇所に集め、握りつぶされている失敗をログに流したい。なぜなら同じ `show` 構造が 2 つのダイアログで、同じ `close + release` トリプルが 5 つのボタンハンドラで、同じ pausedUntil 抽出が 3 箇所で手書きされており、仕様変更時に同期漏れが実害になるから。さらに裸 catch 2 件はストレージ読み込み失敗や DOM 構築失敗を利用者にも診断ログにも完全に不可視化している。

## 優先度

- RICE スコア: 8.0（Reach = 6 / Impact = 2 / Confidence = 1.0 / Effort = 1.5人日）
- 根拠: ダイアログ構造の重複統合に加え、裸 catch 2 件（障害の完全な不可視化）を logWarn へ寄せる。UI 挙動は不変。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: ダイアログ表示は変更前と同一
  Given 非公開判定されたページで記録を試みる
  When 共有化後の show 構造が実行される
  Then メッセージ文言・showModal の二重表示ガード・フォーカストラップの張り直し・close 時のトラップ解放がすべて変更前と同一である

Scenario: 成功パスではログも UI も変わらない
  Given タグ取得とコピーボタン生成が成功する
  When 記録結果の表示が走る
  Then logWarn は 0 件で、タグパネルとコピーボタンの出力は変更前と同一である

Scenario: 失敗時だけ警告ログが出る
  Given タグ取得が throw する
  When showTagResult が実行される
  Then UI はサイレントのまま（パネルは非表示）で、logWarn が 1 件出力される
```

## 受け入れ基準

- [ ] `showPrivatePageDialog` と `showRecordingFailedDialog` が共有 `showDialog(config)` 経由になり、トラップ ID 状態（`privatePageTrapId` / `recordingFailedTrapId`）は各ダイアログに分離されたまま
- [ ] `wireDialogButtons` の 5 つのボタンハンドラが `closeDialogAndRelease(dialogId, release)` で `getElementById + close + release` のトリプルを置換している
- [ ] `readPausedUntil(state)` 抽出で pausePanel の手書き三項 3 箇所が消え、`assertToolbarBadge` の非 null パラメータ契約が維持される
- [ ] `releaseRecordButton()` 抽出で cancel / finishToIdle のボタン復帰テールが一本化され、`sessionLockedCache` 早期リターンは cancel 専用のまま残る
- [ ] `showTagResult` と `showCopyMarkdownButton` の裸 catch に logWarn が追加され、成功パスではログ出力が増えない
- [ ] 既存テスト（privatePageDialog 系 3 ファイル、pausePanel 系 2 ファイル、recordOrchestrator、recordSession-lock）が全緑

## テスト戦略 (t_wadaスタイル)

- E2E: なし（popup 内の構造統合とログ追加のみ）
- 統合: recordOrchestrator の catch 経路 pin（:443-459 の showTagResult 系 pin と整合させる）。logWarn 呼び出しをスパイし、失敗時のみ発火することを検証
- 単体: `readPausedUntil` の table テスト（null / success false / pausedUntil 非数 / 正常値）。`closeDialogAndRelease` と `showDialog` のトラップ解放順序テスト

## 実装アプローチ

Red-Green-Refactor。まず既存テストで現在の挙動（ダイアログの表示順、トラップ解放、ボタン復帰、サイレントフェイル）を pin する（Green の安全網）。その後、挙動を一切変えずに構造の統合（Refactor）を行う。logWarn 追加のみが観測可能な差分だが、これは失敗パス専用であり成功パスの観測結果は不変。各ステップで `npm run validate` を回す。

## 見積もり

3pt（低）

## 技術的考慮事項

- 依存関係: なし（先行 PBI なし）
- 非機能要件: 挙動不変（UI の表示・操作結果は同一）。権限追加なし。CSP 影響なし（DOM 構築は textContent 維持、innerHTML は導入しない）。storage key 変更なし
- i18n / アクセシビリティ: ダイアログのメッセージキーとフォーカストラップの挙動を変えない（WCAG 2.1 AA のフォーカス管理を維持）

## 変更点の概要

popup 記録 UI の重複を 4 種類統合する。(1) 2 つのダイアログの show 構造を `showDialog(config)` に、(2) 5 つのボタンハンドラの close + release トリプルを `closeDialogAndRelease` に、(3) pausedUntil 抽出 3 箇所を `readPausedUntil` に、(4) cancel / finishToIdle のボタン復帰テールを `releaseRecordButton` に集約する。あわせて showTagResult と showCopyMarkdownButton の裸 catch に logWarn を追加し、失敗を診断ログに可視化する。

## 現状と問題 (file:line 付き)

- `src/popup/privatePageDialog.ts:48-66` と `:73-89` ― `showPrivatePageDialog` と `showRecordingFailedDialog` が show 構造全体（dialog lookup キャスト、message 埋め込み、open ガード、`ensureCloseRelease`、release-trap、`focusTrapManager.trap`）を複製。差分は id・メッセージキー・トラップ関数のみ。呼び出し元: 両者とも `src/popup/popup.ts:17` で import
- `src/popup/privatePageDialog.ts:151-153, 159-161, 174-176, 194-196, 202-204` ― `wireDialogButtons` の 5 つのボタンハンドラが `getElementById(...) as HTMLDialogElement; dialog?.close(); releaseXxxTrap();` のトリプルを反復
- `src/popup/pausePanel.ts:80-83, 121-122, 148-151` ― `state !== null && state.success === true && typeof state.pausedUntil === 'number' ? state.pausedUntil : null` の抽出が手書きで 3 箇所。`assertToolbarBadge` はパラメータが非 null なため null チェックを持たない（この契約差異は統合時に保持する必要がある）
- `src/popup/recordCurrentPage/recordSession.ts:293-297` と `:305-309` ― `cancel()` と `finishToIdle()` が同一のボタン復帰テール（`getElementById('recordBtn')` キャスト + `getCurrentTab` + `isTabRecordable` + `resetRecordButton`）を複製。`:324-325` の showButtonResultState タイマーが第 3 の簡略 variant（タブガードなし）。`cancel()` の `sessionLockedCache` 早期リターン（`:289-292`）は cancel 専用であり統合対象外
- `src/popup/recordCurrentPage/recordSession.ts:359-361` ― `showTagResult` が全失敗を裸 catch で握りつぶし、ストレージ読み込み失敗やタグ読み込み失敗が不可視。`:429-431` の reportActivity が logWarn の前例（同じファイル内で既に確立済み）
- `src/popup/recordCurrentPage/recordSession.ts:416-419` ― `showCopyMarkdownButton` が構築 / append 失敗を裸 catch で握りつぶし false を返す。利用者にもログにも見えない
- 関連テスト: `src/popup/__tests__/privatePageDialog.test.ts`、`privatePageDialog-r2.test.ts`、`privatePageDialog-recordRejection.test.ts`、`pausePanel.test.ts`、`pausePanel-r2.test.ts`、`recordOrchestrator.test.ts`、`recordSession-lock.test.ts`

## 変更の理由

同じ理由（ダイアログ仕様の変更、ボタン後始末の変更、pausedUntil 応答契約の変更）で同時に変わる関係にあり、共通化は過度な抽象化ではない。裸 catch は「失敗を意図的に無視する」設計判断が記録されておらず、障害調査の起点を奪う。reportActivity の logWarn 前例（PBI 2026-10-21-02 由来）に寄せて可視化方針をファイル内で統一する。YAGNI フィルタ通過。

## 実装手順

1. `recordOrchestrator.test.ts` / `privatePageDialog-recordRejection.test.ts` の既存 pin を確認し、catch 経路の期待値を記録する
2. logWarn 追加（最も小さい差分から）: `showTagResult` の catch（:359-361）と `showCopyMarkdownButton` の catch（:416-419）に `logWarn` を追加する。メッセージと context 引数は reportActivity（:429-431）の形式（`{ error: errorMessage(e) }`、第 4 引数にモジュール名）に合わせる
3. `readPausedUntil(state: PauseStateResponse | null)` を pausePanel に抽出し、3 箇所を置換する。`assertToolbarBadge` は非 null パラメータのままヘルパーへ委譲する
4. `closeDialogAndRelease(dialogId, release)` を抽出し、5 つのボタンハンドラのトリプルを置換する
5. `showDialog(config)` を抽出し、2 つのダイアログ関数を config 差分（id、メッセージキー、トラップ関数）だけにする。トラップ ID 状態は分離したままにする
6. `releaseRecordButton()` を抽出し、cancel / finishToIdle の同一テールを置換する。タイマー側（:324-325）はタブガードの有無が異なるため、ガード差異をコメントで明示するか、ガード付き variant だけを統合する
7. `npm run validate` を実行し、全テストと type-check が通ることを確認する

### 落とし穴

- **ログ追加は失敗時に限り発火する**: 成功パスの観測結果は不変だが、recordOrchestrator.test.ts の既存 pin が catch 経路を `not.toHaveBeenCalled()` 系で pin している場合がある。logWarn スパイの期待値と整合させてから置換する
- **assertToolbarBadge の null チェック省略は契約**: パラメータが非 null のため `state !== null` を持たない。ヘルパーに null 許容を持たせても、呼び出し側の契約（非 null パラメータ）を変えない
- **cancel() の sessionLockedCache 早期リターンは統合しない**: 「解除中にロックされた場合はボタンを戻さない」（PBI 2026-11-23-03）は cancel 専用の挙動。finishToIdle には存在しない分岐を誤って共有化しない
- **ダイアログの再表示ガードとトラップ二重張り防止の順序**: `ensureCloseRelease` → release-trap → trap の順序（:61-65、:84-88）は InvalidStateError と二重トラップの双方を防ぐ。統合時に順序を変えない
- **wireOnce の wired 判定**: ボタン要素は `dataset.wired` で再接続を防いでいる。ハンドラ内の構造を変えても wireOnce の契約は触れない

### 範囲

含める:

- privatePageDialog.ts の show 構造統合と closeDialogAndRelease 抽出
- pausePanel.ts の readPausedUntil 抽出
- recordSession.ts（recordCurrentPage 配下）の releaseRecordButton 抽出と裸 catch 2 件への logWarn 追加

含めない:

- ダイアログの文言・i18n キー・UI レイアウトの変更
- reportActivity を含む既存 logWarn の文言変更
- sessionLockedCache 分岐や recordingPipeline（background 側）への波及
- タブガード付き/なしの variant 統合を 1 関数に押し込む無理な共通化（ガード差異の解消は別途）

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過（privatePageDialog 系、pausePanel 系、recordOrchestrator、recordSession-lock 系）
- [ ] `npm run validate` 通過
- [ ] show 構造の複製、close + release トリプル、pausedUntil 三項の手書きが grep で 0 件になる
- [ ] 裸 catch 2 件に logWarn が付き、成功パスでログが増えないことをテストが pin している
- [ ] ドキュメント更新不要の判断を本 PBI に記録（構造統合のみで利用者向け仕様変更なし）

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `0ddf7b1`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: showButtonResultState のタイマー変種は tab guard 差があるため統合せず差分をコメント化。popup 全 1,019 テスト緑。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
