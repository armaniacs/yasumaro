# PBI: 除外ゲートのエラーコード属性を gate 表へ単一所有させる (exclusion-code-ssot)

## ユーザーストーリー
yasumaro の保守担当者として、除外ゲートが発行するエラーコードから UX 属性 (force で回避できるか・除外通知を出すか・表示ラベルはどれか) が gate 表 1 箇所から引けるようになってほしい、なぜなら現在は同じ語彙が gate 表の外に 3 箇所で手書きされており、しかも既に実ドリフトが 1 件出ている (信頼ドメイン拒否が診断パネルで「unlisted の内部エラー」と表示される) から。

## 優先度
- RICE スコア: 7.00 (Reach 7 × Impact 3 × Confidence 1.0 ÷ Effort 3)
  - Reach 7: 除外判定は content の VALID_VISIT 自動記録・popup の手動記録・3 entries の全経路で効く
  - Impact 3: 実ドリフトの修復と、新コード追加時に型でもテストでも検出できなかった 2 箇所 (手書き集合・非網羅 if/else) の解消
  - Confidence 1.0: 対象行を実コードで全数確認済み
  - Effort 3: 属性表の追加 + consumer 2 箇所の置換 + coverage pin + i18n 4 キー + CHANGELOG
- 実行順 NN02。依存なし。NN05 (除外通知の surface 判定) は同じ `src/background/pipeline/recordingOutcome.ts` を触るため、NN05 は本 PBI の後に直列で実施する
- 出所: [2026-12-18-00-backlog-holistic-review.md](2026-12-18-00-backlog-holistic-review.md) テーマ1

## 背景 (2026-12-18 調査)
- 語彙の発行元: `src/utils/recordingGateTable.ts:18-21` の `GateVerdict { allow: boolean; error?: string }` は error を裸の string としか型付けしない。`:30` `DOMAIN_BLOCKED` (decideDomainFilter)、`:52` `DOMAIN_NOT_TRUSTED` (decideTrust)、`:90,97,102` `PRIVATE_PAGE_DETECTED` (privacy 判定)、`:41` `INVALID_URL` / `:42` `PERMISSION_REQUIRED` (decidePermission、除外ではなく force でも回避できない)、`:177` `same_day` / `:180` `URL_SET_LIMIT_EXCEEDED` (decideDuplicate)。発行されうるコードは計 7 値
- 並行する集合 1: `src/background/handlers/recordingHandlers.ts:87-91` の `FORCE_OFFERABLE_ERRORS` = { DOMAIN_BLOCKED, DOMAIN_NOT_TRUSTED, PRIVATE_PAGE_DETECTED }。使用箇所は `:406` (force 再提示の判定)
- 並行する集合 2: `src/background/pipeline/recordingOutcome.ts:104-107` の `EXCLUSION_GATE_ERRORS` = { DOMAIN_BLOCKED, DOMAIN_NOT_TRUSTED }。使用箇所は `:310-314`
- 非網羅のラベル解決: `src/background/pipeline/recordingOutcome.ts:114-119` の `exclusionGateReasonLabel()` は `DOMAIN_BLOCKED` だけを分岐し、else が `DOMAIN_NOT_TRUSTED` のラベルを返す。集合に 3 値目を足してここを直し忘れると全コードが「信頼されていないドメイン」と表示される
- 既存の実ドリフト (本 PBI で修復する): VALID_VISIT の信頼ドメイン拒否は `src/utils/captureOutcome.ts:39-45` の `deriveOutcomeCode` が `DOMAIN_NOT_TRUSTED` をそのまま永続化する。`src/dashboard/captureFailureReasons.ts:45-67` の `CAPTURE_FAILURE_REASONS` に `DOMAIN_NOT_TRUSTED` の行が無いため、診断パネルでは unknown (category internal, known false) の「unlisted の内部エラー」表示になる。`DOMAIN_BLOCKED` は `:52` に行がある
- 永続化経路: `src/content/visitReporter.ts:195-217` の `commitSettled` が `deriveOutcomeCode(response)` を保存する
- 既存テスト: `src/background/pipeline/__tests__/recordingExclusionEntries.test.ts:293-296` はラベルを `expect.any(String)` でしか見ていないため誤ラベルを検出できない。`src/dashboard/__tests__/captureFailureReasons.test.ts` は known/unknown の分類を pin している
- 同種の未修復ドリフト (実装中に 3 件へ拡大して解消): `INVALID_URL` / `PERMISSION_REQUIRED` は `src/background/pipeline/steps/checkPermissionStep.ts:35,46,50` が、`URL_SET_LIMIT_EXCEEDED` は `checkDuplicateStep.ts:54` が素の Error として投げ、`buildErrorResult` がメッセージをそのまま永続化するため同じく診断パネルで unknown 表示になる。当初は表示変更を 1 件に絞るため例外リストに載せる計画だったが、例外リストは既知の欠落を正常化するため、4 件すべてを表に載せて例外ゼロの invariant にした
- popup 側にも独自の `DOMAIN_BLOCKED_ERROR_CODE` がある (`src/popup/errorUtils.ts:162`)。統合対象外とし範囲を広げない (理由は技術的考慮事項)

## ビジネス価値
- 「宣言と実装の乖離」の残存主峰である「継ぎ目に乗らず判定と語彙を呼び出し側に複製している」構造を 1 本解消する
- 診断パネルで信頼ドメイン拒否が初めて正しいカテゴリ (権限) と理由つきで表示され、ユーザーが「なぜ記録できないか」を自力で説明できるようになる
- 新しい除外コードを 1 つ足すときの必須編集箇所が「gate 表の 1 行 + 診断表の 1 行」に減り、忘れた場合は型エラーか pin の赤で止まる
- 測定方法: 新コードを属性表にだけ足すと coverage pin が赤、属性表から漏らすと tsc が赤、`npm run validate` 緑

## BDD受け入れシナリオ

```gherkin
Scenario: 信頼ドメイン拒否が診断パネルで権限カテゴリとして表示される
  Given VALID_VISIT の自動記録が信頼チェックで拒否され、outcome code として DOMAIN_NOT_TRUSTED が永続化されている
  When 診断パネルが最後の outcome を CAPTURE_FAILURE_REASONS で分類する
  Then category は permission、known は true になる
  And 表示ラベルは captureFailure_domainNotTrusted の翻訳文になる (unlisted の内部エラー表記にならない)

Scenario: gate 表に未知のコードが追加されたら coverage pin が赤になる
  Given GATE_ERROR_SPECS に新しいコード FUTURE_GATE_CODE を追加した
  When coverage pin を実行する
  Then CAPTURE_FAILURE_REASONS に無いため pin が失敗する
  And 診断表へ行を追加すると緑に戻る

Scenario: 除外通知のラベルがコードごとに正しい
  Given 手動記録が DOMAIN_BLOCKED で拒否される
  When 除外通知を組み立てる
  Then notifyExclusionBlocked の reasonLabel は excludedReasonDomainBlocked の実文字列になる
  And DOMAIN_NOT_TRUSTED で拒否された場合は excludedReasonDomainNotTrusted の実文字列になる

Scenario: force 再提示の可否が属性表から導かれる
  Given 記録が PERMISSION_REQUIRED で拒否される
  When ハンドラが needsForce の付与を判定する
  Then forceOfferable が false のため needsForce は付かない
  And DOMAIN_NOT_TRUSTED の場合は forceOfferable が true のため needsForce が付く
```

## 受け入れ基準
- [x] `src/utils/recordingGateTable.ts` に union 型 `GateErrorCode` と属性表 `GATE_ERROR_SPECS: Record<GateErrorCode, GateErrorSpec>` が存在し、`GateVerdict.error` の型が `GateErrorCode` になっている (裸の string を廃止)
- [x] `GATE_ERROR_SPECS` は gate 表が発行しうる 7 値 (DOMAIN_BLOCKED / DOMAIN_NOT_TRUSTED / PRIVATE_PAGE_DETECTED / INVALID_URL / PERMISSION_REQUIRED / same_day / URL_SET_LIMIT_EXCEEDED) を漏れなく持ち、不足は tsc が検出する
- [x] `recordingHandlers.ts` の `FORCE_OFFERABLE_ERRORS` が削除され、force 可否は属性表の `forceOfferable` から引く
- [x] `recordingOutcome.ts` の `EXCLUSION_GATE_ERRORS` と `exclusionGateReasonLabel` の if/else が削除され、通知可否は `exclusionNotice`、ラベルは `reasonKey` から引く。`PRIVATE_PAGE_DETECTED` は `reasonKey: null` として既存の privacy ラベル経路 (`resolveReasonLabel`) に委ね、二重化しない
- [x] gate 表が発行する全コード (DOMAIN_NOT_TRUSTED / INVALID_URL / PERMISSION_REQUIRED / URL_SET_LIMIT_EXCEEDED を含む) が `CAPTURE_FAILURE_REASONS` に正しい category で載り、各 i18nKey が ja/en 両方の `public/_locales` に存在する
- [x] gate 表の全コードが `CAPTURE_FAILURE_REASONS` にあることを検査する coverage pin が新設され、例外リストを持たない (既知の欠落を正常化しない。不足は赤になる)
- [x] 除外通知ラベルがコードごとの実文字列で pin され、`expect.any(String)` が置き換わっている
- [x] `npm run validate` 緑、CHANGELOG [Unreleased] に表示変更 4 件が記載されている

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (内部の語彙所有権の移動と診断表示 1 件のみ。外部フロー・権限・通信は不変)

### 統合テスト
- `src/background/pipeline/__tests__/recordingExclusionEntries.test.ts`: DOMAIN_BLOCKED / DOMAIN_NOT_TRUSTED / private page の 3 経路で通知の有無とラベル実文字列を確認 (既存の `expect.any(String)` を実文字列に置換)
- `src/background/__tests__` 配下の recordingHandlers テスト: forceOfferable が true のコードで `needsForce: true`、false のコードで付かないことを表の値と対応づけて確認
- `src/dashboard/__tests__/captureFailureReasons.test.ts`: DOMAIN_NOT_TRUSTED が permission/known true になること、既存の分類 pin が無変更で緑のままであること

### 単体テスト
- `src/utils/__tests__/recordingGateTable.test.ts`: `GATE_ERROR_SPECS` の全エントリが期待する属性値を持つこと、`exclusionNotice: true` のコードは必ず `reasonKey` を持つこと、`forceOfferable` が「force で実際に回避できるコード」と一致すること
- 新規 coverage pin (例 `src/dashboard/__tests__/captureFailureReasonsGateCoverage.test.ts`): gate 表の全コード × 診断表の突き合わせ。新コード追加 → Red、診断表に行追加 → Green を実際に確認する
- locale pin (例 `src/utils/__tests__/exclusionReasonMessages.test.ts`): `reasonKey` と `captureFailure_domainNotTrusted` が ja/en に存在し空でないこと (`archiveWording.test.ts` の locale 読み込み前例に倣う)

## 実装アプローチ
- **Outside-In**: まず診断パネルの実表示 (DOMAIN_NOT_TRUSTED が unknown) を再現するテストを Red で書き、診断表への行追加で Green にする。次に coverage pin を Red で書き、属性表を導入して Green にする
- **Refactor parity pin**: 2 つの手書き集合と if/else を表引きへ置換する前後で、既存の除外系テストが無変更で緑であることを parity とする。意図的な挙動変更は「DOMAIN_NOT_TRUSTED の診断表示」1 件のみ
- **型で縛る**: 属性表を `Record<GateErrorCode, ...>` にし、コード追加時に属性の記入漏れを tsc で止める。表引きは string をそのまま index せず、`gateErrorSpec(code: string | undefined): GateErrorSpec | undefined` のような絞り込みヘルパを layer 0 に置く

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。NN05 が同じ `recordingOutcome.ts` を触るため NN05 は後続 (直列)
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。新規 storage キーなし。診断表示の分岐追加のみ
- privacy: 閲覧履歴・記録データの移動なし。ラベル文字列の追加のみで URL・タイトル・本文を扱わない
- **popup の `DOMAIN_BLOCKED_ERROR_CODE` を統合しない理由**: popup は `src/popup/errorUtils.ts:162` の定数でエラーオブジェクトのメッセージ文字列を判定しており、gate 表の verdict 型ではなく postMessage 後の文字列を受ける別契約にある。本 PBI で同時に触ると surface 判定 (NN05) と範囲が衝突するため、統合は NN05 の結果を見て別途判断する
- **`INVALID_URL` / `PERMISSION_REQUIRED` / `URL_SET_LIMIT_EXCEEDED` も診断表に足した理由**: 3 件とも `buildErrorResult` がメッセージをそのまま永続化し、診断パネルで unknown 表示になる実ドリフトだった。例外リストに残すとその欠落が「記録済みの決定」として正常化されるため、例外ゼロの invariant を採る。表示変更は 4 コード分 (いずれも unknown から正しいカテゴリへ) で、記録結果・通知・保存は変えない
- **`GateVerdict` を判別 union にしない理由**: `{ allow: true }` / `{ allow: false; error: GateErrorCode }` の判別 union にすると `checkDomainFilterStep.ts:29` の `verdict.error ?? 'DOMAIN_BLOCKED'` のようなフォールバックも消せるが、`evaluateGates` と step adapter の型が広く動く。本 PBI は error の型を union に絞るに留め、判別 union 化は別 PBI の判断とする
- i18n: 新キーは ja/en 両方に追加し、`data-i18n` ではなく messages.json 経由の表示 (診断パネルは `entry.i18nKey` を `getMessageOr` で解決) であることを確認する

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-18 時点)
```bash
sed -n '16,22p' src/utils/recordingGateTable.ts                       # GateVerdict.error が裸の string
sed -n '27,53p' src/utils/recordingGateTable.ts                       # DOMAIN_BLOCKED / DOMAIN_NOT_TRUSTED / permission 2 値
sed -n '82,110p' src/utils/recordingGateTable.ts                      # PRIVATE_PAGE_DETECTED 3 経路
sed -n '175,183p' src/utils/recordingGateTable.ts                     # same_day / URL_SET_LIMIT_EXCEEDED
sed -n '84,93p' src/background/handlers/recordingHandlers.ts          # FORCE_OFFERABLE_ERRORS
sed -n '398,412p' src/background/handlers/recordingHandlers.ts        # needsForce 判定
sed -n '98,120p' src/background/pipeline/recordingOutcome.ts          # EXCLUSION_GATE_ERRORS + 非網羅ラベル
sed -n '306,316p' src/background/pipeline/recordingOutcome.ts         # 通知分岐
sed -n '238,248p' src/background/pipeline/recordingOutcome.ts         # privacy ラベル経路 (resolveReasonLabel)
sed -n '36,48p' src/utils/captureOutcome.ts                          # deriveOutcomeCode が error をそのまま永続化
sed -n '192,218p' src/content/visitReporter.ts                        # commitSettled の保存
sed -n '44,68p' src/dashboard/captureFailureReasons.ts                 # DOMAIN_NOT_TRUSTED の行が無い
sed -n '286,300p' src/background/pipeline/__tests__/recordingExclusionEntries.test.ts  # expect.any(String)
sed -n '20,50p' src/dashboard/__tests__/captureFailureReasons.test.ts   # 既存の分類 pin
sed -n '155,175p' src/popup/errorUtils.ts                             # 統合対象外の popup 定数
grep -rn "PRIVATE_PAGE_DETECTED" src/background/pipeline/steps/checkPrivacyHeadersStep.ts  # PrivatePageError 経路
grep -rn "URL_SET_LIMIT_EXCEEDED" src --include="*.ts" | grep -v __tests__                # 同種の未修復ドラフト確認
grep -rn "captureFailure_domainBlocked" public/_locales/ja/messages.json public/_locales/en/messages.json  # 追加するキーの前例
grep -rn "forceOfferable\|needsForce" src --include="*.ts" | grep -v __tests__            # 置換対象の全 consumer
```

### 実装手順
1. `recordingGateTable.ts` に `GateErrorCode` と `GATE_ERROR_SPECS` を追加し、`GateVerdict.error` を `GateErrorCode` に絞る。`gateErrorSpec()` の絞り込みヘルパも同居させる
2. 診断表 (`captureFailureReasons.ts`) に gate 表の未登録 4 コード (`DOMAIN_NOT_TRUSTED` = permission / `INVALID_URL` = kind / `PERMISSION_REQUIRED` = permission / `URL_SET_LIMIT_EXCEEDED` = duplicate) を追加し、各 i18nKey を ja/en に追加する。先にテストを Red で書く
3. `recordingHandlers.ts` の `FORCE_OFFERABLE_ERRORS` を削除し、`gateErrorSpec(result.error)?.forceOfferable === true` に置換する
4. `recordingOutcome.ts` の `EXCLUSION_GATE_ERRORS` と `exclusionGateReasonLabel` を削除し、`spec.exclusionNotice` と `spec.reasonKey` 引きに置換する (`reasonKey` が null なら通知しない)
5. coverage pin (gate 表 × 診断表) と locale pin を新設し、DOMAIN_NOT_TRUSTED 追加前後で Red→Green を確認する
6. `recordingExclusionEntries.test.ts` の `expect.any(String)` を実文字列に置換する
7. `npm run validate` 全緑、CHANGELOG [Unreleased] に表示変更 1 件を追記

### 落とし穴
- **ラベルの else 依存を残さない**: 表引きにした後も「キーが無ければ他方のラベル」というフォールバックを書くと、同じ誤表示が再発する。`reasonKey` が null のコードは通知しない、を唯一の規則にする
- **`PRIVATE_PAGE_DETECTED` を除外通知に引き込まない**: privacy の通知は `PrivatePageError` 分岐 (`recordingOutcome.ts:238-248`) が `resolveReasonLabel` で担当する。`exclusionNotice: true` にすると手動記録で二重通知になる (NN05 の領域に踏み込む)
- **文字列 index を型で守らないと意味が無い**: `GATE_ERROR_SPECS[someString]` は tsc で通らないが、`as` で黙らせると union の意味が消える。必ず絞り込みヘルパ経由にする
- **coverage pin に例外リストを作らない**: 例外は「既知の欠落を正常化する」ため、追加時の逃げ道になる。gate 表にコードを足したら診断表にも行を足す、を無条件の規則にする。診断表は gate 以外のコード (csp_blocked 等) も持つため、逆方向 (診断表から gate 表) は問わない
- **診断ラベルは翻訳キーの存在だけでは不十分**: `getMessageOr` はキー欠落時に fallback を返すため、キー未追加でも表示は空にならない。locale pin で ja/en の実在を確認する

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする
- [x] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: CHANGELOG [Unreleased]。check-docs-chars 緑
- [x] `npm run validate` 緑
- [x] 意図しない挙動変更が無いこと (dom 差分が DOMAIN_NOT_TRUSTED の診断表示 1 件のみ) を PR 本文で説明
