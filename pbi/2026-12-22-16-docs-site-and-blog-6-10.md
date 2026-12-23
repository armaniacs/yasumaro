# PBI: 公開サイトと告知ブログ (docs/blog-6_10)

## ユーザーストーリー
利用者と検討中の人として、公開サイトのバージョン表示が正しく、6.10 の変更を 1 本の記事で読めるようにしてほしい。なぜなら、現在のブログは 6.9 向けの記事が 3 本に分かれており、6.8 から来る人は全体像をつかめないから。

## ビジネス価値
- 公開サイトのバッジが古い版を表示する事故を防ぐ
- 6.9 の 3 本 (分析パネル、Firefox 対応とバンドル削減、旧 DB 提供終了の告知) を 6.10 の告知として一本に整理し直す
- PBI 2026-12-09-07 の画像撮り直しと一度に済ませ、二重作業を避ける

## BDD受け入れシナリオ

```gherkin
Scenario: サイトのバージョンバッジが 6.10.0 を示す
  Given docs/index.html の version-badge にはフォールバックとして静的な版文字列がある
  And   ページ読み込み時に docs/version.json の version でバッジが上書きされる
  When  版上げで node scripts/sync-version.mjs を実行する
  Then  docs/version.json が 6.10.0 になる
  And   docs/index.html の静的バッジ (id="version-badge") を手動で v6.10.0 に更新している

Scenario: 6.10 の告知記事を読む
  Given 6.8 から来た読者が docs/blog-6_10/ を開く
  When  記事を読む
  Then  いそがしい人向けの結論、主な変更、注意が要る変更、移行ガイドへのリンクがある
  And   6.9 の記事と矛盾する記述 (旧 DB 移行の期限など) がない

Scenario: 画像を一度に撮り直す
  Given docs/images の 8 枚と dev-docs/store-assets が 2026-12-02 のままである
  When  画像の撮り直し作業を行う
  Then  サイト、ブログ、ストア掲載 (15)、移行ガイド (14) が同じ画像を使う
```

## 受け入れ基準
- [ ] `docs/blog-6_10/` を新規作成する。構成は `docs/blog-6_9/` の記事 (いそがしい人向けの結論から始める形式) に揃え、6.9 の 3 本 (`data-analytics-panels.md`、`firefox-support-and-bundle-diet.md`、`legacy-db-compat-sunset-notice.md`) の内容を 6.10 の読者向けに統合・見直した記事にする。6.9 の記事は残し、削除しない
- [ ] 記事の事実は 13 のリリースノートと一致させる。公開日・提供終了日は 13 と同じ値を使う
- [ ] `docs/index.html` の `version-badge` (静的な版文字列) を `v6.10.0` にする。`sync-version.mjs` が更新するのは `docs/version.json` で、静的バッジは手動 (CONTRIBUTING のリリースフロー参照)。fetch 失敗時のフォールバックなので、手動更新を忘れても通常は動的に直るが、オフライン時や fetch 失敗時に古い版が出る
- [ ] `docs/version.json` が `package.json` の版と一致することを `node scripts/check-version-consistency.js` で確認する
- [ ] 公開サイト (`.github/workflows/pages.yml`) が docs/ を配信する範囲に blog-6_10 が含まれるかを着手時に確認し、含まれなければ設定を直す
- [ ] `docs/images` の撮り直し (PBI 2026-12-09-07 の目視突合せ 8 枚) とストア画像 (15) を同時に実施し、更新日を記録する
- [ ] 記事内のリンクが実在する。`src/__tests__/agent-doc-references.test.ts` と docs chars が通る
- [ ] 記事の公開 (ブログ媒体への掲載を含む) はタグ後に owner が行う。この PBI では下書きの確定までを範囲とする

## テスト戦略
- 文書ゲート: `node scripts/check-docs-chars.mjs`、`npx vitest run src/__tests__/agent-doc-references.test.ts`
- 版の整合: `node scripts/check-version-consistency.js`、`node scripts/release-checks/index.mjs --category=metadata`
- 表示確認: `docs/index.html` をローカルで開き、version.json を読めた場合と読めない場合 (ネットワーク遮断) の両方で版表示を確認する
- 記事の突合せ: 数値や期日を 13 と 1 件ずつ照合する

## 実装者向け注記

### 進め方
1. 先に 13 を確定し、記事は 13 の要約を展開する形で書く
2. 6.9 の記事は個別の機能解説として価値があるので、6.10 の記事からリンクで案内する
3. 画像の撮り直しは 07 (実機環境) で用意するブラウザで行い、15 と共有する
4. 記事の文体は `ar-blogging` スキルの品質チェックに通す。AI 臭さの除去は `deai-japanese` を使う

### 落とし穴
- 版上げ後に `docs/index.html` のバッジだけが古いまま残りやすい。親 PBI の版上げ手順に含める
- 6.9 の旧 DB 告知記事の末尾に「2026-12-19 追記」がある。6.10 の記事では経緯を繰り返さず、事実と対処だけにする
- 文書は Shift-JIS の範囲だけで書く

## 見積もり
3 SP / 副作用: 🟢 (文書と画像のみ)

## 依存
- 親: [v6.10.0 リリース準備とコードフリーズの運用](2026-12-20-02-chore-release-6-10-0-prep.md)
- 前提: 13 (リリースノート)
- 関連: 14、15、07、[PBI 2026-12-09-07](2026-12-09-07-fix-verify-docs-refresh-gaps.md) (画像の目視突合せはこの PBI と同時に実施)

## Definition of Done
- [ ] `docs/blog-6_10/` の記事が 13 と矛盾なくレビュー済みである
- [ ] `docs/index.html` のバッジと `docs/version.json` が 6.10.0 で一致している
- [ ] 画像の撮り直しが済み、PBI 2026-12-09-07 の該当項目に結果を記録している
- [ ] `pbi/00-INDEX.md` の状態が更新されている
