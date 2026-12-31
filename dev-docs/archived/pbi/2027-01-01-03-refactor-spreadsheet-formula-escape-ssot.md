# PBI: CSV/TSV の数式無効化ルールを共通ヘルパーに集約する

## 優先度
- 順位: 3
- RICE: 4.00 (R=4, I=1, C=1.0, E=1)
- 根拠: CWE-1236 の先頭文字無効化が 2 箇所に複製されており、将来のトリガー追加で片方だけが漏れるのを防ぐ
- 依存: なし

## ユーザーストーリー
保守担当者として、エクスポート時の表計算ソフト向け数式無効化ルールが一箇所に集約されていてほしい。なぜなら、CSV と TSV で規則が黙ってズレるとセキュリティ修正が片方にしか効かなくなるから。

## 背景
- `src/dashboard/utils/auditLogTsv.ts:18-30` の `escapeTsvField` は `^[=+\-@]` の先頭文字に `'` を付ける処理を持ち、コメントで `exportLogsService.ts` の `escapeCsv` を「Mirrors」と明記している。
- `src/dashboard/exportLogsService.ts:134-149` の `escapeCsv` は `^[=+\-@\t\r]` という別トリガー集合で同じ無効化処理を実装している。
- TSV 側はタブ・改行・引用符を含む場合の引用符付け、CSV 側はカンマ・引用符・改行を含む場合の引用符付けという既存の形式差がある。今回の整理では既存の出力文字列を変えない。
- 現状の差 (CSV は先頭タブ・CR も無効化する) はテストで明示的に固定されており、意図しない統一で挙動を変えない。

## BDD受け入れシナリオ

```gherkin
Scenario: CSV の数式無効化と引用符付けが変わらない
  Given 値が "=SUM(A1)" または先頭タブの文字列である
  When escapeCsv で変換する
  Then 先頭に "'" が付き、カンマ・引用符・改行の引用符付けは従来どおりである

Scenario: TSV の数式無効化と引用符付けが変わらない
  Given 値が "=cmd" やタブを含む文字列である
  When toTsvString でシリアライズする
  Then 先頭の数式トリガーだけが "'" で無効化され、タブを含む値は従来どおり引用符で囲まれる

Scenario: 共通ヘルパーが形式ごとのトリガーを所有する
  Given 共通ヘルパーを直接呼ぶ
  When csv / tsv の形式別に先頭タブ・CR・数式トリガーを渡す
  Then 形式ごとの既存仕様が同じ結果で固定される
```

## 受け入れ基準
- [x] 数式無効化のトリガー定義と先頭 `'` 付与を新しい共通ヘルパー (例: `src/dashboard/utils/spreadsheetField.ts`) に集約する
- [x] `escapeTsvField` と `escapeCsv` は共通ヘルパーを呼び、引用符付けの形式差と既存出力は変えない
- [x] `auditLogTsv.test.ts` と `exportLogsService.test.ts` の既存出力 pin がそのまま緑
- [x] 共通ヘルパー自体の回帰テストを追加し、CSV と TSV のトリガー差を固定する
- [x] `npm run type-check`、`npm run lint` が緑

## テスト戦略
- 既存の `escapeCsv` / `toTsvString` の入出力テストを parity pin として維持する
- 新ヘルパーのテストで `=`, `+`, `-`, `@`, `\t`, `\r` と通常文字・空文字を形式別に確認する

## 見積もり
1 SP / 副作用: なし (既存の出力文字列を維持)

## Definition of Done
- [x] 共通ヘルパーとテストが追加され、対象テストが緑
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に変更を追記
