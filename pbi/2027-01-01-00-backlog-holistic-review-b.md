# 台帳: 大局的コード改善 round7 (2027-01-01)

2027-01-01 の大局的コード改善 (holistic-code-improvement) 2 回目 (round7) の診断台帳。レビュー報告書と RICE 採点の正本はこのファイルに残し、Phase E の実装結果を追記する。同日再実行のため既存の `2027-01-01-00-backlog-holistic-review.md` (round6) は書き換えず、本ファイルを新しい台帳とする。

## 診断方法と根拠

- 対象: `/Users/yaar/Playground/yasumaro` のコードベース全体。main、HEAD `3d73d408d` (v6.11.1 後)、作業開始時点でクリーン。
- 観点: DRY、SoC (モジュール設計)、拡張性、堅牢性・セキュリティ・リソース。4 観点を並列レビューし、実コードの file:line を再確認した。
- 差分スコープ: round4 (2026-12-05)・round5 (2026-12-18)・round6 (2027-01-01) の台帳、およびアーカイブ済み PBI 2027-01-01-01〜21 の完了テーマは再指摘しない。先行ラウンドの繰り延べトリガーは、発火したものがあれば別途確認した。
- 環境: `graphify-out/graph.json` を利用可能。検証コマンドは `npm run validate` / `npm run type-check` / `npm run lint` / `npm test` / `npm run build`。
- 継続ラウンドの棚卸し: 個別 PBI 16 件を確認。release-prep の人手確認・owner 判断・将来日付待ちが中心で、今回のコード改善候補として新規に実装できるものはない。アーカイブとの重複ファイルなし。pure な DoD 反映漏れとして自動クローズできるものもないと判断した。
- ユーザー確認: 候補リストは全 9 件 (TOP5 + 積み残し 4 件) を含めることで確定。RICE 最終順位も承認済み。

## 強み (確認できた良好な状態)

- レイヤー境界が `utils-layer-boundary` と dashboard/background の pin テストで機械検査され、設計意図と実装の乖離を検出しやすい。
- StoragePort・SettingsRepository・`withOptimisticLock()`・session storage port など、永続化の責務分離と注入 seam が整っている。
- release script、collection query、reminder policy、safe external link、locale などの SSOT 化が実際に機能している。
- 回帰テストと failure-injection の資産が厚く、parity / golden を置きやすい。

## 改善テーマ (実装候補 9 件)

### 候補 C1 / PBI 2027-01-01-22: HMAC 系シークレット初回生成のクロスコンテキスト排他欠落

- 影響度: 高 / 難易度: 低〜中 / 2 SP / fix
- `src/utils/storage/exportHmacSecret.ts:42-73` は read→generate→store をロックなしで実行し、`src/utils/crypto/hmacKeyStore.ts:167-174` / `:329-336` はコンテキスト内 Mutex のみ。既存の `withCrossContextLock` (`src/utils/crossContextLock.ts:25`) を使っていない。
- 2 コンテキストの並列初回生成で last-write-wins が起こり、負けた鍵で署名した同意レコードが `src/utils/storage/privacyConsent.ts:128` の `signatureInvalid` により失効しうる。export HMAC secret でもエクスポート署名が検証不能になりうる。
- 改善案: 3 経路を Web Locks で包み、ロック取得後に storage を再読して既存鍵を再利用する。コンテキスト内 Mutex は内側に残し、ロック順序を固定する。2 コンテキスト相当の並列生成テストを先に置く。

### 候補 C2 / PBI 2027-01-01-23: navTrail 同意 watcher の同意判定とキー名の複製

- 影響度: 中 / 難易度: 低 / 1 SP / fix
- `src/background/navTrail/navTrailTracker.ts:202` が `'nav_trail_consent'` を生リテラルで読み、`:206-212` が shape 判定と活性判定をインライン再実装している。SSOT は `src/utils/storage/navTrailConsent.ts:35-47` と `src/utils/storage/types.ts:111`。
- 同意レコードの形状変更時に watcher だけ古い判定のまま残ると、同意撤回後も軌跡が消去されない fail-permissive 方向にドリフトしうる。
- 改善案: `navTrailConsent.ts` に unknown 受けの純粋述語を export し、watcher は `StorageKeys.NAV_TRAIL_CONSENT` とそれを参照する。正常・不正形状・余分フィールドの parity テストを追加する。

### 候補 C3 / PBI 2027-01-01-24: purge 検証規則の正本が死んでおり、生きている鏡像と二重管理

- 影響度: 中 / 難易度: 中 / 2 SP / refactor
- `src/offscreen/queryPlanner.ts:203-213` / `:266` の `planSettingsPurge` が canonical とされるが本番呼び出しはテストのみ。実際に動くのは `src/background/handlers/dashboardSqlite/maintenanceBatchHandler.ts:55-81` / 呼び出し `:102` の鏡像。
- 過去に `0` の解釈が逆転して全削除/無操作が分岐した事故 (PBI 2026-10-16-11 周辺のコメント) があり、人間の写経と parity テストだけで守られている。
- 改善案: `checkPurgeInt` / `toPurgeDim` / `isPurgeAbsent` / `planSettingsPurge` を background と offscreen の双方から参照可能な中立層へ hoist し、両者を同じ関数へ置き換える。エラーメッセージ、`0` の skip、absent の扱いは不変。

### 候補 C4 / PBI 2027-01-01-25: 内蔵 AI 可用性ポリシーの二重実装

- 影響度: 中 / 難易度: 低 / 1 SP / refactor
- `src/background/builtInAIClient.ts:72` と `src/dashboard/builtInAiDiagnosticsService.ts:45` に同じ `EXPECTED_OUTPUTS` があり、`builtInAIClient.ts:118-137` と `builtInAiDiagnosticsService.ts:36-46` に disk-space-first の unavailable 理由判定が重複。dashboard は background の型 import (`:11`) も持つ。
- 言語指定や優先順位が片層だけ変わると、診断画面と要約実行の見え方が食い違う。層間一致の pin テストがない。
- 改善案: 定数と unavailable 理由の判定核を `src/utils/` の共通純粋モジュールへ集約し、表示メッセージ組み立てだけを各層に残す。両層テストの parity pin を追加する。

### 候補 C5 / PBI 2027-01-01-26: ストレージキーの生リテラル迂回

- 影響度: 中 / 難易度: 低 / 1 SP / refactor
- `sqliteHistoryModel.ts:501` の `'pending_pages'`、`recordingCache.ts:168` / `allowedUrlsSync.ts:49` / `settingsSnapshot.ts:31` の `'settings'`・`'settings_migrated'` は既存 SSOT 定数を使わず生リテラルで残る。
- ストレージキーは高リスク領域。改名時に片側だけ残るとデータが見えなくなる。`withLock('settings', ...)` の lock ラベルは別契約として維持する。
- 改善案: 対象キーを既存定数へ置換し、production コードの生リテラル残存を検出する回帰テストを追加する。

### 候補 C6 / PBI 2027-01-01-27: content script が offscreen 専用クレンジングモジュールを runtime import

- 影響度: 中 / 難易度: 低 / 2 SP / refactor
- `src/content/cleansingOffscreenDelegate.ts:9-15` が `../offscreen/cleansingOffscreen.js` から `cleanseHtmlOffscreen` と wire 語彙を runtime import し、`src/content/contentKernel.ts:23` から使う。offscreen 側の所有は `src/offscreen/cleansingOffscreen.ts:13,28,81`。
- dashboard→offscreen には `dashboard-offscreen-import-pin.test.ts` があるが、content→offscreen のゲートがなく、同じファイルに offscreen 固有処理を足すと content バンドルへ混入する。
- 改善案: 純粋クレンジング core を `src/utils/` へ、wire 語彙を `src/messaging/` へ hoist。offscreen は re-export shim で互換維持し、content→offscreen の runtime import を検出する pin テストを追加。LAYERS.md も同期する。

### 候補 C7 / PBI 2027-01-01-28: 記録条件 UI のデフォルト値三重複製

- 影響度: 中 / 難易度: 低 / 1 SP / refactor
- `src/dashboard/recordingConditionsSettings.ts` の初期化・resetToDefaults・読み込みフォールバックが、6 つのデフォルト値 (`MAX_TOKENS_PER_PROMPT` / `AI_TIMEOUT_MS` / `MAX_MONTHLY_TOKENS` / `AI_RATE_LIMIT_MAX` / `OPENAI_CONTENT_CHARS` / `GEMINI_CONTENT_CHARS`) を生リテラルで複製している。正本は `src/utils/storage/defaults.ts:123-128`。
- defaults.ts を変更しても UI フォールバックが取り残され、設定値とリセット後/未設定時の表示が食い違う。
- 改善案: デフォルト値を単一所有の定数へ寄せ、全利用箇所を参照に置換する。HTML の min/max/step と ms→秒変換は別契約として維持し、DEFAULT_SETTINGS と UI の一致 pin を追加する。

### 候補 C8 / PBI 2027-01-01-29: `validators.ts` の 2 ドメイン同居

- 影響度: 中 / 難易度: 低 / 2 SP / refactor
- `src/messaging/validators.ts` は 1,367 行で、メッセージ validator 群に `DashboardSqliteFieldSpec` / `DashboardSqliteSubtypeSpec` / guard インタプリタ / `DASHBOARD_SQLITE_SUBTYPE_SPECS` (約 540 行) が同居する (`:303-841`)。SQLite op 追加時に無関係な巨大ファイルを触る。
- 改善案: DASHBOARD_SQLITE schema 検証を専用モジュールへ抽出し、`validators.ts` は必要に応じて互換 re-export を残す。coverage test と拒否メッセージで parity を固定する。

### 候補 C9 / PBI 2027-01-01-30: `researchSessionsPanel` の View/Actions 未分離

- 影響度: 中 / 難易度: 低 / 2 SP / refactor
- `src/dashboard/panels/asyncData/researchSessionsPanel.ts:253` のファクトリが 461 行あり、`:302-418` に削除、`:420-468` にコレクション保存を保持。round6 の `savedCollectionsPanelActions.ts` の View/Actions パターンに未追従。
- 改善案: 選択状態・削除・コレクション保存を actions モジュールへ抽出し、View は DOM/イベント/表示に集中させる。DOM id・文言・確認フロー・共有シーム呼び出し順は不変。

## RICE 採点 (全 9 件)

`RICE = (Reach × Impact × Confidence) / Effort`。Reach は今後 1 年の保守関与頻度 (相対 1〜10)、Impact は 3=実害解消 / 2=大きい / 1=中 / 0.5=小、Confidence は 1.0 / 0.8 / 0.5、Effort は SP。

| 順位 | PBI | 候補 | 概要 | R | I | C | E | RICE |
|---:|---|---|---|---:|---:|---:|---:|---:|
| 1 | 2027-01-01-22 | C1 | HMAC シークレットのクロスコンテキスト排他 | 5 | 3 | 0.8 | 2 | 6.00 |
| 2 | 2027-01-01-23 | C2 | navTrail 同意 watcher の SSOT 化 | 3 | 2 | 0.8 | 1 | 4.80 |
| 3 | 2027-01-01-24 | C3 | purge 検証規則の正本/鏡像一本化 | 4 | 2 | 1.0 | 2 | 4.00 |
| 4 | 2027-01-01-25 | C4 | 内蔵 AI 可用性ポリシーの共通化 | 4 | 1 | 1.0 | 1 | 4.00 |
| 5 | 2027-01-01-26 | C5 | ストレージキー生リテラルの SSOT 化 | 4 | 1 | 1.0 | 1 | 4.00 |
| 6 | 2027-01-01-27 | C6 | クレンジング core hoist + content→offscreen pin | 3 | 2 | 1.0 | 2 | 3.00 |
| 7 | 2027-01-01-28 | C7 | 記録条件デフォルト値の三重複製解消 | 3 | 1 | 1.0 | 1 | 3.00 |
| 8 | 2027-01-01-29 | C8 | validators.ts の SQLite schema 分離 | 4 | 1 | 1.0 | 2 | 2.00 |
| 9 | 2027-01-01-30 | C9 | researchSessionsPanel の actions 分離 | 2 | 0.5 | 1.0 | 2 | 0.50 |

### 同点順位の理由

- C3 / C4 / C5 (4.00): リスク軽減効果の大きい順に、一度の解釈誤りが広範囲の削除に直結する purge (C3) → ユーザーに見える診断/実行不一致 (C4) → キー改名時の保守リスク (C5) とした。
- C6 / C7 (3.00): 層境界の構造リスク (C6) を、UI フォールバックの重複 (C7) より先に置いた。

## 依存マップとバッチ計画

全 9 件は依存関係がなく、対象ファイル群も相互に重ならない。3 波 (各 3 件) で並列実装し、優先順位の高いものから先にマージする。

```
Wave 1 (上位 3 件):
  PBI 22 (C1) HMAC cross-context lock
  PBI 23 (C2) navTrail consent SSOT
  PBI 24 (C3) purge validation SSOT

Wave 2 (中位 3 件):
  PBI 25 (C4) built-in AI policy SSOT
  PBI 26 (C5) storage key literals SSOT
  PBI 27 (C6) cleansing offscreen boundary

Wave 3 (下位 3 件):
  PBI 28 (C7) recording defaults SSOT
  PBI 29 (C8) validators sqlite schema split
  PBI 30 (C9) researchSessionsPanel actions split
```

- 共通ファイル: INDEX・この台帳・CHANGELOG はコーディネーターがバッチ境界で編集する。
- evidence-driven-refactoring の適用: 各 PBI で先に失敗再現または parity/golden pin を置き、修正後に同一テストで GREEN を確認する。ガード追加は負の証明を記録する。最終ゲートで `npm run validate` と `npm run build` を通す。
- 実装前のベースライン: 2027-01-01 時点の `npm run validate` は 1438 files / 20,198 tests green、`npm run build` 成功。

## 先行ラウンドの再検討トリガー

- round6 の様子見リストは PBI 2027-01-01-13〜21 で解消済み。再発なし。
- round5 の `reviewSummaryGenerator` の期間種別分岐は PBI 21 の変更後も 2 箇所まで縮退しているが、今回の候補には含めない (影響小、追加調査は次ラウンド)。
- `2026-11-24-09` (host permissions 最小化) と `2026-09-25-30` (utils namespace 再編) は見送り・ゲート待ちのまま変更なし。

## 成果物

- PBI 9 件: `pbi/2027-01-01-22` から `pbi/2027-01-01-30`
- 本台帳と `pbi/00-INDEX.md` の round7 セクション
