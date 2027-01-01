# hotfix とロールバックの手順書

v6.10.x の公開後に重大な不具合が見つかったときの、止め方と出し直し方。成果物の検証は [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md)、ブランチとサポート方針は [RELEASE_POLICY.md](RELEASE_POLICY.md)、リリースフロー全般は [CONTRIBUTING.md](../CONTRIBUTING.md) を参照する。

## 1. ロールバックの定義

- 3 ストア (Chrome Web Store、Edge Add-ons、Firefox Add-ons) は、公開済みの版を戻せない。ロールバックとは「より新しい版 (patch を上げた版、例 6.10.1) を出して上書きする」ことを指す
- すでに更新が届いた利用者の端末は、修正版が配信されるまで不具合のある版のままになる。配信はストアの更新タイミング次第で、数日かかることがある
- タグと GitHub Release は取り消さない。同じ版番号を使い回すと SHA256SUMS と provenance の対応が崩れるため、削除も再作成もしない
- GitHub Release の本文に注意書きを足す基準: データ損失、記録の停止、セキュリティ影響のいずれかがあり、利用者が自分で回避できる (更新を待つ、設定を変えるなど) とき。回避手段がなく利用者が取れる行動もない軽微な不具合では足さない

## 2. 公開を止める判断

| 重大度 | 例 | 対応 |
|--------|----|------|
| 重大 | データ損失、全利用者で記録が止まる、秘密情報の漏えい、悪用可能な脆弱性 | 直ちに 3 ストアの公開・審査中の提出を止め (3 節)、hotfix を出す (4 節) |
| 高 | 主要機能の一部が使えない、回避手段がある | 止めずに hotfix を出す。止めるかはリリース責任者が決める |
| 中以下 | 表示崩れ、限定的な不具合 | 通常の修正として support/6.10 へ cherry-pick し、次の patch に含める |

- 止めるかどうかを決めるのはリリース責任者
- セキュリティ起因の場合は、報告の受付と公開の扱いを [SECURITY.md](../SECURITY.md) に合わせる。修正が配信されるまで、公開 Issue に再現手順や悪用方法を書かない。報告は GitHub Security Advisory で受ける

## 3. ストア別の公開停止

停止しても、すでに利用者に届いた版は戻らない。以下の画面名と操作名は、2027-01-01 時点の各ストアの公式ドキュメントで確認した。ストアの UI は変わることがあるため、実施時にも再確認する。

| ストア | 審査中の提出を止める | 公開済みの版を止める | 備考 |
|--------|----------------------|----------------------|------|
| Chrome Web Store | デベロッパー ダッシュボードでアイテムの 3 点メニューから「Cancel review」を選ぶ。審査が取り消され、下書きに戻る | 同じ 3 点メニューから「Unpublish」を選ぶ。ストアの公開情報が消え、新規の取得はできなくなる。導入済みの端末では動き続ける。再公開には新しい版の審査が要る | `CWS_AUTO_PUBLISH` が `true` でない場合、アップロードは下書きのままで審査に出ていない |
| Edge Add-ons | Partner Center で拡張機能を開き、Extension overview の「Cancel submission」を選ぶ。審査が止まり、その提出は認定パイプラインから外れる | Extension overview の「Unpublish」を選ぶ。新規利用者には提供されず、既存利用者は導入済みの版を使い続けられる | `EDGE_AUTO_PUBLISH` が `true` でない場合、パッケージは下書きのまま |
| Firefox Add-ons (AMO) | 開発者ハブのバージョン一覧で、審査待ちの版を「Delete Version」で削除する。削除した版番号は再度使えないため、出し直すときは版を上げる | バージョン一覧で該当の版を「Disable Version」で無効化する。その版の配布が止まり、自動更新は届かなくなり、新規利用者には直前の承認済み版が使われる。導入済みの端末では動き続ける。利用者への更新を止めたい範囲が版単位で足りないときは「Hide Add-on」でアドオンごと隠す (自動更新も止まる) | AMO に下書き状態はない。`AMO_AUTO_SUBMIT` が `true` のとき、アップロードはそのまま審査への提出になる |

確認に使った公式ドキュメント (2027-01-01):
- Chrome Web Store: [Update your Chrome Web Store item](https://developer.chrome.com/docs/webstore/update) (Manage your item の「Cancel review」「Unpublish」)、[Deleting Chrome Web Store developer accounts](https://developer.chrome.com/docs/webstore/account-deletion)
- Edge Add-ons: [Update a Microsoft Edge extension](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/update-extension) (「Cancel submission」「Unpublish」)、[Status for submitted extensions](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/submission-states)
- Firefox Add-ons (AMO): 開発者ハブのバージョン一覧の「Delete Version」「Disable Version」「Hide Add-on」(AMO の開発者ハブ UI ([addons-server の versions/list.html](https://github.com/mozilla/addons-server/blob/master/src/olympia/devhub/templates/devhub/versions/list.html)))

- 止められないケース: すでに審査を通って配信が始まった版は、ストア側から取り消せても、利用者の端末の版は戻らない。修正版の配信を待つ
- 先に止める順序は、配信範囲が大きい順 (Chrome、Edge、Firefox) を既定とする。判断はリリース責任者が行う

## 4. hotfix の出し方 (support/6.10 から)

6.10.x の修正は `support/6.10` から出す。修正は原則 main で先に直して cherry-pick する。main に該当コードがない場合だけ `support/6.10` で直し、main への反映要否を確認する ([RELEASE_POLICY.md](RELEASE_POLICY.md))。

1. 修正用ブランチを `support/6.10` から切る。名前は `hotfix/<名前>` (例 `hotfix/critical-data-loss`)
2. 修正とテストを入れ、`npm run validate` を通す
3. 版を上げる。`package.json` の `version` を次の patch (例 6.10.1) に書き換える (`npm version 6.10.1 --no-git-tag-version` でもよい)
4. `node scripts/sync-version.mjs` を実行し、`docs/version.json`、`package-lock.json`、`cli/Cargo.toml`、`cli/Cargo.lock` を同期する。続けて `node scripts/check-version-consistency.js` で全ファイルの一致を確認する。`wxt.config.ts` の版は `package.json` と一致している必要がある (一致検査に含まれる)
5. `docs/index.html` の `version-badge` の静的表記を手動で新しい版に更新する (動的取得の失敗時のフォールバック)
6. `CHANGELOG.md` に該当版のセクションを書く。hotfix の場合、リリースノート冒頭に「このリリースは ... に対する hotfix です。」の定型句を入れる ([RELEASE_POLICY.md](RELEASE_POLICY.md))
7. `npm run build:store` が通ることを確認する (版同期、版一致検査、ビルド、ストア用 zip 作成を順に行う)
8. PR を作って `support/6.10` にマージする。CI が緑であることを確認する
9. 5 節の secrets と変数がそろっていることを確認してから、マージ後の `support/6.10` の先頭にタグ `v6.10.1` を打って push する。タグが `package.json` の版と一致しないと release.yml は失敗する。タグ push はストアへのアップロードも起動するため、ストア公開は stable ラインの更新かつリリース責任者の明示指示がある場合だけ行う ([RELEASE_POLICY.md](RELEASE_POLICY.md))。明示指示がない場合はタグを push しない
10. `release.yml` が次を行う: 版とタグの一致検査、版一致検査、Chrome / Firefox / Edge のビルド (`OW_E2E_PROBE=0`)、バンドルサイズ検査、CRX 署名、SHA256SUMS の生成、provenance の付与、GitHub Release の作成、3 ストアへの提出 (Chrome、Edge、AMO は互いに独立)
11. 修正を main (6.11 開発ライン) にも反映する。main から cherry-pick した修正は反映済み。`support/6.10` で直接直した場合は、main へ cherry-pick し、版上げ・CHANGELOG のコミットは取り込まない (main の版は 6.11 系のため)

ストア提出後の公開は、各ストアの審査と更新タイミングに従う。CRX、zip、SHA256SUMS の検証は [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md) を使う。

## 5. タグ前に必要な secrets と変数

`release.yml` が読む値。値そのものはリポジトリに置かない。設定の有無は GitHub の Settings > Secrets and variables で確認する。

| 用途 | 名前 | 種別 | 必要になる時点 |
|------|------|------|----------------|
| CRX 署名 | `CRX_PRIVATE_KEY` | secret | Sign CRX ステップ (全リリースで必須) |
| Chrome Web Store | `CHROME_EXTENSION_ID`、`CHROME_PUBLISHER_ID`、`CHROME_CLIENT_ID`、`CHROME_CLIENT_SECRET`、`CHROME_REFRESH_TOKEN` | secret | Upload to Chrome Web Store ステップ |
| Chrome 自動審査提出 | `CWS_AUTO_PUBLISH` | variable | `true` のときだけ審査に提出する。それ以外はアップロードまで |
| Edge Add-ons | `EDGE_PRODUCT_ID`、`EDGE_CLIENT_ID`、`EDGE_API_KEY` | secret | Upload to Edge Add-ons ステップ |
| Edge 自動提出 | `EDGE_AUTO_PUBLISH` | variable | `true` のときだけ認定に提出する。それ以外は下書きのまま |
| AMO | `AMO_JWT_ISSUER`、`AMO_JWT_SECRET` | secret | Submit to Firefox Add-ons ステップ |
| AMO 提出の有効化 | `AMO_AUTO_SUBMIT` | variable | `true` のときだけ sources アーカイブの準備と提出を行う |

AMO の secrets が無い間の代替: `AMO_AUTO_SUBMIT` を `true` にせず、AMO ステップを動かさない。GitHub Release に添付された `yasumaro-<版>-firefox.zip` と、ビルドで作られる sources アーカイブ (`dist/yasumaro-<版>-sources.zip`。`npx wxt zip -b firefox` が副産物として作る) を、AMO の開発者ハブから手動で提出する。

## 6. ストア提出が途中で止まったとき

CONTRIBUTING.md のリリースフローの記述と同じ方針。

- Chrome Web Store: `scripts/publish/cws.mjs` は、同じ版のアップロードが `PKG_INVALID_VERSION_NUMBER` で拒否され、ストアの公開済みの版が自分の版と一致する場合を成功扱いにする。再実行しても害はない
- Edge Add-ons: publish が `InProgressSubmission` で失敗した場合、`scripts/publish/edge.mjs` は 60 秒間隔で最大 3 回まで再試行する。それでも失敗するなら、ジョブを再実行しない。zip のアップロードは済んでおり下書きが Partner Center にあるので、Partner Center から手動で publish する (2026-11-29 以降の方針)。手動で publish する前に、下書きがあることを先に確認する
- AMO: 同じ版の再提出は `Conflict` で拒否される。ジョブを再実行しても直らず、AMO ステップは赤のままになる。AMO 側で提出が済んでいる (審査待ちになっている) ことを開発者ハブで確認し、確認できれば赤のままにする。提出が無ければ、版を上げた hotfix として出し直す

## 7. 事前確認 (ドライラン)

タグを打たずに、次の 3 点を hotfix 用の一時ブランチで確認できる。結果は PR に残す。ストアには何も提出しない。

1. `support/6.10` から一時ブランチを切る
2. `package.json` の版を次の patch にし、`node scripts/sync-version.mjs` と `node scripts/check-version-consistency.js` を実行する
3. `npm run build:store` が成功することを確認し、一時ブランチは push せずに破棄する
