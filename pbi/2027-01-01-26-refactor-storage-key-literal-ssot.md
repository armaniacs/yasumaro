# PBI: ストレージキーの生リテラル参照を SSOT 定数へ統一する

## 優先度

- 順位: 5 / 9
- RICE スコア: 4.00(Reach 4 × Impact 1 × Confidence 1.0 ÷ Effort 1)
  - Reach 4: 対象キー(`pending_pages`・`settings`・`settings_migrated`)を参照する production の経路。dashboard の履歴パネル、recording cache、allowedUrls 同期、settings snapshot/repository
  - Impact 1: AGENTS.md が高リスク領域と定める storage key 構造の改名時に、片側だけ更新されて既存データが見えなくなる事故を防ぐ。利用者から見える変化はない
  - Confidence 1.0: 既存 SSOT 定数が既に存在し、機械的な置換で完結する
  - Effort 1: リテラル置換と pin テスト追加のみ。lock 契約には触れない
- 根拠: 高リスク領域のキー名統一。機械的な置換で挙動不変
- 依存: なし
- 出所: round7・SoC 観点

## ユーザーストーリー

保守担当者として、storage key の参照を定義定数へ一本化したい。なぜなら、AGENTS.md で高リスクとされるキー名が生リテラルで残ると、改名時に片側だけ更新されてデータが見えなくなるから。

## 背景

AGENTS.md は storage key 構造を高リスク領域としている。キー名の SSOT 定数は既に存在するが、実コードには同じキー名の生リテラルが残っており、キー名を変える作業のたびに置換漏れのリスクを抱える。確認済みの実コード(2027-01-01。着手前に再実行すること):

- `pending_pages`
  - 生リテラル: `src/dashboard/panels/asyncData/sqliteHistoryModel.ts:501` の `changes['pending_pages']`(chrome.storage.onChanged の微分検知)
  - SSOT: `src/utils/pendingStorage.ts:69` の `PENDING_PAGES_KEY = 'pending_pages'`
- `settings` と `settings_migrated`
  - 生リテラル: `src/background/recording/recordingCache.ts:168` の `'settings' in changes`、`src/background/allowedUrlsSync.ts:49` の `changes['settings']`、`src/utils/storage/settingsSnapshot.ts:31` の `port.get(['settings', 'settings_migrated'])`(同ファイル 34 行目の `raw['settings_migrated']` も同様)
  - 確認時に追加発見: `src/utils/storage/SettingsRepository.ts:245` 付近の `result['settings']` / `result['settings_migrated']`
  - SSOT: `src/utils/storage/blobTierRead.ts:15` の `SETTINGS_BLOB_STORAGE_KEY = 'settings'`、`src/utils/storage/settingsMigrationState.ts:20` の `SETTINGS_MIGRATED_KEY = 'settings_migrated'`

対象外を明示する:

- `src/utils/storage/SettingsRepository.ts:117` などの `withLock('settings', ...)` に渡す第 1 引数は、StorageTransaction の lock 契約(CAS 単位の識別ラベル)であり、キー名の SSOT とは別系統である。この PBI では lock ラベルを意図的に変更しない。`withOptimisticLock(PENDING_PAGES_KEY, ...)` のようにキー定数が lock 名として流用されている箇所も、契約としては lock 名であり、置換の対象判定ではキー SSOT と区別する

## BDD受け入れシナリオ

```gherkin
Scenario: pending_pages の change 検知が SSOT と同じキー定数で動く
  Given ダッシュボードの履歴パネルが起動している
  When  chrome.storage.local の pending_pages に変化が起きる
  Then  listener は changes のキーと PENDING_PAGES_KEY の一致で onChange を呼ぶ
  And   production コードに生リテラル 'pending_pages' は残らない

Scenario: settings の change 検知と snapshot 読み出しが同じキー定数を使う
  Given recordingCache と allowedUrlsSync が settings の変更を待ち受けている
  And   readSettingsSnapshot が設定を raw 読み出ししている
  When  settings blob が更新される
  Then  両者の検知は changes のキーと SETTINGS_BLOB_STORAGE_KEY の一致で行われる
  And   readSettingsSnapshot は SETTINGS_BLOB_STORAGE_KEY と SETTINGS_MIGRATED_KEY の 2 キーを読む
  And   migration 判定は SETTINGS_MIGRATED_KEY との一致で行われる

Scenario: リテラルを SSOT 定数へ置換しても既存の挙動が変わらない
  Given 置換前の版で pending_pages と settings の保存・読み出し・change 検知が動いている
  When  生リテラルを SSOT 定数へ置換して再ビルドする
  Then  既存の単体テストと統合テストがすべて緑である
  And   保存済みデータの読み書きと change 検知の結果は置換前と同一である

Scenario: 意図的なリテラル再導入は pin テストが検出する
  Given 対象ファイルの生リテラルを scan する pin テストが存在する
  When  対象ファイルに生リテラル 'settings' を再導入する
  Then  pin テストが赤になり、SSOT への統一を促す
```

## 受け入れ基準

- [ ] 対象キー(`pending_pages`・`settings`・`settings_migrated`)の production コードの生リテラル参照を、既存 SSOT 定数(`PENDING_PAGES_KEY`・`SETTINGS_BLOB_STORAGE_KEY`・`SETTINGS_MIGRATED_KEY`)または既存ヘルパーへ置換した
- [ ] 対象外(ロック名など別契約)を区別してコメント/テストで明示した。`withLock('settings', ...)` の lock ラベルは変更しない
- [ ] `pending_pages` と settings 関連のキー定義が単一の場所から参照されることを pin する回帰テストを追加した(対象ファイルのリテラル残存検出。SSOT 定義モジュール自身、コメント、テストコードなど必要な箇所は allowlist 付きで明示)
- [ ] 負の証明: 対象ファイルに意図的に生リテラルを再導入すると、pin テストが赤になることを確認した
- [ ] 既存テストが緑で、挙動変更がない(置換前後で保存・読み出し・change 検知の結果が同一)
- [ ] `npm run validate` と `npm run build` が通る

## テスト戦略

- parity: 置換前後で既存テスト(pendingStorage、SettingsRepository、settingsSnapshot、recordingCache、allowedUrlsSync 関連)を実行し、結果が一致することを確認する。挙動は変えないので、テストの期待値は原則変更しない
- 静的 scan pin: 対象ファイルを scan して生リテラルの残存を検出する回帰テストを追加する。SSOT 定義モジュール(`pendingStorage.ts`、`blobTierRead.ts`、`settingsMigrationState.ts`、`types.ts` 系)と、lock ラベルやコメントの文字列は allowlist に明示する
- 負の証明: pin テストに生リテラルを一時的に戻して赤になることを手順として確認する
- validate/build: `npm run validate` と `npm run build` が通ること

## 見積もり

1 ストーリーポイント / 影響度 中 / 難易度 低

## Definition of Done

- [ ] 実装・テスト完了(production の生リテラル置換、pin テスト追加、対象外の明示コメント)
- [ ] 負の証明: 意図的なリテラル再導入を pin テストが検出することを確認した
- [ ] `npm run validate` / `npm run build` が緑
- [ ] CHANGELOG 更新(利用者から見た挙動変化がなければ不要。不要の場合はその理由を本 PBI に記録)
- [ ] 完了後、pbi-cleanup のフローに従ってアーカイブと 00-INDEX 更新
