# PBI: v6.10.0 リリース後の作業 (support/6.10、main の 6.11 化、凍結解除、監視、親 PBI のアーカイブ)

## ユーザーストーリー
リリース責任者として、v6.10.0 のタグを打った直後に、stable の保守ブランチを切り、開発ラインを 6.11 に進め、凍結を解除し、公開状況を追いたい。なぜなら、これを忘れると新 stable の hotfix 経路がなく、凍結が残ったまま次の機能リリースが止まり、公開後の不具合の発見も遅れるから。

## ビジネス価値
- 決定事項 (v6.10 が新 stable、support/6.8 は EOL、main は 6.11 系) を実際のブランチと文書に反映する
- コードフリーズの解除を、親 PBI が定める条件と同じ基準で行い、解除の取りこぼしを防ぐ
- 公開後 1 週間の監視で、重大な不具合を hotfix 手順 (17) に早く繋ぐ

## 実行タイミング (重要)
この PBI は、v6.10.0 のタグ push と GitHub Release の作成、3 ストアへの提出が終わった後にだけ実行する。タグ前には実行しない。親 PBI の解除条件「v6.10.0 のリリースが完了した」を満たしてから凍結節を外す。ストアの審査待ちは提出済みで足りるとし、審査通過は追跡項目として扱う (却下されても hotfix は support/6.10 から出せるため、凍結解除の可否には使わない)。

## BDD受け入れシナリオ

```gherkin
Scenario: stable の保守ブランチを切る
  Given タグ v6.10.0 が push され、リリースワークフローが完了している
  When  タグのコミットから support/6.10 を作成して push する
  Then  support/6.10 の先頭がタグ v6.10.0 のコミットである
  And   docs/RELEASE_POLICY.md の stable 表記が 6.10、support/6.8 が EOL になっている

Scenario: main を次の開発ラインに進める
  Given support/6.10 が作成済みである
  When  main の版を 6.11.0 (開発中・タグなし) に上げる
  Then  版管理ファイルが node scripts/sync-version.mjs で同期され、node scripts/check-version-consistency.js が通る
  And   CHANGELOG.md の先頭に空の [Unreleased] がある

Scenario: コードフリーズを解除する
  Given v6.10.0 の GitHub Release が公開され、3 ストアへの提出が済んでいる
  When  RELEASE_POLICY、AGENTS、CONTRIBUTING (日英) のコードフリーズ節を外す
  Then  3 つの文書から「コードフリーズ中」の記述が消え、解除日が記録されている
  And   親 PBI の解除条件と同じ基準で解除したことが PR に書かれている

Scenario: 公開後 1 週間を監視する
  Given 3 ストアのいずれかで v6.10.0 が公開された
  When  公開から 7 日間、毎日確認する
  Then  審査状況、新規 issue、ストアのレビューが記録され、重大な不具合があれば hotfix 手順 (17) を起動する
```

## 受け入れ基準
- [x] `git branch support/6.10 v6.10.0` で作成して push する (保護ルールの設定有無は着手時に確認)。以後 6.10.x の修正は support/6.10 から出す
- [ ] `docs/RELEASE_POLICY.md` を更新する: stable は 6.10、support/6.10 の運用、support/6.8 は EOL (EOL 日は 01 と 03 で決めた日付)、main は 6.11 系の開発ライン。コードフリーズ節 (2026-12-20 〜 v6.10.0 リリースまで) を外し、解除日を記録する
- [x] `AGENTS.md` の Release 節からコードフリーズの箇条書きを外す。`CONTRIBUTING.md` の日英ブランチ案内からコードフリーズの案内を外す。01 が解消した方針の食い違い (main の位置づけ) が残っていないことを確認する
- [ ] `SECURITY.md` の Supported Versions を 01 の決定どおりであることを確認する (6.10.x 対応、6.8.x は EOL 日まで)
- [ ] main の版を `6.11.0` に上げる(リリース責任者が接尾辞なしと決定。開発中でありタグは打たない。`release.yml` はタグと `package.json` の一致を検証するため、リリース準備が整うまで `v6.11.0` を打たない)。`node scripts/sync-version.mjs` と `docs/index.html` のバッジ手動更新を行い、`node scripts/check-version-consistency.js` が通ることを確認する
- [ ] 3 ストア (CWS、Edge Add-ons、AMO) の審査と公開を追跡し、日時と結果をこの PBI に記録する。Edge が InProgressSubmission で止まっていれば Partner Center から手動 publish する (CONTRIBUTING のリリースフロー)。AMO の審査結果は version 単位で確認する
- [ ] 公開後 7 日間は、新規 issue、ストアのレビュー、`pbi/` の監視中 PBI (`2026-09-22-11-backlog-defense-in-depth-hardening.md`、`2026-09-25-26-backlog-wasm-binary-reproducibility-watch.md`、`2026-11-08-18-backlog-default-doh.md`、`2026-10-18-00-backlog-security-audit-run2.md`) の発火条件を毎日確認する。issue の確認先と記録の方法は着手時に決め、メトリクス (新規 issue 数、重大度、ストアの評価) を表にして残す
- [ ] 凍結解除後に、リリース中に保留した feat や Dependabot の整理を再開してよいことを `pbi/00-INDEX.md` に書く。AI モデルの四半期レビュー (`2026-11-07-backlog-ai-model-review.md`、次回 2027-01) の担当を引き継ぐ
- [ ] 親 PBI [2026-12-20-02](2026-12-20-02-chore-release-6-10-0-prep.md) の受け入れ基準と Definition of Done を全て確認し、完了または明示的に持ち越しを記録したうえで、アーカイブして `pbi/00-INDEX.md` を更新する (`pbi-cleanup` スキルの手順)
- [ ] `node scripts/check-docs-chars.mjs` が違反 0、`src/__tests__/agent-doc-references.test.ts` が通る

## テスト戦略
- ブランチ確認: `git rev-parse support/6.10` と `git rev-parse v6.10.0^{commit}` が一致する
- 版の整合: 6.11.0 への更新後に `node scripts/check-version-consistency.js`、`node scripts/release-checks/index.mjs --category=metadata`
- 文書ゲート: `node scripts/check-docs-chars.mjs`、`npx vitest run src/__tests__/agent-doc-references.test.ts`、`npm run validate`
- 凍結解除の確認: `grep -n "コードフリーズ" docs/RELEASE_POLICY.md AGENTS.md CONTRIBUTING.md` で、解除済みの節に凍結中を示す記述が残っていないこと (grep が 0 件で exit 1 になる点に注意)

## 実装者向け注記

### 進め方
1. 順序は、support/6.10 の作成、main の版上げ、文書の凍結解除、ストア追跡、1 週間監視、親 PBI のアーカイブ。ブランチを先に切ることで、main の版上げが 6.10.0 のタグ付けに影響しない
2. 凍結解除の PR は docs のみにし、親 PBI の解除条件を本文に引用する
3. 17 の手順書で support/6.10 から hotfix を出す流れを試験済みであることを確認してから使う
4. 監視は 7 日目で打ち切り、重大な不具合がなければ記録を残して閉じる。重大な不具合があれば 17 に従い 6.10.1 を出し、この PBI の監視は延長する

### 落とし穴
- 凍結解除を忘れると、次の機能リリースでも凍結が残る (親 PBI の落とし穴と同じ)
- support/6.10 の作成前に main へ 6.11 の変更を入れると、6.10.x の hotfix が汚染される
- AMO は同版再提出を Conflict で拒否する。追跡中に再提出を試みない
- 文書は Shift-JIS の範囲だけで書き、ダッシュは `―` を使う。issue 参照や経緯は文書に書かず、この PBI にだけ書く

## 見積もり
3 SP / 副作用: 🟡 (ブランチの作成と main の版上げは履歴と運用に影響する。製品コードの変更はない)

## 依存
- 親: [v6.10.0 リリース準備とコードフリーズの運用](2026-12-20-02-chore-release-6-10-0-prep.md) (タグ、GitHub Release、ストア提出の完了後にだけ着手)
- 前提: 01 (版の方針)、03 (support/6.8 の EOL 告知)、17 (hotfix とロールバックの手順書)
- 関連: 15、16 (公開物の公開と更新)

## Definition of Done
- [x] support/6.10 が v6.10.0 のコミットから作成され、push されている (2026-12-31、先頭 37e25baf1、保護ルールなし)
- [ ] main が 6.11.0 (開発中) で、版整合チェックが通っている
- [x] RELEASE_POLICY、AGENTS、CONTRIBUTING にコードフリーズ節が残っておらず、解除日が記録されている
- [ ] 3 ストアの公開結果と 7 日間の監視記録がこの PBI にある
- [ ] 親 PBI がアーカイブされ、`pbi/00-INDEX.md` が更新されている

## 優先度 (2027-01-01 再採点)

- 順位: 15 / 21
- RICE スコア: 2.40 (Reach=3 / Impact=2 / Confidence=0.8 / Effort=2)
- 根拠・制約: 01・03・17 に依存、7日監視は 2027-01-07 まで時間ゲート
- 台帳: [2027-01-01-00-backlog-remaining-prioritized.md](2027-01-01-00-backlog-remaining-prioritized.md)
