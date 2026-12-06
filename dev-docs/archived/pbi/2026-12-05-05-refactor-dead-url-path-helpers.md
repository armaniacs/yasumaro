# PBI: 死蔵 URL パスヘルパーの削除

## ユーザーストーリー
yasumaro の保守担当者として、本番呼び出しゼロの URL パスヘルパー (sanitizePathForUrl / encodePathForUrl) の削除がほしい、なぜなら URL パス実装が 2 系統生存したまま「どちらを直すべきか」の判断コストと、エスケープ技法の進化時に片方だけ修正される事故の温床が残り続けるから。

## 優先度
- RICE スコア: 1.00 (Reach 2 × Impact 0.5 × Confidence 1.0 ÷ Effort 1)
  - Reach 2: URL パス生成 (dailyNotePathBuilder / obsidianClient 周辺) を触る開発者
  - Impact 0.5: 実行時挙動の変化なし。混線リスクと読者コストの削減
  - Confidence 1.0: 本番呼び出しゼロを grep で実証済み (2026-12-05 再確認)
  - Effort 1: 2 関数と専用テストの削除のみ
- 出所: 2026-12-05 大局的コードレビュー round4 の Quick Win 群 (順位 5 / 全 11 件)。RICE 採点表は [2026-12-05-00-backlog-holistic-review.md](2026-12-05-00-backlog-holistic-review.md) を参照

## 背景 (2026-12-05 調査)
- `sanitizePathForUrl` (pathSanitizer.ts:193-226) と `encodePathForUrl` (pathSanitizer.ts:234-244) の本番呼び出しはゼロ。参照は pathSanitizer.ts の定義自身と `src/utils/__tests__/pathSanitizer.test.ts` のみ (grep で 2026-12-05 再確認済み)
- URL パス役割は `src/utils/dailyNotePathBuilder.ts` へ移管済み: `sanitizePathComponent` (:191-202) が危険検査 + URL メタ文字エンコードを担い、`buildDailyNotePath` (:211) が生成、sink は `src/background/obsidianClient.ts:226-229`。旧ラッパーが生存したまま「URL パス実装が 2 つ生きている」状態
- エスケープ技法の進化時の修正漏れ温床は実例がある: VULN-001 のドットセグメント教訓 (dev-docs/archived/plans/2026-07-31-vuln-001-002-fixes.md、その後 PBI 2026-12-03-01 でデコード後再検査まで強化) は dailyNotePathBuilder 側のみに適用済みで、pathSanitizer 側の旧ラッパーは教訓を反映していない (`..` 検出時の挙動が throw 後の無音フォールバックのまま)
- テストファイルにも死蔵関数の専用 describe が同居する:
  - `sanitizePathForUrl` 用: pathSanitizer.test.ts:150-207
  - `encodePathForUrl` 用: 同 :209-241
  - 「既存コードとの統合検証」describe (:243-278) のうち最初の 2 テスト (:244-257 と :259-270) は sanitizePathForUrl 経由で dailyNotePathBuilder と結合するテスト。3 つ目 (:272-277) は sanitizePathSegment のみを使用

## ビジネス価値
- URL パス実装の SSOT が dailyNotePathBuilder.ts に 1 本化され、エスケープ技法進化時の修正漏れ (2 系統のうち片方だけ直す事故) が構造的に起きなくなる
- 死蔵コード (実装約 52 行 + 専用テスト約 100 行) の読者コストが消える。pathSanitizer.ts はエクスポートフォルダのサニタイズに専念し、ファイルの責務が実態と一致する
- 測定方法: リポジトリ全体で sanitizePathForUrl / encodePathForUrl の参照が 0 件になること、および npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: 死蔵ヘルパーはリポジトリから消えている
  Given 本番コードの URL パス生成の SSOT は dailyNotePathBuilder.ts である
  When リポジトリ全体で sanitizePathForUrl と encodePathForUrl を検索する
  Then ヒットは 0 件である

Scenario: 実行時サニタイザの挙動は不変である
  Given pathSanitizer.ts の sanitizePathSegment / resolveSafeExportDir / isSafeExportDir が存在する
  When 既存の pathSanitizer テスト (削除対象 describe を除く) を実行する
  Then 全テストが無変更で通る (エクスポートフォルダの保存時バリデーションと実行時フォールバックの SSOT は不変)

Scenario: URL パス生成は dailyNotePathBuilder の SSOT のみで動く
  Given ユーザー設定のデイリーノート保存先が "raw/YYYY-MM-DD" である
  When 本日の訪問を記録する
  Then 生成パスは本 PBI 以前と同一である
```

## 受け入れ基準
- [x] sanitizePathForUrl (pathSanitizer.ts:193-226) と encodePathForUrl (pathSanitizer.ts:234-244) が削除されている
- [x] pathSanitizer.ts 冒頭の import 3 件 (:7-9、errorMessage / logWarn / ErrorCode) は削除後に未使用になるため一緒に削除されている
- [x] pathSanitizer.test.ts の該当 describe のみ削除されている: sanitizePathForUrl (:150-207) と encodePathForUrl (:209-241)、および「既存コードとの統合検証」(:243-278) のうち sanitizePathForUrl を使う 2 テスト (:244-257 と :259-270)。:272-277 (sanitizePathSegment の再現テスト) は維持
- [x] テストファイル冒頭の import (:7) から sanitizePathForUrl / encodePathForUrl の specifier が除かれている
- [x] sanitizePathSegment / resolveSafeExportDir / isSafeExportDir は 1 行も変更されていない (実行時 SSOT、PBI 2026-12-04-01 の依存先)
- [x] 削除後、リポジトリ全体で sanitizePathForUrl / encodePathForUrl の参照が 0 件
- [x] npm run validate 緑 (pathSanitizer 系の残存テスト全件を含む)

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (削除のみ、外部挙動不変)

### 統合テスト
- 既存 pathSanitizer / dailyNotePathBuilder / settingsExportImport 系テスト群が無変更で緑 (実行時サニタイザ SSOT の pin)。BDD シナリオ 2 と 3 はこの既存テスト群の無変更通過で代替する

### 単体テスト
- 削除自体に新規テストは不要。網羅性は grep ベースの検証 (受け入れ基準) と type-check / lint (未使用 import の残存は落ちる) で担保する

## 実装アプローチ
- **Red-Green-Refactor**: 新規テストは書かず、既存テストを pin として削除する。先にテストファイルの該当 describe を削除してから実装を削除し、常に緑を維持する
- 削除順序: テスト → 実装 → 未使用 import → grep 確認 → validate

## 見積もり
1 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (round4 推奨バッチ 1 の [01, 02, 05, 09, 11] で並列実施可)
- テスタビリティ: 挙動変更なしのため、既存テストの無変更通過が唯一の担保
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。バンドルサイズは微小に縮小
- 外部挙動: 完全に不変 (死蔵関数の削除のみ)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点)
```bash
sed -n '193,226p' src/utils/pathSanitizer.ts   # sanitizePathForUrl (削除対象)
sed -n '234,244p' src/utils/pathSanitizer.ts   # encodePathForUrl (削除対象)
grep -rn "sanitizePathForUrl\|encodePathForUrl" src entrypoints cli --include="*.ts"   # 本番呼び出しゼロの再確認
sed -n '1,12p' src/utils/pathSanitizer.ts      # 削除後に未使用になる import (errorMessage / logWarn / ErrorCode)
grep -n "describe(" src/utils/__tests__/pathSanitizer.test.ts   # describe 境界の確認
sed -n '150,210p' src/utils/__tests__/pathSanitizer.test.ts     # sanitizePathForUrl describe (削除対象)
sed -n '209,242p' src/utils/__tests__/pathSanitizer.test.ts     # encodePathForUrl describe (削除対象)
sed -n '243,278p' src/utils/__tests__/pathSanitizer.test.ts     # 統合検証 describe (2 テストのみ削除、:272-277 は維持)
grep -rn "resolveSafeExportDir\|isSafeExportDir" src --include="*.ts" | grep -v __tests__   # 触れない SSOT の呼び出し側
```

### 実装手順
1. pathSanitizer.test.ts の sanitizePathForUrl describe (:150-207) と encodePathForUrl describe (:209-241) を削除する
2. 「既存コードとの統合検証」(:243-278) から sanitizePathForUrl を使う 2 テスト (:244-257 と :259-270) のみ削除する。:272-277 は残す
3. テストファイル冒頭の import (:7) から sanitizePathForUrl / encodePathForUrl の specifier を除く
4. pathSanitizer.ts から sanitizePathForUrl (:193-226) と encodePathForUrl (:234-244) を削除する
5. 未使用になった import 3 件 (:7-9) を削除する
6. `grep -rn "sanitizePathForUrl\|encodePathForUrl" src entrypoints cli --include="*.ts"` が 0 件であることを確認する
7. `npm run validate` 全緑

### 落とし穴
- **削除範囲の正確さ**: pathSanitizer.test.ts には resolveSafeExportDir / isSafeExportDir (実行時 SSOT) のテストが同居する。describe 単位で正確に削除し、sanitizePathSegment / resolveSafeExportDir / isSafeExportDir には一切触れない (エクスポートフォルダ保存時バリデーション PBI 2026-12-04-01 の依存先)
- **統合検証 describe は部分削除**: 「既存コードとの統合検証」(:243-278) を全部削除しない。sanitizePathForUrl を使う 2 テストだけ削除し、:272-277 の sanitizePathSegment 再現テスト (dailyNotePathBuilder-security.test.ts のケース再現) は価値が残るため維持
- **未使用 import の残存**: errorMessage / logWarn / ErrorCode は sanitizePathForUrl 内 (:223) でのみ使用される。削除し忘れると lint (no-unused-vars) で validate が落ちる
- **companion 定数の誤削除**: PATH_SANITIZATION_CONFIG / PATH_TRAVERSAL_PATTERNS / PROTOCOL_SCHEME_PATTERNS / DANGEROUS_CHAR_PATTERNS は sanitizePathSegment が現役で使用する。削除しない
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: sanitizePathForUrl / encodePathForUrl の削除、専用テストの削除、未使用 import の削除
- 含めない: sanitizePathSegment / resolveSafeExportDir / isSafeExportDir への一切の変更 (実行時 SSOT)、dailyNotePathBuilder.ts への変更、pathSanitizer.ts のリネーム・再配置、エクスポートフォルダ保存時バリデーション (PBI 2026-12-04-01) の領域

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (シナリオ 1 は grep 検証、シナリオ 2 と 3 は既存テスト群の無変更通過で代替)
- [x] カバレッジ: 削除後も src/utils のカバレッジ指標が現状を下回らない (死蔵コード分の低下は実質的カバーの消失ではないため、指標の低下が出た場合は PR で説明する)
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後。本 PBI 自体がリファクタリングのため、追加の refactor 相当は原則不要)
- [x] ドキュメント更新の要否判定: CHANGELOG への削除明記。check-docs-chars 緑
- [x] npm run validate 緑

## 実装記録 (2026-12-05)

- 変更ファイル: `src/utils/pathSanitizer.ts` (63 行削除、追加 0) / `src/utils/__tests__/pathSanitizer.test.ts` (122 行削除 + import 1 行変更)。計 185 行削除
- 削除: `sanitizePathForUrl` (JSDoc ごと) / `encodePathForUrl` (同) / 未使用 import 3 件 (errorMessage / logWarn / ErrorCode)。テストは 2 describe + 統合検証のうち sanitizePathForUrl を使う 2 テストのみ削除し、`dailyNotePathBuilder` 再現テストは維持
- 不変: `sanitizePathSegment` / `resolveSafeExportDir` / companion 定数 4 件 (実行時 SSOT) は 1 行も未変更 (diff 追加 0 行で確認)。現行呼び出し側 4 ファイル (reviewSummaryGenerator / localMarkdownExportCore / connectionTests / markdownExport) に影響なし
- テスト: pathSanitizer.test.ts 33/33 パス。参照 0 件を grep で確認済み
- ゲート: validate 全体 (19685 tests) は統合側で緑確認済み
