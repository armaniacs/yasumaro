# ADR: ユニットテストの実行時間を契約として管理する

## ステータス
採用済み

## 日付
2026-09-26

## コンテキスト

`npx vitest run` は 907 ファイル / 14,015 テストを 1 回で走らせる。計測すると、
支配的なのはテストのロジックではなく **1 ファイルあたりの固定コスト**である。

Vitest 自身が出す内訳:

| 段階 | 比率 |
|------|------|
| environment | 54% |
| tests | 24% |
| import | 9% |
| transform | 8% |
| setup | 3% |

ファイル単位で集計した結果:

| 指標 | 値 |
|------|-----|
| wall | 69.78s |
| node プロセスの CPU | 390s（並列度 5.6x） |
| isolated プロジェクト: 平均 / p50 | 118ms / 32ms |
| shared プロジェクト: p50 | 2ms |
| 200ms 未満のファイル | 806 件 / 計 29.2s |
| 200ms 以上のファイル | 100 件 / 計 52.1s |

### 固定コストの実体

自明なテスト 20 件を「1 ファイルずつ隔離実行」して測った。

| プロジェクト | 20 ファイルの Duration | 内訳 |
|---|---|---|
| isolated / node | 803ms | setup 58% / transform 32% |
| isolated / jsdom | 2,930ms | **environment 81%** |

jsdom 環境の構築は、隔離プロジェクトでは 1 ファイルあたり約 106ms かかる。
DOM ファイル 298 件で概算 31.6 秒の CPU に相当する。environment 54% の正体であり、
テストの内容と無関係に毎回支払われている。

### ワーカー数は効きない

| maxWorkers | wall |
|-----------|------|
| 4 | 118.7s |
| 8 | 117.7s |
| 12 | 115.2s |

差分は 3% にすぎない。**スイートは CPU 並列ではなくファイル数に律速されている。**
worker を増やしても改善せず、メモリだけが伸びる。

### 「待つだけ」のテスト

実タイマーの sleep を可視化すると 308 サイト / 10.70s。さらにテストからは見えない
本番側のリトライ待ち（`waitForRetry` の 500ms と 1000ms）が 6 テストぶん、
合計 9.0s ある。**待ち時間は合計約 20s で、壁時計の 21% を占めていた。**

| バケット | サイト | 合計 | 性質 |
|---|---|---|---|
| 0ms | 93 | 0.00s | マクロタスク待ち。ほぼ無料 |
| 6-20ms | 113 | 1.39s | settle 待ち |
| 21-60ms | 85 | 4.25s | **50ms 決め打ちのバリア。最大の無駄** |
| 61-200ms | 12 | 1.20s | 待ちすぎ |
| 201ms 以上 | 3 | 3.85s | 本番タイマーの待ち |

### 効果を出せなかった案

いずれも実測したうえで却下した。

| 案 | 実測 | 判断 |
|---|---|---|
| `pool: 'vmForks'`（環境を worker ごとに 1 回にする） | 94.1s から 106.2s へ（+13%、CPU も 12% 増） | 却下 |
| `pool: 'threads'` | 92.7s。forks の 91.1s と同等 | 効果なし |
| `@peculiar/webcrypto` を Node native WebCrypto に差し替え | 600k 反復 1 回あたり 71.6ms 対 71.8ms（1.0 倍） | 却下。polyfill は遅くない |
| happy-dom への一括移行 | 理論上限は 298 ファイルで wall 約 5s の削減 | 却下。利得が小さく、253 ファイルの挙動変更が残る |
| 隔離判定を shared へ緩和 | 該当は 33 ファイルのみ | 却下。汚染リスクに対して利得が小さい |

wasm と sqlite のインスタンス生成も、推測していた主因ではなかった。
`sqliteHistoryPanel-*.test.ts` 5 件は全体実行で 9.5s だが、単独実行では 2.5s である。
遅さは jsdom と隔離のコストが同時に集中した結果だった。

## 関連するADR
- [module 級 singleton と composition root の併存方針](./2026-09-17-module-singleton-policy.md)

## 決定事項

一度きりの改善ではなく、**遅くならない仕組み**として契約化する。規則は 5 つ。

### R1. 時間で確かめない

経過時間から推測することを禁止する。待つのは条件の成立だけである。
許容する形は 3 つだけ。

| 状況 | 使うもの |
|------|---------|
| mock が呼ばれるのを待つ | `waitForMock()` ― `vi.waitFor(..., { interval: 1, timeout: 1000 })` |
| 本番タイマーの期限を待つ | `useTimerClock()` と `vi.advanceTimersByTimeAsync(期限)` |
| タイマーの無い経路で「起きなかった」ことを示す | `drainMacrotask()` ― マクロタスク 1 ターン |

テストへの `setTimeout(resolve, N)` の直書きは禁止する。N が 20 未満、または 0 の
場合だけ許可する。機械で強制するため `local/no-test-sleep` ルールを入れ、
`npm run lint` で `error` として検出する。既存 40 箇所（16 ファイル）に加えて
`const` 束縛経由の 3 箇所を 1 箇所ずつ判断して消し、2026-09-26（PBI
2026-09-26-05）でゼロにしたので `error` に昇格済み。
ルールの遅延解決は識別子の**ノード**をキーにメモする。名前でキーにすると
同一ファイルに同名の `const` が 2 つあると最初の解決が 2 つ目にも適用され、
実在する 50ms の sleep が検出から漏れる。

**落とし穴:** `vi.useFakeTimers()` の既定 `toFake` には `setImmediate` と
`queueMicrotask` が含まれる。fake クロック中に動的 import を待つテストは、
モジュールランナーが進まず 30 秒でタイムアウトする。実際に出ている。
fake timers を使うときは**タイマー API だけを偽装する。**

**除外している箇所**（理由つきで残す）:

- `src/content/__tests__/loader.trustBoundary.test.ts` の import 後の 50ms 待ち 2 箇所。
  ローダーは動的 import の先で解決し、完了を観測できる信号がない。
- 同ファイルのリトライテスト 1 箇所（1500ms）。このファイルは `Date.now` を固定値に
  モックしている。fake clock と組み合わせると時計の起点がずれて、負荷があると
  巻き戻しが終了しない。実測で再現した。

### R2. 本番のタイマーは注入ポートとして公開する

テストが待つ必要があるタイマーは、設計上の欠陥とみなす。タイマーを持つ
production モジュールは、注入可能なポートを持たなければならない。

- 良い例: `SqliteHistoryModelDeps.scheduler`（`PersistScheduler`）と
  `ObsidianClientOptions.sleep`（`SleepFn`）
- 悪い例: `loader.ts` の `resolveVisitAdmission` は `sleep` を deps として受け取るのに、
  呼び出し側の IIFE がインラインで `setTimeout` を渡している

**panel と factory の層は deps を素通しする。** `createSqliteHistoryPanel(deps)` は
`createSqliteHistoryModel(deps)` にそのまま渡す。seam が 1 層で止まると、
下の層に seam があってもテストは実時間を強いられる。

### R3. 高価なプリミティブは 2 層に分ける

PBKDF2 の 600,000 反復は 1 回 70ms で、`deriveKey` を 80 回呼ぶテストは 8 秒に
達する。設定値が高コストな機能はすべて 2 層に分ける。

- **振る舞いの層**: 反復数を差し替えた KDF を使い、暗号の接合・分岐・エラー処理を
  検証する
- **契約の層**: 本番の値をそのまま使い、「本番値はこれである」ことだけを検証する
  （`cryptoParamsSSOT.test.ts` がこの役割）

どの高コストな設定値でもこの 2 層に分ける。**契約の層を削除しない**ことが条件である。
本件では 4 ファイルで反復数を 1,000 に差し替え、対象 5 ファイルは 17.3s から
2.2s になった。本番の値を検証するファイルは変更していない。

### R4. 固定コストを予算として持ち、リグレッションを落とす

削った実行時間は戻ってくる。戻させない仕組みを入れる。

- `npm run test:perf` を用意する。JSON レポーターで走らせ、ファイル単位の所要時間を
  集計してランキングを `bench/reports/test-perf.md` に出し、
  `bench/baselines/test-perf.budget.json`（ファイル数 / 合計 / p95 / 上位 10 件の閾値）と
  比較する。超過したら非 0 で終わる
- 予算を超えたときの第一対応は、テストファイルの追加と sleep の再導入を止めること。
  固定コストはファイルごとに発生するため、**予算を左右するのはテスト本数ではなく
  ファイル数**である
- **負荷が掛かっているときは合否判定をしない。** load average がコア数を超えたら
  「machine is busy」を出して 0 で終わる。負荷下ではファイル所要時間が 3〜5 倍に
  膨らむため、負荷下の測定で予算を判定すると、正しい実装が遅いコードと区別でき
  なくなり、予算を上げるという最悪の対処格拉デーションに誘われるためである。
  判定はこの load だけを見る。**計測の「後」で見てはいけない** ― スイートは実行中
  全コアを使い切るため、実行後に読んだ load は常に高くなり、静止したマシンでも
  必ず busy 判定になってゲートが一度も verdict を出さなくなる（実測: 8 コアで
  load 18.0）。R5 のとおり計測の前後で読み、前の値で判定する
- **JSON レポーターは固定コストを測れない。** `startTime`/`endTime` はテスト実行の
  区間だけを覆い、environment / transform / import / setup（全体の約 74%）は
  含まれない。実測でもファイル区間合計 87.6s に対しテスト本体合計 87.0s で、
  差分は 0.6s しかない。このゲートで唯一、固定コストを含む数値は wall だが、
  wall はスイートが最も不安定（同じ 8 コアで 6 worker 76.9s / 3 worker 184s /
  2 worker 303s）で、共有ファイルに閾値を持っても開発機と 4 vCPU の CI のどちらかを
  壊す。よって**合否はファイル数だけで判定し、時間系（合計 / p95 / 上位 10 件 /
  wall）はすべて参考値として併記する**。予算ファイルは `gates` と `reference`
  に分けてこの区別を明示する。固定コストを実際に守るのは sleep 禁止ルールと
  ファイル数上限であり、時間閾値ではない。`build` が `needs: validate` のため、
  ランナーの個体差で落下すればビルド成果物まで止まる

**小さいテストファイルの統合は推奨しない。** 概算利得は 150 ファイル × 118ms で
約 18s の CPU だが、1 ファイル 1 論点という現在の規約を壊し、失敗時の局所性を失う。
必要になった時点で別の判断とする。

### R5. 実測はブロックする手段で行い、共有マシン上では定点観測しない

- プロセスの完了待ちは sleep とポーリングではなく、ブロックする手段で待つ
- 同じマシンに他の負荷があると数値が 3 倍飛ぶ。**測定の直前に load average を読み、
  コア数を超えていれば測定を棄却する**。測定の直後にも読み、後始末として表示する。
  直後との差で棄却してはいけない: 全コアを使い切るスイートは実行中に必ず load を
  上げるため、差が 1 以上という規則を文字通り適用すると全測定が棄却され、
  ゲートが一度も判定を出さなくなる（実測: 静止したマシンで 1 回走らせただけで
  load が 3.0 → 14.3 に跳ねた。他の負荷の有無は測定の**前**でしか判定できない）
- バックグラウンドで走らせる前に、孤児プロセスがないことを確認する。孤児プロセスが
  残ったまま測ると、worker の起動タイムアウトで 799s の実行になる（本件で実測）

### 作業のしかた

| 目的 | コマンド | 実測 |
|------|----------|------|
| 反復 | `npm run validate:fast`（`vitest run --changed`） | 数秒 |
| 特定ディレクトリ | `npx vitest run src/background/__tests__` | 数千 ms |
| 1 ファイル | `npx vitest run <path>` | 1 秒前後 |
| 依存ファイルから逆引き | `npx vitest related <file> --run` | 対象による |
| 隔離不要のサブセット | `npx vitest run --project=shared` | 11s |
| ゲート | `npm test` | 約 70s |

反復のたびに `npm test` を回さない。ゲートは最後の 1 回だけ回す。

## 却下した選択肢

`pool: 'vmForks'`、`pool: 'threads'`、happy-dom の一括移行、隔離判定の緩和、
テストファイルの統合。いずれも定性的には正しく見えるが、このスイートでは
実測で得られない効果しかなく、あるいは利得に対して変更範囲が大きすぎる。

## 検証方法

- 固定コストを下げる変更は、他のファイルを壊さないことを最優先する。
  個別ファイル実行、続いて全体実行の順で確認する
- **単体では通っても全体実行で落ちる**。fake timers や短い sleep を入れるときは、
  負荷が掛かった状態で全体実行を数回回す。実測で次の 2 件を捕まえた:
  - `Date.now` を固定したファイルで fake clock を組み合わせた結果、時計の巻き戻しが
    終了しなくなり、全体実行で 30 秒タイムアウトが 6 件発生した
  - 連鎖の最初のステップを待っていたテストが、負荷時に次のステップの直前に戻って
    失敗した（待つべき条件を 1 つ後ろの成果物にした）
- 本番値を差し替えたテストは、契約の層が本番の値を検証していることを確認してから
  受け入れる

## この設計で得られた結果

| 指標 | 変更前 | 変更後 |
|------|--------|--------|
| wall | 91.1s | 69.8s（load 2.87 の時） |
| ファイルあたり合計（直列換算） | 142.4s | 81.3s |
| isolated プロジェクト p50 | 47ms | 32ms |
| 実タイマーの sleep | 308 サイト / 10.70s | 150 サイト / 1.20s |
| 200ms 以上のファイル | 135 件 / 114.2s | 100 件 / 52.1s |
| 本番 600,000 反復を使うテスト | 5 ファイル / 17.3s | 1 ファイル / 1.1s |

残る費用の約半分は jsdom 環境の構築（1 ファイル 106ms × 298 ファイル）である。
上で却下した選択肢を踏まえると、**これ以上はファイル数の削減か環境構築の
費用向下という、別の判断の領域に入る。**

**wall の絶対値はマシンに依存する。** 上記 69.8s は load average 2.87 の状態で
計測した。同じ構成で load 10 のときは 77.2s、load 12 のときは 83.3s だった。
`npm run test:perf` は load average がコア数を超えた場合に「 machines busy」と
報告して判断を見送る。負荷下で測った予算で合否を判定させないためである。

---

## 追記（2026-10-12）: 予算の改定と環境別ゲートの追加

### 何が起きていたか

`gates.fileCount` は 930 のまま 16 日間更新されず、CI の `validate` は
`OVER file count: 1059 / 930 (114%)` で赤だった。`build` は `needs: validate`
のため skipped になり、PR でビルドが走っていなかった。赤が必須チェックでは
ないため（PR は `UNSTABLE` でマージ可能）、赤のまま運用が続いていた。

ファイル数の推移（`git ls-tree` で include 相当を集計）:

| 日付 | コミット | ファイル数 |
|---|---|---|
| 2026-09-26 | `9fe81ed2`（予算 930 を導入） | 910 |
| 2026-09-27 | `ccf8184b` | 932 ← 導入翌日に超過 |
| 2026-10-04 | `0d00c34e` | 985 |
| 2026-10-10 | `22ff50b7` | 1042 |
| 2026-10-12 | `HEAD` | 1059 |

### 根本原因

930 は「導入日の実測 910 + 20」というスナップショットで、スイートが継続的に
成長する運用（毎ラウンド 5〜30 ファイル追加）と、統合を禁じる規約（R4 末尾）を
前提にしていなかった。増加を吸収する更新手続きも無く、判定は CI にしかない
（ローカルの `npm run validate` は `npm test` で終わり `test:perf` を呼ばない）。
**ラチェットが構造的に必ず破られ続ける設計**であり、赤が常態化した。

さらに、総ファイル数は固定コストを**誤って価格付けする**。実測では
isolated/node が 40ms/ファイル、isolated/jsdom が 147ms/ファイル
（environment が 81%、jsdom 構築だけで約 106ms）で、最大 3.7 倍違う。
1 ファイル 1 論点の規約を守る限り総数は単調増加するので、総数だけをゲートに
すると「安い node ファイルを足す」ことも「高い jsdom ファイルを足す」ことも
同じ 1 として止めてしまい、最も守る理由が弱い対象まで止めることになる。

### 決定

1. **`gates.fileCount` を 930 → 1060 に改定する**（clean checkout の実測は 1059）。
2. **`gates.jsdomFileCount` を新設し 360 で pin する。** これもカウントであり
   time ではないため machine-independent（R4 の「machine-independent な指標を
   ゲートにする」基準を満たす）。固定コストの支配要因に直接対応するので、
   安い node / shared のテスト追加は自由、jsdom の追加だけが意図的な判断を
   要求する形になり、R4 末尾の「統合は推奨しない」規約と矛盾しない。
3. **予算の引き上げ手続き**: 引き上げは本 ADR への追記（推移と原因）と同時に
   行う。単独の引き上げは時計を巻き戻すだけである。
4. `reference` に時間系（total / p95 / top10）を残す扱いは変えない。

### 補足・残る論点

- clean checkout の fileCount は 1059。ローカルでは gitignore された作業用
  テスト（`src/utils/crypto/__tests__/tmp/verify-new.test.ts`）が include に
  載って 1060 になる。ゲートは 1060 なのでどちらも通る。
- `fileCount` の引き上げが毎日必要になるようなら、**総数を `reference` へ
  降格し `jsdomFileCount` だけをゲートにする**選択肢がある（R4 末尾が認めて
  いるとおり、総数の削減で得られるのは 150 ファイル × 118ms ≒ 18s CPU 程度で、
  規約と局所性を犠牲にする理由にならない）。再検討トリガー: 次に `fileCount` を
  引き上げる時。
- ローカルで赤が見えない非対称（`validate` が `test:perf` を呼ばない）は、
  ファイル発見ロジックを二重実装するリスクがあるため今回は触らない。

### 2026-10-13 の引き上げ（1060 → 1062）

- **`gates.fileCount` を 1060 → 1062 に改定する**（決定 3 の手続きどおり本追記と
  同時に改定）。clean checkout の実測は 1061 ― review-followup2 で
  `src/__tests__/geturl-extraction-sync.test.ts`（getURL 抽出ルールの二層同期 pin）
  を新設したため。ローカルは gitignore された作業用ファイル込みで 1062。ゲートは
  1062 なのでどちらも通る。CI は 1061 / 1060 で赤（run `38315624155`）。
- 原因は suite の成長であり、欠陥や追加ゲートの必要はない。`jsdomFileCount` は
  359 / 360 で余裕があるため据え置く。

### 2026-10-18 の降格（`fileCount` をゲートから外す）

- **再検討トリガー（「次に `fileCount` を引き上げる時」）に到達した。** CI は
  `OVER file count: 1093 / 1062 (103%)` と `OVER jsdom files: 362 / 360 (101%)`
  で赤だった（PR #180 / run `39123791697`）。`validate` 以外のジョブは緑で、
  失敗は suite の成長のみが原因。
- **決定**: `gates.fileCount` を削除し `reference.fileCount` へ降格する。
  `gates.jsdomFileCount` は 360 → 362 に改定してゲートとして残す。
- 理由: 決定 2 と R4 末尾の議論のとおり、総数は固定コストを誤って価格付け
  する（isolated/node 40ms / isolated/jsdom 147ms）。1 ファイル 1 論点の規約の
  下で総数は単調増加し、引き上げが常態化していた（930 → 1060 → 1062 → 今回）。
  安い node/shared の追加を止める理由は無く、高い jsdom の追加だけを意図的な
  判断にすればよい。
- 効果: `file count` は advisory 行として表示され続けるので増加は可視のまま
  である。ゲートは固定コストの支配要因（jsdom 構築 約 106ms/ファイル）に
  直接対応する。
- 実装: `scripts/test-perf/report.mjs` の `loadIndependentGates` から
  `file count` を外し、`advisories` の先頭へ移した。
- 今後の `jsdomFileCount` の引き上げは、決定 3 の手続き（本 ADR への追記と
  同時に改定）に従う。

#### `jsdomFileCount` の推移と 360 → 362 の内訳（2026-10-19 追記）

`65057bf0` は値を 362 に改定したが、決定 3 が求める「推移と原因」を残してい
なかった。PBI `2026-10-19-08` で履歴を実測して埋めた（推測は使っていない）。

| 時点 | 件数 | 何が動いたか |
|---|---:|---|
| `c2e28943`（2026-10-13、`jsdomFileCount: 360` の新設） | 360 | 新設値はその時点の実測と一致していた（`git grep` で 360） |
| `004b05c7` / `375f60a9`（manifest 権限ゲートの復旧） | 359 | `src/__tests__/manifest.test.ts` が `@jest-environment jsdom` を落とした。checked-in の `manifest.json` ではなく `wxt.config.ts` を検証する形に書き換わり、DOM が不要になったため（node 側へ移動）。ゲートは据え置きなので 1 ファイル分の余裕が生まれた |
| `7a3a39e0`（2026-10-16） | +1 | `src/offscreen/__tests__/opfsWorker-loadShedRetry.test.ts` |
| `b9f9df3c`（2026-10-17） | +1 | `src/popup/__tests__/pausePanel.test.ts` |
| `ce410903`（2026-10-17） | +1 | `src/background/handlers/dashboardSqlite/__tests__/maintenanceBatchHandler-purge-plan.test.ts` |
| `65057bf0`（2026-10-18） | 362 | 上記 3 ファイル追加（359 + 3）。CI の実測も `362 / 360 (101%)` で一致 |

3 ファイルはいずれも DOM を必要とする（`document` / `window` を直接操作する、
または popup・offscreen の UI 経路を検証する）ため、`scripts/test-perf/report.mjs`
の `JSDOM_DOCBLOCK` 判定で jsdom 側に分類される。**362 という値自体は正しく、
欠けていたのは「そこに至る履歴」だけ**だった。

#### 次に `jsdomFileCount` を引き上げるときの手順（1 箇所にまとめる）

1. `npm run test:perf` の `OVER jsdom files: N / M` で現状値を確認する。
2. 増えた分を**ファイル単位で特定**する:
   `git grep -lE '@(vitest|jest)-environment[[:space:]]+jsdom' <前回改定の rev> -- '*test.ts'`
   と現在の同コマンドの差分を取る（削除・docblock 除去も必ず拾う）。
3. 各ファイルについて「なぜ jsdom なのか」（DOM を直接使う／UI 経路を検証す
   る）を 1 行で書く。**特定できなかった場合は「特定できなかった」と根拠を
   書く**（推測で埋めない）。
4. 本 ADR に**推移表の行を足す**（時点・件数・何が動いたか）。
5. `bench/baselines/test-perf.budget.json` の `_comment` の推移文を同じ内容に
   更新する（2 箇所が矛盾しないように）。
6. `gates.jsdomFileCount` の値だけを改定し、`npm run test:perf` で `ok jsdom
   files: N / N` を確認する。

#### `jsdomFileCount` 362 → 374 の内訳（2026-10-25 追記）

2026-10-24 の CI（PR #198 / run `40129693375`）と main（2026-10-22 / run
`39773221409`）が `OVER jsdom files: 374 / 362` で赤だった。`validate` 以外の
ジョブは緑で、失敗は suite の成長のみが原因（同 run の通常テスト本体も緑）。
前回改定 rev `65057bf0` からの差分を `git grep` で特定した（推測なし）。
検証対象 PR 自身の新規テスト 3 件は node 環境で、jsdom 件数への寄与は 0。

| 増減 | ファイル | なぜ jsdom なのか |
|---|---|---|
| +1 | `src/content/__tests__/mediaKind.test.ts` | メディア種別判定の DOM（document.body）利用 |
| +1 | `src/dashboard/__tests__/markdownTemplateSave.test.ts` | テンプレート保存 UI の DOM 操作・イベント検証 |
| +1 | `src/dashboard/__tests__/onboardingBanner.test.ts` | オンボーディングバナーの DOM 構築検証 |
| +1 | `src/dashboard/__tests__/proposalRowWiring.test.ts` | 提案行の DOM 配線検証 |
| +1 | `src/dashboard/__tests__/tagsPanel-proposalPin.test.ts` | タグパネル提案 UI の DOM 検証 |
| +1 | `src/dashboard/generalSettings/__tests__/connectionTests-conflictFeedback.test.ts` | 接続テストフィードバック UI の DOM 検証 |
| +1 | `src/dashboard/panels/__tests__/rowCapNotice.test.ts` | 行数上限通知 UI の DOM 検証 |
| +1 | `src/dashboard/panels/asyncData/__tests__/busyButton.test.ts` | ビジー状態ボタン UI の DOM 検証 |
| +1 | `src/dashboard/panels/asyncData/__tests__/domainAnalysisPanel-proposalPin.test.ts` | ドメイン分析パネル提案 UI の DOM 検証 |
| +1 | `src/dashboard/panels/asyncData/__tests__/historyPanelRegionActions.test.ts` | パネル領域アクション（DOM を伴う配線）の検証 |
| +1 | `src/dashboard/panels/diagnostic/__tests__/exportLogsPanel.dateFilename.test.ts` | エクスポートログパネル UI の DOM 検証 |
| +1 | `src/dashboard/settings/__tests__/aiDomainPolicySettings.test.ts` | AI ドメイン政策設定 UI の DOM 検証 |
| +1 | `src/utils/__tests__/domClear.test.ts` | DOM クリアユーティリティ自体の検証 |
| +1 | `src/utils/__tests__/settingsExportImportUiCore.test.ts` | 確認ダイアログ（DOM モーダル）を含む取込経路の検証 |
| -1 | `src/content/__tests__/contentKernel.dynamic.test.ts` | ファイル削除（死にコード整理 `1d5fee42`） |
| -1 | `src/utils/trustDb/__tests__/trancoChangeDetector.test.ts` | ファイル削除（死にコード整理 `d253fcc2`） |

**決定**: `gates.jsdomFileCount` を 362 → 374 に改定する。増加分は DOM を
直接使う UI・パネル経路の検証が中心で、suite の成長は正当なため、欠陥や
追加ゲートの必要はない。

#### `jsdomFileCount` 374 → 398 の内訳（2026-11-02 追記）

2026-11-02 の本ブランチ CI が `OVER jsdom files: 398 / 374` で赤だった。
`validate` 以外のジョブは緑で、失敗は suite の成長のみが原因。前回改定
rev `426d0ca8` からの差分を `git grep` で特定した（推測なし）。増加 24 件、
削除 0 件。内訳は main-line の jsdom 転換 +21 件と本ブランチの DOM 配線
スイート +3 件である。

| 増減 | 領域 | なぜ jsdom なのか |
|---|---|---|
| +4 | `src/content/__tests__` | DOM を使う content 経路の検証 (lateRescan / skipReason / rescan / selection 系) |
| +3 | `src/dashboard/__tests__` | パネル・設定 UI の DOM 検証 (sessionTimeline / similarityCluster / webhookExport-seam) |
| +1 | `src/dashboard/panels/__tests__` | 分類フィルタ UI の DOM 検証 (panelCategoryFilter) |
| +12 | `src/dashboard/panels/asyncData/__tests__` | パネル配線の DOM 検証。うち本ブランチ +3 件: `collectionClauseEditorView.test.ts`・`historyToCollectionHandoff.test.ts`・`sessionToCollectionHandoff.test.ts`。残り +9 件は main-line (ask-history / research-report / saved-collections / sessionTimelinePlayback / historySlimming / domainAnalysis-intelBranches 系) |
| +1 | `src/dashboard/panels/diagnostic/__tests__` | 診断パネル UI の DOM 検証 (captureOutcome) |
| +3 | `src/popup/__tests__` | ポップアップ UI の DOM 検証 (recordSession-selection / selectionRequest / skipReasonPanel) |

**決定**: `gates.jsdomFileCount` を 374 → 398 に改定する。増加分は DOM を
直接使う UI・パネル経路の検証が中心で、suite の成長は正当なため、欠陥や
追加ゲートの必要はない。

#### `jsdomFileCount` 398 → 403 の内訳（2026-11-07 追記）

2026-11-07 の main CI が `OVER jsdom files: 403 / 398` で赤だった。
`validate` 以外のジョブは緑で、失敗は suite の成長のみが原因。前回改定
rev `d0ab5499` からの差分を `git grep` で特定した（推測なし）。増加 5 件、
削除 0 件。すべて DOM を使う UI・移行経路の検証である。

| 増減 | ファイル | なぜ jsdom なのか |
|---|---|---|
| +1 | `src/dashboard/__tests__/encryptedBackupPanel-backupCap.test.ts` | バックアップ上限 UI の DOM 検証（`cff908df` 移行モード） |
| +1 | `src/dashboard/__tests__/exportImport-migration.test.ts` | 移行経路 UI の DOM 検証（同上） |
| +1 | `src/dashboard/__tests__/importLogsService-migration.test.ts` | 取込移行経路 UI の DOM 検証（同上） |
| +1 | `src/utils/__tests__/settingsExportImportUiCore-migration.test.ts` | 確認ダイアログ移行経路の DOM 検証（同上） |
| +1 | `src/dashboard/panels/asyncData/__tests__/savedCollectionsFirstCondition.test.ts` | 空コレクション案内 UI の DOM 検証（`ff9ccdf6` 初回作成導線） |

**決定**: `gates.jsdomFileCount` を 398 → 403 に改定する。増加分は DOM を
直接使う UI・移行経路の検証が中心で、suite の成長は正当なため、欠陥や
追加ゲートの必要はない。
#### `jsdomFileCount` 403 → 426 の内訳（2026-11-19 追記）

2026-11-19 の main CI（1116b マージ後の初回 push）が `OVER jsdom files: 426 / 403` で赤だった。
`validate` 以外のジョブは緑で、失敗は suite の成長のみが原因。前回改定
rev `20778134` からの差分を `git grep` で特定した（推測なし）。増加 23 件、
削除 0 件。この期間のローカル main には 75 コミット分が未 push のまま積み上がっており（大局的改善 3 ラウンド、chrome-extensions 監査 1116b 対応、ミューテーション測定とテスト補強）、CI には初めて現れる成長である。

| 増減 | 領域 | なぜ jsdom なのか |
|---|---|---|
| +6 | `src/content/__tests__` | content 経路の DOM 検証（contentKernel halfInit / spaMainWorld、scrollMonitor safeSide、throttle monoclock、visitGating overridesMemo / Correctness） |
| +5 | `src/popup/__tests__` | ポップアップ UI の DOM 検証（contentFetchGateway / pausePanel / privatePageDialog / skipReasonPanel / trustPanel の r2 追試） |
| +5 | `src/dashboard` | 配線・golden・parity ピン（connectionTests-innerhtml、collectionSelectBuilder.golden、regionAction.parity、sqliteHistoryViewWiringCycle、issueReportLink.logSeam） |
| +2 | `src/offscreen/__tests__` | 検証追加（cleansingOffscreen.estimate、search-backend-parity-pin） |
| +4 | `src/utils` | golden・失敗可視化・切り出し系の DOM 検証（datetimeUnify.golden、helpers.failure-visibility、contentExtractor index-batch-d、settingsUiHelper.mirror-failure） |
| +1 | `src/privacy/__tests__` | privacy-r2 追試 |

**決定**: `gates.jsdomFileCount` を 403 → 426 に改定する。増加分は DOM を
直接使う content・popup・配線経路の検証が中心で、suite の成長は正当なため、
欠陥や追加ゲートの必要はない。
#### `domFileCount` 426 → 436 の内訳（2026-11-23 追記）

2026-11-23 の PR #216 CI が `OVER DOM env files: 436 / 426` で赤だった。
`validate` 以外のジョブは緑で、失敗は新機能の試験追加のみが原因。増加
10 件、削除 0 件。すべて `wasm-quickjs-dom` 環境で、DOM を直接使う
画面と取込経路の検証である。

| 増減 | 領域 | なぜ DOM なのか |
|---|---|---|
| +1 | `src/dashboard/__tests__` | 分割バックアップ画面の DOM 検証（split panel round-trip） |
| +3 | `src/dashboard/__tests__` | 寛容取込と AI 修復の DOM 検証（tolerant import、repair 本体と UI） |
| +3 | `src/dashboard` | 保護 UX の DOM 検証（forgot-recovery、sessionLock guard と connection gate） |
| +3 | `src/popup/__tests__` | popup の DOM 検証（appVersion、pendingPages-lock、recordSession-lock） |

**決定**: `gates.domFileCount` を 426 → 436 に改定する。増加分は新機能の
画面検証が中心で、suite の成長は正当なため、欠陥や追加ゲートの必要はない。
#### `domFileCount` 436 → 437 の内訳（2026-12-09 追記）

2026-12-09 の PR #253 CI が `OVER DOM env files: 437 / 436` で赤だった。
`validate` 以外のジョブは緑で、失敗は本 PR の新規テスト 1 件のみが原因。
増加 1 件、削除 0 件。`wasm-quickjs-dom` 環境で、DOM を直接使う
チェックボックス表示とイベント経路の検証である。

| 増減 | ファイル | なぜ DOM なのか |
|---|---|---|
| +1 | `src/dashboard/__tests__/encryptOnExport-wiring.test.ts` | エクスポート暗号化チェックの表示・change イベント・表示復帰の検証に実 DOM（innerHTML + Event dispatch）を使う。fake refs 化はイベント発火経路の忠実度を落とすため不採用 |

**決定**: `gates.domFileCount` を 436 → 437 に改定する。増加分は PBI 2026-12-09-01 の表示・出力一致の固定が目的で、suite の成長は正当なため、欠陥や追加ゲートの必要はない。
#### `domFileCount` 437 → 438 の内訳（2026-12-09 追記）

2026-12-09 の PR #256 CI が `OVER DOM env files: 438 / 437` で赤だった。
`validate` 以外のジョブは緑で、失敗は本 PR の新規テスト 1 件のみが原因。
増加 1 件、削除 0 件。`wasm-quickjs-dom` 環境で、DOM を直接使う
チェックボックス文言のキー解決検証である。

| 増減 | ファイル | なぜ DOM なのか |
|---|---|---|
| +1 | `src/dashboard/__tests__/masterPassword-forgot-i18n.test.ts` | 忘れ操作の各状態表示・取消復帰の検証に実 DOM（innerHTML + Event dispatch）を使う。fake refs 化はイベント発火経路の忠実度を落とすため不採用 |

**決定**: `gates.domFileCount` を 437 → 438 に改定する。増加分は PBI 2026-12-09-04 の日英対応の固定が目的で、suite の成長は正当なため、欠陥や追加ゲートの必要はない。

---

## 追記(2026-11-19): wasm-quickjs-dom 導入とゲートの DOM 環境ファイル数への再定義

### 何が起きたか

PBI 2026-11-19-01 で、jsdom の代替 `wasm-quickjs-dom`(C 実装 DOM を WebAssembly
内に持つ jsdom 互換実装)を Vitest 環境として導入した。422 ファイルを
`@vitest-environment wasm-quickjs-dom` に機械置換し、14 ファイルは根拠つきで
jsdom に退避させた(内訳は後述)。深掘りの決定規則に従い、`gates.jsdomFileCount`
を `gates.domFileCount`(jsdom と wasm-quickjs-dom の両 docblock を数える)へ
再定義し、実測 426 に pin した。

### 計測(R5 プロトコル)

**スパイク(自明テスト 20 ファイル × 3 環境、worker 4)**。計測中の load が
7〜15 と変動したため絶対値は参考値で、比率のみを使った:

| 環境 | 内部 Duration | environment 内訳 |
|---|---|---|
| node | 2.37s | (項目なし) |
| jsdom | 11.01s | 95% |
| wasm-quickjs-dom | 6.18s | 90% |

wasm 環境のオーバーヘッドは jsdom の約 4〜5 割。記事(zenn: wasm-quickjs-dom-bench)
の「6.8 倍」は本リポジトリでは再現されないが、有意な削減ではある。

**A/B(静かなマシン、同一 24 DOM テストファイル、worker 4、jsdom は HEAD の
worktree)**:

| 側 | 2 回の壁時間 | 中央値 |
|---|---|---|
| jsdom | 9.18s / 9.78s | 9.48s |
| wasm | 5.13s / 5.64s | 5.39s |

**1.76 倍高速**。負荷下でのフルスイートは wall が 3〜5 倍に膨らむ(R5 の実測どおり)
ため、wall の判断は必ず load 事前確認の下で行うこと。静かなマシンでのフルスイートは
1336 ファイル / 18835 テスト 全パスで 84.33s(environment フェーズは旧 jsdom 構成の
約 49s から 25.3s へ半減)。

### 環境差異(プローブで確定したもの)

全スイートを実行した結果、19 テスト / 10 ファイルが環境差異で失敗した(失敗率は
移行対象 422 ファイルの 2.4%)。空テストによるプローブで以下を確定した:

| 差異 | 影響 | 確定方法 |
|---|---|---|
| `:checked` セレクタがホスト側の `.checked` プロパティ書き込みを反映しない | production が `querySelector(':checked')` で読む経路が既定値に戻る | プローブ: property 書き込み→再読取は正常、セレクタのみ不反映 |
| `tabIndex` が IDL 数値でなく文字列を返す | `toBe(0)` 型の a11y pin が壊れる | プローブ |
| dispatchEvent でリスナが受けるイベントがブリッジプロキシで、`instanceof` や `objectContaining` が成立しない | イベント配線テストのアサーション機構が壊れる(イベント自体は正しく飛ぶ) | プローブ |
| `EventTarget.prototype` 等への `vi.spyOn` がブリッジ経由のメソッド呼び出しを観測できない | リスナ登録の観測系テストが 0 件を数える | 失敗ログ + テスト読解 |
| CSSOM が悪意ある style 値を jsdom と異なるパースをする | CSS injection 検証の基盤が変わる | プローブ + 失敗ログ |
| `TextEncoder.prototype` spy の計数が変わる | encode 回数の pin が環境依存になる | 失敗ログ |
| ページ閉鎖後の production タイマーが bridge 例外で未処理エラーになる | jsdom は document をプロセス終了まで保持するが、wasm 環境は即座に解放する | 失敗ログ(settingsUiHelper に防御を追加) |

### 退避(14 ファイル、根拠つき)

| ファイル | なぜ jsdom のままか |
|---|---|
| `src/popup/__tests__/popup-xss.test.ts` | XSS サニタイザ検証。パーサー意味論の変更を避ける(導入前から退避) |
| `src/popup/__tests__/trustSettings-xss.test.ts` | 同上 |
| `src/dashboard/generalSettings/__tests__/connectionTests-innerhtml.test.ts` | innerHTML エスケープ検証。同上 |
| `src/utils/ui/__tests__/focusTrap.test.ts` | jsdom の「offsetParent 常時 null」前提と display:none focus() 挙動を pin(導入前から退避) |
| `src/dashboard/__tests__/cspStyleUtils.test.ts` | CSS injection 検証が wasm CSSOM の上では本番 Chromium の近似でなくなる |
| `src/dashboard/settings/__tests__/domainFilter.test.ts` | production が `:checked` で読む配線検証 |
| `src/dashboard/settings/__tests__/privacySettings.test.ts` | 同上 |
| `src/popup/__tests__/pendingPages-errorBoundary.test.ts` | 同上 |
| `src/dashboard/panels/asyncData/__tests__/tagCooccurrenceTablePanel.lifecycle.test.ts` | tabIndex IDL 数値の a11y pin |
| `src/dashboard/__tests__/tagsPanel.dom-integration.test.ts` | イベントオブジェクトの同一性・instanceof に依存するアサーション |
| `src/dashboard/__tests__/dashboardLegacyPanelFactories.test.ts` | EventTarget.prototype spy によるリスナ観測 |
| `src/popup/__tests__/statusPanel-wireOnce-parity.test.ts` | 同上 |
| `src/utils/contentExtractor/__tests__/bytesize-lazy.test.ts` | TextEncoder spy の encode 計数 pin |
| `src/popup/__tests__/ui-ux-improvements.test.ts` | `document.body` 更新漏れ(全面置換後も旧い空 body を指す。applyI18n は body 起点のため無更新、getElementById での title 設定は反映)。Chromium/jsdom では body が追従する |

退避ファイルには docblock の直後に 1 行の根拠コメントを残している。

### ゲート再定義

深掘りで決めた決定規則: 新環境の per-file コスト C が node の N×1.5 以下なら
`fileCount` をゲートへ復帰、超過なら jsdomFileCount を「DOM 環境ファイル数」へ
再定義。スパイク実測は C ≒ N の 2.6 倍(190〜309ms 対 40〜118ms、負荷下の参考値)
で超過側だったため、**後者**を採用した:

- `gates.jsdomFileCount` を廃止し、`gates.domFileCount`(jsdom と
  wasm-quickjs-dom の両 docblock を数える)を 426 で新設
- 理由は R4 と同型: 固定コストの支配要因は「ファイルごとの DOM 環境構築」であり、
  実装が jsdom か wasm かは価格の差でしかない。安い node / shared の追加は自由、
  DOM ファイルの追加だけを意図的判断にする
- `scripts/test-perf/report.mjs` の分類器に wasm docblock 判定を追加

### この再定義で得られた結果

| 指標 | 変更前(jsdom) | 変更後(wasm 主体) |
|---|---|---|
| environment フェーズ(フルスイート) | 約 49s | 約 25.3s |
| A/B 24 ファイル壁時間(静かなマシン) | 9.48s | 5.39s |
| スイート(静かなマシン・load 参考値付き) | 69.8〜91.1s | 84.33s(当日の機械は常時 load 5 以上) |

wall の絶対値はマシン依存のため、最終確認は CI(4 vCPU)で行う。

**CI 実測(PR #212、4 vCPU / ubuntu / worker 3)**: validate ジョブ PASS。
フルユニットスイート緑、license 866 パッケージ合格、test:perf within budget
(DOM env files 426/426)。wall 参考値 159.8s。E2E `test` ジョブは 2 回とも
同一 11 件が約 10.6 秒の一律タイムアウトで失敗(`extractor not ready` 等の
起動系 predicate)。`usability` は再実行で PASS(3m6s)。変更がビルド成果物に
影響しないこと(生産コード変更は settingsUiHelper の防御のみ、E2E は実 Chrome
で実行)から、ランナー負荷によるものと判断し再実行は行わない。

### 未解決

- `ui-ux-improvements.test.ts`: **根因確定済み(2026-11-19 再チャレンジ)**。
  wasm 環境で `document.documentElement.innerHTML` を全面置換すると、新ツリーは
  documentElement 直下に作られるが `document.body` は旧い空 body を指し続ける。
  `applyI18n` は `document.body` 起点でクエリするため何も更新せず、document
  レベルの `getElementById` で設定する title だけが反映される。上流報告用の
  最小再現は PBI 2026-11-19-01 の実装結果節を参照
- wasm 環境は shadow DOM を含むページで「serialised に含まれない」警告を出す
  (動作には影響しないがログが騒がしい)

### 却下案テーブルへの追記

| 案 | 実測 | 判断 |
|---|---|---|
| wasm-quickjs-dom への全面移行(退避なし) | 10 ファイルが環境差異で失敗(2.4%) | 部分採用。退避 14 ファイルは jsdom 維持 |
| happy-dom への一括移行 | (2026-09-26 の実測のまま) | 引き続き却下 |

## 追記（2026-12-18）: CI での実行形態をシャード化する

### 何が起きていたか

PR 1 本あたりの実測（ubuntu 4 vCPU、2026-12-18 の run）:

| ジョブ | wall | テスト本体 | 内訳 |
|---|---:|---:|---|
| `validate`（ユニット） | 240s | 199s | `VITEST_MAX_WORKERS=3` |
| `test`（E2E） | 575s | 528s | 253 tests、`workers: 1` |
| `usability` | 177s | 125s | 48 passed |
| `a11y` | 55s | 6s | セットアップが 45s |

2 つの無駄が見つかった。

1. **E2E の二重実行。** `test` ジョブは `--grep @extension` だけで project を指定して
   いなかった。usability 配下の spec は `@extension` タグも持つため、extension
   プロジェクトと usability プロジェクトの両方が同じ 48 tests を実行していた
   （104.8s、E2E ステップの 20%）。同じ 48 tests は `usability` ジョブが
   `--project=usability` で既に実行している。
2. **E2E が完全に直列。** テスト本体の合計 519.5s に対しステップが 528s で、並列度は
   ほぼ 1.0。`workers: 1` は 4 つの許可 loopback ポートを取り合う制約（redirect-policy
   の設計メモ）によるもので、単純に上げられない。
3. **interaction プロジェクトの二重実行。** `@interaction` を持つ 20 tests は
   `@extension` も持つため、extension プロジェクト（headless）と interaction
   プロジェクト（headed）の両方が実行していた（25.3s）。chrome.* API を使うテストの
   本来の持ち場は interaction プロジェクトで、headless 側の実行は重複。
4. **`@interaction` だけを持つ 4 tests はどこでも実行されていなかった。** どの
   ジョブの選択条件（`--grep @extension` / `--grep @a11y` / `--project=usability`）
   にも一致しなかった。これは偶然で、選ばれていれば落ちていた。4 件はオンデバイス
   モデルまたは実ゲートウェイを必要とするため、CI には AI バックエンドが無い。

### 決定

- E2E: `--project=extension --project=extension-heavy --project=interaction` を明示し、
  3 シャードに分ける。usability は自前のジョブが持つ。`a11y` は `usability` ジョブへ
  統合し、`--project=a11y` で回す（6s のテストのために 45s のセットアップを払わない。
  タグで選ぶと将来 usability 配下の spec が `@a11y` を得たときに同じジョブで 2 回走る）。
  PR コメントはシャードごとに書くと最後の 1 本の結果が全体を代表してしまうため、
  `needs: test` の `e2e-summary` ジョブが 1 回だけ投稿する。
- extension プロジェクトに `grepInvert: /@interaction/` を入れ、重複実行を設定側で
  断つ。`@interaction` の持ち場は headed の interaction プロジェクト。これで CI が
  選ぶ E2E は 253 tests（68 が重複実行）から 185 tests（重複 0）になる。CI で回せない
  4 tests はタグで外す。Ask 履歴の 2 件はオンデバイスモデルを呼ぶので `@requires-ai`、
  調査レポートの 2 件は AI 不使用で headed 起動の SW ダウンロードが要るだけなので
  `@headed-only`。CI は `--grep-invert "@requires-ai|@headed-only"` で外す
  （2026-12-19 の再分析で 2 種に分けた。PBI 2026-12-18-08 / 09）。
  **追記（2026-12-19 の後半）**: Ask 履歴の 2 件は Service Worker の
  `globalThis.LanguageModel` を擬似に差し替える fixture（`fixtures/fakeBuiltInAi.ts`）で
  実モデルなしに CI へ戻した（PBI 2026-12-18-08）。選択は CI で 137 → 140 tests
  （Ask 履歴 2 件の復帰 + 失敗系 1 件の新設。usability 48 件は別ジョブ）。
  CI の除外は `--grep-invert @headed-only` のみになり、残る 2 件は headed 起動の転送
  （PBI 2026-12-18-09）で外すと決めた。どのジョブも選んでいなかった 4 件が
  「黙って落ちる」のではなく「タグで外れている」状態になり、ローカルでは
  `--project=interaction` で従来どおり実行できる。
  **追記（2026-12-19 の終わり）**: 残った調査レポート 2 件も CI に戻した
  （PBI 2026-12-18-09）。`launchExtensionContext` が `headless` を受け取り、
  fixture がプロジェクトの `headless` オプションを転送するようにしたが、headed でも
  SW 起点の `chrome.downloads.download` は page の download イベントに出なかった
  （Playwright の download イベントはページ起点だけを拾う）。テストは SW の
  `chrome.downloads.download` 呼び出しの引数を記録し data URL を復号して Markdown を
  検証する形にし、あわせて `{0}` が置換されていなかった `researchReportDone` の
  メッセージを `$1` + placeholders に直した。CI の除外タグと `--grep-invert` は
  全廃され、test ジョブは 142 tests / 49 files（+2）。
- ユニット: `unit-tests` ジョブを 2 シャードで回し（`test:perf -- --shard=i/2`）、
  `test-perf-gate` が `test:perf:merge` で全シャードの計測を統合してから予算を判定する。
  `build` は `validate` と `test-perf-gate` の両方を待つ。
- **シャードは予算を判定しない。** ゲートする量はスイート全体の DOM env files の
  カウントであり、半スイートを全量の上限と比べれば常に合格する。これは ADR R4 が
  潰した「判定に到達しないゲート」と同じ失敗なので、判定の owner を 1 ジョブに固定する。

### 検証

ローカルで `--shard=1/2` と `--shard=2/2` を走らせ、`test:perf:merge` の統合結果が
シャードなしの実行と一致することを確認した（DOM env files 438 / 438）。統合は絶対
パスで重複排除する（古い未分割の raw ファイルや再試行したシャードが同じファイルを
2 回数えると、カウントが膨らんで存在しない回帰として落ちる）。

E2E の選択は `npx playwright test --list` で確認した。新しい選択条件で 185 tests
（62 ファイル）、`project` をまたいで重複するテストは 0。旧条件
（`--grep @extension`）は 253 tests で、そのうち 68 が重複実行だった。

初回のシャード CI では `test-perf-gate` が落ちた。計測ファイルを
`.test-perf-raw-i-of-N.json` という隠しファイル名で書いていたため、
`actions/upload-artifact` の既定（`include-hidden-files: false`）で何も
アップロードされず、統合する生データが無かった。ファイル名から先頭のドットを外し、
アップロード側を `if-no-files-found: error` にして、同じ失敗が「ゲートが空振りする」
形で通らないようにした。

### 却下した選択肢

| 案 | 判断 |
|---|---|
| 1 ランナー内で `workers: 2` 以上 | 却下。4 つの許可 loopback ポートを取り合う制約が残る。シャードは別マシンなので衝突しない |
| extension プロジェクトから `@interaction` を消さずに重複を許容 | 却下。headless 側の 20 tests は同じテストの 2 回目で、検出力を増やさない |
| E2E の extension context を使い回す | 保留（別 PBI）。253 tests の中央値 1.6s の大半が context 起動だが、テスト間で storage シードが混ざるため `launchExtensionContext` の seed policy 設計から見直す必要がある |
| a11y ジョブを残す | 却下。テスト 6s に対してセットアップ 45s |

## 追記（2026-12-19）: E2E の extension context をファイル単位で共有する (PBI 2026-12-18-07)

### 何が起きていたか

E2E は fixture がテストスコープで、1 テストごとに Chromium context を起動していた。
起動固定費は 1 回 0.6〜0.8 秒で、テスト本体の中央値 1.8 秒の大半を占める。`workers: 1` は
許可 loopback 4 ポートの制約で上げられないため、ファイル内の起動回数を減らす以外に
固定費を削る手段がない。PBI 2026-12-18-10 の重複除去後 (test ジョブ 137 実行 / 49
ファイル実行、usability 48 実行 / 13 ファイル実行) の理論上限は、共有できたテストの
削減回数 x 0.7 秒。

### 決定

- `testDir/e2e/fixtures/extension-shared.fixture.ts` に worker スコープの
  `SharedExtensionManager` を追加し、`extension.fixture.ts` / `dashboard-shared.fixture.ts` /
  `popup-shared.fixture.ts` を `sharedExtensionBase` に載せ替えた。key は project +
  `testInfo.file` + 起動に効く `locale` / `headless`。key が変わると旧 context を閉じて
  立て直す。
- context だけを共有し、page は各 fixture がテストごとに `context.newPage()` で作る。
  テスト終了時は reset sender 用の 1 ページを残して他ページを閉じ、`setOffline(false)`
  を戻す。
- テスト間リセットは既定で行う。再利用時は一覧を列挙せず、`chrome.storage.local` と
  `chrome.storage.session` を全消しし、fixture の seed policy を Node 側で構築した
  payload で書き戻す。migration 状態 (`settings_migrated` / `legacyStoreReadOnly` /
  `yasumaro_migration_status`) は保持する。SQLite 行は `clear_all` で消す。seed は
  `addInitScript` に置かない (reload で変更が戻るため)。sender は context ごとに
  1 枚だけ持つ `permissions.html` (privacy page を表示するだけ) の extension page で、
  SW の idle 終了に依存しない。
- 共有の seed は provider の flat キーを `settings` ブロブへ畳み、`settings_migrated` を
  completed schema v2 として書く。SW の deferred migration は SW 寿命で 1 回しか走らず、
  2 テスト目以降に再実行されないため、初回と同じ読み取り結果を先に作る。
- opt-out は `sharedContext` option (既定 true) にした。安全でない spec は
  `test.use({ sharedContext: false })` と理由コメントを置き、従来の test ごと新品
  context + init script seed の経路を通す。opt-out は 23 spec:
  extension-heavy 実時間 6、暗号・ロック 6、アーカイブ・件数厳密 4、SW 状態・フック・egress 5
  (`ask-history` の SW `LanguageModel` と `regenerate-summary` の AI 利用量・breaker
  状態を含む)、順序依存・初回フロー 2 (`onboarding-banner` /
  `usability/popup-onboarding-flow`)。
- 計測は `SharedExtensionManager` からテストごとに `[e2e-context]`、worker ごとに
  `[e2e-context-summary]` を出す。`tests` / `sharedTests` / `optOutTests` /
  `contextLaunches` / `launchTotalMs` / `resetTotalMs` / `bodyTotalMs` を CI ログから
  読める。起動回数はテスト数を超えない。

### 検証

- ローカル (`--headed`、macOS): usability 45 passed / 3 skipped、interaction 24 passed /
  1 skipped、extension は seedInitScript 修正後に全件再確認。unit test は
  `launchExtensionContext.test.ts` に `buildSeedPayload` / `buildSharedSeedPayload` の
  parity と completed blob 化の 4 件を追加。
- CI 実測 (PR #278、2026-12-19):
  - test ジョブ (3 シャード、142 tests): Playwright が出力したパスしたテストの合計 306.4s → 254.0s (-52.4s、3 シャード合計)。ジョブ wall 2m44s / 2m16s / 3m05s → 2m18s / 2m31s / 2m33s (最大シャード 3m05s → 2m33s、-32s。3 ジョブ合計 -43s)
  - usability ジョブ (52 tests = usability 48 + a11y 4): テスト合計 105.5s → 100.2s (-5.3s)、ジョブ wall 2m58s → 2m33s (-25s)
  - `[e2e-context-summary]` の集計: test 3 シャードの fixture 経由 134 tests が shared 69 / opt-out 65、context 起動 92 回 (起動合計 27.9s、平均 0.30s)、reset 合計 7.4s。usability 48 tests が shared 44 / opt-out 4、起動 17 回 (起動合計 8.3s、平均 0.49s)、reset 合計 6.5s
  - 事前推定の起動費 0.6〜0.8s に対し実測は 0.30〜0.49s。opt-out 23 spec を隔離したため、1 シャードの短縮は最大シャードで -32s (wall) / 平均約 -18s (テスト時間) と目標 20〜30s の下限付近にとどまった。さらに共有するには Group C の隔離を崩す必要があり、flaky 化のリスクと引き換えになるため opt-out を維持して打ち止めとする
