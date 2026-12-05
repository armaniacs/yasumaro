# PBI: OPFS staging レジストリの共通ファクトリ化(双子実装の統合)

## ユーザーストーリー
yasumaro の保守者として、archive と restore の staging レジストリの共通部 (cap ガード、TTL eviction、orphan sweep、fail-closed 発行) が 1 つのファクトリ実装に集約されてほしい、なぜなら現状はほぼ全行が複製された双子実装で、同一修正の二重適用が常態化しており (PBI 2026-11-27-03 の実績)、片側だけの修正がもう片側のセキュリティ契約 (fail-closed 発行、sweep 保護) を黙って劣化させるリスクを常に抱えるから。

## 優先度
- 順位: 8 / 全 11 件 (2026-12-05 大局的コードレビュー round4 の RICE 採点。台帳: pbi/2026-12-05-00-backlog-holistic-review.md の 08)
- RICE スコア: 0.64 (Reach 2 × Impact 2 × Confidence 0.8 ÷ Effort 5)
  - Reach 2: staging レジストリを触る開発経路 (archive / restore の両面、および将来の 3 つ目の staging)
  - Impact 2: 同型修正の二重適用を構造的に解消。実害の前例が 1 件 (PBI 2026-11-27-03 で両サイトへの同時適用を強制された)
  - Confidence 0.8: 挙動不変の共通化であり、既存 pin テスト群がそのまま受け入れ判定として機能する
  - Effort 5: shell 部の抽出 + 両サイトの再配線 + evict/sweep タイミング差の凍結 pin
- 出所: round4 テーマ4「staging 双子の DRY」

## 背景 (2026-12-05 調査)
行番号は 2026-12-05 に実コードで再確認済み。
- 対象は `src/offscreen/opfsWorker/` 配下 (診断時にサブエージェントの「src/offscreen/ 直下」記載を統合側が訂正済み)。なお `src/offscreen/archiveStaging.ts` は別物 (14 archive op のインターフェース seam) で、本 PBI の対象外
- `archiveStaging.ts` (208 行) と `restoreStaging.ts` (235 行) がほぼ全行複製の双子。restoreStaging.ts:6 に自ら「Mirrors the archive staging registry」と宣言している
- 複製部 (対になる行番号):
  - registry Map (archive:33 / restore:38)
  - dirProvider + テスト seam (archive:35-50 / restore:40-53)
  - getRoot (archive:52-55 / restore:55-58)
  - issueName (archive:57-70 / restore:60-73)。randomUUID 不在で fail-closed、VULN-039 コメント (archive:62 / restore:65)
  - assertRegistered (名前検証 + registry 突合せで throw: archive:149-153 / restore:83-87)
  - removeStagingFile (best-effort removeEntry: archive:156-163 / restore:90-97)
  - sweepOrphanStagings (RE 準拠名のみ掃除、登録済みと保護集合を除外: archive:181-208 / restore:105-129)
  - evictExpired (TTL ループ: archive:79-89 / restore:138-145)
  - cap 到達ガード (archive:91-97 と prepare 内 :101-104 / :112-115、restore は prepare 内 :156-164)
- ドリフト実例 (同一の VULN-001 / CWE-400 コメント archive:72-78 と restore:131-137 の下で 2 通りの構造):
  - archive 側: sweep は cap 到達かつ eviction が 1 件でも起きた場合のみで、evictExpiredStagings の内部で sweepOrphanStagings() を await する (:88)
  - restore 側: evictExpiredRestoreStagings は registry の delete のみで掃除せず (:138-145)、prepareRestoreIncoming が begin ごとに無条件で sweepOrphanRestoreStagings() を別途実行する (:157 の evict に対し :159 で sweep)
- 害の実績: PBI 2026-11-27-03 (staging registry cap 修正) は両ファイルへの同時適用を強制された。`src/offscreen/__tests__/stagingRegistryCap.test.ts` は cap 契約を archive / restore の 2 describe で二重に pin し (:92-160)、さらにソーステキスト pin (:233-256) で「各サイトが自 cap 定数と STAGING_SESSION_TTL を含み、相手の cap 定数を含まない」まで検査している
- ドメイン固有部 (genuinely 異なるため残す):
  - archive = incoming / outgoing の 2 kind (issueName の名前組み立て) + scope patch (updateStagingRecord :134-143)
  - restore = offset 会計 (recordRestoreAppendChunk :210-235) + begin 時のファイル生成と truncate (:175-190)

## ビジネス価値
- cap・TTL・sweep・fail-closed 発行の修正が 1 箇所で済み、「archive だけ直って restore は旧契約」という劣化が構造的に起きなくなる
- VULN-001 (create-spam ガード) と VULN-039 (予測不能名を発行しない fail-closed) のセキュリティ契約が単一実装で守られる
- 将来 staging を追加する際の実装コストが下がり、レビュー時に「複製の対を確認する」作業が消える
- 測定方法: 既存 pin テスト群 (stagingRegistryCap.test.ts、archiveStaging.test.ts、restoreStagingHandlers 系、各 handlers テスト) が無変更で緑であること、およびファクトリの契約が単体テストで検証されていること

## BDD受け入れシナリオ

```gherkin
Scenario: 統合後も archive 側の cap 回復挙動は不変
  Given archive staging registry が MAX_ARCHIVE_STAGING_SESSIONS で埋まっている
  And 一部のセッションは TTL を過ぎている
  When prepareIncoming を呼ぶ
  Then 期限切れセッションの registry 除外と OPFS ファイル掃除が evictExpiredStagings の内部で完結する (現状と同一)
  And 生存セッションの OPFS ファイルは保護され、新しい名前が発行される

Scenario: 統合後も restore 側の掃除タイミングは凍結された現状のまま
  Given restore staging registry が cap で埋まっている
  And 一部のセッションは TTL を過ぎている
  When prepareRestoreIncoming を呼ぶ
  Then evictExpiredRestoreStagings は registry の delete のみを行い、OPFS を掃除しない
  And prepareRestoreIncoming が sweepOrphanRestoreStagings を別途実行してから cap 再判定し、満席なら例外で失敗する (現状と同一)

Scenario: randomUUID 不在は両サイトで fail-closed のまま
  Given crypto.randomUUID が利用できない環境
  When prepareIncoming と prepareRestoreIncoming を呼ぶ
  Then どちらも例外で失敗し、staging 名を発行せず registry に登録しない (VULN-039 契約はファクトリの 1 実装に集約される)

Scenario: 孤児 sweep は staging 名パターンに一致する未登録ファイルだけ掃除する
  Given OPFS root に yasumaro.db と、staging 名パターンに一致しないファイルが存在する
  When 孤児 sweep を実行する
  Then 未登録の staging 名パターン一致ファイルのみが削除され、yasumaro.db と非 staging ファイルは不変である
```

## 受け入れ基準
- [ ] `src/offscreen/opfsWorker/` 配下に共有モジュール (例: stagingRegistryFactory.ts) が作られ、`createStagingRegistry<TRecord extends { createdAt: number }>({ namePattern, validator, issuePrefix, maxSessions, ttl, fullMessage })` が shell 部 (registry Map、dirProvider / getRoot、cap ガード、TTL evict、orphan sweep、best-effort remove、fail-closed 発行) を提供する
- [ ] archiveStaging.ts はレコード型 (ArchiveStagingRecord) と archive 固有部 (2 kind の名前組み立て、scope patch、exclude 付き sweep の保護集合) のみを保持する
- [ ] restoreStaging.ts はレコード型 (RestoreStagingRecord) と restore 固有部 (offset 会計、begin 時のファイル生成と truncate) のみを保持する
- [ ] archive 側の exclude 付き sweep はファクトリのオプション引数で表現される
- [ ] 挙動不変: stagingRegistryCap.test.ts (ソーステキスト pin :233-256 を含む)、archiveStaging.test.ts、restoreStagingHandlers.test.ts、restoreStagingHandlers-hardening.test.ts、各 archive handlers テストが無変更で緑
- [ ] 2 つの evict / sweep タイミングの差が、共通化の前に新規 pin テストで固定されている
- [ ] removeEntry 失敗時の best-effort 契約 (missing file を握って無視する) がファクトリで維持される
- [ ] npm run validate 緑

## テスト戦略 (t_wadaスタイル)
(E2E なし。UI 変更がなく、挙動不変の共通化のため統合 + 単体で判定する)

### 統合テスト
- 既存 pin の全量が無変更で緑であること (stagingRegistryCap.test.ts の cap / TTL / 独立性 / ソーステキスト pin、archiveStaging.test.ts、archiveCreate / Session / Purge / Restore handlers テスト、restoreStagingHandlers 系テスト)。「無変更で通る」こと自体が本 PBI の受け入れ判定の主軸
- タイミング差の凍結 pin (新規): archive は cap 到達かつ eviction 時に evict が内部 sweep まで完結すること、restore は evict が registry の delete のみで sweep が begin 毎に別途走ることを、観測結果レベルで固定する

### 単体テスト
- ファクトリ自体の境界: cap 到達で fail-closed (半端な登録や OPFS ファイルを残さない)、TTL 境界 (ちょうど TTL で eviction、TTL 未満で生存)、randomUUID 不在で throw、sweep の保護集合 (exclude + 登録済み + 非 staging 名)、removeEntry 失敗を握って継続
- 名前組み立て: archive の 2 kind、restore の prefix、発行名が validator を通ること

## 実装アプローチ
- **Outside-In**: まず既存 pin 全量を走らせて現行契約を記録し、タイミング差の凍結 pin を新規追加してから共通化に入る
- **Red-Green-Refactor**: shell 部をファクトリに抽出し、両サイトをファクトリ呼び出しに置き換える。Red はファクトリの契約テストで作る
- 挙動変更は 0。均したくなるドリフト (evict / sweep タイミング) は「現状の仕様」として凍結し、ファクトリのオプションで表現する

## 見積もり
5 ストーリーポイント (RICE Effort と同一。要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (round4 台帳の最終バッチ [08, 10]。PBI 10 とはファイルが非重複で並列可)
- テスタビリティ: ファクトリは in-memory registry + 注入可能な dirProvider (既存テスト seam をそのまま移す)。時計は Date.now 直参照のまま (既存テストが fake Date で制御する)
- 非機能要件: manifest 権限・CSP 変更なし。chrome API への新規依存なし (opfsWorker コンテキストに chrome API は存在しないため、ファクトリは navigator.storage.getDirectory と注入 provider のみに依存する)
- 公開 API 不変: archiveStaging.ts / restoreStaging.ts の export 名とシグネチャは変えない (7 以上のテストファイルと handler 群が import している)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点。ずれていれば本 PBI に反映してから着手する)

```bash
sed -n '33,55p' src/offscreen/opfsWorker/archiveStaging.ts    # registry Map + dirProvider + getRoot
sed -n '57,89p' src/offscreen/opfsWorker/archiveStaging.ts    # issueName (VULN-039) + evictExpiredStagings (内部 sweep :88)
sed -n '100,119p' src/offscreen/opfsWorker/archiveStaging.ts  # prepareIncoming / prepareOutgoing (cap ガード)
sed -n '149,173p' src/offscreen/opfsWorker/archiveStaging.ts  # assertRegistered + removeStagingFile + releaseStaging
sed -n '181,208p' src/offscreen/opfsWorker/archiveStaging.ts  # sweepOrphanStagings (exclude 付き)
sed -n '6,12p' src/offscreen/opfsWorker/restoreStaging.ts     # 「Mirrors the archive staging registry」
sed -n '60,87p' src/offscreen/opfsWorker/restoreStaging.ts    # issueName + assertRegistered
sed -n '138,164p' src/offscreen/opfsWorker/restoreStaging.ts  # evict (sweep 無し) + prepare の別途 sweep と cap 再判定
sed -n '210,235p' src/offscreen/opfsWorker/restoreStaging.ts  # recordRestoreAppendChunk (ドメイン固有、残す)
sed -n '233,256p' src/offscreen/__tests__/stagingRegistryCap.test.ts  # ソーステキスト pin (無変更で通す)
grep -n 'MAX_ARCHIVE_STAGING_SESSIONS\|MAX_RESTORE_STAGING_SESSIONS\|STAGING_SESSION_TTL' src/utils/limits.ts
grep -rn 'opfsWorker/archiveStaging.js\|opfsWorker/restoreStaging.js' src --include='*.ts'
```

### 実装手順
1. 凍結 pin を先に足す: タイミング差 (archive は cap 到達かつ eviction 時に evict が内部 sweep まで完結、restore は evict が registry delete のみで sweep が begin 毎に別途) を観測結果レベルで pin する新規テストを先に緑にする
2. stagingRegistryFactory.ts (opfsWorker 配下) に shell 部を抽出する。オプション: namePattern (sweep の RE)、validator (発行後の自己検査)、issuePrefix (発行名の組み立て)、maxSessions、ttl、fullMessage (cap 満席時のメッセージ)、exclude 付き sweep 用オプション。archive は kind 込みの名前組み立てが必要なため、issuePrefix は文字列ではなく名前ビルダ関数へ一般化するのが自然 (この形の最終決定は実装時にここへ記録する)
3. archiveStaging.ts をファクトリ呼び出しに書き換える。2 kind は 1 レジストリを維持する (cap は kind 間で共有という現行契約)。updateStagingRecord / scope patch はサイト側に残す
4. restoreStaging.ts をファクトリ呼び出しに書き換える。begin の「evict、別途 sweep、cap 再判定、発行」の順序は shell 側に集約し、発行後のファイル生成 (createSyncAccessHandle + truncate) と recordRestoreAppendChunk はサイト側に残す
5. 両サイトの export 名・シグネチャが不変のまま、既存テスト全量が無変更で緑であることを確認する
6. npm run validate 全緑

### 落とし穴
- **タイミング差の均しは挙動変更**: archive と restore の evict / sweep 構造を「どちらかに揃える」のは便利だが挙動変更になる。共通化の前に凍結 pin を置き、差はファクトリのオプション (内部 sweep の有無、sweep トリガ) で表現する
- **ソーステキスト pin の存在**: stagingRegistryCap.test.ts:233-256 はサイトファイルのソース文字列を直接検査する (自 cap 定数と STAGING_SESSION_TTL を含む、相手の cap 定数を含まない)。shell をファクトリへ移すと定数参照がサイトから消えがちなので、maxSessions / ttl 引数として渡す形でサイト側に定数参照を残す
- **同名の別ファイル**: `src/offscreen/archiveStaging.ts` (ArchiveStaging インターフェース seam) は別物。import 先を間違えない
- **best-effort 契約を壊さない**: removeEntry 失敗を握る catch は「sweep が部分失敗しても registry が真実」であるための契約の一部。握りにログを足す等の変更で観測結果を変えない (凍結 pin が守る)
- **opfsWorker コンテキスト**: ファクトリは chrome.* に依存してはならない (offscreen worker に chrome API は無い)。navigator.storage.getDirectory と注入 provider のみ
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: opfsWorker 配下への共有ファクトリ新設、両サイトの shell 部移設、タイミング差の凍結 pin、挙動不変の確認 (既存 pin 無変更)
- 含めない: evict / sweep タイミングの統一 (挙動変更になるため)、restore の offset 会計や truncate の一般化、cap・TTL 定数の値変更、opfsWorker 以外への汎用化、`src/offscreen/archiveStaging.ts` (別 seam) の変更

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする (凍結 pin + ファクトリ単体テスト + 既存 pin 無変更で緑)
- [ ] カバレッジ: 新規ファクトリの分岐 (cap ガード / TTL 境界 / randomUUID 不在 / sweep 保護集合 / best-effort catch) が新規テストで網羅されている
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: CHANGELOG への記載、check-docs-chars 緑
- [ ] npm run validate が緑

## 実装記録 (2026-12-05)

### 実装内容
- 新設: `src/offscreen/opfsWorker/stagingRegistryFactory.ts` (244 行)。`createStagingRegistry<TRecord extends { createdAt: number }>(options)` が shell 部を提供する
  - options: `{ namePattern, validator, maxSessions, ttl, nameLabel, fullMessage }`
  - shell が返す操作: `registry` (Map) / `getRoot` / `setDirProviderForTesting` / `resetForTesting` / `issueName(buildName)` / `assertRegistered` / `removeStagingFile` (best-effort) / `sweepOrphans(exclude?)` / `evictExpired` / `assertRegistryHasRoom` / `evictWithSweepAtCap` / `evictDeleteOnlyThenSweep`
- `archiveStaging.ts` (208 行 → 159 行): `ArchiveStagingRecord` と archive 固有部 (2 kind の名前組み立て、scope patch の `updateStagingRecord`、exclude 付き sweep の `sweepOrphanStagings` ラッパ) のみに縮小
- `restoreStaging.ts` (235 行 → 200 行): `RestoreStagingRecord` と restore 固有部 (offset 会計の `recordRestoreAppendChunk`、begin のファイル生成と truncate) のみに縮小
- 両サイトの export 名とシグネチャは 1 つも変更していない (handler 群と 7 以上のテストファイルが無変更で緑)

### 設計決定 (実装手順 2 の「最終決定をここへ記録」)
- PBI は `issuePrefix` を「文字列ではなく名前ビルダ関数へ一般化するのが自然」とした。実装では名前ビルダを factory options に置かず、`issueName(buildName)` の発行時引数にした。archive の組み立ては kind を必要とし、kind は発行時にしか確定しない (options に置くと使われない死に設定になる)。名前組み立て自体はドメイン固有部としてサイト側に残り、ファクトリは fail-closed nonce (VULN-039) と発行後の validator 自己検査のみを持つ
- サイト間のメッセージ差 (「staging」/「restore staging」) は `nameLabel` option 1 つで表現し、全エラーメッセージ (`Unknown staging file` / `Unknown restore staging file` / `refusing to issue ... name` / `... failed validation` / `... registry is full (...)`) をバイト等価で維持した
- evict / sweep タイミング差は shell の 2 ポリシーメソッドで凍結した: archive = `evictWithSweepAtCap` (cap 到達時のみ evict、1 件でも evict したら内部 sweep まで完結)、restore = `evictDeleteOnlyThenSweep` (cap 到達時は registry delete のみ、その後 begin ごとに無条件 sweep、cap 再判定はサイト側で `assertRegistryHasRoom`)
- ソーステキスト pin (stagingRegistryCap.test.ts:233-256) は無変更のまま維持した: `maxSessions` / `ttl` をサイト側から SSOT 定数で渡すため、自 cap 定数と `STAGING_SESSION_TTL` の参照がサイトファイルに残る

### 挙動凍結 pin (新規テスト、共通化前に現行コードで緑を確認済み)
- `src/offscreen/__tests__/stagingEvictSweepTiming.test.ts` (7 テスト)
  - archive: cap 未満では evict も sweep も走らない (期限切れセッションと孤児ファイルが残る) / cap 到達かつ期限切れありでは evict と OPFS 掃除が prepare の内部で完結 / cap 到達でも期限切れなしでは sweep せず fail-closed (孤児ファイル不変)
  - restore: cap 未満でも begin は孤児ファイルを無条件 sweep / cap 未満では期限切れセッションは登録されたまま (evict は走らずファイルも sweep 保護される) / cap 到達では delete-only evict + begin の無条件 sweep で回復 / cap 到達でも期限切れなしでは cap 再判定の前に無条件 sweep が走る (archive の鏡像)

### ファクトリ単体テスト
- `src/offscreen/__tests__/stagingRegistryFactory.test.ts` (17 テスト): cap ガード、TTL 境界 (ちょうど TTL で eviction、TTL-1 で生存)、randomUUID 不在で fail-closed、発行後 validator 自己検査、sweep 保護集合 (exclude + 登録済み + 非 staging 名 + 非文字列エントリ)、removeEntry 失敗の握り (部分失敗でも sweep 継続)、best-effort remove、reset seam、2 つのタイミングポリシー

### テスト結果
- 対象テスト 11 ファイル 113 テスト全緑: stagingEvictSweepTiming / stagingRegistryFactory / stagingRegistryCap (無変更) / archiveStaging / restoreStagingHandlers / restoreStagingHandlers-hardening / archiveCreateHandlers / archiveSessionHandlers / archivePurgeHandlers / archiveRestoreHandlers / archiveRestoreResourceCaps
- `npm run type-check` (src) 緑 / `npm run type-check:test` (testDir) 緑 / oxlint (変更 5 ファイル) 0 件
- `npm run validate` 全体は実行指示により未実施 (統合側がゲートで実行する)

### 変更ファイル
- 新規: `src/offscreen/opfsWorker/stagingRegistryFactory.ts`
- 変更: `src/offscreen/opfsWorker/archiveStaging.ts` / `src/offscreen/opfsWorker/restoreStaging.ts`
- 新規テスト: `src/offscreen/__tests__/stagingEvictSweepTiming.test.ts` / `src/offscreen/__tests__/stagingRegistryFactory.test.ts`
- CHANGELOG.md (Unreleased のリファクタリング節に 1 行追記)
- 本 PBI ファイル (実装記録追記)

### 逸脱
- なし (既存テストは 1 行も変更していない)
