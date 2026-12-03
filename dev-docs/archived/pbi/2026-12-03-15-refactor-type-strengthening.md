# PBI: 型強化バッチ (typo をコンパイルエラー化)

## ユーザーストーリー

保守担当者として、ランタイムガードや位置合わせに頼っている 6 箇所を型で縛りたい。なぜなら depsMethod の typo や descriptor テーブルの行順変更が、現状は実行時ガードとテストでしか検出されず、コンパイルエラーに落ちるほうが手前で防げるから。

## 優先度

- RICE スコア: 5.4 (Reach 6 / Impact 2 / Confidence 0.9 / Effort 2人日)
- 根拠: 現在ランタイムガードや位置合わせに頼っている 6 箇所を型で縛り、typo や行順変更をコンパイルエラー化する。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: 位置インデックス廃止後も保存ガードの判定は変わらない
  Given プロトコル欄に "http" が、ホスト欄に非ループバックホストが入っている
  When 一般設定を保存する
  Then 変更前と同一の http_non_loopback_blocked で保存が拒否される

Scenario: coreCrud のディスパッチ契約は変わらない
  Given coreCrud の toggle_star リクエストが届く
  When runCoreCrud が wire 行を介して deps を呼ぶ
  Then 変更前と同一のレスポンス形状が返る

Scenario: purge アダプタが送る op 内容は変わらない
  Given 保持日数と最大件数が未指定になり得る purge 実行がある
  When アダプタが sqliteClient.maintain に op を渡す
  Then 変更前と同一の op 内容が offscreen に届く
```

## 受け入れ基準

- [ ] fieldDescriptor.ts の 9 validate 行から `value as string` / `value as number` のキャストが消える (行型を FieldDescriptor<string> と FieldDescriptor<number> に分離)
- [ ] settingsPipeline.ts の saveDashboardSettings が pairs[0] / pairs[2] の位置参照をやめ、getDescriptorByElementId 経由の elementId 参照になる (fieldDescriptor.ts 側の位置契約コメントも撤去)
- [ ] trustSettings.ts の tier ラベル参照が Partial<Record<TrancoTier, string>> になり、`as TrancoTier` キャストが消える
- [ ] coreCrudHandler / archiveHandler / restoreSessionHandler の `payload as unknown as Record<string, unknown>` と depsMethod 文字列索引が消え、グループ契約違反の depsMethod が tsc で落ちる
- [ ] alarmRegistry.ts と dashboardSqlite/deps.ts の purge 系キャストが消える (maintain オーバーロードの拡張か encodeOp 経由のどちらかで、op 内容は不変)
- [ ] TrustDbKernel.ts の 6 箇所の `as unknown as` 二段キャストが消える
- [ ] npm run validate が緑 (既存テストの期待値変更は原則なし)

## テスト戦略 (t_wadaスタイル)

- E2E: なし (型の制約強化のみで挙動は不変)
- 統合: connectionTests-conflictFeedback.test.ts の http / loopback ガードが elementId 参照化後も同一判定であること。coreCrudHandler-valueValidation.test.ts + dashboardSqliteTestHarness.ts のディスパッチが無変更で通ること
- 単体: fieldDescriptor.test.ts の行形状 pin (elementId / storageKey / errorId の並びと errorFallback)。trustDb/__tests__ (20 ファイル) の初期化・修復・Tranco バージョン経路

## 実装アプローチ

- **Red-Green-Refactor**: 先に現行で緑の pin (同一レスポンス / 同一 op / 同一判定) を置き、型変更後にその pin が無変更で通ることで挙動不変を確認する
- **挙動不変**: 変更はコンパイル時制約の強化のみ。実行時分岐・レスポンス形状・op 内容・判定順は 1 文字も変えない
- **小刻みに分割**: 6 箇所は独立したコミット単位に分け、それぞれで npm run type-check を回す

## 見積もり

3 ストーリーポイント (Effort 2人日)

## 技術的考慮事項

- 依存関係: なし。ただし fieldDescriptor の行型変更と settingsPipeline の位置参照廃止は同一変更セットにする (下記 落とし穴)
- テスタビリティ: 型のみの変更のため既存テストがそのまま回帰 pin になる
- 非機能要件: 挙動不変 (レスポンス形状・op 内容・判定順は不変)。権限・CSP・manifest 変更なし。storage key 変更なし

## 変更点の概要

実行時ガードや位置合わせで守られていた 6 箇所の暗黙契約を型に置き換える。descriptor テーブルの行型の narrow 化、位置インデックスの elementId 参照化、depsMethod の keyof 化、exactOptionalPropertyTypes 起因のキャスト解消、SettingsRepository 継ぎ目の narrow 型化。

## 現状と問題 (file:line 付き)

- `src/dashboard/settings/fieldDescriptor.ts:178` ― テーブルが `ReadonlyArray<FieldDescriptor<unknown>>` と型付けされ、ジェネリクス T がテーブルレベルで消去される。9 行すべての validate で `value as string` / `as number` のキャストが必要 (:184, :191, :200, :208, :216, :223, :232, :242, :251)。呼び出し側は fieldValidation.ts (:196, :281, :295) と settingsPipeline.ts:34
- `src/dashboard/settingsPipeline.ts:158-161` ― saveDashboardSettings が `getElement(0)` / `getElement(2)` で protocol / host を位置インデックスで読む。GENERAL_SETTINGS_FIELDS の行順変更が HTTP / loopback ガード (:175-185) に別の入力を食わせる。elementId 参照用の getDescriptorByElementId (fieldDescriptor.ts:256) は既存。位置契約の根拠コメントが fieldDescriptor.ts:173-175 にあり、撤去対象
- `src/dashboard/settings/trustSettings.ts:221-225` ― `Record<TrancoTier | string, string>` でキー型を広げた直後に `status.tier as TrancoTier` で戻す。Partial<Record<TrancoTier, string>> の lookup ならキャスト不要
- `src/background/handlers/dashboardSqlite/coreCrudHandler.ts:30-32` ― payload と deps を `Record<string, unknown>` にキャストし、`descriptor.depsMethod as string` で文字列索引してdeps を呼ぶ。テーブルレベルのコンパイルアサート (deps.ts:187, :202) は全 deps 結合 (DashboardSqliteHandlerDeps) に対する pin であり、CoreCrudDeps 単体の契約は実行時ガード (:32) しか守っていない。同族: archiveHandler.ts:39-41 (ガードは :41)、restoreSessionHandler.ts:37 (spec 評価入力のキャスト)
- `src/background/scheduling/alarmRegistry.ts:81-84` ― purgeOldRecords / purgeContent / purgeAuditLog の 3 アダプタが `as { type: ... }` のオブジェクトキャストを抱える。原因は exactOptionalPropertyTypes (tsconfig.json:18) 下で、`retentionDays: days` (days は number | undefined) が `retentionDays?: number` のオーバーロード (offscreenGateway.ts:179) に渡せないため。同族キャストが dashboardSqlite/deps.ts:270-272
- `src/utils/trustDb/TrustDbKernel.ts:78, 85, 142, 150, 154, 377` ― SettingsRepository 継ぎ目と修復経路を `as unknown as` の二段キャストで包む。settingsReader 継ぎ目自体は既存 (TrustDbKernelOptions :28-38、フィールド :66-69)

## 変更の理由

同じ理由 (descriptor の typo、行順、オプショナルの渡し方) で同時に壊れる関係であり、型への集約は過度な抽象化ではない。実行時ガードは到達時までエラーを遅らせるが、tsc はコミット時点で落とせる。YAGNI フィルタ通過。

## 実装手順

1. 落とし穴を先に確認: dashboardSqlite のディスパッチ契約テストと deps.ts のコンパイルアサートを読み、型変更の波及範囲を確定する
2. fieldDescriptor.ts の行型を FieldDescriptor<string> / FieldDescriptor<number> の union に分離し、9 キャストを撤去。getDescriptorByElementId の戻り型を union に
3. settingsPipeline.ts を getDescriptorByElementId('protocol') / ('obsidianHost') 参照に置換し、fieldDescriptor.ts:173-175 の位置契約コメントを撤去。同一変更セットで type-check
4. trustSettings.ts:221-225 を Partial<Record<TrancoTier, string>> + lookup に置換
5. coreCrudHandler / archiveHandler の DrivenRow / ArchiveOpDescriptor 行型に depsMethod: keyof (グループ deps) を導入し、キャストと実行時ガードを撤去 (restoreSessionHandler の payload キャストは evaluateSubtypeSpec の入力型を narrow して解消)
6. alarmRegistry / deps.ts の purge 系は、maintain オーバーロードのオプショナル許容を広げるか wire テーブルの encodeOp 経由に寄せてキャスト撤去
7. TrustDbKernel に narrow な reader / writer インターフェース (Tranco バージョン用の getter / setter、bloom 直列化データ型、修復入出力型) を導入し、6 の二段キャストを撤去
8. npm run type-check → npm run validate

### 落とし穴

- **depsMethod 型化の波及**: wire テーブル行型に波及する。先に dashboardSqlite のディスパッチ契約テスト (single-interpreter 系) を読み、deps.ts:187 / :202 の既存コンパイルアサートとの整合 (アサートは全結合に対する pin のまま残すか narrow に寄せるか) を確定してから手を入れる
- **fieldDescriptor と位置契約は同時改修**: 行型変更は settingsPipeline の位置契約と絡むため、位置インデックス廃止 (現状と問題の 2 件目) と同一変更セットにすることを推奨。片方だけだと型変更が位置参照を壊す
- **getDescriptorByElementId の戻り型**: union 化で fieldValidation.ts:196 などの消費側が narrowing を要求する。消費側の変更が波及しない形 (row.validate の呼び出しだけなら union で通る) を先に確認する
- **exactOptionalPropertyTypes**: purge 系のオーバーロード拡張は `retentionDays?: number | undefined` 形にするか、undefined を渡さない構築に寄せるかで op 直列化結果が変わらないことを pin で確認する
- **TrustDbKernel の修復経路**: repairDatabase / repairTrustDatabase の入出力型を narrow すると、破損 DB を想定した緩い入力型と衝突し得る。20 ファイルある trustDb/__tests__ の fixture 形状を先に確認する
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲

- 含める: 上記 6 箇所の型強化とキャスト撤去、位置契約コメントの撤去、pin テスト追加
- 含めない: 実行時ガードの削除によるワイヤー契約変更、StorageKeys や wire プロトコルの変更、fieldValidation.ts の DOM 結線の再設計、trustDb の修復ロジック自体の変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 6 箇所から対象キャストが消え、grep で `as unknown as` が該当ファイルから 0 件であることの確認
- [ ] 既存テスト全通過 (fieldDescriptor / connectionTests-conflictFeedback / coreCrudHandler-valueValidation / trustDb 系)
- [ ] npm run validate が緑
- [ ] 挙動不変の pin テストが残っている (変更前後で同一のレスポンス / op / 判定)
- [ ] ドキュメント更新済み (check-docs-chars 緑)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `5081965`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: restoreSessionHandler は narrowing でなく union の暗黙 index signature による assignability で解消。runTableDriven.invoke は 1 箇所のみ documented as never[] ブリッジ。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
