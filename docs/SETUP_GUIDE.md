# 完全セットアップガイド / Complete Setup Guide - Yasumaro

[日本語](#日本語) | [English](#english)

---

## 日本語

### 目次
1. [必要なもの](#必要なもの)
2. [ステップ1: Obsidianのセットアップ](#ステップ1-obsidianのセットアップ)
3. [ステップ2: AI APIキーの取得](#ステップ2-ai-apiキーの取得)
4. [ステップ3: Chrome拡張機能のインストール](#ステップ3-chrome拡張機能のインストール)
5. [ステップ4: 拡張機能の設定](#ステップ4-拡張機能の設定)

### 必要なもの
- Obsidian: https://obsidian.md/
- Google Chrome ブラウザ
- AIプロバイダー (以下のいずれか、または複数。任意)
    - ブラウザ内蔵 AI（Chrome の Gemini Nano / Edge の Phi-mini）。API キー不要
    - OpenAI互換のAPIキー (Groq, OpenAI, Together AIなど)
    - Google アカウント (Gemini API用)
    - ローカルLLM (Ollama, LM Studioなど)

### ステップ1: Obsidianのセットアップ

詳細な手順（スクリーンショット付き・トラブルシューティング含む）は [Obsidian連携ガイド](OBSIDIAN_SETUP_GUIDE.md) を参照してください。

**概要**
1. Local REST APIプラグインをインストール・有効化: 設定 → コミュニティプラグイン → 閲覧 → 「Local REST API」を検索
2. APIキーをコピー: 設定 → Local REST API → 「API Key」をコピー

### ステップ2: AI APIキーの取得
使用したいAIに合わせてAPIキーを取得してください。

*   Google Gemini: https://aistudio.google.com/ から取得。
*   Groq (OpenAI互換): https://console.groq.com/keys から取得。
*   OpenAI: https://platform.openai.com/api-keys から取得。
*   ローカルLLM: キー不要の場合が多いですが、サーバーを起動しておく必要があります（例: `ollama serve`）。

### ステップ3: Chrome拡張機能のインストール

#### 方法A: Chrome Web Store からインストール（推奨）
1. [Chrome Web Store の Yasumaro ページ](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc) を開きます。
2. 「Chrome に追加」ボタンをクリックします。
3. 確認ダイアログで「拡張機能を追加」をクリックします。

ストア版は審査を経て公開されるため、GitHub Releases の最新版より反映が遅れる場合があります。

#### 方法B: Edge Add-ons からインストール
1. [Edge Add-ons の Yasumaro ページ](https://microsoftedge.microsoft.com/addons/detail/yasumaro-ai-browsing-lo/cajkdicmjjpmmohmiodmilmgkaeeonep) を開きます。
2. 「入手」ボタンをクリックします。
3. 確認ダイアログで「拡張機能を追加」をクリックします。

#### 方法C: GitHub Releases の zip を読み込む（Chrome / Brave など）
1. [最新リリース](https://github.com/armaniacs/yasumaro/releases/latest) から `yasumaro-<version>-chrome.zip` をダウンロードして展開します。
2. `chrome://extensions` を開きます。
3. 右上の「デベロッパーモード」をオンにします。
4. 「パッケージ化されていない拡張機能を読み込む」をクリックし、展開したフォルダを選択します。

#### 方法D: ソースからビルド（開発者向け）
1. `npm run build` を実行します。
2. `chrome://extensions` を開きます。
3. 右上の「デベロッパーモード」をオンにします。
4. 「パッケージ化されていない拡張機能を読み込む」をクリックし、`dist/chromium-mv3` フォルダを選択します。

### ステップ4: 拡張機能の設定
拡張機能のアイコンをクリックしてメイン画面を開きます。

#### メイン画面
- 現在開いているページのタイトルとURLが表示されます
- 「📝 今すぐ記録」ボタンで手動記録ができます
- 右上の「⚙」アイコンをクリックしてダッシュボード（設定画面）を開きます

#### 手動記録機能
- 自動記録の条件を満たさなくても、任意のタイミングでページを記録できます
- 重複チェックがないため、同じページを何度でも記録可能です
- 記録されるとChrome通知とステータスメッセージで確認できます
- ダッシュボードを開かずに記録する入口があります。いずれも追加の権限は不要です
  - アドレスバー: `y` と入力し、Space または Tab を押してから Enter で今のタブを記録します。ページの URL を読み取れない場合は「ページのURLを読み取れませんでした」と通知されます
  - キーボード: `Alt+Shift+Y` で今のタブを記録します
  - 右クリック: ページのコンテキストメニューから記録します
  - 成功時は記録した件名の通知で確認でき、失敗はパイプラインの通知方針に従います（二重通知しません）
  - http などの非セキュアなURLでは記録をスキップします
  - これらの入口では、ポップアップの通常の手動記録と同じ3つの判定(ドメインフィルター・プライバシーヘッダー判定・信頼ドメイン判定)を適用します。除外に当たるページは記録せず AI 送信も行いません。理由の通知からポップアップを開き「それでも記録」を使うと記録できます
- ステータスメッセージには「AI要約を記録しました (6.0秒 / AI: 2.2秒)」のように処理時間が表示されます
  - 最初の秒数（例: 6.0秒）は記録開始から完了までの合計時間です。ページ本文の取得、PIIマスキング、AI要約、Obsidian/ローカルへの保存まで、一連の処理全体にかかった時間を表します
  - 「AI: 」に続く秒数（例: 2.2秒）はそのうちAIプロバイダーへの要約リクエスト1回分にかかった時間です。AI要約が実行された場合に表示され、AIが何も生成しなかった場合は表示されません（ローカルAIによる要約でも、要約が実行されれば表示されます）

**「それでも記録」**
ポップアップの記録が判定で止まる場合に、利用者の操作で記録するボタンです。
- ドメインフィルターで除外したページでは、「📝 今すぐ記録」の代わりに表示されます
- プライベートページと検出されて止まった場合にも表示されます

押すと、ドメインフィルター・プライバシーヘッダー判定・信頼ドメイン判定を適用せずに記録します。

#### 選択範囲だけを記録する
ページの一部を選択した状態で、ポップアップの「📝 今すぐ記録」を押すか `Alt+Shift+Y` を押すと、選択した文章だけを本文として記録します。選択がなければページ全体を記録します。PII マスクと AI 要約は通常の記録と同じです。記録できるのは先頭の 10,000 字までです。

#### 自動保存を一時停止する
ポップアップの「一時停止」を押すと自動保存が 30 分止まります。押すたびに 30 分延び、上限は 120 分です。停止中はツールバーに残り分数が出ます。「再開する」で戻せます。停止中も手動記録は使えます。

#### 記録されなかった理由を確認する
直近の自動記録が見送られた場合は、ポップアップの「直近に記録されなかった理由」に、条件未達・同日重複・プライベートページ・パイプラインエラーの種別と連続回数が表示されます。詳しくは [記録条件](RECORDING_CONDITIONS.md) を参照してください。ブラウザ内蔵ビューアで開いた PDF の本文は記録できません。

#### ダッシュボードへのアクセス
右上の「⚙」アイコンをクリックすると、新しいタブでダッシュボードが開きます。初回セットアップや設定を見直す場合は、ダッシュボードの「Setup Wizard」ボタンからセットアップウィザードを再表示できます。ダッシュボードは左サイドバーのナビゲーションで構成されています。「パネルを分類で絞り込み」で、表示するパネルを分類ごとに絞れます。

**「設定」セクション**
- 初期設定: Obsidian接続設定、AIプロバイダー設定、ローカル Markdown 書き出し設定。このボタンは折りたたみ式で、以下のドメインフィルターから診断まではこの配下にまとめられており、押すまで表示されません。設定系パネルへのリンクやパネル内のジャンプでは自動で展開されます
- ドメインフィルター: ホワイトリスト/ブラックリストの管理
- AIプロンプト / Markdownテンプレート: プロンプトと書き出し形式の管理
- プライバシー: PIIマスク設定、プライベートページ検出の動作設定、マスターパスワード保護
- Content Cleansing / AI要約クレンジング: 保存前・要約前のコンテンツクレンジング設定
- Trust: ドメイン信頼度判定の設定
- CSP: AIプロバイダーの許可ドメイン確認
- タグ: タグ管理と正規化の提案
- 記録条件: 記録条件（滞在時間・スクロール深度）の設定
- 診断: 動作環境と取り込み状態の確認

**「データ」セクション**
- 履歴: 記録済みURLの一覧確認・全文検索・管理
- アーカイブ: 古い履歴の書き出しと復元
- 分析: タグクラスタ、ドメイン分析、類似記事クラスタ、セッション再生など（[データ分析ガイド](DATA_ANALYTICS_GUIDE.md)）

**監査ログ**: AI要約の生成・保存操作の記録は TSV でダウンロードできます（[監査ログガイド](AUDIT_LOG_GUIDE.md)）。

**振り返りサマリ**: 初期設定の「週次/月次振り返りサマリ」で「週次/月次サマリを自動生成する」をオンにすると、振り返りを Markdown ファイルとしてダウンロードします。
- 週次は終了した前週（月曜から日曜）が対象です。月曜 9 時ごろのほか、前週分が未生成なら定期確認でも作られます
- 月次は終了した前月が対象です。毎月 1 日 9 時ごろの自動生成には、前月 1 か月分の記録が入ります。発火のたびに翌月 1 日 9 時を予約し直すため、短い月の後も 1 日からずれません
- 「前週のサマリを生成」と「前月のサマリを生成」の手動ボタンも、トグルがオンのときだけ動きます
- トグルがオフ、プライバシー同意がない、その期間は生成済み、対象期間に履歴がない、のいずれかでは作られません。この場合、画面には理由に応じた文言が表示されます
- AI の要約に失敗した場合はファイルを保存せず生成済みにもしないため、ボタンを押すとやり直せます。自動生成は同じ期間への再送を 3 回までに抑え、3 回を超えた分は次の期間まで送りません。手動ボタンは何度でも試せます
- ダイジェストの作成では、期間内の記録の要約を設定中の AI プロバイダーに送ります

**「ツール」セクション**
- ログをエクスポート: 履歴のエクスポート（JSON/Markdown/CSV/DB）
- エクスポート / インポート: 設定の移行、ログの取り込み、暗号化バックアップ、GitHub Gist 同期

**「開発中の機能」セクション**（サイドバー最下部）
- 保存済みコレクション、履歴に聞く、調査レポート一発生成、Webhook エクスポート。仕様は変わる可能性があります。Webhook の宛先は https のループバックのみで、履歴からの再送は未対応です

#### 1. Obsidian設定
*   Obsidian API Key: ステップ1でコピーしたキーを入力。
*   Protocol/Port: デフォルト (`https`, `27124`) のままで通常はOKです。
*   Daily Note Path: デイリーノートが保存されているフォルダパスを指定します（例: `092.Daily` や `Journal`）。日付ファイル（`YYYY-MM-DD.md`）がこのフォルダ直下に作成/追記されます。年月フォルダで管理している場合は `raw/YYYY-MM` のように `YYYY`/`MM`/`DD` プレースホルダーを使うと、記録時点の年月日に自動置換されるため毎月の手動更新が不要になります。
*   Daily Note Filename: デイリーノートのファイル名テンプレート（`obsidian_daily_filename`）。空欄なら従来どおり `YYYY-MM-DD.md` です。`YYYY-MM-DD-Yasumaro` のように指定すると、`YYYY`/`MM`/`DD` の置換と拡張子 `.md` の自動付与が行われます。

> **接続テストが「接続できない」と表示するとき（自己署名証明書 / Firefox）**
>
> Local REST API は既定で HTTPS（自己署名証明書）を使うため、証明書を信頼していないと接続は失敗します。接続テストの失敗表示に **「ここをクリックして自己署名証明書を承認」** というリンクが出たら、リンク先に開かれる URL（設定中の Obsidian Host と Port）を新しいタブで開き、証明書の例外を追加してください。
>
> **Firefox を利用している場合**: Firefox は OS とは別の証明書ストアを使うため、OS に証明書を登録しても Firefox からは信頼されないことがあります。次のどちらかを実施してください。
> 1. 上のリンクの URL を新しいタブで開き、証明書の例外を追加する
> 2. 設定 → プライバシーとセキュリティ → 証明書 から CA 証明書をインポートする
>
> リンクが一切表示されない場合は、接続先の指定自体が違う可能性があります。設定画面の **Obsidian Host** と **Port** を確認してください。HTTP はループバックアドレス（`127.0.0.1` / `localhost`）にのみ許可されるため、リモートのホストには HTTPS が必要です。

#### 2. AIプロバイダー設定
「AI Provider」のプルダウンから使用するサービスを選択します。優先度1〜3位まで設定できるため、複数プロバイダーをフォールバック構成にできます。OpenAI公式APIには「OpenAI」を選択します。他社・ローカル用に「OpenAI Compatible」「OpenAI Compatible 2」の入力スロットがあり、Priority（Failover Order）リストはフォールバック順序を定めるものです（内部的には最大10スロットまで保持でき、画面には3行表示されます）。

> **Priority (Failover Order) のモデル名表示**: 優先度リスト（B分離型レイアウト）の各行のモデル名欄は、未入力のままでも実際に使用されるモデル名が表示されます（プロバイダの設定値、未設定ならカタログのデフォルト）。表示値をそのまま使う場合は欄を空のままにしてください。空欄のまま保存すると明示的なモデル指定として記録されず、常に最新のデフォルト設定が適用されます。自分で入力した値があればそちらが優先されます。

**A. Built-in AI（Chrome / Edge の内蔵 AI）**
*   API Key: 不要
*   対応ブラウザで該当するフラグを有効化し、モデルをダウンロード済みであれば利用できます。対応ブラウザは Chrome の Gemini Nano / Edge の Phi-mini です。
*   インターネット接続なしで動作し、データはデバイス外に送信されません
*   詳細は [Built-in AI 設定ガイド](BUILT_IN_AI_SETUP_GUIDE.md) を参照

**B. OpenAI（公式API）**
*   接続先は `https://api.openai.com/v1` に固定されています。URLの入力は不要です。
*   API Key: OpenAIのAPIキー。Model Name: 例 `gpt-6-luna`。
*   モデル名による分岐は行わず、`max_completion_tokens` を使用し、temperatureはモデルの既定値を使います。
*   接続テストは16トークンから開始し、length切断が続く場合のみ256/512/1024へ段階的に拡大します (設定済み上限の使用は公式系の最終手段のみ)。この上限は推論トークンを含み、接続テストも課金対象です。
*   接続テストには通常要約のアプリ内使用量記録や事前制限は適用されません。
*   既存の互換スロットで公式URLを使っている場合も、新しい送信方針を適用します。キー・モデル・優先順位・カスタムプロンプトを移動・統合しないため、互換1と2で別々の設定を維持できます。新しい「OpenAI」へ切り替える場合は、キーとモデルを設定し、必要な上限やプロンプトも確認してください。新しい設定項目を含まない過去の設定バックアップも読み込めます。

**OpenAI Compatible (Groqなど)**
*   Base URL: APIのエンドポイントURL。
    *   Groq: `https://api.groq.com/openai/v1`
*   注意: Anthropic のネイティブAPI（`https://api.anthropic.com/v1`）は OpenAI 互換ではないため、この設定では利用できません。Anthropic 系のモデルを使う場合は、OpenAI 互換のゲートウェイ/プロキシを経由して接続してください。
*   API Key: 各サービスのAPIキー。
*   Model Name: 使用するモデル名（例: `openai/gpt-oss-120b`, `gpt-4o-mini`）。

**C. Google Gemini**
*   API Key: GeminiのAPIキーを入力。
*   Model Name: `gemini-3.1-flash-lite` (推奨) など。保存済みの旧モデル名で接続テストが失敗し続けるときは、モデル欄の「推奨モデルに戻す」をクリックして保存すると保存済みの名前が未設定になり、同梱の推奨モデルに追従します（欄を空にして保存した場合は誤操作防止のため保存済みの値が保護されます）。

**D. OpenAI Compatible 2 (サブ設定)**
*   ローカルLLMなどを2つ目の設定として保存できます。
*   Base URL: 例 `http://127.0.0.1:11434/v1` (Ollama)
*   Model Name: 例 `llama3`

---

#### サポートされているAIプロバイダー
セキュリティ上の理由から、以下のドメインのみが公式にサポートされています。これら以外のドメインを「Base URL」に設定すると、通信がブロックされます。

| プロバイダー | 許可ドメイン |
| :--- | :--- |
| Google Gemini | `generativelanguage.googleapis.com` |
| OpenAI (公式) | `api.openai.com` |
| Anthropic (Claude) | `api.anthropic.com` |
| Groq | `api.groq.com` |
| Mistral AI | `mistral.ai`（`api.mistral.ai` は後方互換の別枠） |
| OpenRouter | `api.openrouter.ai`（オプトイン: CSPパネルでの権限許可が必要） |
| Hugging Face | `api-inference.huggingface.co`（オプトイン: CSPパネルでの権限許可が必要） |
| DeepSeek | `deepseek.com`（`api.deepseek.com` は後方互換の別枠） |
| Perplexity AI | `perplexity.ai`（オプトイン: CSPパネルでの権限許可が必要） |
| Sakuraクラウド (AI API) | `api.ai.sakura.ad.jp`（オプトイン: CSPパネルでの権限許可が必要） |
| その他 (LiteLLM対応) | `deepinfra.com`, `cerebras.ai`, `sambanova.ai`, `api.publicai.co`, `api.venice.ai`, `api.scaleway.ai`, `api.synthetic.new`, `api.stima.tech`, `nano-gpt.com`, `api.poe.com`, `llm.chutes.ai`, `api.abliteration.ai`, `api.llamagate.dev`, `api.gmi-serving.com`, `api.sarvam.ai`, `xiaomimimo.com` 等（いずれもオプトイン） |
| クラウドネイティブAI | `nebius.com`, `nscale.com`, `featherless.ai`, `galadriel.com`, `recraft.ai`（いずれもオプトイン） |
| 埋め込みAI | `jina.ai`, `voyageai.com`（いずれもオプトイン） |
| その他 | `volcengine.com`, `z.ai`, `wandb.ai`, `ai-gateway.helicone.ai`（いずれもオプトイン） |
| ローカル環境 | `localhost`, `127.0.0.1` |
| Built-in AI | ブラウザ内部 API のため CSP 対象外。API キー不要・オフライン動作 |

> **注意**: manifest の host_permissions はサブドメインに展開されないため、API への接続には上表のホストを使用してください。Mistral / DeepSeek は apex ドメイン（`mistral.ai` / `deepseek.com`）が許可対象であり、`api.*` は後方互換枠です。

#### オプトインプロバイダーの利用時の権限許可

OpenRouter、Hugging Face、Perplexity AI などのオプトインプロバイダーは、インストール時には接続権限が付与されていません。初回利用時はダッシュボードの CSP パネルで対象プロバイダーを選択し、表示される権限リクエストを許可してください。許可するとブラウザの実行時権限として登録され、以降はそのプロバイダーへの接続が可能になります。

---

設定を入力したら、「Save」で保存し、「Test Obsidian」・「Test AI」の各ボタンで接続を確認してください。AI テスト結果には prompt / response / error / hasContent などの通信内容詳細が表示され、接続調査に利用できます。

#### ローカルLLM (LM Studio / Ollama) の設定

ローカルLLMを使用する場合、AIプロバイダーには「OpenAI Compatible 2」を選択してください。

**LM Studio の場合**
*   Base URL: `http://127.0.0.1:1234/v1`
*   API Key: 不要（空欄）
*   Model Name: LM StudioのModelsタブで確認（例: `llama3.2`）
*   サーバーを起動後、ダッシュボードの「LM Studio」プリセットボタンをクリックで自動入力可能

**Ollama の場合**
*   Base URL: `http://localhost:11434/v1`
*   API Key: 不要（空欄）
*   Model Name: `ollama list` で確認（例: `llama3.2`, `mistral`）
*   サーバーを起動: `ollama serve`
*   ダッシュボードの「Ollama」プリセットボタンをクリックで自動入力可能

**詳しいセットアップ手順**
```bash
# Ollama インストール（macOS）
brew install ollama

# サーバー起動
ollama serve

# モデルの取得と確認
ollama pull llama3.2
ollama list
```

---

#### 3. ドメインフィルター設定
「ドメインフィルター」タブで、記録するドメインを制御できます。

**フィルターモードの選択**
- 無効: すべてのドメインを記録します
- ホワイトリスト: 指定したドメインのみ記録します
- ブラックリスト: 指定したドメインを除外して記録します

**ドメインリストの管理**
- 1行に1ドメインを入力します
- ワイルドカードも使用できます（例: `*.example.com`）
- 「サブドメインもマッチさせる」トグルをONにすると、`example.com` の登録が `sub.example.com` 等のサブドメインにも一致します（デフォルトOFF・ワイルドカード指定はトグルに関係なく利用可能）
- 現在開いているページのドメインを追加するには、ステータスパネル内のボタンまたはタグ入力欄を使用します
- wwwなどのサブドメインは自動的に除去されます（www.example.com → example.com）

**AI送信政策（ドメイン別）**
同じ画面の「AI送信政策（ドメイン別）」で、各サイトの本文を外部AIへ送るときの扱いをドメインごとに選べます。

- 送信を許可: そのまま送ります
- 要約なしで記録: AIへは送らず、要約なしで記録します
- マスク必須: PIIを必ずマスクしてから送ります

ドメインを入力して政策を選び「追加」を押すと保存されます。一覧の「削除」で解除できます。送信時刻・送信先・文字数・政策の判定はデバイス内の監査ログにのみ記録されます。

**初期設定**
- デフォルトはブラックリストモードで、一般的なサイト（Amazon、Google、Facebookなど）があらかじめ設定されています

#### 4. 設定のエクスポート・インポート
ダッシュボードの「ツール」→「エクスポート / インポート」パネルで設定のエクスポート・インポートを行います。

- エクスポート: 現在の設定を署名付きの JSON ファイル（暗号化なし）としてダウンロードします。ファイル名には日時が含まれます（例: `yasumaro-settings-20240101-120000.json`）。
  - 注意: APIキー（Obsidian API Key、各AIプロバイダーのAPI Key）はセキュリティ上の理由からエクスポートに含まれません。
- インポート: エクスポートしたJSONファイルを選択すると、設定内容のプレビューが表示されます。確認後「インポート」をクリックすると、現在の設定が上書きされます。
  - APIキーは上書きされず、既存の設定が保持されます。

また、同じパネル内で GitHub Gist 同期 の設定も行えます。端末の移行やバックアップにご活用ください（APIキーは別途再入力が必要です）。

#### 5. プライバシー設定
「プライバシー」タブで、プライバシーに関する詳細な動作を設定できます。

**プライバシー同意**: 初回起動時にデータ収集への同意確認が表示されます。同意しない場合は制限モードで動作し、記録は行われません。3回連続で拒否すると、以降30日間はモーダルが表示されなくなります（30日経過後に再表示、GDPR第7条準拠）（詳細: [PRIVACY.md](PRIVACY.md)）。

**初回起動の3択バナー**: ダッシュボードの初回表示で、始め方を選ぶバナーが表示されます。設定がなくても記録と検索は使えます。「まず試す」は設定なしで記録と検索を試す、「Obsidian連携」は保存先にObsidianを追加する、「AI要約」は要約の生成を有効にする選択肢です。「後で設定する」で閉じられます。

**本文（ページの内容）の保存** (`Dashboard → 設定 → コンテンツ保持設定`): ページ本文をローカルに保存するかをいつでも切り替えられます（デフォルト: オフ）。オフにしても既存の保存済み本文は削除されず、以後の新規記録のみ停止します。本文のみをまとめて削除したい場合は、同じセクションの保持ポリシーまたは「Purge content now」を使用してください。

**自動保存時のプライバシー動作** (`Dashboard → Privacy → Confirmation Settings`)
- save（デフォルト）: プライベートページを通常通り保存します
- skip: プライベートページを保存せず「スキップ済み」として履歴に残します。後から手動で保存することも可能です
- confirm: プライベートページ検出時にChrome通知で確認を求めます（「保存」または「スキップ」を選択）

**手動記録時のマスキング確認**: 手動保存時に、AIへの送信前にPIIマスキング結果を確認するダイアログを表示するかどうかを設定できます。

**マスターパスワード保護** (`Dashboard → Privacy → Master Password Protection`)
- 「マスターパスワード保護を有効にする」をオンにするとパスワード設定画面が表示されます
- 設定後は、保存している API キーがパスワードから導出した鍵で保護されます。暗号化バックアップの作成・復元にも必要です
- 設定のエクスポートファイルは API キーを含まない署名付き JSON ファイルです。マスターパスワード保護が有効で「エクスポート時に暗号化」がオン（既定はオン）の場合は、エクスポート時にパスワードを聞いて暗号化されたファイルが保存されます。チェックをオフにすると平文で保存されます。保護が無効の場合はチェックにかかわらず平文で保存されます。画面のチェック表示は保存値に連動します。API キーを含めて暗号化して持ち出すには [暗号化バックアップ](ENCRYPTED_BACKUP_USER_GUIDE.md) を使ってください
- パスワード強度は設定時にリアルタイム表示（Weak / Medium / Strong）で確認できます
- パスワードの設定・変更・解除を行っても、保存済みの API キーは再暗号化されて引き継がれるため、入力し直す必要はありません。復号できない項目が1つでもあると処理を中止し、既存のデータと画面の状態はそのまま残ります
- パスワード設定中に拡張機能がロックされていると、バックグラウンドの要約などは「ロック中」のエラーで失敗します。ダッシュボードでパスワードを入力して解除してください
- パスワード変更が中断した場合は、中断時と同じパスワードで再試行してください
- パスワードを忘れた場合の削除復旧: 旧パスワードなしでの維持はできません。ダッシュボード → Privacy → 「パスワードを忘れた場合」を押し、二重確認を通すと保護が無効化されAPIキーが削除されます。他の設定は残るため、削除後にAPIキーを再入力すれば復旧できます。削除済み鍵の復元はできません

**設定順序のおすすめ**: 保護の有効化は最後に行います。1. APIキー登録、2. 「Test Obsidian」「Test AI」で疎通確認、3. マスターパスワード保護の有効化、の順です。先に保護を有効にするとロック中の操作制限に当たり、疎通確認ができません。

**ロック中の制限**: マスターパスワード有効時は、設定直後からセッションがロックされます。ロック中は次の操作が抑止されます。
- 初期設定画面: APIキー欄と保存ボタンが無効化されます。画面上部の案内から Privacy パネルへ移動し、アンロックしてください
- AIテスト: 保存も送信も行わず、ロック中の案内が表示されます。既存の設定は変更されません
- 記録: ポップアップの「今すぐ記録」や保留分の一括保存は止まり、ダッシュボードへの導線が表示されます。バックグラウンドの要約も「ロック中」のエラーで失敗します

#### 6. AI要約クレンジング設定
`Dashboard → AI Summary Cleansing` で、AIに本文を送る前のノイズ除去を設定します。

- プリセット: `minimal`（3項目）/ `balanced`（9項目、デフォルト）/ `aggressive`（25項目）から選べます。個別のトグルを変更すると `custom` に切り替わります
- ドメイン別の上書き: 特定のサイトだけ設定を変えたい場合は、ドメインを追加してトグルを変更します。マッチは完全一致で、サブドメインは別サイト扱いです
- 除去内容の確認: 「詳細を表示」で、何がどの理由で何件除去されたか、およびクレンジング前後のテキスト差分を確認できます
- 誤削除の報告: 本文が消えすぎた場合は popup の「誤削除を報告」ボタンで記録できます。報告は端末内にのみ保存され、外部送信されません

詳細は [クレンジングのカスタマイズガイド](CLEANSING_CUSTOMIZATION_GUIDE.md) と [クレンジングの順番](CLEANSING_ORDER.md) を参照してください。

#### 7. ダッシュボード（履歴管理）
`Dashboard → 履歴` パネルで、記録されたURLの履歴を確認・管理できます。履歴データはデバイス上の SQLite DB（OPFS）にローカル保存されるため、Obsidian未設定でも利用できます。サイドバーの セッション再生 パネルで、読みかけたページの足跡を再生し、翌日に読みかけを通知できます（詳細は「その他の機能」の「セッション再生」を参照）。

**主な機能**
- 全文検索: 検索ボックスにキーワードを入力すると、URL・タイトル・AI要約全体をFTS5で高速検索できます
- スター: よく参照するページにスターを付けて後から素早く探せます
- AI要約の作り直し: エントリヘッダーの「AI要約を作り直す」ボタンで、クレンジング緩和3択（現在の設定 / やや緩い / 最も緩い）を選んで既存行の要約を再生成できます（新規行は増えません）。詳細は [AIによる自動要約ガイド](AI_SUMMARY_GUIDE.md) を参照
- 選択一括操作: 各エントリのチェックボックスで複数選択すると、選択バーに「AI要約を作り直し」と「選択した記事を削除」が表示されます。削除はその場の件数付き2段階確認（「本当に削除する」／キャンセル）付きで、最初の失敗で中断します。一括再生成は現在の設定で逐次実行し、成功・失敗件数（実行中の行はスキップ件数として区別）をトースト表示します（再生成の緩和3択・force は一括では使えません。個別ヘッダーから実行してください）
- 削除: 個別エントリを物理削除（GDPR Art.17準拠）。「すべてのデータを削除」で全件一括削除も可能です
- 選択行にスター: 複数選択した行にまとめてスターを付けます。確認画面でプライベート判定の件数が表示され、「プライベート判定を除いて適用」も選べます。適用後は「取り消す」で元に戻せます

**タグ正規化の提案**（`Dashboard → タグ` パネル）
タグの正規化ルールで変わる保存済みタグを「正規化の提案」の「提案を表示」で一覧し、「適用」で記録のタグを書き換えます。「取消」で元に戻せます。

**保存済みコレクション / 履歴に聞く / 調査レポート一発生成（開発中の機能）**
サイドバー最下部の「開発中の機能」に並ぶ独立したパネルです。
- 保存済みコレクション（`Dashboard → 保存済みコレクション`）: 検索条件（語・タグ・期間）に名前を付けて保存します。一覧の「呼び出す」はパネル内の下書きに条件を復元します（履歴一覧への適用はしません）。「改名」「複製」「削除」で管理できます
- 自動タグ規則（同パネル内）: 条件（ドメイン末尾・URL・件名のいずれか1つ以上）と付与するタグ、優先度を登録します。新規記録のURL・件名が条件に合うと自動でタグが付きます（AIタグの後に追加され、重複は1つにまとめます）。規則の無効化・削除は今後の付与を止めます。誤って付いた場合は規則の「適用を取り消す」で、付与記録からタグを外せます
- 履歴に聞く（`Dashboard → 履歴に聞く`）: 対象コレクション（既定は「すべての記録」）を選んで質問を入力し「聞く」を押すと、端末内のモデルが記録の抜粋を根拠に答えます。根拠3件のリンクから元の記録に移動できます。該当する記録がない場合は「分かりません」と表示されます。外部には送信しません。回答中にもう一度押しても二重実行しません。失敗時は理由が表示されるので、もう一度「聞く」で再試行できます。要求は最大60秒で打ち切られます
- 調査レポート一発生成（`Dashboard → 調査レポート一発生成`）: 対象コレクションを選んで「レポートを生成」を押すと、要旨・時系列・引用・未読穴の4節からなる Markdown を生成します。「Obsidianにも送る」を選ぶとObsidianにも書き出します。要旨は保存済み要約だけを使い、本文そのものは入りません。引用の番号付きリンクから元の記録に飛べます。要約のない記録は未読穴に並びます。条件に合う記録がない場合は理由が表示されファイルは作られません。対象を選び直してもう一度押すと再送できます。対象は古い順に200件に絞られます。Obsidian送信の失敗時は理由が表示されます

**絞り込み**
- 全文検索: 検索ボックスにキーワードを入力すると、URL・タイトル・AI要約全体をFTS5で高速検索できます
- 日付絞り込み: カレンダーで記録日を指定して絞り込めます
- タグ絞り込み: タグで履歴を絞り込めます。並べ替え表示にも対応しています
- 保留セクション: プライバシー検出によりスキップされたページは保留セクションに表示されます。各エントリに「今すぐ記録」「AI要約なしで記録」「完全に削除」の操作ボタンがあります

**プライバシーモードバッジ**
各履歴エントリには保存時に使用したプライバシーモードを示すバッジが表示されます。バッジの種類は Local Only / Full Pipeline / Masked Cloud / Cloud Only の4つです。設定を変更した後でも、過去のエントリがどのモードで処理されたか一覧から確認できます。

**保持ポリシー**: デフォルトでは無制限に保持されます（自動削除なし）。設定画面の「閲覧履歴 保持ポリシー」から保持期間（30〜365日）と最大件数（1,000〜100,000件）を任意で設定できます。

**モバイルChrome / OPFS非対応環境**: OPFS が利用できない端末では、IndexedDB VFS を経由し、さらに `chrome.storage.local` への自動フォールバックが有効になります（詳細: [STORAGE_MODES.md](STORAGE_MODES.md)）。

---

## English

### 📋 Table of Contents
1. [Prerequisites](#prerequisites)
2. [Step 1: Obsidian Setup](#step-1-obsidian-setup)
3. [Step 2: Get AI API Key](#step-2-get-ai-api-key)
4. [Step 3: Install Chrome Extension](#step-3-install-chrome-extension)
5. [Step 4: Configure Settings](#step-4-configure-settings)

### Prerequisites
- **Obsidian**: https://obsidian.md/
- **Google Chrome** or another Chromium-based browser (Microsoft Edge, Brave, etc.)
- **AI Provider** (Any of the following; optional)
    - Built-in AI (Chrome's Gemini Nano / Edge's Phi-mini). No API key required
    - OpenAI Compatible Provider (Groq, OpenAI, etc.)
    - Google Account (for Gemini)
    - Local LLM (Ollama, LM Studio, etc.)

### Step 1: Obsidian Setup

For detailed instructions with screenshots and troubleshooting, see the [Obsidian Integration Guide](OBSIDIAN_SETUP_GUIDE.md).

Summary:
1. **Install and enable Local REST API Plugin**: Settings → Community Plugins → Browse → Search "Local REST API"
2. **Copy API Key**: Settings → Local REST API → Copy the "API Key"

### Step 2: Get AI API Key
*   **Built-in AI**: No API key needed (requires a supported browser, enabled flags, and downloaded model; see [Built-in AI Setup Guide](BUILT_IN_AI_SETUP_GUIDE.md))
*   **Groq (Recommended)**: https://console.groq.com/keys
*   **OpenAI**: https://platform.openai.com/api-keys
*   **Anthropic**: https://console.anthropic.com/
*   **Google Gemini**: https://aistudio.google.com/
*   **Local LLM**: No API key needed (start your server, e.g., `ollama serve`)

### Step 3: Install Chrome Extension

#### Option A: Install from Chrome Web Store (Recommended)
1. Open the [Yasumaro page on Chrome Web Store](https://chromewebstore.google.com/detail/yasumaro-ai-browsing-logg/cpeammcnmfpmlkidciiobmnjnhfkmjlc).
2. Click "Add to Chrome".
3. Click "Add extension" in the confirmation dialog.

Store releases go through review, so they may lag behind the latest GitHub Releases build.

#### Option B: Install from Edge Add-ons
1. Open the [Yasumaro page on Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/yasumaro-ai-browsing-lo/cajkdicmjjpmmohmiodmilmgkaeeonep).
2. Click "Get".
3. Click "Add extension" in the confirmation dialog.

#### Option C: Load the GitHub Releases zip (Chrome / Brave, etc.)
1. Download `yasumaro-<version>-chrome.zip` from the [latest release](https://github.com/armaniacs/yasumaro/releases/latest) and unzip it.
2. Open `chrome://extensions`.
3. Enable "Developer mode" (top right).
4. Click "Load unpacked" and select the unzipped folder.

#### Option D: Build from Source (For Developers)
1. Run `npm run build`.
2. Open `chrome://extensions`.
3. Enable "Developer mode" (top right).
4. Click "Load unpacked" and select the `dist/chromium-mv3` folder.

### Step 4: Configure Settings
Click the extension icon to open the main screen.

#### Main Screen
- Current page title and URL are displayed
- "📝 Record Now" button allows manual recording
- Click the "⚙" icon in the top right to open the Dashboard (settings)

#### Manual Recording Feature
- Record any page at any time, regardless of automatic recording conditions
- No duplicate URL restrictions - record the same page multiple times
- Chrome notifications and status messages confirm successful recording
- The status message shows processing time, e.g. "AI summary recorded (6.0s / AI: 2.2s)"
  - The first number (e.g. 6.0s) is the total time from starting the recording to completion ― covering content extraction, PII masking, AI summarization, and saving to Obsidian/local storage
  - The number after "AI: " (e.g. 2.2s) is the time spent on a single summarization request to the AI provider. It appears whenever an AI summary was actually produced, and is omitted when the AI produced nothing (this applies to local-AI summaries as well: if a summary ran, the time is shown)

**"Record Anyway"**
This button lets you record when a check would stop recording from the popup.
- On a page excluded by the domain filter, it is shown instead of "📝 Record Now"
- It is also shown when recording stops because the page was detected as private

Pressing it records without applying the domain filter, privacy header, or trust-domain checks.

#### Recording without opening the Dashboard
No extra permission is needed.
- **Address bar**: type `y`, press Space or Tab, then Enter to record the current tab. If the page URL cannot be read, a "Cannot read the page URL" notification is shown
- **Keyboard**: press `Alt+Shift+Y`
- **Right-click**: use the page context menu

These entry points apply the same three checks as the popup's normal manual record (domain filter, privacy-header verdict, trusted-domain verdict). A page matching an exclusion is not recorded and is never sent to AI. Open the popup from the notice and use "Record anyway" to record it.

#### Recording only a selection
Select part of a page, then press "📝 Record Now" in the popup or `Alt+Shift+Y` to record only the selected text. With no selection, the whole page is recorded. PII masking and AI summarization work as usual. Up to the first 10,000 characters are recorded.

#### Pausing auto-save
"Pause auto-save" in the popup stops automatic recording for 30 minutes. Each press adds 30 minutes, up to 120. The toolbar badge shows the remaining minutes. "Resume now" ends the pause. Manual recording still works while paused.

#### Why a page was not recorded
When the latest automatic recording was skipped, "Why the last page was not recorded" in the popup shows the reason (condition not met, same-day duplicate, private page, or pipeline error) and how many times in a row. See [Recording Conditions](RECORDING_CONDITIONS.md). The text of a PDF opened in the browser's built-in viewer cannot be recorded.

#### Accessing the Dashboard
Click the "⚙" icon in the top right to open the Dashboard in a new tab. For the initial setup or a settings review, reopen the setup wizard anytime with the "Setup Wizard" button in the dashboard. The Dashboard is organized as a left sidebar. "Filter panels by category" narrows the panels shown.

**Settings section**
- **Initial Setup**: Obsidian connection settings, AI provider settings, and local Markdown export settings. This button is collapsible: Domain Filter through Diagnostics below are grouped under it and hidden until you click it. They expand automatically when you follow a link to a settings panel or jump between panels
- **Domain Filter**: Manage whitelist/blacklist rules
- **AI Prompt** / **Markdown Template**: Manage prompts and export formats
- **Privacy**: PII masking settings, private page detection behavior, and master password protection
- **Content Cleansing** / **AI Summary Cleansing**: Content cleansing settings applied before saving / before AI summarization
- **Trust**: Domain trust evaluation settings
- **CSP**: View allowed AI provider domains
- **Tags**: Tag management and normalization proposals
- **Recording Conditions**: Configure recording thresholds (visit duration, scroll depth)
- **Diagnostics**: Environment and capture status

**Data section**
- **History**: View, full-text search, and manage recorded URL history
- **Archive**: Export and restore old history
- **Analytics**: Tag Cluster, Domain Analysis, Similar Stories, Session Playback, and more ([Data Analytics Guide](DATA_ANALYTICS_GUIDE.md))

**Audit Log**: Records of AI summary generation/save operations can be downloaded as TSV ([Audit Log Guide](AUDIT_LOG_GUIDE.md)).

**Review summary**: Turn on "Auto-generate weekly/monthly summaries" under "Weekly/Monthly Review Summary" in Initial Setup to download reviews as Markdown files.
- The weekly summary covers the completed previous week (Monday to Sunday). It is created around 9:00 on Monday, or by a periodic check while that week is still missing
- The monthly summary covers the completed previous month. The automatic run around 9:00 on the 1st contains the full previous month of records. Every firing re-reserves 9:00 on the 1st of the next month, so short months never push it off the 1st
- The manual buttons "Generate last week's summary" and "Generate last month's summary" also work only while the toggle is on
- Nothing is created when the toggle is off, privacy consent is missing, the period was already generated, or it has no history. The screen then shows a message for the reason
- When AI summarization fails, no file is saved and the period is not marked generated, so pressing the button retries it. Automatic runs resend for the same period at most 3 times and skip further sends until the next period. The manual buttons can be tried any number of times
- To build the digest, the summaries of the records in the period are sent to your configured AI provider

**Tools section**
- **Export Logs**: Export history (JSON/Markdown/CSV/DB)
- **Export / Import**: Settings transfer, log import, encrypted backup, and GitHub Gist sync

**In Development section** (bottom of the sidebar)
- Saved collections, Ask history, One-shot research report, and Webhook Export. Their behavior may change. Webhook destinations are https loopback only, and resending from the history is not supported

#### 1. Obsidian Settings
*   **Obsidian API Key**: Paste the key from Step 1.
*   **Daily Note Path**: Enter the folder path where your daily notes are stored (e.g., `092.Daily`). If you organize notes into monthly subfolders, you can use `YYYY`/`MM`/`DD` placeholders, e.g. `raw/YYYY-MM`, which are automatically replaced with the current date so you never need to update the path manually.
*   **Daily Note Filename**: Filename template for the daily note (`obsidian_daily_filename`). Leave empty for the default `YYYY-MM-DD.md`. A value like `YYYY-MM-DD-Yasumaro` gets the `YYYY`/`MM`/`DD` substitution and an automatic `.md` extension.

> **When the connection test reports that it cannot connect (self-signed certificate / Firefox)**
>
> The Local REST API uses HTTPS with a self-signed certificate by default, so the connection fails until the certificate is trusted. When a failed test shows a **"Click here to accept self-signed certificate"** link, open the URL it points at (your configured Obsidian Host and Port) in a new tab and add the certificate exception.
>
> **If you use Firefox**: Firefox keeps its own certificate store, separate from the OS one, so a certificate installed on the operating system can still be untrusted in Firefox. Do one of the following:
> 1. Open the link's URL in a new tab and add a certificate exception
> 2. Import the CA certificate under Settings → Privacy & Security → Certificates
>
> If no link is shown at all, the endpoint itself is probably misconfigured ― check **Obsidian Host** and **Port** in the settings. Plain HTTP is allowed on loopback addresses only (`127.0.0.1` / `localhost`), so a remote host requires HTTPS.

#### 2. AI Provider Settings
Select your preferred provider from the dropdown. You can configure up to three priority ranks for fallback between providers. Select "OpenAI" for the official OpenAI API. The settings screen also has two compatible input slots ("OpenAI Compatible" and "OpenAI Compatible 2"), and the Priority (Failover Order) list defines the fallback order (up to 10 slots are kept internally; the screen shows 3 rows).

> **Priority (Failover Order) model display**: In the priority list (layout B), each row's model field shows the model that will actually be used even when left empty (the provider's stored setting, or the catalog default if unset). Leave the field empty to always use the latest default settings ― an empty field is not saved as an explicit model. A value you type yourself takes precedence.

*   **Built-in AI**: Chrome's Gemini Nano or Edge's Phi-mini. No API key required; works offline once the model is downloaded and flags are enabled.
    *   See the [Built-in AI Setup Guide](BUILT_IN_AI_SETUP_GUIDE.md) for details.
*   **OpenAI**: The official API uses the fixed endpoint `https://api.openai.com/v1`; no URL input is needed. Enter your OpenAI API key and model ID (e.g. `gpt-6-luna`). Requests use `max_completion_tokens` and omit temperature for every model name. Connection tests start at 16 tokens and grow stepwise to 256/512/1024 only on continued length cutoffs, with the configured budget as the official-only last resort; the configured budget covers reasoning tokens, and connection tests are billable. They do not pass through the normal summary usage accounting or pre-flight limits.
    *   Existing compatible slots pointing to the official origin use the same request policy without moving or merging credentials, models, priorities, or custom prompts. The two legacy slots remain independent. To switch to the new OpenAI entry, configure its key and model and check its budget and prompt settings. Older settings backups without the new fields remain importable.
*   **OpenAI Compatible**: Supports Groq and other compatible services. Note: Anthropic's native API is not OpenAI-compatible and cannot be used here; access Anthropic-class models via an OpenAI-compatible gateway/proxy.
    *   **Base URL**: e.g., `https://api.groq.com/openai/v1`
    *   **API Key**: Your provider's key.
    *   **Model Name**: e.g., `openai/gpt-oss-120b`, `gpt-4o-mini`.
*   **Google Gemini**: Enter API Key and Model (e.g., `gemini-3.1-flash-lite`).
*   **OpenAI Compatible 2**: Use this for a secondary provider like a local LLM (`http://localhost:11434/v1`).

#### 💡 Local LLM (LM Studio / Ollama) Setup

To use a local LLM, select "OpenAI Compatible 2" as your AI provider.

**LM Studio:**
*   **Base URL**: `http://127.0.0.1:1234/v1`
*   **API Key**: Not required (leave empty)
*   **Model Name**: Check in LM Studio's Models tab (e.g., `llama3.2`)
*   After starting the server, click the "LM Studio" preset button in the dashboard for auto-fill

**Ollama:**
*   **Base URL**: `http://localhost:11434/v1`
*   **API Key**: Not required (leave empty)
*   **Model Name**: Check with `ollama list` (e.g., `llama3.2`, `mistral`)
*   Start server: `ollama serve`
*   Click the "Ollama" preset button in the dashboard for auto-fill

Setup instructions:
```bash
# Install Ollama (macOS)
brew install ollama

# Start server
ollama serve

# Pull and list models
ollama pull llama3.2
ollama list
```

---

#### 💡 Supported AI Providers
For security reasons, only the following domains are officially supported. Connections to other domains will be blocked.

| Provider | Allowed Domain |
| :--- | :--- |
| **Google Gemini** | `generativelanguage.googleapis.com` |
| **OpenAI (Official)** | `api.openai.com` |
| **Anthropic (Claude)** | `api.anthropic.com` |
| **Groq** | `api.groq.com` |
| **Mistral AI** | `mistral.ai` (`api.mistral.ai` is a legacy-compat separate entry) |
| **OpenRouter** | `api.openrouter.ai` (opt-in: permission grant in the CSP panel required) |
| **Hugging Face** | `api-inference.huggingface.co` (opt-in: permission grant in the CSP panel required) |
| **DeepSeek** | `deepseek.com` (`api.deepseek.com` is a legacy-compat separate entry) |
| **Perplexity AI** | `perplexity.ai` (opt-in: permission grant in the CSP panel required) |
| **Sakura Cloud (AI API)** | `api.ai.sakura.ad.jp` (opt-in: permission grant in the CSP panel required) |
| **LiteLLM Providers** | `deepinfra.com`, `cerebras.ai`, `sambanova.ai`, `api.publicai.co`, `api.venice.ai`, `api.scaleway.ai`, `api.synthetic.new`, `api.stima.tech`, `nano-gpt.com`, `api.poe.com`, `llm.chutes.ai`, `api.abliteration.ai`, `api.llamagate.dev`, `api.gmi-serving.com`, `api.sarvam.ai`, `xiaomimimo.com` (all opt-in) |
| **Cloud Native AI** | `nebius.com`, `nscale.com`, `featherless.ai`, `galadriel.com`, `recraft.ai` (all opt-in) |
| **Embedding AI** | `jina.ai`, `voyageai.com` (all opt-in) |
| **Other** | `volcengine.com`, `z.ai`, `wandb.ai`, `ai-gateway.helicone.ai` (all opt-in) |
| **Local Environments** | `localhost`, `127.0.0.1` |
| **Built-in AI** | Browser-internal API, not subject to CSP. No API key required, works offline |

> **Note**: Manifest host_permissions do not expand to subdomains, so use the hosts in the table above for API connections. For Mistral / DeepSeek the apex domains (`mistral.ai` / `deepseek.com`) are the allowlisted ones; `api.*` is a legacy-compat entry.

#### Granting permission for opt-in providers

Opt-in providers such as OpenRouter, Hugging Face, and Perplexity AI are not granted connection permission at install time. On first use, select the provider in the dashboard **CSP** panel and approve the permission request shown there. Once granted, the origin is registered as a runtime permission and connections to that provider work from then on.

---

Click **"Save"** to save, then **"Test Obsidian"** and **"Test AI"** to verify each connection. The AI test result displays communication details such as prompt, response, error, and hasContent, which are useful for troubleshooting connections.

#### 3. Domain Filter Settings
In the "Domain Filter" tab, you can control which domains to record.

**Filter Mode Selection**:
- **Disabled**: Record all domains
- **Whitelist**: Only record specified domains
- **Blacklist**: Record all domains except those specified

**Domain List Management**:
- Enter one domain per line
- Wildcards are supported (e.g., `*.example.com`)
- With the "Match subdomains too" toggle ON, an `example.com` entry also matches subdomains like `sub.example.com` (default OFF; wildcard patterns work regardless of the toggle)
- To add the currently open page's domain, use the buttons in the status panel or the tag input field
- Subdomains like www are automatically removed (www.example.com → example.com)

**AI Send Policy (per domain)**:
In "AI Send Policy (per domain)" on the same screen, choose per domain how page text is handled when it would be sent to an external AI.

- **Allow sending**: Send as is
- **Record without summary**: Do not send to the AI; record without a summary
- **Mask required**: Always mask PII before sending

Enter a domain, pick a policy, and press "Add" to save it. Use "Remove" in the list to clear it. The send time, destination, character count, and policy verdict are recorded only in the on-device audit log.

**Initial Settings**:
- Default is blacklist mode with common sites (Amazon, Google, Facebook, etc.) pre-configured

#### 4. Export / Import Settings
Go to the **Tools → Export / Import** panel in the dashboard to export or import settings.

- **Export**: Downloads the current settings as a signed, unencrypted JSON file. The filename includes a timestamp (e.g., `yasumaro-settings-20240101-120000.json`).
  - **⚠️ Note**: For security reasons, API keys (Obsidian API Key and AI provider API keys) are NOT included in the export.
- **Import**: Select a previously exported JSON file. A preview of the settings is shown before applying. Click "Import" to overwrite the current settings.
  - API keys are NOT overwritten - existing settings are preserved.

The same panel also contains **GitHub Gist Sync** settings. Useful for migrating settings to another device or creating backups (you will need to re-enter API keys).

#### 5. Privacy Settings
In the "Privacy" tab, you can configure detailed privacy behavior.

**Privacy Consent**: On first launch, a consent prompt appears for data collection. If you decline, the extension operates in restricted mode and no recording takes place. After 3 consecutive declines, the prompt is suppressed for 30 days (then reappears, GDPR Article 7 compliance. See [PRIVACY.md](PRIVACY.md) for details).

**First-run 3-choice banner**: On the first dashboard visit, a banner lets you choose how to start. Recording and search work without any setup. "Try first" tries recording and search with no setup, "Obsidian integration" adds Obsidian as a destination, and "AI summary" enables summary generation. "Set up later" dismisses it.

**Storing page content (body text)** (`Dashboard → Settings → Content Retention Settings`): You can toggle whether page body text is stored locally at any time (default: off). Turning it off does not delete already-stored content; it only stops future recordings. To delete stored body text in bulk, use the retention policy or "Purge content now" in the same section.

**Auto-save Privacy Behavior** (`Dashboard → Privacy → Confirmation Settings`):
- **save (default)**: Saves private pages as usual
- **skip**: Does not save private pages; they appear as "Skipped" in history for later manual save
- **confirm**: Shows a Chrome notification asking for confirmation (Save or Skip) when a private page is detected

**Manual Recording Masking Confirmation**: Configure whether to show a dialog to review PII masking results before sending to AI during manual saves.

**Master Password Protection** (`Dashboard → Privacy → Master Password Protection`):
- Turn on "Enable master password protection" to set a password
- Stored API keys are then protected with a key derived from the password. It is also required to create and restore encrypted backups
- Settings export files are signed JSON without API keys. With master password protection enabled and "Encrypt settings on export" on (default: on), exporting asks for the password and saves an encrypted file. Turn the checkbox off for plaintext export. With protection disabled, exports are always plaintext. The checkbox reflects the saved value. To take data out encrypted including API keys, use [Encrypted Backup](ENCRYPTED_BACKUP_USER_GUIDE.md)
- Password strength is shown in real time during setup (Weak / Medium / Strong)
- Setting, changing, or removing the master password re-encrypts and keeps your stored API keys, so you do not need to enter them again. If even one item cannot be decrypted, the operation is aborted and existing data and the screen state are left unchanged
- While the extension is locked with a master password, background operations such as summarization fail with a "locked" error. Enter the password in the dashboard to unlock
- If a password change is interrupted, retry it with the same password you used originally
- Forgot-password recovery by deletion: keeping protection without the old password is not possible. Press the forgot entry under Dashboard → Privacy and confirm twice to disable protection and delete the API keys. Other settings are kept, so re-enter the API keys afterwards to recover. Deleted keys cannot be restored

**Recommended setup order**: Enable protection last. 1. Register the API key, 2. verify with "Test Obsidian" and "Test AI", 3. enable master password protection. Enabling protection first blocks the connection checks behind the locked-state restrictions.

**Locked-state restrictions**: With a master password set, the session starts locked. While locked, the following operations are held back.
- Initial Setup screen: API key fields and Save buttons are disabled. Follow the on-screen notice to the Privacy panel and unlock
- AI test: Nothing is saved or sent; a locked-state notice is shown instead. Existing settings are left unchanged
- Recording: The popup "Record Now" button and bulk pending saves are held back with a dashboard guide. Background summarization also fails with a "locked" error

#### 6. AI Summary Cleansing Settings
In `Dashboard → AI Summary Cleansing`, configure the noise removal applied before page text is sent to the AI.

- **Presets**: Choose `minimal` (3 rules), `balanced` (9 rules, default), or `aggressive` (25 rules). Changing any individual toggle switches the preset to `custom`
- **Per-site overrides**: To change settings for a specific site only, add the domain and adjust its toggles. Matching is exact; subdomains are treated as separate sites
- **Review what was removed**: "Show details" reveals what was removed, by which rule, how many elements, and the text diff before and after cleansing
- **Report mis-deletions**: If too much body text was removed, use the "Report Cleansing Feedback" button in the popup. Reports are stored on-device only and never transmitted

See the [Cleansing Customization Guide](CLEANSING_CUSTOMIZATION_GUIDE.md) and [Cleansing Order](CLEANSING_ORDER.md) for details.

#### 7. Dashboard (History Management)
In the `Dashboard → History` panel, you can view and manage your recording history. History data is stored locally in a SQLite DB (OPFS) on your device, so it works even without Obsidian configured. The sidebar's **Session Playback** panel replays the trail of pages you walked away from and reminds you of unread ones on the following day (see "Session Playback" under Additional Features).

**Key features**:
- **Full-text search**: Type keywords in the search box to search across URLs, titles, and AI summaries using FTS5
- **Star**: Star frequently referenced pages to find them quickly later
- **Regenerate AI summary**: The "Regenerate AI summary" button in each entry header rebuilds the summary in place (no new row) with a cleansing-loosening choice of three (Current settings / Looser / Loosest). See the [AI Summarization Guide](AI_SUMMARY_GUIDE.md) for details
- **Bulk selection actions**: Check the box on multiple entries to reveal **"Regenerate AI summaries"** and **"Delete selected articles"** in the selection bar. Bulk delete confirms inline in the bar with the count ("Delete now" / Cancel) and stops at the first failure. Bulk regenerate runs sequentially with current settings and toasts succeeded/failed counts (rows already running are reported as skipped; the loosening choices and force option are header-only ― use the per-entry header for those)
- **Delete**: Physically delete individual entries (GDPR Art.17 compliant). "Delete All Data" removes everything at once
- **Star selected rows**: Star all checked rows at once. The confirmation shows how many are judged private and offers "Apply excluding private". "Undo" reverts it after applying

**Tag normalization proposals** (`Dashboard → Tags` panel):
"Show proposals" under "Normalization Proposals" lists stored tags that would change under the tag normalization rules. "Apply" rewrites the tags on your records and "Undo" reverts it.

**Saved collections / Ask history / One-shot research report (in development)**:
These are standalone panels under "In Development" at the bottom of the sidebar.
- **Saved collections** (`Dashboard → Saved collections`): Name a search condition (terms, tags, period) and save it. "Recall" restores it into the panel's draft (it does not apply to the history list). "Rename", "Duplicate", and "Delete" manage the list. "Send to collection" in the history panel packs the current filters (term, tag, single day) into the collections draft without saving there; empty filters and custom date ranges are refused with a reason shown in the history panel
- **Auto-tag rules** (same panel): Register a condition (domain suffix, URL, and/or title) with a tag and a priority. New records whose URL or title matches get the tag automatically (appended after AI tags, deduplicated). Disabling or deleting a rule stops future tagging. "Undo apply" on a rule removes its tag from the tagged records
- **Ask history** (`Dashboard → Ask history`): Pick a target collection (default: all records), enter a question, and press "Ask". An on-device model answers from excerpts of your records, and the links to the three supporting records open the originals. If nothing matches, it answers that it does not know. Nothing is sent externally. Pressing again while answering does not run it twice. On failure a reason is shown, so press "Ask" again to retry. Requests time out after 60 seconds
- **One-shot research report** (`Dashboard → One-shot research report`): Pick a target collection and press "Generate report" to build a Markdown report with four sections (summary, timeline, citations, unread gaps). Choose "Also send to Obsidian" to write it to Obsidian too. The summary uses only stored summaries, never the full body text. Numbered citation links jump to the original records. Records without a summary land in the unread gaps. With no matching records a reason is shown and no file is created. Pick the target again and press once more to resend. Targets are capped at 200 records, oldest first. Obsidian send failures show a reason

**Filtering**:
- **Full-text search**: Type keywords in the search box to search across URLs, titles, and AI summaries using FTS5
- **Date filtering**: Narrow records down by recording date with the calendar
- **Send to collection**: The calendar bar button sends the current term/tag/single-day filter to the Saved collections draft (naming and saving happen there). With no filter, or with a custom date range selected, nothing is sent and the reason is shown in the history panel
- **Tag filtering**: Filter history by tag. Sorting is also supported
- **Pending section**: Pages skipped by privacy detection appear in the pending section. Each entry offers "Record Now", "Record without AI", and "Delete Forever" actions

**Privacy Mode Badges**:
Each history entry shows a badge indicating which privacy mode was used when it was saved (Local Only / Full Pipeline / Masked Cloud / Cloud Only). Even after changing your settings, you can see at a glance which mode each past entry was processed with.

**Retention Policy**: By default, records are retained indefinitely (no automatic deletion). You can optionally configure a retention period (30-365 days) and/or a maximum record count (1,000-100,000) in the settings under "History Retention Policy".

**Mobile Chrome / OPFS-unavailable environments**: On devices where OPFS is unavailable, the extension automatically falls back through IndexedDB VFS and then to `chrome.storage.local` storage (see [STORAGE_MODES.md](STORAGE_MODES.md) for details).

---

## その他の機能 / Additional Features

### 日本語

#### 閲覧履歴アーカイブ
`Dashboard → Archive` パネルで、指定日までの閲覧履歴を標準SQLiteファイルとしてバックアップ・復元できます。削除はバックアップの後に行われるため、データを失う心配なくストレージを整理できます。

**フェーズ1: アーカイブ作成（バックアップ）**
- 日付を選択し「Check records to archive」で対象件数を確認（スター付き・削除済みの内訳も表示）
- 「Create archive file」でアーカイブファイル（バックアップ、`yasumaro_archive_<日付>.db`）を作成し、ダウンロード
- 作成ファイルは標準SQLiteなので、DB Browser for SQLite 等で直接開けます
- **この時点では本体DBは変更されません**
- 削除済みレコードはデフォルトで除外されます（含める場合はチェックをONに。除外した分は後から復元できません）

**フェーズ2: 本体からの削除（ストレージ解放）**
- ファイルのダウンロード後、「Delete records from main database」で本体からアーカイブ済みレコードを削除
- 削除はフェーズ1で作成したファイルの内容と突合せてから実行され、フェーズ1以降に追加されたレコードは保護されます
- 注意: レガシーストレージのコピーは、レガシークリーンアップが実行されるまで残ることがあります

**アーカイブから復元**
- 「Restore from archive」セクションでアーカイブ .db を選択すると、件数と対象期間を確認してから本体DBへマージ復元できます
- 既存レコードは保持され、重複（同一URL・同一時刻）はスキップされます

**アーカイブを開いて編集**
- 復元と同じファイル選択後、「Open archive session」でアーカイブ内を検索・タイトル編集・保存（アーカイブファイルへの書き戻し）ができます
- 未保存の変更がある状態で閉じる場合は確認ダイアログが表示されます

#### 関連グラフ表示
`Dashboard → タグクラスタ` パネルで、記録したページのタグ共起関係をグラフで可視化できます。
- タグをノード、共起関係をエッジとして表示
- ノードをクリックすると、そのタグを持つページに自動フィルタ
- 出現回数上位50件のタグを表示（多数の場合は「上位N件のみ表示中」を明示）
- 外部ライブラリ不要の軽量 SVG 描画で即座に表示

#### セッション再生（読みかけの復元）
`Dashboard → セッション再生` パネルで、読みかけたページの足跡を再生できます。

**パネルの使い方**
- 1 つの検索または 1 つのリンクからたどったページが「セッション」としてまとまって表示されます
- 見出しの読み方: 「セッション 1（検索語、3 ページ）」= 1 番目のセッションが、検索語を起点に 3 ページをまとめたもの（リンクからたどった場合は「リンク元」表記）
- 各ページの「記録を開く」ボタンで履歴パネルにそのドメインでフィルタして移動、タイトルのリンクで元のページを開けます
- 私物判定された記録（マスキングされた内容）は再生に表示されません

**読みかけ通知**
- 前日までに読みかけたページ（スクロール率が 90% 未満で、検索・リンクの足跡があるページ）を翌日に通知します
- 通知本文はタイトルとドメインのみで、完全な URL は含みません
- 通知のボタン
  - 「今日は見ない」: 当日は通知が消えます。翌日以降は再び通知対象に戻ります
  - 「今後表示しない」: その記録は永久に通知対象から外れます
  - 「後で通知」（スヌーズ）には未対応です（Chrome の通知ボタンは 2 個まで、時刻指定ができないため）
- 通知の本文をクリック: 元のページを開き、Obsidian の Daily Note（`# 🌐 ブラウザ閲覧履歴` セクション）に `- [ ] [タイトル](URL)` の TODO 行を追記します

**通知が来ないときの注意**
- 通知は 1 日 1 回までです（当日すでに通知済みの場合は再通知しません）
- 読み終えたページ（スクロール率 90% 以上）と私物判定された記録は対象外です
- 検索語・リンク元の足跡がない単独ページはセッションとして扱われないため対象外です
- 記録が削除・退避済みの場合は対象外です
- Daily Note への追記に失敗した場合（Obsidian に未接続など）、通知は消えません。もう一度通知をクリックすると TODO の追記を再試行できます

#### GitHub Gist 連携
Obsidian の代わりに、または併用して GitHub Gist にクラウド同期できます。
- `Dashboard → Tools → Export / Import` パネル内の「GitHub Gist Sync」セクションから設定
- GitHub PAT（Personal Access Token）を入力して認証
- 「接続テスト」ボタンで接続状況を確認
- Obsidian との同期と並行実行でき、一方の失敗が他方に影響しません

#### 複数ブラウザ対応
Chrome、Microsoft Edge、Brave など、Chromium 系ブラウザで動作します。
- `npm run build:edge` で Edge 用にビルド可能
- `npm run build:brave` は Chromium ビルドと同一内容です。Brave では Chromium ビルドをそのまま使用します
- Firefox 版は `npm run build:firefox` でビルドできます（gecko ID は自動設定）。インストールは `about:debugging#/runtime/this-firefox` から「一時的なアドオンを読み込む」で行います
- 同一のコード基盤で複数ブラウザをサポート

### English

#### History Archive
The `Dashboard → Archive` panel lets you back up browsing history up to a chosen date as a standard SQLite file, and restore it back into the local database. Because the backup runs before deletion, you can organize storage without fear of losing data.

**Phase 1: Create archive (backup)**
- Pick a date and use "Check records to archive" to review the record counts (starred / deleted breakdown included)
- "Create archive file" creates an archive (`yasumaro_archive_<date>.db`) and downloads it
- The created file is a standard SQLite database ― open it directly with DB Browser for SQLite, etc.
- **The main database is not modified at this point**
- Deleted records are excluded by default (turn the checkbox on to include them; excluded records cannot be restored later)

**Phase 2: Delete from main database (free storage)**
- After downloading the file, "Delete records from main database" removes the archived records from the local database
- The deletion is cross-checked against the file created in phase 1, and records added after phase 1 are protected
- Note: copies in the legacy storage may remain until legacy cleanup runs

**Restore from archive**
- In the "Restore from archive" section, pick an archive .db, review the record count and range, then merge it back into the main database
- Existing records are kept; duplicates (same URL and time) are skipped

**Open and edit an archive**
- After picking the file, "Open archive session" lets you search, edit titles, and save changes (written back to the archive file)
- A confirmation dialog appears when closing with unsaved changes

#### Related Graph Display
In the `Dashboard → Tag Cluster` panel, you can visualize the co-occurrence relationships of tags in your recorded pages as a graph.
- **Tags as nodes**, **co-occurrence relationships as edges**
- Click on a node to automatically filter pages with that tag
- Displays the top 50 tags by frequency (indicates "showing top N only" if there are more)
- Lightweight SVG rendering without external libraries for fast rendering

#### Session Playback (Unread Page Restoration)
The `Dashboard → Session Playback` panel replays the trail of pages you walked away from.

**Using the panel**
- Pages visited from one search or one link are grouped into a "session"
- Reading a heading: "Session 1 (search query, 3 pages)" = the first session groups 3 pages under one search query (pages reached via a link show "link source")
- Each page's "Open record" button jumps to the history panel filtered by that domain; the title link opens the original page
- Records judged private (masked content) are never shown in the playback

**Unread page reminders**
- Pages left unread by the end of a day (scroll ratio below 90%, with a search or link trail) are reminded on the following day
- The notification body carries the title and the host only, never the full URL
- Notification buttons:
  - "Not today": the notification clears for the rest of the day; the record becomes eligible again tomorrow
  - "Don't remind me": the record is excluded from future reminders permanently
  - Snooze ("remind later") is not supported (Chrome allows at most 2 notification buttons and no time picker)
- Clicking the notification body opens the original page and appends one `- [ ] [title](url)` TODO line to the Obsidian Daily Note (under the `# 🌐 ブラウザ閲覧履歴` section)

**When the notification doesn't arrive**
- At most one reminder per day (a day that already fired stays quiet until tomorrow)
- Fully read pages (scroll ratio 90% or above) and private-judged records are excluded
- A standalone page with neither a search query nor a link source is not a session and is excluded
- Records that were deleted or archived are excluded
- When the Daily Note append fails (for example Obsidian is not connected), the notification stays on screen: clicking it again retries the TODO append

#### GitHub Gist Integration
Sync your history to GitHub Gist instead of, or in addition to, Obsidian.
- Configure in **Tools → Export / Import** panel under `GitHub Gist Sync`
- Enter your **GitHub Personal Access Token (PAT)** for authentication
- Use the "Test Connection" button to verify connectivity
- Runs in parallel with Obsidian sync; failure in one doesn't affect the other

#### Multi-Browser Support
Works on Chromium-based browsers including Chrome, Microsoft Edge, and Brave.
- Build for Edge using `npm run build:edge`
- `npm run build:brave` produces output identical to the Chromium build. On Brave, use the Chromium build as-is
- A Firefox build is available via `npm run build:firefox` (the gecko ID is set automatically). Install it by loading it temporarily from `about:debugging#/runtime/this-firefox` ("Load Temporary Add-on")
- Single codebase supports multiple browsers
