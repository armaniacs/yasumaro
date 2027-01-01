# PBI: issue #160 (Firefox から Obsidian へ HTTPS 接続できない) の扱いを決める

## ユーザーストーリー
Firefox で Yasumaro を使う利用者として、Obsidian Local REST API へ HTTPS で接続できない理由と回避策を知りたい。なぜなら、HTTP では接続できても HTTPS で失敗する状況で、証明書を登録済みなのに原因が分からないから。

## ビジネス価値
- v6.10.0 は Firefox 対応を含む最初の stable になる。open issue のまま出荷すると、Firefox 利用者が最初に当たる問題を放置することになる
- 直すか、既知の制限として書くかを決め、AMO の説明とガイドに一貫して反映できる

## 現状の事実
- issue #160 `[Bug] Firefox cannot connect HTTPS to Obsidian REST API.` (2026-09-26 起票、open、bug ラベル)。コメントは Linear 連携のみ (DEV-92)
- 報告内容: 拡張機能 6.9.17、Firefox 156、Obsidian 接続は protocol=http・port=27123 の状態で診断を取得。「CERT ファイルは登録済み、HTTP では接続できた」。記載はこれだけで、HTTPS 時のエラーメッセージ・ポート (27124 想定)・登録した証明書ストアは不明
- 現行の manifest は Firefox で `strict_min_version 140`。報告は 6.9.17 時点で、6.9.88 までに Obsidian 接続周りの変更が入っているため、現行版で再現するかは未確認
- Firefox の証明書は OS のストアではなく Firefox 自身のストアを使う (既定)。`docs/OBSIDIAN_SETUP_GUIDE.md` の「証明書をブラウザにインストール」は Windows / macOS の OS ストア登録手順で、Firefox 固有の手順は無い (着手時に確認)
- 接続処理は `src/background/obsidianClient.ts` の `testConnection` と URL 組み立て。ここで protocol を切り替えている

## BDD受け入れシナリオ

```gherkin
Scenario: 現行版で原因が切り分けられる
  Given Obsidian Local REST API を HTTPS (自己署名証明書) で起動している
  When  Firefox (Developer Edition 159 以降) の v6.10.0 ビルドで接続テストを実行する
  Then  証明書未登録のとき、登録済みのとき、HTTP のときの 3 条件の結果とエラー文言が記録される
  And   失敗原因が拡張機能側 (権限・CSP・URL 組み立て) か、Firefox の証明書ストアの問題かが判定される

Scenario: 拡張機能側の不具合なら直る
  Given 原因が拡張機能側と判定された
  When  修正を入れる
  Then  Firefox での HTTPS 接続テストが成功する回帰テストがある

Scenario: 既知の制限なら利用者に案内される
  Given 原因が Firefox の証明書ストアの扱いと判定された
  When  ガイドと AMO の説明を確認する
  Then  Firefox 固有の証明書登録手順または HTTP 接続の回避策が書かれている
  And   issue #160 に判断と回避策を返信して close する
```

## 受け入れ基準
- [ ] Firefox で 3 条件 (HTTPS 証明書未登録、HTTPS 証明書を Firefox に登録済み、HTTP) の接続テスト結果を記録した。Obsidian と Local REST API プラグインの版も記録する
- [ ] 失敗時のエラー文言が診断パネルとログに出る内容を記録し、原因別 (証明書、権限、ネットワーク) に判定した
- [x] 判定が拡張機能側なら、修正と回帰テストを入れた (対象外: 実機で環境原因と確定したためコード修正なし)
- [ ] 判定が Firefox の証明書ストアなら、`docs/OBSIDIAN_SETUP_GUIDE.md` (日英) に Firefox 向け手順を追記した。AMO の説明と README に既知の制限を 1 行で書いた (ガイド・FAQ・README は完了。AMO の説明文はリポジトリに原本が無いため PBI 15 で扱う)
- [x] issue #160 に、現行版での結果と回避策を返信した (2026-12-24 投稿。クローズは v6.10.0 公開後)
- [x] 決定 (直す / 既知の制限) が親 PBI に反映されている (親 PBI に「PBI 06 の決定」を追記)

## テスト戦略
- 実機: `npm run smoke:ga -- --browsers=firefox --no-assisted` の枠組みは fixture サーバーを使う。HTTPS の自己署名証明書を使う確認は smoke の対象外のため、手動で行う
- 自動: 修正が入る場合は `src/background/__tests__/obsidianClient*.test.ts` に URL 組み立て・protocol 切替の回帰テストを足す
- 文書: `node scripts/check-docs-chars.mjs`

## 実装者向け注記

### 進め方
1. 現行ビルドを Firefox Developer Edition に読み込み、上記 3 条件を手動で試す。報告者の環境 (Firefox 156) との差は記録に残す
2. 証明書エラーはブラウザのコンソールとネットワーク画面で、権限エラー (host_permissions / CSP の connect-src) と見分ける
3. 判定後、直す場合のみコード変更。コードフリーズ中のため、機能追加や挙動拡張に当たる修正は例外承認が要る

### 落とし穴
- 報告者は拡張機能 6.9.17 で、現行版では挙動が違う可能性がある。古い情報のまま「既知の制限」と決めない
- Brave や Chrome での成功を Firefox の結果にしない
- 利用者のホストの証明書や API キーを issue やログに貼らない

## 調査結果 (コード読解による切り分け。実機未確認)

### 判定

| 順位 | 判定 | 確度 | 根拠 |
|------|------|------|------|
| 1 | 環境 (Firefox の証明書ストア) | 中 | 拡張機能は証明書検証を上書きできない。報告者は OS ストアに登録したと読める。HTTP では成功している |
| 2 | 文書の不足 | 高 | `docs/OBSIDIAN_SETUP_GUIDE.md` と FAQ Q11 は Chrome 前提で、Firefox 固有の手順が無かった (今回追記) |
| 3 | エラー UX | 低 | 診断パネルのエラーは TLS 失敗と接続拒否を区別しない (下記)。ただし v6.9.30 以降は https の network 失敗時に証明書リンクと Firefox 向け案内が出る |
| 4 | コード不具合 | 低 | URL 組み立て・権限・CSP に Firefox 固有の欠陥は見つからなかった。コード修正は不要と判断 |

### 根拠 (file:line は着手時点のもの)

- URL 組み立て: `src/utils/obsidianConfigBuilder.ts:73` が `validateObsidianProtocol` (`src/utils/obsidianConfigValidator.ts:43`) で protocol を決め、host と port から baseUrl を作る。既定値は protocol `https`、port `27124` (`src/utils/storage/defaults.ts:31-32`)。Local REST API の既定 (HTTPS 27124、HTTP 27123) と一致する
- 通信は background からの `fetch` のみ。Chrome と Firefox で分岐は無い (`src/background/obsidianClient.ts`)
- host_permissions: `wxt.config.ts:292-293` の `buildLocalHostPermissions()` (`src/utils/cspDomains.ts:67`) が http / https × 127.0.0.1 / localhost 等 × 27123 / 27124 等を生成する。CSP の connect-src も同じ集合 (`wxt.config.ts:320`)。manifest は Chrome と Firefox で共通で、Firefox だけ権限が欠ける経路は無い
- 設定画面: Protocol (`entrypoints/options/index.html:408`) と Port (同 415) は独立した入力欄で、片方を変えてももう一方は自動で変わらない。https のまま 27123 にすると失敗する。ただし文書 (ガイド手順 4・6、FAQ Q10) には対応表がある
- 失敗時の表示: `src/background/obsidianClient.ts:152-164` は `AbortError` を timeout、`TypeError` / `Failed to fetch` を network に分類する。ブラウザの fetch は TLS 失敗と接続拒否を区別して返さないため、拡張機能側では区別できない。メッセージは `Cannot connect. Check if Obsidian is running and Local REST API is enabled.`
- 証明書案内: `src/dashboard/generalSettings/connectionTests.ts:342-369` は protocol が https で kind が network のとき、証明書の承認リンクを出し、Firefox では `certGuideFirefox` (例外追加 / 認証局インポート) を表示する。この案内は報告日 (2026-09-26) の翌日の `08d9b8cff` (v6.9.30 に含まれる) で追加された。報告者の 6.9.17 にはまだ無かった
- 欠けていたもの: 文書の Firefox 手順。案内文は `security.enterprise_roots.enabled` と HTTP 27123 への切り替えに触れていない (code freeze 中のため文言変更は行わない。必要なら新機能ではなく文言修正として別途判断)

### 実施済み

- `docs/OBSIDIAN_SETUP_GUIDE.md` (日英) と `docs/FAQ.md` Q11 (日英) に Firefox 向け手順を追記した

### 実機確認の結果 (2026-12-24、リリース責任者の報告)

Firefox 実機に現行ビルドを `about:debugging` から一時的に読み込み、HTTPS で Obsidian に接続した。

| 条件 | 結果 |
|------|------|
| A: 証明書を Firefox に登録する前 (HTTPS 27124) | 失敗した。証明書の承認リンクと Firefox 向け案内 (`certGuideFirefox`) が表示された |
| B: 証明書を Firefox の証明書ストアに登録した後 | 成功した |

- 判定: 条件 A で失敗し、B で成功したため、拡張機能側の URL・権限・CSP の不具合ではなく、Firefox の証明書ストアが原因 (環境) と確定する。コード修正は不要
- 案内の有効性: 現行ビルドの Firefox 向け案内は表示され、その手順で解決できた。案内文を変更する必要性は、この確認の範囲では見つかっていない (`security.enterprise_roots.enabled` と HTTP への切り替えを足す案は、必須ではなく任意)
- 記録できていない項目: Firefox・Obsidian・Local REST API プラグインの版、条件 A で出たメッセージの全文、条件 C (OS ストアのみに登録)、条件 D (HTTP 27123)、Browser Console の確認。これらは判定に影響しないため必須としない。ガイドと FAQ の `security.enterprise_roots.enabled` と HTTP 27123 の記述は実機未確認の案内であり、issue #160 への返信には含めていない
- 反映状況 (2026-12-24): issue #160 に返信済み (クローズは v6.10.0 公開後)。README に 1 行追記済み。AMO の説明文は [PBI 15](2026-12-22-15-docs-store-listings-6-10.md) へ引き継ぎ

### 未実施 (実機確認が必要)

実機 (Firefox Developer Edition 159 以降、Obsidian と Local REST API の版を記録) で次を行い、結果とエラー文言を記録する。条件 A と B は上記のとおり実施済みで、案内の表示も確認した。残りは版の記録、C、D、6 である。

1. 現行ビルドを `about:debugging` から読み込み、Obsidian Local REST API を起動する (HTTPS 27124、HTTP サーバー有効化)
2. 条件 A: 証明書未登録。Protocol `https`、Port `27124` で「Test Obsidian」を実行し、メッセージと証明書リンク・Firefox 案内が出るかを記録する
3. 条件 B: `https://127.0.0.1:27124` を開いて例外を追加、または証明書を Firefox にインポートしたうえで再実行し、成功するか記録する
4. 条件 C: OS ストアのみに登録し、`security.enterprise_roots.enabled` が false / true のそれぞれで結果を記録する
5. 条件 D: Protocol `http`、Port `27123` で成功するか記録する
6. Browser Console とネットワーク画面で、権限・CSP のエラー (`NS_ERROR_*` 以外の拒否) が出ていないか確認する

条件 A で証明書案内が出ず、B で成功するなら、拡張機能側の不具合ではなく環境と判定する。B でも失敗するなら URL・権限側を再調査する。

### コード修正の要否

不要 (現時点)。案内文に `security.enterprise_roots.enabled` と HTTP への切り替えを加える案は、`public/_locales/*/messages.json` の `certGuideFirefox` の文言変更のみで済む。実機確認後に、フリーズ例外として扱うかを判断する。

## 見積もり
2 SP / 副作用: 🟢 (調査と文書が中心。修正が必要な場合は規模を見直す)

## 依存
- 親 PBI: [v6.10.0 リリース準備](2026-12-20-02-chore-release-6-10-0-prep.md)
- 関連: 2026-12-22-07 (実機環境)、2026-12-22-08 (manifest と権限)

## Definition of Done
- [ ] 現行版での再現結果と原因の判定が記録されている
- [ ] 修正または既知の制限の案内が入り、issue #160 に返信している
- [ ] 親 PBI の最終ゲートで #160 が未対応の blocker として残っていない

## 優先度 (2027-01-01 再採点)

- 順位: 5 / 21
- RICE スコア: 4.80 (Reach=3 / Impact=2 / Confidence=0.8 / Effort=1)
- 根拠・制約: 実機結果あり、残条件確認
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
