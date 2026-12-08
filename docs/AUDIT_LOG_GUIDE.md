# 監査ログガイド / Audit Log Guide

[日本語](#日本語) | [English](#english)

---

## 日本語

### 概要

Yasumaro は AI要約の生成リクエストを送信するたびに、いつ・どのAIプロバイダーに・どのページの内容を送信したかを記録します。この記録を「監査ログ」と呼びます。あとから「このページの内容は本当にAIに送信されたのか」「どのプロバイダーが使われたのか」を確認できます。

### 記録される情報

| 項目 | 内容 |
|------|------|
| **ID** | ログエントリの連番 |
| **プロバイダー** | 要約生成に使用したAIプロバイダー名（例: gemini） |
| **URL** | 要約対象となったページの完全なURL |
| **記録日時** | ログが記録されたタイムスタンプ |
| **送信文字数** | AIに送信した文字数 |
| **送信政策** | 適用されたドメイン別の送信政策 |

**重要**: ページの本文や生成された要約の内容そのものは記録されません。監査ログに保存されるのは上の6項目のみで、要約が成功したか失敗したかも記録対象外です。プライバシーに配慮し、必要最小限のメタデータのみを記録する設計になっています。

### 確認方法

ダッシュボードの **ログをエクスポート** パネルの「TSV でダウンロード」から、直近の記録を TSV ファイルとしてダウンロードできます（上限は使用中のストレージによって異なります。OPFS使用時は最大1,000件、IndexedDB使用時は最大100,000件。OPFS使用時に上限を超えるデータがある場合、部分的なデータである旨の警告とともに最大1,000件が出力されます）。ファイル名は `yasumaro-audit-log-YYYY-MM-DD.tsv` で、`id`・プロバイダー名・URL・`created_at`（`YYYY-MM-DD` 形式の日付）・`char_count`（送信文字数）・`policy`（適用された送信政策）の6カラムが含まれます。`char_count` と `policy` は2026年10月以降の記録に含まれ、古い行では空欄になります。

### 保持期間

監査ログはローカルの SQLite データベースに保存され、1日1回の保持処理で7日を超えたエントリが自動的に削除されます（閲覧履歴の既定の保持期間と同じです）。保持期間は利用者の設定では延長できません。「すべてのデータを削除」でも監査ログは削除されます。フォールバックストレージ使用時は監査ログの記録・参照は未対応であり、イベントは破棄され、TSVダウンロードはエラーになります。

### 想定される使い方

- どのAIプロバイダーが実際に使われているかを確認したい場合
- 特定のページの内容がAIに送信された事実を後から確認したい場合
- 複数のAIプロバイダーを優先度設定で使い分けている際に、実際にどのプロバイダーが呼ばれたかを追跡したい場合（[AI自動要約ガイド](AI_SUMMARY_GUIDE.md) の優先度フォールバックを参照）
- 監査ログのTSVファイルを表計算ソフトで開いてフィルタリング・集計したい場合

---

## English

### Overview

Every time Yasumaro sends an AI summarization request, it records when, to which AI provider, and for which page's content the request was sent. This record is called the "audit log." It lets you later verify whether a given page's content was actually sent to an AI, and which provider was used.

### What Gets Recorded

| Field | Description |
|-------|-------------|
| **ID** | Sequential log entry ID |
| **Provider** | The AI provider used for summarization (e.g., gemini) |
| **URL** | The full URL of the page that was summarized |
| **Timestamp** | When the log entry was recorded |
| **Character count** | Number of characters sent to the AI |
| **Policy** | The per-domain egress policy that was applied |

**Important**: The page's body text and the generated summary content are never recorded. Only the six fields above are stored ― success or failure of the summarization is not tracked either. The design intentionally records the minimum metadata necessary, out of privacy consideration.

### Viewing the Log

From the dashboard's **Export Logs** panel, use "Download as TSV" to download recent entries as a TSV file (the cap depends on the active storage backend: up to 1,000 entries on OPFS, up to 100,000 on IndexedDB. On OPFS, when more data exists than the cap, up to 1,000 rows are exported with a partial-data warning). The filename follows the pattern `yasumaro-audit-log-YYYY-MM-DD.tsv` and contains six columns: `id`, provider name, URL, `created_at` (date as `YYYY-MM-DD`), `char_count` (sent character count), and `policy` (the applied egress policy). `char_count` and `policy` are recorded on entries from October 2026 onward; older rows keep those columns empty.

### Retention

Audit log entries are stored in the local SQLite database, and a daily retention job automatically deletes entries older than 7 days (the same as the default browsing-history retention period). The retention period cannot be extended in user settings. "Delete All Data" also removes the audit log. On Fallback Storage, audit log recording and querying are unsupported ― events are dropped and TSV download fails with an error.

### Typical Use Cases

- Confirming which AI provider is actually being used
- Verifying after the fact that a specific page's content was sent to an AI
- Tracking which provider was actually invoked when using priority-ranked fallback across multiple providers (see the priority fallback section in the [AI Summarization Guide](AI_SUMMARY_GUIDE.md))
- Opening the audit log TSV in a spreadsheet for filtering and aggregation

---
