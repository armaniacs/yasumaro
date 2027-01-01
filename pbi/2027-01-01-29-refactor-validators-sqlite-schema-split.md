# PBI: validators.ts から DASHBOARD_SQLITE スキーマ検証を分離する

## 優先度

- 種別: refactor
- 順位: 8 / 9
- RICE スコア: 2.00 (Reach=4 / Impact=1 / Confidence=1.0 / Effort=2)
- 根拠: 1,367 行の 2 ドメイン同居を解消。挙動不変の構造整理
- 依存: なし
- 出所: round7・拡張性観点

## ユーザーストーリー

保守担当者として、メッセージ validator と DASHBOARD_SQLITE の schema 検証を別ファイルに分けたい。なぜなら、SQLite op を追加する担当者が巨大なメッセージ validator ファイルを最後に編集する構造になっており、変更理由の異なる 2 ドメインが 1 ファイルに集中しているから。

## 背景

`src/messaging/validators.ts` は 1,367 行であり、冒頭の `:2-8` にある「3 domains」宣言が実態と乖離している。実体はメッセージ validator と DASHBOARD_SQLITE schema 検証の 2 ドメイン同居である。

- `:303-408` に `DashboardSqliteFieldSpec` 型と spec 構築用の共有述語（`finiteNumber`、`nonNegativeInteger`、`positiveInteger`、`nonEmptyString`、`stringField`、`stringLengthCap`、`arrayField`、`arrayLengthCap`）
- `:517` に `validateUpdateChanges`
- `:608-798` に `DASHBOARD_SQLITE_SUBTYPE_SPECS`（spec 表本体、約 540 行）
- `:798-841` に guard インタプリタ（`evaluateSubtypeSpec`）と `STAGING_NAME_SUBTYPES`

上記以外は 16 個のメッセージ validator クラスと共有述語であり、メッセージ validator だけのファイルにするのが自然な構成である。subtype spec 表の網羅性は `src/messaging/__tests__/dashboardSqliteSpecs-coverage.test.ts` が fail-closed で担保済みであり、分離による行漏れリスクは既存テストで検出できる。

注目参照（分離時に確認する既存 import 経路）:

- `src/messaging/sqliteWireTable.ts:59`（`validateImportRow` と `validateUpdateChanges` を import）
- `src/background/handlers/dashboardSqlite/archiveHandler.ts:23`（`evaluateSubtypeSpec` を import）
- `src/background/handlers/MessageRouter.ts:78`（メッセージ validator 群を import）

## BDD受け入れシナリオ

```gherkin
Scenario: 分離後も DASHBOARD_SQLITE subtype の payload 検証挙動が変わらない
  Given DASHBOARD_SQLITE の schema 検証が専用モジュールへ抽出されている
  And 全 subtype の valid payload と invalid payload の既存テストが存在する
  When 分離後のコードで全 subtype の payload 検証を実行する
  Then valid payload はすべて通過する
  And invalid payload は分離前と同じ拒否メッセージで拒否される

Scenario: schema 表から派生する staging subtype 一覧が不変である
  Given STAGING_NAME_SUBTYPES は DASHBOARD_SQLITE_SUBTYPE_SPECS から派生している
  When schema 検証を専用モジュールへ分離する
  Then STAGING_NAME_SUBTYPES の内容は分離前と一致する
  And dashboardSqliteSpecs-coverage.test.ts が fail-closed のまま成功する

Scenario: 既存の import 経路が壊れない
  Given sqliteWireTable.ts と archiveHandler.ts は validators.ts から DASHBOARD_SQLITE 検証 API を import している
  And MessageRouter.ts は validators.ts からメッセージ validator を import している
  When schema 検証を専用モジュールへ分離する
  Then 既存の import 経路は re-export または安全な参照更新で解決され続ける
  And 循環 import は発生しない
```

## 受け入れ基準

- [ ] DASHBOARD_SQLITE schema の型・述語・spec 表・インタプリタ・`STAGING_NAME_SUBTYPES` を `src/messaging/dashboardSqliteSchema.ts`（または同等の専用モジュール）へ抽出する
- [ ] `validators.ts` は必要な公開 API を re-export（または参照を安全に更新）し、既存 import 経路を不変に保つ
- [ ] メッセージ validator 関心と SQLite schema 検証関心の境界を明確にし、循環 import を作らない
- [ ] 既存の coverage test・validation テスト・拒否メッセージをすべて維持する（挙動変更なし）
- [ ] `validators.ts` の冒頭説明と行数構成を実態に合わせる
- [ ] `npm run validate` / `npm run build` が成功する

## テスト戦略

- `src/messaging/__tests__/dashboardSqliteSpecs-coverage.test.ts` と `subtypeSpec-single-interpreter.test.ts` で subtype spec の網羅性と単一インタプリタ契約を維持する
- `src/messaging/__tests__/validators-rowValidation-r2.test.ts`、`archivePayloadValidation-parity.test.ts`、`sqlite-taxonomy-pin.test.ts` で拒否メッセージと payload 検証の parity を確認する
- 分離後に `node scripts/check-docs-chars.mjs`、`npm run validate`、`npm run build` を実行する
- 負の証明として、schema の必須フィールドを一時的に漏らした場合に対応テストが落ちることを確認して原状復帰する

## 見積もり

**2 SP** / 影響度: 中 / 難易度: 低

挙動不変の抽出と re-export が主体。coverage test が fail-closed で subtype spec 表の行漏れを検出するため、検証コストは既存テストの再実行で足りる。

## Definition of Done

- [ ] 実装とテストが完了している。
- [ ] parity: 既存テストを無変更（または明示的な付け替えのみ）で全緑である。
- [ ] 負の証明: schema の必須フィールド漏れで対応テストが落ちることを確認している。
- [ ] `npm run validate` / `npm run build` が成功している。
- [ ] CHANGELOG を必要に応じて更新している。
- [ ] PBI をアーカイブし、INDEX を更新している。
