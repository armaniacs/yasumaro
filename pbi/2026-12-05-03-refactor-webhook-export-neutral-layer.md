# PBI: webhookExport 共有部 (settings/history/crypto) の中立層移設

## ユーザーストーリー
yasumaro の保守担当者として、webhookExport の設定・履歴・暗号化・判定ロジックが UI (dashboard) から background 層を import しない構成でほしい、なぜなら LAYERS.md の層ルール宣言と実コードの乖離が放置されると、VULN-401 と同型の「送信系ロジックの二重管理」事故が再発し、層ルールの宣言そのものの信用が失われるから。

## 優先度
- 順位 3 / 全 11 件、RICE 0.96 (Reach 3 × Impact 2 × Confidence 0.8 ÷ Effort 5)
  - Reach 3: webhookExport 機能の利用者と、dashboard・background 双方を触る開発者 (設定・履歴・判定・暗号化の全変更経路が対象)
  - Impact 2: 宣言違反の解消に加え、VULN-401 同型 (送信系ロジック二重管理起因の fail-open) の再発防止
  - Confidence 0.8: 移設先の前例 (privacyConsent、savedCollections、autoTagRules) が確立済み。Effort 5 は import 経路の波及 (step / sender / dashboard / テスト群) による
  - Effort 5
- 出所: 2026-12-05 大局的コードレビュー round4 テーマ1a (pbi/2026-12-05-00-backlog-holistic-review.md)
- 依存: 本 PBI が pbi/2026-12-05-04 (dashboard → background 依存の機械ゲート化) の前提。ゲートを先に入れると既存逸脱で CI が落ちるため、着手順は本 PBI が先

## 背景 (2026-12-05 調査)
- `dev-docs/LAYERS.md:212` は「dashboard → background の静的 import は、純粋定数・型・カタログ表に限り許容する」と宣言する。`dev-docs/LAYERS.md:210` は逆方向依存 (utils → background) を禁止する
- `src/dashboard/webhookExportSettings.ts:20-26` が background から runtime 関数 (loadWebhookExportSettings / saveWebhookExportSettings / WebhookDestinationBlockedError) を、`:31-35` が storage I/O 持ちの WebhookExportHistory クラスを静的 import しており、宣言に違反する。destinations (27-30) と payload (36) は import type のみで現行合法
- `src/dashboard/webhookExportSettings.ts:63-67` が SW sender (sendWebhookExport) を動的 import して **dashboard コンテキストで送信実行** する。`:71-75` の `isPrivate: false` は「SW privacy cache reader がこの seam で到達不能」というコメント付きで、privacy 判定が構造的にスキップされる
- `src/background/webhookExport/webhookExportSettings.ts:169` (load) と `:243` (save) のデフォルト引数 `chromeLocalWebhookExportStore()` が chrome.storage.local 直アクセス経路 (StoragePort 経由、`:65`) を dashboard 側本番動線に通す。`:20-22` が `webhookExportCrypto.ts` の `createDefaultWebhookUrlCrypto` を引き、`src/background/webhookExport/webhookExportCrypto.ts:18` が `getOrCreateEncryptionKey` を引くため、鍵解決チェーン (encryptionSession) ごと UI コンテキストに置かれている
- 過去の複製起因の脆弱性: VULN-401 (fail-open マスキング、PBI 2026-11-27-06)。sender 側の契約 (`src/background/webhookExport/webhookExportSender.ts:168`) を dashboard 側がインラインラムダで模倣した箇所 (`src/dashboard/webhookExportSettings.ts:87-94` の mirror contract warning) が残り、二重管理が生んだ事故クラスの実例
- 本質: これらのモジュールは実態は共有モジュールなのに background/ に置かれているため、UI が background を引かざるを得ない。同じ判定・設定・履歴を `src/background/pipeline/steps/webhookExportStep.ts:49-59` (呼び出しは 99 と 133)、`src/background/pipeline/savePhase.ts:34` と `:128-131` (ステップ登録)、sender (`:49-64` の import 群: payload 判定 / destinations / history / settings) が読む
- 前例: 同意状態ロジックの移設 (`dev-docs/LAYERS.md:211`、background 4 箇所・popup 2 箇所・dashboard 1 箇所が中立層 import に解消済み) と、providerCatalog 逆辺の中立テーブル反転 (`dev-docs/LAYERS.md:210`)

## ビジネス価値
- LAYERS.md 宣言と実コードの乖離が解消され、宣言の信用が回復する。これが後続の pbi/2026-12-05-04 (機械ゲート化) の前提になる
- 設定・判定・履歴・暗号化ロジックの SSOT 化により、VULN-401 同型の「複製した判定の片側だけ修正」事故クラスの再発を構造的に遠ざける
- dashboard が参照するのが中立層 (utils) になり、層の向きがコードで正しく表現される
- 測定方法: dashboard から `../background/` への静的 runtime import が 0 件であること、および移設前後で wire 形式・正規化・判定結果が同一である pin テストが全件緑であること

## BDD受け入れシナリオ

```gherkin
Scenario: dashboard から background への静的 runtime import がなくなる
  Given webhookExport の共有部が src/utils/storage/ 配下に移設されている
  When src/dashboard/webhookExportSettings.ts の import 節を走査する
  Then ../background/ への静的 runtime import は 0 件である (import type は除く)
  And 設定の読み書きは src/utils/storage/ 配下のモジュールから行われる
  And 動的 import は resend 用 Sender の 1 件のみ残り、LAYERS.md に例外的経路として記録されている

Scenario: 移設後も設定値と wire 形式は不変である
  Given storage に既存の webhook_export_settings_v1 (URL は暗号化エンベロープ) と webhook_export_history_v1 が保存されている
  When 移設後のモジュールで設定を読み込み、送信条件を保存する
  Then storage のキー名・JSON 形式・暗号化エンベロープ (AAD 束縛含む) は移設前と同一である
  And 読み込み結果 (正規化後の設定値) も移設前と同一である

Scenario: Sender は background に残り、SW の送信経路は変わらない
  Given webhookExport ステップが記録パイプラインに登録されている
  When 記録実行時に webhook 送信が走る
  Then Sender は background 配下から呼ばれ、宛先判定 (judgeWebhookDestination) とマスキングの fail-closed 契約は移設前と同一である
```

## 受け入れ基準
- [ ] webhookExport の正規化・判定・StoragePort 経由 I/O (settings / destinations / history / crypto / payload) が `src/utils/storage/` 配下に移設され、ファイル先頭に前例 (savedCollections.ts / autoTagRules.ts) と同形式の `@layer` コメントがある
- [ ] 移設先モジュールは background を import しない (runtime / type ともに。`dev-docs/LAYERS.md:210` の逆方向依存禁止)
- [ ] `src/background/webhookExport/` には Sender のみが残る
- [ ] `src/dashboard/webhookExportSettings.ts` の `../background/` 静的 runtime import が 0 件 (type も移設先から取る)
- [ ] 実行時挙動不変の pin: storage キー名 (webhook_export_settings_v1 / webhook_export_history_v1)、保存 JSON 形式、正規化結果、宛先判定結果、暗号化エンベロープと AAD (WEBHOOK_EXPORT_URL_FIELD) が移設前と同一
- [ ] webhookExportHistory の chrome.storage.local 直アクセスが StoragePort 委譲に置き換わり、`eslint.config.js:196-199` の no-raw-storage 許可エントリが削除される
- [ ] `src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts:246-253` の file 宣言が移設後パスに更新される
- [ ] 関連テスト 6 ファイル (src/background/webhookExport/__tests__/ のうち sender 以外) の移設と import 更新、dashboard seam テストの緑
- [ ] `dev-docs/LAYERS.md` の中立層リストと依存ルール節に移設後の配置と resend 動的 import の例外を反映
- [ ] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

E2E テストは原則なし (前例 PBI 2026-12-03-01 と同じく、統合テスト + 単体テストで代替する)。本 PBI は配置変更が主題で、実行時挙動は pin テストで凍結するため E2E で確認すべき振る舞い変化が存在しない。

### 統合テスト
- step → (settings / history / sender) の読み出し経路が移設後も動くこと (webhookExportStep.test.ts の import 更新と緑維持)
- dashboard seam テスト (webhookExportSettings-seam.test.ts): 設定フォームの保存 (encrypt ラウンドトリップ含む)、履歴の textContent-only レンダリング、resend seams
- layer pin: src/dashboard 配下から `../background/` への静的 runtime import が 0 件 (pbi/2026-12-05-04 の先行簡易版として置ける)

### 単体テスト
- settings: parseStored / normalizeStoredShape の正規化、fail-closed (壊れた JSON と decrypt 失敗で disabled デフォルト)、grandfather 判定
- destinations: judgeWebhookDestination (permitted / non-https / allowlist 外)、grandfathered
- history: normalize、行数上限、append / prune
- payload: buildWebhookExportPayload / isWebhookUrlAllowed / matchesWebhookExportCondition / webhookUrlOrigin
- crypto: AAD 束縛 (WEBHOOK_EXPORT_URL_FIELD)、decrypt 失敗の fail-closed
- history の StoragePort 委譲化: 既存テスト (webhookExportHistory.test.ts) の期待値を移設後も維持し、wire 形式 (単一 JSON 文字列) を pin

## 実装アプローチ
- **Outside-In**: 「dashboard から background への静的 runtime import が 0 件」の検出テストを先に Red で置き、移設で Green にする
- **Red-Green-Refactor**: 移設は git mv ベースで中身の改変を最小化する (wire 不変 pin が守る)。history の StoragePort 委譲化は移設が緑になった後の別コミットに分ける

## 見積もり
5 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: pbi/2026-12-05-04 が本 PBI の完了を前提とする (逆順禁止)
- テスタビリティ: 移設対象は正規化・判定の純関数群と store seam。InMemoryStoragePort / StoragePort で単体テスト可能
- 非機能要件: 権限・CSP 変更なし。外部通信の追加なし。storage キー不変のためマイグレーション不要

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点のもの)
```bash
sed -n '212p' dev-docs/LAYERS.md                      # dashboard → background 静的 import の許容範囲
sed -n '210p' dev-docs/LAYERS.md                      # utils → background 禁止
sed -n '20,36p' src/dashboard/webhookExportSettings.ts  # 移設対象の静的 import (26: settings, 30: destinations 型, 35: history, 36: payload 型)
sed -n '63,75p' src/dashboard/webhookExportSettings.ts  # resend 動的 import (65-66) と isPrivate: false (75)
sed -n '62,70p' src/background/webhookExport/webhookExportSettings.ts   # chromeLocalWebhookExportStore (65: StoragePort 委譲)
sed -n '167,170p' src/background/webhookExport/webhookExportSettings.ts # loadWebhookExportSettings (デフォルト引数 169)
sed -n '241,244p' src/background/webhookExport/webhookExportSettings.ts # saveWebhookExportSettings (デフォルト引数 243)
sed -n '16,32p' src/background/webhookExport/webhookExportCrypto.ts     # getOrCreateEncryptionKey (18) と既定 keyProvider (30-31)
sed -n '49,64p' src/background/webhookExport/webhookExportSender.ts     # sender が読む同じ判定・設定 (payload / destinations / history / settings)
sed -n '49,59p' src/background/pipeline/steps/webhookExportStep.ts      # step の import (settings / history / sender)
grep -n "webhookExport" src/background/pipeline/savePhase.ts            # savePhase のステップ登録 (34, 128-131)
sed -n '54,60p' src/background/webhookExport/webhookExportHistory.ts    # history の chrome.storage.local 直アクセス
sed -n '194,200p' eslint.config.js                                      # no-raw-storage 許可エントリ (history, 196-199)
sed -n '244,254p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts  # 移設時に更新する file 宣言 (246-253)
grep -rn "webhookExport/webhookExport" src --include="*.ts" | grep -v "src/background/webhookExport/"  # import 経路の網羅確認 (実装時点で再実行)
head -20 src/utils/storage/savedCollections.ts                          # 移設先の前例 (@layer コメント形式)
head -20 src/utils/storage/autoTagRules.ts                              # 同上 (判定ロジックの中立層前例)
```

### 実装手順
1. Red: src/dashboard 配下から `../background/` への静的 runtime import を検出する pin テスト (または pbi/2026-12-05-04 の先行簡易版) を追加し、現状 1 件 (webhookExportSettings.ts の runtime import) で失敗させる
2. git mv で webhookExportSettings / webhookExportDestinations / webhookExportHistory / webhookExportCrypto / webhookExportPayload の 5 モジュールを `src/utils/storage/` 直下へ移設する (前例どおりのフラット配置。接頭辞 webhookExport* で同一クラスターと分かる)。移設先の相対 import はすべて utils 配下で完結する (crypto → utils/storage/encryptionSession と utils/crypto、settings → storagePort、destinations → string.js、payload と history は依存なし)。移設先から background を import しないことを grep で確認
3. background 側の残存モジュールの import を新パスへ更新する: webhookExportSender.ts (sender は background に残す)、pipeline/steps/webhookExportStep.ts、pipeline/savePhase.ts
4. src/dashboard/webhookExportSettings.ts の import を utils/storage へ変更する (destinations / payload は型も移設先から取る)。sender の動的 import (`:65`) は現状維持 (範囲セクション参照)
5. webhookExportHistory の store を StoragePort 委譲に置き換える (chromeLocalWebhookExportStore と同形: `port.get(key)` → 文字列抽出)。eslint.config.js:196-199 の no-raw-storage 許可エントリを削除する
6. テストの移設と更新: src/background/webhookExport/__tests__/ のうち sender 以外 (destinations / history / mask fail-closed / payload / settings) を src/utils/storage/__tests__/ へ移設し import を更新。sender のテストは background 側に残す。raw-owned-keys-audit-pin.test.ts:246-253 の file 宣言を新パスへ更新
7. 各モジュールの先頭に `@layer` コメントを付ける (前例と同形式)
8. dev-docs/LAYERS.md: 中立層リストに移設モジュールを追加し、依存ルール節 (212 行付近) に resend 動的 import の例外経路を記録する
9. `npm run validate` 全緑 (手順 1 の pin も緑化)

### 落とし穴
- **逆方向依存の混入**: 移設先から background を import しない (type も含む)。webhookExportSettings が payload の型 (WebhookExportCondition) を使うため payload も一緒に移す。1 ファイルだけ先に動かすと utils → background の type 辺が残る
- **import パス変更の波及**: step / sender / savePhase / dashboard / テスト 6+2 ファイル / raw-owned-keys-audit-pin。上の grep コマンドを着手時に再実行し、実装時点の経路全件を網羅する (2026-12-05 の一覧は漏れの下限)
- **import type と runtime import の区別**: 現行で dashboard の destinations (27-30) と payload (36) は type のみで合法。この区別を守るのではなく、型も移設先から export して background への type 辺自体をなくす (移設先の utils → background 禁止は type も対象)
- **wire 形式の凍結**: キー名・JSON 形式・AAD (WEBHOOK_EXPORT_URL_FIELD) を pin で凍結する。history の StoragePort 委譲は `chrome.storage.local.get(key)` → `port.get(key)` の読み替えで同一結果になる (settings の前例どおり)。挙動を変えると pin が落ちる
- **no-raw-storage の趣旨**: history を raw のまま utils/storage に移すと seam 内通過で lint は通るが、SettingsRepository SSOT の規約趣旨から外れる。settings と同形の store 委譲にする
- **resend の動的 import が残る**: dashboard → background の runtime エッジが動的 1 件残るのは本 PBI の仕様 (範囲参照)。これは pbi/2026-12-05-04 の許可リストに載る前提。ここで「ついでに」送信を SW 実行へ寄せない (Effort 5 を超え、送信挙動の pin が壊れる)
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: settings / destinations / history / crypto / payload の移設、history の StoragePort 委譲、import 経路の全更新、no-raw-storage 許可エントリの削除、pin・audit pin の更新、LAYERS.md 更新
- 含めない: resend の送信コンテキスト変更 (dashboard 実行 → SW 実行への寄せ)。将来候補の第二案として、遅延解決をメッセージ経由に寄せる auditLogGateway 前例 (`src/messaging/auditLogGateway.ts:26-30` の loadSharedClient パターン) を CHANGELOG か LAYERS.md の将来課題に記載する。privacy 判定の resend での欠落 (isPrivate: false) も本 PBI では触らない (現行コメントの意図を pin で凍結する)。manifest / 権限・storage キー・wire 形式の変更、UI の見た目変更

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする (E2E は PBI 許容のとおり統合 + 単体で代替)
- [ ] カバレッジ: 移設モジュールの既存カバレッジが低下しない (テストは移設で行数を維持)
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: LAYERS.md (中立層リスト・依存ルール節・将来課題)、CHANGELOG、check-docs-chars 緑
- [ ] npm run validate 緑

## 実装記録 (2026-12-05)

### 変更ファイル一覧

新規:
- `src/dashboard/__tests__/dashboard-background-import-pin.test.ts` ― 手順 1 の layer pin (Red → Green)。src/dashboard 配下 (production .ts のみ) から `background/` への静的 runtime import (`import ... from` と `export ... from`、`from` 節がない動的 `import()` は原理的に対象外) を走査し、宣言済み前例 (providerCatalog / aiModelKey / aiTestProgressNotifier のカタログ族) のみ明示許可リストで許容。webhookExport は許可リストに載らず、移設後は違反 0

移設 (git mv、内容の改変は import パスと `@layer` コメント、history の store 委譲のみ):
- `src/background/webhookExport/webhookExportSettings.ts` → `src/utils/storage/webhookExportSettings.ts`
- `src/background/webhookExport/webhookExportDestinations.ts` → `src/utils/storage/webhookExportDestinations.ts`
- `src/background/webhookExport/webhookExportHistory.ts` → `src/utils/storage/webhookExportHistory.ts` (追加で store を StoragePort 委譲に置換、下記)
- `src/background/webhookExport/webhookExportCrypto.ts` → `src/utils/storage/webhookExportCrypto.ts`
- `src/background/webhookExport/webhookExportPayload.ts` → `src/utils/storage/webhookExportPayload.ts`
- `__tests__/webhookExportSettings.test.ts` / `webhookExportDestinations.test.ts` / `webhookExportHistory.test.ts` / `webhookExportMaskFailClosed.test.ts` / `webhookExportPayload.test.ts` → `src/utils/storage/__tests__/` へ同様に移設

変更 (移設に伴う import 経路・登録の更新のみ、ロジック無変更):
- `src/background/webhookExport/webhookExportSender.ts` ― 移設先 4 モジュールと再エクスポートの import を新パスへ。送信実行は background 側に残存
- `src/background/webhookExport/__tests__/webhookExportSender.test.ts` ― import を新パスへ (sender テストは background 側に残す)
- `src/background/pipeline/steps/webhookExportStep.ts` とそのテスト ― settings / history を `src/utils/storage/` から import (sender は従来どおり background)
- `src/dashboard/webhookExportSettings.ts` ― 静的 import (runtime / type とも) を `src/utils/storage/` へ変更。`defaultResend` 内の history 動的 import は静的 import に置換し、background への動的 import は resend 用 Sender の 1 件のみに縮小
- `src/dashboard/__tests__/webhookExportSettings-seam.test.ts` ― import を新パスへ
- `eslint.config.js` ― no-raw-storage 許可エントリ `src/background/webhookExport/webhookExportHistory.ts` を削除 (history が StoragePort 委譲になり raw 直アクセスが消えたため)
- `.oxlintrc.json` ― gen-oxlintrc 再生成により上記削除を反映
- `eslint/rules/utils-layer-boundary.mjs` ― 移設 5 モジュールを `LAYER1_FILES` に追加
- `src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts` ― KEY_PARAMETERIZED_HELPERS の 2 file 宣言を新パスへ (履歴・設定とも store seam の key パラメータは port 委譲後も静的解決不能のため宣言維持)
- `dev-docs/LAYERS.md` ― Layer 1 リストに 5 モジュールを追記、依存ルール節に移設と resend 動的 import の例外経路 (auditLogGateway `loadSharedClient` パターン適用候補の将来課題への言及付き) を記録
- `dev-docs/SECURITY_REVIEW_GUIDE.md` ― webhook gate の参照パスを新配置へ更新
- `CHANGELOG.md` ― Unreleased のリファクタリング節に追記

削除: なし (`src/background/webhookExport/` には Sender とそのテストのみ残存)

### 移設内容の要点

- 移設先 5 モジュールの先頭に前例 (savedCollections.ts / autoTagRules.ts) と同形式の `// @layer 1` コメントを付与。移設先から background への import は runtime / type ともに 0 (grep で確認)
- `webhookExportHistory.ts` の `chromeLocalWebhookExportHistoryStore` を `chromeLocalWebhookExportStore` (settings) と同形の StoragePort 委譲に置換: `chrome.storage.local.get(key)` → `port.get(key)` の読み替えで、キー名・単一 JSON 文字列という wire 形式は不変
- dashboard → background の runtime エッジは `defaultResend` の Sender 動的 import 1 件のみ (範囲セクションのとおり送信コンテキストは変更しない)。`isPrivate: false` のコメントと挙動も現状維持

### テスト結果

- 対象テスト 12 ファイル 146 テスト全緑: 移設 5 テスト + sender テスト + step テスト + dashboard seam テスト + 新規 layer pin + raw-owned-keys-audit-pin + savePhase / RecordingPipeline-offline-policy
- `src/utils/storage/__tests__/` 全体: 85 ファイル 794 テスト全緑
- `npm run type-check` (tsc --noEmit): 緑
- oxlint (`.oxlintrc.json` 再生成後、変更ファイル限定): 0 件
- `npm run lint:layers-docs`: 同期 (101 rule entries)
- `node scripts/check-docs-chars.mjs --list`: 違反 0
- `npm run validate` 全体は本タスクでは実施せず (統合側が走らせる)
- E2E (`testDir/e2e/webhook-egress.spec.ts`) は UI セレクタ・wire 不変のため変更不要

### 送信挙動・wire 形式を凍結した pin (全て緑)

- `webhookExportDestinations.test.ts` 「narrowed 集合は loopback 16 パターン」「宣言 manifest から意図的に乖離し、loopback 部分集合」「保存/送信が同一判定源を共有する pin」― 許可リスト 16 パターンと判定結果の全 URL クラス一致を凍結
- `webhookExportSettings.test.ts` 「persists under the owned key and reloads the normalized shape」「loads the disabled default on corrupt JSON」「returns the disabled default when the URL envelope no longer decrypts」「leaves no plaintext URL in the storage dump after save」「migrates a legacy plaintext record」+ save-time preflight 6 件 ― キー名 (`webhook_export_settings_v1`)、単一 JSON 文字列、暗号化エンベロープ (AES-GCM + AAD `webhook_export_url`)、正規化・grandfather 判定を凍結
- `webhookExportHistory.test.ts` ― `webhook_export_history_v1`、行数上限 50、newest-first 追加、単一 JSON 文字列 wire、冪等キー導出 (FNV-1a) を凍結。StoragePort 委譲後も期待値無変更で緑
- `webhookExportCrypto.test.ts` は本 PBI 前から存在しないが、AAD 束縛は上記 settings テスト (暗号化ラウンドトリップと改ざん検知) が実運用上 pin
- `webhookExportPayload.test.ts` ― ペイロード構築 (最小フィールド) と https フェイルクローズ判定を凍結
- `webhookExportMaskFailClosed.test.ts` / `webhookExportSender.test.ts` ― マスキング fail-closed (VULN-401 契約) と送信経路 (gates before network、private exclusion、重複抑制、resend) を凍結
- `webhookExportStep.test.ts` / `webhookExportSettings-seam.test.ts` ― step → (settings / history / sender) の読み出し経路と dashboard seam (設定保存、履歴 textContent-only レンダリング、resend seams) を凍結

### 実装手順からの逸脱

- 手順 1 の pin は「現状 1 件で失敗」を想定していたが、全 dashboard 走査では providerCatalog カタログ族など LAYERS.md 宣言済み前例の静的 import が複数検出された (本 PBI スコープ外)。前例 3 spec を明示許可リストに載せ、webhookExport 経路のみ Red (違反 2 件: settings / history) から Green にする構成とした。厳密な per-file ゲートは pbi/2026-12-05-04 が担う
- dashboard `defaultResend` 内の history 動的 import は、移設により background を参照しなくなるため静的 import に置換した (「動的 import は resend 用 Sender の 1 件のみ」という BDD シナリオの充足に必要)。Sender の動的 import は現状維持
- PBI 明記外の付随更新: `.oxlintrc.json` 再生成、`dev-docs/SECURITY_REVIEW_GUIDE.md` のパス参照更新、`CHANGELOG.md` 追記 (いずれも DoD のドキュメント更新・lint 整合に必要)
