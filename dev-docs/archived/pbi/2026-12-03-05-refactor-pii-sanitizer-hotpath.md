# PBI: piiSanitizer ホットパスの整理

## ユーザーストーリー

保守担当者として、全ログ書き込みと content パスで走る sanitizeRegex の内部を素直にしたい。なぜなら静的な PII_PATTERNS から正規表現を毎呼び出し再構築しており、無駄なコストがホットパスに乗ったまま残っているうえ、「念のため」の二重 sort が死コードとして読み手を惑わせるから。

## 優先度

- RICE スコア: 10.8（Reach = 3 / Impact = 2 / Confidence = 0.9 / Effort = 0.5人日）
- 根拠: sanitizeRegex は全ログ書き込みと content パスのホットパスで、静的パターンからの正規表現再構築を毎回実行。死コード sort の削除と合わせて整理。
- 出所: 2026-12-03 yasumaro-refactor 診断 round3 (領域別サブエージェント 4 体と横断 grep による飽和診断)

## BDD受け入れシナリオ

```gherkin
Scenario: マスク結果は変更前と同一
  Given 各 PII 型 (email 電話番号 クレジットカード等) を含むテキストがある
  When sanitizeRegex を実行する
  Then processedText と maskedItems が変更前と完全に同一である

Scenario: チャンク境界の検出は変更前と同一
  Given SCAN_CHUNK_SIZE を超える長文の境界付近に PII がある
  When sanitizeRegex を実行する
  Then 検出数とマスク位置が変更前と同一である

Scenario: 同一テキストへの複数回呼び出しで結果が安定する
  Given 同じテキストがある
  When sanitizeRegex を連続で複数回実行する
  Then 毎回同一の結果が返り 2 回目以降に検出漏れが起きない
```

## 受け入れ基準

- [ ] combinedRegex / probeRegex がモジュールスコープへ hoist され、detectPii (sanitizeRegex の毎呼び出し) での再構築がなくなる
- [ ] g / y フラグの lastIndex 状態管理が維持・文書化されている (combinedRegex のチャンク先頭での lastIndex = 0 リセット、probeRegex の各 exec 前の lastIndex 設定)
- [ ] replacePii の 2 連続 sort の 2 回目と、finalMaskedItems の 2 連続 sort の 2 回目が削除されている (1 回目の sort は意味があるため維持)
- [ ] 同一テキストへの複数回呼び出しで結果が安定することの特性テストが追加されている (lastIndex 漏れの回帰 pin)
- [ ] piiSanitizer-redos.test.ts を含む既存 piiSanitizer 系テストが全緑 (挙動不変の証拠)
- [ ] `npm run validate` が通過する

## テスト戦略 (t_wadaスタイル)

- E2E: なし (純粋関数群の整理のみ)
- 統合: sanitizeRegex 全体の既存回帰。piiSanitizer-redos.test.ts がチャンク処理・タイムアウト・件数制限を pin しており、hoist 前後で全緑であることをもって挙動不変の証拠とする
- 単体: 「同一テキストへの複数回呼び出しで結果が変わらない」特性テストを新規追加。2 件目以降の PII が消えないこと (g フラグ lastIndex 漏れの直接 pin)

## 実装アプローチ

Red-Green-Refactor ではなく、挙動不変が前提の純リファクタとして「既存 redos テストを pin に、Green を維持したまま構造だけ変える」形で進める。手順上は (1) hoist 前に既存テスト全緑を確認、(2) hoist と死コード削除を 1 セットで適用、(3) 複数回呼び出しの特性テストを追加、の順。新規テストは先に現行コードでも通ることを確認してから適用する (pin として機能させるため)。

## 見積もり

1pt (🟢低 / Effort 0.5人日)

## 技術的考慮事項

- 依存関係: なし (先行 PBI なし)
- 非機能要件: 挙動不変 (マスク結果・エラー意味論・ReDoS ガードすべて不変)・PII_PATTERNS 自体は変更しない・storage key 変更なし・権限と CSP への影響なし・正規表現構築が import 時に前倒しになる点は現行テストで担保

## 変更点の概要

piiSanitizer.ts の detectPii 内で毎回構築している 2 つの正規表現をモジュールスコープ定数に hoist し (lastIndex 状態管理を維持)、replacePii 内の検証済み死コードである二重 sort 2 箇所を削除する。マスク結果は 1 文字も変わらない。

## 現状と問題 (file:line 付き)

- `src/utils/piiSanitizer.ts:262-263` | detectPii (:246、sanitizeRegex :440 から :451 で毎回呼ばれる) が、静的な PII_PATTERNS から combinedRegex (g フラグ) と probeRegex (y フラグ) を毎呼び出し構築している。パターンは静的なためモジュールスコープへ hoist 可能。ただし combinedRegex は g フラグ付きで while exec ループ (:271) に使われており、:270 のチャンク先頭での `lastIndex = 0` リセットと、probeRegex の :290 での各 exec 前の lastIndex 設定が状態管理の要。この 2 点を維持すれば hoist 後も状態依存は生じない。
- `src/utils/piiSanitizer.ts:372, :379` | `resolvedReplacements.sort((a, b) => b.index - a.index)` が 2 回連続で実行される。2 回目 (:379) はコメント自体が「既にソート済みだが、念のため」と自己文書化する死コード。検証済み: 372 と 379 の間に要素を変更する処理はなく、純粋な死コード。
- `src/utils/piiSanitizer.ts:385, :388` | `finalMaskedItems.sort()` (昇順) も 2 回連続で、ほぼ同一コメントが付く。検証済み: 385 と 388 の間に要素を変更する処理はない。

## 変更の理由

(1) ホットパスのコスト: sanitizeRegex は全ログ書き込みと content パスから呼ばれ、静的パターンからの正規表現構築 (タイプグループ化・結合) を毎回繰り返している。(2) 可読性: 「念のため」の二重 sort は、1 回目が意図的な処理なのか死コードなのかを読み手に推論させ、将来の保守コストになる。(3) 死コードは「消しても安全」が検証済みで、削除リスクが最小の整理対象。

## 実装手順

1. 事前 pin: `npm run validate` で piiSanitizer-redos.test.ts を含む piiSanitizer 系テストが全緑であることを確認する (hoist 前の基準線)。
2. combinedRegex / probeRegex をモジュールスコープ定数へ hoist する。detectPii 内の構築コードを削除し、:270 の lastIndex リセットと :290 の lastIndex 設定が残っていることを確認する。
3. hoist 後に既存テストを全実行し、特に redos テストのチャンク系・複数マッチ系ケースが全緑であることを確認する (2 件目以降の検出が消えていないこと)。
4. :379 と :388 の 2 回目の sort を (コメントごと) 削除する。:356 の長さ降順 sort は longest-match-wins の重複解消に必要なため触らない。
5. 「同一テキストへの複数回呼び出しで同一結果」の特性テストを追加し、現行コードと変更後コードの両方で通ることを確認する。
6. `npm run validate` で全緑を確認する。

### 落とし穴

- **g フラグ lastIndex の状態依存**: hoist すると正規表現インスタンスが全呼び出しで使い回される。combinedRegex は :270 でチャンクごとに lastIndex = 0 にリセットされ、exec ループが null を返すと自動で 0 に戻る。probeRegex は :290 で毎回設定済み。この 2 点を外して hoist すると同じテキスト内の 2 件目以降が消える。redos テストが守るはずだが、確認を手順に明示的に含める。
- **正規表現構築の失敗タイミングの前倒し**: モジュールスコープ化で構築が import 時に移る。PII_PATTERNS が不正で構築が throw する場合、呼び出し時エラーから import 時エラーに変わる。現行 PII_PATTERNS は静的で正常なため既存テスト全緑で担保するが、構築を lazy getter にする必要はない (パターンは静的)。
- **死コード削除の範囲取り違え**: 削除対象は「2 回目の sort」だけ。1 回目の resolvedReplacements sort (:372) は後ろからの置換処理の前提であり、:356 の長さ降順 sort は重複解消の前提でもある。どちらも維持。

### 範囲

- 含める: 正規表現 2 つの hoist、死コード sort 2 箇所の削除、lastIndex 状態管理のコメント化、複数回呼び出しの特性テスト追加
- 含めない: PII_PATTERNS の内容変更、チャンクサイズ・オーバーラップ戦略の変更、ReDoS ガード (タイムアウト・件数制限) の閾値変更、Rust/WASM 側の PII 処理との統合

## Definition of Done

- [ ] 全 BDD シナリオが自動テストとして実装されパスする
- [ ] 既存テスト全通過 (piiSanitizer-redos.test.ts ほか piiSanitizer 系)
- [ ] `npm run validate` 通過
- [ ] ドキュメント更新済み (lastIndex 状態管理の意図はコードコメントに記録、追加ドキュメントは不要)

## 実装記録 (2026-12-03 round3 アーカイブ時)

- 実装コミット: `a3e8bc5`。実装は診断サブエージェントから分離した実装サブエージェントが PBI を SSOT として実行し、スコープ検証 (PBI 指定テスト群+type-check+type-check:test:baseline) を全て緑で通過。
- 判定・逸脱: hoist 定数名はモジュール慣例の COMBINED_REGEX / PROBE_REGEX。lastIndex 契約コメントを管理点 2 箇所に追記。
- ドキュメント更新: 利用者向けの変更は CHANGELOG.md の [Unreleased] に記録済み。個別仕様書の更新は不要と判断。
- 最終検証: `npm run validate` exit 0 (1,401 ファイル / 19,656 テスト)。全差分の adversarial review で critical / major 指摘ゼロ (minor 3 件は意図済み挙動の文書化)。
