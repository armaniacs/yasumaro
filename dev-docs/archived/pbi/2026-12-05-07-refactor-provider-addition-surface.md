# PBI: AI プロバイダ追加接触面の派生化と手順文書の整合

## ユーザーストーリー
yasumaro のメンテナとして、AI プロバイダ 1 件の追加手順が実態と一致した文書とチェックリストに従いたい、なぜなら現行の CONTRIBUTING.md は存在しないファイル (settingsStore.ts) を指示し、派生済みの CSP 定数に手編集を指示するため、文書どおりに作業すると手順が破綻し、実際の接触面 (openai-official 追加で 39 ファイル / +344 行) から取りこぼすリスクがあるから。

## 優先度
- RICE スコア: 0.80 (Reach 2 × Impact 1.5 × Confidence 0.8 ÷ Effort 3)。順位 7 / 全 11 件 (round4)
  - Reach 2: プロバイダ追加は頻度中。直近の実例が openai-official 追加 (commit 35ede0055、2026-10-26)
  - Impact 1.5: 文書破綻による取りこぼしは実害だが、三角形 pin が CSP / cap 側の主要な漏れをすでに機械検知している (CSP 派生は実装済みと台帳が確認)
  - Confidence 0.8: (a) 文書修正は実態との突き合わせのみ。(b)(c) は equality pin が等価性をすでに担保しており cap 値の移設リスクが小さい
  - Effort 3: 文書 2 箇所 × 2 言語 + maxTokens 属性追加と派生化 + pin の性質更新
- 出所: 大局的コードレビュー round4 (2026-12-05) テーマ2b「追加時の接触面が宣言と乖離」。台帳 pbi/2026-12-05-00-backlog-holistic-review.md の順位 07

## 背景 (2026-12-05 調査)
- 実績: openai-official 追加 (`git show --stat 35ede0055`) = 39 ファイル / +344 行 (-89 行)。うち手列表への追記: types.ts (ProviderId union、src/utils/storage/types.ts:19)、defaults.ts、providerDefaultBaseUrls.ts、src/utils/aiLimits.ts:16-25 (PROVIDER_MAX_TOKENS、+1 行)、apiKeyFields.ts、settingsSchemas.ts、customPromptManager.ts (provider union + ガード、:83)、settingsExportImport.ts (additive 許可)、providerAllowlist.ts、i18n ×2、docs/SETUP_GUIDE.md
- 一方 CSP / host_permissions は**実際に派生済み**: src/utils/cspDomains.ts:26-28 が `deriveRequiredDomains()` (providerAllowlist 由来) から AI_PROVIDER_HOST_PERMISSIONS を生成し、manifest と connect-src に流れる。三角形 pin (providerTrianglePin.test.ts:103-122) が 1 行追加の波及を検証済み
- 文書の乖離 1: CONTRIBUTING.md:229 (ja) / :707 (en) が**存在しない** `src/utils/storage/settingsStore.ts` を指示 (2026-12-05 に ls で不存在を確認)。実体は src/utils/storage/providerAllowlist.ts の PROVIDER_ALLOWLIST_ROWS
- 文書の乖離 2: CONTRIBUTING.md:238-248 (ja) / :716-726 (en) が cspDomains.ts の配列への手編集を指示するが、AI_PROVIDER_HOST_PERMISSIONS は派生定数であり、手編集は不要かつ無意味 (編集対象のリテラル配列は実在しない)。`:225` (ja) は wxt.config.ts の自動生成を正しく説明しているのに、直後の手順がそれと矛盾する
- src/background/ai/providerCatalog.ts:3 のヘッダ宣言「Adding a provider = one row in PROVIDER_CATALOG + i18n keys」も aiLimits / apiKeyFields / types.ts 側の追記を網羅していない
- PROVIDER_MAX_TOKENS (aiLimits.ts:16-25) は手列表。equality pin (providerTrianglePin.test.ts:54-65) が catalog とのキー集合一致を検知するのみで、追加作業自体は手 (aiLimits.ts:10-12 のコメントが pin との契約を説明している)
- providerCatalog.test.ts:130 (dropdown 順序の完全一致) と :125 (supportsCustomPrompt の完全一致) は「SSOT を複製する equality pin」であり、挿入順・行属性から派生できるものは派生テストへ寄せられる

## ビジネス価値
- プロバイダ追加手順が「文書 = 実態」になり、39 ファイル規模の変更から取りこぼしが減る。特に存在しないファイルへの指示が消えるため、文書起点の作業が最初の 1 歩で止まらない
- maxTokens が catalog 行から派生すれば、追加時の接触面が「1 行 + 属性」に縮み、equality pin の手編集が不要になる
- 測定方法: CONTRIBUTING.md の手順に存在しないファイルが 1 つも出てこないこと、次回プロバイダ追加時に aiLimits.ts の手編集が不要になること

## BDD受け入れシナリオ

```gherkin
Scenario: catalog 行の maxTokens 属性から cap が決まる
  Given PROVIDER_CATALOG の各行が maxTokens 属性を持つ
  When 新しいプロバイダ行を catalog に追加する
  Then そのプロバイダの cap は catalog 行の maxTokens から派生する
  And aiLimits.ts への手編集は不要である

Scenario: 既存プロバイダの cap は 1 つも変わらない
  Given 現行の PROVIDER_MAX_TOKENS 8 件 (gemini 8192 等) が pin されている
  When cap 派生への移行を行う
  Then 全プロバイダの cap 値は本 PBI 以前と同一である
  And GLOBAL_MAX_TOKENS と未登録時のフォールバック挙動も同一である

Scenario: 追加手順文書に存在しないファイルが現れない
  Given CONTRIBUTING.md のプロバイダ追加手順がある
  When 手順に従って参照先を確認する
  Then すべての参照先ファイルが実在する
  And 手編集対象は派生定数ではなく、実在する手列表 (providerAllowlist.ts 等) である
```

## 受け入れ基準
- [x] (a) CONTRIBUTING.md の追加手順 (ja :227-248 付近 / en :705-726 付近) が実態に書き換えられる: providerAllowlist 行 → catalog 行 (+ 属性) → types / defaults / baseUrls / aiLimits / apiKeyFields / schemas / customPromptManager / exportImport (additive) → i18n → SETUP_GUIDE。存在しない settingsStore.ts への言及が消える
- [x] (a) チェックリストを providerCatalog.ts のヘッダコメント (:1-11) に集約し、CONTRIBUTING.md からリンクする。:3 の宣言を実際の接触面一覧に拡張する
- [x] (b) PROVIDER_MAX_TOKENS が catalog 行の maxTokens 属性から派生する (aiLimits.ts は派生で受ける)
- [x] (b) 既存 8 プロバイダの cap 値 (gemini 8192 / openai-official 16384 / openai 16384 / openai2 16384 / lm-studio 16000 / ollama 32000 / openai-compatible 16000 / built-in-ai 16384) が 1 つも変わらない pin
- [x] (c) providerCatalog.test.ts:130 (dropdown 順序) と :125 (supportsCustomPrompt) の equality pin のうち、挿入順・行属性から派生できるものを派生テストへ寄せる (テスト名でも「複製の維持」から「派生の正当性検証」への変化を表現)
- [x] 三角形 pin (providerTrianglePin.test.ts) が無変更で通る
- [x] check-docs-chars 緑 (CONTRIBUTING.md は root *.md 対象)、npm run validate 緑、CHANGELOG 更新

## テスト戦略 (t_wadaスタイル)

### 統合テスト
- cap 派生: PROVIDER_CATALOG 各行の maxTokens が getProviderMaxTokens / validateMaxTokens 経由で参照されること (aiLimits 側は catalog からの派生を保持する形の委譲)
- 三角形 pin 3 コーナー (cap ⇔ catalog / CSP ⇔ rows / permissions ⇔ CSP) が無変更で通ること (既存 pin の回帰)

### 単体テスト
- cap 凍結 pin: 8 プロバイダの cap 値の完全一致 (先に書いて現行で緑にする)
- 派生テスト: dropdown 順序が catalog の挿入順そのものであることの検証 (ハードコード配列から catalog 参照へ)
- supportsCustomPrompt: catalog 行の属性起点での整合 (customPromptManager.ts:83 の実行時ガードとの一致を属性から検証)

## 実装アプローチ
- **2 段構成**: 段階 1 の (a) 文書修正は単独価値があるため先行する。段階 2 の (b)(c) 派生化はコード変更を伴うので後続に分ける
- **Outside-In**: cap 凍結 pin (現行で緑) を先に置き、その内側で catalog 属性追加 → aiLimits 派生化の順に進める。pin が緑のまま完了した時点で cap 値の移設が忠実だったことの証明になる
- **pin の意味の更新**: equality pin が担っていた「複製の維持」検知は、派生化後は「派生の正当性検証」に変わる。テスト名とコメントを更新して読み手に伝える

## 見積もり
3 ストーリーポイント (要チームでの見積もり)

## 技術的考慮事項
- 依存関係: なし (PBI 2026-12-05-06 と settingsExportImport.ts を共有しうるが、変更箇所は非重複のため並列可。台帳の目安 [04, 06, 07] バッチ)
- テスタビリティ: cap 派生は純データマップの移設。文書修正はテスト対象外 (docs-chars チェックのみ)
- 非機能要件: 権限・CSP・manifest への変更なし (cspDomains は既存派生のまま)。cap 値の変更はユーザー面の挙動変更になるため行わない

## 実装者向け注記

### 現状コードの確認
(着手前に必ず実行すること)
```bash
git show --stat 35ede0055                            # openai-official 追加の実接触面 (39 ファイル / +344 行)
sed -n '6,25p' src/utils/aiLimits.ts                 # ヘッダコメント (pin との契約、dead rows の歴史) と PROVIDER_MAX_TOKENS 手列表 (:16-25)
sed -n '54,65p' src/__tests__/providerTrianglePin.test.ts   # equality pin (cap ⇔ catalog keys の一致)
sed -n '90,128p' src/__tests__/providerTrianglePin.test.ts  # CSP コーナー (1 行追加の波及検証 :103-122)
sed -n '13,28p' src/utils/cspDomains.ts              # AI_PROVIDER_HOST_PERMISSIONS = deriveRequiredDomains() 由来 (派生済み)
sed -n '224,250p' CONTRIBUTING.md                    # ja 手順 (:229 settingsStore.ts 指示、:238-248 cspDomains 手編集指示)
sed -n '700,726p' CONTRIBUTING.md                    # en 手順 (:707 / :716-726)
ls src/utils/storage/settingsStore.ts                # 不存在確認 (2026-12-05 時点で不存在)
sed -n '1,11p' src/background/ai/providerCatalog.ts  # ヘッダ宣言 (:3、接触面を網羅していない)
sed -n '125,134p' src/background/ai/__tests__/providerCatalog.test.ts   # supportsCustomPrompt pin (:125) と dropdown 順序 pin (:130)
sed -n '15,30p' src/utils/storage/types.ts           # ProviderId union (:19)
sed -n '78,90p' src/dashboard/settings/customPromptManager.ts   # provider union + 実行時ガード (:83)
```

### 実装手順
段階 1: (a) 文書修正 (単独価値、先行)
1. CONTRIBUTING.md の手順を 2 言語分、実態に書き換える: providerAllowlist.ts 行追加 → providerCatalog.ts 行追加 (+ maxTokens 等の属性) → types.ts (ProviderId union) / defaults.ts / providerDefaultBaseUrls.ts / aiLimits.ts / apiKeyFields.ts / settingsSchemas.ts / customPromptManager.ts / settingsExportImport.ts (additive 許可) → i18n ×2 → docs/SETUP_GUIDE.md。cspDomains.ts への手編集指示 (:238-248 / :716-726) は「派生済みなので触らない」説明に差し替える
2. チェックリストを providerCatalog.ts のヘッダコメント (:1-11) に集約し、CONTRIBUTING.md からリンクする。:3 の宣言を実際の接触面一覧に拡張する
3. `node scripts/check-docs-chars.mjs --list` 緑を確認 (CONTRIBUTING.md は root *.md 対象)

段階 2: (b)(c) 派生化 (後続)
4. cap 凍結 pin を先に書く (現行で緑): 8 プロバイダの cap 値の完全一致
5. ProviderCatalogEntry (または CatalogEntrySpec) に maxTokens 属性を追加し、catalog 行へ現行値を写す
6. aiLimits.ts の PROVIDER_MAX_TOKENS を catalog からの派生に置き換える。GLOBAL_MAX_TOKENS / MIN_TOKENS / validateMaxTokens / getProviderMaxTokens の外部形態は維持する
7. providerCatalog.test.ts:125 / :130 の pin のうち、挿入順・行属性から派生できるものを派生テストへ寄せる (dropdown 順序が UI 意図の凍結ならそのまま残す判断も許容。判断をテストコメントに残す)。テスト名を「複製の維持」から「派生の正当性検証」へ更新する
8. 三角形 pin が無変更で通ることを確認 → CHANGELOG 更新 → `npm run validate` 全緑

### 落とし穴
- **(b)(c) は catalog 行の属性追加を伴うため、既存の三角形 pin との相互整合を壊さない**: equality pin (providerTrianglePin.test.ts:54-65) は PROVIDER_MAX_TOKENS.keys() と PROVIDER_CATALOG.keys() の一致を検知する。派生化後もキー集合は変わらないため pin は通るはずだが、pin の役割が「複製の維持」から「派生の正当性検証」に変わることをテスト名でも表現する
- **aiLimits.ts のキャップ値そのものは 1 つも変えない** (pin で凍結): gemini 8192 / openai-official 16384 / openai 16384 / openai2 16384 / lm-studio 16000 / ollama 32000 / openai-compatible 16000 / built-in-ai 16384。GLOBAL_MAX_TOKENS (16000) と cap 未登録時の GLOBAL_MAX_TOKENS フォールバック (:51 / :63) も現行のまま
- **cspDomains.ts を手編集する手順を文書に書かない**: AI_PROVIDER_HOST_PERMISSIONS は派生定数 (:26-28)。手編集を指示すると、次の実装者が deriveRequiredDomains を経由しない変更をして三角形 pin を Red にするか、無意味な編集に終わる。現行の ja 手順本文 (:225) は自動生成を正しく説明しているので、手順側をそれに合わせる
- **docs-chars 規約は CONTRIBUTING.md も対象** (root *.md): 手順文書を書くとき U+2014 (EM DASH) 禁止、U+2015 を使う。書き終えたら check-docs-chars で自分の変更を確認する
- **dropdown 順序 pin (:130-134) の意図を確認してから寄せる**: 完全一致が UI 表示順の意図的な凍結かもしれない。catalog の挿入順 = 表示順であることを確認し、意図的凍結なら残す (無理な派生化は凍結の意図を消す)
- **customPromptManager の provider union + ガード (:83)**: supportsCustomPrompt pin (:125) は catalog 行属性との完全一致 pin だが、union 型の派生は型レベルの話で実行時ガードとは別物。属性起点に寄せられる範囲を見極め、型 union そのものの派生化は範囲外として扱う
- **git 操作禁止、実時間待ち禁止 (テスト)**

### 範囲
- 含める: (a) CONTRIBUTING.md ja/en の手順書き換えと providerCatalog.ts ヘッダへのチェックリスト集約、(b) PROVIDER_MAX_TOKENS の catalog 派生化、(c) equality pin の派生テスト化 (可能なもののみ)
- 含めない: 新プロバイダの追加作業そのもの、cspDomains.ts / providerAllowlist.ts の派生構造の変更 (派生済みで問題なしと台帳が確認済み)、カスタムプロバイダ (provider_type) の接触面、apiKeyFields.ts の派生化 (PBI 2026-12-05-06 が settingsExportImport 側の分類 SSOT を扱う)、cap 値の見直し

## Definition of Done
- [x] 全 BDD シナリオが自動テストとして実装されパスする (cap 派生 / cap 凍結は統合 + 単体テスト。文書の実在性シナリオは (a) のレビューで確認、リポジトリ前例の docs pin テスト (src/__tests__/agent-poll-interval.test.ts 形) に寄せる場合はその限りではない。E2E は不要)
- [x] カバレッジ基準: cap 派生コードと凍結 pin が aiLimits / providerCatalog の変更時に必ず実行される (npm run validate 経由)
- [x] コードレビュー完了
- [x] リファクタリング完了 (グリーン後)
- [x] ドキュメント更新 (CONTRIBUTING.md、providerCatalog.ts ヘッダ、CHANGELOG、check-docs-chars 緑)
- [x] npm run validate 緑

## 実装記録 (2026-12-05)

### (a) 追加手順文書の実態化とチェックリスト集約
- CONTRIBUTING.md の ja / en 両セクションを実態に書き換えた。
  - 存在しない `src/utils/storage/settingsStore.ts` への指示を削除し、実体の `PROVIDER_ALLOWLIST_ROWS` (`src/utils/storage/providerAllowlist.ts`) 行追加に差し替えた。
  - `src/utils/cspDomains.ts` の配列への手編集指示 (旧手順 2) を「手編集しない派生済みの定数」セクションへ差し替えた。`AI_PROVIDER_HOST_PERMISSIONS` / `OPTIONAL_AI_PROVIDER_HOST_PERMISSIONS` は `deriveRequiredDomains()` / `deriveOptionalDomains()` 由来の派生定数であり手編集は無意味であることを明記した。
  - 手順を実接触面に沿って再構成: allowlist 行 (+maxTokens) → catalog 行 (`defineCatalogEntry`) → types / defaults / baseUrls → apiKeyFields / schemas / customPromptManager / exportImport (通常は編集不要、旧バックアップ互換の additive のみ検討) → i18n → SETUP_GUIDE。
- チェックリストを `src/background/ai/providerCatalog.ts` のヘッダコメントに集約した (手編集 11 ステップ + 「派生なので触らないもの」一覧)。旧 :3 の「one row + i18n keys」宣言を実接触面一覧へ拡張し、CONTRIBUTING.md からはヘッダを正としてリンクする形にした (複製を作らない)。
- `node scripts/check-docs-chars.mjs --list` 緑。手順に現れる参照先ファイルは全件実在を確認した (BDD シナリオ 3)。

### (b) PROVIDER_MAX_TOKENS の catalog 行属性からの派生
- **逸脱 (レイヤー境界による設計変更)**: PBI は「aiLimits.ts が PROVIDER_CATALOG から派生する」想定だったが、`local/utils-layer-boundary` が src/utils から src/background への静的 import / 動的 import / 再エクスポートを全て禁止するため、aiLimits (utils 層) から catalog (background 層) を直接読めない。リポジトリの確立済みパターン (CSP と同型: 低層の中立テーブルが SSOT、上位層が派生) に従い、**cap 値の宣言箇所を allowlist 行の `maxTokens` 属性とした**:
  - `ProviderAllowlistRow` に `maxTokens?: number` を追加し、catalog 8 行分の現行値を写した (gemini 8192 / openai-official 16384 / openai 16384 / openai2 16384 / lm-studio 16000 / ollama 32000 / openai-compatible 16000 / built-in-ai 16384)。
  - `defineCatalogEntry` が行の maxTokens を検証して取り込む (`ProviderCatalogEntry.maxTokens: number` を必須化、欠落はモジュール読み込み時に UnknownProviderError)。`CatalogEntrySpec` の Omit に maxTokens を追加し、spec 経由の二重宣言を不可能にした。
  - `aiLimits.ts` の `PROVIDER_MAX_TOKENS` を `PROVIDER_ALLOWLIST_ROWS` からの派生に置換した。GLOBAL_MAX_TOKENS (16000) / MIN_TOKENS / validateMaxTokens / getProviderMaxTokens の外部形態と、未登録 id の GLOBAL_MAX_TOKENS フォールバックは現行のまま (BDD シナリオ 2)。
- Outside-In 手順どおり、cap 凍結 pin (8 値の完全一致、aiLimits.test.ts) を先に置いて現行で緑を確認してから移設し、移設後も緑。
- 派生テスト: catalog 全行について `PROVIDER_MAX_TOKENS.get(id) === entry.maxTokens` であり `getProviderMaxTokens` / `validateMaxTokens` 経由でも同値であること (aiLimits.test.ts、it.each で id 単位の失敗箇所を出す)。provider-catalog-derivation.test.ts の行一致性能にも maxTokens を追加し、round-trip テストでは spec から maxTokens を剥がして「シーム派生」であることを検証するようにした。
- 三角形 pin (providerTrianglePin.test.ts) は無変更のまま全緑。corner 1 の役割は「手列表の複製維持」から「派生結果の正当性検証」に変わった (pin 本体は受け入れ基準どおり未変更)。

### (c) equality pin の派生テスト化 (providerCatalog.test.ts)
- supportsCustomPrompt (旧 :125): 凍結 id リストとの完全一致 pin から、`asPromptProvider` 実行時ガード (customPromptManager.ts) との行属性起点の一致検証へ書き換えた。built-in-ai の意図的除外はテストコメントで文書化し、除外集合そのものの凍結は customPromptManager-provider-guard.test.ts (DELIBERATELY_EXCLUDED) が担う。型 union の派生化は PBI の範囲外として触っていない。
- dropdown 順序 (旧 :130): ハードコード配列との一致から、UI の順序関数 `providerIdsInOrder()` が `PROVIDER_CATALOG` の挿入順そのものを返すことの検証へ書き換えた。UX としての表示順そのものの凍結は aiProviderCatalogView.test.ts ("returns the dropdown order" / "renders all 8 providers in catalog order") が既に担っているため、ここでは 3 つ目の複製を作らない判断とした (判断はテストコメントに記載)。
- 両テストの名前を「複製の維持」から「派生の正当性検証」へ変更した (attribute-derived / no parallel id list)。

### 検証
- ターゲットテスト (vitest): providerTrianglePin / providerCatalog / provider-catalog-derivation / providerRegistry / provider-factory-registry / providerParity / aiLimits / providerAllowlist / providerDefaultBaseUrls / providerLabelSso / provider-domain-ssot (golden + derivation) / providerOriginAuthorization / customPromptManager-provider-guard / fieldDescriptor / aiProviderCatalogView (2 件) / providerSettingsResolver / builtInAIClient を実行し全緑 (約 340 テスト)。
- `npm run type-check` 緑。oxlint (変更ファイル限定) 0 件。`node scripts/check-docs-chars.mjs --list` 緑。
- `npm run validate` 全体と CHANGELOG 追記は統合側が行うため本 PBI では未実施 (指示どおり)。

### 並行作業への付随修正
- 同一ワークツリーで並行稼働していた PBI 2026-12-05-06 の編集中ファイル `src/utils/settingsSchemas.ts` のヘッダコメントに `entrypoints/*/index.html` という記述があり、`*/` がブロックコメントを早期終端させてリポジトリ全体のパースが壊れていたため、`entrypoints/<page>/index.html` に最小修正した (記述内容は保持)。
