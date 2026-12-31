# PBI: 未使用の recordingValidator.isValidFetchUrl を削除し URL 検証を ssrfGuard に一本化する

## 優先度
- 順位: 2
- RICE: 4.00 (R=4, I=1, C=1.0, E=1)
- 根拠: 本番呼び出しのない URL 検証の重複実装を削除し、SSRF 判定の単一所有者 (ssrfGuard) に寄せる
- 依存: なし

## ユーザーストーリー
保守担当者として、SSRF 用の URL 検証ルールが一箇所だけになってほしい。なぜなら、使われない複製が残ると、将来の修正で片方だけが更新されるドリフトを生むから。

## 背景
- `src/background/recording/recordingValidator.ts:72-96` の `isValidFetchUrl` は HTTP(S)・localhost・private IP・`.local` / `.internal` を判定するが、本番コードからの呼び出しが 0 件である (参照はテストのみ)。
- 同等の URL 検査は `src/utils/ssrfGuard.ts:183` の `validateUrl` と `normalizeHostname` / `isLocalhostHostname` にあり、ルールも完全一致ではない (例: `.local` / `.internal` の扱い)。
- `truncateForRecording` と `truncateContentSize` は本番利用があるため残す。ヘッダーコメントの「URL validation (SSRF protection)」も削除後の実態に合わせる。

## BDD受け入れシナリオ

```gherkin
Scenario: 未使用の URL 検証 API が消える
  Given ソースコードを検索する
  When recordingValidator の isValidFetchUrl とそのテスト参照を探す
  Then 本番コード・テストともに参照が 0 件で、記録パイプラインの型検査が通る

Scenario: 記録の切り詰めは従来どおり
  Given 64KB を超えるコンテンツがある
  When truncateForRecording / truncateContentSize を実行する
  Then 出力バイト数・truncated フラグ・元サイズは変更前と一致する

Scenario: SSRF 判定の既存テストは維持される
  Given ssrfGuard の URL 検証テスト群がある
  When 対象テストを実行する
  Then 既存の validateUrl の受け入れ挙動は変わらない
```

## 受け入れ基準
- [x] `recordingValidator.ts` から `isValidFetchUrl` と不要になった import (`isPrivateIpAddress`, `normalizeHostname`) を削除する
- [x] `recordingValidator.ts` のヘッダーコメントを切り詰め責務だけに直す
- [x] `recordingPipeline-impl.test.ts` / `recordingPipeline-coverage.test.ts` の dead API 参照・テストを取り除く
- [x] `truncateForRecording` と `truncateContentSize` の既存テストは変更せず緑のまま
- [x] `src/` 内に `isValidFetchUrl` 参照が 0 件 (アーカイブ文書は対象外)
- [x] `npm run type-check`、`npm run lint` が緑

## テスト戦略
- 削除後に `rg "isValidFetchUrl" src` が 0 件であることを確認する
- `recordingPipeline-impl.test.ts`、`recordingPipeline-coverage.test.ts`、`truncateContentStep.test.ts`、`ssrfGuard` テストを実行する
- 型検査で未使用 import と参照切れを検出する

## 見積もり
1 SP / 副作用: なし (本番呼び出しのないコードの削除)

## Definition of Done
- [x] 削除とテスト更新が完了し、対象テストが緑
- [x] `npm run validate`、`npm run build` が緑
- [x] CHANGELOG の `[Unreleased]` に変更を追記
