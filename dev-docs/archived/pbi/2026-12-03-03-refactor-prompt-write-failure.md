# PBI: カスタムプロンプトの書き込み失敗の堅牢化

## ユーザーストーリー

保守担当者として、プロンプトの削除・有効化の書き込み失敗をユーザーに見せたい。なぜなら handleSavePrompt は失敗時にエラー表示するのに handleDeletePrompt / handleActivatePrompt は無保護で、クリックハンドラの void ラップが rejected write を silent unhandled rejection として握り潰し、さらに失敗時にスナップショットが storage と乖離する二次障害まで起きるから。

## 優先度

- RICE スコア: 12.0（Reach = 4 / Impact = 3 / Confidence = 1.0 / Effort = 1人日）
- 根拠: 削除・有効化の書き込み失敗がユーザーに見えない実害 (Impact 3)。失敗時にスナップショットが storage と乖離する二次障害も解消。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 削除の成功パスは現状と同一
  Given 保存済みカスタムプロンプトが1件あり削除確認ダイアログで承認した
  When handleDeletePrompt の書き込みが成功する
  Then 表示されるステータスとリスト再描画と storage の CUSTOM_PROMPTS 値が変更前と同一である

Scenario: 削除の書き込み失敗が可視エラーになる
  Given settingsRepository.set が拒否される状態がある
  When 削除ボタンをクリックする
  Then 「保存できなかった」旨の error ステータスが表示され success 表示は出ない
  And currentSettings の CUSTOM_PROMPTS スナップショットは storage と乖離しない

Scenario: 複製時の接尾辞はロケール解決で現行フォールバックと同一
  Given カスタムプロンプト "Original" がある
  When 複製ボタンをクリックする
  Then エディタの名前欄に ja/en ロケールキー由来の接尾辞付き名称が入り キー未解決時は現行どおり "Original (Copy)" となる
```

## 受け入れ基準

- [ ] handleDeletePrompt と handleActivatePrompt の `settingsRepository.set` が handleSavePrompt と同一形の try/catch で保護され、失敗時に error ステータスが表示される (成功パスの終状態は変更前と同一、失敗パスのみ可視エラーを獲得する堅牢化)
- [ ] 失敗時に `currentSettings[StorageKeys.CUSTOM_PROMPTS]` への書き戻しが行われない。すなわちスナップショット更新は書き込み成功後へ移動する
- [ ] wirePromptListButtons のボタン id 接頭辞が buildPromptItemRow 側の構成要素 (buttonIdPrefix + action + buttonIdSuffix) から派生し、文字列リテラルの reverse-engineer がなくなる
- [ ] `(Copy)` 接尾辞が getMessageOr シーム (src/utils/i18n.ts:92) 経由になり、public/_locales/ja/messages.json と public/_locales/en/messages.json に新キーが追加される。フォールバックは現行テキスト `(Copy)` を維持
- [ ] delete/activate の rejection テストが新規追加され、save-rejection テスト (customPromptManager.test.ts:492-513) と同形で通る
- [ ] 既存の (Copy) リテラルを pin するテストが仕様改善テストとして更新され、customPromptManager 系テストが全緑
- [ ] `npm run build` と `npm run validate` が通過する

## テスト戦略 (t_wadaスタイル)

- E2E: なし (popup UI の単体範囲で完結)
- 統合: click ハンドラから repository mock までの通しテスト。delete/activate の書き込み拒否時に error ステータスが出て fake success が出ないこと。スナップショット乖離がないことの assert
- 単体: wirePromptListButtons の id 派生 (buildPromptItemRow の定数から組み立てた接頭辞で wiring されること) と、(Copy) 接尾辞の getMessageOr フォールバック

## 実装アプローチ

Red-Green-Refactor。まず handleDeletePrompt / handleActivatePrompt の rejection テストを書いて現状の握り潰しを Red で固定する。try/catch 追加とスナップショット更新の移動で Green にする。id 派生の定数化と (Copy) の i18n 化は Refactor 相で、成功パスの観測結果を一切変えない。失敗パスへの可視エラー追加は挙動改善だが、リポジトリの先行例 (PBI 03 の save 失敗堅牢化) と同じ「堅牢化」枠で扱う。

## 見積もり

2pt (🟡中 / Effort 1人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)
- 非機能要件: 成功パス挙動不変・storage key 変更なし (CUSTOM_PROMPTS の delta write を維持、PBI 2026-09-17-17 の前提を守る)・popup UI のみで manifest 権限と CSP への影響なし・i18n キーは ja/en 両方に追加

## 変更点の概要

customPromptManager.ts の delete / activate ハンドラに save ハンドラと同一の書き込み失敗ハンドリングを複製せず踏襲して追加する。スナップショット更新を書き込み成功後へ移動し、ボタン id の reverse-engineer を buildPromptItemRow 側の定数からの派生に置き換え、`(Copy)` 接尾辞を getMessageOr シームに乗せる。

## 現状と問題 (file:line 付き)

- `src/dashboard/settings/customPromptManager.ts:505` | handleDeletePrompt の `await settingsRepository.set(...)` に try/catch がなく、クリック側は `void handleDeletePrompt(pid)` でラップ (:260) するため、rejected write が silent unhandled rejection になる。handleSavePrompt はまさにこの失敗をガードしている (:418-425 の try/catch と :660-666 の void ラッパ注記)。
- `src/dashboard/settings/customPromptManager.ts:570` | handleActivatePrompt も同様に無保護 (void ラップは :264 と :267)。
- `src/dashboard/settings/customPromptManager.ts:417, :504, :569` | 3 ハンドラとも await 前に `currentSettings[StorageKeys.CUSTOM_PROMPTS]` を更新するため、書き込み失敗時に in-memory スナップショットが storage と乖離し、次回 init まで持続する。
- `src/dashboard/settings/customPromptManager.ts:253-273` | wirePromptListButtons が `'edit-prompt-'` `'delete-prompt-'` `'activate-prompt-'` `'duplicate-prompt-'` のリテラルで button id を再パースする (:255-271)。buildPromptItemRow は `${cfg.buttonIdPrefix}${action}${cfg.buttonIdSuffix}-${cfg.id}` で構築しており (:109-110)、suffix の改名が全行ボタンを静かに無接続化する。
- `src/dashboard/settings/customPromptManager.ts:627` | `promptNameInput.value = \`${name} (Copy)\`` がハードコードのユーザー向けテキスト。本ファイルの他の user-facing 文字列はすべて getMessageOr シーム (src/utils/i18n.ts:92、ロケールは public/_locales/{ja,en}/messages.json) を使っており、ここだけ漏れている。
- テスト現状: customPromptManager.test.ts:492-513 は save-rejection のみカバー。delete/activate rejection のテストは不在。(Copy) リテラルは customPromptManager.test.ts:706, :745, :770 と customPromptManager-r2.test.ts:650, :663 と customPromptManager-r3.test.ts:414, :526, :543 が pin している。

## 変更の理由

(1) 実害: 削除・有効化の書き込み失敗がユーザーに見えず、何も起きていないように見える。(2) DRY: 正しい失敗ハンドリングが同一ファイル内の save に既に存在し、それを踏襲するだけで統一できる。(3) 変更結合: ボタン id の構築側とパース側が離れており、suffix 改名が静かに壊れる。(4) i18n 規約: user-facing テキストの getMessage 義務から 1 箇所だけ漏れている。

## 実装手順

1. 先行テスト: customPromptManager.test.ts:492-513 の save-rejection テストを鋳型に、delete と activate の rejection テストを追加する (Red)。assert は「error ステータスが出る」「success クラスが出ない」「スナップショットが更新されない」。
2. handleDeletePrompt / handleActivatePrompt に save と同一形の try/catch を追加し、失敗時に showStatus error を出して早期 return する (Green)。
3. スナップショット更新 (`currentSettings[StorageKeys.CUSTOM_PROMPTS] = prompts`) を `await settingsRepository.set` の成功後に移動する。失敗時は renderPromptList も success 表示も出さない (save 失敗パスがフォーム reset しないのと同一の理由)。
4. wirePromptListButtons の接頭辞 4 種を buildPromptItemRow の構成要素から派生させ、リテラルを消す。
5. `(Copy)` を getMessageOr に置換し、public/_locales/ja/messages.json と public/_locales/en/messages.json にキーを追加する。フォールバックは `(Copy)`。
6. (Copy) リテラルを pin する既存テストを新しいシーム経由の期待値に更新する (仕様改善テストとして、取消ではなく意図的更新)。
7. `npm run build` 後に `npm run validate` を実行して全緑を確認する。

### 落とし穴

- **既存テストが現状を pin している**: (Copy) リテラルや「失敗が無視される」現状を pin するテストは仕様改善テストとして更新する。失敗パスの新規テストのみが以後の behavior pin になる。
- **スナップショット更新の移動順**: 成功時の終状態を同一に保つため、移動先は「書き込み成功後・status 表示/再描画前」。途中に early return を挟まない。
- **id parse の接頭辞は定数から派生**: `'edit-prompt-'` 等を再びリテラル化せず、buildPromptItemRow 側の buttonIdPrefix / action / buttonIdSuffix の組合せから組み立てる。reverse-engineer を残さない。
- **(Copy) のロケールキー追加漏れ**: getMessageOr(key, '(Copy)') のみで ja/en キーを足さないと、キー未解決時に英文フォールバックが日本語 UI に出続ける。両 messages.json への追加を同一コミットで行う。

### 範囲

- 含める: 上記 3 ハンドラの堅牢化、id 派生の定数化、(Copy) の i18n 化と ja/en キー追加、関連テストの追加・更新
- 含めない: handleSavePrompt 自体の再設計、showConfirmDialog や showStatus の API 変更、storage 構造の変更、プリセットプロンプトの仕様変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (customPromptManager.test.ts / customPromptManager-r2.test.ts / customPromptManager-r3.test.ts / customPromptManager-provider-guard.test.ts)
- [ ] `npm run validate` 通過
- [ ] ドキュメント更新済み (i18n キー追加に伴う docs/i18n-guide.md の言及が必要なら本 PBI に記録)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `b0794a3`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: 失敗表示キーは既存 saveError を流用 (save と同一形のため)。検証: customPromptManager 系 4 ファイル 126 テスト+check-i18n 緑。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
