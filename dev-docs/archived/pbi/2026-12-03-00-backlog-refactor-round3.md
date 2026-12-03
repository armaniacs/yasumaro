# 2026-12-03 リファクタリング診断 round3 台帳 (yasumaro-refactor)

コードベース全体のリファクタリング診断 (round3) の台帳。診断は読み取り専用で、このラウンドではコードを一切変更しない。実装は後続の arch-delivery-loop 等で PBI 単位に行う。

## 診断方法と飽和根拠

- ブランチ: `refactor/diagnosis-2026-12-03` (診断成果物のみ。コード変更なし)
- パス 1 (領域別): サブエージェント 4 体が background (25 件) / dashboard (38 件) / utils (32 件) / messaging+offscreen+popup+content (17 件) の 7 レンズ (DRY / SRP / 型安全 / 副作用分離 / エラー処理 / 命名 / 挙動境界) で診断。計 112 件の生候補
- パス 2 (横断 grep): `as unknown as` 104 箇所 (content/scheduler 8、TrustDbKernel 6、aiSummaryCleaner/helpers 6 に集中)、`any` は本番コードほぼゼロ、空 catch は検出なし、`.then` は lock/init の正当な Promise チェーンが大半
- パス 3 (要所検証): piiSanitizer 二重 sort、createHistoryModel 死エイリアス、(Copy) ハードコード、bulk delete 重複コメント、RemoteAIService finally、threshold リテラル、MessageRouter 二重登録、service-worker 28 行 boilerplate、alarm リテラル 8 箇所、obsidianClient passthrough shim の 10 点を実コードで確認し、誤指摘ゼロ
- 飽和根拠: 4 領域とも coverage note で fully reviewed / skimmed を報告。パス 2 の横断シグナルはすべて既存候補に集約され新規領域ゼロ。skimmed 残部 (webhookExport、offscreen の一部) の空 catch はすべて WHY コメント付きの fail-open/fail-closed で対象外確定
- 過去ラウンドとの差分: 2026-10-20 (24 件)、2026-10-23 round2 (12 件)、2026-11-26/28 holistic は実施済みのため対象から除外し、今回の候補はそれ以降のコード変化 (issue #226 実装、1126/1128a ラウンド) を含む現時点の構造

## RICE 採点 (全 17 件)

採点基準: RICE = Reach (影響箇所の実数) × Impact (3=実害防止、2=保守性大幅改善、1=整理) × Confidence (0.9 〜 1.0) ÷ Effort (人日)。round2 と同一スケール。

| NN | PBI | Reach | Impact | C | Effort | RICE | SP |
|---:|---|---:|---:|---:|---:|---:|---:|
| 03 | prompt-write-failure | 4 | 3 | 1.0 | 1 | 12.0 | 2 |
| 04 | remote-ai-async-errors | 2 | 3 | 1.0 | 0.5 | 12.0 | 1 |
| 05 | pii-sanitizer-hotpath | 3 | 2 | 0.9 | 0.5 | 10.8 | 1 |
| 06 | validators-dedup | 7 | 2 | 1.0 | 1.5 | 9.3 | 3 |
| 07 | popup-record-ui | 6 | 2 | 1.0 | 1.5 | 8.0 | 3 |
| 08 | backup-diagnostics-dry | 8 | 2 | 1.0 | 2 | 8.0 | 2 |
| 09 | redundant-casts | 8 | 2 | 1.0 | 2 | 8.0 | 2 |
| 10 | storage-cleanup | 10 | 2 | 0.9 | 2.5 | 7.2 | 3 |
| 11 | background-dry | 10 | 1 | 1.0 | 1.5 | 6.7 | 3 |
| 12 | dashboard-panels | 7 | 2 | 0.9 | 2 | 6.3 | 4 |
| 13 | content-offscreen-minor | 6 | 1 | 1.0 | 1 | 6.0 | 2 |
| 14 | import-flow | 8 | 2 | 0.9 | 2.5 | 5.8 | 5 |
| 15 | type-strengthening | 6 | 2 | 0.9 | 2 | 5.4 | 3 |
| 16 | trust-settings | 6 | 2 | 0.9 | 2 | 5.4 | 3 |
| 17 | message-router-orchestrator | 5 | 1 | 1.0 | 1 | 5.0 | 2 |
| 18 | consent-key-ssot | 3 | 2 | 0.9 | 1.5 | 3.6 | 2 |
| 19 | service-worker-wiring | 4 | 1 | 1.0 | 2 | 2.0 | 3 |

採点の要点:
- 03 と 04 は同点 (12.0)。03 を上位に置くのは、削除・有効化の書き込み失敗が「ユーザー操作に対する無応答」として直接的にユーザーへ現れるため。04 (unhandled rejection) は SW 内部のエラー耐性で修正が trivial
- 05 (piiSanitizer) は ホットパス性能と死コード削除で、修正は trivial だが Reach が全ログ書き込みに及ぶ
- 08/09 は Reach 8 だが Impact 2 (将来のフィールド追加事故・型ドリフト防止) で Effort 2 人日
- 19 はテスト移行 (~292 参照) で Effort 2 人日が Reach 4 を相殺し最下位。実施価値自体は確実

## 依存関係と推奨実装順

基本的に全候補が独立 (触るファイルの重複が少ない)。同一ファイルを触るペアのみ順序推奨:

- 14 (import-flow) → 18 (consent-key-ssot): ともに settingsExportImport.ts を触る。14 の omitKeys ヘルパー新設が 18 の SSOT 抽出と干渉しうるため 14 を先に
- 15 (type-strengthening) 内の fieldDescriptor 行型変更と位置インデックス廃止は同一変更セットに含める (PBI 内に記載済み)
- 15 (type-strengthening) と 16 (trust-settings): trustSettings.ts を共通で触る (Record 型化 vs 構造化)。同時実装なら 15 の Record 型化を先に
- バッチ並列の目安: [03, 04, 05] → [06, 07, 08, 09] → [10, 11, 12, 13] → [14, 15, 16] → [17, 18, 19]。各バッチ内は相互独立で並列可

バッチ境界: 型検査 / lint 緑、担当テスト緑。最終ゲート: `npm run validate` 全緑 + `node scripts/check-docs-chars.mjs` 0 違反。

## 対象外リスト (判断で除外)

- modelsDevApi.ts:103 の parseModelsDevData 検証強化: 不正データの受入が減る = 挙動変化の可能性。挙動不変パスの対象外 (別途機能系 PBI で検討)
- content/privacyDialog.ts の DOM バッチング: ワンショットのユーザー操作モーダル (単一 host append) で batching の価値が低い (診断サブエージェントの裁定)
- MessageRouter.ts:101 の `message: any`: eslint-disable と設計判断コメント付き (envelopePolicy が検証担当) で正当。対象外
- 日付整形の 10 ファイル散在: 用途が別個 (月次キー / ファイル名 / 表示) で共通化の実益なし (YAGNI)
- privacy.ts の手書き Markdown レンダラ: markdownFormatter と似ているが要件が別系統 (HTTPS 制限・容量上限・サンドボックス) で偶然の重複
- crypto/ の空 catch: fail-closed 契約のドキュメント付き (secretWrappingKey / kdfNegotiator)
- src/utils のレイヤー再分類: dev-docs/LAYERS.md どおり意図的。eslint で機械検査済み
- content/scheduler.ts の `as unknown as` 8 箇所のうち win getter 以外: 環境ゲートの文書化付き (htmlFragment / whitelistAdapterGenerator / scoring と同系統)
- cli/、testDir/、大きな HTML 2 件 (entrypoints/*/index.html): 診断スコープ外 (grep で inline handler と javascript: URI なしを確認済み)

## スコープ判定を保留した候補

- storageTransaction.ts:87-100 の canonicalStringify 内 structuredClone: 削除前に意図 (変更ガードか freeze か) の確認が必要。PBI 10 の検証手順に含めた
- encryptedBackupSplitCodec.ts の randomManifestId: utils 側の実装と byte-identical かを先に比較 (形式が違えばローカル実装を残す)。PBI 08 の手順に含めた
- service-worker.ts の二重 onRemoved リスナー: 統合はコールバック順序を変えるため任意とし、分離維持も文書化で可 (PBI 19)

## 成果物

- PBI 17 件: pbi/2026-12-03-03-refactor-prompt-write-failure.md 〜 pbi/2026-12-03-19-refactor-service-worker-wiring.md
- 本台帳と pbi/00-INDEX.md の round3 セクション

## 実装記録 (2026-12-03 アーカイブ時)

### 実装

- 17 件すべて実装完了。バッチ並列 (1: 03/04/05 → 2: 06/07/08/09 → 3: 10/11/12/13 → 4: 14/15 → 16 → 5: 17/18/19) で実装サブエージェントが PBI を SSOT として実行し、バッチ境界ごとに validate ゲート。
- 実装コミット: 03=`b0794a3` / 04=`fbdf8af` / 05=`a3e8bc5` / 06=`85aaf52` / 07=`0ddf7b1` / 08=`ba7e453` / 09=`db129b3` / 10=`98ad0a1` / 11=`984f7ae` / 12=`d7bc7b3` / 13=`44ccc8f` / 14=`0e80c47` / 15=`5081965` / 16=`385ee7c` / 17=`f65c071` / 18=`8aef8a3` / 19=`0755a4b`
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全 17 PBI の DoD チェックボックスを完了へ更新。

### 依存順序の実績

- 計画どおり 14 (import flow) → 18 (consent SSOT)、15 (型強化) → 16 (trustSettings) の順で消化。18 は PBI 14/10 によるファイル移動後にシンボル名で再位置特定して実施。

### 実装時の診断訂正 (診断側の誤りが実装で判明したもの)

- trancoNotification.ts :27-28 のキャストは削除すると TS2322 で落ちる undefined と null の境界調整 (load-bearing) で、診断の「完全一致の冗長」は誤り → 維持 (PBI 09)
- canonicalStringify の structuredClone は mutation guard でも freeze でもなく、`structuredClone` 拒否値が CAS の偽一致を防ぐ compare 側契約 (pin テストあり) → KEEP+WHY コメント (PBI 10、保留候補として記載していたもの)
- settingsMigration の本番呼び出し元は診断の「SettingsRepository + tests (6 files)」に対し実態は 5 ファイル+約 25 テストファイル → facade 再輸出方式に (PBI 10)
- 旧 settingsMigration.ts 自体が `@layer` 宣言なしで Layer SSOT 未登録だった → 分割時に宣言を付けたことで lint:layers-docs ゲートが検出し、SSOT 双方に登録 (da1a0e0)

### 検証の外側で確認された周辺事実

- 全差分の adversarial review (main...HEAD、src/ 全ファイル読了) で critical / major 指摘ゼロ。minor 3 件はいずれも意図済み (dashboardDeletePolicy のログ源属性、bulk delete のサイレント ignore のログ化、notify の snapshot 化)
- PBI 19 の handleX 19 行は既に目標の 1 行 alias 形状だったため accessor bundling は不採用、テスト 292 参照は 0 行変更で生存
- PBI 19 の onRemoved 2 リスナーはエラー分類差 (INTERNAL_ERROR vs STORAGE_WRITE_FAILURE) を理由に分離維持
- 本番コードの `as unknown as` 104 箇所のうち主要部分を PBI 09/10/15 が解消。残存分は環境ゲート文書化付き (対象外リストどおり)

### アーカイブ

- PBI 17 件+本台帳を dev-docs/archived/pbi/ へ移動。pbi/00-INDEX.md の round3 セクションをアーカイブ履歴へ移設。
