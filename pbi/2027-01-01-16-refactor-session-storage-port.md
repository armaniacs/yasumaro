# PBI: session storage を SessionStoragePort へ全面移行する

## 優先度
- 順位: 16
- テーマ: A1 永続化基盤
- 依存: なし

## ユーザーストーリー
保守担当者として、Service Worker の session storage アクセスを単一の注入可能な port に集約したい。なぜなら、各モジュールが直接 `chrome.storage.session` を触ると失敗時の扱いが分散し、テストも実ブラウザ依存になるから。

## 背景
`chrome.storage.session` の直接参照が 28 ファイル・約 92 箇所に分散する。失敗時は「空を返す」「例外を投げる」「ログだけ残す」が混在し、nav trail では補助機能の書き込み失敗が記録本体を止める事故が起きた。設計は `docs/superpowers/specs/2027-01-01-remaining-candidates-design.md` 3.1 を参照。

## BDD受け入れシナリオ

```gherkin
Scenario: 直接参照が port に置き換わる
  Given src 配下のソースコードを検索する
  When sessionStoragePort.ts 以外で chrome.storage.session の直接参照を探す
  Then 0 件である

Scenario: 補助状態の失敗が主処理を止めない
  Given storage.session が reject する InMemory port を注入する
  When 補助キャッシュを書き込む
  Then 主処理は継続し、既存の警告ログ方針が維持される

Scenario: 重要状態の失敗が観測可能である
  Given 重要状態の書き込みで port が reject する
  When 呼び出し元を実行する
  Then 既存契約どおり reject または明示エラーになる
```

## 受け入れ基準
- [ ] `src/utils/storage/sessionStoragePort.ts` に `SessionStoragePort`、Chrome 実装、InMemory 実装、best-effort helper を追加する
- [ ] 直接参照 28 ファイルを注入可能な port 経由へ移行し、デフォルトは本番 port にする
- [ ] 失敗時に「不在」と「失敗」を区別する既存 API の契約を維持する
- [ ] 直接参照 0 件を検査するテストを追加する
- [ ] 対象モジュールの既存テスト・失敗注入テストが緑

## テスト戦略
- port の単体テスト (get/set/remove、null keys、reject 注入)
- 各移行モジュールの既存テストと失敗注入テスト
- 直接参照を検査する static test

## 見積もり
5 SP

## Definition of Done
- [ ] 実装・テスト完了
- [ ] `npm run validate` / `npm run build` 緑
- [ ] PBI をアーカイブし INDEX/CHANGELOG 更新
