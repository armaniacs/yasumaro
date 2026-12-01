# PBI: port 単位の型安全モックファクトリ整備

## ユーザーストーリー
このリポジトリでテストを書く・改修する開発者として、port (境界型) 単位の型安全モックファクトリからモックを取得したい、なぜなら製品型の変更時に壊れる箇所がファクトリ定義 1 箇所のコンパイルエラーとして示され、各テストが実装詳細型に依存した手組み立てモックで型エラー負債 (2026-12-02 に baseline 437 → 1 まで返済済み) を再度育てるのを防ぎたいから。

## 優先度
- 順位: 02/02 (followup-1202 ラウンド内、RICE 降順)
- RICE スコア: 1.3 (Reach 4 × Impact 2 × Confidence 0.8 ÷ Effort 5 ≒ 1.28)
  - Reach 4: テスト作者・レビュアー全員。deps 系モックを自前組み立てるテストは 44 ファイル
  - Impact 2: 製品型変更時の影響調査 (grep 手作業) と壊れたテストへの一括型修正コストをなくす
  - Confidence 0.8: 部分共有 fake でパターンは実証済み。全 port 展開の効果は 1 port 実証後に確定
  - Effort 5: port 数が多く、1 port 実証 → hotspot 段階置換の 2 フェーズを見る
- 根拠: 夜間型エラー返済 (baseline 437 → 1) のなぜなぜ分析テーマ A の根本対策。non-null assertion・二段キャスト・キー省略化は対症療法で、実装詳細型に依存するテスト構造自体は温床として残る
- 種別: 🔧非機能追加
- 難易度: 🔴高 (5 SP 目安)
- 副作用: 🟢なし (test-support とテストの型のみ。製品コードとテストの実行時挙動は不変)

## 背景 (なぜなぜ分析テーマ A の要約)

- 型エラーが 437 件まで育ったのは、baseline pin 運用 (「増やさない」のみ) で返済が義務でなかったから
- pin 運用になったのは一括ゼロ化のコストが高すぎたから。高かったのは機械変換できない種類のエラー (モック契約・exactOptionalPropertyTypes・ブランド型) だったから
- 機械変換できないのは、テストが製品の実装詳細型に直接依存し、正しい直し方が個別判断を要するから
- 依存するのは、deps/port のモックを各テストが自前で組み立てる書き方が広まり、port 単位の型安全ファクトリが存在しないから
- ファクトリ不在を妨げたのは「共通化すると広く壊れる」恐怖。その正体は「どのテストがこの型に依存するか」の一覧が即座に取れないこと (型 ⇔ テスト依存 SSOT の欠如)

## 現状の資産 (2026-12-02 確認済)

port 単位の統一ファクトリは存在しない (createChromeMock / chromeMockFactory / makeChrome 等で grep、0 件)。部分共有の fake / helper のみ:

| 資産 | 配置 |
|---|---|
| inMemoryTransport + makeRecordingLogic + recordingCache | `src/background/__tests__/fakes/` |
| contentTestkit + fakeScheduler + inMemoryDomainPolicyPort | `src/content/__tests__/helpers/` |
| dashboardSqliteMock | `src/dashboard/__tests__/helpers/` |
| popupDom | `src/popup/__tests__/helpers/` |

deps を自前組み立てるテスト: 44 ファイル (`grep -rln "makeDeps" src --include="*.test.ts"`)

## スコープ

- フェーズ 1 (実証): 夜間返済で `as unknown as T` 二段キャストを導入した hotspot から 1 port を選び、`satisfies <Port>` で全実装を強制するファクトリを新設。オーバーライドは引数で受け、本体は完全な型付けを保つ
- フェーズ 2 (展開): 実証結果を踏まえ hotspot の置換を段階的に進める。置換は任意 (既存 fake と共存)、バッチごとに baseline を引き下げる
- 対象外: vi.mock / モジュールモック (DI port のみ)、製品コードの変更、テストの実行時挙動の変更、E2E spec

## BDD受け入れシナリオ

```gherkin
Scenario: 製品の port 型に必須メソッドが追加される
  Given port X の型安全モックファクトリが存在する
  When  製品の port X 型に必須メソッド m が追加される
  Then  ファクトリ定義箇所のみが型エラーになる
  And   ファクトリを経由する既存テスト本体は型エラーにならない

Scenario: テストは完全に型付けされたモックを取得する
  Given テストが port X のファクトリからモックを取得している
  When  テストが port X に存在しないプロパティをオーバーライドしようとする
  Then  その行が型エラーになる
  And   as unknown as T の二段キャストなしで済む

Scenario: baseline 0 運用で新規テストがエラーを増やさない
  Given testDir/type-check-baseline.json の maxErrors が 0 である (PBI 2026-12-02-02 完了後)
  When  新規テストがファクトリ経由でモックを組み立てる
  Then  型エラーの総数は 0 のまま推移する
```

## 受け入れ基準
- [x] フェーズ 1 の port について、ファクトリが `satisfies <Port>` (または同等の全実装強制) で定義され、製品型の変更がファクトリ定義箇所だけで検出されることを pin する型レベルテストがある
- [x] 置換したテストから二段キャストと手組み立ての過不足モックがなくなり、テストの断言と実行時挙動は置換前後で不変
- [x] 配置は Test-support placement convention (PBI-14) に従う
- [x] フェーズ 2 はバッチ境界で `npm run type-check:test:baseline` の count が前回以下、最終ゲート `npm run validate` 全緑

## 実装結果 (2026-12-02)

- コミット `32e8135` (test(background))
- フェーズ 1: port は MessageRouterDeps (夜間返済キャスト最上位、3 ファイル)。`src/background/handlers/__tests__/helpers/makeMessageRouterDeps.ts` に `satisfies MessageRouterDeps` ファクトリと `makeRecordingAdmissionStub` (RecordingAdmission は private deps のクラスのため、`Pick<RecordingAdmission, 'admit'>` で drift チェックした単一の境界キャスト) を新設。pin テスト 3 件 (返り値型等価 / 不明 override は型エラー / デフォルト deps で router 稼働)
- フェーズ 2 バッチ 1: hotspot 2 ファイル (consentStateChanged / recordSecurity) + senderTrust / senderTrustCoverage / MessageRouter.validators / askHistoryHandlers / sqlite-security-integrity の計 7 ファイルを置換。`as unknown as` 5 件、`Awaited<ReturnType<...>>` 2 件、`undefined as never` / `{} as never` 約 30 件を排除。assert 対象メンバーは vi.fn のまま override で維持、断言不変
- フェーズ 2 バッチ 2 (`2000f8f` + `8571cc4`): `makeObsidianClientStub` (Pick ベース、実メンバー契約の vi.fn シグネチャ) / `makeAiServiceStub` (satisfies AIService) / `makeAutoTagUndoDeps` (satisfies AutoTagUndoDeps、pin テスト付き) を新設し 6 ファイルを置換、二段キャスト 8 件を排除
- フェーズ 2 バッチ 3 (`e5114bc`): `makeUntouchedStepDeps` (どのメンバーへもアクセスで throw する Proxy、型は StepDeps、pin テスト 3 件) を新設し `undefined as unknown as StepDeps` 17 件を置換、deps 未使用 pin をキャストなしで表現
- 実証された型設計: オーバーライドは `Partial<T>` スプレッド (exactOptionalPropertyTypes 下で optional payload を持つメンバーなし、問題なし)
- 意図的に残す例外: 実クラス (RecordingAdmission / ObsidianClient) へのスタブは各ファクトリ内の単一境界キャストのみ (ドキュメント化済み)。実クラステスト (obsidianClient-failureTaxonomy 等) は対象外
- baseline 0 維持、validate 全緑 (19,508 tests)
- 残置: 残り deps 自前組み立てファイルは小口散在のみ (hotspot は 3 バッチで解消)。以後の新規 deps テストはファクトリ経由を推奨

## 技術的考慮事項

- exactOptionalPropertyTypes のもとで optional プロパティの override を `Partial<T>` スプレッドで書くと型が合わないケースがある (プロパティ欠落と undefined 付与を区別するため)。夜間返済で判明したハマりどころ。ファクトリのオーバーライド引数の型設計 (オーバーロード or ジェネリクス) はフェーズ 1 で 1 port 実証してから決める
- vitest 5 の `importOriginal<T>` を使う既存 vi.mock との住み分け: 本 PBI は DI port のみ対象。モジュールモックの型負債は別評価
- 型レベルの pin には vitest 組み込みの expectTypeOf または @ts-expect-error を使う (新規依存を足さない)

## 実装者向け注記
- フェーズ 0 (既実装確認) 2026-12-02 実施済み: 統一ファクトリ未存在を grep で確認 (上記「現状の資産」)
- 出所: 夜間型エラー返済のなぜなぜ分析テーマ A。台帳: [2026-12-02-00-backlog-followup-1202.md](2026-12-02-00-backlog-followup-1202.md)
