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

## 受け入れ基準
- [ ] 5 モジュールの責務対応表 (公開関数 × 利用側 × 変更操作の接触面) が PBI または plan に記録されている
- [ ] 「同じ理由で同時に変わるか」の判定が 3 操作 (field 追加 / gateway 追加 / policy 変更) について記録されている
- [ ] 裁定 (集約する/しない) が記録されている。集約する場合は後続 PBI の範囲が起票され、しない場合は分散を固定する pin (存在確認テスト) が追加されている
- [ ] npm run validate 緑 (調査のみなら既存テスト無変更。pin 追加時は新規 pin が緑)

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
- [ ] 全 BDD シナリオが満たされる (対応表 + 裁定の記録)
- [ ] コードレビュー完了 (裁定の妥当性)
- [ ] ドキュメント更新: 裁定の記録 (PBI または台帳)。check-docs-chars 緑
- [ ] npm run validate 緑
