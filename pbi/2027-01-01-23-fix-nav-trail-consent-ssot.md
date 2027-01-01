# PBI: navTrail 同意 watcher を同意判定と StorageKeys の SSOT に寄せる

## 優先度

- 順位: 2 / 9
- RICE スコア: 4.80 (Reach=3 / Impact=2 / Confidence=0.8 / Effort=1)
- 根拠: プライバシー撤回検知の fail-permissive ドリフト余地。1 SP の Quick Win
- 依存: なし
- 出所: round7・テーマ5

## ユーザーストーリー

保守担当者として、navTrail の同意撤回判定を単一の定義にしたい。なぜなら、同意レコードの形状変更時に watcher だけ古い判定のまま残ると、撤回後も軌跡が保持され続ける方向に壊れるから。

## 背景

- `src/background/navTrail/navTrailTracker.ts:202` が `'nav_trail_consent'` の生リテラルを購読キーに使っており、`:206-212` で `enabled` / `consentedAt` の shape と活性判定をインラインで再実装している。
- SSOT は `src/utils/storage/navTrailConsent.ts:35-47`(`isNavTrailActive` と非公開の shape ガード `isNavTrailConsentShape`)と `src/utils/storage/types.ts:111` の `StorageKeys.NAV_TRAIL_CONSENT`。
- owner 側(`getNavTrailConsent`)は不正 shape を既定値(`NAV_TRAIL_CONSENT_DEFAULT`)にフォールバックして fail-closed に扱うが、watcher 側のインライン判定は owner と独立していて、形状変更に追従しない。
- 既存テスト `src/background/navTrail/__tests__/navTrailTracker.test.ts:260-306` は tracker 側のコピー(`sessionStore` から消えるか)のみを検査しており、owner と watcher の判定の parity は未検査。
- リスクの方向: watcher の判定が古いままだと、撤回後も軌跡が保持され続ける(消し忘れの方向に壊れる)。fail-permissive なドリフトで、プライバシー上の撤回検知が静かに失效する。

## BDD受け入れシナリオ

```gherkin
Scenario: 同意の撤回で watcher が軌跡を全消去する
  Given 利用者が navTrail に同意していて、1 タブ分の軌跡が記録されている
  When 同意レコードが "enabled: false, consentedAt: null" に変わり storage.onChanged が発火する
  Then watcher は記録済みの軌跡を全消去する
  And 消去後に軌跡は再生成されない

Scenario: 不正な同意レコードは fail-closed で inactive 扱いになる
  Given 同意レコードの newValue が "enabled: true, consentedAt: null" の組合せである
  When storage.onChanged が発火する
  Then watcher は inactive と判定して軌跡を全消去する

Scenario: consentedAt が文字列の時刻でも fail-closed で inactive 扱いになる
  Given 同意レコードの newValue の consentedAt が数値ではなく文字列である
  When storage.onChanged が発火する
  Then watcher は inactive と判定して軌跡を全消去する

Scenario: 余分なフィールドがあっても owner と watcher の判定が一致する
  Given 同意レコードの newValue が正しい形状に余分なフィールドを足した値である
  When owner の活性判定と watcher の純粋述語に同じ値を渡す
  Then 両者の判定は常に一致する

Scenario: 正常な値では owner と watcher が同じ判定で活性とみなす
  Given 同意レコードの newValue が "enabled: true, consentedAt: 数値" である
  When owner の活性判定と watcher の純粋述語に同じ値を渡す
  Then 両者とも活性と判定し、watcher は軌跡を消去しない
```

## 受け入れ基準

- [ ] `navTrailConsent.ts` に unknown 受けの純粋述語(例: `isNavTrailConsentActiveValue(value: unknown): boolean`)を export した
- [ ] watcher(`registerNavTrailConsentWatcher`)は生リテラルの代わりに `StorageKeys.NAV_TRAIL_CONSENT` と純粋述語を使う
- [ ] watcher の SW top-level 登録制約と MV3 の挙動(リスナーは service worker 停止で破棄されるため top-level で 1 回登録)を維持した
- [ ] owner の `getNavTrailConsent` / `isNavTrailActive` と watcher の判定が一致する parity テスト(正常・不正形状・余分フィールド・null/undefined)を追加した
- [ ] 挙動変更がない(活性時は消去しない、撤回・不正形状は消去する)
- [ ] `npm run validate` と `npm run build` が緑

## テスト戦略(t_wadaスタイル)

### 単体テスト(parity 先行)
- まず parity テストを赤で書く: owner の判定(`isNavTrailActive` + shape ガード経由の `getNavTrailConsent`)と watcher 用の純粋述語に、表駆動で同じ値を渡して一致を検証する。正常値、`enabled: true` + `consentedAt: null`、`consentedAt` が文字列、余分フィールド付き、null / undefined / 非オブジェクトを網羅する
- 新しい純粋述語 `isNavTrailConsentActiveValue` の単体テストを `navTrailConsent` 側に追加する(unknown 受けなので chrome.storage に依存しない)
- 旧インライン判定のコピーは残さない。watcher のテストは `StorageKeys.NAV_TRAIL_CONSENT` を使って発火させる

### 既存テストの維持
- `src/background/navTrail/__tests__/navTrailTracker.test.ts` の既存 3 ケース(撤回で消去、付与で保持、別ストレージ領域は無視)は挙動変更なしで緑を維持する
- `navTrailConsent` の既存テストも緑を維持する

### 検証コマンド
- `npm run validate`(文字種検査を含む)
- `npm run build`

## 見積もり

1 ストーリーポイント(影響度: 中 / 難易度: 低)

## 実装アプローチ

- **Outside-In**: まず parity テストを表駆動で書いて赤を確認し、純粋述語を export して watcher を差し替えて緑にする
- **リファクタリング**: 判定ロジックを増やさない。watcher のインライン判定を削除し、SSOT の述語 1 本に寄せる。`isNavTrailActive` は `isNavTrailConsentActiveValue` を使う形に寄せてもよい(型付きの公開 API と unknown 受けの純粋述語が 1 つの定義を共有する)
- 負の証明: 実装中に一時的に旧インライン判定へ戻し、parity テストが落ちることを確認してから戻す

## Definition of Done

- [ ] 実装とテストが完了し、全 BDD シナリオが自動テストで検証されている
- [ ] 負の証明を確認した(旧インライン判定を残した場合に parity テストが落ちることを確認した)
- [ ] `npm run validate` と `npm run build` が緑
- [ ] CHANGELOG を必要に応じて更新した(利用者から見た挙動変更がなければ更新不要と判断した旨を記録する)
- [ ] 完了後に PBI をアーカイブし、`pbi/00-INDEX.md` を更新した
