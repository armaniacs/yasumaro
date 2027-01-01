# PBI: support/6.8 の EOL 告知

## ユーザーストーリー
6.8 系を使い続けている利用者として、6.8 のサポートがいつまでで、どの版へ上げればよいかを知りたい。なぜなら、6.8.21 が最終版のまま案内なしに更新が止まると、セキュリティ修正を受けられないことに気付けず、また 6.10 へ上げたときの変更点も分からないから。

## ビジネス価値
- support/6.8 の最終版と EOL 日を、利用者が見つける場所(GitHub Release、README)に明記する
- 6.8 へ hotfix を出す条件を決め、EOL 後のセキュリティ報告への対応を迷わないようにする
- 6.10 への移行案内(PBI 14 の移行ガイド)へ誘導する

## 前提
- 最終の 6.8 版は `v6.8.21`(2026-09-14)。ブランチは `support/6.8`(ローカルと origin に存在することを確認済み)
- EOL 日は PBI 01 で確定する(案: v6.10.0 の公開日から 30 日後)。確定前に告知しない
- 告知はリリース後に行う作業(着手順は親 PBI の後)。ただし文面の下書きと条件の決定はリリース前に済ませる
- 本 PBI は告知のみ。support/6.8 へのコード変更は含まない

## BDD受け入れシナリオ

```gherkin
Scenario: 6.8 系の利用者が EOL を知る
  Given v6.10.0 が公開された
  When  利用者が README または GitHub Release を開く
  Then  6.8 系の最終版 v6.8.21 と EOL 日、移行先 v6.10.x が書かれている
  And   移行ガイドへのリンクがある

Scenario: EOL 後のセキュリティ報告の扱いが決まっている
  Given support/6.8 が EOL になっている
  When  6.8 系に影響する深刻な脆弱性が報告される
  Then  hotfix を出す条件(重大度、6.10 に上げられない事情の有無)に従い、リリース責任者が個別に判断する
  And   判断は SECURITY.md の表と矛盾しない

Scenario: EOL 日前は 6.8 を対応対象として扱う
  Given EOL 日の前である
  When  6.8 系に影響するセキュリティ修正が必要になる
  Then  support/6.8 から v6.8.22 以降を出せる
```

## 受け入れ基準
- [ ] 告知の場所を決め実施する: (a) GitHub Release v6.10.0 本文の冒頭近くに「6.8 系の EOL」節を置く、(b) 専用 issue を立てて固定する、のどちらか、または両方。選択理由を記録する
- [ ] `README.md` の日本語(「安心して使うために」節付近)と英語(Using It With Confidence 節付近)のどちらにも、EOL 日と最終版の案内を 1〜2 文で追記する。追記位置は着手時に README を読んで決める
- [ ] `SECURITY.md` の Supported Versions の EOL 日(PBI 01)と告知の日付が一致している
- [x] 6.8 への hotfix を出す条件を書く (責任者が案どおりに確定。下の「6.8 への hotfix の条件」)。案: EOL 日前は重大度を問わず修正。EOL 後は、悪用可能な深刻度の高い脆弱性で、かつ 6.10 へ上げられない合理的な事情があるときのみ、責任者が判断する。着手時に責任者が確定する
- [ ] 告知から PBI 14 の移行ガイド(日英)へリンクが張られている(PBI 14 が未完なら、リンク先の URL を先に決める)
- [ ] 告知文書は文字種検査(`node scripts/check-docs-chars.mjs`)が違反 0。README と SECURITY を変更した場合に実行する
- [ ] EOL 日が来たら `support/6.8` の扱い(ブランチを残す、保護する、アーカイブ名にする等)を決めて記録する。ブランチ削除は行わない

## 下書きと決定事項 (2026-12-24・リリース前に用意。告知はリリース後)

### 決定事項 (リリース責任者)
- EOL 日: v6.10.0 の公開日の 30 日後。絶対日付は公開後に確定する。確定までは `<EOL_DATE: v6.10.0 公開日の 30 日後>` を使う
- 告知の場所: GitHub Release v6.10.0 本文の冒頭近くの「6.8 系の EOL」節と、README 日英の両方。理由: 6.8 系の利用者が更新確認で必ず開くのが Release 本文で、恒久的に見つかる場所が README のため。専用 issue (固定) は、告知後に問い合わせが多い場合に追加する
- 移行先の案内: docs/MIGRATION_GUIDE.md (日英。PBI 14 が内容を更新する。URL は https://github.com/armaniacs/yasumaro/blob/main/docs/MIGRATION_GUIDE.md を仮置きし、PBI 14 で確定する)

### GitHub Release v6.10.0 本文の「6.8 系の EOL」節 (下書き)

```markdown
## 6.8 系の EOL

6.8 系 (最終版 v6.8.21) のサポートは <EOL_DATE: v6.10.0 公開日の 30 日後> までです。それ以降はセキュリティ修正を含め更新しません (悪用可能な重大な脆弱性で、6.10 へ上げられない事情がある場合のみ個別に判断します)。

- 移行先: v6.10.x。移行の手順と注意点は [移行ガイド](https://github.com/armaniacs/yasumaro/blob/main/docs/MIGRATION_GUIDE.md) を参照してください
- 6.8.21 から上げると、プライバシー同意の版が変わっているため、再同意するまで記録が再開されません
- 旧データベースの自動移行は 6.9.88 で終了しています。6.8 から直接上げる場合は移行ガイドを先に読んでください
- ストアの拡張機能は自動で更新されます。crx を手動で入れている場合は、このリリースに添付の `yasumaro-6.10.0-chrome.crx` を入れ直してください
```

Release の英語節は PBI 13 のリリースノートの文面に合わせて同内容を併記する。

### README の追記 (下書き。日付が決まるまで README は変更しない)

- 日本語 (「安心して使うために」節付近): 「6.8 系 (最終版 v6.8.21) のサポートは <EOL_DATE: v6.10.0 公開日の 30 日後> までです。v6.10.x へ更新してください。手順は [移行ガイド](docs/MIGRATION_GUIDE.md) を参照してください。」
- 英語 (Using It With Confidence 節付近): "Support for the 6.8 line (last release v6.8.21) ends on <EOL_DATE: 30 days after the v6.10.0 release>. Please update to v6.10.x; see the [Migration Guide](docs/MIGRATION_GUIDE.md)."

### 6.8 への hotfix の条件
- EOL 日の前: 重大度を問わず、修正が必要なら support/6.8 から v6.8.22 以降を出す
- EOL 日の後: 悪用可能な深刻度の高い脆弱性で、かつ 6.10 へ上げることが合理的でない事情があるときのみ。リリース責任者が個別に判断する。それ以外は 6.10 へ上げる案内で対応する

### SECURITY.md との整合確認 (2026-12-24)
- Supported Versions の表に 6.8.x は「EOL 日 (v6.10.0 リリースの 30 日後) まで」とあり、日付は `<EOL_DATE: fill in YYYY-MM-DD at release>` のプレースホルダである。上の決定と矛盾しない。hotfix 条件 (EOL 後は個別判断) は表と矛盾しない
- 日付を発明して SECURITY.md を書き換えていない。公開日が決まったら SECURITY、README 日英、GitHub Release の 4 か所を同じ `YYYY-MM-DD` へ同時に置換し、`grep` で一致を確認する
- プレースホルダの表記が SECURITY.md (`<EOL_DATE: fill in YYYY-MM-DD at release>`) と本 PBI (`<EOL_DATE: v6.10.0 公開日の 30 日後>`) で異なる。置換漏れの検索は `EOL_DATE` で行う

### EOL 後の support/6.8 の扱い (提案)
- ブランチは削除せず残す。ローカルと origin に存在することを確認済み (`support/6.8`)
- GitHub のブランチ保護で force push と削除を禁止し、新規 push は責任者のみに絞る
- README と SECURITY の表現は、EOL 日の当日に過去形 (「サポートは終了しました」) へ直すか確認する
- hotfix が必要になった場合のみ、責任者が個別に push する

### 未了事項
- 告知の実施 (GitHub Release、README、必要なら固定 issue) は v6.10.0 公開後。EOL 日の確定も公開後
- 移行ガイドの最終 URL と内容は PBI 14 に依存
- ブランチ保護の設定はリポジトリ管理者の操作が必要で、本作業では行っていない

## テスト戦略
- 文字種: `node scripts/check-docs-chars.mjs`
- リンク: README、SECURITY の相対リンクは `agent-doc-references.test.ts` の対象外(対象は AGENTS.md ほか)。変更後に手で開いて確認する
- 日付の整合: EOL 日の文字列が、SECURITY、README、GitHub Release、issue のすべてで同一であることを `grep` で確認する

## 実装者向け注記

### 進め方
1. PBI 01 で EOL 日が決まったら、そのまま採用する。ここで別の日付を決めない
2. v6.10.0 の GitHub Release 本文の下書きに EOL 節を入れる(PBI 13 のリリースノートと同じ文面にそろえる)
3. リリース公開後に README を更新して、告知用の issue を立てる(必要なら)
4. EOL 日の当日に、SECURITY.md と README の「EOL まで対応」の表現を過去形に直す必要があるかを確認する

### 落とし穴
- 「6.8 は未サポート」と書くだけでは、旧 DB の自動移行終了(6.9.88)の影響を読み手が知らないまま上げてしまう。移行ガイドへ必ず誘導する
- 凍結中は文書変更のみ許可。告知は文書で完結させる。support/6.8 へ push しない
- ストアの 6.8 系の旧版は取り下げられない(新版が上書きする)。手動 crx 利用者は更新が自動で来ない可能性があるため、GitHub Release の添付(`yasumaro-6.10.0-chrome.crx`)への案内を含める
- 経緯や issue 番号は README や SECURITY に書かない。PBI 本文にだけ書く

## 見積もり
1 SP / 副作用: 🟢 (文書と告知のみ。製品コードを変更しない)

## 依存
- 親 PBI: [2026-12-20-02-chore-release-6-10-0-prep.md](2026-12-20-02-chore-release-6-10-0-prep.md)(リリース後に実施)
- 関連: 01(EOL 日の確定)、13(リリースノート)、14(移行ガイド)、18(リリース後作業)

## Definition of Done
- [ ] GitHub Release または issue と、README の日英に EOL 告知が載っている
- [ ] hotfix 条件が文書化され、SECURITY.md の表と矛盾しない
- [ ] EOL 日が全ての告知で一致し、check-docs-chars が違反 0 である

## 優先度 (2027-01-01 再採点)

- 順位: 10 / 21
- RICE スコア: 3.20 (Reach=4 / Impact=2 / Confidence=0.8 / Effort=2)
- 根拠・制約: 01 に依存
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
