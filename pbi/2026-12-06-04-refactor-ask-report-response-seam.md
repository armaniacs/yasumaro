# PBI: ask/report 応答パイプラインの集約検討 (調査先行)

## ユーザーストーリー
yasumaro の保守担当者として、ask/report 応答パイプライン (validate→normalize→repack→send) の 5 モジュール分散が集約すべきか判断できることがほしい、なぜなら現在は 1 つの seam が responseCanonical / validators / normalizeGatewayResponse / responseRepack / gatewayFactory+sendWithPolicy に分散し、field/gateway 追加が 4-5 ファイルに触るが、無理な共通化は過剰抽象化になるため集約の可否を先に確定させる必要があるから。

## 優先度
- RICE スコア: 0.20 (Reach 2 × Impact 1 × Confidence 0.5 ÷ Effort 5)
  - Reach 2: ask/report gateway を触る開発者 (低頻度)
  - Impact 1: 開発コストの削減のみ (実行時効果なし)
  - Confidence 0.5: 集約が正しいか不確か。分散のままが正しい可能性もある
  - Effort 5: 5 モジュールの責務棚卸し + 集約または現状維持の裁定 + pin
- 出所: 2026-12-06 arch-delivery-loop Phase 0 診断 (候補 3、推奨強度: 弱)。RICE 採点表は [2026-12-06-00-backlog-archloop-1206.md](2026-12-06-00-backlog-archloop-1206.md) を参照

## 背景 (2026-12-06 調査)
- 分散の実態: `src/messaging/responseCanonical.ts:120-209` (REPORT_SCOPE テーブル + reject/absorb 両 policy)、`src/messaging/validators.ts:40-47,984-999` (reject 側が同テーブルを再 walk)、`src/messaging/normalizeGatewayResponse.ts:44-67` (well-formedness guard)、`src/messaging/responseRepack.ts:45-82` (toAskRunResult/toReportRunResult)、`src/messaging/gatewayFactory.ts:164-207` + `src/messaging/sendWithPolicy.ts:57-79` (send seam)
- 正常な分離の可能性: reject/absorb は `ReportScopeFieldPolicy` で既にパラメタ化されており、cross-file convention ではなく compiler が関与している。validators 側の再 walk は policy 越しの参照であり、重複ではなく責務分離の可能性がある
- holistic-code-review の規律: 「見た目が似ているだけの重複を無理にまとめない (過度な共通化)。2 箇所が同じ理由で同時に変わる関係でなければ共通化は過剰」。本件はまさにこの判定が必要な案件
- 診断の結論: コード確定ではなく設計判断が必要 (Confidence 0.5)。スパイク分離 (調査 PBI) が妥当

## ビジネス価値
- 集約すべきなら後続の field/gateway 追加が 1-2 編集になる。集約すべきでないなら「分散のまま」を裁定として記録し、将来の重複指摘を止める
- いずれの結論でも、5 モジュールの責務対応表が残り、次の gateway 追加時の地図になる
- 測定方法: 裁定 (集約する/しない) が台帳に記録され、裁定に従う後続 PBI または pin が存在すること

## BDD受け入れシナリオ

```gherkin
Scenario: 分散の責務対応表ができる
  Given 5 モジュールの公開関数と利用側の一覧
  When どの変更が何ファイルに触るかを表にする
  Then 「field 追加」「gateway 追加」「policy 変更」の 3 操作について接触ファイル数が確定する

Scenario: 集約の可否が裁定される
  Given 責務対応表と「同じ理由で同時に変わるか」の判定
  When 集約案 (responseShapes.ts + gatewayFactory の 2 モジュール) の得失を評価する
  Then 集約する (後続 PBI 起票) か現状維持 (pin で固定) かの裁定が記録される
```

## 調査結果 (2026-12-06)

### 責務対応表

| # | モジュール | 公開関数 (代表) | 利用側 | 変更操作 → 接触面 |
|---|---|---|---|---|
| 1 | responseCanonical.ts | REPORT_SCOPE_*_FIELDS / forEachReportScopeField / isReportScope* / read* | validators (reject 側)、normalizeReportScope (absorb 側) | field 追加 → テーブル 1 行 + policy 側処理。PBI 2026-11-08-07 で二重走査は単一 codec に統合済み (edbce2ac3) |
| 2 | validators.ts | ExportResearchReportValidator 等 | MessageRouter dispatch | 検証文言・拒否条件の変更 → validator 内のみ (テーブル参照は共有述語経由) |
| 3 | normalizeGatewayResponse.ts | asSuccessResponse | gatewayFactory (全 gateway 経由) | 輸送失敗形状の扱い変更 → 全 gateway に一括反映 (ask/report 固有ではない) |
| 4 | responseRepack.ts | toAskRunResult / toReportRunResult + AskRunResult / ReportRunResult | dashboard views (askHistory / researchReport / sqliteHistoryPanel) | view 変更 → repack のみ (i18n は caller 持ちの設計)。送信・検証に触れない |
| 5 | gatewayFactory.ts + sendWithPolicy.ts | defineGateway / sendWithPolicy / runWithRetryPolicy | 全 gateway (record / AI / dashboard hop) | timeout/retry/envelope 機構の変更 → 全 gateway に一括反映 (ask/report 固有ではない) |

### 「同じ理由で同時に変わるか」の判定 (3 操作)

- field 追加 (scope に新フィールド): テーブル 1 行 + reject/absorb 両 policy の扱い。forEachReportScopeField が単一走査を所有し、policy は型 (`ReportScopeFieldPolicy`) で compiler が関与する。cross-file convention ではなく、既に compiler-checked の分離である
- gateway 追加: `defineGateway` 設定 1 件 + normalize closure。2 編集以内に収まっており、集約で減る余地がない
- policy 変更 (reject/absorb の境界移動): validators 側と normalizer 側が同じテーブルを policy 越しに参照する設計のため、境界移動は両側の policy 分岐に現れる。これは「同じ理由」(契約の判定方針変更) による正当な同時変更であり、統合しても消えない

### 裁定: 集約しない (現状維持)

- normalizeGatewayResponse は全 gateway 共通の輸送ガード、responseRepack は dashboard view の写像、gatewayFactory/sendWithPolicy は全 gateway 共通の送信 seam である。2 モジュールへの統合は「変わる理由」の異なる変更 (view 変更 vs 輸送機構変更 vs 契約変更) を同一モジュールに結びつける過剰共通化になる (holistic-code-review の過度な共通化防止に抵触)
- 分散の固定: `src/messaging/__tests__/responseSeamDirections.test.ts` を新設し、上記の依存方向 (汎用 seam のドメイン不所持、view seam の送信・検証不所持、validator→canonical の一方向) を pin で凍結した
- 将来の再評価条件: ask/report 以外の第 3 の response 形状 (現行は ask/report の 2 系統) が生え、repack/normalize の両方に同一理由の変更が 2 回連続で発生したとき

## 受け入れ基準
- [x] 5 モジュールの責務対応表 (公開関数 × 利用側 × 変更操作の接触面) が PBI または plan に記録されている
- [x] 「同じ理由で同時に変わるか」の判定が 3 操作 (field 追加 / gateway 追加 / policy 変更) について記録されている
- [x] 裁定 (集約する/しない) が記録されている。集約する場合は後続 PBI の範囲が起票され、しない場合は分散を固定する pin (存在確認テスト) が追加されている
- [x] npm run validate 緑 (調査のみなら既存テスト無変更。pin 追加時は新規 pin が緑)

## 実装記録 (2026-12-06)

- 調査のみでコード変更なし (新規 pin テスト 1 件を除く)。集約実装は行わない
- 新規 pin: responseSeamDirections.test.ts (3 テスト、全緑)。汎用 seam のドメイン不所持、view seam の送信・検証不所持、validator→canonical の一方向を凍結

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (調査タスク)

### 統合テスト
- 既存 gateway / validators / response 系テスト群が無変更で緑

### 単体テスト
- 現状維持の裁定の場合は分散固定の存在確認 pin を 1 本追加する

## 実装アプローチ
- **スパイク分離**: コード変更の前に責務棚卸しと裁定を確定させる。調査で終わり、集約実装は別 PBI

## 見積もり
5 ストーリーポイントのうち調査 2 相当 (要チームでの見積もり。集約実装は別見積もり)

## 技術的考慮事項
- 依存関係: なし。低 RICE のため他 PBI の後回しでよい
- 集約実装は本 PBI の範囲外 (裁定で集約となった場合は新規 PBI を起票する)
- 非機能要件: 変更なし

## 実装者向け注記

### 現状コードの確認
```bash
sed -n '120,209p' src/messaging/responseCanonical.ts       # REPORT_SCOPE テーブル + 両 policy
sed -n '40,47p;984,999p' src/messaging/validators.ts       # reject 側の再 walk
sed -n '44,67p' src/messaging/normalizeGatewayResponse.ts  # well-formedness guard
sed -n '45,82p' src/messaging/responseRepack.ts            # repack 2 関数
grep -rn "toAskRunResult\|toReportRunResult\|asSuccessResponse" src --include="*.ts" | grep -v __tests__  # 利用側
```

### 落とし穴
- **調査で実装を始めない**: 集約の正しさが確定する前にファイルを動かすと、過剰抽象化を作る。裁定が先、実装は別 PBI
- **「似ている」を「同じ」と言わない**: reject と absorb は policy で分かれている。統合で policy が消える案は却下すること

## Definition of Done
- [x] 全 BDD シナリオが満たされる (対応表 + 裁定の記録)
- [x] コードレビュー完了 (裁定の妥当性: PBI 2026-11-08-07 の統合実績、モジュールヘッダの seam 記述、全 gateway への波及確認をもって妥当と判断)
- [x] ドキュメント更新: 裁定の記録 (PBI または台帳)。check-docs-chars 緑
- [x] npm run validate 緑
