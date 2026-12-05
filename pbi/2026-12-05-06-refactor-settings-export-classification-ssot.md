# PBI: 設定 export 分類 (additive/required) の SSOT 化と DEFAULT_SETTINGS 網羅 pin

## ユーザーストーリー
yasumaro のメンテナとして、設定キー 1 個の追加時に分類 (required / additive / sensitive / 非復元) を 1 箇所だけ書けば export 検査と暗号化バックアップ復元が自動的に整合してほしい、なぜなら現状は分類の知識が 2 つのファイル (settingsExportImport.ts のフィルタ群と restorableSettings.ts の手列表) に分散しており、追記漏れが「旧バックアップが import 拒否される」「暗号化バックアップ復元からキーだけ静かに欠落する」という利用者面の事故に直結するから。

## 優先度
- RICE スコア: 0.96 (Reach 3 × Impact 2 × Confidence 0.8 ÷ Effort 5)。順位 6 / 全 11 件 (round4)
  - Reach 3: 設定キーの追加は将来確実に発生する (直近でも PBI 2026-12-03-02 が obsidian_daily_filename を 1 キー追加)。エクスポート / バックアップ機能は全利用者が通る経路
  - Impact 2: 分類の追記漏れが利用者面の事故 (現行形式の旧バックアップが全ユーザーで import 拒否、復元時の静的欠落) に直結する
  - Confidence 0.8: 既存の SSOT 派生パターン (RESTORABLE_KEYS = Object.keys(RESTORABLE_KEY_SPECS) 等) の延長設計。既存キーの分類凍結 pin で挙動変更リスクを事前に潰せる
  - Effort 5: 分類テーブルの新設 + 3 箇所の派生化 + 不変 pin 2 本 + 死に宣言の修正
- 出所: 大局的コードレビュー round4 (2026-12-05) テーマ2a「追加時の接触面が宣言と乖離」。台帳 pbi/2026-12-05-00-backlog-holistic-review.md の順位 06

## 背景 (2026-12-05 調査)
- `REQUIRED_EXPORT_KEYS` (src/utils/settingsExportImport.ts:373-375) は DEFAULT_SETTINGS から API_KEY_FIELDS / CONSENT_RECORD_KEYS / ADDITIVE_OPENAI_EXPORT_KEYS を除外して派生する。そのため DEFAULT_SETTINGS への新キー追加は**無条件で required に波及**し、getExportValidationError (:694) が現行形式のバックアップを `missing_required_key` (:749-759) で拒否する。回避には ADDITIVE_OPENAI_EXPORT_KEYS (:340-347) への**手追記**が必要で、この手順はどこにも文書化されていない
- ADDITIVE_OPENAI_EXPORT_KEYS は OpenAI 専用の名前でありながら `OBSIDIAN_DAILY_FILENAME` が Ride している (:346、PBI 2026-12-03-02 のコメント付き)。「additive を許すテーブル」の所在と適用範囲がコードから読めず、次のキー追加時に発見を要する
- src/utils/settingsSchemas.ts:7-9 の「adding a new setting only requires updating this file」は宣言のみで、実際の追加接触面は 10 箇所 (2026-12-05 調査表: types / defaults / restorableSettings / schemas / exportImport / fieldDescriptor / encryptedBackupService / index.html / i18n / DiagnosticsCollector)。死に宣言が新規実装者の過少見積もりの原因になる
- RESTORABLE_KEY_SPECS (src/utils/storage/restorableSettings.ts:41-167) は 60+ 行の手列表で、**DEFAULT_SETTINGS 網羅の pin がない**。非 sensitive キーの追加漏れは、暗号化バックアップ復元からそのキーだけ静かに欠落する (型検査の allowlist に載っていないキーは skippedKeys 扱いになるため、エラーにもならない)。restorableSettings-spec-table.test.ts は「allowlist は spec テーブル派生」「API キー非含有」「StorageKeys 部分集合」「cleansing キーの型」の内部不変のみを pin し、DEFAULT_SETTINGS との網羅関係は見ていない
- 実績: 設定キー 1 個の追加配線は 10 箇所 (2026-12-05 調査表)

## ビジネス価値
- 設定キー追加時に分類を 1 箇所で書くだけで export 検査・バックアップ復元が自動整合し、「手追記忘れ → 現行形式の旧バックアップが import 拒否」という事故クラスを構造的に潰せる
- 暗号化バックアップ復元からの非 sensitive キーの静的欠落が、リリース前の Red テストとして検知できるようになる
- 分類規約がコードから読めるようになり、新規実装者の接触面見積もり (10 箇所) が実態と合う
- 測定方法: (a) 既存キーの required / additive / sensitive / 非復元の 4 面分類が 1 つも変わらない pin、(b) DEFAULT_SETTINGS の非 sensitive キーが復元対象か意図的除外リストのどちらかに必ず載る pin、の 2 本が常時緑であること

## BDD受け入れシナリオ

```gherkin
Scenario: 既存キーの分類は 1 つも変わらない (分類凍結 pin)
  Given 分類 SSOT (required / additive / sensitive / 非復元) が導入されている
  When 直近リリース (現行 1.1.0 形式) が書き出したバックアップを import する
  Then import 可否は本 PBI 以前と 1 キーも変わらない
  And REQUIRED_EXPORT_KEYS の集合は本 PBI 以前の派生結果と完全一致する

Scenario: additive キーの欠けた現行形式バックアップは受理される
  Given openai_official_model と obsidian_daily_filename を含まない 1.1.0 形式バックアップがある
  When そのバックアップを import する
  Then 検査は成功し、欠けたキーは既存設定値 (または既定値) のまま維持される
  And missing_required_key は発火しない

Scenario: 非 sensitive キーの復元漏れは pin テストで Red になる
  Given DEFAULT_SETTINGS に非 sensitive な新キー key_x を追加した
  When key_x が復元 spec テーブルにも意図的除外リストにも載っていない
  Then DEFAULT_SETTINGS 網羅 pin テストが失敗する
  And key_x は暗号化バックアップ復元から欠落する前に検知される
```

## 受け入れ基準
- [ ] 分類タグ (required / additive / sensitive / 非復元) を 1 箇所で書ける。types.ts の StorageKeys 定義脇 (JSDoc タグ) または専用 spec テーブルのいずれかを選び、実装手順 2 で決定する
- [ ] REQUIRED_EXPORT_KEYS の派生が分類 SSOT から行われる。既存キーの required / additive 分類結果は 1 つも変わらない (凍結 pin)
- [ ] ADDITIVE_OPENAI_EXPORT_KEYS が分類 SSOT の additive タグから派生する形に置き換わる (定数名の変更可。export 形式への影響のないことを pin で担保)
- [ ] 「非 sensitive な DEFAULT_SETTINGS キーは復元 spec テーブルか意図的除外リストのどちらかにある」不変 pin を restorableSettings 側に追加
- [ ] 旧 1.1.0 バックアップ (obsidian_daily_filename 欠落等) の import 可否テストが無変更で通る (PBI 2026-12-03-02 の往復テストの形を踏襲)
- [ ] settingsSchemas.ts:7-9 の死に宣言を、実際の接触面一覧 (10 箇所) への差し替えまたは ARCHITECTURE_MAP への誘導に書き換える
- [ ] RESTORABLE_KEYS が spec テーブル派生であることの既存 pin (restorableSettings-spec-table.test.ts) が無変更で通る
- [ ] EXPORT_VERSION (1.1.0 固定) と LEGACY_REQUIRED_EXPORT_KEYS は無変更
- [ ] npm run validate 緑、check-docs-chars 緑、CHANGELOG 更新

## テスト戦略 (t_wadaスタイル)

### 統合テスト
- 分類凍結: REQUIRED_EXPORT_KEYS の全集合が現行派生結果と完全一致する pin (先に書いて現行で緑にする)
- 旧 1.1.0 バックアップ (additive キー欠落) の import 可否 pin。src/utils/__tests__/settingsExportImport.test.ts:586 「still imports an older 1.1.0 backup without the daily filename key (additive)」の形を踏襲
- DEFAULT_SETTINGS 網羅 pin: 非 sensitive キーが復元 spec テーブルまたは意図的除外リストに必ず載る
- 暗号化バックアップ復元の往復で、分類 SSOT 由来の allowlist が使われること (encryptedBackupService 経路)

### 単体テスト
- 分類テーブルの内部不変: sensitive 分類が API_KEY_FIELDS と一致 / consent キーの分類 / required + additive + sensitive + 非復元の 4 面が DEFAULT_SETTINGS を重複なく網羅
- additive 欠落バックアップで getExportValidationError の missing_required_key が発火しないことの境界テスト
- 現行の 4 面分類と新派生の等価性テスト (1 キーでも差が出たら Red)

## 実装アプローチ
- **Outside-In**: 分類凍結 pin (現行で緑) を先に置き、その内側で派生化を進める。pin が緑のまま派生が完了した時点で、分類 SSOT は「現状の忠実な名前付き定義」になったことの証明になる
- **Red-Green-Refactor**: 分類テーブル新設 → REQUIRED_EXPORT_KEYS 派生化 → RESTORABLE_KEY_SPECS の所属派生または網羅 pin → 死に宣言の修正

## 見積もり
5 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (PBI 2026-12-05-07 と settingsExportImport.ts を共有するが、変更箇所は非重複のため並列可。台帳の目安 [04, 06, 07] バッチ)
- テスタビリティ: 分類テーブルと派生はすべて純データ・純関数。日付・ランダム性なし
- 非機能要件: export 形式の version フィールドと payload 構造は無変更。権限・CSP 変更なし。外部通信の追加なし

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること)
```bash
sed -n '337,375p' src/utils/settingsExportImport.ts   # ADDITIVE_OPENAI_EXPORT_KEYS (:340-347, OBSIDIAN_DAILY_FILENAME は :346) と REQUIRED_EXPORT_KEYS 派生 (:373-375)
sed -n '694,760p' src/utils/settingsExportImport.ts   # getExportValidationError と missing_required_key 拒否 (:749-759)
sed -n '35,42p' src/utils/settingsExportImport.ts     # EXPORT_VERSION = '1.1.0' (:35) と LEGACY_EXPORT_VERSION (:42)
sed -n '382,398p' src/utils/settingsExportImport.ts   # LEGACY_REQUIRED_EXPORT_KEYS (凍結契約、触らない)
sed -n '5,13p' src/utils/settingsSchemas.ts           # 死に宣言 (「adding a new setting only requires updating this file」)
sed -n '41,167p' src/utils/storage/restorableSettings.ts   # RESTORABLE_KEY_SPECS 手列表 (60+ 行)
sed -n '169,171p' src/utils/storage/restorableSettings.ts  # RESTORABLE_KEYS 派生 (既存の派生パターンの見本)
sed -n '1,61p' src/utils/storage/__tests__/restorableSettings-spec-table.test.ts   # 内部不変 pin (DEFAULT_SETTINGS 網羅は見ていない)
grep -n "obsidian_daily_filename" src/utils/__tests__/settingsExportImport.test.ts # 旧 1.1.0 バックアップ import 可否テスト (:586 付近) と往復テスト (:567 付近)
sed -n '29,50p' src/utils/storage/defaults.ts         # DEFAULT_SETTINGS の形 (全 151 キー)
sed -n '50,56p' src/utils/storage/types.ts            # StorageKeys 定義脇 (分類コメントの置き場所候補)
grep -n "API_KEY_FIELDS" src/utils/storage/apiKeyMigration.ts | head -3   # sensitive 分類の現行所在 (:32)
grep -n "CONSENT_RECORD_KEYS" src/utils/storage/settingsMigrationState.ts | head -3  # consent キーの所在 (:136)
```

### 実装手順
1. 分類凍結 pin を先に書く (現行で緑): REQUIRED_EXPORT_KEYS 全集合 / additive 許可集合 / sensitive (API_KEY_FIELDS) / 非復元集合の 4 面 snapshot。この pin が本 PBI の「挙動変更なし」の証人になる
2. 分類 SSOT の置き場所を決める: types.ts の StorageKeys 定義脇の JSDoc タグ、または専用 spec テーブル (restorableSettings.ts と同じファイルか settingsClassification.ts の新設)。4 値のタグは required / additive / sensitive / 非復元。既存の RESTORABLE_KEY_SPECS 派生パターン (:170) を見本にする
3. REQUIRED_EXPORT_KEYS を分類 SSOT から派生させる。ADDITIVE_OPENAI_EXPORT_KEYS は additive タグの派生結果に置き換え、`OBSIDIAN_DAILY_FILENAME` が Ride している現状 (:346) を 1 キーも動かさず写す
4. RESTORABLE_KEY_SPECS は、キー所属を分類 SSOT から派生させるか、DEFAULT_SETTINGS 網羅 pin を足す (型 spec は boolean / number / range 等の型検査の知識であって分類ではないので spec テーブル側に残してよい)。コストと読みやすさを比較して決め、両方でもよい
5. 「非 sensitive な DEFAULT_SETTINGS キーは spec テーブルか意図的除外リストのどちらかにある」pin を restorableSettings 側に追加する (意図的除外リストは空から始めてよい。現在非 sensitive で非復元のキーが実在するなら、それがリストの初期メンバーになる)
6. settingsSchemas.ts:7-9 の死に宣言を、実際の接触面一覧 (types / defaults / restorableSettings / schemas / exportImport / fieldDescriptor / encryptedBackupService / index.html / i18n / DiagnosticsCollector の 10 箇所) に差し替えるか、ARCHITECTURE_MAP への誘導に書き換える
7. 旧 1.1.0 バックアップ import 可否テストが無変更で通ることを確認 → CHANGELOG 更新 → `npm run validate` 全緑

### 落とし穴
- **ADDITIVE_OPENAI_EXPORT_KEYS の名前変更は export 形式への影響がないか確認する**: 内部定数なので無いはずだが、分類凍結 pin で担保する。`:346` の `OBSIDIAN_DAILY_FILENAME` を additive 分類に写し忘れると、このキーの required 化によって旧 1.1.0 バックアップが再び拒否される (PBI 2026-12-03-02 で解消された事故の再発)
- **「新キーはデフォルトで additive」への逆転は挙動変更ではなく仕様の明確化**である。ただし既存キーの required / additive 分類を 1 つも動かさないことが pin の目的であると、CHANGELOG と pin テストのコメントに明記する (新規キーの分類方針と既存キーの凍結は別の話)
- **EXPORT_VERSION (1.1.0 固定、:35) には触れない**: REQUIRED_EXPORT_KEYS の中身を変えると現行形式の検査が変わるため、分類凍結 pin がこれを防ぐ
- **LEGACY_REQUIRED_EXPORT_KEYS (:382-392) は凍結契約**: 「Never add keys here」のコメントのとおり旧リリースが書いたキー集合の mirror であり、分類 SSOT 化の対象外
- **RESTORABLE_KEY_SPECS の型 spec は分類タグに載らない**: boolean / number / string[] / range は型検査の知識であって分類ではない。無理に 1 テーブルへ押し込むと肥大化する。所属だけの派生か、網羅 pin で足りる
- **import の向き**: API_KEY_FIELDS の実体は src/utils/storage/apiKeyMigration.ts:32、CONSENT_RECORD_KEYS は settingsMigrationState.ts:136 (どちらも settingsMigration.js 経由で再 export)。分類 SSOT 側からこれらを import する方向にする (逆方向は循環 import に注意)
- **judges テーブルは値関数を持つ**: DAILY_NOTE_PATH_JUDGES (:352-355) / EXPORT_PATH_JUDGES (:370-372) は predicate 関数を値に持つため、分類タグだけでは表現できない。「可能なら」の域を出ないので、無理に派生せず整理で止めてよい
- **restorableSettings-spec-table.test.ts の cleansing カウント**: boolean 35 件 / 数値 range 6 件の内部不変 pin がある。spec テーブルの所属を派生に変えるとこの pin の参照先が変わる可能性があるため、無変更で通ることを確認する
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: 分類タグ SSOT の新設、REQUIRED_EXPORT_KEYS の派生化、ADDITIVE_OPENAI_EXPORT_KEYS の整理 (名前変更含む)、restorableSettings の所属派生または DEFAULT_SETTINGS 網羅 pin、死に宣言の修正 (settingsSchemas.ts:7-9)、凍結 pin 2 本
- 含めない: settingsExportImport.ts (956 行) のファイル分割 (台帳の様子見リスト: 次の export 形式変更の Change が来た時に再評価)、encryptedBackupService の復元フロー変更、EXPORT_VERSION の変更、judges テーブルの predicate 派生 (任意)、10 箇所接触面の機械化そのもの

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする (分類凍結 pin / additive 欠落バックアップの受理 / DEFAULT_SETTINGS 網羅 pin。E2E は不要、統合 + 単体で代替)
- [ ] カバレッジ基準: 分類派生コードと pin が settingsExportImport / restorableSettings の変更時に必ず実行される (npm run validate 経由)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新 (CHANGELOG、check-docs-chars 緑)
- [ ] npm run validate 緑

## 実装記録 (2026-12-05)

### 変更ファイル
- 新設: `src/utils/storage/settingsClassification.ts` ― 分類 SSOT (下記)
- 新設: `src/utils/storage/__tests__/settingsClassification.test.ts` ― 分類凍結 pin + 内部不変
- 新設: `src/utils/storage/__tests__/restorableSettings-coverage.test.ts` ― DEFAULT_SETTINGS 網羅 pin
- 変更: `src/utils/settingsExportImport.ts` ― REQUIRED_EXPORT_KEYS / ADDITIVE_OPENAI_EXPORT_KEYS の局所定義を削除し SSOT から import に差し替え (ADDITIVE_OPENAI_EXPORT_KEYS は ADDITIVE_EXPORT_KEYS に改名、所属 3 キーは不変)。DEFAULT_SETTINGS import も削除 (派生移動に伴い未使用化)。DAILY_NOTE_PATH_JUDGES は値関数を持つため派生せず、分類 SSOT への参照コメントのみ追記 (実装手順 4 の「無理に派生せず整理で止めてよい」を採用)
- 変更: `src/utils/settingsSchemas.ts` ― 冒頭の死に宣言 (「adding a new setting only requires updating this file」) を実際の接触面 11 行リストに差し替え (PBI 調査の 10 箇所 + 分類 SSOT 新設を反映した番号付き一覧)
- 変更: `src/utils/storage/restorableSettings.ts` ― RESTORABLE_KEY_SPECS 冒頭に網羅 pin への誘導コメント追記 (spec テーブル本体・派生 RESTORABLE_KEYS は無変更)
- 変更: `src/utils/__tests__/settingsExportImport.test.ts` ― 既存テストは無変更のまま、getExportValidationError の境界テスト 2 本を追加 (additive 2 キー欠落で missing_required_key 不発 / required キー欠落で発火)
- 変更: `pbi/2026-12-05-06-refactor-settings-export-classification-ssot.md` ― 本節追記

### 分類 SSOT の配置と内容
`src/utils/storage/settingsClassification.ts` に 4 面を 1 箇所で書ける形で新設した。
- additive: `ADDITIVE_EXPORT_KEYS` (旧 ADDITIVE_OPENAI_EXPORT_KEYS の改名)。openai_official_model / openai_official_api_key / obsidian_daily_filename の 3 キー。openai_official_api_key が sensitive と重複する唯一のキーであることを SSOT のコメントと pin で明記
- sensitive: `SENSITIVE_SETTINGS_KEYS`。API_KEY_FIELD_NAMES (apiKeyFields.ts の依存なし SSOT) から派生し、再列挙しない
- device-local (consent): `DEVICE_LOCAL_SETTINGS_KEYS`。CONSENT_RECORD_KEYS (settingsMigrationState.ts) から派生
- 非復元 (restore 面): `NON_RESTORABLE_SETTINGS_KEYS`。意図的除外リストの初期メンバー 65 キー (consent 4 + 非 sensitive 非復元 61)。全メンバーを StorageKeys 定数で列挙しカテゴリ別コメント付き
- required: 上記に該当しない DEFAULT_SETTINGS キーのデフォルト (fail-closed)。`classifySettingsExportKey()` が優先順位 sensitive > device-local > additive > required で返す
- 統計 (実測): DEFAULT_SETTINGS 184 キー = required 171 + sensitive 7 + device-local 4 + additive 3 (openai_official_api_key は sensitive と additive の重複集計で除外済み)

### 派生化した箇所
1. `REQUIRED_EXPORT_KEYS` を settingsClassification.ts で派生 (`classifySettingsExportKey() === 'required'`) し、getExportValidationError (:719) が import で消費。テスト用に export した
2. API キー存在検査 (:737) の additive スキップが `ADDITIVE_EXPORT_KEYS` (SSOT 由来) を消費
3. 非復元面は意図的除外リストとして SSOT に置き、RESTORABLE_KEY_SPECS 自体の所属派生は見送り (実装手順 4 の選択肢 b)。型 spec (boolean / number / range) は分類ではなく型検査の知識なので spec テーブル側に残した

### 不変 pin と結果 (既存分類が 1 つも動いていないことの証明)
- `settingsClassification.test.ts` の凍結リテラル (sensitive 7 / device-local 4 / additive 3) から旧派生を再現し、新 REQUIRED_EXPORT_KEYS と完全一致を pin (「本 PBI 以前の派生結果と完全一致」シナリオ)
- sensitive 面 = API_KEY_FIELDS 完全一致 / device-local 面 = CONSENT_RECORD_KEYS 完全一致も pin
- 4 面の重複は openai_official_api_key のみ (文書化済み)、それ以外の面ペアは素集合、タグ済みキーはすべて DEFAULT_SETTINGS 所属、という内部不変も pin
- `restorableSettings-coverage.test.ts`: 非 sensitive DEFAULT_SETTINGS キーは spec テーブル XOR 意図的除外リスト (現状全 177 非 sensitive キーで違反 0)。合成キー key_x を両リスト外に置くと pin が Red になること (BDD シナリオ 3) も同じ述語で実証
- 既存 pin: `restorableSettings-spec-table.test.ts` (5 テスト) と旧 1.1.0 バックアップ import 可否テスト (`still imports an older 1.1.0 backup without the daily filename key`) は無変更で通過

### テスト実行結果
- 対象テスト: settingsClassification.test.ts / restorableSettings-coverage.test.ts / restorableSettings-spec-table.test.ts / settingsExportImport.test.ts = 4 ファイル 58 テスト全パス
- 関連テスト (追加確認): encryptedBackupService 系 2 ファイル / settingsExportImport-signature / raw-owned-keys-audit-pin / settingsBackupRestoreParity / settingsBackupLiteralPin = 6 ファイル 77 テスト全パス
- `npm run type-check` 緑 / oxlint (変更 7 ファイル限定) exit 0 / `check-docs-chars --list` 違反 0
- `npm run validate` 全体は統合側の指示により未実行 (逸脱ではなく手順通り)

### 逸脱
なし。EXPORT_VERSION (1.1.0) と LEGACY_REQUIRED_EXPORT_KEYS は無変更。コミットは統合側が行うため未実施。
