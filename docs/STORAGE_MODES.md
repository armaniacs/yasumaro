# ストレージアーキテクチャについて / About Storage Architecture

[日本語](#日本語) | [English](#english)

---

## 日本語

### 概要

Yasumaroはブラウジング履歴をデバイス上に永続保存するために **OPFS (Origin Private File System)** 上のSQLiteデータベースを優先的に使用します。OPFSが利用できない環境では、自動的にフォールバック先に切り替わります。

### 3層のストレージバックエンド

Yasumaroはパフォーマンスの高い順に3つのバックエンドを試行し、利用可能なものを自動選択します。

| 優先度 | バックエンド | 保存場所 | 特徴 |
|--------|------------|---------|------|
| **第1** | OPFS Worker（通常モード） | OPFS上のSQLite | 高速・容量無制限・FTS5全文検索対応 |
| **第2** | IndexedDB VFS（フォールバック1） | IndexedDB上のSQLite | OPFS非対応環境でもSQLiteを維持 |
| **第3** | FallbackStorage（フォールバック2） | chrome.storage.local | 最終手段。`unlimitedStorage`権限により実質無制限（権限なし環境では10MB）・検索低速 |

第1（OPFS）: デスクトップChromeなど、OPFS対応ブラウザで使用します。最も高速で、保存件数に事実上の制限はありません。SQLite FTS5による高度な全文検索が利用できます。

第2（IndexedDB VFS）: 一部のモバイルChromeなど、OPFS非対応でIndexedDBが利用可能な環境で使用します。SQLiteの機能は維持されますが、FTS5全文検索の利用可否は環境に依存します（FTS5が利用できない環境ではLIKE検索にフォールバックします）。そのため、ユーザー体験への影響は軽微ですが、環境によっては全文検索が制限される場合があります。

第3（FallbackStorage）: OPFSもIndexedDBも利用できない環境（非常に古いブラウザ等）で使用します。本拡張機能は `unlimitedStorage` 権限を持つため、保存容量は実質無制限です。ただし、権限が付与されない環境では 10MB に制限され、検索速度も低下します。

### フォールバック時の警告表示

ダッシュボード上部に黄色い警告バナーが表示された場合、フォールバックモードで動作しています。

### バックエンド移行

ブラウザのアップデート等でより上位のバックエンドが使えるようになると、Yasumaro はデータを自動的に移行します。この移行はバックグラウンドで行われ、ユーザーの操作は不要です。

### バージョン注記

- v6.5.26〜: OPFS Worker + IndexedDB VFS + FallbackStorage の3層構成
- v6.5.34〜: IndexedDB VFSを `@subframe7536/sqlite-wasm` に移行、旧 wa-sqlite からの自動移行に対応

### よくある質問

**Q. フォールバックモードでもすべての機能が使えますか？**

A. 基本的な記録・閲覧・検索機能は使えます。ただし、以下の制限があります。

- 一覧取得は最大10,000件で打ち切られ、全文検索の速度も通常モードより遅くなります
- FTS5は常に無効であり、検索はLIKE検索のみになります
- 監査ログの記録・参照は利用できますが、上限1,000件で保持されます（通常モードより少なくなります）
- バイナリ形式の `.db` バックアップ・復元は利用できません

**Q. データが失われることはありますか？**

A. いいえ。フォールバックモードで保存されたデータは、上位のバックエンドが使えるようになったときに自動的に移行されます。移行が失敗した場合でも、フォールバックモードが継続して使われるためデータは保持されます。

**Q. 自分の環境がどちらのモードか確認するには？**

A. ダッシュボードを開いてください。フォールバックモードの場合は上部に黄色い警告バナーが表示されます。バナーが表示されない場合は通常モードで動作しています。どのバックエンド（OPFS / IndexedDB / フォールバック）を使用しているかをより詳しく確認したい場合は、サイドバーの「診断」タブ内の「SQLite Database」セクションにある Status / Fallback Mode を参照してください（詳細は [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) をご覧ください）。

---

## English

### Overview

Yasumaro uses a **SQLite database on OPFS (Origin Private File System)** as its primary storage for browsing history. When OPFS is unavailable, it automatically falls back through two alternative backends.

### Three-Layer Storage Backend

| Priority | Backend | Storage Location | Characteristics |
|----------|---------|-----------------|-----------------|
| **1st** | OPFS Worker (Normal Mode) | SQLite on OPFS | Fast, unlimited capacity, FTS5 full-text search |
| **2nd** | IndexedDB VFS (Fallback 1) | SQLite on IndexedDB | Maintains SQLite even without OPFS |
| **3rd** | FallbackStorage (Fallback 2) | chrome.storage.local | Last resort, effectively unlimited via `unlimitedStorage` permission (10MB without it), slower search |

**1st (OPFS)**: Used on desktop Chrome and other OPFS-capable browsers. Offers the best performance with no practical record limit and SQLite FTS5 full-text search.

**2nd (IndexedDB VFS)**: Used when OPFS is unavailable but IndexedDB is available (e.g., some mobile Chrome builds). SQLite features are maintained, but FTS5 full-text search availability depends on the environment (falls back to LIKE search where FTS5 is unavailable). The user experience impact is therefore minor, though full-text search may be limited depending on the environment.

**3rd (FallbackStorage)**: Used when neither OPFS nor IndexedDB is available (very old browsers, edge cases). This extension holds the `unlimitedStorage` permission, so capacity is effectively unlimited (10MB in environments where the permission isn't granted), though search is slower.

### Warning Banner

If a yellow warning banner appears at the top of the dashboard, the extension is running in a fallback storage mode.

### Backend Migration

When a higher-priority backend becomes available (e.g., after a browser update), data is automatically migrated in the background ― no user action required.

### Version Notes

- v6.5.26+: Three-layer architecture (OPFS Worker + IndexedDB VFS + FallbackStorage)
- v6.5.34+: IndexedDB VFS migrated to `@subframe7536/sqlite-wasm` with automatic migration from legacy wa-sqlite

### Frequently Asked Questions

**Q. Can I use all features in Fallback Mode?**

A. Basic recording, viewing, and search features work. However, the following limitations apply.

- List queries are capped at 10,000 rows, and full-text search is slower than in Normal Mode
- FTS5 is always disabled; search is LIKE-only
- Audit log recording and querying work, but are capped at 1,000 rows (fewer than Normal Mode)
- Binary `.db` backup and restore are unavailable

**Q. Will my data be lost?**

A. No. Data saved in Fallback Mode is automatically migrated when a higher-priority backend becomes available. If migration fails, Fallback Mode continues to be used, so your data is preserved.

**Q. How can I check which mode my environment is using?**

A. Open the dashboard. If you are in a Fallback Mode, a yellow warning banner will appear at the top. If no banner is displayed, you are running in Normal Mode. For a more detailed breakdown of which backend (OPFS / IndexedDB / Fallback) is actually in use, check Status / Fallback Mode in the "SQLite Database" section of the Diagnostics tab in the sidebar (see [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) for details).
