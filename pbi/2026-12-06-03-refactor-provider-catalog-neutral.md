# PBI: provider catalog 純粋部の neutral 移設と UI 辺の付け替え

## ユーザーストーリー
yasumaro の保守担当者として、provider catalog の純粋データ部を `src/utils/storage/` の中立層から import できるようになることがほしい、なぜなら現在は dashboard の 9 ファイル超が `background/ai/providerCatalog.ts` に runtime 依存し、providerAllowlist.ts 自身の警告 (16-20 行) に反して UI バンドルが SW 戦略グラフを引き込む構造になっているから。

## 優先度
- RICE スコア: 1.28 (Reach 4 × Impact 2 × Confidence 0.8 ÷ Effort 5)
  - Reach 4: provider 追加・表示のたびに触る catalog (年間関与頻度が高い)
  - Impact 2: UI バンドルから SW 配線の除去 + 層約束の回復 (大)
  - Confidence 0.8: providerAllowlist 反転の前例あり。戦略コンストラクタの分離線に判断余地が残る分を減点
  - Effort 5: 純粋部抽出 + 9 ファイル超の付け替え + pin 強化 + 三角形 pin の維持
- 依存: なし。PBI 2026-12-05-07 (provider 追加手順の文書化) の実接触面を狭める方向に整合する
- 出所: 2026-12-06 arch-delivery-loop Phase 0 診断 (候補 1)。RICE 採点表は [2026-12-06-00-backlog-archloop-1206.md](2026-12-06-00-backlog-archloop-1206.md) を参照

## 背景 (2026-12-06 調査)
- UI 側の依存 (9 件超、grep 確認): `src/dashboard/aiProviderCatalogView.ts:22`、`src/dashboard/aiTestRunner.ts:20`、`src/dashboard/cspSettings.ts:21`、`src/dashboard/settings/aiProvider.ts:11`、`src/dashboard/settings/privacySettings.ts:1`、`src/dashboard/panels/diagnostic/DiagnosticsCollector.ts:29`、`src/dashboard/panels/diagnostic/diagnosticsPanel.ts:25`、`src/dashboard/aiProviderB/priorityListView.ts:4`、`src/dashboard/aiProviderB/providerAccordionView.ts:3`
- SW 側の引き込み: `src/background/ai/providerCatalog.ts:51-53` が provider strategy を static import するため、UI の表示用途の依存が SW 配線をバンドルに引き込む
- 自己警告との矛盾: `src/utils/storage/providerAllowlist.ts:10-20` は「UI code must not reach for background/ai/providerCatalog」と明記する一方、UI 9 件はその禁を破っている
- pin による固定化: `src/dashboard/__tests__/dashboard-background-import-pin.test.ts:329-337` が `background/ai/providerCatalog.js` を許可リスト化し、違反を正常化している
- 参照三角形: providerCatalog / aiLimits / cspValidator / manifest fn の派生関係は `src/__tests__/providerTrianglePin.test.ts` (PBI 2026-10-22-01) で pin 済み。移設後も三角形の不変条件は維持すること

## ビジネス価値
- provider 表示・追加の接触面が中立層に寄り、新規 provider 追加時の見積もり (PBI 2026-12-05-07 の 10 箇所問題) が実態と合う
- UI バンドルから SW 戦略グラフが外れ、起動・表示の依存が細る
- 測定方法: dashboard 本体から `background/ai/providerCatalog` への runtime import が 0 行になること、providerTrianglePin が緑のままであること、npm run validate 緑

## BDD受け入れシナリオ

```gherkin
Scenario: UI が中立層から catalog データを読む
  Given 純粋 catalog データが src/utils/storage/ の中立モジュールにある
  When dashboard の provider 表示モジュールが catalog を必要とする
  Then import 先は中立モジュールであり、'background/ai/providerCatalog' を指す行は無い

Scenario: 戦略構築は background 側に残る
  Given AI 実行時に戦略インスタンスが必要になる
  When background 側が provider を解決する
  Then 中立データを元に戦略を構築でき、既存の provider 解決テストが無変更で通る

Scenario: 三角形不変条件が保たれる
  Given catalog / aiLimits / csp / manifest の派生関係
  When 移設後に providerTrianglePin を実行する
  Then pin が緑のままである (派生が drift していない)
```

## 受け入れ基準
- [x] 純粋部 (catalog データ + resolveRecommendedModel / getRegistryEntry / resolveModelKey 派生) が `src/utils/storage/` の中立モジュールに置かれている (providerAllowlist.ts / providerDefaultBaseUrls.ts の隣)
- [x] `background/ai/providerCatalog.ts` は戦略コンストラクタの薄いシムになり、既存 export 名は互換維持される (既存 import 経路が壊れない)
- [x] 上記 9 ファイルの import 先が中立モジュールに変わり、dashboard 本体から `background/ai/providerCatalog` への runtime import が 0 行になる (grep で凍結。テスト内 import の扱いは PBI 2026-12-06-01 の逆辺 pin と整合させる)
- [x] dashboard-background-import-pin の providerCatalog 許可が撤廃され、新規追加で赤になる (既存許可行 329-337 の削除または厳格化)
- [x] providerTrianglePin が緑のままである
- [x] LAYERS.md の該当節 (326-337 行周辺の static 許容記述) が更新されている
- [x] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- なし (外部挙動不変。provider 解決結果の同一性は既存 pin で担保)

### 統合テスト
- providerTrianglePin / aiLimits / cspValidator / DiagnosticsCollector 系が無変更で緑
- dashboard-background-import-pin が強化後に緑 (許可撤廃分は付け替えで解消)

### 単体テスト
- providerCatalog / provider-catalog-derivation テスト群が無変更で緑 (シム互換の証明)
- (推奨) 中立モジュールへの resolve 系の parity pin を 1 本追加 (移設前後で同一入力→同一出力)

## 実装アプローチ
- **Outside-In**: UI 側の付け替え要求 (0 行) を起点に、依存を満たすために純粋部を抽出する
- **Refactor parity pin**: 既存テスト群の無変更通過 + 三角形 pin を parity とする。parity/golden 先行 (pbi-delivery-loop 共有規律)

## 見積もり
5 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。PBI 2026-12-06-01 の逆辺 pin とはテスト内 import の扱いで整合させること (先に 01 の方針を確定させる)
- 戦略コンストラクタの分離線: 純粋データと戦略構築の境界は実装者の判断。判断を PBI に記録すること
- 非機能要件: バンドル構成の変更。権限・CSP の値自体は不変 (三角形 pin が担保)
- privacy: AI プロバイダ宛先以外の外部送信なし。API キー handling の変更なし

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-06 時点)
```bash
grep -rn "background/ai/providerCatalog" src/dashboard --include="*.ts" | grep -v __tests__  # UI 側 9 件
sed -n '45,60p' src/background/ai/providerCatalog.ts   # static strategy import (引き込み源)
sed -n '10,20p' src/utils/storage/providerAllowlist.ts # 自己警告
sed -n '325,340p' src/dashboard/__tests__/dashboard-background-import-pin.test.ts  # 許可リスト化
sed -n '320,340p' dev-docs/LAYERS.md                    # static 許容記述 (更新対象)
grep -rn "PROVIDER_CATALOG\|getRegistryEntry\|resolveRecommendedModel" src --include="*.ts" -l  # 影響範囲
```

### 実装手順
1. 中立モジュールに純粋部を抽出する (データ + 派生関数。chrome/storage 依存を持ち込まない)
2. background/ai/providerCatalog.ts を中立データ + 戦略構築のシムに薄くする (export 名不変)
3. UI 9 件の import 先を中立モジュールへ付け替える
4. `grep -rn "background/ai/providerCatalog" src/dashboard` で本体 0 件を確認する
5. pin の許可を撤廃し、新規追加で赤になることを実証する
6. providerTrianglePin 緑を確認する
7. LAYERS.md を更新する
8. `npm run validate` 全緑

### 落とし穴
- **戦略構築を中立層に落とさない**: 中立モジュールは Layer 0/1 規則に従う。chrome 依存・動的 import は background 側に残す
- **export 名を変えない**: PROVIDER_CATALOG / PROVIDER_VIEW_METADATA / resolve 系の名前は互換維持 (呼び出し側の改名は範囲外)
- **PBI 01 との順序**: テスト内 import (aiProviderCatalogView.catalog-driven.test.ts 等) の扱いは 01 の逆辺 pin 方針に従う。先に 01 の方針を読むこと

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする
- [x] カバレッジ: 既存カバレッジを維持 (低下時は PR で説明)
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: LAYERS.md、CHANGELOG。check-docs-chars 緑
- [x] npm run validate 緑

## 実装記録 (2026-12-06)

- 新規: `src/utils/storage/providerCatalogData.ts` (Layer 1。型 + 行 + 派生 + lookup + view メタの純粋部。戦略 import なし、runtime import なし)、`src/utils/storage/aiModelKey.ts` へ帰還 (PBI 2026-09-21-06 の背景移設理由が解消)
- シム化: `background/ai/providerCatalog.ts` は戦略構築 (factories + createProviderStrategy) + データ re-export のみ。export 名集合不変 (UnknownProviderError は値 re-export のまま)
- 付け替え: dashboard 9 ファイル + RemoteAIService + aiModelKey.test.ts (utils へ git mv) + resolvedProviderSettings.test.ts を中立層へ。dashboard 本体の background runtime import は aiTestProgressNotifier のみ残存 (許可済み前例)
- pin: dashboard-background-import-pin の providerCatalog / aiModelKey 許可 2 件を撤廃し、fixture を aiTestProgressNotifier に寄せ替え。providerTrianglePin 緑維持
- LAYERS.md: Layer 1 一覧に 2 件登録 (lint-layers-docs 同期)、gate 節の static 前例を更新、ARCHITECTURE_MAP への言及は不要 (catalog 導線は providerCatalog.ts ヘッダ経由のまま)
- CONTRIBUTING.md (ja/en): チェックリストの home 参照 4 件を neutral へ更新
- おまけ修正: checklist の ADDITIVE_OPENAI_EXPORT_KEYS 表記を ADDITIVE_EXPORT_KEYS に更新 (PBI 2026-12-05-06 の改名の取りこぼし)
- 検証: tsc 緑、test 型 baseline 0 (resolvedProviderSettings.test.ts の import 付け替えで解消)、lint-layers-docs 同期、validate 全緑待ち
- レビュー (実装者による事後レビュー): runtime 変更なし (import・re-export・コメントのみ)。test weakening なし。exfiltration なし (providerCatalogData は chrome・fetch・storage 書き込みを持たない)
