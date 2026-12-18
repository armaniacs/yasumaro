# PBI: 匿名暗号化キーの初回生成をコンテキスト間で排他しマスターパスワード E2E flake を修正する

## ユーザーストーリー
新規インストール直後の利用者として、設定画面と Service Worker が同時に動いても API キーが復号不能にならないでほしい。なぜなら、拡張ページと Service Worker が別々の匿名暗号化キーを生成すると、片方のキーで暗号化した API キーをもう片方が復号できず、マスターパスワード設定が「Could not decrypt ...」で中断し、再入力が必要になるから。

## 発生と原因 (2026-12-19)
- 再検討トリガー該当: `pbi/2026-12-18-00-backlog-holistic-review.md` の記録どおり、PR #267 で 1 回落ちたのと同じ spec が PR #275 の初回 CI で `testDir/e2e/dashboard-master-password-reencrypt.spec.ts` と `master-password-forgot-recovery.spec.ts`、続けて PR #276 の CI でも同じ spec が再現した。ローカル headless では Service Worker が起動せず、CI でのみ再現する。
- エラーは `ReencryptionAbortedError` (`Could not decrypt obsidian_api_key`)。`reencryptApiKeysToKek` が既存 ciphertext を previous の KEK (匿名 KEK) でも next の KEK でも復号できないと判定している。
- 原因は `getOrCreateAnonymousSecretKey` の `Mutex` がモジュール実体単位、つまり拡張ページと Service Worker で別々だったこと。どちらも初回は salt と secret が未保存なのを読んでから、独立した salt と secret を生成し、`chrome.storage.local` へ後勝ちで書き込む。設定画面の `setMasterPassword` は自分の匿名 KEK を previous として要求するが、直前に Service Worker が保存した API キーの暗号文は Service Worker 側の匿名 KEK で暗号化されているため、両方の試行が失敗して abort する。
- 同じ形の競合は `getOrCreateSecretWrappingKey` (IndexedDB の KEK を初回生成して secret を包む) にも存在する。

## 修正
- `src/utils/crossContextLock.ts` を追加し、Web Locks API による待機型の排他ロック (`withCrossContextLock`) を用意した。既存の `rotationLock.ts` (`ifAvailable`) と違い、初期化は待ってから再読込する。Web Locks が無い環境では fail-closed。
- `getOrCreateAnonymousSecretKey` はローカル Mutex の内側で Web Lock `yasumaro:anonymous-secret-init` を取得し、取得後にキャッシュと storage を読み直してから生成する。cross-context の競合で後発コンテキストが生成し直さず、先発コンテキストの salt + secret を共有する。
- `getOrCreateSecretWrappingKey` も Web Lock `yasumaro:secret-wrapping-key-init` で初回生成を直列化し、取得後に既存 KEK を読み直す。
- Web Locks を持たない DOM テスト環境 (wasm-quickjs-dom 等) 向けに、`testDir/vitest.setup.ts` へ同等の待機セマンティクスを持つ簡易ポリフィルを追加した。Node 環境は標準の `navigator.locks` を使う。

## BDD受け入れシナリオ

```gherkin
Scenario: 他コンテキストが匿名 salt + secret を初期化中のとき待ってから共有する
  Given 別コンテキストが anonymous-secret-init ロックを保持して salt と secret を保存しようとしている
  When  このコンテキストで getOrCreateEncryptionKey を呼ぶ
  Then  ロック解放まで生成せず待ち、解放後に storage の salt と secret を再利用する

Scenario: 他コンテキストが secret wrapping KEK を初期化中のとき待ってから共有する
  Given 別コンテキストが secret-wrapping-key-init ロックを保持して KEK を保存しようとしている
  When  このコンテキストで getOrCreateSecretWrappingKey を呼ぶ
  Then  ロック解放まで新規 KEK を生成せず待ち、保存済み KEK を返す

Scenario: Web Locks が使えない
  Given navigator.locks が存在しない
  When  withCrossContextLock を呼ぶ
  Then  CROSS_CONTEXT_LOCK_UNAVAILABLE で失敗し、fn は実行されない

Scenario: マスターパスワード設定の E2E
  Given 平文の obsidian_api_key を seed した設定画面でマスターパスワードを設定する
  When  Service Worker が同時に起動しても
  Then  abort せずキーを再暗号化して成功表示が出る
```

## 受け入れ基準
- [x] クロスコンテキスト排他ロックを追加し、待機後に再読込することをテストで固定した
- [x] 匿名 salt + secret と secret wrapping KEK の両方の初回生成を対象にした
- [x] Web Locks 不在時は fail-closed になることを固定した
- [x] `npm run validate` が緑 (20055 tests、うち新規 6 tests)
- [x] マスターパスワード系 E2E を CI で再確認する (本 PR の CI)

## 見積もり
3 SP / 副作用: 🟡 (初回キー導出が Web Locks 待機に入る。既存ユーザーの保存済みキーには触れない)
