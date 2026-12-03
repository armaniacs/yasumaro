# PBI: messaging validators 重複チェックの統合

## ユーザーストーリー

保守担当者として、ワイヤ検証の同一チェック列と同一 spec を 1 箇所に集めたい。なぜなら ValidVisit / ManualRecord が同じチェックを手書きで複製しており、片側だけの緩和・強化が parity テストの無い領域で静かに drift するから (実際、content 型チェックの文言は既に drift 済み)。

## 優先度

- RICE スコア: 9.3（Reach = 7 / Impact = 2 / Confidence = 1.0 / Effort = 1.5人日）
- 根拠: ワイヤ検証の重複を統合して drift を防止。parity テストが既に存在し、メッセージ文字列を byte-identical に保つ制約で安全に統合できる。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: エラーメッセージは byte-identical
  Given 各 subtype の境界値 payload (型違い 空文字 上限超過 未知キー) がある
  When 各 validator が検証する
  Then 投げられる全エラーメッセージが変更前と1文字も同一である

Scenario: 受理集合は変更前と同一
  Given 正常な payload がある
  When 各 validator が検証する
  Then 受理される payload の集合が変更前と同一である

Scenario: sqlite wire の decode 結果は変更前と同一
  Given insert と insertAuditLog の gateway レスポンスがある
  When decodeGateway が走る
  Then 戻り値は { id } のまま形状が変わらない
```

## 受け入れ基準

- [ ] ValidVisitValidator と ManualRecordValidator のうち、文字通り同一 (検証者名だけが違う) なチェック列が parameterized ヘルパに統合されている (force / fallbackTriggered / fallbackReason、BYTE_STAT_FIELDS ループ、aiSummaryCleansedElements、aiSummaryCleansedReason、assertCleansedReasons)
- [ ] 統合後も全エラーメッセージが byte-identical で、validators-shared-checks-parity.test.ts が全緑。content 型チェックの文言差 ('must be a string' vs 'must be string') と ValidVisit 専用の空チェックは統合で荒らさない
- [ ] restore_begin と restore_commit の totalBytes field spec が 1 つの共有 spec オブジェクトに統合されている
- [ ] archive_create の yasumaroVersion のマジックナンバー 64 が VALIDATOR_LIMITS の MAX_YASUMARO_VERSION_CHARS に置き換わり、pinned メッセージ文言 ('archive_create: yasumaroVersion must be 1-64 chars') が不変
- [ ] E2EProbeStateValidator と RecordingSkipReasonValidator の unknown-key allowlist ループが assertKnownKeys(payload, allowlist, validatorName) に統合されている (メッセージ差は引数化)
- [ ] sqliteWireTable.ts の insert / insertAuditLog の同一 decodeGateway が共有 decodeInsertId ヘルパに統合されている (frozen wire payload は無変更)
- [ ] `npm run validate` が通過する

## テスト戦略 (t_wadaスタイル)

- E2E: なし (messaging 層の単体/統合で完結)
- 統合: 既存の parity 系テストがそのまま回帰 pin として機能する。validators-shared-checks-parity.test.ts / archivePayloadValidation-parity.test.ts / subtypeSpec-single-interpreter.test.ts / validVisitByteStats.test.ts / validators.test.ts を統合前後で全緑に保つ
- 単体: 新ヘルパの境界値 table テスト (byte stat 上限、cleansed reason 上限、fallback フィールドの型、unknown key 検出)。メッセージの期待値は現行文字列をそのまま pin

## 実装アプローチ

Red-Green-Refactor ではなく「既存 parity テストを Red/Green の境界として使い、byte-identical pin を維持したまま重複を消す」純リファクタ。まず統合前に parity 系テスト全緑を確認して pin を確立し、以降の各統合ステップで pin が揺れないことを 1 ステップごとに確認する。メッセージ文言の drift ('must be a string' vs 'must be string') は本 PBI では直さない (直すのは Frozen 契約変更としての別 PBI)。

## 見積もり

3pt (🟡中 / Effort 1.5人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)。validators-shared-checks-parity.test.ts が既に存在するため pin の整備から始められる
- 非機能要件: ワイヤ契約 (エラー文字列) は byte-identical・挙動不変 (受理/拒否の集合不変)・storage key 変更なし・権限と CSP への影響なし・sqliteWireTable の frozen wire payload には触れない

## 変更点の概要

validators.ts 内の重複チェック (record 系 validator の同一チェック列、restore の totalBytes spec、unknown-key allowlist ループ) と、sqliteWireTable.ts の同一 decodeGateway を parameterized ヘルパ / 共有 spec に統合する。archive_create のマジックナンバー 64 を VALIDATOR_LIMITS に移す。すべてのエラーメッセージは byte-identical を維持する。

## 現状と問題 (file:line 付き)

- `src/messaging/validators.ts:217-262` vs `:843-891` | ValidVisitValidator と ManualRecordValidator が同一目的のチェック列を手書き複製。文字通り同一 (検証者名の差し替えのみで共通化可能) なのは、force (:228-230 / :847-849)、fallbackTriggered (:232-234 / :854-856)、fallbackReason (:235-237 / :857-859)、BYTE_STAT_FIELDS ループ (:238-240 / :874-876)、aiSummaryCleansedElements (:241 / :877)、aiSummaryCleansedReason ブロック (:247-257 / :878-888)、assertCleansedReasons (:258 / :889)。検証で判明した既存 drift: content の型チェック文言が 'payload.content must be a string' (ValidVisit :222) と 'payload.content must be string' (ManualRecord :844) で不一致。空チェック (:224-226) は ValidVisit のみ、assertProtocolVersion (:260) と metric (:245-246) は ValidVisit のみ、assertHttpUrl (:842) と contentOrigin (:864-873) は ManualRecord のみ。統合は文字通り同一の部分に限定する。
- テスト: validators.test.ts、validVisitByteStats.test.ts、validators-shared-checks-parity.test.ts。
- `src/messaging/validators.ts:602-611` vs `:620-629` | restore_begin と restore_commit が同一の totalBytes field spec (同一 test + 同一 message lambda) を複製。1 つの共有 spec オブジェクトに統合できる。
- `src/messaging/validators.ts:641` | archive_create の yasumaroVersion がマジックナンバー 64 を inline 使用。兄弟の cap はすべて VALIDATOR_LIMITS (src/utils/limits.ts:319) 経由。MAX_YASUMARO_VERSION_CHARS を追加し interpolate で pinned 文言を不変に保つ。テスト: archivePayloadValidation-parity.test.ts、subtypeSpec-single-interpreter.test.ts。
- `src/messaging/validators.ts:1146-1154` vs `:1189-1197` | E2EProbeStateValidator と RecordingSkipReasonValidator が同一構造の unknown-key allowlist ループを手書き。:1187-1188 のコメント自体が「policy は E2E probe-state validator と同じ」と明言している。assertKnownKeys(payload, allowlist, validatorName) に抽出。メッセージ差 ('not a known probe-state key' / 'not a known skip-reason key') は引数化する。
- `src/messaging/sqliteWireTable.ts:175` vs `:339` | 'insert' と 'insertAuditLog' の descriptor が byte-identical な decodeGateway (`{ id: response.id as number }`) を持つ。共有 decodeInsertId ヘルパに統合する。frozen wire payload には触れない。

## 変更の理由

(1) drift の実害: content 型チェックの文言差は既に起きており、受理/拒否の意味論が同じならメッセージ差は不具合の温床 (ダッシュボード側の文言期待が片側だけ更新される等)。(2) 変更結合: byte stat 上限や cleansed reason の仕様が変わるとき、2 つの validator を同期して直す必要がある。parity テストが守るのは現状の文言だけで、将来の変更時に「両方直す」ことを構造が強制していない。(3) spec の SSOT: restore の totalBytes spec は同一 test + 同一 message の複製であり、上限値の変更時に同期漏れが起きうる。

## 実装手順

1. 事前 pin: validators-shared-checks-parity.test.ts を含む parity 系テストが全緑であることを確認し、エラー文言の期待値が現行文字列そのものであることを読み取る。
2. record 系 2 validator から文字通り同一のチェック列を parameterized ヘルパに抽出する (force / fallbackTriggered / fallbackReason / BYTE_STAT_FIELDS ループ / aiSummaryCleansedElements / aiSummaryCleansedReason / assertCleansedReasons)。検証者名は引数、メッセージテンプレートは既存文字列をそのまま使用。
3. parity 系テストを実行して全緑を確認する (ステップごとに pin を回す)。
4. restore_begin / restore_commit の totalBytes spec を共有オブジェクトに統合する。
5. VALIDATOR_LIMITS に MAX_YASUMARO_VERSION_CHARS = 64 を追加し、:641 を interpolate に置き換える。メッセージ文言が 'archive_create: yasumaroVersion must be 1-64 chars' のままであることを parity テストで確認する。
6. assertKnownKeys を抽出し、E2EProbeStateValidator / RecordingSkipReasonValidator を置換する。メッセージの名詞差は引数化する。
7. sqliteWireTable.ts に decodeInsertId ヘルパを定義し、:175 と :339 を置換する。
8. `npm run validate` で全緑を確認する。

### 落とし穴

- **エラーメッセージはワイヤ契約**: byte-identical 制約。統合後に validators-shared-checks-parity.test.ts ほか parity 系が全緑になることを手順に含める。ヘルパへは検証者名を渡し、メッセージの組み立て位置・フィールド名・文言を既存と完全一致させる。
- **文言 drift の吸い込みをしない**: 'must be a string' vs 'must be string' の差は統合の過程で「ついでに直したくなる」が、これは仕様変更 (Frozen 契約の変更)。本 PBI では diff を残したままにし、別 PBI で明示的に扱う。
- **assertKnownKeys のメッセージ差の引数化**: probe-state / skip-reason で名詞が違うため、1 つのテンプレートに名詞を引数として渡す。validator 名で分岐させない (引数化の漏れは parity 違反になる)。
- **sqliteWireTable の frozen payload**: decodeGateway の戻り値形状 `{ id: response.id as number }` を変えない。as number の cast も含めて共有ヘルパに移す。
- **ValidVisit 専用 / ManualRecord 専用チェックの混入**: metric フィールド・assertProtocolVersion・assertHttpUrl・contentOrigin・content 空チェックは共有化しない。誤って共有化すると受理集合が変わる。

### 範囲

- 含める: 上記 5 点の統合 (record 系チェック列、totalBytes spec、yasumaroVersion の limits 化、assertKnownKeys、decodeInsertId) と parity pin の維持
- 含めない: content 型チェック文言差の是正 (Frozen 契約変更として別 PBI)、受理/拒否の意味論変更、VALIDATOR_LIMITS の既存値変更、sqlite wire schema の変更、他 validator (DashboardSqlite 系等) の再編

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (validators.test.ts / validVisitByteStats.test.ts / validators-shared-checks-parity.test.ts / archivePayloadValidation-parity.test.ts / subtypeSpec-single-interpreter.test.ts / validators-limits.test.ts ほか messaging 系)
- [ ] `npm run validate` 通過
- [ ] ドキュメント更新済み (MAX_YASUMARO_VERSION_CHARS 追加に伴う limits の言及が必要なら本 PBI に記録)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `85aaf52`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: assertKnownKeys は名詞 (probe-state / skip-reason) をパラメータ化した 4 引数形。parity テスト無変更で byte-identical を実証。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
