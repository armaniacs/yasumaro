# Obsidian 連携ガイド / Obsidian Integration Guide

[日本語](#日本語) | [English](#english)

---

## 日本語

Yasumaro は Chrome で閲覧した Web ページの情報を自動的に Obsidian のデイリーノートへ書き込む拡張機能です。連携するには Obsidian 側で「Local REST API」というコミュニティプラグインを導入し、そのプラグインが発行する API キーを Yasumaro ダッシュボードに登録する必要があります。設定はおよそ5〜10分で完了します。

このガイドを始める前に、次の2点を確認してください。

- [Obsidian](https://obsidian.md/) と Vault（ノートの保管庫）が作成済みであること
- [Yasumaro Chrome 拡張機能](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc)が Chrome にインストール済みであること

なお Obsidian 連携は任意です。連携なしでも閲覧の記録と履歴検索は使えます。初回起動のダッシュボードには「まず試す / Obsidian連携 / AI要約」の3択バナーが出るので、まず試してから後付けで連携できます。

---

### 1. Local REST API プラグインのインストール

Obsidian を開き、左下の「設定 ⚙️」をクリックします。左サイドバーの「コミュニティプラグイン」を選び、「閲覧」ボタンを押してプラグインストアを開きます。検索バーに `Local REST API` と入力すると該当のプラグインが表示されるので、「インストール」をクリックしてください。

![プラグイン検索画面のスクリーンショット](images/obsidian-plugin-install.png)

インストールが完了したら、そのまま「有効化」をクリックします。有効化しないと API キーが生成されないため、必ずこの操作を忘れずに行ってください。

---

### 2. 証明書をブラウザにインストール

Local REST API プラグインは、Obsidian とブラウザが安全に通信するための自己署名証明書を自動生成します。この証明書を Chrome に登録しておかないと、後の接続テストで警告が出たり通信が失敗したりすることがあります。

プラグイン設定画面に表示される「Certificate」のダウンロードボタンをクリックして、証明書ファイルを保存してください。

![証明書とAPIキー表示画面のスクリーンショット](images/obsidian-api-key.png)

ダウンロードしたファイルをダブルクリックすると「証明書のインポート」ダイアログが開きます。「次へ」を押し、「証明書ストアの場所」で「信頼できるルート証明機関」を選択して、「次へ」→「完了」の順にクリックすれば登録完了です。

macOS の場合は、ダウンロードした `.cer` ファイルをダブルクリックしてキーチェーンアクセスに登録し、該当の証明書を開いて「信頼」設定で SSL 通信を「常に信頼」に変更してください。

---

### 3. API キーのコピー

証明書のインストールが終わったら、次は API キーをコピーします。プラグイン設定画面の「API Key」フィールドに表示されている文字列が対象です。"Bearer" という語は含まず、その後ろの部分だけをコピーしてください。

![証明書とAPIキー表示画面のスクリーンショット](images/obsidian-api-key.png)

この API キーは Yasumaro が Obsidian に書き込む際の認証に使われます。第三者に漏れると Obsidian Vault への不正アクセスにつながる可能性があるため、スクリーンショットや共有ドキュメントへの貼り付けは避けてください。万が一漏洩した場合は、プラグイン設定画面の「Regenerate API Key」ボタンで新しいキーを発行できます。

---

### 4. プロトコルとポートの確認

通常はデフォルトのままで動作します。Yasumaro ダッシュボードに入力する URL は `https://127.0.0.1:27124` です。ポート `27124` は https 用、`27123` は http 用です。他のアプリケーションとポートが競合している場合にのみ変更してください。

---

### 5. Daily Note Path の設定

Yasumaro は記録を「今日のデイリーノート」に追記します。そのため、Vault 内でデイリーノートが保存されているフォルダのパスを、Yasumaro ダッシュボードの詳細設定にある「Daily Note Path」フィールド（`obsidian_daily_path`）に入力する必要があります。Local REST API プラグイン側にこの項目はありません。

Obsidian 標準の Daily Notes プラグインを使用している場合は、フォルダ名を確認してください。Obsidian 設定 →「デイリーノート」→「新規作成場所」に表示されている名前が入力すべきフォルダ名です。たとえば `DailyNotes` フォルダを使っているなら `DailyNotes` と入力します。`Journal` や `092.Daily` のように独自のフォルダ名にしている場合はそのまま入力してください。パスは Vault ルートからの相対パスで、先頭のスラッシュ `/` は不要です。

デイリーノートが年月ごとのサブフォルダに分かれている場合（例: `raw/2026-09`）は、`YYYY` / `MM` / `DD` というプレースホルダーを使えます。これらは記録時点の年・月・日に自動的に置き換わるため、毎月パスを手動で書き換える必要がなくなります。

| フォルダ構成 | Daily Note Path の入力例 |
|------------|------------------------|
| 年月フォルダ（`raw/2026-09/...`） | `raw/YYYY-MM` |
| 年フォルダ（`2026/...`） | `YYYY` |
| 固定フォルダ（`092.Daily/...`） | `092.Daily` |

ファイル名も vault の命名規則に合わせたい場合は、詳細設定の「Daily Note Filename」フィールド（`obsidian_daily_filename`）を使います（例: `YYYY-MM-DD-Yasumaro` なら `2026-06-29-Yasumaro.md`）。空欄なら従来どおり `YYYY-MM-DD.md` で、拡張子 `.md` は自動付与されます。この欄はファイル名 1 段のみで、スラッシュを含む値は保存できません。

パスとファイル名は保存の時点で検査されます。`..`、絶対パス、URL エンコードで同じ意味になる文字列などは保存できません。

---

### 6. Yasumaro ダッシュボードへの入力と接続テスト

Chrome の Yasumaro 拡張機能アイコンを右クリックして「オプション」を選ぶと、ダッシュボードが開きます。「初期設定」パネルで「Obsidian を使う」チェックボックスをオンにすると、入力フィールドが表示されます。詳細設定（Protocol / Port / Daily Note Path）は折りたたみ内にあります。

| フィールド | 入力値 |
|----------|--------|
| Obsidian API Key | 手順3でコピーした API キー |
| Protocol | `https`（デフォルト。`http` も可） |
| Port | `27124`（デフォルト。`http` の場合は `27123`） |
| Daily Note Path | 手順5で確認したフォルダ名（例: `DailyNotes`） |
| Daily Note Filename | 空欄のままで通常は問題ありません。ファイル名を変えたい場合のみ入力（例: `YYYY-MM-DD-Yasumaro`） |
| Obsidian Host | `127.0.0.1`（デフォルト。通常は変更不要。WSL2 等で別ホストを指定する場合に入力） |

> **注意**: 平文 HTTP はループバックホスト（`localhost` / `127.0.0.1` / `::1`）に対してのみ許可されます。ループバック以外のホストに HTTP で接続しようとすると設定が拒否されるため、その場合は HTTPS を使用してください。

入力が終わったら「Save」で保存し、「Test Obsidian」ボタンをクリックしてください。「成功！Obsidianに接続しました。設定を保存しました。」と表示されれば設定完了です。Obsidian が起動していない状態でテストすると必ず失敗するため、テスト前に Obsidian が起動していることを確認してください。

### 追記の制限

Yasumaro はデイリーノートを読み込み、追記した全体の内容を書き戻します。読み込み後にノートが変わったことを確認できる場合は、上書きせずに 1 回だけやり直し、それでも競合するときは通知して保留一覧に登録します。

次の場合は変更を確認せずに書き込むため、同じノートを Obsidian 側で同じ瞬間に編集していると、その編集が失われる可能性があります。

- Local REST API プラグインが ETag（ファイルの版を示す値）を返さない場合
- 返る ETag が弱い ETag（`W/` で始まる値）の場合
- その日のノートを新しく作成する場合

---

### トラブルシューティング

#### 証明書エラー（self-signed certificate）が出る場合

手順2の証明書インストールが済んでいても、Chrome が初回接続時に「この接続ではプライバシーが保護されません」という警告を表示することがあります。これは Obsidian Local REST API が自己署名証明書を使用しているためで、悪意のある通信が発生しているわけではありません。

対処するには Chrome のアドレスバーに `https://127.0.0.1:27124` を直接入力してアクセスします。警告画面が表示されたら「詳細設定」をクリックし、「127.0.0.1 にアクセスする（安全でない）」を選んでください。この操作により Chrome がローカル証明書を記憶し、以降は Yasumaro からの接続が通るようになります。

なお、この操作はあくまでローカル環境の Obsidian に対してのみ行うものです。インターネット上の一般サイトで同様の警告が出た場合は、**絶対に無視しないでください**。

それでも証明書エラーが解消しない場合は、Yasumaro ダッシュボードのプロトコルを `http`、ポートを `27123` に変更してください。http では証明書検証が行われないため、接続できるようになります。ただし通信は暗号化されません。通信先が `127.0.0.1`（自分のPC内部）に限られるため、実用上のリスクは限定的です。

#### Firefox で https 接続だけ失敗する場合

Firefox は OS の証明書ストアではなく Firefox 自身の証明書ストアを使います。手順2で macOS のキーチェーンや Windows の証明書ストアに登録しても、Firefox はその証明書を信頼しません。拡張機能から証明書の検証を回避することはできないため、次のいずれかを実施してください。

1. プロトコルが `https`、ポートが `27124` であることを確認します。`27123` は http 用で、https のまま `27123` を指定すると接続できません。
2. Firefox の新しいタブで `https://127.0.0.1:27124` を開き、警告画面で「詳細設定」→「危険性を承知で続行」を選んで例外を追加します。その後、ダッシュボードで「Test Obsidian」を再実行します。
3. `about:config` で `security.enterprise_roots.enabled` を `true` にします。OS の証明書ストアに登録済みの証明書を Firefox が信頼するようになります。
4. 設定 →「プライバシーとセキュリティ」→「証明書」→「証明書を表示」→「認証局証明書」→「インポート」で、手順2でダウンロードした証明書ファイルを取り込み、「ウェブサイトの識別」を信頼する設定にします。
5. 上記で解決しない場合は、プロトコルを `http`、ポートを `27123` にします。Obsidian の Local REST API プラグインで非暗号化 (HTTP) サーバーを有効にしておく必要があります。

https で接続テストが失敗すると、ダッシュボードに証明書を承認するリンクが表示されます。Firefox ではあわせて上記と同じ趣旨の案内が表示されます。

#### 接続テストがタイムアウトする場合

Obsidian が起動しているか、Local REST API プラグインが有効になっているかを確認してください。URL とポート番号の入力ミスも多い原因のひとつです。macOS や Windows のファイアウォール設定でポート `27124` がブロックされている場合も同様の症状が出ます。

#### Daily Note Path が正しく認識されない場合

Vault のルートフォルダからの相対パスを入力してください。先頭に `/` を付けると認識されません。また、日本語のフォルダ名を使用している場合は、Obsidian 上のフォルダ名と完全に一致しているかを確認してください。Obsidian の Daily Notes プラグイン設定で「新規作成場所」として指定しているフォルダ名と同じ文字列を入力するのが確実です。

---

### 参考リンク

- [Local REST API プラグイン（GitHub）](https://github.com/coddingtonbear/obsidian-local-rest-api)
- [Yasumaro Chrome Web Store ページ](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc)
- [Yasumaro GitHub リポジトリ](https://github.com/armaniacs/yasumaro)

---

## English

To enable Yasumaro to automatically save web page information to Obsidian, you need to set up the Local REST API plugin in Obsidian and register the API key in the Yasumaro dashboard. This guide walks through each step with screenshots.

**Estimated time**: ~5-10 minutes

### Prerequisites

- [Obsidian](https://obsidian.md/) installed
- An Obsidian Vault created (created on first launch)
- [Yasumaro Chrome Extension](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc) installed
- Google Chrome browser

---

### 1. Install the Local REST API Plugin

Install the Local REST API plugin from the Obsidian community plugin store.

1. Open Obsidian and click **Settings ⚙️** in the bottom-left corner.
2. In the left sidebar, go to **Community Plugins** → **Browse**.
3. Type `Local REST API` in the search bar.

   ![Screenshot of the plugin search screen](images/obsidian-plugin-install.png)

4. Click **Install** on the "Local REST API" plugin.
5. After installation, click **Enable**.

---

### 2. Copy the API Key

Copy the API key generated by the plugin. This key authenticates communication between Yasumaro and Obsidian.

1. Confirm that **Local REST API** now appears in the left sidebar of Obsidian settings.
2. Click **Local REST API**.
3. Copy the value in the **API Key** field (a UUID in `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` format).

   ![Screenshot of the certificate and API key screen](images/obsidian-api-key.png)

> **Note**: The API key is sensitive information. Do not share it with third parties. If the key is leaked, you can regenerate it using the **Regenerate API Key** button in the plugin settings.

---

### 3. Verify Protocol and Port

The default settings work for most cases. Verify these default values:

| Setting | Default Value | Notes |
|---------|--------------|-------|
| **Protocol** | `https` | https recommended for security |
| **Port** | `27124` | Default port for https |
| **HTTP Port** | `27123` | Only when using http |

**When to change settings**:
- Only change if port `27124` conflicts with another application
- Most environments can use the defaults

---

### 4. Configure Daily Note Path

Set the location where Yasumaro saves web page records.

1. In the Yasumaro dashboard, open the advanced settings and find the **Daily Note Path** field (`obsidian_daily_path`).
2. Enter the path to your daily notes within your Vault. The Local REST API plugin itself has no such field.

Examples:

| Vault Structure | Daily Note Path Value |
|----------------|----------------------|
| Standard Daily Notes (`DailyNotes/2026-06-29.md`) | `DailyNotes` |
| `Journal` folder with date format | `Journal` |
| `092.Daily` folder | `092.Daily` |
| Monthly subfolder (`raw/2026-09/...`) | `raw/YYYY-MM` |

Match the path to your Daily Note plugin settings. If using Obsidian's built-in Daily Notes plugin, enter the folder name specified in the "New file location" setting.

If your daily notes are organized into monthly or yearly subfolders, you can use the `YYYY` / `MM` / `DD` placeholders. They are automatically replaced with the current year, month, and day when a record is saved, so you don't need to update the path every month.

To match your vault's own naming scheme for the file itself, use the **Daily Note Filename** field (`obsidian_daily_filename`) in the advanced settings (e.g., `YYYY-MM-DD-Yasumaro` produces `2026-06-29-Yasumaro.md`). Leave it empty to keep the default `YYYY-MM-DD.md`; the `.md` extension is added automatically. This field takes a single filename only ― values containing a path separator cannot be saved.

The path and filename are validated when saved: `..`, absolute paths, and URL-encoded equivalents are rejected.

---

### 5. Configure Yasumaro Dashboard and Test Connection

1. Right-click the Yasumaro extension icon in Chrome → select **Options** to open the dashboard.
2. In the "Initial Settings" panel, check **Use Obsidian**. The advanced fields (Protocol / Port / Daily Note Path) are inside a collapsed section.
3. Enter the following:

   | Field | Value |
   |-------|-------|
   | **Obsidian API Key** | The API key copied in step 2 |
   | **Protocol** | `https` (default; `http` also available) |
   | **Port** | `27124` (default; `27123` for `http`) |
   | **Daily Note Path** | The path confirmed in step 4 (e.g., `DailyNotes`) |
   | **Daily Note Filename** | Usually leave empty. Set only to change the file name (e.g., `YYYY-MM-DD-Yasumaro`) |
   | **Obsidian Host** | `127.0.0.1` (default; normally unchanged ― set a different host for setups like WSL2) |

   > **Note**: Plaintext HTTP is allowed only for loopback hosts (`localhost` / `127.0.0.1` / `::1`). Configuring HTTP against a non-loopback host is rejected ― use HTTPS in that case.

4. Click **Save**, then click **Test Obsidian**.
5. You should see "Success! Connected to Obsidian. Settings Saved.".

### Limitations of Appending

Yasumaro reads the daily note and writes back the whole content with the new entry added. When it can tell that the note changed after reading, it does not overwrite it: it retries once, and if the conflict persists it notifies you and adds the page to the pending list.

In the following cases it writes without checking for changes, so an edit you make to the same note in Obsidian at the same moment can be lost.

- The Local REST API plugin returns no ETag (a value identifying the file version)
- The returned ETag is weak (starts with `W/`)
- The note for the day is being newly created

---

### Troubleshooting

#### Certificate Error (Self-Signed Certificate)

The Local REST API plugin uses a self-signed certificate by default, which may trigger a Chrome certificate warning on the first connection.

**Steps to resolve (macOS / Windows)**:

1. Open `https://127.0.0.1:27124` in Chrome.
2. You will see a "Your connection is not private" warning.
3. Click **Advanced**.
4. Click **Proceed to 127.0.0.1 (unsafe)**.

On macOS, you can also double-click the downloaded `.cer` file to add it to the keychain, then open the certificate and set SSL trust to "Always Trust".

This tells Chrome to trust this local certificate for future connections from Yasumaro.

> **Important**: This action is specific to the Obsidian Local REST API, a local-only tool. **Never** ignore certificate warnings for general websites on the internet.

**If the certificate error persists**:
- Switch the protocol to `http` and port to `27123` in the Yasumaro dashboard (http does not perform certificate validation)
- Note that http traffic is unencrypted, so be mindful of local network security

#### HTTPS Fails Only in Firefox

Firefox uses its own certificate store, not the operating system's. A certificate registered in the macOS keychain or the Windows certificate store is not trusted by Firefox. An extension cannot bypass certificate validation, so do one of the following.

1. Confirm the protocol is `https` and the port is `27124`. Port `27123` is for http; using it with `https` fails.
2. Open `https://127.0.0.1:27124` in a new Firefox tab, choose **Advanced**, then **Accept the Risk and Continue** to add an exception. Then run "Test Obsidian" in the dashboard again.
3. Set `security.enterprise_roots.enabled` to `true` in `about:config`. Firefox then trusts certificates registered in the OS store.
4. Open Settings, Privacy & Security, Certificates, View Certificates, Authorities, Import, and import the certificate file downloaded in step 2. Enable trust for identifying websites.
5. If none of these works, set the protocol to `http` and the port to `27123`. The non-encrypted (HTTP) server must be enabled in the Local REST API plugin.

When the HTTPS connection test fails, the dashboard shows a link to accept the certificate. In Firefox it also shows guidance along the same lines.

#### Connection Timeout

If the test connection times out:

1. Ensure Obsidian is running.
2. Verify the Local REST API plugin is enabled.
3. Check that the URL and port are correct (default: `https://127.0.0.1:27124`).
4. Check if a firewall is blocking port `27124`.

#### Daily Note Path Not Recognized

1. Check the "New file location" setting in Obsidian's Daily Notes plugin configuration.
2. Ensure the path is relative to the Vault root (no leading `/`).
3. If using Japanese folder names, verify the folder name is correct.

---

### Reference Links

- [Local REST API Plugin (GitHub)](https://github.com/coddingtonbear/obsidian-local-rest-api)
- [Yasumaro on Chrome Web Store](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc)
- [Yasumaro GitHub Repository](https://github.com/armaniacs/yasumaro)
