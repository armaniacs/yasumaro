# src/utils/ Layer Architecture

`src/utils/` 配下の層構造を形式化し、新規ファイル配置時の判断と循環依存の保護を目的とする。

## Layer 定義

| Layer | 名称 | 依存可 | 説明 |
|-------|------|--------|------|
| **0** | Foundation | なし (pure) | 外部 `src/utils/` に依存しない純粋関数・型・定数。chrome API への依存も持たない |
| **1** | Infrastructure | Layer 0 のみ | `chrome.storage` や永続化を伴う infrastructure。Layer 0 のみ import 可 |
| **1-循環** | Infrastructure (循環あり・例外) | Layer 0 + 相互 | 業務ルール上相互参照が不可避で `await import()` で循環を回避している例外。ADR に記録 |
| **2** | High-level Utilities | Layer 0/1 | アプリケーションロジック。content 抽出・AIクレンジング等の高レベル処理 |
| **Barrel** | Re-export | Layer 0/1/2 を再エクスポート | 後方互換のための再エクスポート層。新規コードは直接 import を推奨 |

## ファイル分類

### Layer 0 ― Foundation (依存なし)

```
src/utils/errorUtils.ts
src/utils/objectUtils.ts
src/utils/string.ts
src/utils/htmlEscape.ts
src/utils/urlUtils.ts
src/utils/wildcardToRegex.ts
src/utils/pathSanitizer.ts
src/utils/cssUtils.ts
src/utils/crypto/primitives.ts
src/utils/crypto/envelope.ts
src/utils/crypto/types.ts
src/utils/crypto/cryptoParams.ts
src/utils/logger/types.ts
src/utils/logger/buffer.ts
src/utils/commonTypes.ts
src/utils/svgNamespace.ts
src/utils/types.ts
src/utils/urlEntry.ts
src/utils/luhn.ts
src/utils/urlHash.ts
src/utils/backoff.ts
src/utils/httpFailureMessages.ts
src/utils/summaryFallback.ts
src/utils/logImportContract.ts ― import行契約の単一実装 (PBI 2026-11-26-09)。messaging と dashboard が同一関数を参照
src/utils/degradedSummary.ts ― コストawareカスケードの縮退要約生成（PBI 2026-10-23-03）。純粋フォーマッタとして Layer 0
src/utils/failureTaxonomy.ts
src/utils/vfsCapabilities.ts
src/utils/failureTaxonomy.ts
src/utils/vfsCapabilities.ts
src/utils/storage/apiKeyTransition.ts
src/utils/storage/apiKeyFields.ts
src/utils/storage/encryptOnExportPolicy.ts ― エクスポート時暗号化の fail-closed 述語（PBI 2026-12-18-01）。表示と実行が同じ判定を通る
src/utils/visitThresholds.ts
src/utils/limits.ts
src/utils/loopbackPorts.ts
src/utils/recordingGateTable.ts
src/utils/listSources.ts
src/utils/cleansingBadge.ts
src/utils/registrableDomain.ts
src/utils/domClear.ts ― Element クリアの共有 seam（popup から re-export、dashboard も直接利用。document/chrome 非依存の純関数）
src/utils/scopeHash.ts ― confirm token の scope SHA-256 計算（chrome 非依存の純関数。background と messaging が共有、PBI 2026-10-09-16）
src/utils/crossContextLock.ts ― クロスコンテキスト共有状態初期化の Web Locks ラッパー（chrome 非依存・lock manager 注入可、PBI 2026-12-19）
```

注記:
- `vfsCapabilities.ts` は OPFS 能力判定の純 core。globalThis を読む部分は
  `probeOpfsGlobals(scope: unknown)` としてスコープを受け取る形にし、
  offscreen / dashboard / テストのいずれも同じ判定を共有できる。
- `storage/` 配下で Layer 0 なのは `apiKeyTransition.ts`（KEK 切替の純粋判定コア。
  chrome・storage・crypto provider を import せず、復号は注入する）と
  `apiKeyFields.ts`（canonical 一覧。依存なしが設計）と
  `encryptOnExportPolicy.ts`（エクスポート時暗号化の fail-closed 述語。判定だけを持ち、
  保存値の読み取りは呼び出し側に残す）の3本だけ。
  storage I/O を持つ層は Layer 1（`storage/types.ts` 等）に置く。


`logger/` の一部は `piiSanitizer` に依存するが、これは Layer 0 内の相互依存として許容する。
ただし `logger/sanitize.ts` は Layer 2 の `piiSanitizer` を静的に import するため Layer 2 に分類する
（PBI 2026-09-17-05 で機械検査の対象外から除外し、Layer 0 リストから移動）。
`crypto/hmacKeyStore.ts` は `chrome.storage` への副作用を持つため Layer 1 に分類する
（旧分類 Layer 0 は誤り。PBI 2026-09-17-05 で訂正）。

### Layer 1 ― Infrastructure (Layer 0 のみ依存)

```
src/utils/storage/types.ts
src/utils/storage/defaults.ts
src/utils/storage/aiDomainPolicy.ts ― ドメイン別AI送信政策の正規化と判定。defaults.ts の外に置く（defaults → domainUtils → SettingsRepository → settingsMigration → defaults の循環を避けるため、PBI 2026-10-23-01）
src/utils/storage/savedCollections.ts ― 保存済みコレクションの正規化。検証はここに置き、設定パイプラインが repository 鎖を引かないようにする（PBI 2026-10-23-06）
src/utils/storage/autoTagRules.ts ― 自動タグ規則の正規化と照合。記録パイプラインが repository 鎖を引かずに照合できるようにする（PBI 2026-10-23-06）
src/utils/storage/settingsClassification.ts ― 設定キー分類 (additive / sensitive / device-local / 非復元) の SSOT。REQUIRED_EXPORT_KEYS を派生し、設定 export 検査と暗号化バックアップ復元の分類を 1 箇所で共有する（PBI 2026-12-05-06）
src/utils/storage/webhookExportPayload.ts ― webhookExport ペイロード構築と転送条件判定。background 配下から移設した共有部（PBI 2026-12-05-03）
src/utils/storage/webhookExportDestinations.ts ― webhook 宛先許可リストと保存/送信が共有する唯一の判定源。同移設（PBI 2026-12-05-03）
src/utils/storage/webhookExportCrypto.ts ― webhook URL の暗号化エンベロープ（AAD 束縛）。同移設（PBI 2026-12-05-03）
src/utils/storage/webhookExportSettings.ts ― webhook 転送条件設定の正規化と StoragePort 経由 I/O。同移設（PBI 2026-12-05-03）
src/utils/storage/webhookExportHistory.ts ― 送信履歴と冪等キー。同移設、履歴 I/O は StoragePort 委譲（PBI 2026-12-05-03）
src/utils/storage/encryptionSession.ts
src/utils/storage/encryptionSessionCore.ts ― 暗号セッション核: 鍵キャッシュ状態 + getOrCreateEncryptionKey + lock 状態操作 + withPreservedSessionCache（PBI 2026-11-28-04 の 3 責務分割で新設、facade は encryptionSession.ts）
src/utils/storage/masterPasswordLifecycle.ts ― マスターパスワードの set/unlock/change/remove/忘れ復旧（PBI 2026-11-28-04 で encryptionSession.ts から移設、Core を一方向 import）
src/utils/storage/anonymousSecretEnvelope.ts ― 匿名 secret envelope（PBI 2026-11-28-04 で移設）
src/utils/storage/exportHmacSecret.ts ― export HMAC 署名 secret とキャッシュ（anonymousSecretEnvelope から分離）
src/utils/storage/sessionStoragePort.ts ― chrome.storage.session の注入可能な port と in-memory 実装
src/utils/storage/apiKeyReencryption.ts ― API キー KEK 再暗号化手続き。クラスタ内依存なし（鍵は resolveKeys で受ける）
src/utils/storage/SettingsRepository.ts ― 旧 settingsStore.ts の後継。trustDb 系との循環は dynamic import で回避（Layer 1-循環の後継関係）
src/utils/storage/settingsMigrationState.ts ― 設定マイグレーションの状態核: SETTINGS_MIGRATED_KEY、段階型、blob 権威判定、マイグレーション対象キー判定（PBI 2026-12-03-10 の 4 責務分割で新設、純粋でI/Oを持たない）
src/utils/storage/settingsMigrationRunner.ts ― 設定マイグレーションの実行系: blob 統合マイグレーション、バックアップ復元、期限切れバックアップ掃除（PBI 2026-12-03-10 で移設）
src/utils/storage/apiKeyMigration.ts ― API キーフィールドのマイグレーションと legacy 100k フォールバック、ApplyMigrationsOptions 契約（PBI 2026-12-03-10 で移設）
src/utils/storage/providerLoopbackMigration.ts ― loopback プロバイダの origin 確認マイグレーション（PBI 2026-12-03-10 で移設）
src/utils/storage/settingsMigration.ts ― 上記 4 モジュールの名前付き再輸出 facade（既存 import 経路を維持、PBI 2026-12-03-10）
src/utils/storage/savedUrlRepository.ts
src/utils/storage/domainFilterCache.ts
src/utils/storage/privacyConsent.ts ― 同意状態ロジック。background/popup/dashboard から直接 import する中立配置
src/utils/storage/quota.ts
src/utils/storage/storageMaintenance.ts
src/utils/storage/settingsSnapshot.ts ― 復号なし設定スナップショット。content scripts 用の読み専用経路
src/utils/storage/rotationLock.ts ― KEK 回転のクロスコンテキスト排他(Web Locks)
src/utils/storage/storageTransaction.ts ― withOptimisticLock 等（旧 optimisticLock.ts の後継）
src/utils/Mutex.ts
src/utils/rateLimiter.ts
src/utils/trustDb/domainValidation.ts
src/utils/trustDb/managedStringList.ts
src/utils/trustDb/TrustDbAdmin.ts
src/utils/ui/confirmDialog.ts
src/utils/copyMarkdownButton.ts
src/utils/pendingRowRenderer.ts
src/utils/pendingRowActions.ts
src/utils/storage/trancoConsent.ts
src/utils/storage/providerAllowlist.ts
src/utils/storage/providerDefaultBaseUrls.ts
src/utils/storage/providerCatalogData.ts ― プロバイダ catalog の純粋部（行・派生・lookup・view メタデータ）。background/ai/providerCatalog.ts から移設し、戦略構築は背景に残す（PBI 2026-12-06-03）。UI はここから読む
src/utils/storage/aiModelKey.ts ― provider→設定キー解決。catalog 中立化により低層へ帰還（PBI 2026-09-21-06 の背景移設理由が解消。PBI 2026-12-06-03）
src/utils/storage/storagePort.ts
src/utils/storage/structuredCloneBoundary.ts
src/utils/crypto/hmacKeyStore.ts ― chrome.storage への副作用を持つため Layer 0 から移動（PBI 2026-09-17-05）
src/utils/masterPassword.ts ― chrome.storage への副作用を持つ Infrastructure として Layer 1 に分類（PBI 2026-09-17-05）
src/utils/i18nPlural.ts ― chrome.i18n を参照するため Layer 0 から移動（PBI 2026-09-17-05）
src/utils/exportDownload.ts ― エクスポート補助: pad-start タイムスタンプファイル名生成と Blob anchor click ダウンロード。settingsExportImport.ts から切り出し（PBI 2026-12-03-14）
```

旧 `settingsStore.ts`・旧 `optimisticLock.ts` は削除済み（後継は上記の通り）。旧分類表に残っていた
`src/utils/buffer.ts` は存在しないファイルのため削除（`logger/buffer.ts` は Layer 0 として存続）。

### Layer 1-循環 ― Infrastructure (循環あり・例外)

旧 `settingsStore.ts` ⇔ 旧 `trustDb.ts` は分割済み。現行の後継関係（PBI 2026-09-17-05 で確認）:

```
src/utils/trustDb/TrustDbKernel.ts → src/utils/storage/SettingsRepository.ts (dynamic のみ)
  - TrustDbKernel: settingsReader の getAll/setAll が await import() で遅延参照
  - 回避手法: await import() による遅延 import。ESM モジュールキャッシュで2回目以降即時解決
  - 詳細は ADR 2026-08-20-utils-layer-circular-dependency を参照（旧ファイル名時代の記録）

src/utils/storage/storageMaintenance.ts → src/background/sqlite/offscreenGateway.js (dynamic)
  - SqliteClient を await import() で遅延参照し、utils → background の静的逆辺を回避
```

これらは削除不可。将来のリファクタで「なぜこんな複雑な import？」と除去しないこと。
循環例外ファイル群は現状ルールの検査対象外（未分類）のため、dynamic → static 化の検出は
レビュー＋下記「機械検査」節の grep 例で行う。分類済みファイルへの新規の上位層 static import
は `local/utils-layer-boundary` が検出する。

#### 解決済み: utils → background 逆辺（auditLog）

`src/utils/auditLog.ts` は共有 SQLite クライアントへ書き込むため utils → background の
逆辺を持っていた。実装は `src/messaging/auditLogGateway.ts`
（`pendingRecordGateway` / `regenerateSummaryGateway` と同じ gateway 群）へ移り、
utils 側は再 export シムだけになった。シムが指すのは sibling 層 `src/messaging/` で、
本表の禁止対象（background / popup / dashboard / content / offscreen）には含まれない。
`utils/auditLog.ts` に残る specifier はシム 1 本のみで background を含まない。

残る逆辺は `storageMaintenance.ts` の 1 件だけになり、`local/utils-layer-boundary` の
`utilsReverseEdge` が機械的に検出する（下記「機械検査」節）。

#### 解決済み: messaging → background 逆辺（wire 層の中立化）

`src/messaging/` は中立 wire 層であり、background への runtime import は禁止
（意図的な動的 import は例外）。`eslint.config.js` の
`src/messaging/**/*.ts` ブロック（`@typescript-eslint/no-restricted-imports`、
`allowTypeImports: true`）と `src/messaging/__tests__/layer-boundary.test.ts` が
機械的に検査する。メッセージ種別の runtime 定数は `src/messaging/messageTypeRegistry.ts`、
DASHBOARD_SQLITE の wire 契約は `src/messaging/dashboardSqliteProtocol.ts`、
ExtensionMessage union と全メッセージ型は `src/messaging/messageEnvelope.ts` に配置し、
`src/background/messageTypes.ts` は type-only re-export シムである
（PBI 2026-12-06-02。それまで messageTypes.js シムに許されていた 4 件の
type import も messageEnvelope.js 直参照に付け替え、pin は background 参照
0 件検査に強化した）。

`import type` も例外ではない。かつて許されていた messageTypes.js シムへの
4 件は消滅した。かつて
`dashboardGateway.ts` が offscreenGateway から `SqliteResult` を type import して
いた実体参照は、wire 結果語彙（`SqliteResult` / `CallResult`）の home を
`src/messaging/sqliteResults.ts` へ移設したことで消滅した（PBI 2026-12-05-09）。
offscreenGateway と dashboardGateway はいずれも sqliteResults から re-export する。

#### dashboard-hop triple の単一 owner（PBI 2026-12-06-05）

DASHBOARD_SQLITE op の dashboard-hop 記述（subtype / defaultError / serviceDecode /
retry / timeoutMs）は `src/messaging/dashboardHop.ts` の `DashboardHopSpec` と
`dashboardHopFor(op)` に集約する。service runner
（`src/dashboard/dashboardSqliteService.ts`）と contract-derived test fake は
この解決を共有し、独自に再スペルしない。archive 行の backend 固有部
（backendMethod / backendArgs / project）と SW-hop の decode 使用には触れない。
`serviceDecode` は loose な wire 形状のみ扱い、background / dashboard /
offscreen への import（runtime・type とも）を持たない。精密な per-op 型は
dashboard 層が `unknown` からの narrowing で持つ。retry 値は row が唯一の
owner で、呼び出し側 flag の再導入は
`src/messaging/__tests__/dashboardCallerFlags-freeze.test.ts` が落とす。

### Layer 2 ― High-level Utilities (Layer 0/1 依存)

```
src/utils/pageContentPipeline.ts
src/utils/aiSummaryCleaner/
src/utils/sentenceExtractor.ts
src/utils/promptSanitizer.ts
src/utils/piiSanitizer.ts
src/utils/markdownFormatter.ts
src/utils/obsidianConfigValidator.ts
src/utils/fetch.ts  ― ssrfGuard.ts への委譲あり
src/utils/ssrfGuard.ts
src/utils/cspValidator.ts
src/utils/trustDb/  ― 上記循環を除き Layer 0/1 のみに依存するモジュール群
src/utils/ublockParser/
src/utils/ublockMatcher.ts
src/utils/domainUtils.ts ― Layer 2 の ublockMatcher を静的に import するため Layer 2 に分類（PBI 2026-09-17-05）
src/utils/logger/sanitize.ts ― Layer 2 の piiSanitizer を静的に import するため Layer 2 に分類（PBI 2026-09-17-05）
src/utils/promptSafety.ts
src/utils/trustDb/TrustLookup.ts
src/utils/trustDb/TrustDecision.ts
src/utils/tagCooccurrence.ts ― tag 共起計算（dashboard 配下から移設、PBI 2026-09-22-02）
src/utils/tagCooccurrenceHybrid.ts ― tag 共起 WASM ハイブリッド（dashboard 配下から移設、PBI 2026-09-22-02）
```

### Barrel ― Re-export (retired)

```
src/utils/crypto/index.ts ― crypto/* からの再エクスポート
```

新規コードは barrel 経由ではなく各モジュールから直接 import すること。`storage.ts`・`logger.ts` の barrel は削除済み（下記「将来の移行計画」）。

## 依存ルール

```
Layer 0 → 依存不可 (pure)
Layer 1 → Layer 0 のみ import 可
Layer 1-循環 → Layer 0 + 相互の dynamic import のみ許容
Layer 2 → Layer 0/1 import 可
Barrel → Layer 0/1/2 を再エクスポートのみ
逆方向依存 (utils → background) は禁止（PBI 2026-09-05-01 で cspValidator/urlWhitelist の providerCatalog 逆辺を解消し、`src/utils/storage/providerAllowlist.ts` の中立テーブルに反転済み。PBI 2026-12-05-03 で webhookExport の共有部 (settings / destinations / history / crypto / payload) も `src/utils/storage/` へ移設済み。移設先から background への import は runtime / type ともにない）。
対称形の逆転（background → popup 等の UI 層への上向き依存）も禁止。同意状態ロジックは `src/popup/privacyConsent.ts` から `src/utils/storage/privacyConsent.ts` に移動し、background 4箇所・popup 2箇所・dashboard 1箇所が中立層を直接 import する形に解消済み（2026-08-20-utils-layer-circular-dependency の循環とは別件）。
dashboard → background の runtime import は、静的は純粋定数・型・カタログ表に限り許容し、動的 (`import('...')`) と side-effect (`import '...'`) は本節に記録済みの例外的経路のみ許容する（静的の既存前例: aiTestProgressNotifier。かつて前例に数えられた providerCatalog / aiModelKey は PBI 2026-12-06-03 で中立 `src/utils/storage/` へ移設され、現行の background 静的辺は aiTestProgressNotifier のみ。かつて前例に数えられた CURRENT_PROTOCOL_VERSION は wire 語彙の中立層移設で `src/messaging/protocol.js` 参照になり、現行の background 辺は存在しない。PBI 2026-09-24-09 の dashboard → utils/summaryFallback.ts 直接 import も静的許容に該当）。webhookExport の送信実行 (Sender) のみ `src/background/webhookExport/webhookExportSender.ts` に残り、dashboard の resend 経路 (`src/dashboard/webhookExportSettings.ts` の `defaultResend`) が動的 import する。この動的 1 件と gist / offscreenGateway / aiServiceFactory の既存動的 3 辺は dashboard → background の例外的経路で、resend の送信コンテキストを SW 実行へ寄せる将来課題 (auditLogGateway の `loadSharedClient` 遅延解決パターン適用候補、`src/messaging/auditLogGateway.ts` 参照) および各動的辺の SW 寄せ（別テーマ）とは区別して現状維持とする。機械検査は `src/dashboard/__tests__/dashboard-background-import-pin.test.ts`（PBI 2026-12-05-04 ゲート。静的 + 動的 + side-effect の runtime 辺を検出し、`import type` と `__tests__` は対象外。許可リストの全エントリと理由は下記「機械検査」節）。
dashboard → offscreen の runtime import は禁止（例外なしが正規形）。唯一の実例だったテスト内の `tagMatchesFilter` 参照は PBI 2026-12-06-01 で `src/utils/tagCommaFilter.ts` の中立述語へ hoist し、offscreen/queryPlan.ts は re-export シムに薄くした（tagLike.ts 前例 PBI 2026-11-02-02 と同型）。`import type` の offscreen 辺（diagnoseDeficiencies.ts の VfsStrategy）は PBI 2026-12-06-01 で中立 `src/utils/vfsCapabilities.ts` 直参照に付け替え、型辺も中立層経由に寄せた。機械検査は `src/dashboard/__tests__/dashboard-offscreen-import-pin.test.ts`（静的 + 動的 + side-effect の runtime 辺を検出。違反実例がテスト内にあったため `__tests__` を含めて走査する。許可リストは空が正規形。同 pin ファイル自身のみ収集対象外とし、load-bearing 性を guard テストで固定）。
background → dashboard の runtime import は禁止（テスト含む）。既存 4 件（providerCatalog.test.ts の customPromptManager / aiProviderCatalogView、sessionReminderCandidates.test.ts の sessionTimelineAggregate / sessionTimelinePanel、markdownJoinSafety.test.ts の markdownExport、dashboardSqliteHandlers-append.test.ts の obsidianFormatter）はいずれもテスト内の純粋関数借用で、PBI 2026-12-06-01 で理由付き許可リストとして固定した。新規辺は `src/utils/` への hoist で解消すること。機械検査は `src/background/__tests__/background-dashboard-import-pin.test.ts`（許可 6 エントリは上記 4 ファイルの 6 import に対応）。
```

違反検出:

```bash
# Layer コメントが付与されているか確認
grep -rn "@layer" src/utils/ | wc -l

# Layer 0 が storage に依存していないか検証 (違反があれば出力される)
grep -rn "from.*storage" src/utils/errorUtils.ts src/utils/objectUtils.ts src/utils/crypto/primitives.ts

# 循環 import が dynamic import であることを検証
grep -n "await import" src/utils/storage/SettingsRepository.ts src/utils/trustDb/TrustDbKernel.ts

# background から UI 層 (popup/dashboard) への上向き import は pin で検査 (出力がなければ正常ではなく、pin が緑であること。テスト内の 6 件は理由付き許可)
grep -rn "from.*popup/" src/background/
# dashboard 方向は background-dashboard-import-pin.test.ts が検査 (許可リスト外が出れば赤)
npx vitest run src/background/__tests__/background-dashboard-import-pin.test.ts
```

## 機械検査（PBI 2026-09-17-05）

層境界の一部は `local/utils-layer-boundary`（`eslint/rules/utils-layer-boundary.mjs`、
`eslint.config.js` で error 配線）により lint で強制される。層ファイルリストの SSOT は
ルール内の `LAYER0_FILES`／`LAYER1_FILES`／`LAYER2_MODULES` であり、本ドキュメントの分類表と
対応する。両者に差異を見つけたら分類表・ルールのどちらが正しいかを判断し、揃えること。

分類表とルールリストの照合は `npm run lint:layers-docs`
（`scripts/lint-layers-docs.mjs`、PBI 2026-09-17-14 の案B）が機械的に行う。
検査は双方向である。(1) ルールの各エントリが本ドキュメントの対応する Layer 見出し配下の
コードブロックに存在すること（所属 Layer の正しさを含む）。(2) 分類表の各エントリが
対応するルールリストか `DOCS_ONLY_ALLOWLIST`（同スクリプト内）のいずれかに載っている
こと。正当な差（分類済みだがルール未適用・意図的対象外）は許可リストに行として固定し、
それ以外の文書超過・ルール超過は drift として非ゼロ終了で報告する。分類表を更新する際は
ルールリストと許可リストのどちらを揃えるべきかも同時に判断すること。なお Layer 1-循環節は
意図的に対象外であり、本文中の言及（注釈・経緯・未分類の後続対応箇条書き）はコードブロック
以外にあるため検査に影響しない。

CI 組み込み判断（PBI 2026-09-17-14）: `npm run validate` への配線は見送り、独立した
`lint:layers-docs` として運用する。分類更新は Wave 単位の低頻度であり、軽量スクリプト
（Node 標準のみ）の手動実行で足りるため。分類を変更する PBI では実行を Definition of Done
に含めること。

検査範囲（v1 ― 最大の利益・最小のリスト）:

- Layer 0: `chrome` グローバル参照の禁止（AST の MemberExpression 検出のため、
  コメント・文字列リテラル内の `chrome.*` 言及は誤検出しない。ローカル変数の
  shadowing は scope 解決で除外）。Layer 1／Layer 2／Barrel への静的 import 禁止。
  `src/utils/` 外への静的 import の禁止（`import type` と `allow` 指定を除く）。
- Layer 1: Layer 2 への静的 import 禁止。
- 検査対象は静的 `ImportDeclaration` のみ。dynamic `import()` は循環回避の正規手法として
  一律対象外（ADR 記録済み例外は構成上 lint を通過する）。`import type` は消去されるため対象外。
- Barrel 経由の新規 import 抑制は既存 `no-restricted-imports`（warn）を維持する。
  本ルールの Layer 1 検査は Barrel 宛を対象外とし二重報告を避ける（Layer 0 の純粋性としての
  Barrel 禁止のみ本ルールが担う）。warn → error への引き上げは barrel 移行の進捗を見て別途判断する。
- 逆辺（`utilsReverseEdge`）: 上の「静的 import のみ」より広い検査。`src/utils/**` の
  全ファイル（未分類を含む）を対象に、`ImportDeclaration` / `ImportExpression` /
  `ExportNamedDeclaration` / `ExportAllDeclaration` のいずれでも
  `src/background/`・`src/popup/`・`src/dashboard/`・`src/content/`・`src/offscreen/`
  へ届く specifier があれば報告する。dynamic import と re-export シムは同じ実行時
  依存を運ぶため、構文を限定すると検出漏れになる。`import type` / `export type` は
  対象外。意図された例外はルール内の `SANCTIONED_REVERSE_EDGES` に列挙し、
  追加の許可は `eslint.config.js` の `allow` で与える。

既知の暫定許可（`eslint.config.js` の `allow`。ADR 2026-09-17-defaults-cleansing-rules-provisional-allow で裁定済み）:

- `storage/defaults.ts` → `aiSummaryCleaner/rules.js`: DEFAULT_SETTINGS が SSOT ルール表の
  閾値を束ねるための静的 import。辺の実体は値の導出のみであり、表の複製は過去に drift を
  起こしたため現状維持（暫定許可を継続）。純粋定数の抽出か再分類かは上記 ADR の再検討
  トリガーで判断する。

未分類・後続対応（本ルールの検査対象外。手を付ける際は分類→リスト追加の順で行う）:

- `domainFilter/DomainFilter.ts`（`// @layer 1` 自己宣言だが `domainUtils` 経由で Layer 2 に到達）
- `storage/SettingsRepository.ts`・`storage/storageTransaction.ts`・`RateLimitService.ts` 等の
  Wave 以降の新規モジュール群
- Layer 1 の厳密化（「Layer 0 以外への静的 import 禁止」）は上記分類の完了後に検討する

```bash
# 循環 import が dynamic import のままであることを検証（出力の static 化に注意）
grep -n "await import" src/utils/trustDb/TrustDbKernel.ts src/utils/storage/SettingsRepository.ts src/utils/storage/storageMaintenance.ts

# 未分類モジュールの洗い出し（ルール対象外の src/utils ファイル）
comm -23 <(find src/utils -name '*.ts' -not -path '*__tests__*' | sort) <(grep -o "src/utils/[^']*\.ts" eslint/rules/utils-layer-boundary.mjs | sort -u)
```

### dashboard → background ゲート（PBI 2026-12-05-04）

`src/dashboard/__tests__/dashboard-background-import-pin.test.ts` が `src/dashboard/`
配下（`__tests__` を除く）の全 .ts を走査し、`src/background/` 宛の runtime 辺を検出する。
検出対象は静的 `import ... from` / `export ... from`、side-effect `import '...'`、
動的 `import('...')`。`import type` と inline 型のみの節（`import { type X } from`）は
runtime 辺を持たないため対象外（messaging の layer-boundary ゲートと同一方針）。
`__tests__` を対象外とするのも messaging 前例と eslint ブロックの ignores と同一で、
テストは production の層結合を作らず、vi.mock によるパス参照が通常存在するため。
検出器はコメント行（行頭 `//` `/*` `*` 等）を除外し、JSDoc に記録された旧パス言及を
誤検出しない。走査は `testDir/repoRoot.ts` の `repoRootFromUrl` 経由で常に実ツリーを
読み（Stryker サンドボックス対応）、収集ファイル数 0 で落ちる（自壊防止）。

許可リスト（テスト内 `ALLOWED_BACKGROUND_EDGES` と本表を同期させること。新規エントリは
理由必須で、静的 / 動的の別も固定する。静的許可モジュールの動的利用やその逆は
新規違反として検出される）:

| 許可対象（background 配下パス接尾辞） | 種別 | 理由 |
|---|---|---|
| ai/providerCatalog.js | 静的 | PROVIDER_CATALOG / PROVIDER_VIEW_METADATA / resolveRecommendedModel / getRegistryEntry / ProviderCatalog。カタログ表とその派生関数（宣言済み前例、現行 9 辺） |
| ai/aiModelKey.js | 静的 | resolveModelKey。モデルキー派生関数（providerCatalog カタログ族の前例、aiTestRunner.ts） |
| aiTestProgressNotifier.js | 静的 | AI_TEST_PROGRESS_MESSAGE_TYPE メッセージ型定数（カタログ表族の前例、aiTestProgressClient.ts） |
| webhookExport/webhookExportSender.js | 動的 | resend 送信実行（webhookExportSettings.ts の defaultResend）。記録済み例外的経路、静的化は新規違反 |
| syncTargets/gistSyncTarget.js | 動的 | gist 同期の SW 実行委譲（gistSettings.ts）。SW 寄せは別テーマの既存動的辺 |
| sqlite/offscreenGateway.js | 動的 | SQLite offscreen gateway の動的解決（gistSettings.ts）。SW 寄せは別テーマの既存動的辺 |
| ai/aiServiceFactory.js | 動的 | AI ファクトリの遅延解決（importLogsAiRepairClient.ts）。SW 寄せは別テーマの既存動的辺 |

popup / options など dashboard 以外への同型ゲート拡張は将来課題で、着手時に本節へ追記する。

## 新規ファイル配置チェックリスト

新規 utility を追加する際は以下で層を判定する:

- [ ] Layer 0 (logger, crypto, errorUtils) のみに依存するか？ → Layer 1 or 2
- [ ] `chrome.storage` や永続化を伴うか？ → Layer 1
- [ ] `storage` / `trustDb` / `repositories` を import するか？ → Layer 2
- [ ] どれにも当てはまらない純粋関数か？ → Layer 0
- [ ] ファイル先頭に `// @layer N ― <purpose>` コメントを付与したか？
- [ ] 宣言レイヤーをルールリスト（`LAYER0_FILES` / `LAYER1_FILES` / `LAYER2_MODULES`）または本分類表に登録したか？（`lint:layers-docs` が宣言と収載を照合する。未収載の宣言は drift として報告される）
- [ ] 循環が必要な場合は ADR に記録したか？

例:

```typescript
// @layer 1 ― Infrastructure: domain filter cache
export function getDomainFilterCacheSync() { ... }
```

## 将来の移行計画

* **Wave 3**: `storage.ts` barrel ― 完了（PBI 2026-08-21-04 + PBI-28）後、唯一の利用者 `trancoConsentManager.ts` 系の削除（PBI 2026-09-28-25）に伴い barrel 本体を削除。`eslint.config.js` の対応する禁止エントリも削除済み
* **Wave 4**: `logger.ts` barrel の同様の分割 ― 完了（PBI 2026-09-05-03 で配線、PBI 2026-09-18-19 で呼び出し側133箇所の直接 import 移行と barrel 削除）。`core.ts` が `LoggerWiring`（`initLogger` 注入・lazy chrome デフォルト・`resetLoggerWiring`）を受け、offscreen console フォールバックは `ChromeStorageLogAdapter` に移動。logger への import は `logger/types.js`（ErrorCode・LogType）/ `logger/core.js`（addLog 系）/ `logger/api.js`（log* 系）の直接参照のみ
* 循環の解消は業務ルール上不可のため、dynamic import による回避を維持し、ADR で保護する

## 参考

* ADR 2026-08-20-utils-layer-circular-dependency ― 循環依存の詳細と保護理由
* ADR 2026-07-26-domain-filter-layer-map ― ドメインフィルタ専用の4層モデル

