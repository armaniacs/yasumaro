-- Archive panel .db export: browsing_logs + archive meta, no FTS5.
-- Generated from ARCHIVE_SCHEMA_STATEMENTS in src/offscreen/schema.ts.
-- Do not edit by hand; regenerate with: npm run gen:cli-schema-fixture

CREATE TABLE browsing_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL,
    title TEXT,
    summary TEXT,
    tags TEXT,
    created_at INTEGER NOT NULL,
    domain TEXT,
    visit_duration INTEGER CHECK(visit_duration IS NULL OR visit_duration >= 0),
    scroll_ratio REAL CHECK(scroll_ratio IS NULL OR (scroll_ratio >= 0 AND scroll_ratio <= 1)),
    is_starred INTEGER DEFAULT 0 CHECK(is_starred IN (0, 1)),
    is_deleted INTEGER DEFAULT 0 CHECK(is_deleted IN (0, 1)),
    obsidian_synced INTEGER DEFAULT 0,
    gist_synced INTEGER DEFAULT 0,
    content TEXT,
    masked_count INTEGER,
    cleansed_reason TEXT,
    ai_provider TEXT,
    ai_model TEXT,
    ai_duration_ms INTEGER,
    obsidian_duration_ms INTEGER,
    sent_tokens INTEGER,
    received_tokens INTEGER,
    original_tokens INTEGER,
    cleansed_tokens INTEGER,
    page_bytes INTEGER,
    candidate_bytes INTEGER,
    original_bytes INTEGER,
    cleansed_bytes INTEGER,
    ai_summary_original_bytes INTEGER,
    ai_summary_cleansed_bytes INTEGER,
    extracted_sentences_bytes INTEGER,
    extracted_sentences_original_bytes INTEGER,
    fallback_triggered INTEGER DEFAULT 0,
    fallback_reason TEXT,
    nav_source_url TEXT,
    search_query TEXT,
    content_origin TEXT,
    UNIQUE(url, created_at)
  );

CREATE INDEX idx_logs_created ON browsing_logs(created_at);

CREATE INDEX idx_logs_domain ON browsing_logs(domain);

CREATE INDEX idx_logs_active ON browsing_logs(is_deleted, created_at);

CREATE INDEX idx_logs_obsidian ON browsing_logs(obsidian_synced);

CREATE TABLE yasumaro_archive_meta (
    archived_at INTEGER NOT NULL,
    cutoff_created_at INTEGER NOT NULL,
    cutoff_date TEXT NOT NULL,
    record_count INTEGER NOT NULL,
    include_deleted INTEGER NOT NULL,
    max_id_at_archive INTEGER,
    archive_format_version INTEGER NOT NULL,
    yasumaro_version TEXT NOT NULL
  );
