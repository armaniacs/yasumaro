# PBI: encryptedBackup と diagnostics の DRY 整理

## ユーザーストーリー

保守担当者として、分割バックアップの payload 再記述をやめ、復号ループと圧縮ツイン、API キーマスクの重複を 1 箇所に集めたい。なぜなら `SplitBackupInput` への全フィールド再記述は、将来 payload に第 5 フィールドが追加されたとき split 経路だけが黙ってそのフィールドを落とす構造的事故の温床だから。復号ループの複製は認証失敗系エラーの修正漏れを、マスク重複は表示仕様の変更漏れを招く。

## 優先度

- RICE スコア: 8.0（Reach = 8 / Impact = 2 / Confidence = 1.0 / Effort = 2人日）
- 根拠: SplitBackupInput への全フィールド再記述は将来の payload フィールド追加時に split 経路だけ落ちる構造的事故。randomManifestId 等の共有ヘルパー移行と合わせて統合。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 分割エクスポートの出力は変更前と同一
  Given 暗号化バックアップの payload に 4 フィールドがある
  When exportEncryptedSplitBackup を実行する
  Then 生成されるコンテナ（manifest・parts・バイナリ列）が変更前とバイト等価である

Scenario: manifest id の形式は不変
  Given 分割バックアップが生成される
  When manifest id が採番される
  Then 16 バイト由来の 32 文字小文字 hex であり、既存のパート検証がそのまま通る

Scenario: migration 説明ノートの表示は変更前と同一
  Given migration セクションの status が常時 noAbsolutePath と idbExplanation を含む
  When 診断パネルが描画される
  Then 2 つの説明ノートの DOM 出力が変更前と同一である
```

## 受け入れ基準

- [ ] `exportEncryptedSplitBackup` が `payload` をそのまま `createSplitBackup` に渡し、フィールド再記述が消えている
- [ ] shared-key と legacy の復号ループが decrypt 戦略を差し替える単一ループになり、`parsePartPayload` + `checkPayloadBinding` テールと catch-rethrow が 1 箇所になっている
- [ ] `gzipBytes` / `gunzipBytes` がコンストラクタだけを差し替える共通実装になり、Zero-copy の WHY コメントが保持される
- [ ] `randomManifestId` の置き先について出力形式の比較が実施・記録され、16 バイト → 32 文字 hex の出力がバイト等価のまま
- [ ] `repeat(8)` マスクが `MASKED_KEY_LENGTH` 定数に統一される
- [ ] `deriveMigrationStatus` の常真 hints が解消され、migration テストが表示出力の同一性を pin している
- [ ] 既存テスト（encryptedBackupService、encryptedBackupPanel-split、encryptedBackupSplitCodec、diagnosticsPanel.migration）が全緑

## テスト戦略 (t_wadaスタイル)

- E2E: なし（dashboard 内の構造統合のみ）
- 統合: encryptedBackupSplitCodec の既存 exhaustive テスト（パート欠損・認証失敗・長不一致・legacy/shared 両経路）が共有ループ上で全て通ること
- 単体: 共通圧縮ヘルパーの往復テスト（gzip → gunzip）。MASKED_KEY_LENGTH 定数化後の makeStatRow 出力テスト。deriveMigrationStatus の hints 構造テスト（renderer 側の常真条件撤去と対にする）

## 実装アプローチ

Red-Green-Refactor。encryptedBackupSplitCodec.test.ts が挙動を exhaustive に pin しているため、まずそれを Green の安全網として読み、その上で (1) payload 直渡し（自明）、(2) 復号ループ統合、(3) 圧縮ツイン統合、(4) ヘルパー移行、(5) diagnosticsPanel 側の定数化と描画整理、の順に Refactor する。hints の常真条件解消だけは「表示出力が同一」を diagnosticsPanel.migration.test.ts で先に pin してから手を入れる。

## 見積もり

2pt（低）

## 技術的考慮事項

- 依存関係: なし（先行 PBI なし）
- 非機能要件: 挙動不変（暗号文・manifest・診断表示はバイト等価／DOM 等価）。権限追加なし。CSP 影響なし。storage key 変更なし（バックアップ形式の formatVersion も不変）
- セキュリティ: 復号失敗の catch-rethrow 範囲を狭めない（認証失敗のエラー分類 `decrypt-failed` / `part-mismatch` を維持）。API キーマスクの長さ変更は表示仕様変更になるため本 PBI では定数化のみ

## 変更点の概要

encryptedBackup 経路の 4 つの重複（payload 再記述、復号ループ 2 式、圧縮ツイン、hex id 生成）と diagnosticsPanel の 4 つの重複（マスク 3 箇所、AI セクション 3 分岐、getElementById 2 箇所の container 不使用、常真 hints）を統合・整理する。

## 現状と問題 (file:line 付き)

- `src/dashboard/encryptedBackupService.ts:89-95` ― `exportEncryptedSplitBackup` が `BackupPayload` の 4 フィールド（version / exportedAt / settings / historyDbBase64）を `SplitBackupInput` リテラルへ全部再記述している。`payload` は既に `SplitBackupInput` を満たす。将来第 5 フィールドが payload に追加されると split 経路だけが黙って落とす。修正は payload 直渡しで自明
- `src/dashboard/encryptedBackupSplitCodec.ts:747-782` と `:784-807`（else 自体は :783 から）― shared-key 経路と legacy 経路の復号ループが `parsePartPayload` + `checkPayloadBinding` のテール（約 25 行、catch-rethrow ブロックも含めて同一）を複製。partJson の取得方法だけが異なる。単一ループ + decrypt 戦略で統合できる
- `src/dashboard/encryptedBackupSplitCodec.ts:321-335` と `:337-348` ― `gzipBytes` / `gunzipBytes` のツインが `CompressionStream` / `DecompressionStream` のコンストラクタだけが異なる。Zero-copy の WHY コメント（:328-329、:342）は統合後も保持する
- `src/dashboard/encryptedBackupSplitCodec.ts:295-299` ― `randomManifestId` が 16 バイト → hex の id 生成をローカル再実装。`src/utils/generateId.ts:44-46` と `src/utils/recoveryClaimStore.ts:70-72` が同一式を持つ。ただし形式確認の結果、3 者は非対称: generateId と newClaimToken は `crypto.randomUUID()` を優先し（36 文字 UUID）、16 バイト → 32 文字小文字 hex はフォールバックに過ぎない。randomManifestId は常に 32 文字 hex。よって共有するのは hex フォールバック式のみで、`src/utils/crypto` に `randomHexId(byteLength)` を新設し、randomManifestId は `randomHexId(16)`（出力バイト等価）、generateId / newClaimToken は randomUUID 優先の契約を維持したままフォールバックを差し替える
- `src/dashboard/panels/diagnostic/diagnosticsPanel.ts:292, 342, 349` ― 繰り返し 8 回の API キーマスク文字列が 3 箇所で直書き（コード中のリテラル文字であり本ドキュメントには転記しない）。`MASKED_KEY_LENGTH` 定数に統一
- `src/dashboard/panels/diagnostic/diagnosticsPanel.ts:339-350` ― `renderAiSection` の 3 分岐が同一の Base URL / Model / API Key の `makeStatRow` 呼び出しを再記述しており、出力する行の部分集合だけが異なる。capability セットごとの行リストビルダーへ整理
- `src/dashboard/panels/diagnostic/diagnosticsPanel.ts:168, 172` ― SECTIONS の builtInAi セクションだけが `#diagBuiltInAiDownloadBtn` をグローバル `document.getElementById` で取得し、他セクションは container 由来の `el` を使う。`mount()` は同じボタンを `container.querySelector` で解決している（:745、:758）。container を渡すか render 内で解決する
- `src/dashboard/panels/diagnostic/diagnosticsPanel.ts:496` と `:606, :613` ― `deriveMigrationStatus`（:466 起）が `noAbsolutePath` と `idbExplanation` を無条件に hints へ push するため、renderer の `status.hints.includes(...)` チェックは常に真のデッド条件で、状態由来の分岐に見えてしまう。2 ノートを直接描画するか、hints を実質条件付きにする
- 関連テスト: `src/dashboard/__tests__/encryptedBackupService.test.ts`、`encryptedBackupPanel-split.test.ts`、`encryptedBackupSplitCodec.test.ts`、`src/dashboard/panels/diagnostic/__tests__/diagnosticsPanel.migration.test.ts`

## 変更の理由

同じ理由（payload 形式の変更、エラー分類の変更、表示仕様の変更）で同時に変わる関係にあり、共通化は過度な抽象化ではない。特に payload 再記述は型システムが守れない静かな欠落を生む ― コンパイラは `SplitBackupInput` が必要とする 4 フィールドが揃っていることしか保証せず、「payload の全フィールドが split 経路へ流れる」という本質的な契約を守れない。直渡しにすれば契約が構造で表現される。YAGNI フィルタ通過。

## 実装手順

1. `randomManifestId` / `generateId` / `newClaimToken` の出力形式を比較し、結果を本 PBI のコメントかテストに記録する（16 バイト → 32 文字小文字 hex の式が 3 者でバイト等価、UUID 優先の有無だけが差異、であることを確認済みとして pin する）
2. `src/utils/crypto` に `randomHexId(byteLength)` を新設し、3 者を差し替える。randomManifestId の出力はバイト等価、generateId / newClaimToken は randomUUID 優先のまま
3. `exportEncryptedSplitBackup` を payload 直渡しに変更する（:89-95 のリテラル削除）
4. 復号ループ統合: decrypt 戦略（sharedKey / envelope）を引数に取る単一ループへまとめ、`parsePartPayload` + `checkPayloadBinding` テールと catch-rethrow を 1 箇所にする
5. `gzipBytes` / `gunzipBytes` をコンストラクタ差し替えの共通関数に統合し、Zero-copy WHY コメントを維持する
6. `MASKED_KEY_LENGTH` 定数を新設し、マスク 3 箇所を差し替える
7. `renderAiSection` を行リストビルダーへ整理し、builtInAi セクションの getElementById を container 解決に寄せる
8. diagnosticsPanel.migration.test.ts で 2 ノートの表示出力を pin してから、常真 hints を解消する（直接描画 or 実質条件付き）
9. `npm run validate` で全テスト・type-check を確認する

### 落とし穴

- **hints の常真条件解消は表示出力が同一であることを migration テストで pin してから**: `hints.includes` の撤去は「常に表示されてきたノートが消える」事故に直結し得る。pin 前に構造だけ変えない
- **randomManifestId は出力形式比較を手順の最初に行う**: generateId が randomUUID を優先するため「generateId をそのまま使う」方向の統合は manifest id の形式（32 文字 hex）を壊す。共有対象は hex フォールバック式に限る
- **復号ループ統合時のエラー分類と position 引数**: shared-key 経路のみ `part-mismatch` の KDF 差異チェック（:748-759）を含む。戦略の差し替えでこの前置チェックの位置を動かさない。`SplitBackupError` の position 引数も同一に保つ
- **`repeat(8)` マスクのリテラル文字はコード側のみ**: ドキュメントには転記しない（文字種規約）。定数名と「8 回繰り返しのマスク」という表現で参照する
- **コンテナ直渡し化の型検証**: `createSplitBackup` が `SplitBackupInput` を受け、`BackupPayload` が構造的部分型として適合することを type-check で確認する。余計な `as` を新設しない

### 範囲

含める:

- encryptedBackupService.ts の payload 直渡し
- encryptedBackupSplitCodec.ts の復号ループ統合・圧縮ツイン統合・randomHexId 移行
- diagnosticsPanel.ts のマスク定数化・AI セクション整理・container 解決・常真 hints 解消
- src/utils/crypto への randomHexId 新設（generateId / recoveryClaimStore のフォールバック差し替えを含む）

含めない:

- バックアップ形式（manifest・formatVersion・パート分割仕様）の変更
- マスク長や表示文言の変更（定数化のみ）
- diagnosticsPanel の他セクション構造への波及リファクタ
- generateId / newClaimToken の randomUUID 優先契約の変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過（encryptedBackup 系 3 ファイル、diagnosticsPanel.migration）
- [ ] `npm run validate` 通過
- [ ] payload のフィールド再記述、復号テールの複製、マスク直書きが grep で 0 件になる
- [ ] randomHexId の出力形式比較が記録され、manifest id がバイト等価であることがテストで pin されている
- [ ] ドキュメント更新不要の判断を本 PBI に記録（利用者向け仕様変更なし）

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `ba7e453`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: randomHexId は crypto/primitives.ts に配置 (バラレル再輸出)。BUILT_IN_AI_DOWNLOAD_BTN_SELECTOR を新設。表示出力は pin 済みで不変。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
