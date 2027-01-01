# PBI: 内蔵 AI 可用性ポリシーを共通化し層間 parity を固定する

## 優先度

- 種別: refactor
- 順位: 4 / 9
- RICE スコア: 4.00 (Reach=4 / Impact=1 / Confidence=1.0 / Effort=1)
- 根拠: 層間重複の除去と診断/実行の不一致防止。1 SP
- 依存: なし
- 出所: round7・テーマ4

## ユーザーストーリー

保守担当者として、内蔵 AI の可用性判定ルールを 1 つの実装にしたい。なぜなら、background の要約経路と dashboard の診断で言語指定やディスク容量優先順位がずれると、画面と実行結果が矛盾するから。

## 背景

- `src/background/builtInAIClient.ts:72` の `EXPECTED_OUTPUTS`（`availability()` 判定と `create()` 実行で同じ言語指定 `['ja']` を使うための定数）と、`:118-137` の `buildUnavailableMessage`（disk-space-first → flag guidance → generic の優先順位で unavailable 理由を組み立てる）がある。
- `src/dashboard/builtInAiDiagnosticsService.ts:36-46` の `explainUnavailable` が同じ優先順位を再実装し、`:45` で `EXPECTED_OUTPUTS` を同一定数として複製している。
- `src/dashboard/builtInAiDiagnosticsService.ts:11` は `BuiltInAIAvailability` 型のためだけに background モジュールを import しており、dashboard から background への依存を生んでいる。
- 両層とも同じ根拠コメントを添えた重複実装であり、層間の一致を固定する pin テストが存在しない。片層だけ言語指定や優先順位を更新すると、dashboard の診断表示と background の要約実行の結果が矛盾する。

## BDD受け入れシナリオ

```gherkin
Scenario: ディスク容量不足時は flag guidance より disk-space を優先し両層で同じ理由になる
  Given 内蔵 AI の status が unavailable である
  And ディスク空き容量が requiredBytes を下回っている
  When background と dashboard の共通判定核で unavailable 理由を判定する
  Then 両層とも flag guidance ではなく disk-space を理由として返す
  And 両層の理由カテゴリは同一である

Scenario: 容量十分時は browser flag guidance を理由にする
  Given 内蔵 AI の status が unavailable である
  And ディスク空き容量は requiredBytes 以上である
  When 共通判定核で unavailable 理由を判定する
  Then 検出されたブラウザに対応する flag guidance を理由として返す

Scenario: browser または flag が不明な場合は generic を理由にする
  Given 内蔵 AI の status が unavailable である
  And ディスク空き容量は十分である
  And ブラウザ名に対応する flag guidance が存在しない
  When 共通判定核で unavailable 理由を判定する
  Then generic を理由として返す

Scenario: available や downloadable 等の status は利用可能扱いのまま
  Given status が available または downloadable である
  When 共通判定核で status を分類する
  Then unavailable 理由の判定に入らず利用可能扱いのまま扱われる
  And 既存の availability 判定と表示の挙動は変わらない
```

## 受け入れ基準

- [ ] `EXPECTED_OUTPUTS` と言語指定、unavailable 理由の判定核（disk-space-first / flag / generic）を `src/utils/` の共通純粋モジュールへ集約する。
- [ ] background `BuiltInAIClient` と dashboard `builtInAiDiagnosticsService` が共通モジュールを使い、dashboard から background への不要な型 import も解消する。
- [ ] 表示用 i18n メッセージ組み立てと文言キーは各層に残し、既存の表示文言を維持する。
- [ ] 両層のテストを共通関数参照へ付け替え、定数同一性と優先順位一致を pin する parity テストを追加する。
- [ ] 既存の built-in AI 関連テストを緑に保ち、挙動変更なし。
- [ ] `npm run validate` と `npm run build` が成功する。

## テスト戦略

- 先行 parity pin: 実装前に、両層の `EXPECTED_OUTPUTS` の定数同一性と unavailable 理由の優先順位（disk-space-first / flag / generic）の一致を固定する parity テストを red で作成し、共通化後に green にする。
- 分岐網羅: 共通判定核の単体テストで、ディスク容量不足、容量十分で flag guidance あり、browser/flag 不明の generic フォールバック、`available` / `downloadable` 等の利用可能扱い status を検証する。
- dashboard 既存テスト: `builtInAiDiagnosticsService` の既存テストを共通関数参照へ付け替え、診断結果の形状と文言キーが変わらないことを確認する。
- 検証: `npm run validate` と `npm run build` で型チェック・lint・テスト・ビルドを通す。

## 見積もり

**1 SP / 影響度 中 / 難易度 低**

重複実装の共通モジュールへの集約、両層の参照付け替え、parity pin テストの追加が主体。表示文言と i18n キーは各層に残すため影響範囲は限定的。

## Definition of Done

- [ ] 共通純粋モジュールへの集約と、background・dashboard 両層の参照付け替えの実装とテストが完了している。
- [ ] 負の証明を確認している: 片層だけ言語指定または優先順位を変更すると parity テストが落ちることを実証したうえで元へ戻す。
- [ ] 既存の built-in AI 関連テストが緑で、ユーザーに観測される挙動変更がない。
- [ ] `npm run validate` と `npm run build` が成功している。
- [ ] CHANGELOG への記載が必要な場合は更新されている。
- [ ] PBI の完了確認後にアーカイブし、`pbi/00-INDEX.md` を更新している。
