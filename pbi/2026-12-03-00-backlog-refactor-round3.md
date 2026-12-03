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
