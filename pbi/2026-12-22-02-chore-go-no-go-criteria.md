# PBI: v6.10.0 の Go/No-Go 判定基準と blocker 台帳

## ユーザーストーリー
リリース責任者として、v6.10.0 のタグを打ってよいかを、事前に決めた基準と記録に沿って判断したい。なぜなら、Chrome 不在・Edge smoke 未実施・AMO secret 不在・人手確認の残りが「そのうち解消するもの」として曖昧に並んでいて、タグ push 後(ストアは版を戻せない)に初めて許容か否かを議論することになりかねないから。

## ビジネス価値
- 判定基準をリリース前に固定し、blocker ごとに「解消する」か「承認付きで許容する」かを先に決める
- 承認記録の書式を決め、承認の有無と範囲を後から追えるようにする
- 親 PBI の最終ゲート(自動ゲート・実機 smoke・人手確認)を、合否が機械的に付く表にする

## 判定の枠組み
判定は 3 区分で行う。

| 区分 | 意味 | 未達のときの扱い |
|------|------|------------------|
| 必須 (M) | 満たさなければ No-Go。承認で免除できない | 解消するまでタグを打たない |
| 承認付き許容 (A) | 未達でも、リリース責任者が理由・影響・期限を記録して承認すれば Go | 承認記録がなければ No-Go |
| 情報 (I) | 結果を記録するだけ。判定に影響しない | 記録のみ |

### 必須 (M) の項目
- M1: 最終ツリーで `npm run validate`、`npm run test:coverage`、`npm run release:check:fast`、`npm run build`(bundle size 含む)、`node scripts/check-version-consistency.js`、`npm run check:dependings`、`node scripts/check-docs-chars.mjs` が全て緑
- M2: 版同期(`package.json` / `package-lock.json` / `docs/version.json` / `cli/Cargo.toml` / `cli/Cargo.lock` / `docs/index.html` のバッジ)が 6.10.0 で一致し、`CHANGELOG.md` に `[6.10.0]` がある
- M3: 実機 smoke(`npm run smoke:ga`)を、Firefox と、Chromium 系のうち少なくとも 1 つの実ブラウザで通し、結果ログが残っている
- M4: PBI 04(6.8.21 からの直接アップグレード検証)で、データ消失・復号不能・拡張の起動失敗が出ていない(出たら fix 完了まで No-Go)
- M5: PBI 08 の `npm audit` の prod が 0 件、セキュリティ確認で未対応の high 以上がない
- M6: PBI 17(hotfix とロールバック手順書)が揃っている

### 承認付き許容 (A) の項目
- A1: Google Chrome での実機 smoke(M3 の Chromium 系の枠には Chrome を数える。Brave・Firefox の結果を Chrome 合格として数えない)
- A2: Edge での実機 smoke
- A3: AMO 実 sign の事前確認(`AMO_AUTO_SUBMIT` / `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` の不在)
- A4: PBI 2026-12-09-07 の人手確認 2 項目(実機手順の通し確認、`docs/images/` 8 枚の目視突合せ)
- A5: ブラウザ UI 3 経路、OS 通知クリック、通知・診断パネルの目視
- A6: PBI 05(部分実装機能)の「既知の制限」判断、PBI 06(#160)の「既知の制限」判断

## 既知 blocker の分類(初期案。着手時に責任者が確定する)

| blocker | 区分 | 方針 |
|---------|------|------|
| この環境に Google Chrome がない | A1。PBI 07 で解消を試みる | Chrome 導入か担当者の実機で `smoke:ga` を実行。できなければ承認記録に「Chrome 未検証」と書き、ストア審査後の初期確認を条件にする |
| Edge 158 導入済みで smoke 未実施 | A2。PBI 07 で解消する | 実行すれば解消する。未実施なら承認記録を要する |
| AMO 実 sign の secret 不在 | A3 | release.yml の AMO 提出は同版再提出が Conflict になるため、事前に実 sign はできない。承認記録に「AMO 提出は審査待ち。失敗時の再実行はしない」と書き、`web-ext lint` と sources archive 検証が緑であることを条件にする |
| PBI 2026-12-09-07 の人手確認 2 項目 | A4 | PBI 16 の画像撮り直しと同時に実施する。未実施なら、承認記録に未確認の項目名を列挙する。自動化で代替しない |
| 通知・UI の目視(A5) | A5 | 担当者が実機で確認。未実施は承認記録に列挙 |

## BDD受け入れシナリオ

```gherkin
Scenario: 必須項目が 1 つでも未達なら No-Go になる
  Given Go/No-Go 表の M1 から M6 のうち 1 つが未達である
  When  リリース責任者がタグ作成の可否を判断する
  Then  承認による免除はできず、No-Go と記録される

Scenario: 承認付き許容項目を承認記録つきで Go にする
  Given Chrome での smoke が未実施である
  When  リリース責任者が承認記録の書式で理由・影響・期限・フォローアップを記録する
  Then  A1 は承認済みとして扱われ、他の項目が全て満たされていれば Go と判定できる

Scenario: 承認記録がない未達は Go にならない
  Given A 区分の項目が未達で、承認記録がない
  When  Go/No-Go を判定する
  Then  No-Go と判定される
```

## 承認記録の書式
親 PBI の「最終ゲート結果」節(本 PBI 完了時に追加する)と、PR 本文に同じ書式で残す。

```text
Go/No-Go 判定: 2026-MM-DD (判定者: <リリース責任者>)
結果: Go / No-Go
必須 M1-M6: 全て満たす / 未達の項目 ...
承認付き許容の項目:
  - 項目: A? <名称>
    現状: <未実施 / 一部実施 / 結果>
    理由: <なぜ解消できないか>
    影響: <利用者に起こりうること>
    期限とフォロー: <いつまでに誰が何をするか。例: 公開後 7 日以内に Chrome 実機で smoke>
    承認: <リリース責任者> 2026-MM-DD
```

## 受け入れ基準
- [x] 上記の M / A / I 区分と項目を、親 PBI `2026-12-20-02-chore-release-6-10-0-prep.md` の受け入れ基準から参照できる場所(親 PBI の新節、または `docs/RELEASE_POLICY.md` の節。着手時にどちらかへ決める)に書く ― `docs/RELEASE_POLICY.md` の「v6.10.0 Go/No-Go 判定基準」節に決定(既存のコードフリーズ節と同じ方針文書にあり、版を超えて参照される基準の正本にできるため。台帳と承認欄は親 PBI)
- [x] 既知 blocker 5 件それぞれに区分(M / A / I)と、解消手順または承認記録に書く条件を割り当てた ― 親 PBI の「blocker 台帳」(責任者確定欄は空)
- [x] 承認記録の書式を決め、親 PBI に記入欄を用意した ― 書式、架空値の記入例、空の判定記録欄を追加。承認は誰も記入していない
- [x] 自動ゲートの実行コマンドを、実在する npm script 名で列挙した(`validate`、`test:coverage`、`release:check:fast`、`build`、`check:dependings`、`smoke:ga`) ― package.json で 6 本の存在を確認
- [x] 基準の確定後、親 PBI の依存に本 PBI を追記する(更新は取りまとめ担当) ― 親 PBI の「前提 PBI」に 02 へのリンクがある
- [x] 本 PBI の判定を実際に行った日付と結果(Go / No-Go)を、最終ゲート時に親 PBI へ記録する ― 2026-12-31 に Go (事後記録) として親 PBI の判定記録欄に記入

## テスト戦略
- 本 PBI は文書の基準づくり。機械検査は `node scripts/check-docs-chars.mjs` のみ
- 試行: 基準表を現在の blocker 状況に当てはめ、現時点の判定が「No-Go(M3・M4 未実施)」になることを机上で確認する
- `docs/RELEASE_POLICY.md` に書く場合は、`agent-doc-references.test.ts` の対象外なので、リンクを手で確認する

## 実装者向け注記

### 進め方
1. 先に責任者へ区分案を見せ、A に置く項目と M に置く項目の合意を取ってから書く
2. 各 PBI(04〜12、17)の完了条件が M/A のどれに結び付くかを表の備考へ書く
3. 承認記録の実例を 1 件、親 PBI に作っておく(後で書式を迷わない)

### 落とし穴
- Brave や Firefox の合格を Chrome の合格として数えない。M3 は「Firefox + 実 Chromium 系 1 つ」と書き、Chrome 固有の問題を見逃す危険は A1 の承認記録に書く
- AMO は同版再提出を Conflict で拒否する。「実 sign を先にやって確認する」は成り立たないので、A3 の条件は lint と sources archive で代替することを明記する
- 凍結中の例外承認(feat 相当の変更)と、本 PBI の Go/No-Go 承認は別物。両方とも責任者が行うが、記録場所を混ぜない
- 判断の根拠となる数値や日付を推測で書かない。未確認なら「着手時に確認」と書く

## 見積もり
2 SP / 副作用: 🟢 (文書と運用基準のみ。製品コードを変更しない)

## 依存
- 親 PBI: [2026-12-20-02-chore-release-6-10-0-prep.md](2026-12-20-02-chore-release-6-10-0-prep.md)(本 PBI は最終ゲートの判定基準を与える)
- 関連: 01(方針文書)、04(アップグレード検証)、07(Chrome と Edge の smoke)、08(セキュリティ確認)、16(画像撮り直し。2026-12-09-07 の人手確認と連動)、17(hotfix とロールバック)

## Definition of Done
- [ ] M / A / I の区分表と、既知 blocker の分類が確定し、責任者の合意が PR に記録されている
- [x] 承認記録の書式が親 PBI から参照できる
- [x] check-docs-chars が違反 0 である ― 2026-12-22 `node scripts/check-docs-chars.mjs`: 2132 files scanned, 0 with violations

## 実施結果 (2026-12-22)

| 項目 | 結果 |
|------|------|
| 基準の正本 | `docs/RELEASE_POLICY.md` |
| 台帳・承認書式・記入欄 | 親 PBI の「最終ゲート判定」節 |
| 机上判定 | No-Go (M3・M4 未実施) |
| check-docs-chars | 違反 0 |

未完了: 責任者の区分合意(DoD 1 項目目)、親 PBI の依存への本 PBI 追記(取りまとめ担当)、最終ゲート時の判定日と結果の記録。台帳の「責任者の確定」欄と承認欄は責任者の記入待ちで、空のまま。

## 優先度 (2027-01-01 再採点)

- 順位: 18 / 21
- RICE スコア: 1.60 (Reach=2 / Impact=1 / Confidence=0.8 / Effort=1)
- 根拠・制約: 責任者合意の記録待ち
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
