# PBI: dashboard → background 依存の機械ゲート化

## ユーザーストーリー
yasumaro の保守担当者として、dashboard → background 方向の runtime import を機械的に検出するゲートがほしい、なぜなら `dev-docs/LAYERS.md:212` の宣言に対応する検査が存在せず、webhookExport の前例のように宣言との乖離が黙認・固定化されてしまうから。

## 優先度
- 順位 4 / 全 11 件、RICE 1.20 (Reach 3 × Impact 1.5 × Confidence 0.8 ÷ Effort 3)
  - Reach 3: dashboard 配下を触る全変更 (settings / panels / views / tests)
  - Impact 1.5: 逸脱の新規混入を validate で即座に止める (既存逸脱は pbi/2026-12-05-03 で解消済みが前提)
  - Confidence 0.8: messaging 層 (ソース走査 + eslint) と wasm/offscreen → dashboard (ソース走査 + eslint) に同型の実績がある
  - Effort 3
- 出所: 2026-12-05 大局的コードレビュー round4 テーマ1b (pbi/2026-12-05-00-backlog-holistic-review.md)
- 依存: pbi/2026-12-05-03 (webhookExport 中立層移設) の完了が前提。ゲートを先に入れると既存逸脱で CI が落ちる

## 背景 (2026-12-05 調査)
- `dev-docs/LAYERS.md:212` が「dashboard → background の静的 import は、純粋定数・型・カタログ表に限り許容する」と宣言するが、dashboard → background 方向の機械検査が存在しない (宣言だけ)
- 非対称の実績: messaging 層には同型のソース走査 `src/messaging/__tests__/layer-boundary.test.ts:24-35` があり、さらに eslint ゲート (`eslint.config.js:419-430`、no-restricted-imports + allowTypeImports) が二重に守る。wasm/offscreen → dashboard にもソース走査 (`src/__tests__/tagcooccur-layer-direction.test.ts`、動的 import と vi.mock まで走査) と eslint (`eslint.config.js:393-416`、error) がある
- dashboard → background は既存規約の対象外: `eslint.config.js` には background → UI (`:349-369`、warn) と wasm/offscreen → dashboard (`:393-416`、error) の禁止のみで、dashboard → background の禁止が無い
- 逸脱の固定化実績: webhookExport (pbi/2026-12-05-03 の対象) が先例となり、宣言との乖離が許容されている状態
- 現在の dashboard → background 辺 (2026-12-05 実測、テスト除く): 静的 runtime が providerCatalog (9 辺、カタログ表前例)、aiModelKey の resolveModelKey (1 辺、`src/dashboard/aiTestRunner.ts:21`)、aiTestProgressNotifier のメッセージ型定数 (1 辺、`src/dashboard/aiTestProgressClient.ts:11`)。import type が AIService / BuiltInAIAvailability / webhookExport 型の計 9 辺。動的 import が 4 辺 (`src/dashboard/webhookExportSettings.ts:65-66` の sender + history、`src/dashboard/gistSettings.ts:46-47`、`src/dashboard/importLogsAiRepairClient.ts:80`)。03 完了後は webhookExport 系が中立層へ移り、動的 sender 1 辺が残る

## ビジネス価値
- 宣言 (LAYERS.md) と実装・検査の乖離が機械的に検出され、webhookExport 前例の再発を CI で止められる
- 「共有ロジックは src/utils/ の中立層に」という移設ルールの入口が自動化され、UI と background の結合が静かに深積むのを防ぐ
- 測定方法: 違反 import を追加した状態で validate が失敗すること、および 03 完了直後のツリーで 0 違反であること

## BDD受け入れシナリオ

```gherkin
Scenario: dashboard から background への新規 runtime import は validate で落ちる
  Given dashboard → background 依存の機械ゲートが validate 経路に組み込まれている
  When src/dashboard/ 配下のファイルが ../background/ の runtime import を追加する
  Then validate が失敗し、違反ファイルと import の内容が報告される

Scenario: 許可リスト上の前例と import type は落ちない
  Given 許可リストに providerCatalog 等の現行前例が理由付きで固定されている
  When dashboard が import type で background の型を参照する
  Then ゲートは失敗しない
  When dashboard が許可リスト上のモジュールを runtime import する
  Then ゲートは失敗しない

Scenario: 動的 import も検出対象になる
  Given ゲートのソース走査が有効である
  When dashboard が import('../background/...') を追加する
  Then 許可リスト外であればゲートが失敗する
```

## 受け入れ基準
- [ ] dashboard → background の runtime import (静的 + 動的) を検出するゲートが npm run validate 経路に組み込まれている
- [ ] import type は検出対象外 (messaging ゲートと同一の方針)
- [ ] 許可リストの初期値が 03 完了後の実コード走査で確定され、各エントリに理由が付き、LAYERS.md に記録されている
- [ ] 検出器の自己 pin: 検出すべき構文形 (静的 import / export from / 動的 import) と非検出形 (import type) を検出器への直接入力で固定する
- [ ] 走査漏れの自壊防止: 収集ファイル数 0 で落ちる (messaging 前例どおり)、実ツリーを常時読む (Stryker サンドボックス配下でも)
- [ ] コメント内のパス言及を誤検出しない (tagcooccur-layer-direction.test.ts 前例と同型の pin)
- [ ] npm run validate 緑 (03 完了直後のツリーで 0 違反)

## テスト戦略 (t_wadaスタイル)

E2E テストは原則なし (前例 PBI 2026-12-03-01 と同じく、統合テスト + 単体テストで代替する)。本 PBI は検査機構の新設で、実行時挙動への影響が存在しないため E2E で確認すべき振る舞い変化が存在しない。

### 統合テスト
- 実ツリー走査: src/dashboard 全ファイルの走査で 0 違反、収集ファイル数 > 0 (messaging 前例の 2 pin と同型)
- LAYERS.md の許可リスト記載と実装の整合を手順の中で確認する (docs 側の照合を自動化するなら scripts/lint-layers-docs.mjs の双方向照合の枠組みに寄せるかは実装判断)

### 単体テスト
- 検出器の構文形 pin: 静的 import / export from / 動的 import を検出、import type とコメント内言及を非検出 (tagcooccur-layer-direction.test.ts が項目 3 として持つ pin と同型)
- 許可リスト照合: 許可リスト外パスは違反、許可リスト内パス (相対パスの深さ違いを含む) は非違反
- 負ケースは検出器への直接入力で行い、走査ツリーに一時ファイルを混ぜない (repo tree を汚さない)

## 実装アプローチ
- **Outside-In**: 「違反 import 1 件でゲートが落ちる」を Red として先に置き、検出器と許可リストで Green にする
- **Red-Green-Refactor**: 検出器を純関数化 (ファイル内容の文字列 → 違反一覧) し、ツリー走査は薄い I/O 層に分ける。方式は下記の 2 案から実装者が選ぶ

### 方式比較 (実装者が選択する)
- **案A: ソース走査テスト (推奨の初期案)**: src/messaging/__tests__/layer-boundary.test.ts:24-35 同型 + tagcooccur-layer-direction.test.ts の構文形対応を足した形
  - 長所: 完全な in-repo 前例が 2 件ある。許可リストをテスト内の Table として素直に表現できる。動的 import・vi.mock まで走査する前例がある。eslint カスタムルールの RuleTester 資産が不要
  - 短所: 失敗がテスト実行時になる (lint より遅いが validate は両方走る)。regex 走査のため構文形の取りこぼしリスクがあり、pin テストで自己防衛する必要がある
- **案B: eslint rule 拡張**: core の no-restricted-imports は patterns で「background 全般を禁止しつつ特定モジュールを許す」逆指定ができないため、custom local rule (eslint/rules/*.mjs に 12 前例、ast-walk.mjs ヘルパーあり) を作る
  - 長所: lint 時点で即座に失敗。AST 走査で regex の取りこぼしがない。import type の免除は messaging ブロック (eslint.config.js:419-430) の allowTypeImports 前例がある
  - 短所: 許可リストはルール内 Table になり、LAYERS.md との整合管理が増える (lint-layers-docs.mjs の双方向照合の拡張が必要になり得る)。RuleTester と fixtures の実装コストが Effort 3 の枠を圧迫する

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: pbi/2026-12-05-03 の完了前提 (着手前に DoD と実ツリーを確認)
- テスタビリティ: 検出器は純関数化できる (文字列 → 違反一覧)。負ケースは直接入力で検証
- 非機能要件: 権限・CSP 変更なし。実行時挙動への影響なし (検査のみ)。validate の所要時間への影響はソース走査 1 回分 (messaging 前例と同規模)

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 時点のもの)
```bash
sed -n '212p' dev-docs/LAYERS.md                       # 宣言
sed -n '232,250p' dev-docs/LAYERS.md                   # 既存の機械検査節 (ここに新ゲートを追記する)
sed -n '20,40p' src/messaging/__tests__/layer-boundary.test.ts   # 同型テストの前例 (動的 import は対象外と明記している点に注意)
sed -n '1,40p' src/__tests__/tagcooccur-layer-direction.test.ts  # 動的 import と vi.mock まで走査する前例 (構文形 pin を含む)
sed -n '419,430p' eslint.config.js                     # messaging の eslint ゲート (allowTypeImports)
sed -n '349,369p' eslint.config.js                     # background → UI 禁止 (warn) ― dashboard → background が対象外であることの確認
sed -n '393,416p' eslint.config.js                     # wasm/offscreen → dashboard 禁止 (error)
grep -rn "background" src/dashboard --include="*.ts" | grep -E "from ['\"]|import\(" | grep -v __tests__   # 現行辺の一覧 (03 完了後に再実行して許可リストを確定する)
grep -n "2026-12-05-03" pbi/2026-12-05-03-refactor-webhook-export-neutral-layer.md   # 前提 PBI の存在確認 (DoD 完了も確認する)
grep -rn "repoRootFromUrl" testDir/repoRoot.ts         # 実ツリー読み替えの前例 (Stryker サンドボックス対応)
```

### 実装手順
1. pbi/2026-12-05-03 が完了済みであることを確認する (DoD 全項目、dashboard から webhookExport 系の background import が消えていること)。未完了なら本 PBI を着手しない
2. 手順コマンドの走査を再実行し、03 完了後の実ツリーで dashboard → background 辺を列挙する。これが許可リスト初期値の唯一の情報源になる (2026-12-05 の実測値は陳腐化している可能性)
3. 方式を選ぶ (上記の比較)。案A なら layer-boundary.test.ts 同型の新テスト (src/__tests__/ 配下か src/dashboard/__tests__/ 配下、前例の置き場所に合わせる)、案B なら eslint/rules/ 配下に custom rule を新設
4. 検出器を実装する: 静的 import / export from / 動的 import を検出し、import type は非検出。許可リストは「パス接尾辞 + 理由」の Table。相対パスの深さ違い (`../background/` と `../../../background/`) を同一視する正規化を入れる
5. 自己 pin を書く: 検出すべき構文形 3 形 + import type 非検出 + コメント内言及の非検出 + 収集ファイル数 > 0
6. 許可リストを固定し、validate を緑にする。違反が出た場合は許可リストを緩めるのではなく、その辺が前例か (LAYERS.md:212 の許容種別か) を判定してから載せる
7. dev-docs/LAYERS.md: 宣言 (212 行付近) の直後に機械検査の記述を追記し、許可リスト全エントリ (理由付き) を記録する。既存の機械検査節 (232 行以降) にもゲートの所在を追記する
8. `npm run validate` 全緑

### 落とし穴
- **許可リストの緩すぎ / 厳しすぎ**: 緩いとゲートが無意味化し、厳しいと 03 完了直後の CI が落ちる。手順 2 の実コード走査から初期リストを作る手順を省略しない。各エントリに理由を書き、新規エントリ追加は LAYERS.md 更新を伴う運用にする
- **動的 import の取りこぼし**: messaging の layer-boundary.test.ts はヘッダコメントで「dynamic import is out of scope」と宣言している (`:4-5`)。この制限を踏襲しない。tagcooccur-layer-direction.test.ts が動的 import と vi.mock まで走査する前例。`import('../background/...')` は LAYERS.md:212 の「静的 import」文言の外側にあるが、実態は同じ層違反なので検出対象に含める (文言を LAYERS.md 側で明確化する)
- **コメント内のパス文字列の誤検出**: JSDoc に旧パスを記録する前例 (tagcooccur-layer-direction.test.ts のヘッダ) がある。検出器は import 節 (`from '...'` または `import('...')`) を持つ文だけを見るか、コメント行を除外する。誤検出しないことを pin で固定する
- **自壊する走査**: ファイル収集が空でも成功してしまうゲートは崩壊時に無音になる。`expect(files.length).toBeGreaterThan(0)` を入れる (messaging 前例どおり)。Stryker サンドボックス配下でも実ツリーを読む (repoRootFromUrl 前例)
- **eslint 方式の落とし穴**: core no-restricted-imports は許可リストの逆指定ができないため、core rule の寄せ集めで実装しようとするとリスト変更のたびに config が肥大化する。案B を選ぶなら custom rule 1 本に集約する
- **テストコードの扱い**: 走査対象から __tests__ を除外するか、テスト内 vi.mock('.../background/...') を許すかを決める。messaging 前例は __tests__ 除外、tagcooccur 前例は vi.mock も検出 (向きの要件が異なる)。dashboard のテスト実例を確認して方針を明記し、運用に一貫を持たせる
- **03 との順序逆転**: ゲートを先に入れると webhookExport の既存逸脱で CI が落ち、緩い許可リスト (webhookExport を許可) を入れてしまうと 03 完了後にリストが二重管理になる。着手順を守り、リストは 03 完了後のツリーから作る
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: dashboard → background runtime import (静的 + 動的) の検出ゲート、許可リスト初期値の確定と固定、LAYERS.md への許可リスト記録と機械検査節の追記、検出器の自己 pin
- 含めない: 既存辺の解消 (webhookExport 系は pbi/2026-12-05-03 が解消、providerCatalog / aiModelKey / aiTestProgressNotifier の静的 3 種は宣言どおりの許容前例として残す。gist / offscreenGateway / aiServiceFactory の動的辺の SW 寄せは別テーマ)、popup / options など dashboard 以外へのゲート拡張 (将来拡張の余地は LAYERS.md に記録する)、wasm/offscreen 既有ルール (eslint.config.js:393-416) や messaging 既有ゲートの変更、validate の所要時間目標の変更

## Definition of Done
- [ ] 全 BDD シナリオが自動テストとして実装されパスする (E2E は PBI 許容のとおり統合 + 単体で代替)
- [ ] カバレッジ: 検出器と許可リスト照合の分岐が pin テストで埋まっている
- [ ] コードレビュー完了
- [ ] リファクタリング完了 (グリーン後)
- [ ] ドキュメント更新: LAYERS.md (機械検査節・許可リスト)、CHANGELOG、check-docs-chars 緑
- [ ] npm run validate 緑

## 実装記録 (2026-12-05)

### 実装方式
- 案A (ソース走査テスト) を選択。先行簡易 pin (`src/dashboard/__tests__/dashboard-background-import-pin.test.ts`) を PBI 完成形へ拡張した。理由: in-repo 前例が 2 件 (messaging layer-boundary / tagcooccur-layer-direction) あり、先行簡易 pin が同一箇所に既存で、PBI 03 の「pbi/2026-12-05-04 でゲート化」の記録に直結する。案B (eslint custom rule) は RuleTester と lint-layers-docs 照合拡張のコストが Effort 3 の枠を圧迫する
- 検出器は純関数化 (ファイル相対パス + ソース文字列 → 違反辺一覧)。走査は `testDir/repoRoot.ts` の `repoRootFromUrl` 経由で常に実ツリーを読み (Stryker サンドボックス対応)、収集 0 件で落ちる
- 検出構文形: 静的 `import ... from` / `export ... from` / side-effect `import '...'`、動的 `import('...')`。`import type` / inline 型のみの節 / `export type` は非検出。コメント行は tagcooccur 前例と同一の COMMENT_LINE_RE で除外し、JSDoc の旧パス言及を誤検出しない。静的検出の span は `;` で止まるため、from 節なし import が後続文の specifier を誤り取り込まない
- テスト配下の `__tests__` は走査対象外 (messaging 前例・eslint ignores と同一方針)。dashboard のテストは vi.mock や recordRequestBuilder.js の runtime import など background 参照が通常存在するため
- 許可リストは種別 (静的 / 動的) を束縛: 静的前例モジュールの動的利用、動的例外モジュールの静的化はいずれも新規違反として検出される (pin で固定)

### 許可リスト (最終、2026-12-05 実測)
03 完了後の実ツリー走査 (grep とゲート実測の突合) で確定した 7 エントリ。理由付きで dev-docs/LAYERS.md 機械検査節の表にも記録:
- 静的 3 種: `background/ai/providerCatalog.js` (9 辺)、`background/ai/aiModelKey.js` (1 辺、aiTestRunner.ts:21)、`background/aiTestProgressNotifier.js` (1 辺、aiTestProgressClient.ts:10。AI_TEST_PROGRESS_MESSAGE_TYPE が runtime、AiTestProgressMessage は inline 型)
- 動的 4 辺: `background/webhookExport/webhookExportSender.js` (webhookExportSettings.ts:67、LAYERS.md 記録済み例外的経路)、`background/syncTargets/gistSyncTarget.js` と `background/sqlite/offscreenGateway.js` (gistSettings.ts:46-47)、`background/ai/aiServiceFactory.js` (importLogsAiRepairClient.ts:80)
- import type は AIService / BuiltInAIAvailability 等 9 辺あるがすべて対象外で非検出
- CURRENT_PROTOCOL_VERSION は dashboard では `src/messaging/protocol.js` 参照のみで現行の background 辺が存在しないため許可リストに含めず、LAYERS.md 側の前例記述を現状に合わせて更新した

### Red 再現
- src/dashboard/cspSettings.ts に一時的な違反 import を追加して実行: 静的 `../background/recordRequestBuilder.js` と動的 `../background/messageTypes.js` の 2 件が `file:line (kind) spec :: statement` 付きで検出され、テストが赤になることを確認。git checkout で復元し、再実行で緑 (9/9) を確認済み

### 検証結果
- vitest (dashboard-background-import-pin.test.ts): 9/9 passed
- vitest (layer-boundary / tagcooccur-layer-direction、前例ゲートへの影響確認): 7/7 passed
- npm run type-check: 緑
- oxlint (変更ファイル限定): 緑 (失敗メッセージ付き expect は tagcooccur 前例と同一のテンプレートリテラル形)
- node scripts/check-docs-chars.mjs --list: 違反 0
- npm run lint:layers-docs: 緑 (Layer 分類表は不変)
- npm run validate は指示により未実施 (統合側で実施)

### 変更ファイル
- src/dashboard/__tests__/dashboard-background-import-pin.test.ts (先行簡易 pin を完成形ゲートへ拡張)
- dev-docs/LAYERS.md (依存ルール節の宣言を runtime 辺全体の文言へ更新、機械検査節にゲート節と許可リスト表を追記)
- CHANGELOG.md (Unreleased にエントリ追加)
- pbi/2026-12-05-04-fix-dashboard-background-layer-gate.md (本記録)

### 逸脱・判断
- PBI 記載の 3 構文形 (静的 / export from / 動的) に加え、side-effect import (`import '...'`) を追加検出した (from 節なしの純 runtime 辺を取りこぼさないための強化。eslint の wasm/offscreen ブロックが同形を隙として指摘している前例あり)
- CHANGELOG への追記はタスク指示に明記されていないが PBI DoD の要求のため実施した
- コミットは行っていない (統合側がゲート後にコミット)
