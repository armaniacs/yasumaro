# PBI: ストア掲載情報 (CWS / Edge / AMO) を 6.10 に合わせる

## ユーザーストーリー
ストア経由で更新・新規導入する利用者として、掲載の説明・権限の理由・プライバシー開示・スクリーンショットが実際の 6.10.0 と一致していてほしい。なぜなら、掲載と実装が食い違うと審査で差し戻されるうえ、利用者の信頼を損なうから。

## ビジネス価値
- 3 ストアの審査で、権限の理由やプライバシー開示の不備による差し戻しを避ける
- Firefox が stable に載る最初の版なので、AMO の掲載文を初回提出として通る品質にする
- 掲載の正本 `CHROMEWEBSTORE.md` と実物の差 (Target version、スクリーンショット) を解消する

## BDD受け入れシナリオ

```gherkin
Scenario: 権限の理由が manifest と一致する
  Given wxt.config.ts の permissions と host_permissions が確定している
  When  CHROMEWEBSTORE.md の Permissions justification と Host permissions detail を突合せる
  Then  manifest の全エントリに理由が 1 行ずつあり、理由だけが残って manifest に無い項目がない
  And   08 (権限・CSP の棚卸し) の差分表と一致する

Scenario: プライバシー開示が実際のデータ送信先と一致する
  Given 6.10.0 で送信する可能性のある先が api.github.com (Gist)、選択した AI プロバイダー、利用者が指定した Webhook である
  When  Privacy summary と各ストアのプライバシー項目 (CWS の Privacy practices、AMO の data collection、Edge の開示) を確認する
  Then  どの項目も PRIVACY.md と同じ内容である
  And   Firefox の data_collection_permissions が none である理由が説明できる

Scenario: スクリーンショットが 6.10 の画面である
  Given dev-docs/store-assets と docs/images の最終更新が 2026-12-02 である
  When  現行ビルドの画面と画像を見比べる
  Then  古い UI の画像は撮り直され、CWS 用は 1280x800 で揃っている
```

## 受け入れ基準
- [ ] `CHROMEWEBSTORE.md` の Target version を、タグ作成直前に `6.10.0` へ更新し、Version history に追記する (手を付ける時点の版は `package.json` で確認する)
- [ ] 説明文 (Description、Full description、Features) を 13 の要約に合わせて見直す。6.9 系で増えた機能 (分析パネル、Firefox 対応、記録入口の追加) が説明にあるかを確認する
- [ ] Firefox 版の説明に、Obsidian へ HTTPS で接続する場合は証明書を Firefox 自身の証明書ストアに登録する旨を 1 行で入れる (PBI 06 から引き継ぎ。AMO の説明文の原本はリポジトリに無く、Edge と同じ文面を使う方針のため、掲載文の更新時にまとめて入れる)
- [ ] 権限の理由表の各行を `wxt.config.ts` の実エントリと 1 件ずつ突合せる (omnibox `y`、commands `record-current-page`、`api.github.com`、offscreen / favicon が Firefox で外れる点を含む)
- [x] CWS の Screenshots TODO (1280x800 の 4 枚: popup、dashboard 履歴、プライバシー、AI プロバイダー設定) を撮り直して埋め、`dev-docs/store-assets/screenshots/` に置く。プロモ画像 `dev-docs/store-assets/1400-560.png` と `440-280.png` が最新の見た目かを確認し、古ければ差し替える
- [ ] Edge Add-ons と AMO は同じ文面を使う方針 (2026-11-24 の owner 決定、ストア別ファイルは無い) を維持する。AMO 固有の入力 (ソースコード提出の説明、レビュアー向けメモ) は `scripts/publish/amo-prepare-sources.mjs` の出力と矛盾しないことを確認する
- [ ] 14 (移行ガイド) へのリンクを説明または更新情報に入れるかどうかをリリース責任者が決め、決定を PR に記録する
- [ ] 画像の撮り直しは 16 および PBI 2026-12-09-07 の `docs/images` 8 枚の目視突合せと同じ作業で行う
- [ ] `node scripts/check-docs-chars.mjs` が違反 0

## テスト戦略
- 権限の突合せ: `npm run build` の出力 manifest (`.output/` 配下、ブラウザ別) と `CHROMEWEBSTORE.md` の表を行単位で照合する
- ストア向け検証: `scripts/__tests__/publish-stores.test.ts`、`web-ext lint` (Firefox ビルド)、`node scripts/release-checks/index.mjs --category=metadata`
- 目視: 撮り直した画像を 1280x800 で開き、個人情報や実在の URL が映っていないことを確認する

## 実装者向け注記

### 進め方
1. 08 と 13 が確定してから文面を直す。先に画像を撮ると UI が変わったときに二度手間になる
2. 画像は ja と en の両方が必要かを着手時に確認する (`dev-docs/store-assets/screenshots/ja/` に日本語版がある)
3. Target version の更新は版上げ (親 PBI) と同じ PR にまとめ、版ずれを防ぐ
4. 3 ストアの管理画面での入力は owner の作業。この PBI では入力する文面と手順書きまでを成果物とする

### 落とし穴
- CHROMEWEBSTORE.md の Target version は過去に 6.9.78 のまま取り残された。タグ直前の確認項目に入れる
- 掲載画像にテスト用の履歴や実在サイトの閲覧内容が映ると、プライバシー訴求と矛盾する
- 権限追加後の最初の更新では、CWS が「権限の変更」を利用者に通知する。説明にその理由を書く

## 見積もり
3 SP / 副作用: 🟢 (文書と画像のみ。ストアへの入力は owner の作業)

## 依存
- 親: [v6.10.0 リリース準備とコードフリーズの運用](2026-12-20-02-chore-release-6-10-0-prep.md)
- 前提: 08 (権限・CSP の棚卸し)、13 (リリースノート)
- 関連: 14、16、[PBI 2026-12-09-07](2026-12-09-07-fix-verify-docs-refresh-gaps.md) (画像の目視突合せ)

## Definition of Done
- [ ] 権限の理由表・プライバシー開示が manifest と PRIVACY.md に一致し、突合せ記録が PR にある
- [ ] スクリーンショットとプロモ画像が 6.10 の画面に更新されている
- [ ] Target version が 6.10.0 で、版同期チェックが通っている
- [ ] `pbi/00-INDEX.md` の状態が更新されている

## 実装記録 (2026-12-24)

### 済み
- `CHROMEWEBSTORE.md` の説明文・Features に分析パネル、Chrome / Edge / Firefox 対応、内蔵 AI が Chrome / Edge のみである点を追記した
- Firefox の HTTPS 証明書の 1 行 (Firefox 自身の証明書ストアへ登録) を Full description に入れた (PBI 06 からの引き継ぎ。AMO / Edge も同じ文面)
- 権限表を `npx wxt build <root> -b firefox` の出力 manifest と突合せた。permissions 10 件 (Firefox)、host_permissions 31 件 (ループバック 16 + 必須 AI 14 + api.github.com 1)、optional_host_permissions 32 件、omnibox `y`、commands `record-current-page`、content_scripts `<all_urls>`、Firefox の `data_collection_permissions: none` がすべて掲載と一致する。`offscreen` / `favicon` は Chrome / Edge のみと明記した。Chrome / Edge のビルド出力は Chrome 未導入のため直接は見ていない (`wxt.config.ts` の条件分岐で確認)
- プライバシー開示を `docs/PRIVACY.md` と突合せ、Webhook は実験的で https ループバック専用、再送は未提供である旨を追記した
- AMO 固有入力は `scripts/publish/amo-prepare-sources.mjs` (ソース zip の生成のみ) と矛盾しない。掲載文は同スクリプトの対象外

### owner の作業 (未実施)
- スクリーンショット 4 枚 (1280x800) の撮り直しと、`dev-docs/store-assets/1400-560.png` / `440-280.png` の見直し。実ブラウザの画面が要るため、捏造せず `CHROMEWEBSTORE.md` の TODO に残した
- 版上げ PR で `CHROMEWEBSTORE.md` の Target version を 6.10.0 にし、Version history に 6.10.0 を追記する (この PR では版を上げていない)
- 14 (移行ガイド) へのリンクを掲載に入れるかの決定 (リリース責任者)
- 3 ストア管理画面への入力と提出

## 画像の撮り直し結果 (2026-12-25)

`npm run build` 後に `node scripts/capture-release-screenshots.mjs --mode=store --version=6.10.0` で生成した (Brave、Chromium 159、headless。Chrome は未インストール)。`chrome.*` はモックで、履歴はダミー (example.com 等)、API キーは空欄。ポップアップの版表示は 6.10.0 に固定している (`package.json` は撮影時 6.9.88)。

| ファイル (`dev-docs/store-assets/screenshots/`) | 内容 |
|------|------|
| `popup.png`、`ja/popup.png` | ポップアップ (1280x800 の額縁付き) |
| `dashboard-history.png`、`ja/dashboard-history.png` | 履歴パネル |
| `privacy.png`、`ja/privacy.png` | プライバシーパネル |
| `dashboard-settings.png`、`ja/dashboard-settings.png` | AI プロバイダー設定 |

全 8 枚を目視した。秘密情報、個人情報、古い版表示、キー表示の欠けは無い。気づいた点は、ja の履歴の見出し・件名がダミーの英語であること、プライバシーパネル上部に空の枠が出ること (実 UI の余白)。

プロモ画像 `1400-560.png`、`440-280.png` はロゴとキャッチ ("Local SQLite / AI Summaries / Optional Obsidian" (区切りは中黒)) のみで UI も版表示も含まない。生成スクリプトは無い (ラスター画像のみ)。記述は 6.10 でも正しいため据え置く。Firefox 対応や分析の訴求を足したい場合はデザイン作業になる。

### 未了 (owner)
- `CHROMEWEBSTORE.md` の Screenshots TODO の差し替え、Target version、3 ストアへのアップロード

## 優先度 (2027-01-01 再採点)

- 順位: 13 / 21
- RICE スコア: 2.40 (Reach=3 / Impact=1 / Confidence=0.8 / Effort=1)
- 根拠・制約: 08・13 に依存
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
