# PBI: E2E の extension context をファイル単位で共有して起動固定費を削る

## ユーザーストーリー
変更を出す開発者として、E2E の待ち時間をテストの中身に見合う長さにしてほしい。なぜなら、1 テストあたり中央値 1.8 秒のうち 0.6〜0.8 秒は毎回の extension 起動に消えており、テストを足すほど待ち時間だけが増えるから。

## ビジネス価値
- test ジョブ (3 シャード) の 1 シャードあたり 20〜30 秒、usability ジョブで 15〜25 秒程度の短縮余地 (2026-12-19 の再分析。旧「−300 秒」は撤回)
- 測定方法: 前後で CI の 3 シャード wall、起動回数、テスト本体会計を記録する

## 実測 (2026-12-18 の CI run 50307777356、全 4 ジョブ)

| 指標 | 値 |
|---|---:|
| 実行数 / ファイル実行数 | 233 / 75 (test ジョブ 185 件 62 ファイル、usability ジョブ 48 件 13 ファイル) |
| テスト本体の合計 | 510.2s |
| 中央値 / 平均 / p90 / 最大 | 1.8s / 2.19s / 3.2s / 22.0s |
| 2 秒未満のテスト | 142 件 (192.8s) |
| test ジョブのシャード wall | 3m18s / 3m12s / 3m11s (67 / 63 / 55 tests) |
| usability ジョブの wall | 2m51s (48 tests) |
| 1 回の起動費の推定 | 0.6〜0.8s |

起動費の根拠は、ほかに何もしていないテストの実測: `constant-time-compare-availability.spec.ts` 1 件 0.7s、`pii-wasm-initialization.spec.ts` 1 件 0.9s、`service-worker-orchestration.spec.ts` 5 件が各 0.93s、`popup-version-display.spec.ts` 2 件が各 0.8s。context 起動 (Chromium プロセス + extension 読込 + SW 登録待ち 200ms ポーリング、`testDir/e2e/fixtures/launchExtensionContext.ts:43-47,145-163`) の費目が大半。

理論上限は (テスト数 − ファイル数) x 起動費 (2026-12-18 の 233 実行 / 75 ファイル実行の時点):
- 全ジョブ合算: (233 − 75) x 0.7 ≒ 111s
- test ジョブ (3 シャード配分): (185 − 62) x 0.7 ≒ 86s → 1 シャードあたり約 28s が上限
- 起動を共有できない Group C を除いた現実的な到達点: 1 シャード 20〜30 秒 / usability ジョブ 15〜25 秒

**PBI 2026-12-18-10 完了後 (2026-12-19) のベースライン**: test ジョブ 137 実行 / 49 ファイル実行
(extension 99・extension-heavy 18・interaction 20)、usability ジョブ 48 実行 / 13 ファイル実行。
合計 185 実行 / 62 ファイル実行で、上限は (185 − 62) x 0.7 ≒ 86s、test ジョブ分は
(137 − 49) x 0.7 ≒ 62s → 1 シャード約 20s。旧 233 実行の数値は重複除去前の記録として残す。
また、重複除去後は test ジョブの最長シャードが shard 3 (本体 2.0m、shard 1 は 1.4m) と
偏っており、壁時計は最大シャードで決まる。07 の計測では平均ではなく最大シャードを見る。

## BDD受け入れシナリオ

```gherkin
Scenario: 同じファイル内の複数テストが context を共有する
  Given 共有 fixture を使う spec ファイルがある
  When  そのファイルのテストを順に実行する
  Then  起動はファイルあたり 1 回に収まる
  And   各テストは page を新しく作り、前のテストの storage や row を観測しない

Scenario: 起動オプションが変わる describe では再起動する
  Given 同じファイル内で locale を切り替える describe がある
  When  次の describe のテストを実行する
  Then  起動オプションが変わるので context を立て直す

Scenario: 共有が安全でない spec は従来どおり分離される
  Given テストが extension の storage やブラウザ状態を復元不能に変える、または実時間に依存する
  When  その spec を実行する
  Then  テストごとに新しい context が起動される (opt-out を明示し、理由をコメントに残す)

Scenario: 計測が退行を検知する
  Given 共有 fixture を使う実装がある
  When  E2E を実行する
  Then  起動回数とテスト本体会計が出力される
  And   起動回数がテスト数を超えることはなく、共有 opt-out の増加がログから読める
```

## 受け入れ基準
- [ ] ファイル単位の共有 fixture が追加される (`testDir/e2e/fixtures/extension-shared.fixture.ts` 案)。key は `testInfo.file` + 起動に効くオプション (locale 等) で、key が変わったら context を立て直す
- [ ] 共有 fixture は context だけを共有し、page はテストごとに新規作成する
- [ ] 共有時はテスト間のリセットが既定で行われる: SQLite 行は `clear_before_seed` 既定 true、`settings` ブロブと `chrome.storage.session` は「全消し + 最小 seed」、migration 状態 (`yasumaro_migration_status` 等) は削除せず再 seed する
- [ ] seed を context の `addInitScript` に置かない (reload で変更が戻り、永続化テストが壊れるため)。SW evaluate (`privacyConsentSeed.ts:9-23` の流儀) で書く
- [ ] opt-out（共有しない）を新設の spec から明示でき、既定は共有になっている
- [ ] 起動回数・起動合計・テスト本体会計が計測として出力され、退行時に気づける
- [ ] 段階移行: Group A の 3〜5 spec で原型 → Group A 残り → Group B の順。各段階でフル E2E (3 シャード) を回す
- [ ] `testDir/e2e` の主要 spec が緑のまま。共有で落ちる spec は opt-out にして理由をコメントに残す
- [ ] シャード数と `workers: 1` の制約 (許可 loopback 4 ポート) を壊さない
- [ ] `npm run validate` が通る

## テスト戦略
- Red: 共有 fixture を使う最小 spec で、2 つ目のテストが 1 つ目の storage 書き込みを見てしまうことを再現する
- Green: リセット (全消し + 最小 seed) を入れて通す
- 退行: 起動回数・本体合計を記録し、共有 opt-out が増えたら気づけるようにする
- E2E: Group A → Group B の順に移し、各段階で 3 シャードの wall とテスト本体合計を前後比較する

## 見積もり
8 SP (段階移行込み) / 依存: PBI 2026-12-18-10 (usability 重複の除去) の完了後に計測すると、07 の効果と重複除去の効果が混ざらない。PBI 2026-12-18-09 (headed 起動オプション) とは実装ファイルが重なるが独立。

## 技術的考慮事項
- **なぜなぜ分析 30 回 x 3 視点**: 全文は `dev-docs/whywhy-2026-12-19-e2e-remaining-pbis.md`。要約: E2E の壁時計は 1 テスト 1 context の固定費 (0.6〜0.8s/件) に支配され、しかも `workers: 1` は loopback 4 ポート制約なので並列度では解けない。旧見積もりの「全件の起動費が消える (−300 秒)」は誤りで、ファイルごとの起動は残るため上限は (233 − 75) x 0.7 ≒ 111s、3 シャード配分で 1 シャード約 28s。現実的には Group C (時間依存・暗号・SW フック・件数厳密) を隔離したまま Group A/B を共有して 1 シャード 20〜30 秒。中核の制約は「storage/SW 状態のリセット方式」であり、共有の成否は fixture のリセット設計で決まる。
- **Group A (共有しやすい)**: 読取専用または各テストが `clear_all` + seedRows を済ませる spec。例: `usability/dashboard-search-results.spec.ts`、`usability/dashboard-markdown-export.spec.ts`、`usability/dashboard-tag-cluster.spec.ts`、`domain-intel.spec.ts`、`tag-cluster.spec.ts`、`similarity-cluster.spec.ts`、`usability/a11y-usability.spec.ts`、`usability/dashboard-navigation.spec.ts`、`constant-time-compare-availability.spec.ts`、`storage-quota-exemption.spec.ts`、`service-worker-orchestration.spec.ts`、`popup-pbi27.spec.ts`、`popup-version-display.spec.ts`、`cleansing-preview-confirm.spec.ts`、`usability/dashboard-issue-report.spec.ts`、`usability/popup-record-flow.spec.ts`、`usability/popup-a11y-keyboard.spec.ts`、`opfs-fts5-search.spec.ts`、`wasm-boundary-comprehensive.spec.ts`、`dashboard-category-filter.spec.ts`。
- **Group B (リセット次第)**: `history-panel-ui.spec.ts`、`regenerate-summary.spec.ts`、`ask-history-panel.spec.ts`、`research-report-panel.spec.ts`、`saved-collections-panel.spec.ts`、`privacy-delete-all-data.spec.ts`、`dashboard-sustainable-maintenance.spec.ts`、`usability/task-friction-metrics.spec.ts`、`usability/dashboard-task-flows.spec.ts`、`usability/dashboard-error-recovery.spec.ts` (setOffline の復帰あり)、`usability/popup-onboarding-flow.spec.ts`、`onboarding-banner.spec.ts`、`extension.spec.ts` の interaction 部、`privacy-consent.spec.ts` の interaction 部。
- **Group C (隔離を維持)**: extension-heavy 6 ファイルすべて (`content-script-recording`、`capture-late-rescan`、`overcut-guard-recording`、`recording-traceId`、`session-timeline-reminders`、`manual-entry-routes`)、master password / lock 系 (`session-lock-fanout`、`master-password-lock-ux`、`master-password-forgot-recovery`、`dashboard-master-password-reencrypt`、`encrypted-backup-split`、`log-import-ai-repair`)、件数厳密・アーカイブ系 (`log-import-tolerant`、`dashboard-archive`、`archive-required-verification`、`archive-recommended-verification`)、`probe-diagnosis`、`webhook-egress`、`gist-egress`、`popup-fix09-25` の fresh-consent describe。
- **起動オプションの key**: `locale` は `i18n-layout.spec.ts:25-27` で describe ごとに変わる。`timezoneId` は `archive-required-verification.spec.ts:128-136` が使うが `launchExtensionContext` は現状転送していない (PBI 09 の隣接話題)。起動に効く値だけを key に含める。
- **シャード連携**: 共有はファイル内の起動回数を減らすだけで、シャード割り当て (ファイル単位) は変えない。共有後のファイル長が変わるため、3 シャードの均衡 (現在 3m18/3m12/3m11) を実装後に再確認する。
- **計測の見方**: ローカル 8 コアと CI 4 vCPU で起動費が違う。合否は CI のシャード wall と本体合計で判定し、ローカル値は比率の確認だけに使う。

## 実装者向け注記

### 現状コードの確認 (着手前に必ず実行すること)
```bash
grep -rn "scope: 'worker'" testDir/   # 0 件が現状
grep -n "workers:" testDir/playwright.config.ts
grep -n "launchPersistentContext\|waitForServiceWorker\|SERVICE_WORKER_POLL" testDir/e2e/fixtures/launchExtensionContext.ts
grep -n "SeededPanelParams\|clearBeforeSeed\|seedConsent" testDir/e2e/fixtures/seeded-history-panel.fixture.ts
grep -rn "beforeAll" testDir/e2e/popup-fix09-25.spec.ts
```
確認結果 (2026-12-18):
- worker スコープ fixture は 0 件。全 fixture が test スコープで、1 テスト 1 context
- `launchExtensionContext` は `launchPersistentContext('', {...})` を headless を渡さずに呼ぶ (`launchExtensionContext.ts:171-209`)。SW 待ちは 200ms ポーリング、最大 5s (`:43-47,145-163`)
- `SeededPanelParams` は `rows / rowText / seedConsent / clearBeforeSeed / onPage / beforeSeed` (`seeded-history-panel.fixture.ts:56-63`)。`clearBeforeSeed` は SQLite 行だけを消す (`:87-90`)
- `popup-fix09-25.spec.ts:56-78` が `beforeAll` で 1 context を 4 テストで共有する唯一の先例
- `workers: 1` は extension / extension-heavy / interaction / usability の各プロジェクトと CI グローバルの両方 (`playwright.config.ts:31,105-106,133-134,147-148,162-163,179-180`)。`retries: 0` (`:24-27`)
- usability 13 ファイル 48 テストは extension プロジェクトにも含まれる (testDir ./e2e + grep @extension)。PBI 10 で直すまで 07 の計測に重複分が乗る

### 実装手順
1. PBI 2026-12-18-10 を先に完了する (usability 重複 94.3s の除去)
2. `extension-shared.fixture.ts` に worker スコープの context manager とテストスコープの `context` を追加する。key は `testInfo.file` と起動に効くオプション (locale 等)
3. テスト間リセット (beforeEach) を実装する: 行の `clear_all`、`chrome.storage.local` の全消し + 最小 seed、`chrome.storage.session` の消去、migration 状態の再 seed。seed は SW evaluate で行い、`privacyConsentSeed.ts` の署名ロジックを再利用する
4. Group A から 3〜5 spec を移し、フル E2E で起動回数・本体合計・シャード wall を前後比較する
5. Group A 残り、次に Group B を移す。共有で落ちた spec は opt-out にして理由をコメントに残す
6. 計測 (起動回数・起動合計・本体合計) を fixture から出力し、CI ログで読めるようにする
7. `dev-docs/ADR/2026-09-26-test-suite-execution-time-contract.md` に実測と判断を追記する

### 落とし穴
- **Playwright の worker は複数ファイルを回す。** worker スコープの fixture をそのまま使うとファイルをまたいで context が残る。`testInfo.file` を key に含めてファイル先頭で立て直す
- **失敗時のワーカー再作成。** テスト失敗後は Playwright がワーカーを捨てるので、汚れた context は次のテストに漏れない。ただし afterEach の掃除完了は保証されない前提でリセットを手厚くする (retries: 0)
- **context.addInitScript は共有と相性が悪い。** 全ナビゲーションで走り、テスト中に変えた storage を reload で seed 値へ戻す。`dashboard-task-flows` の永続化検証などが壊れる。共有時は init script で seed しない
- **全消しで消えると困るもの。** migration 状態 (`yasumaro_migration_status`)、署名付き同意キー、`settings_migrated` などは消した後の再 seed が必要。消す対象と入れ直す対象を fixture の 1 つの表にまとめる
- **SW メモリは残る。** 可用性キャッシュ、rate limit の窓、登録ハンドラの closure は SW プロセスに残り、storage を消しても消えない。これらに依存する spec は Group C のまま隔離する
- **SW の session storage を使う probe (`e2eProbe.ts:39-43`) は context 寿命。** 共有すると前のテストの有効化が残る。session を消すか、probe を使う spec を隔離する
- **console リスナーの累積。** page を共有すると `page.on('console')` の closure が前のテストの配列にも書き込む。page はテストごとに新規作成する
- **`page.close()` をテスト内で呼ぶ spec がある。** context は閉じないので共有可能。逆に `context.close()` を呼ぶ spec (popup-fix09-25) は共有 fixture に移さない
- **`context.setOffline` は context 全体。** `usability/dashboard-error-recovery.spec.ts:48,61` は finally で戻すが、共有時はテスト失敗時の復帰も考える
- **locale / timezoneId の describe 切替。** 起動オプションを key に含めないと、切替が無視される
- **shard の割り当てはファイル単位。** 共有後のファイル長の変化で最長シャードが変わる。実装後は 3 シャードの wall を並べて確認する
- ESM import は `.js` 拡張子必須。コメントは非自明な WHY のみ。絵文字禁止

## Definition of Done
- [ ] 共有 fixture と opt-out が実装され、既定が共有になっている
- [ ] 起動回数・本体合計の計測が出力され、CI ログから読める
- [ ] E2E 3 シャードと usability ジョブが全緑。3 シャードの wall と本体合計の前後比較が PR 本文にある (目標: 1 シャード 20〜30 秒短縮)
- [ ] 隔離 (opt-out) にした spec の一覧と理由がコメントと PBI にある
- [ ] ADR 2026-09-26 に実測と判断を追記
- [ ] `npm run validate` が通る
