# なぜなぜ分析 30 回 x 3 視点 ― 未実施候補 (2027-01-01)

対象: round6 深掘りで「全件同列実装」と決定した後、まだ未実施の候補。
- A. 永続化・実行基盤: session storage 境界の全面移行、local Markdown スケジューラの重複 install、publish polling / Chromium launch の重複
- B. コレクション: savedCollectionsPanel の I/O 混在・二重描画・v2 要約欠落、collection clause 変換と V2 fan-out の重複
- C. 表示・リンク: ロケール・日時フォーマッタの統一、安全な外部リンク presenter の重複と gate ドリフト

方法: 各クラスタについて 原因系 / 検証系 / 設計系 の 3 視点で 30 チェーンを回し、次の実装単位と検証項目へ落とした。
根拠: `pbi/2027-01-01-00-backlog-holistic-review.md` の様子見リスト、2027-01-01 の SoC/DRY レビュー結果、実コードの file:line。

## 視点の定義

| 視点 | 問い | 成果物 |
|---|---|---|
| 原因系 | なぜこの状態なのか。真の制約は何か | 現状の事実、再発条件、優先度 |
| 検証系 | なぜそう言えるのか。どう壊れないと確かめるか | 回帰テスト、計測、DoD |
| 設計系 | なぜこの案か。何を捨てるか | 実装手順、分割、代替案、落とし穴 |

---

## A. 永続化・実行基盤

### A-原因系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ session storage が分散したままか | 前ラウンドは nav trail の失敗伝播だけを直し、92 箇所の直接参照は広域移行として保留した | bounded session port の PBI |
| 2 | なぜ 92 箇所もあるのか | MV3 の SW 再起動対策で各モジュールが独立に chrome.storage.session を触った | 所有者を明確化して段階移行 |
| 3 | なぜ失敗時の扱いが違うのか | 重要度の異なる状態 (確認トークン、キャッシュ、カウンタ) が同じ API を使う | 3 ポリシーに分類 |
| 4 | なぜ「握って空」が多いのか | 補助キャッシュは失敗で主処理を止めない方針 | 補助は best-effort を型で表す |
| 5 | なぜ一部は throw するのか | confirm token など安全性上 fail-closed が要る | 重要状態は明示 port で throw |
| 6 | なぜ nav trail で実害が出たのか | writeMap が例外を投げ、VALID_VISIT が記録前に await していた | 既存修正を他経路にも展開 |
| 7 | なぜ未移行のまま放置されたか | 前ラウンドは top 5/12 を優先し、92 箇所を RICE 未採点で台帳送りにした | 残件を同列実装へ戻した |
| 8 | なぜ 1 PR で全部移行しないのか | 92 箇所はファイル排他とテスト影響が広く、事故時の切り分けが難しい | 層別に 3〜4 バッチ分割 |
| 9 | なぜ local Markdown scheduler が重複するのか | service-worker の init と alarmRegistry の 2 行が同じ initExportScheduler を呼ぶ | install 所有者を 1 つにする |
| 10 | なぜ registry の 2 行が同じ hook を持つのか | 2 つの alarm 名に 1 つの install hook を貼ったため | 共有 install は 1 行に集約 |
| 11 | なぜ initExportScheduler は毎回 clear/create するのか | timing 変更時に旧 alarm を確実に消すため | 同一 timing なら no-op の idempotent 化 |
| 12 | なぜ SW wake で時刻がずれるのか | chrome.alarms.create が同名 alarm を置換し初回発火を再計算する | get-then-create / timing 比較 |
| 13 | なぜテストで検出されなかったのか | 1 回の起動しか assert せず、alarm 時刻の保持を見ていない | 連続 init の回帰テスト |
| 14 | なぜ publish polling が重複するのか | CWS と Edge の応答形が違い、それぞれ独立に 30×10s ループを書いた | 汎用 poll helper へ集約 |
| 15 | なぜ Chromium launch/wait も重複するのか | GA smoke と upgrade test が別目的で別スクリプトとして成長した | 共通 launch helper の切り出し |
| 16 | なぜ gecko ID だけ先に直す価値があったのか | 文字列重複は単一変更でドリフトを止められる最小修正だから | 完了済み (PBI 13) |
| 17 | なぜ script 系は後回しにされたか | 製品コードより影響が狭いと見積もったが、release 事故は影響が大きい | release 優先度を再評価 |
| 18 | なぜ A 群が残ったのか | storage の一部だけを PR #337 で完了し、session 全面移行と scheduler/script は次バッチに残った | 次の第 1 バッチにする |
| 19 | なぜ session storage の所有者が必要か | 同じ key を複数モジュールが読み書きすると競合と失敗ポリシーが分散する | key ごとの owner 表を作る |
| 20 | なぜ今 key 所有者表がないのか | 新しい SW 状態を追加するたびにモジュール内定数で済ませてきた | 実装前に棚卸し |
| 21 | なぜ session と local の境界が曖昧か | 再起動で消えてよい状態と永続化すべき状態の判断を各機能が持つ | 分類表を先に固定 |
| 22 | なぜ port を注入する必要があるか | chrome モック依存を減らし、失敗注入テストを書きやすくするため | 既存 InMemory 実装を流用 |
| 23 | なぜ scheduler の二重 install が問題か | 起動ごとに複数回 clear/create され、alarm の予定が無駄に動く | 1 起動 1 install を pin |
| 24 | なぜ publish script の重複が問題か | timeout/retry の挙動が片方だけ変わり、release 時だけ事故る | 共通 helper とテスト |
| 25 | なぜ Chromium launch の重複が問題か | 起動オプションや SW 待ちの知見が片方だけ反映される | driver 共通化 |
| 26 | なぜこれらを同時にやる必要があるか | いずれも「実行環境ごとに手作りされた lifecycle」という同じ根を持つ | A 群として 1 テーマで処理 |
| 27 | なぜテストが書きにくかったのか | chrome.alarms / storage / browser の実物依存がロジックに混ざる | port/helper 注入で分離 |
| 28 | なぜ回帰が再発しやすいのか | 新しい起動経路や release API を追加するたびに別実装が生まれる | 共通 helper を唯一の入口にする |
| 29 | なぜ今回のターンで終わらなかったのか | PR #337 の検証と差分を保守的に閉じ、残りは次 PR に分けた | 次ターン先頭で A を実装 |
| 30 | なぜ A を最優先にすべきか | 起動・再送・release の実運用経路に直結し、放っておくと再び starvation/上書きが起きる | B/C より先に A |

### A-検証系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ先に bounded session port の契約を書くのか | 失敗ポリシーが 3 種あり、実装前に型で分けないと再び混在する | port の 3 インターフェースを定義 |
| 2 | なぜ get/set/remove の失敗注入が必要か | storage 例外は本番で稀だが実害が大きい | fake で reject を注入 |
| 3 | なぜ主要モジュールごとに移行チェックするのか | 92 箇所を一括置換すると意味の違う catch を壊す | バッチごとに pin テスト |
| 4 | なぜ key owner 表をテストで固定するのか | 新規 key 追加時に owner 不明の直接参照が増えるのを防ぐ | static 検査を追加 |
| 5 | なぜ alarm の連続 install を測るのか | 「2 回目に create されない」を時間ではなく call 回数で固定できる | 既存 stubChromeAlarms を利用 |
| 6 | なぜ既登録と未登録の両方を試すのか | get-then-create の両分岐を押さえるため | 再起動 2 回の状態 fake |
| 7 | なぜ local-md は timing 別に確認するのか | idle/daily/manual/immediate で作成対象が変わる | 4 モードの既存テストを拡張 |
| 8 | なぜ publish polling は sleep を注入するのか | 実時間 30×10s を待たずに timeout と成功を再現する | 既存 DI 流儀を維持 |
| 9 | なぜ 3 回 retry の境界を試すのか | Edge の InProgressSubmission は回数依存 | 1/2/3 回目の分岐を pin |
| 10 | なぜ launch helper は fake browser で確認するのか | 実ブラウザなしで serviceWorker 登録待ちと CDP 分岐を検証する | 起動引数と待ち順を golden |
| 11 | なぜ成功時の既存動作も見るのか | helper 化で起動オプションが欠けると smoke が全滅する | snapshot 比較 |
| 12 | なぜ error 時のログも確認するのか | 失敗が無音化すると運用で気づけない | logWarn 引数を assert |
| 13 | なぜ release workflow の呼び出しも検証するのか | 未使用の helper を作っても呼ばれなければ意味がない | workflow/ref テスト |
| 14 | なぜ script の CLI 実行を 1 回通すのか | import だけでなく引数解析と出力先も壊れやすい | `--help` とサンプル実行 |
| 15 | なぜ最終ゲートを `validate` + `build` にするのか | 既存の定義完了条件と同じ検証面を保証する | 各 PR で実施 |
| 16 | なぜ型検査だけでは不十分か | 失敗の握り潰しや順序は型で見えない | 挙動テストを併用 |
| 17 | なぜ lint だけでは不十分か | layer gate は import を押さえるが実行時挙動を見ない | unit + integration |
| 18 | なぜ browser E2E を必須にしないのか | A 群の多くは単体で再現でき、CI 時間を増やさないため | 対象単体テストを厚く |
| 19 | なぜ session storage の quota を考えるのか | 大量書き込みは session quota を超え、握る経路で無音になる | 上限とサイズ検査を port に |
| 20 | なぜ新規 key は session port 経由を強制するか | 既存の分散を再発させないため | lint/レビュー checklist |
| 21 | なぜ既存 92 箇所に例外を許すか | 一部は migration 互換などで即時移行が難しい | 例外理由をコメント固定 |
| 22 | なぜ段階移行の各段で build するのか | import 経路変更が bundle 分割を変える | bundle check |
| 23 | なぜ alarm reset を時刻で見ないのか | 実時間テストは flaky で禁止 | create 回数と引数で判定 |
| 24 | なぜ publish helper のレスポンス形式を複数試すのか | 実 API は非 JSON や欠損フィールドを返す | 既存 parse tests を移植 |
| 25 | なぜ再発防止を PBI の DoD に入れるのか | 修正だけでは同じ手書きが再導入される | 共通 helper 使用を検査 |
| 26 | なぜ A 群の検証は独立に回せるのか | ファイルが B/C と重ならない | 並列実装可能 |
| 27 | なぜ失敗時の切り分けを記録するのか | 次のラウンドで同じ調査を繰り返さない | 台帳へ結果追記 |
| 28 | なぜ未実装のまま分析だけ残すのか | 今回は分析依頼であり、実装前にリスクと手順を固定する必要がある | 次 PR の入力にする |
| 29 | なぜ分析結果を DoD に落とすのか | ただの感想にせず検証可能な作業へ変換するため | 各 PBI のテスト戦略へ転記 |
| 30 | なぜ A の完了を最優先で確認するか | 起動・再送・release の基盤が安定して初めて B/C の変更が安全になる | A 完了後に B へ進む |

### A-設計系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ 1 つの `SessionStoragePort` にするのか | 呼び出し側の重複を減らし、失敗ポリシーを明示できる | 3 メソッドの最小契約 |
| 2 | なぜ AreaStoragePort を再利用しないのか | local と session の両方を扱う既存契約はあるが、失敗ポリシーを表現しない | 必要なら薄く合成 |
| 3 | なぜ best-effort と fail-closed を別関数にするのか | catch の意図を名前で表し、レビューで見落とさない | `getOrNull` / `getOrThrow` |
| 4 | なぜ module-local key を残すのか | 既存の SW 状態は StorageKeys ではなく session 専用 | key 定義だけ共通化 |
| 5 | なぜ先に nav trail/confirm token/cache から移すのか | 失敗影響が明確でテストがある | 第 1 バッチの対象 |
| 6 | なぜ migration/envelope は後段か | セキュリティ契約が強く、変更影響が広い | 第 2 バッチ |
| 7 | なぜ local-md installer を 1 か所にするのか | service-worker と registry の二重起動を防ぐ | registry 側を唯一の owner に |
| 8 | なぜ service-worker の export-scheduler phase を残すか | 起動フェーズの観測契約がある | 呼び先を registry に寄せるか phase を調整 |
| 9 | なぜ initExportScheduler を idempotent にするのか | timing 未変更なら alarm の scheduledTime を保つ | 既存 alarm の存在確認 |
| 10 | なぜ timing 変更時は再作成するのか | 旧モードの alarm を残さない | mode 比較付き bypass |
| 11 | なぜ publish polling helper を lib.mjs に置くのか | publish スクリプトの共通層が既に lib.mjs | `pollOperation` |
| 12 | なぜ CWS/Edge の分岐は残すのか | 状態名と失敗投影が異なる | callback で差分だけ注入 |
| 13 | なぜ Chromium launch helper を新規 module にするのか | smoke と upgrade の両方から import し、循環を避ける | `chromiumSessionCore.mjs` |
| 14 | なぜ failure 時の cleanup を helper に寄せるのか | context close 漏れが起動失敗で再度起きる | finally で保証 |
| 15 | なぜ A 群を 1 PR にまとめるのか | 同じ lifecycle 基盤の変更で、まとめて検証した方が再発を防げる | ただし PBI 内はコミット分割 |
| 16 | なぜ script 変更を製品コードと別 PR にするのか | review 観点と CI の性質が違う | 別 PR で小さく |
| 17 | なぜ既存の port 注入パターンに合わせるのか | fake 注入の規律が既にある | 既存 InMemory を再利用 |
| 18 | なぜ catch を握る場合も log を残すのか | 無音失敗を防ぐ | 必須は logWarn + code |
| 19 | なぜ session quota を helper で扱うのか | 巨大 payload は session に置けない | サイズ上限を検査 |
| 20 | なぜ 92 箇所を一度に置換しないのか | 挙動差が大きく、レビュー不能になる | 所有者単位で分割 |
| 21 | なぜ既存のテストを先に固定するのか | 移行前の挙動を golden にするため | 対象テストを先に実行 |
| 22 | なぜ alarm の引数形を pin するのか | 周期・when・period の誤りは実時間まで気づけない | create 引数を assert |
| 23 | なぜ script の helper は export するのか | 直接テストできるようにするため | 既存 script tests に追加 |
| 24 | なぜ launch helper は環境変数を引数化するのか | CI ごとのブラウザパス差を吸収 | `resolveBrowserExecutable` を使う |
| 25 | なぜ「削除」より「共通化」を選ぶのか | 機能自体は必要で、重複だけが問題 | 既存挙動を維持 |
| 26 | なぜ失敗注入を仕様に含めるのか | 例外経路が本番の信頼性を決める | 受入基準に明記 |
| 27 | なぜ A を B/C より先にするのか | 永続化・起動の誤りは他の全機能を巻き込む | 依存順で先頭 |
| 28 | なぜ完了後に台帳を更新するのか | 候補の残数を常に実態へ合わせるため | 完了ごとにアーカイブ |
| 29 | なぜ分析で終わらせず実装へ渡すのか | 同じ議論を繰り返さないため | 次 PR の PBI を作成 |
| 30 | なぜこの分析が 30 連鎖で足りるか | A 群の論点を原因・検証・設計で出し切った | 次は実装結果で再評価 |

---

## B. コレクション機能

### B-原因系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ savedCollectionsPanelView が I/O を持つのか | 初期に View と Panel の境界が曖昧なまま repository/service を直接 import した | actions を分離 |
| 2 | なぜ Panel 側も保存処理を持つのか | 後から panel 側で view の保存を上書きしたため二重所有になった | 保存経路を 1 本化 |
| 3 | なぜ二重描画が起きるのか | loadSavedCollectionsRegion 内の render と、await 後の panel renderSaved が両方走る | どちらか一方に統一 |
| 4 | なぜ v2 コレクションの要約が欠けるのか | row renderer が v1 `describeCollectionQuery` を呼び、v2 の clauses/ids を読まない | V2 formatter に切替 |
| 5 | なぜ CONDITION_LABELS が重複するのか | panel と view の双方でラベル表を持った | 共有定数へ |
| 6 | なぜ timestamp import が history view 経由か | pendingRowRenderer の直 import を避けた過去の便宜 | utils 直参照へ |
| 7 | なぜ clause 変換が複数あるのか | preview 用の toStorageQueries と実行用の resolveCollectionQueries が別成長した | 純粋 helper に統合 |
| 8 | なぜ V2 fan-out が history と report で重複するのか | 同じ AND/OR・pin UNION・上限規則を別々に実装した | 共通ファンアウト helper |
| 9 | なぜ askEvidence にも date 解釈があるのか | post-filter 用に同じ localDayRange を別実装した | 共通 clause helper へ |
| 10 | なぜ preview と実行がずれたのか | 同じ見た目の条件でも別関数を通るため | 単一変換に寄せる |
| 11 | なぜ今回未実施だったのか | 前ラウンドは上位 5 テーマと堅牢性修正を優先し、B は台帳送りになった | 次バッチで実装 |
| 12 | なぜ B が重要か | ユーザーに見えるコレクション一覧の要約欠落と二重描画がある | 実害ありとして同列処理 |
| 13 | なぜ tests が守っていなかったのか | panel と view が分かれたまま個別テストされ、統合経路の重複を pin していない | 統合回帰テスト |
| 14 | なぜ保存済みコレクションが複数経路で使われるのか | history、report、ask、preview の 4 機能が共通データを読む | 共通 contract を定義 |
| 15 | なぜ v2 だけ要約が落ちるのか | v2 追加時に一覧 renderer の更新が漏れた | 型/テストで網羅 |
| 16 | なぜ重複ラベルが生まれたのか | 共有 utility を作らず panel と view でコピーした | SSOT 化 |
| 17 | なぜ保存 action が view に残るのか | delete は panel 側へ移ったが save は残った | 使われない経路を削除 |
| 18 | なぜ load 関数が container を受けるのか | 元は DOM を直接描画していた名残で、現在は未使用 | 引数整理 |
| 19 | なぜ cross-panel import が残るのか | 表示 helper を近くから借りる安易な import が残った | 直 import へ |
| 20 | なぜ B の変更が大きいのか | UI と repository と query semantics をまたぐ | 2 PR に分割 |
| 21 | なぜ split が必要か | view 分離と clause 統合は独立でテストも別 | PBI 15/16 に分割可 |
| 22 | なぜ既存テストが少ないのか | 保存済みコレクションは比較的新しく、統合テストが薄い | 先に characterization test |
| 23 | なぜ UI の二重描画に気づきにくいか | 機能は動くが余分な再描画が増えるだけ | render 回数で pin |
| 24 | なぜ v2 要約が空でも気づきにくいか | 条件なし/単純検索では v1 と同じに見える | clauses を使う fixture |
| 25 | なぜ collection helper を utils に置くのか | background の report と dashboard の両方から使う | Layer 0/1 の純粋 module |
| 26 | なぜ fan-out を共通化する価値があるか | AND window や pin/slice の修正が片方だけになるのを防ぐ | 共有 helper + parity tests |
| 27 | なぜ現在の 2 実装が既に危ういか | 上限や空 union の扱いが別コードで微妙に違い得る | 差分をテストで吸収 |
| 28 | なぜ今回 B を切ったか | A/C より依存が深く、先に UI と query の契約を固める必要がある | A 完了後に着手 |
| 29 | なぜ分析だけ残す価値があるか | 次の実装者が I/O 分離と query 統合の順序を迷わない | 手順を固定 |
| 30 | なぜ B を次にやるべきか | ユーザー可視の機能欠落と構造負債が同時に解ける | A の次 |

### B-検証系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ characterization test を先に書くのか | 現行の保存・削除・load 順序を壊さないため | 既存 UI テストを確認 |
| 2 | なぜ保存経路を 1 本にした後も保存結果を比較するのか | repository 呼び出し回数と値が変わらないことを見る | mock repository |
| 3 | なぜ二重描画を回数で検証するのか | DOM の見た目では気づけない | render spy |
| 4 | なぜ v2 要約テストが必要か | clauses と ids の両方を含む fixture で文言を確認 | panel view test |
| 5 | なぜ preview/実行の count 一致を検証するのか | 変換 helper 統合の実効性を示す | 同一 scope の両経路 |
| 6 | なぜ report/history の fan-out を同じテスト表にするのか | 同じ clause に対して同じ rows が返ることを保証 | parity テスト |
| 7 | なぜ AND window と pin をテストするのか | 重複化で既に差が出やすい境界 | 201 件超/欠損 pin |
| 8 | なぜ askEvidence の date 境界も見るのか | タイムゾーン境界の意味論が一致しないと検索結果が変わる | local day fixture |
| 9 | なぜ view が repository を import しないことを検査するのか | 再び責務が逆流するのを防ぐ | import 検査 |
| 10 | なぜ formatTimestamp の import 先を固定するのか | history view 経由の重い依存を持ち込まない | dependency test |
| 11 | なぜ CONDITION_LABELS の重複を検査するのか | ラベル追加時に片方だけ忘れるのを防ぐ | 共有 export を使用 |
| 12 | なぜ render 回数を CI で安定させるのか | DOM イベントの非同期で揺れやすい | await 条件付きで spy |
| 13 | なぜ load の container 引数削除をテストするのか | 呼び出し側の契約変更を明示 | 型検査 |
| 14 | なぜ保存処理の error path も見るのか | repository 失敗時に UI が二重更新しないこと | reject 注入 |
| 15 | なぜ削除/複製の既存操作を回帰にするのか | save 統合のついでに壊れやすい | 既存操作を維持 |
| 16 | なぜ collection view の a11y 属性を確認するのか | DOM 再構築の変更で属性が落ちる | 既存 a11y test |
| 17 | なぜ report の上限を固定するのか | fan-out 共通化で slice 位置がずれやすい | 上限+1 件 |
| 18 | なぜ空 selection の理由を変えないのか | 既存 BDD の no_records を壊さない | response shape pin |
| 19 | なぜ削除済み pin の除外数を確認するのか | V2 の既存仕様。共通化で失われやすい | excludedCount test |
| 20 | なぜ id order を固定するのか | pin の merge 順が表示順に影響 | sorted ids fixture |
| 21 | なぜ helper の純粋性をテストするのか | background から import 可能にするため | chrome なしで実行 |
| 22 | なぜ co-located test ではなく統合寄りにするのか | View と Panel の境界が今回の主題 | panel entry 経由 |
| 23 | なぜ mock を最小にするのか | 実装詳細への結合を避ける | 実 InMemory repository |
| 24 | なぜ B のテストを 2 段階にするのか | UI 分離と query 統合を別 PR で閉じる | 各 PR の回帰 |
| 25 | なぜ画面数の少ない順に進めるのか | panel 単体から始めると切り分けが速い | view 分離を先に |
| 26 | なぜ report/history の parity を最後に確認するのか | helper の契約が固まってから照合する | 最後のゲート |
| 27 | なぜ既存の golden を不用意に更新しないのか | 意図しない文言変更を防ぐ | 差分理由を記録 |
| 28 | なぜ今回 B は分析だけか | 実装は次の PR へ送った | 次回 DoD に反映 |
| 29 | なぜこの分析を台帳に残すのか | 再優先度付けの判断根拠にする | B 着手時参照 |
| 30 | なぜ B を独立検証できると良いか | UI 変更と query 変更を切り分けられる | テスト分離 |

### B-設計系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ actions を新モジュールへ出すのか | View を markup 専用にする | `savedCollectionsPanelActions.ts` |
| 2 | なぜ Panel を呼び出し側に残すのか | ライフサイクルと状態所有は Panel の責務 | panel が actions を注入 |
| 3 | なぜ save を view から削除するのか | 実行されない二重実装を残さない | view は onSave を呼ぶだけ |
| 4 | なぜ render を 1 回にするのか | load 関数の責務をデータ取得と通知に絞る | callback 1 回 |
| 5 | なぜ renderSaved 呼び出し側を直すのか | await 後の再描画は古い経路 | 1 箇所削除 |
| 6 | なぜ describeCollectionQueryV2 を使うのか | stored collection は v2 を保持し得る | 行要約を統一 |
| 7 | なぜ CONDITION_LABELS を共有するのか | panel の draft と row で同じ語彙を使う | 共通 const |
| 8 | なぜ formatTimestamp を直接 import するのか | history view の肥大化依存を切る | utils 直 import |
| 9 | なぜ clause 変換を純粋 helper にするのか | preview と実行で同じ入力→query を保証する | `resolveCollectionQueries` を共有 |
| 10 | なぜ helper の置き場を utils にするのか | dashboard と background の両方から使える | `utils/collectionQueryV2.ts` |
| 11 | なぜ既存 resolver を移すのか | 正しい実装が既にあるのに別実装が残るため | 重複 toStorageQueries を削除 |
| 12 | なぜ V2 fan-out を共通化するのか | merge/union/order の規則を 1 つにする | `selectRecordsForScope` |
| 13 | なぜ report と history の上限差は引数にするのか | 目的ごとに cap が違う | options で渡す |
| 14 | なぜ askEvidence は共通 clause 変換だけ使うのか | post-filter の評価は別で、変換と日付計算だけ共有 | helper 分割 |
| 15 | なぜ B を 2 つの PBI/PR に分けるのか | UI 分離と query 統合は独立 | 15/16 に分割 |
| 16 | なぜ先に view 分離をやるのか | テストと依存が軽く、次に query を触りやすい | 第 1 PR |
| 17 | なぜ query 統合を後にやるのか | report/history/ask の回帰範囲が広い | 第 2 PR |
| 18 | なぜ既存 export 名を保つのか | 他 panel が import している | compatibility wrapper |
| 19 | なぜ row summary の文言を変えないのか | 利用者に見える文字列だから | golden 更新は意図分のみ |
| 20 | なぜ repository call の順序を保つのか | 部分的失敗やイベント順序に依存し得る | characterization test |
| 21 | なぜ save の所有者を 1 つにするのか | 二重保存や描画競合を避ける | panel または actions のどちらか |
| 22 | なぜ View から SQLite を呼ばないのか | 描画と I/O の責務分離・テスト容易性 | actions に移す |
| 23 | なぜ B の変更を次セッションに送るか | 今回 A/C と独立で大きな差分のため | 優先順位を維持 |
| 24 | なぜ未使用引数を削るのか | API の意味を曖昧にしない | container 削除 |
| 25 | なぜ import 方向を検査するのか | 再び view→repository が入るのを防ぐ | 依存 pin test |
| 26 | なぜ既存テストを流用するのか | 仕様の再発明を避ける | 既存 suite を拡張 |
| 27 | なぜ段階コミットにするのか | 問題発生時に UI か query かを切り分ける | 2 commit |
| 28 | なぜ B を A の後に置くのか | storage 境界を先に整えると actions の port 注入がしやすい | A→B |
| 29 | なぜ plan を文書化するのか | 実装者の判断揺れを防ぐ | PBI 化 |
| 30 | なぜ B は完了までに時間がかかるか | UI と検索意味論の両方を触るため | 分割実行 |

---

## C. 表示・リンク

### C-原因系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ日付表示が統一されていないのか | `formatDate` 等の共通 seam を使わず各画面が `toLocaleDateString` を直接呼んだ | localeUtils へ寄せる |
| 2 | なぜ no-arg が残るのか | 既存の表示文字列を変えないため `undefined` を意図的に維持した箇所がある | 正規化を仕様として決める |
| 3 | なぜ connectionTests だけ `ja-JP` か | 過去に日本語固定の見た目で作られた名残 | ユーザーロケールへ |
| 4 | なぜ localeUtils に複数関数があるのか | byte 等価維持のため画面ごとの seam を分けた | 正規化方針を統一 |
| 5 | なぜ今回未統一だったのか | 前ラウンドは表示変更を避ける方針で台帳送りにした | 今回「意図した改善は許容」と決定 |
| 6 | なぜリンク presenter が重複するのか | 各 panel が HTML/anchor を手作りし、共有 helper を作らなかった | safeExternalLink helper |
| 7 | なぜ述語がドリフトしたのか | ある panel は isSecureUrl、別は regex `^https?://`、別は gate なし | 単一 predicate へ |
| 8 | なぜ askHistoryPanelView に gate がないのか | citation を安全な保存データと暗黙に仮定した | 必ず isSecureUrl |
| 9 | なぜ similarityClusterPanel が regex か | 先行実装の簡易判定をそのまま残した | isSecureUrl に統一 |
| 10 | なぜ anchor 属性が散在するのか | `target=_blank rel=noopener noreferrer` を各実装が手書き | helper が属性を所有 |
| 11 | なぜ raw HTML 文字列と DOM の両方があるのか | pendingRowRenderer は HTML 文字列、panel は DOM 操作 | 2 形態の helper |
| 12 | なぜ XSS ではないが危険か | javascript: 等を弾く gate が抜ける経路が生まれ得る | 防御を単一化 |
| 13 | なぜ今回未実施か | B/A より優先度が低いと判断し台帳送りにした | 次バッチ |
| 14 | なぜ C は見落としやすいか | 正常データでは表示が同じで、悪性 URL でだけ差が出る | security test |
| 15 | なぜ locale 統一は影響が広いか | 日付文字列が snapshot/golden に関わる | 変更対象を限定 |
| 16 | なぜ全画面一括が危険か | ロケール出力差で多数の golden が変わる | 画面単位に分割 |
| 17 | なぜ `'ja-JP'` 固定が問題か | 英語 UI でも日本語形式になる | getUserLocale |
| 18 | なぜ `undefined` が問題か | OS/ブラウザ既定に依存し CI と実機で揺れる | getUserLocale に固定 |
| 19 | なぜ no-arg が残るか | 旧コードの可読性重視で統一していない | 検索 grep で一括管理 |
| 20 | なぜ localeUtils に getUiLanguage があるか | prompt 用は既に正規化済み | 表示にも展開 |
| 21 | なぜ CSS/リンク属性の共有が進まないか | panel ごとに DOM 生成方法が異なる | helper API を最小に |
| 22 | なぜ今回 C を分析対象にしたか | 重要候補を全件同列実装すると決めたため | 実装へ |
| 23 | なぜ C が未実装か | 前回のターンは A 完了までで時間切れ | 次の第 2 バッチ |
| 24 | なぜ security 観点で優先か | gate なしリンクは将来 XSS/JS URL 混入の温床 | C 内で先に presenter |
| 25 | なぜ locale は後でもよいか | 機能欠落ではなく一貫性の問題 | presenter の後 |
| 26 | なぜ C を 2 PBI に分けるか | 表示文字列変更とリンク安全は別検証 | 分離 |
| 27 | なぜ既存の date test を読む必要か | byte 等価を pin している可能性 | golden を確認 |
| 28 | なぜ新しい locale golden が必要か | 意図した表示変更を固定するため | 対象画面ごと |
| 29 | なぜ C は再発しやすいか | 新 panel が再び直接 toLocale/anchor を書くため | lint/helper 推奨 |
| 30 | なぜ C を完了させる価値があるか | セキュリティと多言語の一貫性を同時に改善 | 次バッチで閉じる |

### C-検証系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ locale 変更前に対象文字列を列挙するか | 表示差分を意図分だけにするため | rg で全 toLocale を洗う |
| 2 | なぜ golden を更新するのか | 正規化後の出力を将来固定する | 画面ごとに更新 |
| 3 | なぜ locale を注入可能にするのか | CI と端末の OS ロケール差を排除 | getUserLocale mock |
| 4 | なぜ `'ja-JP'` を英語テストで検証するのか | 固定値が残らないことを示す | en-US 期待値 |
| 5 | なぜ rely できない undefined を禁止するのか | CI 実行環境で出力が変わる | 標準ロケール引数 |
| 6 | なぜ presenter をセキュリティテストするのか | `javascript:` や `data:` がリンク化されないことを示す | `isSecureUrl` 各分岐 |
| 7 | なぜ `rel`/`target` をテストするのか | 属性欠落はクリック時まで気づけない | HTML/DOM 両検証 |
| 8 | なぜ askHistoryPanelView の修正テストが必要か | 唯一 gate がなかった経路 | citation fixture |
| 9 | なぜ similarityClusterPanel の regex 置換をテストするのか | 既存の prefix 判定との差を固定 | 大文字/空白以外 URL |
| 10 | なぜ生 HTML と DOM の両 helper を検証するのか | 使用箇所が 2 形態ある | 各テスト |
| 11 | なぜ既存 panel の文字列 snapshot を見るのか | helper 化で markup が変わらないように | 既存 tests |
| 12 | なぜ noopener と noreferrer の両方か | 既存規約の維持 | 属性完全一致 |
| 13 | なぜ host 表示テキストも検証するのか | URL だけでなく表示崩れを防ぐ | helper test |
| 14 | なぜ security と locale を別テストにするのか | 変更対象と原因が独立 | PBI 分割 |
| 15 | なぜ rollout を段階化するのか | golden 差分をレビューしやすくする | 2 PR |
| 16 | なぜ全 panel の grep を CI に入れないのか | 誤検知が多いため、まず helper 利用を定着 | 段階導入 |
| 17 | なぜ既存の localeUtils テストを通すのか | helper 契約の回帰確認 | validate |
| 18 | なぜ getUiLanguage と getUserLocale を区別するか | ja/en 判定と表示 locale は別物 | 適切な関数を使う |
| 19 | なぜ Intl 失敗フォールバックを見るか | 古い環境での挙動を壊さない | 既存テスト |
| 20 | なぜ locale 出力のタイムゾーンを固定するか | 日付境界でテストが揺れる | TZ 固定 fixture |
| 21 | なぜ helper の引数型を検査するのか | Date/string/number 混在を防ぐ | 型テスト |
| 22 | なぜ DOM 要素の安全性を a11y と合わせて見るか | リンク化不能時に span になるため | a11y snapshot |
| 23 | なぜ C の検証を軽量に保つか | 単体で完結し E2E 不要 | unit tests |
| 24 | なぜ変更後 build を確認するのか | helper import が bundle 分割を変えうる | build gate |
| 25 | なぜ既存の escape テストを壊さないか | href 生成は escapeHtml と併用 | 既存 tests |
| 26 | なぜ最終ゲートで validate を回すか | リポジトリ共通の DoD | validate |
| 27 | なぜ未実装の現時点で分析を記録するか | 次実装の検証設計を先に固定 | 文書 |
| 28 | なぜ C を最後のバッチにするか | A/B の構造変更後に表示 helper を触る方が安全 | 実行順 |
| 29 | なぜ作業後に再 grep するか | 未移行の直接呼び出しが残っていないか確認 | grep gate |
| 30 | なぜ C の完了を確認するか | セキュリティと表示一貫性の両方を閉じる | 台帳更新 |

### C-設計系 (30)

| # | なぜ | 答え (根拠) | 次の一手 |
|---|---|---|---|
| 1 | なぜ locale を共通関数に寄せるのか | 呼び出し側ごとの locale 固定をなくす | `localeUtils` 拡張 |
| 2 | なぜ表示 locale を getUserLocale にするのか | 既存の UI 言語判定と一致する | 統一 |
| 3 | なぜ `formatDate` 等を直接使わない画面があるのか | 個別に no-arg/固定値を使った | 置換 |
| 4 | なぜ `connectionTests.ts` の文言を変えるか | 日本語固定を廃止 | getUserLocale |
| 5 | なぜ revisitInsightsPanel の no-arg を変えるか | 実行環境依存を排除 | formatDate/formatDateTime |
| 6 | なぜ locale 正規化を別 PR にするか | リンク helper と変更理由が別 | 2 PR |
| 7 | なぜ安全リンク helper を utils に置くのか | dashboard/background 共通で pure | `safeExternalLink` |
| 8 | なぜ `isSecureUrl` を SSOT にするのか | 既存 URL 判定が複数ある | 既存関数を呼ぶ |
| 9 | なぜ DOM helper と HTML helper を分けるのか | 呼び出し形態が違う | 2 API |
| 10 | なぜ `askHistoryPanelView` を最初に直すのか | gate 欠落のセキュリティ影響が明確 | 先頭 |
| 11 | なぜ `similarityClusterPanel` を次に直すのか | regex ドリフトの代表例 | 2 番目 |
| 12 | なぜ残り panel を順次移すのか | DOM 構造差でテストを分ける | 置換一覧 |
| 13 | なぜ pendingRowRenderer も共通化するか | HTML 文字列側も同じ規則 | helper 経由 |
| 14 | なぜ既存の `target`/`rel` を変えないのか | 互換性とセキュリティ規約 | 同じ値 |
| 15 | なぜ URL を link 化しない場合の表示を統一するか | inert text の扱い | helper が span/text |
| 16 | なぜ locale golden を画面単位で更新するか | 影響範囲を限定 | 1 画面ずつ |
| 17 | なぜ `localeUtils` の既存 byte 等価契約を壊さないか | 既存呼び出しの回帰を防ぐ | 新関数/option 追加 |
| 18 | なぜ日時だけに絞るのか | 数値/通貨など他 locale は別問題 | scope 限定 |
| 19 | なぜ C を独立 PBI にするか | A/B とファイルが重ならない | 並列可能 |
| 20 | なぜ helper 利用を lint で強制しないのか | 例外 (ログ等) が多い | 先に置換し将来検討 |
| 21 | なぜ既存の `formatTimestamp` 等を残すか | 既存テストと表示互換 | 既存 API 維持 |
| 22 | なぜ `getUiLanguage` と混同しないか | prompt 言語と表示 locale は別 | 関数の責務分離 |
| 23 | なぜ locale 変更を意図的改善と記録するか | golden 差分の理由を残す | CHANGELOG/PBI |
| 24 | なぜ C の変更後 grep を行うか | 未置換の直接呼び出し確認 | checklist |
| 25 | なぜ安全リンク helper の API を小さくするか | 既存 DOM 生成との統合を容易に | 2 関数のみ |
| 26 | なぜ既存の URL 判定を再実装しないか | ドリフトの再発防止 | import |
| 27 | なぜ C を最後に回すか | A/B の UI 変更が入った後で最終表示を確認できる | 実行順 |
| 28 | なぜ今回分析だけか | 実装は次ターンに送った | 次 PR の設計入力 |
| 29 | なぜ分析結果を分かりやすく残すか | 同じ調査を繰り返さない | 本ファイル |
| 30 | なぜ C の完了が価値か | 安全性とローカライズの一貫性を同時に向上 | 次バッチで完了 |
