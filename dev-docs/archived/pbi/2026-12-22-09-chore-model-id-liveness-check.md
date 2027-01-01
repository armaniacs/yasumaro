# PBI: AI モデル既定値とドキュメントのモデル名の生存確認 (v6.10.0 リリース前)

## ユーザーストーリー

リリース責任者として、v6.10.0 を出す前に AI モデルの既定値と文書に載るモデル ID が退役していないことを確かめたい。なぜなら、Groq などはモデルを予告なく停止し (2026-08-16 に `llama-3.1-8b-instant` と `llama-3.3-70b-versatile` が停止)、死んだ既定値は新規利用者の接続失敗と問い合わせに直結するため。2026-11-08 の点検から 6 週間が経っており、v6.8.21 利用者には 6.9 系で増えた既定値がすべて初見になる。

## ビジネス価値

- stable 化で利用者が一気に増えるため、初回の AI 接続失敗を防ぐ
- 既定値の世代更新は 6.11 に回し、今回は「死んだ ID がないか」だけに絞って凍結中の変更量を抑える

## BDD受け入れシナリオ

```gherkin
Scenario: 既定モデル ID がすべて生きている
  Given src/utils/storage/defaults.ts の OPENAI_MODEL, GEMINI_MODEL, OPENAI_2_MODEL, OPENAI_OFFICIAL_MODEL
  When 各プロバイダーの現行モデル一覧と退役表 (Groq deprecations) に突き合わせる
  Then 退役済みの ID が 0 件である
  And 突合の日付と参照元が pbi/2026-11-07-backlog-ai-model-review.md に追記される

Scenario: 文書とロケールに死んだ ID が残っていない
  Given docs/ と _locales/ 配下のモデル名の例
  When 退役済み ID を grep する
  Then 該当が 0 件である

Scenario: 死んだ ID が見つかった場合
  Given 既定値または文書に退役済み ID がある
  When 修正方針を決める
  Then 同じ生きた後継 ID を使う fix として直す
  And 挙動を変える既定値の変更はリリース責任者の例外承認を PR に記録する
```

## 受け入れ基準

- [x] 2026-11-07 の四半期チェックリスト 1 と 2 を実施した (3 から 5 は対象外。世代更新は 6.11 に回す)
- [x] `OPENAI_MODEL` / `GEMINI_MODEL` / `OPENAI_2_MODEL` / `OPENAI_OFFICIAL_MODEL` の 4 つが、各社の現行一覧または退役表で生存していることを確認した (取得日付つき、2027-01-01 再確認)
- [x] `docs/FAQ.md`、`docs/SETUP_GUIDE.md`、`public/_locales/` の日英で、退役済み ID (`llama-3.1-8b-instant`、`llama-3.3-70b-versatile`、`groq/compound`、`groq/compound-mini`、`qwen/qwen3.6-27b`、`qwen/qwen3-32b`、`meta-llama/llama-4-scout-17b-16e-instruct` と、今回の退役表に新規に載った ID) が 0 件である
- [x] 結果 (変更なし、または置換内容) を `pbi/2026-11-07-backlog-ai-model-review.md` の「四半期レビュー記録」に日付つきで追記した
- [x] 死んだ ID があった場合は fix として直し、`npm run check-i18n` と `node scripts/check-docs-chars.mjs <変更ファイル>` が exit 0 (2027-01-01 時点で死んだ ID なしのため該当なし)
- [x] 外部ページを取得できず確認できなかった項目は「未確認」と明記し、親 PBI の Go/No-Go で扱う (2027-01-01 は全参照元を取得でき、未確認項目なし)

## テスト戦略

- 本 PBI は確認作業が主で、新規テストは原則追加しない
- grep による退役 ID の不在確認を手順として残す (例: `grep -rn "llama-3.3-70b-versatile" docs _locales src || true`)
- 修正が発生した場合のみ、該当ファイルの既存テストと `npm run validate` を実行する

## 実装者向け注記

- 退役表は https://console.groq.com/docs/deprecations。取得に失敗したら推測せず「未確認」とする
- 公式 OpenAI の `gpt-6-luna` と Gemini の `gemini-3.1-flash-lite` は各社の現行一覧で確認する。この環境から取れない場合は担当者の手元で確認する
- ローカル LLM 用の `llama3` はモデル名が利用者環境依存のため、生存確認の対象外とし、その旨を記録する
- コードフリーズ中のため、既定値を新世代へ上げる変更は 6.11 に回す。後継 ID への置換だけが許可範囲
- grep は 0 件で exit 1 になるため `|| true` を付ける

## 見積もり

1 SP / 副作用: 🟢 (確認と記録が中心。置換が出ても docs と既定値 1 行)。難易度 🟢

## 依存

- 親 PBI: [2026-12-20-02-chore-release-6-10-0-prep.md](2026-12-20-02-chore-release-6-10-0-prep.md) の最終ゲートの前提条件
- 継続運用元: [2026-11-07-backlog-ai-model-review.md](2026-11-07-backlog-ai-model-review.md) (次回の通常レビューは 2027-01)
- 関連 NN: 08 (セキュリティ確認)、15 (ストア掲載情報のモデル名記載の突合)

## 実施結果 (2026-12-22)

| 対象 | 結果 | 参照元 |
|------|------|--------|
| OPENAI_MODEL `openai/gpt-oss-20b` | 生存と判断 (退役履歴になく後継として推奨。現行一覧での明示確認は未実施) | console.groq.com/docs/deprecations |
| GEMINI_MODEL `gemini-3.1-flash-lite` | 生存 (Stable) | aistudio.google.com/docs/models |
| OPENAI_OFFICIAL_MODEL `gpt-6-luna` | 生存 | developers.openai.com/api/docs/models |
| OPENAI_2_MODEL `llama3` | 対象外 (利用者環境依存) | ― |
| docs / public/_locales / src の退役 ID grep | 0 件 | grep -rlE (退役 ID 群) |

修正なし。死んだ ID はなかった。

### 2027-01-01 再確認 (外部ページ取得あり)

| 対象 | 結果 | 参照元 (2027-01-01 取得) |
|------|------|--------|
| OPENAI_MODEL `openai/gpt-oss-20b` | 生存。現行一覧に掲載、退役表に記載なし | https://console.groq.com/docs/models と https://console.groq.com/docs/deprecations |
| GEMINI_MODEL `gemini-3.1-flash-lite` | 生存 (Stable) | https://ai.google.dev/gemini-api/docs/models |
| OPENAI_OFFICIAL_MODEL `gpt-6-luna` | 生存 (Model ID `gpt-6-luna`) | https://developers.openai.com/api/docs/models |
| OPENAI_2_MODEL `llama3` | 対象外 (利用者環境依存) | ― |
| 退役 ID grep (docs / public/_locales / src) | 0 件 | Groq 退役表の全 ID 10 件で `grep -rnE` |

Groq 退役表に 2026-12-22 時点からの新規退役 ID の追加はなかった。死んだ ID なしのため修正なし。未確認項目なし。

## Definition of Done

- [x] 受け入れ基準をすべて満たした
- [x] 四半期レビュー記録に結果が追記されている
- [x] 死んだ ID がある場合は修正 PR がマージされ、`npm run validate` が通っている (死んだ ID なしのため該当なし)
- [x] 親 PBI の最終ゲートに結果 (変更なし、または修正済み) を連絡した ― 2027-01-01 に親 PBI の「リリース前 PBI の完了結果」へ記録

## 優先度 (2027-01-01 再採点)

- 順位: 3 / 21
- RICE スコア: 6.40 (Reach=4 / Impact=2 / Confidence=0.8 / Effort=1)
- 根拠・制約: 結果記録済み、条件項目の確認
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
