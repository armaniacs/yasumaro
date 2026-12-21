# PBI: v6.8.21 からの権限・CSP・データ送信先の棚卸しとセキュリティ確認

## ユーザーストーリー
リリース責任者として、v6.8.21 から v6.10.0 までに増えた権限・CSP・送信先を一覧にし、差分にセキュリティレビューをかけたい。なぜなら、2305 コミット分の変更が一度に stable 利用者へ届き、manifest の変化はストア審査と利用者の信頼に直結するから。

## ビジネス価値
- ストア提出前に、権限の追加が意図したものだけであることを確認できる
- 監視中の PBI (defense-in-depth、wasm 再現性、既定 DoH、security-audit run-2) の発火条件を、リリース前に最終確認できる
- PRIVACY.md / PERMISSIONS.md / ストア掲載文と manifest の食い違いを防ぐ

## 現状の事実
- 6.8.21 から main の manifest 差分 (`wxt.config.ts`): host_permissions に `GIST_EGRESS_HOST_PERMISSIONS` (api.github.com) 追加、Firefox 対応 (gecko id `yasumaro@armaniacs.github.io`、`strict_min_version` 140、`data_collection_permissions: { required: ['none'] }`、Firefox では offscreen と favicon を外す)、`action.default_popup` 明示、omnibox keyword `y`、commands `record-current-page` (Alt+Shift+Y)、`__PROTOCOL_VERSION__` が `CURRENT_PROTOCOL_VERSION` に、CSP の `wasm-unsafe-eval` 用途追加 (PII sanitizer、TextRank、tag-cooccur)
- `optional_host_permissions` は AI プロバイダ用のみ。`<all_urls>` は含めない方針
- 依存監査: `package.json` に `check:deps:audit-warn` があり、`scripts/release-checks/check-deps.mjs` が本番依存 (prod) とそれ以外の 2 段階で判定する。`npm run validate` に含まれる
- CHANGELOG に、Webhook の許可リストをループバック専用 16 件に狭めた記述がある (監査 run-3 の NV-1)
- 監視中 PBI: `2026-09-22-11-backlog-defense-in-depth-hardening.md`、`2026-09-25-26-backlog-wasm-binary-reproducibility-watch.md`、`2026-11-08-18-backlog-default-doh.md`、`2026-10-18-00-backlog-security-audit-run2.md` (owner 手動観測)

## BDD受け入れシナリオ

```gherkin
Scenario: manifest 差分表を作る
  Given v6.8.21 のタグと v6.10.0 の最終ツリーがある
  When  両方の manifest を chrome / edge / firefox 別に生成して比較する
  Then  permissions / host_permissions / optional_host_permissions / CSP / commands / omnibox / gecko の差分表ができる
  And   追加された項目ごとに用途と、PERMISSIONS.md・PRIVACY.md・ストア掲載文での説明箇所が対応づけられる

Scenario: 差分にセキュリティレビューをかける
  Given v6.9.88 から main (または最終ツリー) までの差分がある
  When  security-review を実施する
  Then  指摘は重大度別に記録され、修正が必要なものは fix PBI になる
  And   npm audit の本番依存が 0 件である

Scenario: 監視中 PBI の発火条件を最終確認する
  Given 4 件の監視中 PBI がある
  When  各 PBI の発火条件を確認する
  Then  発火していない、または発火して対処済みであることが各 PBI に記録される
```

## 受け入れ基準
- [ ] 6.8.21 と最終ツリーで `npx wxt build -b chrome`、`-b edge`、`-b firefox` (または `npm run build` 系) の出力 manifest を比較し、差分表を作った (表は本 PBI の末尾か dev-docs に置く。置き場所は着手時に確認)
- [ ] host_permissions の追加 (api.github.com) が Gist 同期の用途に限られ、PERMISSIONS.md と PRIVACY.md に記述がある。更新時の再承認の実測は PBI 2026-12-22-04 の結果を参照する
- [ ] CSP の `wasm-unsafe-eval` が必要な理由 (PII sanitizer、TextRank、tag-cooccur の WASM) と、`unsafe-eval` が無いことを確認した
- [ ] Firefox の `data_collection_permissions: none` が、実際の外部送信 (AI プロバイダ、Gist、Webhook) の記述と矛盾しない。利用者が設定した送信先は任意設定である旨で説明が成り立つかを確認した
- [ ] v6.9.88 から最終ツリーの差分に security-review を実施し、結果を記録した。重大・高は修正済み、中以下は受容理由つきで記録した
- [ ] `npm audit --omit=dev` が 0 件であることを確認した (`npm run check:deps:audit-warn` の結果も併記する)。dev 依存の警告は受容か更新かを記録した
- [ ] open の Dependabot PR (#293、#282、#281、#280、#265) のうち、セキュリティ修正を含むものと含まないものを分類した。#282 (`@types/node` 26) は Node 24 に揃える方針と衝突するため取り込まない判断を記録した
- [ ] 監視中 4 件の発火条件を確認し、各 PBI に最終確認日を追記した (defense-in-depth、wasm 再現性、既定 DoH、security-audit run-2)
- [ ] 指摘が出た場合は fix PBI を起票した

## テスト戦略
- 自動: `npm run validate` (privacy check と依存監査を含む)、`node scripts/release-checks/check-privacy.mjs`、`npm run check:dependings`
- manifest: 差分は生成物の JSON 同士を比較する。手で目視した結果を差分表にしない
- 文書: `node scripts/check-docs-chars.mjs`

## 実装者向け注記

### 進め方
1. 6.8.21 は GitHub Release の zip から manifest を取り出すのが最も確実。再ビルドは依存のずれが出る
2. 差分表は「追加 / 削除 / 変更」と「ブラウザ別」の 2 軸で作る。Firefox だけの項目を Chrome の差分に混ぜない
3. security-review は差分範囲を明示して依頼する。広すぎる場合は background の送信経路、storage、CSP に絞る
4. 監視中 PBI は、発火条件が書かれた節を読み、現状が条件に当たらないことを根拠つきで書く

### 落とし穴
- 権限の追加は CWS / Edge / AMO の審査に影響する。PERMISSIONS.md の理由文を提出前に manifest と一致させる
- `npm audit` が失敗した場合に「監査が実行できなかった」と「脆弱性が見つかった」を混同しない (check-deps.mjs はこれを区別している)
- 見つけた脆弱性の詳細を公開 PBI に書かない。重大なものは SECURITY.md の手順で扱う

## 見積もり
3 SP / 副作用: 🟢 (調査と記録のみ。修正は別 PBI)

## 依存
- 親 PBI: [v6.10.0 リリース準備](2026-12-20-02-chore-release-6-10-0-prep.md)
- 関連: 2026-12-22-04 (権限再承認の実測)、2026-12-22-05 (Webhook の送信先)、2026-12-22-06 (Firefox)

## Definition of Done
- [ ] manifest 差分表と、各追加項目の説明箇所の対応が記録されている
- [ ] security-review と `npm audit` の結果が記録され、重大な指摘が残っていない
- [ ] 監視中 4 件の最終確認が記録されている
