# PBI: 調査レポートとリマインダー通知クリックの実行時同意ゲートを強制する

## 優先度
- 順位: 9
- RICE: 7.50 (R=5, I=3, C=1.0, E=2)
- 根拠: 同意撤回後に保存履歴由来のレポート生成・Obsidian 追記やリマインダーからの Daily Note 追記が実行できてしまうプライバシー契約違反を塞ぐ
- 依存: なし

## ユーザーストーリー
プライバシー同意を撤回した利用者として、撤回後は保存履歴の読み出しや Obsidian への追記がどの経路からも行われてほしくない。なぜなら、同意の再読込は記録経路だけで守られていれば十分ではないから。

## 背景
- `dev-docs/SECURITY_REVIEW_GUIDE.md:293-304` は、記録行や派生サマリを扱う経路は実行時に同意を再確認する必要があると定める。`coreCrudHandler.ts:100-107` (Obsidian へのエクスポート) と `reviewSummaryGenerator.ts:422-431` は既に実行時 `isConsentGranted` を読む。
- `src/background/researchReportGenerator.ts:82-90,218-280,369-372` は `isConsentGranted` を持たず、`EXPORT_RESEARCH_REPORT` は同意撤回後も履歴を検索してレポートを生成し、`sendToObsidian` 指定時は Obsidian に追記する。
- `src/background/scheduling/sessionReminderClick.ts:146-156` は同意を確認せず、保存記録のタイトル・URL を Daily Note に追記する。`src/background/service-worker.ts:392-427` の配線にも同意ゲートがない。
- `src/background/compositionManifest.ts:183-191` の research report generator 配線にも同意依存がない。

## BDD受け入れシナリオ

```gherkin
Scenario: 同意撤回後は調査レポートを生成しない
  Given プライバシー同意が撤回されている
  When EXPORT_RESEARCH_REPORT を実行する
  Then SQLite の履歴を読まず、失敗理由 privacy_consent_required が返る
  And downloadMarkdown と Obsidian への追記は呼ばれない

Scenario: 同意撤回後はリマインダークリックで Daily Note に追記しない
  Given リマインダー通知が表示され、その後プライバシー同意が撤回されている
  When 通知をクリックする
  Then レコードの読み出し・タブを開く操作・Daily Note 追記・通知クリアは行われない

Scenario: 同意がある場合の既存動作は維持される
  Given プライバシー同意が有効である
  When 調査レポートを生成し、リマインダー通知をクリックする
  Then 従来どおりレポート配信とタブオープン・TODO 追記・通知クリアが行われる
```

## 受け入れ基準
- [x] `ResearchReportGeneratorDeps` に `isConsentGranted: () => Promise<boolean>` を追加し、`generate` が履歴検索の前に同意を実行時確認する
- [x] 同意なしは `{ success: false, error: 'privacy_consent_required' }` を返し、ダウンロード・Obsidian 追記を行わない
- [x] `compositionManifest.ts` で `isConsentGranted: () => hasPrivacyConsent()` を配線する
- [x] `SessionReminderClickDeps` に `isConsentGranted` を追加し、`onClicked` がレコード読み出し前に確認する
- [x] `service-worker.ts` のリマインダークリック配線に `() => hasPrivacyConsent()` を渡す
- [x] 両経路の同意なしテストと既存の成功テストが緑
- [x] 対象テスト、`npm run type-check`、`npm run lint` が緑

## テスト戦略
- `researchReportGenerator.test.ts` の makeDeps に `isConsentGranted` の既定 `async () => true` を足し、false のとき `query` も `downloadMarkdown` も呼ばれないテストを追加する
- `sessionReminderClick.test.ts` の makeDeps に既定 true を足し、false のとき `queryRecordById` / `openTab` / `appendTodoToDailyNote` / `dismissNotification` が呼ばれないテストを追加する
- `compositionManifest` / `service-worker` の配線テストがあれば更新する

## 見積もり
2 SP / 副作用: なし (同意撤回時の拒否を既存契約へ揃える)

## Definition of Done
- [x] 実装と回帰テストが完了
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に追記
