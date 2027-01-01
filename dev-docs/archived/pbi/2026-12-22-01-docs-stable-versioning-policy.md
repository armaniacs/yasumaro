# PBI: v6.10 を stable にするためのバージョニングポリシー更新

## ユーザーストーリー
コントリビューターとリリース担当者として、v6.10 を新しい stable ラインとする運用を、方針文書のどこを読んでも同じ内容で確認したい。なぜなら、RELEASE_POLICY は「stable は 6.8、main は次期開発ライン」、CONTRIBUTING は「main は現在の偶数安定系列でバグ修正のみ」と書いていて食い違っており、v6.10.0 のタグ後にどのブランチへ何を入れてよいか判断できなくなるから。

## ビジネス価値
- v6.10.0 リリース後のブランチ運用(support/6.10、main の 6.11 系、support/6.8 の EOL)を、リリース前に文書として確定する
- SECURITY.md の Supported Versions が「6.x 対応」だけで、どの版にセキュリティ修正を出すのか読めない状態を解消する
- 親 PBI の最終ゲートと、リリース後作業 PBI 18 が参照する正本を 1 か所にそろえる

## 決定事項(本 PBI で文書へ反映する)
- v6.10 を新しい stable とし、`support/6.10` を v6.10.0 のタグ commit から切る。6.10.x のバグ修正は `support/6.10` から `v6.10.x` タグでリリースする
- `main` は 6.11 系の開発ラインに戻す(奇数マイナー=新機能、偶数マイナー=バグ修正のみの既存ルールは維持する)
- `support/6.8` は EOL にする。EOL 日は v6.10.0 の公開日から 30 日後とする(リリース責任者が 2026-12-22 に採用を決定。公開日が確定した時点で絶対日付を計算して記録する)

## 現状の食い違い(2026-12-22 時点で確認済み)
- `docs/RELEASE_POLICY.md` 9〜11 行目: 「`v6.8` は stable ライン」「`main` は次期開発ライン。リリース時は `v6.9.0` のように奇数マイナー」「stable は `v6.8.21`、main 系列の最新は `v6.9.88`」
- `CONTRIBUTING.md` 476 行目、480 行目、487 行目(日本語)と 993 行目、997 行目、1004 行目(英語): `main` を「現在の偶数安定系列。バグ修正のみ」とし、「新機能は feature/ で開発して main へマージ」とも書いている。同じ節の中で矛盾している
- `SECURITY.md` 37〜42 行目 Supported Versions: `6.x` 対応、`< 6.0` 非対応のみ
- `AGENTS.md` Release 節: コードフリーズの 1 項目だけで、ブランチと stable の記述はない。凍結解除は PBI 18 で行うため、本 PBI では触るべき箇所の有無だけ確認する
- `.github/workflows/ci.yml` は push / pull_request とも `branches: [main]` のみ。`support/6.10` 宛て PR には CI が走らない(この項目は PR #296 で解消済み。下の「実施結果」を参照)。`.github/workflows/release.yml` の record-metrics ジョブは `origin/main` へ push する(support ブランチのタグでも main に記録する挙動)

## BDD受け入れシナリオ

```gherkin
Scenario: 方針文書のどこを読んでも stable ラインが同じである
  Given v6.10 を新 stable とする決定がある
  When  docs/RELEASE_POLICY.md、CONTRIBUTING.md の日英、SECURITY.md を読む
  Then  stable は 6.10(support/6.10)、main は 6.11 系の開発ラインと書かれている
  And   「main は現在の偶数安定系列」という記述が残っていない

Scenario: 6.10.x のセキュリティ修正の出し先が分かる
  Given SECURITY.md の Supported Versions を開く
  When  対応状況の表を読む
  Then  6.10.x は対応、6.8.x は EOL 日まで対応、6.9.x 以前と 6.8 より前は対象外と読める
  And   EOL 日が絶対日付で書かれている

Scenario: 文書の機械検査が通る
  Given 方針文書の更新が済んでいる
  When  node scripts/check-docs-chars.mjs と agent-doc-references.test.ts を実行する
  Then  どちらも違反 0 / 失敗 0 になる
```

## 受け入れ基準
- [x] `docs/RELEASE_POLICY.md` の「v6 系バージョニングポリシー」節(9〜11 行目)を、stable=6.10(`support/6.10`)、main=6.11 系開発、support/6.8=EOL に書き換える。ただしリリース前の現状と区別するため、「v6.10.0 のタグ後に有効」と明記するか、PBI 18 の実行時に反映する範囲を分けて書く(着手時に確認し、どちらかに決めて記録する)
- [x] `docs/RELEASE_POLICY.md` に support ブランチの運用を追記する: 切る時点(v6.10.0 のタグ commit)、入れてよい変更(バグ修正・セキュリティ修正のみ)、main からの cherry-pick の向き、`v6.10.x` タグの打ち方
- [x] `CONTRIBUTING.md` の日本語(476〜487 行目付近)と英語(993〜1004 行目付近)で、`main` の説明を「次期開発ライン(6.11 系)」に直し、`support/6.10` の行を追加する。日英の記述を一致させる
- [x] `SECURITY.md` の Supported Versions を、6.10.x 対応、6.8.x は EOL 日まで、それ以前は対象外の表にする。EOL 日を絶対日付で書く(EOL 日は 2027-01-30 で記録)
- [x] `AGENTS.md` の Release 節は、コードフリーズ項目の文言が方針と矛盾しないことを確認する(凍結解除そのものは PBI 18)
- [x] CI が `support/6.10` 宛て PR で動くよう、`ci.yml` の `branches` に `support/**` を足すかを判断して記録する(足すなら本 PBI ではなく CI 変更として親の承認を PR に残す。足さないなら理由を残す)。判断: PR #296 で `branches: [main, 'support/**']` が導入済みのため、本 PBI での CI 変更は不要
- [x] 本 PBI の編集後に `node scripts/check-docs-chars.mjs` が違反 0、`npx vitest run src/__tests__/agent-doc-references.test.ts` が成功する

## テスト戦略
- 文字種: `node scripts/check-docs-chars.mjs`(`--list` で該当箇所を確認できる)。`―` は U+2015 を使い、U+2014 は使わない
- 参照の実在: `src/__tests__/agent-doc-references.test.ts` は検査対象が `AGENTS.md`(と存在する場合のローカル文書、`.agents/skills` 配下)のみ。`RELEASE_POLICY.md`、`CONTRIBUTING.md`、`SECURITY.md` の相対リンクは自動検査されないため、変更後に手で開いて確認する。AGENTS.md に新しい `docs/` や `pbi/` のパスを書くなら実在を確認する
- 横断検査: `npm run validate` を最後に 1 回実行する
- 整合の確認: `grep -n "偶数安定\|even stable" CONTRIBUTING.md` が 0 件になること

## 実装者向け注記

### 進め方
1. RELEASE_POLICY を正本として先に書き換え、CONTRIBUTING と SECURITY を正本へ寄せる
2. 偶数マイナー=バグ修正のみ、の既存ルールは変えない。6.10 が stable、6.11 が新機能という並びで既存ルールと整合する
3. v6.10.0 のタグ前に「現在形」で書くと嘘になる箇所がある。文言は「v6.10.0 のリリース後」と時点を明示するか、PBI 18 で実行する手順として書く
4. 文書には経緯や issue 参照を書かない(最新仕様のスナップショットだけ)。経緯はこの PBI 本文に残す

### 落とし穴
- CONTRIBUTING は日英で行数が離れている。片方だけ直して食い違いを再発させない
- SECURITY.md は英語文書。表の ✅ 記号はそのまま使われているので、Shift-JIS 外の記号を追加しない(`:white_check_mark:` の形式を踏襲する)
- コードフリーズ中の変更は docs の範囲に収める。ブランチ作成そのもの(`support/6.10`)は PBI 18 の作業
- release.yml の record-metrics は常に main へ記録する。support ブランチのタグでの挙動は PBI 17 / 18 で確認する

## 見積もり
2 SP / 副作用: 🟢 (文書のみ。製品コードを変更しない。CI 設定を変える場合のみ別途承認)

## 依存
- 親 PBI: [2026-12-20-02-chore-release-6-10-0-prep.md](2026-12-20-02-chore-release-6-10-0-prep.md)(本 PBI は最終ゲートの前提条件)
- 関連: 02(Go/No-Go 基準)、03(support/6.8 EOL 告知。EOL 日を本 PBI で確定してから告知する)、17(hotfix 手順書)、18(リリース後作業)

## 実施結果 (2026-12-22)

| 項目 | 結果 |
|------|------|
| RELEASE_POLICY 書き換え + support 運用節 | 完了。冒頭に「v6.10.0 のタグ後に有効」と明記する方式を採用(現状は 6.8 stable と併記) |
| CONTRIBUTING 日英 | 完了。main=次期開発ライン、support/6.10 行を追加。日英一致 |
| SECURITY.md | 完了。6.10.x 対応、6.8.x は EOL 日まで、他は対象外。EOL 日は 2027-01-30 で確定 |
| AGENTS.md | 変更不要。コードフリーズ項目は方針と矛盾しない |
| check-docs-chars | 違反 0 (2169 files、2027-01-01 再実行) |
| agent-doc-references.test.ts | PASS (16) FAIL (0) (2027-01-01 再実行) |
| grep 偶数安定 / even stable (CONTRIBUTING) | 0 件 |
| EOL 日の確定 | 完了。v6.10.0 の公開日 2026-12-31 の 30 日後は 2027-01-30。SECURITY.md と RELEASE_POLICY.md のプレースホルダーを絶対日付 2027-01-30 に置換 |
| CI の判断 | 決着済み。PR #296 (8988083ac) で `ci.yml` の push / pull_request とも `branches: [main, 'support/**']` に更新済み。本 PBI でのワークフロー変更は不要 |
| npm run validate | 成功 (exit 0、2027-01-01)。Test Files 1436 passed / 1 skipped、Tests 20158 passed / 17 skipped |

EOL 日の決定(リリース責任者が 2026-12-22 に承認): support/6.8 の EOL は v6.10.0 の公開日から 30 日後。v6.10.0 は 2026-12-31 に公開されたため、EOL 日は 2027-01-30 に確定した。RELEASE_POLICY.md と SECURITY.md に絶対日付 2027-01-30 で記録した。

CI の判断: `.github/workflows/ci.yml` は 2026-12-22 時点では `branches: [main]` のみだったが、その後 PR #296 (8988083ac) で `branches: [main, 'support/**']` が導入された。`support/6.10` 宛て PR でも CI が動くため、本 PBI で CI を変更する必要はない。

## Definition of Done
- [x] RELEASE_POLICY、CONTRIBUTING 日英、SECURITY の 3 文書で stable=6.10、main=6.11 系、support/6.8=EOL が一致している
- [x] EOL 日が絶対日付で記録され、PBI 03 から参照できる(2027-01-30 を SECURITY.md と RELEASE_POLICY.md に記録)
- [x] check-docs-chars と agent-doc-references の検査が通り、`npm run validate` が緑である(2027-01-01: check-docs-chars 違反 0、agent-doc-references PASS (16) FAIL (0)、npm run validate exit 0)
- [x] `pbi/00-INDEX.md` が更新されている(索引の更新は取りまとめ担当が行う) ― 2027-01-01 に Wave1 メタ同期 PR で更新

## 優先度 (2027-01-01 再採点)

- 順位: 4 / 21
- RICE スコア: 6.00 (Reach=3 / Impact=2 / Confidence=1.0 / Effort=1)
- 根拠・制約: EOL 日付・CI 方針の確定
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
