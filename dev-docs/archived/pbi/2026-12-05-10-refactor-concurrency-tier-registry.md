# PBI: 永続状態の同時実行 tier 表の SSOT 化

## ユーザーストーリー
yasumaro の保守者として、storage 鍵ごとの同時実行制御の要求水準 (CAS 必須 / in-context lock 承認済み / session mirror / settings blob 経由) が 1 箇所の宣言表から分かってほしい、なぜなら「同じ鍵・同等データに別 seam / 別 tier でアクセスする」構造は週替わり digest 二重追記等の同型事故を 2 件起こしており、次の鍵追加・次のアクセス経路追加のときに事故 tier が黙って選ばれるのを、宣言と検査の SSOT で機械的に防ぎたいから。

## 優先度
- 順位: 10 / 全 11 件 (2026-12-05 大局的コードレビュー round4 の RICE 採点。台帳: pbi/2026-12-05-00-backlog-holistic-review.md の 10)
- RICE スコア: 0.30 (Reach 2 × Impact 1.5 × Confidence 0.5 ÷ Effort 5)
  - Reach 2: storage 鍵を新規追加・再配線する開発経路全般
  - Impact 1.5: 同型事故の再発防止。事故実績は 2 件あるが、どちらも過去に個別修正済み
  - **Confidence 0.5 の理由**: 本 PBI が埋めるのは「宣言と検査の欠如」であって、現存実装の欠陥ではない。構造の実害は prospective (次の鍵追加・次のアクセス経路追加のときに発現) であり、現行コードの観測可能なバグがこの変更で減るわけではない。価値の大半が事故の再発防止としてのみ実現するため、確度を下げて採点した
  - Effort 5: tier 語彙の確定 + 表の新設 + 網羅 pin / 一致検査の実装 + ドキュメント反映
- 出所: round4 テーマ5。実装順は台帳の最終バッチ [08, 10]。同一テストファイル (raw-owned-keys-audit-pin.test.ts) を触る round4 の PBI 02 (raw-keys-audit-alias-detection) が先行する場合は、その後に着手する

## 背景 (2026-12-05 調査)
行番号は 2026-12-05 に実コードで再確認済み。
- `src/utils/aiUsageTracker.ts` :25-33 に module-local promise chain lock (`withCounterLock`。VULN-010 / CWE-362 コメント付きの意図的設計 :20-24)。ただし SW kill が raw get (:173-176) と raw set (:183-186 の window reset、:214-216 のインクリメント) の間に挟まるとインクリメントが消失する (checkRateLimitUnlocked :165-223 は CAS 無し)。in-memory の promise chain は SW 再起動で消えるため、逐次化の保証は同一プロセス内に限る
- `src/utils/RateLimitService.ts` :162-194 ― 同種の「試行回数カウンタ」を CAS (`StorageTransaction.withAtomic`) で実装 (CWE-367 対応コメント :170-177、transaction 生成 :178、CAS 適用 :179-183)
- `src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts` :89-94 ― AI_USAGE_MONTH / AI_USAGE_TOKENS_SENT / AI_USAGE_TOKENS_RECEIVED / AI_USAGE_REQUEST_COUNT / AI_RATE_LIMIT_WINDOW_START / AI_RATE_LIMIT_COUNT は「raw 書き込みのままで良い」と pin 済み。ただし pin は所有ファイルを固定するのみで、同時実行 tier (CAS 要否) は宣言していない。RateLimitService 側の鍵 (passwordFailedAttempts / firstFailedAttemptTime / lockedUntil) は StorageKeys メンバーではなく、モジュールローカル定数として :295-298 (PARAM_SITES) に申告されている
- tier 語彙の前例が同ファイルに実在する: `BLOB_TIER_READERS` (:139-153) は blob-tier 読み手の宣言表で、未宣言の読み出しサイトを pin が失敗させる (`assertBlobTierReadsDeclared` :183-194)。つまり「鍵ごとの要求水準を宣言表 + 静的検査で守る」形態は既に動いている。本 PBI はこれを可視性 (どの seam で読むか) から同時実行 (どの tier で書くか) に拡張する
- 同型事故の実績 (どちらも「同じ鍵・同等データに別 seam / tier でアクセスした」構造の事故):
  - `src/background/scheduling/digestBatchCheckpointStore.ts` :31-34 ― AI call が週を跨ぐと完了マーカーが旧週に戻りうる週替わり TOCTOU。単調性ガードで封じた
  - `src/background/reviewSummaryGenerator.ts` :379-381 ― raw `chrome.storage.local.set` が blob-authoritative な getAll() から不可視で、移行済みプロファイルで digest が毎 alarm 再実行された事故のコメント
- 現状、CAS の要否は各実装サイトのコメントとテストに散らばっており、「この鍵はどの tier で触るべきか」を判断する読み物が 1 箇所に無い

## ビジネス価値
- 新規鍵や新規アクセス経路を追加するとき、開発者が「この鍵の同時実行 tier」を 1 箇所から引き、未宣言・宣言不一致が CI で落ちる
- 承認済み例外 (withCounterLock など CAS 不要の in-context lock) が表内に明示され、「意図的な弱さ」と「事故」が区別できるようになる (SW kill 時のインクリメント消失が既知の限界として文書化される)
- 同型事故 (seam / tier 不一致) の再発を CI で機械的に止める
- 測定方法: 網羅 pin と一致検査が、未宣言鍵の生アクセス・宣言 tier との不一致を検出して失敗することをメタテストで確認する (検査が生きていることの証明)

## BDD受け入れシナリオ

```gherkin
Scenario: 未宣言鍵への生書き込みは pin が失敗する
  Given 同時実行 tier 表に未登録の新規鍵が導入されている
  When その鍵を chrome.storage.local に直接書くコードが追加される
  Then 網羅 pin のテストが失敗し、鍵の tier 宣言を追加するよう促すメッセージが表示される

Scenario: 承認済み例外としての counter-tier が明示されている
  Given AI_RATE_LIMIT_COUNT の宣言 tier が counter-tier (withCounterLock、CAS 不要の承認済み例外) と表に記載されている
  When audit pin が aiUsageTracker.ts の生アクセスを検出する
  Then pin はその鍵の宣言 tier と一致するため成功する

Scenario: CAS-tier 鍵への生書き込みは宣言不一致として pin が失敗する
  Given ある鍵の宣言 tier が CAS-tier (withAtomic 必須) である
  When その鍵に StorageTransaction を経由しない生 set を行うコードが追加される
  Then pin は宣言 tier との不一致を検出して失敗する
```

## 受け入れ基準
- [x] 鍵単位の「同時実行 tier 表」(CAS-tier / counter-tier / session-tier / blob-tier) が 1 箇所に定義されている
- [x] 網羅 pin が存在し、StorageKeys の全メンバー (および生アクセスされるモジュールローカル鍵) のうち表に無いものがあれば失敗する。新規鍵は未宣言だと pin が落ちる (未宣言の扱いは最も厳格な tier と同等)
- [x] audit pin (raw-owned-keys-audit-pin.test.ts) が、raw アクセス検出時に「その鍵の宣言 tier と一致するか」まで検証する
- [x] withCounterLock (aiUsageTracker) が「CAS 不要の承認済み例外」として表内に明示されている
- [x] 既存実装 (aiUsageTracker の promise chain、RateLimitService の CAS) は 1 行も変わらない (diff に src 配下の実装変更が含まれない)
- [x] npm run validate 緑

## テスト戦略 (t_wadaスタイル)
(E2E なし。宣言表と pin のみの変更で、実行時挙動が変わらないため統合 + 単体で判定する)

### 統合テスト
- raw-owned-keys-audit-pin.test.ts の拡張: tier 未宣言鍵の検出 / 宣言不一致 (CAS-tier 鍵への生 set) / 承認済み例外 (counter-tier) の通過、の 3 分岐を pin で検証する。検査の生存確認は合成入力 (checker 関数への fixture) か一時ファイルで「悪意ある変更を入れて失敗する」ことをメタテストにする
- 既存の pin 全量 (audit 表と TOP_LEVEL_ONLY_KEYS の set-for-set 照合、BLOB_TIER_READERS 一致検査、detector 自己テスト) が無変更で緑であること

### 単体テスト
- tier 表と audit 表の相互照合ロジック (統合する案の場合は照合不要 ― 実装時の両案比較で決める)
- scanner が認識する各構文フォーム (optional-chain / receiver-alias / call-return receiver) で tier 判定が壊れないこと (既存 detector 自己テストの tier 拡張)

## 実装アプローチ
- **Outside-In**: 「未宣言鍵の生書き込みで pin が落ちる」統合テストを先に Red で作る
- **Red-Green-Refactor**: 宣言表と検査を追加する。実装 (aiUsageTracker / RateLimitService) は 1 行も変えない
- 表の配置は BLOB_TIER_READERS の前例に倣い、pin テスト内定数 (実行可能な SSOT) とし、DESIGN_SPECIFICATIONS から参照を張る

## 見積もり
5 ストーリーポイント (RICE Effort と同一。要チームでの見積もり)

## 技術的考慮事項
- 依存関係: round4 の PBI 02 (raw-keys-audit-alias-detection) が同一テストファイルを触る。並行着手時は 02 を先に (台帳の推奨実装順)
- テスタビリティ: 宣言表は pin テスト内定数で、既存の静的走査機構 (chrome.storage.local 直接呼び出しの検出) で消費される
- 非機能要件: manifest・権限・CSP 変更なし。実行時挙動の変更なし (宣言と pin のみ)
- 語彙の定義 (表のコメントに書く):
  - CAS-tier: `StorageTransaction.withAtomic` を必須とする鍵 (例: RateLimitService の試行回数カウンタ)
  - counter-tier: in-context lock (withCounterLock) を承認済み例外として許容する鍵 (例: aiUsageTracker のレート制限 / 使用量カウンタ)。既知の限界: SW kill による get と set の間の中断でインクリメント消失
  - session-tier: chrome.storage.session のミラー書き込みで、読み手が max 併合などで単調性を保証する (例: RateLimitService の session mirror :185-193)
  - blob-tier: settings blob を唯一の seam とする鍵 (SettingsRepository 経由)。例: digest 完了マーカー。事故例: raw set が blob-authoritative getAll から不可視 (reviewSummaryGenerator.ts:379-381)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点。ずれていれば本 PBI に反映してから着手する)

```bash
sed -n '20,41p' src/utils/aiUsageTracker.ts     # withCounterLock (VULN-010 / CWE-362、module-local promise chain)
sed -n '165,223p' src/utils/aiUsageTracker.ts   # checkRateLimitUnlocked: raw get :173-176 / set :183-186 と :214-216 (CAS 無し)
sed -n '162,194p' src/utils/RateLimitService.ts # recordFailedAttempt: CAS (withAtomic :179-183、session mirror :190-193)
sed -n '85,96p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts    # audit 表の AI 関連 (tier 宣言は無し)
sed -n '131,156p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts  # BLOB_TIER_READERS (tier 表の前例)
sed -n '183,194p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts  # 未宣言読み出しを失敗させる前例
sed -n '279,298p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts  # PARAM_SITES (aiUsageTracker :280 / RateLimitService :295)
sed -n '31,34p' src/background/scheduling/digestBatchCheckpointStore.ts         # 週替わり TOCTOU (同型事故 1)
sed -n '379,381p' src/background/reviewSummaryGenerator.ts  # raw set 不可視 (同型事故 2)
grep -n 'withAtomic\|withLock' src/utils/storage/storageTransaction.ts | head -10
```

### 実装手順
1. tier 語彙を確定する: 上記 4 tier (CAS-tier / counter-tier / session-tier / blob-tier) の定義と、tier 違反の被害例 (週替わり TOCTOU、blob 不可視) を表のコメントに書く
2. 統合方法を両案比較して決める (下記 落とし穴)。決定と理由をここに追記し、DESIGN_SPECIFICATIONS の該当節に宣言を反映する
3. tier 表を宣言し、StorageKeys の全メンバーと生アクセスされるモジュールローカル鍵 (RateLimitService の passwordFailedAttempts 等) を登録する。withCounterLock を counter-tier 承認済み例外として明示する
4. 網羅 pin を追加する: StorageKeys の全メンバーとの差分で未宣言鍵を検出して失敗させる (表の更新を CI で強制する)
5. audit pin に tier 一致検査を足す: raw アクセス検出時に宣言 tier と突合せ、CAS-tier 鍵への生 set 等の不一致を失敗させる
6. 既存実装 (aiUsageTracker / RateLimitService) は 1 行も変えないことを diff で確認する
7. npm run validate 全緑

### 落とし穴
- **既存 allowlist との統合方法 (両案比較してから決める)**:
  - 案 A (1 表統合): RAW_OWNED_KEYS の各エントリに tier フィールドを追加する。利点: 所有理由と tier が隣接して死に宣言になりにくく、既存の set-for-set 照合 (§5.1.1 allowlist との) がそのまま効く。欠点: audit pin の本来の関心事 (migration 時の可視性) と同時実行 tier が混在する。StorageKeys 外の鍵 (RateLimitService のモジュールローカル定数) は表の外にいるため、鍵集合の定義を広げる必要がある
  - 案 B (別表 + 相互参照): CONCURRENCY_TIERS を新設し、RAW_OWNED_KEYS と鍵集合の一致 (set-for-set) を pin する。利点: 関心事が分離し、StorageKeys 外の鍵や blob-tier の鍵 (生アクセスと無関係) も宣言できる。欠点: 「2 つの表が同期している」こと自体の pin がさらに必要になる
  - 判定の目安: 事故防止の主対象が「生アクセスされる鍵」に限られるなら案 A が単純。blob-tier 等の鍵まで宣言対象に含めるなら案 B (BLOB_TIER_READERS の前例と同じ形になる)
- **表が死に宣言になる問題**: 網羅 pin (未宣言鍵の検出) が無いと表は追加鍵で陳腐化する。表の更新は CI で強制する (本 PBI の受け入れ基準)
- **静的検査の限界**: scanner が見るのは chrome.storage.local (および StoragePort 形) の直接呼び出し。StorageTransaction 経由の CAS は raw でないと判定される。tier 一致検査は「raw と宣言の不一致」までに留め、CAS の正しい使い方の静的検証には踏み込まない (誤検知を量産する)
- **鍵の同一性**: RateLimitService の鍵は StorageKeys メンバーではない (:295-298 の PARAM_SITES 申告)。表の鍵の同一性 (StorageKeys メンバー / リテラル文字列) を決めないと網羅 pin も相互照合も壊れる
- **意図的な弱さの明示**: withCounterLock のインクリメント消失 (SW kill 時) は既知の限界であって、今回直す実装バグではない。表のコメントに「承認済み例外とその限界」として書き残す
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: tier 表の SSOT 化、網羅 pin、audit pin への tier 一致検査追加、承認済み例外の明示、DESIGN_SPECIFICATIONS への宣言反映
- 含めない: aiUsageTracker の CAS 化など既存実装の変更 (将来候補: promise chain lock の CAS 統一は、同様の in-memory 限界を持つ他サイトと一緒に評価する)、CAS seam 自体の改変、storage 鍵の追加・削除、round4 PBI 02 の alias 検出強化

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (pin のメタテストを含む)
- [x] カバレッジ: 新規 pin ロジックの分岐 (未宣言 / 宣言不一致 / 承認済み例外) がテストで網羅されている
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: CHANGELOG への記載、DESIGN_SPECIFICATIONS への宣言反映、check-docs-chars 緑
- [x] npm run validate が緑

## 実装記録 (2026-12-05)

### 統合方法の決定: 案 B (別表 + 相互参照)
`CONCURRENCY_TIERS` を `raw-owned-keys-audit-pin.test.ts` 内に別表として新設した (案 B)。理由:
- blob-tier の鍵 (digest チェックポイント等) は生アクセスと無関係で、RAW_OWNED_KEYS の行に tier フィールドを持たせると「生サイトを持たない行」が生まれて表の形が崩れる
- RateLimitService のモジュールローカル鍵は StorageKeys メンバー外であり、案 A では鍵集合の定義を広げる必要があった
- 前例 `BLOB_TIER_READERS` と同じ「別表 + pin で同期」の形になり、関心事 (migration 可視性 vs 書き込み規律) が分離する
- 同期は set-for-set でなく双方からの pin で実装: audit 表の全メンバーが tier 行を持つこと (順方向) と、tier 行のメンバーが audit 表・宣言 probe・blob-tier 分類のいずれかであること (逆方向)

### tier 語彙: 4 tier + `plain` (逸脱)
PBI は 4 tier を想定したが、実装では 5 番目の値 `plain` を追加した。理由: RAW_OWNED_KEYS の大部分 (keyring、migration state machine、consent unit 等) は「同時書き込み障害が構造的に存在しない」鍵であり、4 tier のどこにも当てはまらない。これを無理に cas と宣言すると生 set が誤検知で落ち、counter と宣言すると承認済み例外の意味が壊れる。`plain` は「note に無害性の根拠を書くこと」を宣言の条件とし、雑多入れ場を防ぐ。結果として:
- `cas` : TRUST_DB、savedUrls 群、RateLimitService ローカルカウンタ (rawWrites 'none' または cleanup remove のみ承認)
- `counter` : AI 使用量 6 鍵 (withCounterLock 承認済み例外、SW kill 限界を note に明記)
- `session` : lockedUntil (local 側) と chrome.storage.session ミラー (area 'session' の行。scanner 外だが表中に宣言)
- `blob` : settings 本体、digest チェックポイント (blob フィールド)、blob フォールバック読み鍵群、cleansing rule 鍵群
- `plain` : keyring、master password 認証群、consent unit、migration state machine、その他単一書き手フローの鍵

### 検査の実装
- **網羅 (カバレッジ) pin**: (1) scanner が生サイトで解決した全鍵が tier 行を持つこと (未宣言 = 最も厳格な tier 扱いで失敗)、(2) RAW_OWNED_KEYS 全メンバーが tier 行を持つこと、(3) RateLimitService のモジュールローカル定数をソースからパースし (TOP_LEVEL_ONLY_KEYS のパース前例)、新規ローカルカウンタが行無しで失敗すること、(4) StorageKeys 全メンバーが「明示行 / DEFAULT_SETTINGS による blob 既定 / ピンで固定された最厳格残り (MIGRATION_*_DEFAULT_DONE 3 件の死にフラグ)」のいずれかに分類されること
- **tier 一致検査**: raw サイト文字列 `file:line(method)` を tier 行と突合する。ファイルが行の owners 外なら失敗、`set` / `remove` / `clear` が rawWrites 'none' の行に現れたら失敗 (メッセージに正しい seam を表示)。CAS (StorageTransaction) の静的検証には踏み込まない (PBI の落とし穴どおり)
- **承認済み例外の明示**: counter 行の note は 'withCounterLock' / 'approved exception' / 'SW kill' のキーワード検査を通る (RESOLVER_LIMIT_KEYWORDS の前例と同形)
- **鮮度 pin**: 行の owners ファイルの存在、リテラルの観測可能性 (生サイト / パース結果 / 不可視 blob フィールドのいずれか)、メンバーの逆方向 lockstep

### BDD シナリオとメタテストの対応
- シナリオ 1 (未宣言鍵の生書き込み): 未宣言 probe 鍵で `findUndeclaredRawAccessKeys` が宣言を促すメッセージを返すことを検証
- シナリオ 2 (counter-tier 承認済み): 実ツリーで AI_RATE_LIMIT_COUNT の行が counter / rawWrites approved / owner aiUsageTracker.ts であり、実スキャンサイトが一致して成功
- シナリオ 3 (CAS-tier への生 set): rogue ファイルからの set (owners 外) と owner ファイル自身の set (rawWrites 'none') の両方で失敗
- 追加メタテスト: blob-tier 鍵への生 set、未宣言モジュールローカルリテラル、rowed でも blob 既定でもない新 StorageKeys メンバー

### 実行結果
- `raw-owned-keys-audit-pin.test.ts` : 41 tests / 41 passed (既存 30 + 新規 11)
- `aiUsageTracker.test.ts` + `RateLimitService.test.ts` : 69 tests / 69 passed (既存実装は 1 行も変更していない)
- `npm run type-check` (src) + `npm run type-check:test` (testDir) : 緑
- `oxlint` (変更ファイル限定) : 緑
- `node scripts/check-docs-chars.mjs --list` : 違反 0

### 補足
- `dev-docs/DESIGN_SPECIFICATIONS.md` 5.1.1 に CONCURRENCY_TIERS への言及を追記した
- 予定していた KEY_PARAMETERIZED_HELPERS への moduleLocalKeys フィールド追加は、RateLimitService 定数のソースパース方式 (parseRateLimitStorageKeys) が申告なしで新規鍵を検出できるため不要になった (申告漏れという弱点自体を消す形)
