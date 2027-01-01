# PBI: purge 検証規則を中立層の単一実装へ集約する

## 優先度

- 順位: 3 / 9
- RICE スコア: 4.00 (Reach=4 / Impact=2 / Confidence=1.0 / Effort=2)
- 根拠: 過去に全削除/無操作の解釈事故がある契約。コードで正本が死んでいることを確認済み
- 依存: なし
- 出所: round7・テーマ2

## ユーザーストーリー

保守担当者として、設定駆動 purge の検証規則を 1 つの実装にしたい。なぜなら、現状はテストしか呼ばない正本と background の鏡像に分裂し、片側だけ更新されるとデータ削除の意味が変わるから。

## 背景

- 正本: `src/offscreen/queryPlanner.ts:203-213` に `checkPurgeInt` / `toPurgeDim`、`:266` に `planSettingsPurge` とその戻り値型 `PlanSettingsPurgeResult`。canonical だが本番呼び出しはテストのみで、正本が本番で死んでいる
- 鏡像: background で本番稼働する同一契約が `src/background/handlers/dashboardSqlite/maintenanceBatchHandler.ts:55-81`（`isPurgeAbsent` と `SettingsPurgePlan` 型も同じファイルに局所定義）、呼び出しは `:102`。PBI 2026-10-16-11 で、background→offscreen import 禁止 (PBI 2026-09-21-20) のため鏡像化された。コメントに「planner を先に変え、次にここを鏡像合わせする」という手順依存が書いてある
- 過去事故: `0` の解釈逆転で全削除/無操作が分岐した (`queryPlanner.ts` コメント `:218-227`。`purgeOldRecords(0, 0)` は全削除、`purgeContent(0, 0)` は無操作)。破壊的操作の意味が実装の解釈 1 つで変わる契約であることが事故で実証済み。file:line は着手時点のもの
- 契約 pin: `src/offscreen/__tests__/planSettingsPurge.test.ts` と `src/background/handlers/dashboardSqlite/__tests__/maintenanceBatchHandler-purge-plan.test.ts`。後者は offscreen の正本を import して parity を pin する
- hoist 先の適性: 対象 4 つは chrome API に依存しない純関数/型なので、LAYERS.md の中立層 (例: `src/messaging/`) に置ける。offscreen と background の双方に `src/messaging/` からの既存 import 辺があり、messaging → background の runtime import 禁止にも触れない。前例: PBI 2026-12-06-01 の tagMatchesFilter hoist (中立述語 + re-export シム)

## BDD受け入れシナリオ

```gherkin
Scenario: settings purge の契約が 1 つの実装で決まる
  Given planSettingsPurge が settings と daysKey/maxKey (省略時 starredKey) を受け取る
  When  両方のキーが absent (undefined/null) のとき
  Then  { skip: true } を返す
  When  days のみ設定され max が absent のとき
  Then  days のみの plan を返し、max に cap を補完しない
  When  days または max に 0 が入っているとき
  Then  その次元は skip (undefined) になる
  When  非整数 / 負数 / NaN / Infinity / 文字列 が入っているとき
  Then  fail-closed で "<name> must be a non-negative integer, got ..." の同一エラーメッセージを返す
  When  starredKey に boolean 以外が入っているとき
  Then  includeStarred は plan に載らない
  And   boolean が入っているときはその値が載る

Scenario: background と offscreen が同じ plan を返す
  Given 同じ retention 設定を background の maintenanceBatchHandler 経路と offscreen の queryPlanner 経路に与える
  When  両経路で planSettingsPurge を実行する
  Then  両者は skip/ok/error を含めて同一の plan を返す
  And   その同一性は共有実装と既存 pin テストで担保され、片側だけ契約が変われば pin テストが赤になる
```

## 受け入れ基準

- [ ] `checkPurgeInt` / `toPurgeDim` / `isPurgeAbsent` / `planSettingsPurge` を background と offscreen の双方から import 可能な既存レイヤーの中立モジュール (例: `src/messaging/`。LAYERS.md の規則に従う) へ hoist する
- [ ] `queryPlanner.ts` は必要に応じて互換 re-export を残し、既存 import 経路を維持する (もしくは参照を安全に更新する)
- [ ] `maintenanceBatchHandler.ts` は鏡像を削除し共有実装を使う
- [ ] `0` は skip、`null/undefined` は absent、非整数/非有限/負数は fail-closed の同一エラーメッセージを維持する
- [ ] wire 経路 `planPurge` の挙動と既存テストを維持する
- [ ] 既存 2 テストを契約 pin として維持し、二重管理解消後の drift 検出を説明する (PR 説明かテストコメントで「片側だけの変更がどのテストで赤になるか」を明記)
- [ ] `npm run validate` / `npm run build` が通る

## テスト戦略

- 先に既存 2 テスト (`planSettingsPurge.test.ts`、`maintenanceBatchHandler-purge-plan.test.ts`) を実行して green を確認し、現行契約を記録する
- hoist 後も同じ 2 テストが green であること (import 経路の付け替えだけで契約が変わっていないことの確認)
- 境界値とエラーメッセージ: 両方 absent / days-only / `0` / 非整数 / 負数 / NaN / Infinity / 文字列 / starred の boolean と非 boolean を網羅し、fail-closed のメッセージが正本と同一であることを pin する
- 最後に `npm run validate` と `npm run build`

## 見積もり

2 SP / 影響度: 中 / 難易度: 中

## Definition of Done

- [ ] hoist と鏡像削除が実装され、実装・テストが完了している (既存 2 テストを含めて green)
- [ ] 負の証明: 鏡像の片側だけを変更 (または不一致な局所実装に一時的に戻す) したとき、pin テストが検出することを確認した
- [ ] `npm run validate` と `npm run build` が通る
- [ ] 利用者から見える変化の有無を確認し、CHANGELOG を更新した (更新不要と判断した場合はその理由を記録する)
- [ ] 完了後に PBI をアーカイブし、`pbi/00-INDEX.md` を更新した
