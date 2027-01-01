# PBI: HMAC 系シークレットの初回生成をクロスコンテキスト排他にする

## 優先度

- 順位: 1 / 9
- RICE スコア: 6.00 (Reach=5 / Impact=3 / Confidence=0.8 / Effort=2)
- 根拠: 同意失効・署名検証失敗の実害経路。再現テストが必要なため Confidence=0.8
- 依存: なし（全 9 候補とファイル非重複）
- 出所: 2027-01-01 大局的コードレビュー round7・テーマ1（台帳: [2027-01-01-00-backlog-holistic-review-b.md](2027-01-01-00-backlog-holistic-review-b.md) の候補 C1 / PBI 2027-01-01-22）

## ユーザーストーリー

保守担当者として、複数コンテキストで同時に初回生成されても同じ HMAC 鍵を共有したい。なぜなら、別鍵生成で同意やエクスポート署名が検証不能になるから。

## 背景

実コードの現状（2027-01-01 確認分。着手前に必ず再確認すること）:

- `src/utils/storage/exportHmacSecret.ts:42-73`: `getOrCreateHmacSecret` が storage の read→generate→store をロックなしで行う。キャッシュミス時の初回生成が並列に複製される余地がある
- `src/utils/crypto/hmacKeyStore.ts:167-174` (`getOrCreateHmacWrappingKey`) と `:329-336` (`getOrCreateWrappedHmacKey`): コンテキスト内 Mutex（`wrappingKeyMutex` / `signingKeyMutex`）のみで保護されており、別コンテキスト（background / offscreen / dashboard など）との同時実行は排他できない
- `src/utils/storage/privacyConsent.ts:65-70`: 同意レコードに HMAC 署名を付与して保存する。`:128`: 署名検証失敗時に `{hasConsented:false, needsReconsent:true, signatureInvalid:true}` を返す
- 既存の正しい排他パターンは `withCrossContextLock`（`src/utils/crossContextLock.ts:25`）。参照実装: `src/utils/storage/anonymousSecretEnvelope.ts:189` / `src/utils/crypto/secretWrappingKey.ts:109`
- 影響: 2 コンテキストが同時に初回生成すると last-write-wins になり、負けた鍵で署名した保存物（同意レコード、設定・ログのエクスポート署名）が失効・誤判定される。利用者には意図しない再同意要求やエクスポート検証失敗として現れる

## BDD受け入れシナリオ

```gherkin
Feature: HMAC 系シークレットの初回生成を複数コンテキストで安全に行う

  Scenario: 2 コンテキストが並列で初回生成しても同一の鍵になる（正常系）
    Given 共有 storage モックに当該経路の鍵が 1 つも保存されていない
    And   2 つのコンテキスト相当の呼び出し元が用意されている
    When  2 つの呼び出し元が同じ経路の getOrCreate を同時に実行する
    Then  storage には鍵が 1 つだけ保存される
    And   2 つの呼び出し元は同一の鍵の値を受け取る

  Scenario: 既存の鍵がある場合は再生成しない（境界）
    Given 共有 storage モックに有効な鍵が保存されている
    When  2 つのコンテキスト相当の呼び出し元が同じ経路の getOrCreate を同時に実行する
    Then  保存済みの鍵の値は書き換わらない
    And   2 つの呼び出し元とも保存済みの鍵と同じ値を受け取る

  Scenario: ロック取得後の再読で他コンテキストの鍵を再利用する
    Given コンテキスト A がロックを保持して鍵を生成・保存している
    And   コンテキスト B はロックの取得待ちで、鍵のキャッシュは空である
    When  コンテキスト A がロックを解放して B の処理が進む
    Then  コンテキスト B はロック取得後に storage を再読する
    And   コンテキスト B は A が保存した鍵を再利用し、新しい鍵を生成して上書きしない
```

## 受け入れ基準

- [ ] 3 経路（export HMAC secret の `getOrCreateHmacSecret`、consent / export 用 wrapped HMAC key の `getOrCreateWrappedHmacKey`、wrapping key の `getOrCreateHmacWrappingKey`）に `withCrossContextLock` を適用し、ロック取得後に storage を再読して既存鍵があれば生成をスキップする
- [ ] コンテキスト内 Mutex（`wrappingKeyMutex` / `signingKeyMutex`）は内側に残し、ロック順序を固定してデッドロックを避ける。ロック名は既存の `yasumaro:...-init` 形式に倣い定数化する
- [ ] `handleHmacSecretStorageChange` によるキャッシュ無効化と、旧形式（平文 base64）の unwrap / ラップ形式への移行 / quarantine の挙動を維持する
- [ ] 共有 storage モックで 2 コンテキスト相当の並列 getOrCreate を再現する失敗テストを先に置き、同一の格納値と同一の戻り値を検証する
- [ ] Web Locks 不在時の既存の fail-closed 挙動（`CROSS_CONTEXT_LOCK_UNAVAILABLE`）とエラーコードを維持する
- [ ] 既存の crypto / privacyConsent / export テストを緑に保ち、`npm run validate` と `npm run build` が通る

## テスト戦略

1. 失敗再現を先に置く: 共有 storage モックで 2 コンテキスト相当の並列 getOrCreate を実行し、last-write-wins で格納値が上書きされ、戻り値が分岐することを赤で確認する
2. ロック内再読: ロック取得後に storage を再読し、先に保存された鍵を再利用して生成をスキップすることを確認する
3. キャッシュ無効化: `handleHmacSecretStorageChange` が鍵の storage 変更でキャッシュを無効化することを確認する
4. 既存テスト: crypto / privacyConsent / export 系の既存テストを緑に保つ
5. 最後に `npm run validate` と `npm run build` を通す

## 見積もり

2 ストーリーポイント / 影響度: 高 / 難易度: 低〜中

evidence-driven-refactoring に従い、負の証明を記録する: ロックを外した（または二重生成を許す）状態で last-write-wins が再現することを失敗テストとして示し、修正前後の赤→緑の証跡を PR に残す。

## Definition of Done

- [ ] 3 経路の実装と BDD シナリオに対応するテストが完了している
- [ ] 失敗再現（並列生成で last-write-wins）から修正への証跡が PR に記録されている
- [ ] `npm run validate` と `npm run build` が緑である
- [ ] 利用者に見える変化がある場合は CHANGELOG を更新している（必要時）
- [ ] 完了後に本 PBI を `dev-docs/archived/pbi/` へアーカイブし、`pbi/00-INDEX.md` を更新している
