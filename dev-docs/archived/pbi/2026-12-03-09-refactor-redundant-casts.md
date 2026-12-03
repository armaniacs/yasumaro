# PBI: 冗長キャストの一掃

## ユーザーストーリー

保守担当者として、Settings 型が既に保証するキーの明示キャストや不要な二段キャストを削除したい。なぜなら冗長キャストは「コンパイラが検査できるはずの式」を検査不能にし、将来の型変更時にコンパイラが守ってくれる対象を減らすから。キャストは型定義と実値の不一致を隠す 最新の escape hatch であり、不要なものを排することで残ったキャストが本当に怪しい箇所として読めるようになる。

## 優先度

- RICE スコア: 8.0（Reach = 8 / Impact = 2 / Confidence = 1.0 / Effort = 2人日）
- 根拠: Settings 型が既に保証するキーの明示キャストと不要な二段キャストを削除。将来の型変更時にコンパイラが守る対象を増やす。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 設定値の読み取り挙動は変更前と同一
  Given Settings 型で型付けされた設定キーに実値が保存されている
  When キャスト削除後のコードが値を読む
  Then 既定値フォールバックとレートリミット動作が変更前と同一である

Scenario: getBytesInUse の null 経路は不変
  Given keys に null が渡される
  When storagePort.getBytesInUse が実行される
  Then 全キー合計の使用量が返り、chrome API 不在環境では 0 にフォールバックする

Scenario: SVG 参照の null 許容は不変
  Given クラスタパネルの SVG 要素が存在しない
  When mount が実行される
  Then null が代入され、後続の null ガードが同じ挙動をする
```

## 受け入れ基準

- [ ] `recordingHandlers.ts:220` の `as boolean` が削除され、Settings 型宣言（types.ts:477）から型が流れる
- [ ] `BrowsingLogRecordMapper.ts:8` の `context.settings as Record<string, unknown>` ダウンキャストが削除され、`:9` のキー読み取りが直接型チェックされる
- [ ] `rateLimiter.ts:104-105` の 2 つの `as number` が削除される
- [ ] `tagClusterPanel.ts:157` と `wordClusterPanel.ts:219` の `as unknown as SVGSVGElement | null` 二段キャストが `querySelector<SVGSVGElement>(...)` に置換される
- [ ] `storagePort.ts:119,122` の `null as unknown as string` 二段キャストが、境界で 1 回だけ型付けされる形式（ローカルの型付きラッパー等）に整理される
- [ ] trancoNotification.ts の `as number | null` / `as string | null`（types.ts:547, 549 と完全一致の冗長キャスト）も同様に整理される
- [ ] 既存テスト（rateLimiter、BrowsingLogRecordMapper、commonStorageFields、storagePort、storagePortCloneBoundary、tagClusterLayout、tagClusterPanZoom）が全緑

## テスト戦略 (t_wadaスタイル)

- E2E: なし（型レベルの整理のみ。実行時挙動は変えない）
- 統合: rateLimiter の上限・ウィンドウ読み取り（settings 由来の値で制限が変わる経路）がキャスト削除後も同一挙動であること
- 単体: storagePort の getBytesInUse（null / 文字列 / 配列 / chrome 不在）table テストは既存 pin を維持。BrowsingLogRecordMapper の contentStorageEnabled 判定テスト

## 実装アプローチ

Red-Green-Refactor。既存テストが挙動を pin しているため、まず対象キャストのリストを確定し（実装手順 1）、1 箇所ずつ削除しては type-check を回す。type-check が通らない削除はその場で「型定義と実値の不一致」の兆候として切り分け、キャストを戻すのではなく型を読み直して判断を記録する。実行時コードの制御フローは一切変更しない。

## 見積もり

2pt（低）

## 技術的考慮事項

- 依存関係: なし（先行 PBI なし）
- 非機能要件: 挙動不変（実行時の式は同一または等価）。権限追加なし。CSP 影響なし。storage key 変更なし
- 型安全性: 削除後も `tsc`（tsgo）が strict エラーを出さないことを各ステップで確認。削除でエラーが出る箇所は本 PBI の判断基準（下記 落とし穴）に従い、安易なキャスト復活をしない

## 変更点の概要

Settings 型（`src/utils/storage/types.ts`）が既に型付けしているキーへの読み取りに付いた明示キャスト 5 件、SVG 参照の二段キャスト 2 件、storagePort の chrome 型回避二段キャスト 2 箇所を削除・整理する。あわせて横断 grep で見つかった Settings 型キーの冗長キャスト（trancoNotification）を同簇として処理する。

## 現状と問題 (file:line 付き)

- `src/background/handlers/recordingHandlers.ts:220` ― `settings[StorageKeys.AUTO_CONTENT_FETCH_ENABLED] as boolean` は冗長。Settings は既に当該キーを boolean と宣言している（`src/utils/storage/types.ts:477`）。キャスト削除のみ
- `src/background/pipeline/mappers/BrowsingLogRecordMapper.ts:8-9` ― `context.settings as Record<string, unknown>` のダウンキャストは冗長。CONTENT_STORAGE_ENABLED は Settings で `[boolean]`（types.ts:579）なので `:9` のキー読み取りはキャストなしで型チェックされる。ダウンキャストは「値が unknown」と読み手に誤解させる
- `src/background/rateLimiter.ts:104-105` ― SKIP_AI_RATE_LIMIT_MAX と SKIP_AI_RATE_LIMIT_WINDOW_MS への 2 つの `as number` は冗長（types.ts:493-494 で number 宣言済み）
- `src/dashboard/panels/asyncData/tagClusterPanel.ts:157` と `src/dashboard/panels/asyncData/wordClusterPanel.ts:219` ― `container.querySelector('#tagClusterSvg') as unknown as SVGSVGElement | null` の二段キャストは不要。`querySelector<SVGSVGElement>(...)` が直接 `SVGSVGElement | null` を返す。直上の WHY コメント（querySelector は Element | null を返す、という理由書き）はジェネリクス化で陳腐化するため書き直す
- `src/utils/storage/storagePort.ts:119,122` ― `null as unknown as string` の二段キャスト。ポート自身のインターフェースは `keys?: string | string[] | null` を受け付けるが、chrome の型付け（当該環境の `@types/chrome`）が null を受けないため回避として二段キャストになっている。ローカルに型付きの呼び出しヘルパー（または chrome.storage.StorageArea 風の局所オーバーロード）を設け、境界 1 箇所で型付けする
- 追加確認分（横断 grep で特定）: `src/popup/trancoNotification.ts:27-28` ― `as string | null`（TRANCO_CONSENT_GRANTED、types.ts:547 と一致）と `as number | null`（TRANCO_CONSENT_DENIED_TIMESTAMP、types.ts:549 と一致）は冗長。`:26` の `TRANCO_VERSION as string | null` は Settings では string（types.ts:545）への widening であり、null を想定した読み方が型定義と食い違う ― 削除ではなく型を正しく読み直して判断する
- 関連テスト: `src/background/__tests__/rateLimiter.test.ts`、`src/background/pipeline/mappers/__tests__/BrowsingLogRecordMapper.test.ts`、`commonStorageFields.test.ts`、`src/utils/storage/__tests__/storagePort.test.ts`、`storagePortCloneBoundary.test.ts`、`src/dashboard/__tests__/tagClusterLayout.test.ts`、`tagClusterPanZoom.test.ts`

## 変更の理由

キャストはコンパイラの検査を明示的に解除する行為であり、Settings 型が既に保証するキーへのキャストは情報量ゼロでリスク（実値と型の不一致の隠蔽）だけを持つ。削除により、将来 Settings の型を変更したときにコンパイラが影響箇所を列挙できる対象が増える。同じ理由（型契約の信頼）で同時に消える群であり、個別バグ修正ではない一括整理として意味がある。YAGNI フィルタ通過。

## 実装手順

1. 対象リストの確定: 本 PBI の 現状と問題 に挙げた箇所を列挙し、加えて `grep -rn "as number|as boolean" src/ --include='*.ts'` で Settings 型キーへの同簇キャストが他に無いか最終確認する（背景ハンドラ群を優先）
2. 自明な削除から着手: recordingHandlers.ts:220、rateLimiter.ts:104-105、BrowsingLogRecordMapper.ts:8-9 の順に削除し、毎回 `npm run type-check` を回す
3. SVG 二段キャストの置換: tagClusterPanel.ts:157 と wordClusterPanel.ts:219 を `querySelector<SVGSVGElement>(...)` に変え、WHY コメントを新しい理由（ジェネリクスで解決済み）に書き直す
4. storagePort.ts:119,122 の整理: null 経路を 1 箇所の境界で型付けする。実行時の分岐構造（null / string / 配列 / chrome 不在フォールバック 0）は変えない
5. trancoNotification.ts:27-28 の削除。:26 は型定義（string、null 不成立）を読み直し、null を想定する利用側（needsTrancoConsent の引数型）とどちらが正しいか判断して記録する
6. `npm run validate`（lint + type-check + 全テスト）を通す
7. 削除できなかったキャストがあれば、その理由（型と実値の不一致の発見など）を本 PBI に追記する

### 落とし穴

- **キャスト削除で tsc がエラーを出す箇所は型定義と実値の不一致の兆候**: キャストを戻すのではなく型を正しく読み直すこと。エラーが指すのは「Settings の型宣言が間違っている」か「実値の書き込み側が契約違反」のどちらかであり、どちらであってもキャストで黙らせるのは原因の隠蔽になる
- **storagePort の chrome 型は環境依存**: `@types/chrome` のバージョンによって getBytesInUse の引数型が変わる可能性がある。二段キャストの解消は「ローカルの境界 1 箇所」に集めるのが目的であり、chrome 型そのものへの workaroud を複数箇所に広げない
- **querySelector のジェネリクスは null を返し得る**: `SVGSVGElement | null` の null 除去をしてはいけない。既存の null ガードと代入先の型（`SVGSVGElement | null`）を維持する
- **実行時最適化と混同しない**: キャスト削除は実行時コードを変えない。`String(...)` 変換や `Number(...)` 変換など、変換目的の式は対象外（trancoNotification の `Boolean(...)` 系は触れない）

### 範囲

含める:

- 本 PBI に列挙した 5 クラスタ（recordingHandlers、BrowsingLogRecordMapper、rateLimiter、tagClusterPanel / wordClusterPanel、storagePort）
- trancoNotification.ts:27-28 の同簇削除と :26 の型読み直し判断
- 実装手順 1 の横断 grep で新たに確認できた Settings 型キーへの同種冗長キャスト

含めない:

- `as unknown as` が本当に必要な境界（テストダブル、wire 形式の payload 復元など）の設計見直し
- Settings 型宣言自体の変更（types.ts への型追加・変更は不一致が発見された場合の別 PBI）
- messaging 系 wire テーブルの `as number` 群（wire 形式は unknown 由来でキャストが意味を持つ、別の関心事）
- 実行時変換コードの変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過（rateLimiter、mappers、storagePort、tagCluster 系）
- [ ] `npm run validate` 通過
- [ ] 対象キャストが grep で 0 件になる（残置があれば理由を本 PBI に記録）
- [ ] 型読み直し判断（trancoNotification.ts:26 など）の結論が本 PBI に記録されている
- [ ] ドキュメント更新不要の判断を本 PBI に記録（利用者向け仕様変更なし）

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `db129b3`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: trancoNotification :27-28 は undefined と null の境界調整 (削除で TS2322) の load-bearing と判明したため維持。他 6 クラスタは削除。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
