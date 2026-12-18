# なぜなぜ分析 30 回 x 3 視点 ― E2E 残件 PBI 2 件 (2026-12-18 起票分)

対象:
- `pbi/2026-12-18-07-refactor-e2e-context-reuse.md` (E2E context 共有)
- `pbi/2026-12-18-08-test-e2e-ai-backend-stub.md` (AI バックエンドが要る E2E)

方法: 各 PBI について 3 視点で 30 チェーンのなぜなぜを回し、結論を PBI の
「技術的考慮事項」「実装者向け注記」「受け入れ基準」「見積もり」に反映した。
根拠は 2026-12-18 の CI run (run 50307777356 の test 3 シャード job
155177919420/523/635、usability job 155177919560) のテスト所要時間と、
ソースの file:line。実測はログから 1 テスト 1 行を集計した (233 実行、510.2s)。

分析の結果、08 は 2 つの独立した原因に割れていたため、09 (レポート 2 件の
headed 起動) を切り出し、07 の分析で見つかった残る重複 (usability 48 テストが
extension プロジェクトでも走る) を 10 として切り出した。08 は ask-history の
2 件だけを扱う。

## 視点の定義

| 視点 | 問い | PBI に残すもの |
|---|---|---|
| 原因系 | なぜこの状態なのか。真の制約は何か | 現状の事実、旧見積もりの誤り、根本原因 |
| 検証系 | なぜそう言えるのか。どう壊れないと確かめるか | 計測方法、テスト、受け入れ基準 |
| 設計系 | なぜこの案か。何を捨てるか | 実装手順、分割、代替案、落とし穴 |

---

## PBI 2026-12-18-07: E2E の extension context 共有

### 実測 (2026-12-18 の CI run、全 4 ジョブ)

| 指標 | 値 |
|---|---:|
| 実行数 / ファイル実行数 | 233 / 75 (test ジョブ 185・50+6+6 ファイル、usability 48・13 ファイル) |
| テスト本体の合計 | 510.2s |
| 中央値 / 平均 / p90 / 最大 | 1.8s / 2.19s / 3.2s / 22.0s |
| 2 秒未満のテスト | 142 件 (192.8s) |
| test ジョブのシャード wall | 3m18s / 3m12s / 3m11s (67 / 63 / 55 tests) |
| usability ジョブの wall | 2m51s (48 tests) |

起動費の推定は 1 回あたり 0.6〜0.8s。根拠は「ほかに何もしていない」テストの
所要時間: `constant-time-compare-availability.spec.ts` 1 件 0.7s、
`pii-wasm-initialization.spec.ts` 1 件 0.9s、`service-worker-orchestration.spec.ts`
5 件が各 0.93s、`popup-version-display.spec.ts` 2 件が各 0.8s。これらは
`launchExtensionContext` の context 起動 + SW 登録待ち (200ms ポーリング、
`launchExtensionContext.ts:43-47,145-163`) だけで Test 本体がほぼ空。

### 原因系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ E2E の wall がテスト本体の合算に近いのか | 全 extension 系プロジェクトが `workers: 1` かつ `fullyParallel: false` (playwright.config.ts:105-106 ほか)。直列 | 並列度では解けない。1 テストの固定費を削る |
| 2 | なぜ `workers: 1` なのか | 許可 loopback 4 ポート (27123/27124/11434/1234) と `--host-resolver-rules` を複数ワーカーが取り合うため (localServers.ts:5-16、loopbackPorts.ts:11) | `workers` は触らない。シャードは別マシンなので可 |
| 3 | なぜ 3 シャードにしたのに本体が大きいのか | シャードは wall を 1/3 にするだけ。テスト本体 510.2s の総量は不変 | 削る対象は 1 件あたりの固定費 |
| 4 | なぜ 1 件あたり中央値 1.8s なのか | 142/233 が 2 秒未満。中身は軽い UI 操作で、時間の大半は毎回の extension 起動 | 起動回数を減らす |
| 5 | なぜ毎回起動するのか | fixture がすべて test スコープ。テストごとに `launchPersistentContext` + SW 待ち。worker スコープの fixture は 0 件 | ファイル単位の共有 fixture を新設 |
| 6 | なぜ worker スコープが無いのか | 初期実装がテストごとの完全な初期状態を優先し、共有時のリセット設計を持たなかった | リセット契約を PBI の中心に置く |
| 7 | なぜ 1 回の起動が高いのか | Chromium プロセス起動、extension 読込、SW 登録の待ち (最大 5s、200ms ポーリング) | 上限は「起動 1 回 x ファイル数」 |
| 8 | なぜ起動費を 0.6〜0.8s と推定できるのか | 起動以外がほぼ無いテストの実測がそのまま上限 (constant-time 0.7s、service-worker-orchestration 0.93s) | 「1.2s/件」の旧仮定を 0.7s に置換 |
| 9 | なぜ旧見積もりが −300s だったのか | 253 件 x 1.2s で「全件の起動費が消える」と仮定していた | 旧見積もりを撤回し、上限計算に直す |
| 10 | なぜその仮定が大きすぎたのか | ファイル単位で共有しても 75 ファイル分の起動は残る。上限は (233 − 75) x 0.7 ≒ 111s | 効果の上限を 111s (全ジョブ合算) と明記 |
| 11 | なぜ 253 ではなく 233 なのか | 2026-12-18 の変更で test ジョブが 185 件になり、usability 48 件と合わせて 233 実行 | 計測の分母を 233 とする |
| 12 | なぜ 111s がシャード wall の短縮にならないのか | 111s は 3 シャードに配分されるので、1 シャードあたりの上限は約 28s | 「1 シャードあたり 30 秒前後」を現実的な目標に |
| 13 | なぜさらに下がるのか | 起動を共有できない Group C (時間依存・暗号・SW フック・件数厳密) が多数ある | 到達可能な範囲をグループ分けして示す |
| 14 | なぜ Group C が共有できないのか | 5 秒実時間の滞在/スクロール、master password の KDF、同意撤回、alarm、SW グローバル書き換え、30 秒ログ窓が context の寿命で残る | opt-out を明示して既定は共有 |
| 15 | なぜ残るのか | storage.local / storage.session / SW メモリ / プロファイル (OPFS・SQLite) のどれかに書かれると context を閉じるまで消えない | 状態の置き場ごとにリセットを設計 |
| 16 | なぜ `clear_all` では足りないのか | `clear_all` は SQLite 行だけ (seeded-history-panel.fixture.ts:87-90)。settings ブロブ、saved_collections、保護キー、session は残る | 行以外のリセットを明記 |
| 17 | なぜ `addInitScript` の再適用で戻せないのか | context の init script は全ナビゲーションで走る。テスト中に変更した設定が reload で seed 値に戻り、永続化を確かめるテストが壊れる | 共有では seed を init script に置かない |
| 18 | なぜ seed を init script 以外で入れられるのか | `beforeSeed` から dashboard client / SW evaluate で storage を書く前例がある (regenerate-summary.spec.ts:176-185、privacyConsentSeed.ts:9-23) | SW evaluate ベースの seed に統一 |
| 19 | なぜ多くの spec は共有しやすいのか | dashboard-search-results、markdown-export、tag-cluster、domain-intel などは各テストで `clear_all` + seedRows を済ませている (各 spec の行番号は 07 の実装者向け注記) | Group A を先頭に置く |
| 20 | なぜ読取専用はさらに楽か | constant-time-compare-availability は SW evaluate の読み、popup-version-display / dashboard-navigation は表示のみ | Group A に含める |
| 21 | なぜ `i18n-layout` は丸ごと共有できないのか | describe ごとに `test.use({ locale })` を切り替える。`--lang` は起動引数なので config が変わったら再起動が要る | 起動オプションをキーにした再起動判定 |
| 22 | なぜ `archive-required-verification` の R2 も同様か | `timezoneId` は起動オプション。`launchExtensionContext` は現状転送していないが、入った時に備えキーに含める | 起動に効く値だけ key にする |
| 23 | なぜ既存の共有先例が 1 本あるのか | popup-fix09-25.spec.ts:56-78 が `beforeAll` で 1 context を 4 テストで共有し、fresh-consent の describe だけ別 context | 前例を fixture に昇格させる |
| 24 | なぜ前例が広がらなかったのか | spec ローカルの beforeAll に閉じており、リセット・計測・opt-out が共有されない | fixture 化して 1 箇所に集約 |
| 25 | なぜ共有時に page は使い回さないのか | console リスナーの累積、page 内グローバル (`__createdTabUrls` 等)、`page.addInitScript` の相互作用 | context だけ共有し page はテストごとに作る |
| 26 | なぜ page 作成は安いのか | 数十 ms 程度で、context 起動の 0.7s と比べ小さい。独立性を買うコストとして妥当 | 設計の既定にする |
| 27 | なぜ今も重複が残っているのか | usability 13 ファイル 48 テストが extension プロジェクト (testDir ./e2e + grep @extension) と usability ジョブの両方で走る。test ジョブ内で 94.3s | 10 として切り出し、先に片付ける |
| 28 | なぜ 2026-12-18 の変更で消えなかったのか | 消したのは「usability プロジェクトの重複選択」だけ。extension プロジェクトが usability ディレクトリを含むことは config コメントで許容されていた | 07 の実測に重複分 94.3s を含め、10 の完了を前提にする |
| 29 | なぜ重複除去 (10) を先にやるべきか | 94.3s は 3 シャードで約 31s/shard。07 の全効果 (約 28s/shard 上限) に匹敵し、config 1 行 + pin テストで済む | 実行順を 10 → 08 → 09 → 07 とする |
| 30 | なぜ起動共有の価値が下がっても PBI 07 を残すのか | 3m11s のうち 30s 前後は取れる。セットアップ (~50-60s/shard) の次に大きい未回収の固定費 | 旧見積もりを訂正した上で継続 |

### 検証系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ起動費を推定ではなく測れるのか | fixture で起動前後の時刻を記録し、起動回数と合計をテストの出力に載せられる | 計測フックを受け入れ基準に |
| 2 | なぜテスト時間の合計だけでは足りないのか | 現在のログは 1 テストの所要時間だけで、起動と本体を分離しない | 起動回数と起動合計を別に出す |
| 3 | なぜ起動回数を数えるのか | 効果は (テスト数 − 起動回数) x 起動費。回数が戻ると効果も戻る | 起動回数の退行検知を DoD に |
| 4 | なぜ退行検知を PBI に含めるのか | 新規 spec が共有を opt-out して増えると、じわじわ固定費が戻る | CI のログかテストで回数を可視化 |
| 5 | なぜ CI で測るのか | ローカル 8 コアと CI 4 vCPU で起動費が違う。比率だけ見て判断しない | 前後比較は CI のシャード wall とログ |
| 6 | なぜ原型を 3〜5 spec に限定するのか | リセット設計が固まる前に全件移すと、失敗の切り分けが不能になる | 実装手順に段階移行を明記 |
| 7 | なぜ Group A から始めるのか | 読取専用・自己初期化済みで、設計の欠陥が表面化しにくく、効果も見える | 手順 2 を Group A に限定 |
| 8 | なぜ Group A でも落ちうるのか | probe の session storage 有効化や console リスナーの累積が残りうる | 落とし穴に列挙 |
| 9 | なぜ console リスナーが累積するのか | page を共有すると `page.on('console')` の closure が前のテストの配列に書き続ける | page を毎テスト新規にする根拠 |
| 10 | なぜ page を新規にする方が安全か | リスナーと page 内グローバルは page 単位。context と page の寿命を分離する | 実装方針に固定 |
| 11 | なぜ「context 共有・page 新規」が妥当か | 起動費の主は browser process。page 生成は安い | 同上 |
| 12 | なぜ page 再利用の方が難しいのか | `page.addInitScript` や location、既存 DOM が状態を持つ | 検討しない |
| 13 | なぜ context の init script は共有と相性が悪いのか | テストが変えた値を reload のたびに seed 値へ戻す (原因系 17) | seed はテストごとに SW evaluate で |
| 14 | なぜ SW evaluate の seed が既存流儀と揃うのか | privacyConsentSeed.ts:9-23 と recording-traceId.spec.ts:74-92 が同じ方式 | 新しい seed を作らず再利用 |
| 15 | なぜリセット対象を列挙できるのか | storage.local の既知キー、storage.session、SQLite 行、OPFS/archive staging、alarms が全状態 | リセット表を 07 に付ける |
| 16 | なぜ全列挙は漏れるのか | 新機能がキーを足すたびに追従が要る | 全消し + 最小 seed を既定に |
| 17 | なぜ全消しが可能か | SW evaluate で `chrome.storage.local` と `session` を clear できる | 全消し + 固定 seed セット |
| 18 | なぜ全消しでも SW メモリは消えないのか | モジュール状態 (可用性キャッシュ、rate limit 窓、登録済みハンドラの closure) は SW process に残る | Group C に隔離する理由に |
| 19 | なぜ SW の再読込を挟まないのか | `chrome.runtime.reload()` 相当は起動費と同じ固定費を払う | 共有の利得を消すのでしない |
| 20 | なぜ Group B には機会があるのか | 設定と行を毎テスト書き直すテストは、全消し + seed (数十 ms) が起動 0.7s より安い | Group B を第 2 段階に |
| 21 | なぜ厳密な件数アサーションが罠か | 残存行があると総数がずれて落ちる (history-panel-ui の 25 件、log-import-tolerant の 2 件など) | clear_before_seed を既定 true に |
| 22 | なぜ順序依存テストを優先隔離するのか | onboarding-banner / popup-onboarding-flow は前のテストの書き込みに次のテストが依存する | opt-out の筆頭に |
| 23 | なぜ順序依存を共有で隠さないか | テスト順が変わると結果が変わるテストを作らない。共有を機に依存を直すか隔離する | opt-out 理由の記録を必須に |
| 24 | なぜ opt-out をコメントでなく型にするのか | 新規 spec も自動で恩恵を受ける。既定を共有にするため、外す意志を明示させる | fixture のオプション `shared: false` (案) |
| 25 | なぜ既定を共有にするのか | 共有し忘れの固定費が残るのを防ぐ。破壊する spec は落ちれば気づける | 同上 |
| 26 | なぜ 3 シャードと併用できるのか | シャードはファイル単位の配分。ファイル内の起動回数を減らすのは独立 | 設定変更なし |
| 27 | なぜ共有後のシャード偏りを見るのか | ファイルの長さが変わるので 3m18/3m12/3m11 の均衡が崩れ、最長シャードが wall を決める | 実装後の wall 比較を 3 シャードで |
| 28 | なぜ test ジョブ以外も測るのか | usability ジョブと extension-heavy も同じ fixture を使う。片方だけ良くなっても全体は変わらない | test / usability 両方の前後を記録 |
| 29 | なぜ共有で落ちる spec を戻すのを許すのか | 無理な共有で flaky を作る方が有害 | 受け入れ基準に明記 |
| 30 | なぜ DoD に前後比較を入れるのか | 効果が目標 (1 シャード 20〜30s) に出ないなら、共有を広げず PBI の結論を変える | 数値目標と一緒に |

### 設計系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ worker スコープ fixture ではなくファイル単位か | worker は複数ファイルを連続で回す。worker スコープはファイルをまたぐ。起動はファイルごとに分けたい | testInfo.file + 起動オプションをキーに再起動 |
| 2 | なぜ manager を fixture にするのか | 掃除を Playwright のライフサイクルに任せられる。テストが直接 close しなくてよい | worker スコープの manager + test スコープの context |
| 3 | なぜ失敗時にワーカーが作り直されるのが都合よいか | 失敗で汚れた context が次に漏れない。retries: 0 なので再実行の懸念もない | 失敗時の自己回復として記述 |
| 4 | なぜ key に起動オプションを含めるのか | `i18n-layout` の locale 切替で再起動が要る | locale を key に |
| 5 | なぜコード変更に気づく仕組みが要るのか | locale 以外のオプションが増えた時に共有の前提が崩れる | 起動に効く値だけ key に入れる |
| 6 | なぜ既存 fixture の既定をいきなり変えないのか | 既存 spec を一度に移すと切り分け不能 | 新しい shared fixture を並置し段階移行 |
| 7 | なぜ別モジュール名にするのか | popup-shared / dashboard-shared の命名慣習と揃い、既存 fixture を壊さない | `extension-shared.fixture.ts` (案) |
| 8 | なぜ page をテストごとに作るか | 検証系 9-12 | 実装方針に固定 |
| 9 | なぜ共有時に addInitScript の seed を使わないか | 検証系 13 | 共有 fixture では seed を beforeEach の storage 書き込みに |
| 10 | なぜ SW evaluate で書くか | page 生成前でも書ける。既存前例がある | 実装手順に明記 |
| 11 | なぜ既存 seedPrivacyConsent を使うか | 同意の署名ロジックが 1 箇所。二重実装で parity が崩れる | 再利用を明記 |
| 12 | なぜ clear_before_seed の既定を true にするか | 残存行による件数差を既定で防ぐ | 受け入れ基準 |
| 13 | なぜ settings も既定でリセットするか | テストが domain filter、provider 選択、onboarding を書く | 同上 |
| 14 | なぜ全設定リセットが安全か | 必要な設定は seed 側で明示する。既定依存のテストは既定に戻るのが期待どおり | 同上 |
| 15 | なぜ migration 状態を消さないよう注意するのか | `yasumaro_migration_status` を消すと migration が再走し、seed 手順が崩れる | 落とし穴に明記 |
| 16 | なぜ「全消し + 固定 seed」が単純か | キー追加に追従しなくてよい。migration 再走を吸収する seed セットを fixture が持つ | 設計方針 |
| 17 | なぜ 07 と 10 を分けるか | 10 は config の testIgnore 1 行で解ける。07 の計測を汚さない | 10 を別 PBI に |
| 18 | なぜ 10 を先にやるか | 94.3s は 07 の全効果に匹敵し、リスク最小 | 実行順 10 → 08 → 09 → 07 |
| 19 | なぜ 07 と 09 を独立に保つか | 07 は「起動を何回するか」、09 は「起動の仕方」 | 09 を別 PBI に |
| 20 | なぜ 09 を混ぜないか | 09 は interaction 全 24 件を headed に変え、CI の時間と安定性への影響を別に測る | 同上 |
| 21 | なぜ 07 の目標が 20〜30s/shard で十分か | test ジョブ 3m11s → 約 2m40s。セットアップ 50-60s は別のレバー | 効果見積もりに明記 |
| 22 | なぜシャード数を増やさないのか | ランナー費が増える。まず重複と固定費を削る | 却下案に |
| 23 | なぜ起動費を 0 にできないのか | ファイルごとの最初のテストでは起動が要る | 上限の説明 |
| 24 | なぜ既存 popup-fix09-25 の流儀を広げないか | launch/close が spec にコピーされ、リセットと計測が共有されない | fixture 化の理由 |
| 25 | なぜ `test.use` の panelSeedParams を維持するか | 既存 spec の書き方を変えず、fixture がテストごとに読んでリセットできる | 既存 API を保つ |
| 26 | なぜ Group C を明示リストにするか | extension-heavy 全 6、暗号・ロック系約 8、SW フック・時間依存約 6 が対象 | 隔離リストを PBI に置く |
| 27 | なぜ隔離リストを定期見直しするか | 状態リセットの API が整えば隔離理由が消える | 運用メモ |
| 28 | なぜ opt-out の理由をコメントに残すか | 次に見た人が隔離を外してよいか判断できる | 受け入れ基準 |
| 29 | なぜ前後比較を PR 本文に載せるか | 見込み効果が出たかどうかを後から検証できる | DoD に |
| 30 | なぜ全件共有を目的化しないか | 目的は wall 短縮。分離を残す方が flaky を減らす | 落とし穴と注記 |

---

## PBI 2026-12-18-08: オンデバイス AI 依存の Ask 履歴 E2E (旧「擬似 AI サーバ」)

### 調査で判明した前提の誤り

初版の PBI は「4 件はすべて実モデルが要るので、ループバックの擬似 HTTP サーバを
立てて設定を向ける」としていたが、実際は 3 点で違った。

1. ask-history の回答生成は `mode: 'local_only'` 固定 (`askHistoryHandlers.ts:187-191`)。
   `FallbackAIService` → `LocalAIService` → `BuiltInAiProvider` → `BuiltInAIClient` と進み、
   `LocalAIService` は `ai_provider` 等の設定を読まずに BuiltInAiProvider を直接作る
   (`LocalAIService.ts:41-50`)。HTTP リクエストは一切発生しない。
   代替の届く境界は Service Worker の `globalThis.LanguageModel` (`builtInAIClient.ts:151,219`)。
   `BuiltInAIClient` は呼び出し時に毎回 `globalThis.LanguageModel` を読み、可用性キャッシュは
   初期 `null` (`builtInAIClient.ts:140`)。
2. 調査レポートの 2 件 (`history-panel-ui.spec.ts:142-315`) は AI を一切呼ばない。
   `researchReportGenerator.ts:156-190` が seed 済みの行から 4 セクションの Markdown を
   組み立てるだけで、依存も sqliteClient / repo / obsidian / downloadMarkdown のみ。
   落ちた理由は headed 起動での SW 起点 `chrome.downloads.download` が
   headless Chromium の `page.waitForEvent('download')` に流れないこと。
   `launchExtensionContext` は `launchPersistentContext` を headless を渡さずに呼び、
   Playwright の既定は `true` (types.d.ts:17870)。`interaction` プロジェクトの
   `headless: false` は手動 context 起動には効かない。
3. 2026-12-18 に 4 件へ付けた `@requires-ai` は、レポート 2 件については誤り。
   ask-history 2 件だけが実際に on-device AI を要する (正しいタグ)。レポート 2 件は
   `@headed-only` に直し、09 へ分ける。

### 原因系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ 4 件が CI で落ちたか | 実モデル/headed ダウンロードを要求し、CI にその環境が無い | 原因別に分割 |
| 2 | なぜ今回選ばれるようになったか | project の明示指定で、`@interaction` 単独の 4 件が対象に入った | 選ぶ側の条件を見直すきっかけ |
| 3 | なぜ以前は一致しなかったか | 4 件は @interaction だけで @extension も @a11y も持たない | タグで自動選択されない状態を発見 |
| 4 | なぜタグが @interaction だけか | chrome.* のほか headed/実モデルを要するテストを interaction に置いた | interaction プロジェクトの境界を整理する必要性 |
| 5 | なぜ ask-history 2 件が落ちたか | 回答生成が local_only 固定で on-device モデルを呼ぶ。CI の Chromium にモデルが無い | SW の LanguageModel を差し替える |
| 6 | なぜ local_only 固定か | 質問と抜粋を外部 AI に送らないプライバシー設計 (askHistoryHandlers.ts:187-191) | production のルーティングは変えない |
| 7 | なぜ初版で HTTP 擬似サーバと誤解したか | `mode` の分岐と `LocalAIService` が provider 設定を読まないことを確認していなかった | 分析結果で初版を撤回 |
| 8 | なぜ HTTP サーバでは届かないのか | ask 経路に fetch が無い。LanguageModel は SW の globalThis を直接読む | 差し替え対象を globalThis に |
| 9 | なぜ SW の globalThis にテストから届くのか | `context.serviceWorkers()[0].evaluate` の既存前例 (recording-traceId.spec.ts:74-92、e2eProbe.ts:39-43) | fixture で SW evaluate を使う |
| 10 | なぜ LanguageModel 差し替えが成立するか | 呼び出し時に globalThis を読み、キャッシュは最初の判定まで null | 初回呼び出し前に注入する |
| 11 | なぜ「初回前」が条件か | 一度 `unavailable` と判定されるとキャッシュされて再判定されない | 注入タイミングを手順に明記 |
| 12 | なぜ起動時に判定されていないと言えるか | `getAvailability` の呼び出し元は LocalAIService / BuiltInAiProvider のみ。SW 起動コードから呼ばれない | options page を開く前に注入する |
| 13 | なぜ注入が消えることがあるか | globalThis は SW のメモリ。MV3 のアイドル終了やクラッシュで失われる | 注入はテスト直前。SW 生存を確認 |
| 14 | なぜ fake に引用の細工が要らないか | 引用は handler が evidence をそのまま返す (askHistoryHandlers.ts:196) | fake は非空文字列を返せばよい |
| 15 | なぜ回答の最低長を気にしなくてよいか | 失敗条件は「失敗」か「空文字」(askHistoryHandlers.ts:192-194) | fake の応答は 1 行で足りる |
| 16 | なぜ 2 件目の collection テストも同じか | コレクションは SQLite 検索のスコープで evidence を絞る。AI へは質問と抜粋だけ渡る | 同じ fixture を 2 件に適用 |
| 17 | なぜレポート 2 件は AI でないのか | researchReportGenerator の依存に AIService が無い (researchReportGenerator.ts:82-90) | 09 に分離 |
| 18 | なぜレポート 2 件が落ちたのか | 生成は成功し、SW 起点ダウンロードが headless では page の download イベントに出ない | 09 の受け入れ基準 |
| 19 | なぜ headless なのか | `launchExtensionContext` が headless を渡さない。既定は true | 09 で転送を検討 |
| 20 | なぜ config の `headless: false` が効かないのか | 手動 `launchPersistentContext` は Playwright の `use` を読まない | 09 の実装者向け注記 |
| 21 | なぜ他の interaction テストは通るのか | headless でも chrome.* が動くものは通る。ダウンロードだけが headed を要した | headed 化の影響範囲を 09 で測る |
| 22 | なぜ 4 件は昨日まで未実行だったのか | @interaction 単独でどの選択子にも一致しなかった | 08/09 の動機 |
| 23 | なぜ昨日 @requires-ai を一括で付けたのか | 4 件の失敗を止めることを優先し、原因の違いを見分けなかった | タグと文面の誤りを今日直す |
| 24 | なぜ一括タグが不正確か | レポート 2 件は AI を呼ばない。原因は headed 起動 | `@headed-only` に分離 |
| 25 | なぜ 08 と 09 を分けるのか | 08 は production 変更なしのテスト都合。09 は interaction 全件の headed 化で波及が広い | 独立 PBI に |
| 26 | なぜ 08 は production 変更ゼロで済むのか | SW evaluate が既存のハーネス手段 | 08 の受け入れ基準 |
| 27 | なぜ probe ビルドの seam を足さないか | テスト用に production のルーティングを増やさない。globalThis で足りる | 却下案 |
| 28 | なぜ既存 3 spec の OpenAI モックを共通化しないか | 08 は HTTP を使わない。触ると 3 spec の pin をやり直す必要がある | 範囲外 |
| 29 | なぜ見積もりが下がるのか | 初版 5 SP は loopback サーバ + 設定 seed + 4 件の経路切替を数えていた。実際は SW への注入 1 本 + 2 件のタグ外し + pin 更新 | 3 SP に改定 |
| 30 | なぜ 08 を 07 より先にやるか | 「CI で回っていないテストを回す」価値が高く、リスクが小さい。07 は壁時計短縮で効果 20〜30s/shard | 実行順を 10 → 08 → 09 → 07 に |

### 検証系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ Red を先に取れるか | fake なしで 2 件が CI で落ちることは 2026-12-18 の shard 3 で実測済み | 実装手順に Red の記録 |
| 2 | なぜ fake で Green でも確認範囲を限定するか | 検証できるのは配線 (local_only ルーティング → BuiltInAIClient → answer 描画 → citations 描画)。モデル品質は対象外 | テスト戦略に明記 |
| 3 | なぜ失敗系を 1 件足すか | `availability()` が `unavailable` を返すと既存の案内メッセージが出る経路を fake で試せる | 受け入れ基準に失敗系 |
| 4 | なぜ回答文を一意にするか | 回答が DB の summary でなく fake 由来であることを assert できる | 既定回答文を定数化 |
| 5 | なぜ prompt に渡った中身を見るか | fake の prompt 引数を記録し、質問文と evidence の抜粋が実際に渡ったことを確かめる | fake に記録を持たせる |
| 6 | なぜ prompt の記録が evidence 組み立ての検証になるか | askEvidence.ts:138-150 のプロンプト組み立てが壊れたら気づける | 受け入れ基準 |
| 7 | なぜ 2 件目のスコープ検証は既存 assert で足りるか | citations の数と ID を見ている。fake は回答文字列だけ返す | 既存 assert を維持 |
| 8 | なぜ時間予算を短くしないか | 実モデル実行時の 60s / 90s poll を短くすると実環境の遅さを隠す | 落とし穴に明記 |
| 9 | なぜ未注入のケースを pin するか | fake が外れた時に既存の unavailable 案内へ落ちることを固定できる | 失敗系のテストで担保 |
| 10 | なぜ globalThis への注入は後始末が要るか | 同一 SW が生き続けると他のテストにも fake が残る | afterEach で復元 |
| 11 | なぜ復元方法が 2 通り要るか | CI では元が undefined なので削除で足りる。実モデルがある手元では元値を退避して戻す | 元値を保存して戻す |
| 12 | なぜ実モデル環境を壊さない配慮が要るか | 手元で同じ spec を実モデルで回す導線を残すため | オプトインで fake を無効化 |
| 13 | なぜ実モデル実行の導線を残すか | fake は配線の検証。モデル出力の確認は手元の役割 | テストガイドに手順 |
| 14 | なぜ fake の型を LanguageModelGlobal に合わせるか | `availability(expectedOutputs)`、`create()`、session の `prompt` / `destroy` / `oncontextoverflow` の形が合わないと実行時で落ちる | fake の shape を PBI に記載 |
| 15 | なぜ session に contextWindow を持たせるか | builtInAIClient が undefined をフォールバックするが、実 shape に近づけると切り詰め経路も自然 | 実装者向け注記 |
| 16 | なぜタグを外す時に pin も直す必要があるか | tests-workflow-shape.test.ts:94-106 が ask-history / history-panel-ui のタグ存在と CI の `--grep-invert @requires-ai` を pin している | 実装手順に pin 更新 |
| 17 | なぜ 09 の除外を壊さないか | CI の除外は `@requires-ai|@headed-only` の 2 タグ指定。ask-history 自身のタグだけ外す | 互いの境界を明記 |
| 18 | なぜ pass 数の増加で CI 実行を確認するか | test ジョブの延べ実行が 185 → 187 になる | DoD に件数確認 |
| 19 | なぜ Green 時の所要時間を見るか | expect.poll があるので、fake が効かないと失敗時は 90s 待つ。Green で数秒なら即答が効いている | 実装者向け注記 |
| 20 | なぜシャードの偏りを見るか | 2 件は interaction のファイル。乗るシャードの wall が 3m11s を超えないことを確認 | DoD |
| 21 | なぜ手元と CI で速度差が出ないと言えるか | fake は即答。モデル有無に依存しない | 計測の単純さ |
| 22 | なぜ fake の availability 呼び出しを数えるか | キャッシュの挙動と、注入前に一度も判定されていないことの証拠 | fake に記録 |
| 23 | なぜ「注入前に判定されていた」ら困るか | キャッシュが `unavailable` で固定され、注入しても使われない | 注入位置を fixture の先頭に |
| 24 | なぜ fixture の先頭で注入できるか | seededHistoryPanel は options page を開く前に context を用意する。ask は click 後に発火する | 実装手順に注入位置 |
| 25 | なぜ afterEach で SW を触ってよいか | SW が生きている前提で、死んでいれば何もしないようガードする | 落とし穴 |
| 26 | なぜレポート 2 件を 08 の検証に含めないか | AI と無関係。09 の実装後、headed 化された CI で直接回す | 範囲を明記 |
| 27 | なぜ 08 の実装後も `@requires-ai` タグを残す可能性があるか | 将来 built-in AI 依存のテストを増やす時に同じ扱いをする。残すべきものだけ残す | タグ運用 |
| 28 | なぜ 08 で新規テストを過剰に増やさないか | 既存 2 件が実モデルなしで回ることに加え、失敗系と prompt 記録で十分 | テスト戦略 |
| 29 | なぜ CI の pass 数を PR 本文に書くか | 実行されたことを実行ログの件数で示せる | DoD |
| 30 | なぜ `npm run validate` を回すか | pin テストの更新が型・lint と整合することを確認 | 実装手順 |

### 設計系 (30)

| # | なぜ (問い) | 答 (根拠) | PBI への反映 |
|---|---|---|---|
| 1 | なぜ新 fixture を用意するか | 注入と復元、記録を 1 箇所に集約。spec から CDP の詳細を隠す | `fakeBuiltInAi` フィクスチャ (案) |
| 2 | なぜ名前を「fake BuiltIn AI」にするか | 実体は SW の LanguageModel の擬似。HTTP モック (regenerate-summary 等) と区別する | 命名 |
| 3 | なぜ localServers.ts を触らないか | 08 に HTTP は不要。3 spec と共有する部分を触ると回帰確認が増える | 範囲外 |
| 4 | なぜ production を変えないか | local_only 固定は仕様。テスト都合で業務ルーティングを変えない | 受け入れ基準 |
| 5 | なぜ probe ビルドにも頼らないか | OW_E2E_PROBE は recording probe 用。SW evaluate は既存のテスト実行でどのビルドでも使えている | 実装方針 |
| 6 | なぜ globalThis 差し替えが「外の境界」のモックと言えるか | ブラウザ API という外部境界の差し替えで、モジュール内部の関数の差し替えではない | テスト設計の説明 |
| 7 | なぜ内部モジュールはモックしないか | バンドルされた SW のモジュールに外から届かない | 同上 |
| 8 | なぜ fake で Green になる合確信があるか | 実モデルなしで落ちた原因は availability が unavailable を返すこと。fake は available を返し prompt で文字列を返す。handler は非空を条件に answer を返す | 実装手順 |
| 9 | なぜ fake の応答が citations を変えないか | citations は handler が evidence をそのまま返す | 実装者向け注記 |
| 10 | なぜ no-evidence のテストが壊れないか | evidence 0 件の時点で AI を呼ばず no_evidence を返す (askHistoryHandlers.ts:177-185) | 落とし穴で明記 |
| 11 | なぜ 09 が入っても 08 が不要にならないか | headless/headed と LanguageModel の有無は別軸。headed でも CI にモデルは無い | 09 との独立性 |
| 12 | なぜ 09 の headed 化で実モデルが入るわけでないか | モデルは 22 GiB のディスクとブラウザのプロファイルを要する (browserSupport.ts:36-42)。Playwright の chromium に同梱されない | 同上 |
| 13 | なぜ将来モデルが入っても fake を残すか | モデル出力は確率的。CI の合否に使うと flaky | 運用メモ |
| 14 | なぜ実モデル確認は手動に残すか | 品質は CI の範囲外 | テストガイド |
| 15 | なぜテストから回答を指定できるとよいか | 引用の期待値を固定し、fake 由来の回答を厳密に assert できる | 受け入れ基準 |
| 16 | なぜ既定回答文を定数化するか | spec の literals を散らさず、1 箇所で由来を保証する | 実装 |
| 17 | なぜ 2 件を同じ fixture で回せるか | どちらも SW の globalThis を差し替えるだけ | 実装 |
| 18 | なぜレポート 2 件を 08 から外すか | AI を呼ばない。fake を入れても無関係 | 09 へ |
| 19 | なぜ 09 のタグを `@headed-only` にするか | headed 起動でのみ通ることを事実として表す | 09 の受け入れ基準 |
| 20 | なぜ CI の除外を 2 タグにするか | 両方とも CI で回せない現実を明示し、後で外し忘れない | tests.yml 更新 |
| 21 | なぜ 08 実装後に @requires-ai を消すか | ask-history 2 件は fake で CI で回るため | 受け入れ基準 |
| 22 | なぜ今のタグ付け替えだけ先にやるか | `@requires-ai` はレポート 2 件について事実と違う。昨日の変更の誤りを今日直す | 今回合わせて更新 |
| 23 | なぜ見積もりを 3 SP にするか | fixture 1 本 + spec 2 件のタグ外し + pin 更新。実機確認不要 | 見積もり |
| 24 | なぜ RICE をやり直すか | C (工数) が 5→3 に下がり、I は CI で 2 件回る価値 | PBI に記録 |
| 25 | なぜ 08 を 07 より先にするか | 価値/リスク比が良い | 実行順 |
| 26 | なぜ 08 の完了を「タグを外して CI が緑」で定義するか | 回っていることの証拠が CI そのもの | 受け入れ基準 |
| 27 | なぜ 09・10 を別 PBI にするか | 原因が別個。1 PBI 1 原因で戻しやすい | 分割 |
| 28 | なぜ 10 (usability 重複) は PBI にする価値があるか | test ジョブ 94.3s の削減は 07 の全効果より大きい。config 1 行 + pin | 10 の作成 |
| 29 | なぜ今回は実装せず PBI 更新に留めるか | 今回の依頼は残件 2 件の分析と更新 | 実施範囲 |
| 30 | なぜ分析全文を dev-docs に残すか | 要約だけでは根拠 (file:line と実測) が失われ、判断を再現できない | 本ファイル |

---

## 今回の分析から生まれた PBI

| PBI | 内容 | 原因 | SP |
|---|---|---|---:|
| 08 (更新) | ask-history 2 件を SW の擬似 LanguageModel で CI に戻す | on-device AI 固定経路 | 3 |
| 09 (新規) | レポート 2 件の headed 起動と `@headed-only` タグ | `launchExtensionContext` が headless を転送しない | 3 |
| 10 (新規) | usability 48 テストが test ジョブでも走るのを止める | extension プロジェクトが usability ディレクトリを含む | 1 |
| 07 (更新) | E2E context の共有 | 1 テスト 1 context の固定費 | 8 |

実行順 (効果/リスク): 10 (1 SP、約 31s/shard + usability ジョブの重複解消) →
08 (3 SP、CI に 2 件追加) → 09 (3 SP、headed 化と 2 件追加) → 07 (8 SP、
1 シャード 20〜30s 短縮)。
