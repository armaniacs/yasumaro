# PBI: consent キーリストの SSOT 化

## ユーザーストーリー

保守担当者として、consent 関連キー集合を 1 箇所の SSOT に集めたい。なぜなら手管理の consent キーリスト 3 件が同一キー集合を並行して記述しており、キー追加時の同期漏れが privacy 挙動の穴 (エクスポートへの同意記録混入、migration による consent 消失) になるから。storage key 自体は触れない。

## 優先度

- RICE スコア: 3.6 (Reach 3 / Impact 2 / Confidence 0.9 / Effort 1.5人日)
- 根拠: 手管理の consent キーリスト 3 件が同一キー集合を並行して記述しており、キー追加時の同期漏れが privacy 挙動の穴になる。storage key 自体は触れない。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: エクスポートから同意記録が除かれる (現状と同一)
  Given 同意記録 4 キーと通常設定が保存されている
  When 設定をエクスポートする
  Then 変更前と同一のキー集合が除外され、それ以外は残る

Scenario: インポートから同意関連キーが除かれる (現状と同一)
  Given 同意関連キーを含むインポートファイルがある
  When インポートする
  Then 変更前と同一のキー集合が無視され、端末側の同意記録が保持される

Scenario: migration の top-level 許可は現状と同一
  Given consent 関連キーが top-level にあり、settings blob に折りたたまれた副本がある
  When migration が走る
  Then 変更前と同一のキー集合が promote 対象になり、許可集合も同一である
```

## 受け入れ基準

- [ ] 3 リスト (CONSENT_RECORD_KEYS / CONSENT_TOP_LEVEL_KEYS / TOP_LEVEL_ONLY_KEYS の consent 部分) の実キー集合の差分が、SSOT 化の前に pin テストで凍結されている
- [ ] consent 関連キー集合の SSOT が storage クラスタ (utils/storage) に 1 箇所で定義され、settingsExportImport.ts と settingsMigration.ts がそこから派生して参照する
- [ ] 3 リストの包含関係 (単一集合+派生か 3 明示派生か) が SSOT の形として明示されている
- [ ] storage key 自体 (StorageKeys の値・名前) は 1 文字も変更されていない
- [ ] 全キーの差分 0 pin (SSOT 化の前後で strip / promote 対象キー集合が一致) がテストとして残る
- [ ] npm run validate が緑 (settingsExportImport-consent.test.ts と settingsMigration 系テスト無変更で通る)

## テスト戦略 (t_wadaスタイル)

- E2E: なし (キー集合の整理のみで privacy 挙動は不変)
- 統合: settingsExportImport-consent.test.ts のエクスポート / インポート往復が SSOT 化後も同一キー集合であること。settingsRepository-migration-parity.test.ts の migration 前後パリティ
- 単体: settingsMigration 系テスト (storage/__tests__ の settingsMigration-* 5 ファイル: port-unify / loopback / locked / unrecoverable / completion-state)。差分 0 pin テスト (最初に書く)

## 実装アプローチ

- **Red-Green-Refactor**: 差分 0 の pin テストを最初に書き (現行で緑)、SSOT 化後に無変更で通すことで「キー集合が 1 つも変わっていない」を機械的に保証する
- **挙動不変**: リストは strip / merge / promote の入力を供給するだけで、リストの消費側ロジック (stripDeviceLocalConsentState 等) は触らない
- **SSOT 配置**: storage クラスタ (utils/storage) に置く。consent の所有者である privacyConsent.ts に置かない理由は、リストの消費者が migration と export/import であり、utils/storage の既存 key 集合管理 (types.ts) に隣接させるため

## 見積もり

2 ストーリーポイント (Effort 1.5人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)
- テスタビリティ: 既存の consent pin テスト (settingsExportImport-consent.test.ts) がそのまま回帰になる
- 非機能要件: 挙動不変 (strip / promote 対象キー集合は不変)。権限・CSP・manifest 変更なし。storage key 変更なし (本 PBI の核心的制約。リストは strip / merge ロジックへの入力にすぎない)

## 変更点の概要

3 箇所に手管理されている consent 関連キー集合を、utils/storage クラスタの 1 つの SSOT 定義 (単一集合 + 派生、または 3 明示派生) に集約する。消費側 (export strip / import ignore / migration promote / top-level 許可) は SSOT から派生した配列・Set を受けるだけにする。

## 現状と問題 (file:line 付き)

- `src/utils/settingsExportImport.ts:90-95` ― CONSENT_RECORD_KEYS (PRIVACY_CONSENT / _VERSION / _DENIED_COUNT / _LAST_DENIAL_TIME の 4 キー)。export 側の strip (:117-123) と import 側の strip (:130-136、追加で IMPORT_ONLY_IGNORED_KEYS :109-112) が消費
- `src/utils/storage/settingsMigration.ts:407-411` ― CONSENT_TOP_LEVEL_KEYS (PRIVACY_CONSENT / _DENIED_COUNT / _LAST_DENIAL_TIME の 3 キー、_VERSION を含まない)。promoteFoldedConsentState (:413-427) が消費
- `src/utils/storage/settingsMigration.ts:150-175` ― TOP_LEVEL_ONLY_KEYS の中に consent 関連が 4 キー (_VERSION :165、_CONSENT :173、_DENIED_COUNT :174、_LAST_DENIAL_TIME :175) 直書きされている
- 実キー集合の関係 (2026-12-03 検証済み): TOP_LEVEL_ONLY_KEYS の consent 部分 (4 キー) = CONSENT_RECORD_KEYS (4 キー)、CONSENT_TOP_LEVEL_KEYS (3 キー) = CONSENT_RECORD_KEYS から _VERSION を除いた部分集合。完全一致ではなく包含関係であり、_VERSION の扱い (migration 許可に含めるが promote リストには含めない理由) が各所コメント (:157-164, :167-172) に散在している
- 呼び出し側実数: consent キーの追加時に 3 箇所 (最低でも export/import 側と migration 側 2 クラスタ) の同時更新が必要

## 変更の理由

同じ理由 (consent 単位のキー構成変更) で同時に変わる関係であり、1 箇所への集約は過度な抽象化ではない。同期漏れは privacy 挙動の穴として直接現れる (PBI 2026-10-19-12 の脅威モデルそのもの)。YAGNI フィルタ通過。

## 実装手順

1. 3 リストの実キー集合をダンプして差分を確定し、SSOT 化の前後で対象キー集合が一致する差分 0 pin テストを最初に書く (現行で緑)
2. utils/storage クラスタに SSOT を定義する。単一集合 (4 キー) + 派生 (promote 用 3 キー、top-level 許可集合) か、3 明示派生かを差分の意味から決める (_VERSION が promote 対象外である理由のコメントを SSOT 側に移す)
3. settingsExportImport.ts:90-95 を SSOT 派生に置換
4. settingsMigration.ts:407-411 と :150-175 の consent 部分 (4 行) を SSOT 派生に置換 (TOP_LEVEL_ONLY_KEYS 自体の非 consent 部分はそのまま)
5. コメントの重複整備 (「consent 単位は 1 まとまり」という根拠を SSOT 側に 1 箇所化)
6. npm run type-check → npm run validate

### 落とし穴

- **包含関係の確定が前提**: 3 リストは完全一致ではなく包含関係かもしれない (2026-12-03 時点では 4 キー = 4 キー ⊃ 3 キーの関係)。先に各リストの実キー集合をダンプして差分を確定し、SSOT の形 (単一集合+派生 or 3 明示派生) を決める
- **差分 0 の pin を最初に**: キー集合が 1 つでも変われば privacy 挙動が変わるので、差分 0 の pin テストを最初に書く。SSOT 化の実装は pin が緑のまま通ること
- **_VERSION の非対称扱い**: PRIVACY_CONSENT_VERSION は migration の top-level 許可には入るが、promote リスト (CONSENT_TOP_LEVEL_KEYS) には入らない。この非対称は意図的 (:157-164 のコメント) であり、SSOT 化で平坦化して意図を消さない
- **IMPORT_ONLY_IGNORED_KEYS は範囲外に近い**: consent 記録そのものではないが import 無視の隣接リスト (:109-112)。SSOT に巻き込むかどうかは実装時に判断し、巻き込むなら差分 0 pin に含める
- **storage key への接触禁止**: StorageKeys の値・名前・既定値は 1 文字も変えない。types.ts への追加・変更はしない
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲

- 含める: SSOT 定義 (utils/storage クラスタ)、3 リストの派生化、差分 0 pin テスト、コメントの 1 箇所化
- 含めない: StorageKeys / storage key 値・名前の変更、privacyConsent.ts の読み書きロジック変更、エクスポート必須キー契約 (REQUIRED_EXPORT_KEYS) の変更、migration 自体の挙動変更

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 差分 0 pin テストが SSOT 化の前後で緑のまま残っている
- [ ] consent キー集合の直書きが SSOT 定義 1 箇所のみ (grep で確認)
- [ ] storage key 自体の変更が 0 であることの確認
- [ ] 既存テスト全通過 (settingsExportImport-consent / settingsMigration 系)
- [ ] npm run validate が緑
- [ ] ドキュメント更新済み (check-docs-chars 緑)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `8aef8a3`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: 派生名は CONSENT_PROMOTE_KEYS (_VERSION を除く理由を SSOT に文書化)。raw-owned-keys-audit-pin のソースパーサを spread 1 段解決に拡張。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
