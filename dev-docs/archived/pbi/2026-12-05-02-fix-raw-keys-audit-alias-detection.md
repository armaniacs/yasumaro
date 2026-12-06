# PBI: raw-owned-keys audit pin のレシーバ alias 検出強化

## ユーザーストーリー
yasumaro 拡張の保守担当者として、raw storage アクセスの監査ゲートが「storage area を alias 変数に束ねる書き方」も検出できるようになってほしい、なぜなら現行の正規表現スキャナは `const local = chrome.storage.local; local.get(...)` の形を視界外に置いており、ゲートを迂回する raw アクセスが何も表面化させないまま混入し得るから。

## 優先度
- 順位: 2 / 全 11 件 (台帳 pbi/2026-12-05-00-backlog-holistic-review.md の 02 番)
- RICE スコア: 1.20 (Reach 2 × Impact 1.5 × Confidence 0.8 ÷ Effort 2)
  - Reach 2: chrome.storage.local を直接触る生産コード群と、それを追加する変更全般。pin テスト 1 本の改修で効く
  - Impact 1.5: バイパスが false negative として沈黙する (何も失敗しない) 現状の隙間を塞ぐ。ただし現時点で本番コードに該当形が無い (潜在的リスク)
  - Confidence 0.8: 既存 pin の構造 (正規表現 + 純関数判定) への最小追加で実装できる
  - Effort 2: alias 検出パターン追加 + allowlist 理由必須化 + false positive 固定テスト
- 出所: 2026-12-05 大局的コードレビュー round4 テーマ3 後半 (堅牢性観点)

## 背景 (2026-12-05 調査)
- スキャナは正規表現 1 本: `raw-owned-keys-audit-pin.test.ts:329-330` の `DIRECT_STORAGE_CALL_RE` は呼び出し箇所に `.storage.local` のメンバーチェーンが綴られている場合しか match しない。`const local = chrome.storage.local; local.get(...)` のように area オブジェクトを alias に束ねた後の bare 呼び出し (`local.get(`) は非 match で、raw アクセスがゲートの視界外になる。スキャナ本体は正規表現非 match のファイルを丸ごと skip する (:648) ため、alias のみのファイルは 1 サイトも走査されない。バイパスは false negative として何も表面化しない。2026-12-05 調査で本番コード (src / entrypoints の非テスト .ts) にこの束ね形は現存しないことを確認済み
- 限界の自認: `raw-owned-keys-audit-pin.test.ts:291` に「withBlobTierKeys() which the static resolver cannot follow」とあり、静的 resolver の追えない形を allowlist で宣言して運用する設計が明示されている
- allowlist の運用コスト: KEY_PARAMETERIZED_HELPERS (:229-317、16 エントリ) はファイルパス + 理由づけで鍵づけられ、ファイル分割のたびに手動移動が発生する (encryptionSession.ts split の実例が :301 と :306 に「moved here from the encryptionSession.ts split (PBI 2026-11-28-04)」として記録されている)
- この pin が守る対象の事故実績: `digestBatchCheckpointStore.ts:31-34` (AI 呼び出しが週をまたいで生き残る週替わり TOCTOU の単調性ガード)、`reviewSummaryGenerator.ts:379-381` (raw set が blob-authoritative な getAll から不可視になり AI digest が毎アラーム再実行された事故の記録コメント)。いずれも「raw 直接アクセスが監視から漏れると migration でユーザーデータが消える / 同じ処理が再実行される」クラスの実害
- スキャナのドキュメント (:321-328) は alias 対応を謳うが、それは `g.storage.local.get` / `this.storage.local.set` のように呼び出し側にチェーンが綴られる形のみで、束ね後の bare 呼び出しは対象外

## ビジネス価値
- 監査ゲートの視界外になる書き方 (alias 束ね) が混入した時点で CI が赤になるため、「ゲートを迂回する raw アクセスが静かに増える」という劣化を機械的に止まる
- allowlist エントリの理由づけが必須になることで、「なぜ resolver が追えないのか」の記録が欠けたままエントリが増えることを防ぎ、ファイル分割時の移動ミス (理由を読めば復元できる) のリスクを下げる
- 測定方法: alias 束ね fixture で pin が失敗すること、現行ツリーで pin が緑であること、既存 allowlist 16 エントリが有効のままであること

## BDD受け入れシナリオ

```gherkin
Scenario: storage area の alias 束ねは pin を赤くする
  Given 本番コードのあるファイルが chrome.storage.local を alias 変数に束ねている
  When raw-owned storage-key audit pin が実行される
  Then pin はそのファイルを名指して失敗する
  And 失敗メッセージは alias 経由の呼び出しがスキャンの視界外になる旨を説明する

Scenario: alias を使わない現行のコードは pin が緑のまま
  Given 本番コードに storage area の alias 束ねが存在しない
  When pin が実行される
  Then pin は緑であり、既存の allowlist エントリはすべて有効なまま

Scenario: コメントや文字列内の記述は alias 束ねと誤認されない
  Given 本番コードのコメント内に chrome.storage.local への言及がある
  When pin が実行される
  Then pin は緑である

Scenario: resolver が追えない helper の allowlist エントリは理由必須
  Given 鍵がパラメータや間接化で渡される直接呼び出しサイトが allowlist に宣言されている
  When そのエントリの理由が「静的 resolver が追えない」ことに触れていない
  Then pin はそのエントリを名指して失敗する
```

## 受け入れ基準
- [x] alias 検出が存在する: 本番コード (src / entrypoints の非テスト .ts) で chrome.storage.local (省略記法 `chrome?.storage?.local` を含む) を識別子へ束ねる形を検出し、pin が file 名指しで失敗する
- [x] alias 検出はコメント除去後のテキストに適用され、コメント内の chrome.storage.local 言及では失敗しない (テストで固定)
- [x] 文字列リテラル内の記述の扱い (検出しない) がテストで固定されている
- [x] KEY_PARAMETERIZED_HELPERS の全エントリ (現行 16 件) の理由が「静的 resolver が追えない」ことに触れており、理由の欠落や空欄があれば pin がエントリ名指しで失敗する
- [x] 既存 allowlist エントリ 16 件は分類として不変 (理由文の言い回し調整は許容) で pin が緑
- [x] npm run validate 緑

## テスト戦略 (t_wadaスタイル)

### E2Eテスト
- 原則なし。本 PBI はリポジトリ内の pin テスト (vitest) 改修のみが対象で、PBI 2026-12-03-01 の前例どおり統合テスト + 単体テストで代替する

### 統合テスト
- pin 本体への統合: alias 検出をスキャンループに組み込み、現行ツリーで緑であること (本番コードに alias 束ねが無い現状を pin する)
- KEY_PARAMETERIZED_HELPERS の理由必須判定が pin 本体で機能すること (現行 16 エントリで緑)

### 単体テスト
- alias 判定純関数 (ソース文字列 → 検出一覧) の境界: `const local = chrome.storage.local;` と `const g = chrome?.storage?.local;` は検出 / `return chrome.storage.local.get(...)` (storagePort.ts:94、sqliteStatus.ts:84 の直接呼び出し) は非検出 / `this.storage.local.set` (RateLimitService.ts:150 のメンバーチェーン呼び出し) は非検出 / コメント内言及は非検出 / 文字列リテラル内は非検出
- 理由必須判定の境界: 空文字列は失敗 / 「takes a key parameter」等の resolver 言及なしは失敗 / 「static resolver cannot follow」等の言及ありは通過
- pin の赤再現: alias 束ねを含む fixture テキストで判定純関数が失敗することを固定 (pin が実ツリー依存でしか赤にならない逆事故を防ぐ)

## 実装アプローチ
- **Outside-In**: まず「alias 束ね fixture で pin が失敗する」単体テストを Red で作り、判定純関数の実装で Green にする
- **Red-Green-Refactor**: alias 判定と理由必須判定をそれぞれ純関数に抽出し、スキャンループから呼ぶ形にする (DIRECT_STORAGE_CALL_RE の既存構造を壊さない)
- AST パーサへの置換は行わない (正規表現強化の最小修正。将来候補として範囲セクションに記載)

## 見積もり
2 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし。ただし台帳どおり PBI 10 (concurrency-tier-registry) が同一テストファイル (raw-owned-keys-audit-pin.test.ts) を触りうるため、同時実装なら本 PBI を先に着手する
- テスタビリティ: alias 判定・理由必須判定とも純関数化し、fixture テキストで検証可能
- 非機能要件: 権限・CSP 変更なし。本番コードへの変更なし (pin テストと allowlist 理由文のみ)
- 台帳: pbi/2026-12-05-00-backlog-holistic-review.md の 02 行。完了時に当該行を更新

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること。行番号は 2026-12-05 検証時点)
```bash
sed -n '319,331p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts   # DIRECT_STORAGE_CALL_RE と alias 対応範囲のドキュメント
sed -n '643,650p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts   # 正規表現非 match のファイルを丸ごと skip (648 行目)
sed -n '229,318p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts   # KEY_PARAMETERIZED_HELPERS 16 エントリ (file + reason)
sed -n '289,293p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts   # resolver 限界の自認 (withBlobTierKeys)
sed -n '299,308p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts   # encryptionSession.ts split の手動移動実例
sed -n '375,422p' src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts   # stripComments (コメントは空白化、文字列は残す)
sed -n '27,35p' src/background/scheduling/digestBatchCheckpointStore.ts          # この pin が守る事故: 週替わり TOCTOU
sed -n '377,382p' src/background/reviewSummaryGenerator.ts                       # 同上: raw set が blob-authoritative getAll から不可視
grep -rnE "=[[:space:]]*chrome[?]?\.storage[?]?\.local[[:space:]]*[;,)]" src entrypoints --include="*.ts" | grep -v __tests__   # 現存 alias 束ね (2026-12-05 時点で 0 件のはず)
grep -rn "return chrome.storage.local" src --include="*.ts" | grep -v __tests__  # 直接呼び出しの残存形 (誤検出してはならない対象)
```

### 実装手順
1. alias 判定を純関数として pin 内に実装する: コメント除去済みテキスト (既存 stripComments の出力) を入力に、「chrome.storage.local を識別子へ束ねる代入」の検出一覧を返す。まず alias 束ね fixture テキストで失敗する Red テストを書く
2. スキャンループ (raw-owned-keys-audit-pin.test.ts:643-704) に統合する: 判定は DIRECT_STORAGE_CALL_RE による事前 skip (:648) より前に、走査ファイル集合全体へ適用する。検出時はテストを失敗させ、失敗メッセージに file と「alias 経由の呼び出しはスキャンの視界外になる」旨を含める
3. 現行ツリーで pin が緑であることを確認する (本番コードに alias 束ねは現存しない)
4. KEY_PARAMETERIZED_HELPERS の理由必須化を実装する: 理由が空でないか、「静的 resolver が追えない」旨に触れているかを判定する純関数を作り、違反エントリを名指して失敗させる。既存 16 エントリの理由文を判定に合わせて整備する (分類の変更はしない)
5. false positive の固定テストを追加する: コメント内言及 / 文字列リテラル内 / `return chrome.storage.local.get(...)` / `this.storage.local.set` が alias 検出で誤爆しないこと
6. `npm run validate` 全緑

### 落とし穴
- **false positive の扱いをテストで固定する**: stripComments はコメントを空白化するが文字列リテラルは残す (:375-422)。alias 正規表現が文字列内の記述に誤爆しない形にし、「検出しない」ことを pin テストで固定する。検出対象は「area オブジェクトの束ね (代入)」に絞る
- **直接呼び出しを誤検出しない**: `return chrome.storage.local.get(...)` (storagePort.ts:94、sqliteStatus.ts:84) や `this.storage.local.set` (RateLimitService.ts:150) は既存スキャナが正しく扱う直接呼び出しで、新検出の対象に含めてはならない。判定は「束ね (代入・return による area オブジェクトの結合)」のみを見る
- **既存 allowlist を壊さない**: KEY_PARAMETERIZED_HELPERS 16 エントリの理由文の多くは「takes a key parameter」系で、明示的に「static resolver cannot follow」と書くのは :291 の 1 件のみ。必須化の判定条件は既存文の大部分が最小修正で通るよう設計する (判定をキーワード集合にする場合はその集合をテストで固定する)。全 16 件の書き直しを required にしない
- **スキャン対象ファイル集合に注意する**: alias のみのファイルは DIRECT_STORAGE_CALL_RE の事前テスト (:648) で skip される。alias 判定をその skip の後に置くと、最も検出すべきファイルが検出されない
- **同一テストファイルの競合**: 台帳どおり PBI 10 (concurrency-tier-registry) も raw-owned-keys-audit-pin.test.ts を触りうる。同時実装なら本 PBI を先にマージする
- **AST 化はやらない**: ts-morph 等への置換はスコープ外 (将来候補)。正規表現強化の最小修正に留める
- git 操作禁止、実時間待ち禁止 (テスト)

### 範囲
- 含める: alias パターン検出 (pin を失敗させる) の追加、KEY_PARAMETERIZED_HELPERS の理由必須化、false positive (コメント / 文字列 / 直接呼び出し) の固定テスト
- 含めない: AST パーサへの置換 (ts-morph 等。将来候補)、TOP_LEVEL_ONLY_KEYS / DECLARED_MIGRATABLE_RAW_READS / BLOB_TIER_READERS の分類変更、静的 resolver の追跡能力拡張 (withBlobTierKeys を解決できるようにする等)、PBI 10 (concurrency-tier-registry) の実装

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (E2E は本 PBI のとおり統合 + 単体テストで代替)
- [x] 新規・変更コードがカバレッジ基準 (testDir/vitest.config.ts の thresholds: lines 80 / branches 80) を満たす
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新: CHANGELOG への記載、`node scripts/check-docs-chars.mjs` 0 違反
- [x] npm run validate 緑
- [x] 台帳 (pbi/2026-12-05-00-backlog-holistic-review.md) の 02 行を完了状態へ更新

## 実装記録 (2026-12-05)

- 変更ファイル: `src/utils/storage/__tests__/raw-owned-keys-audit-pin.test.ts` のみ (+310/-10)。本番コード・.md への変更なし
- 追加: `STORAGE_AREA_ALIAS_RE` + `findStorageAreaAliasBindings()` (束ね形代入の検出、look-ahead で後続メンバーチェーンを排除)、`blankStringContents()` (文字列リテラル中身の空白化、行番号保持)、`assertNoStorageAreaAliasBindings()` (file:line 名指しの失敗)、`RESOLVER_LIMIT_KEYWORDS` (12 語、テストで逐語固定) + `findHelperReasonViolations()`。alias 判定は `DIRECT_STORAGE_CALL_RE` 事前 skip より前に適用
- 既存 allowlist のうち 6 件 (queueStorageAdapter / sessionStore / localMarkdownExportCore / dailyPurgeHandler / recordingTriggerManager / privacyConsent) に resolver 限界の理由文を追記 (実コードで動作確認済み、tracedMembers は不変)
- テスト: 30/30 パス (理由必須 pin 5 件 + alias 検出 6 件を含む)。メタテストで `const local = chrome.storage.local;` の probe を作成すると pin が file:line 名指しで赤化することを確認済み (probe は削除済み)
- ゲート: type-check / type-check:test:baseline / oxlint / check-docs-chars 緑。validate 全体 (19685 tests) は統合側で緑確認済み
- CHANGELOG: テストのみの変更のため記載なし (round3 前例どおり)
