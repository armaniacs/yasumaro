//! End-to-end tests for the Yasumaro CLI.
//!
//! Each test builds a scratch fixture DB + scratch config inside its own
//! temp dir, then drives the real binary (`CARGO_BIN_EXE_yasumaro`) with a
//! hermetic env (`YASUMARO_CONFIG`/`YASUMARO_DB` set or removed explicitly,
//! cwd = temp dir). Nothing touches the real clipboard or writes outside
//! the temp dir. Clipboard-mock coverage lives in the `dispatch` unit
//! tests in `src/commands.rs`; these tests cover process behavior: exit codes,
//! stdout shapes, `--out` files, and env handling.

use std::io::Write as _;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};

/// `2026-01-10T00:00:00Z`, `2026-01-15T12:00:00Z`, `2026-01-12T00:00:00Z`.
const DAY_10: i64 = 1_768_003_200_000;
const DAY_15_NOON: i64 = 1_768_478_400_000;
const DAY_12: i64 = 1_768_176_000_000;

fn unique_dir(tag: &str) -> PathBuf {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let n = COUNTER.fetch_add(1, Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("yasumaro-e2e-{}-{n}-{tag}", std::process::id()));
    std::fs::create_dir_all(&dir).expect("temp dir");
    dir
}

/// Exported-file schemas, generated from the extension's schema source by
/// `npm run gen:cli-schema-fixture` (a vitest drift test keeps them current).
/// `MAIN_SCHEMA` is the Dashboard `.db` export (live DB, FTS5 + triggers);
/// `ARCHIVE_SCHEMA` is the archive panel `.db` (no FTS5).
const MAIN_SCHEMA: &str = include_str!("fixtures/schema.sql");
const ARCHIVE_SCHEMA: &str = include_str!("fixtures/archive-schema.sql");

const INSERT_ROW: &str = "INSERT INTO browsing_logs (id, url, title, summary, tags, \
     created_at, domain, visit_duration, scroll_ratio, is_starred, is_deleted, \
     obsidian_synced, gist_synced) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0, 0)";

fn fixture_db_with_schema(path: &Path, schema: &str) {
    let conn = rusqlite::Connection::open(path).expect("fixture db");
    conn.execute_batch(schema)
        .expect("schema fixture must apply");
    conn.execute(
        INSERT_ROW,
        rusqlite::params![
            1,
            "https://example.com/guide",
            "TypeScript Guide",
            "a guide",
            "docs",
            DAY_10,
            "example.com",
            120,
            0.5,
            1,
            0
        ],
    )
    .expect("row 1");
    conn.execute(
        INSERT_ROW,
        rusqlite::params![
            2,
            "https://other.org/news",
            "Daily News",
            "news",
            "news",
            DAY_15_NOON,
            "other.org",
            30,
            0.25,
            0,
            0
        ],
    )
    .expect("row 2");
    conn.execute(
        INSERT_ROW,
        rusqlite::params![
            3,
            "https://example.com/old",
            "Old Post",
            "old",
            "docs",
            DAY_12,
            "example.com",
            5,
            0.1,
            0,
            1
        ],
    )
    .expect("deleted row");
}

fn fixture_db(path: &Path) {
    fixture_db_with_schema(path, MAIN_SCHEMA);
}

struct Fixture {
    dir: PathBuf,
    db: PathBuf,
    config: PathBuf,
}

impl Fixture {
    /// Temp dir with a seeded DB and an (empty-by-default) config file.
    fn new(tag: &str, config_text: &str) -> Self {
        Self::with_schema(tag, config_text, MAIN_SCHEMA)
    }

    fn with_schema(tag: &str, config_text: &str, schema: &str) -> Self {
        let dir = unique_dir(tag);
        let db = dir.join("history.db");
        let config = dir.join("config.toml");
        fixture_db_with_schema(&db, schema);
        std::fs::write(&config, config_text).expect("config fixture");
        Self { dir, db, config }
    }

    /// Base command: hermetic env, cwd inside the temp dir.
    fn command(&self) -> Command {
        let mut cmd = Command::new(env!("CARGO_BIN_EXE_yasumaro"));
        cmd.current_dir(&self.dir)
            .env_remove("YASUMARO_DB")
            .env_remove("YASUMARO_CONFIG")
            .env("YASUMARO_CONFIG", &self.config)
            .env("TERM", "dumb");
        cmd
    }

    /// Command with the DB passed via env instead of `--db`.
    fn command_env_db(&self) -> Command {
        let mut cmd = self.command();
        cmd.env("YASUMARO_DB", &self.db);
        cmd
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

fn run(cmd: &mut Command) -> (i32, String, String) {
    let output = cmd.output().expect("binary must run");
    (
        output.status.code().unwrap_or(-1),
        String::from_utf8(output.stdout).expect("stdout UTF-8"),
        String::from_utf8(output.stderr).expect("stderr UTF-8"),
    )
}

#[test]
fn version_prints_name_and_version() {
    let fix = Fixture::new("version", "");
    let mut cmd = fix.command();
    cmd.arg("--version");
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    assert_eq!(stdout, format!("yasumaro {}\n", env!("CARGO_PKG_VERSION")));
}

#[test]
fn help_lists_commands_and_resolution() {
    let fix = Fixture::new("help", "");
    let mut cmd = fix.command();
    cmd.arg("--help");
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    for needle in [
        "yasumaro search",
        "yasumaro list",
        "yasumaro show",
        "yasumaro stats",
        "yasumaro export",
        "yasumaro config",
        "--db > $YASUMARO_DB > config db_path > ./yasumaro.db",
    ] {
        assert!(stdout.contains(needle), "help missing: {needle}");
    }
}

#[test]
fn unknown_command_exits_2() {
    let fix = Fixture::new("bad-cmd", "");
    let mut cmd = fix.command();
    cmd.arg("frobnicate");
    let (code, _, stderr) = run(&mut cmd);
    assert_eq!(code, 2);
    assert!(!stderr.is_empty());
}

#[test]
fn unknown_flag_exits_2() {
    let fix = Fixture::new("bad-flag", "");
    let mut cmd = fix.command();
    cmd.args(["search", "--bogus", "--db"]);
    cmd.arg(&fix.db);
    let (code, _, stderr) = run(&mut cmd);
    assert_eq!(code, 2);
    assert!(!stderr.is_empty());
}

#[test]
fn search_without_query_exits_2() {
    let fix = Fixture::new("no-query", "");
    let mut cmd = fix.command();
    cmd.args(["search", "--db"]);
    cmd.arg(&fix.db);
    let (code, _, stderr) = run(&mut cmd);
    assert_eq!(code, 2);
    assert!(stderr.contains("search requires --query TEXT"), "{stderr}");
}

#[test]
fn search_json_returns_matching_rows_with_display_columns() {
    let fix = Fixture::new("search-json", "");
    let mut cmd = fix.command();
    cmd.args(["search", "--query", "Guide", "--json", "--db"]);
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("JSON array");
    let rows = rows.as_array().expect("array");
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0]["url"], "https://example.com/guide");
    assert_eq!(rows[0]["domain"], "example.com");
    assert_eq!(rows[0]["is_starred"], 1);
    assert_eq!(rows[0]["created_at"], DAY_10);
}

#[test]
fn db_env_var_is_used_without_flag() {
    // `YASUMARO_DB` handling: no `--db` flag, DB still resolves.
    let fix = Fixture::new("env-db", "");
    let mut cmd = fix.command_env_db();
    cmd.args(["search", "--query", "News", "--json"]);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("JSON");
    assert_eq!(rows.as_array().expect("array").len(), 1);
}

#[test]
fn list_from_to_filters_rows() {
    let fix = Fixture::new("list-range", "");
    let mut cmd = fix.command();
    cmd.args(["list", "--from", "2026-01-11", "--json", "--db"]);
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("JSON");
    let rows = rows.as_array().expect("array");
    assert_eq!(rows.len(), 1, "only the Jan 15 row is in range");
    assert_eq!(rows[0]["id"], 2);

    // `--to` is end-of-day inclusive: Jan 15 noon still matches `--to Jan 15`.
    let mut cmd = fix.command();
    cmd.args([
        "list",
        "--from",
        "2026-01-10",
        "--to",
        "2026-01-15",
        "--json",
        "--db",
    ]);
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("JSON");
    assert_eq!(rows.as_array().expect("array").len(), 2);
}

#[test]
fn show_missing_reports_not_found_with_zero_exit() {
    let fix = Fixture::new("show-missing", "");
    let mut cmd = fix.command();
    cmd.args(["show", "--id", "999", "--db"]);
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    assert_eq!(stdout, "not found\n");
}

#[test]
fn stats_text_and_json() {
    let fix = Fixture::new("stats", "");
    let mut cmd = fix.command();
    cmd.args(["stats", "--db"]);
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    assert!(stdout.contains("count: 2"), "{stdout}");

    let mut cmd = fix.command();
    cmd.args(["stats", "--json", "--db"]);
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    let value: serde_json::Value = serde_json::from_str(&stdout).expect("stats JSON");
    assert_eq!(value["version"], 1);
    assert_eq!(value["command"], "stats");
    assert_eq!(value["count"], 2);
    assert_eq!(value["minCreatedAt"], DAY_10);
}

#[test]
fn export_csv_to_out_file() {
    let fix = Fixture::new("export-csv", "");
    let out = fix.dir.join("out.csv");
    let mut cmd = fix.command();
    cmd.args(["export", "--format", "csv", "--out"]);
    cmd.arg(&out);
    cmd.arg("--db");
    cmd.arg(&fix.db);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    assert!(stdout.is_empty(), "stdout stays silent with --out");
    let text = std::fs::read_to_string(&out).expect("export file");
    let mut lines = text.lines();
    assert_eq!(
        lines.next().expect("header"),
        "id,url,title,summary,tags,created_at,domain,visit_duration,\
         scroll_ratio,is_starred,is_deleted,obsidian_synced,gist_synced"
    );
    assert!(text.contains("https://example.com/guide"));
    // Two live rows; the deleted row is excluded.
    assert_eq!(text.lines().count(), 3);
}

#[test]
fn export_invalid_format_exits_2() {
    let fix = Fixture::new("export-fmt", "");
    let mut cmd = fix.command();
    cmd.args(["export", "--format", "xlsx", "--db"]);
    cmd.arg(&fix.db);
    let (code, _, stderr) = run(&mut cmd);
    assert_eq!(code, 2);
    assert!(stderr.contains("invalid --format: xlsx"), "{stderr}");
}

#[test]
fn export_write_failure_exits_1() {
    let fix = Fixture::new("export-fail", "");
    // The temp dir itself cannot be overwritten as a file.
    let mut cmd = fix.command();
    cmd.args(["export", "--format", "csv", "--out"]);
    cmd.arg(&fix.dir);
    cmd.arg("--db");
    cmd.arg(&fix.db);
    let (code, _, stderr) = run(&mut cmd);
    assert_eq!(code, 1);
    assert!(stderr.contains("cannot write"), "{stderr}");
}

#[test]
fn config_json_reports_resolution() {
    let fix = Fixture::new("config-json", "limit = 7\n");
    let mut cmd = fix.command_env_db();
    cmd.args(["config", "--json"]);
    let (code, stdout, _) = run(&mut cmd);
    assert_eq!(code, 0);
    let value: serde_json::Value = serde_json::from_str(&stdout).expect("config JSON");
    assert_eq!(value["command"], "config");
    assert_eq!(value["config"]["limit"], 7);
    assert_eq!(
        value["config"]["db"],
        serde_json::Value::String(fix.db.to_string_lossy().into_owned())
    );
}

#[test]
fn repl_help_over_pipe_and_history_saved() {
    let dir = unique_dir("repl");
    let db = dir.join("history.db");
    let history = dir.join("hist");
    let config = dir.join("config.toml");
    fixture_db(&db);
    std::fs::write(&config, format!("history_file = '{}'\n", history.display()))
        .expect("config fixture");
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_yasumaro"));
    cmd.current_dir(&dir)
        .env_remove("YASUMARO_DB")
        .env_remove("YASUMARO_CONFIG")
        .env("YASUMARO_CONFIG", &config)
        .env("YASUMARO_DB", &db)
        .env("TERM", "dumb")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().expect("repl must spawn");
    child
        .stdin
        .take()
        .expect("piped stdin")
        .write_all(b"help\nsearch Guide\nexit\n")
        .expect("write repl input");
    let output = child.wait_with_output().expect("repl must exit");
    assert_eq!(output.status.code(), Some(0));
    let stdout = String::from_utf8(output.stdout).expect("stdout UTF-8");
    assert!(stdout.contains("Available commands:"), "{stdout}");
    assert!(stdout.contains("TypeScript Guide"), "{stdout}");
    // History lands in the temp file (session lines, including `exit`).
    let saved = std::fs::read_to_string(&history).expect("history file");
    assert_eq!(saved, "help\nsearch Guide\nexit\n");
    let _ = std::fs::remove_dir_all(&dir);
}

fn has_fts_table(db: &Path) -> bool {
    let conn = rusqlite::Connection::open(db).expect("reopen fixture db");
    conn.query_row(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'browsing_logs_fts'",
        [],
        |row| row.get::<_, i64>(0),
    )
    .expect("sqlite_master query")
        > 0
}

/// Every read subcommand against one exported-file schema.
fn assert_all_subcommands_succeed(tag: &str, schema: &str) {
    let fix = Fixture::with_schema(tag, "", schema);
    let with_db = |args: &[&str]| {
        let mut cmd = fix.command();
        cmd.args(args).arg("--db").arg(&fix.db);
        run(&mut cmd)
    };

    let (code, stdout, stderr) = with_db(&["search", "--query", "Guide", "--json"]);
    assert_eq!(code, 0, "search: {stderr}");
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("search JSON");
    assert_eq!(rows.as_array().expect("array").len(), 1);
    assert_eq!(rows[0]["title"], "TypeScript Guide");

    let (code, stdout, stderr) = with_db(&["list", "--json"]);
    assert_eq!(code, 0, "list: {stderr}");
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("list JSON");
    assert_eq!(rows.as_array().expect("array").len(), 2);

    let (code, stdout, stderr) = with_db(&["show", "--id", "1"]);
    assert_eq!(code, 0, "show: {stderr}");
    assert!(stdout.contains("TypeScript Guide"), "{stdout}");

    let (code, stdout, stderr) = with_db(&["stats", "--json"]);
    assert_eq!(code, 0, "stats: {stderr}");
    let value: serde_json::Value = serde_json::from_str(&stdout).expect("stats JSON");
    assert_eq!(value["count"], 2);

    let (code, stdout, stderr) = with_db(&["export", "--format", "csv"]);
    assert_eq!(code, 0, "export: {stderr}");
    assert_eq!(stdout.lines().count(), 3, "header + two live rows");
}

#[test]
fn main_export_schema_serves_every_subcommand() {
    let fix = Fixture::new("main-schema-fts", "");
    assert!(
        has_fts_table(&fix.db),
        "the Dashboard export schema carries browsing_logs_fts"
    );
    assert_all_subcommands_succeed("main-schema", MAIN_SCHEMA);
}

#[test]
fn archive_export_schema_serves_every_subcommand() {
    let fix = Fixture::with_schema("archive-schema-fts", "", ARCHIVE_SCHEMA);
    assert!(
        !has_fts_table(&fix.db),
        "the archive export schema has no FTS table (LIKE search path)"
    );
    assert_all_subcommands_succeed("archive-schema", ARCHIVE_SCHEMA);
}

#[test]
fn list_on_db_missing_required_column_names_it_and_exits_1() {
    let dir = unique_dir("missing-column");
    let db = dir.join("history.db");
    let conn = rusqlite::Connection::open(&db).expect("fixture db");
    conn.execute_batch(
        "CREATE TABLE browsing_logs (id INTEGER PRIMARY KEY, url TEXT NOT NULL, \
         created_at INTEGER NOT NULL);",
    )
    .expect("schema without is_deleted");
    drop(conn);
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_yasumaro"));
    cmd.current_dir(&dir)
        .env_remove("YASUMARO_DB")
        .env("YASUMARO_CONFIG", dir.join("config.toml"))
        .env("TERM", "dumb")
        .args(["list", "--db"])
        .arg(&db);
    let (code, _, stderr) = run(&mut cmd);
    assert_eq!(code, 1, "{stderr}");
    assert!(
        stderr.contains("missing required column") && stderr.contains("is_deleted"),
        "{stderr}"
    );
    let _ = std::fs::remove_dir_all(&dir);
}

/// Append live rows `(id, url, title, summary)` after the base seed. The
/// main schema's triggers mirror them into `browsing_logs_fts`.
fn insert_rows(db: &Path, rows: &[(i64, &str, &str, &str)]) {
    let conn = rusqlite::Connection::open(db).expect("reopen fixture db");
    for (id, url, title, summary) in rows {
        conn.execute(
            INSERT_ROW,
            rusqlite::params![
                id,
                url,
                title,
                summary,
                "",
                DAY_10 + id * 1000,
                "extra.test",
                1,
                0.0,
                0,
                0
            ],
        )
        .expect("extra row");
    }
}

/// `search --json` ids (sorted) for one query; the exit code and stderr
/// come back too so callers can assert the query never errored.
fn search_ids(fix: &Fixture, query: &str) -> (i32, Vec<i64>, String) {
    let mut cmd = fix.command();
    cmd.args([
        "search", "--query", query, "--limit", "100", "--json", "--db",
    ])
    .arg(&fix.db);
    let (code, stdout, stderr) = run(&mut cmd);
    if code != 0 {
        return (code, Vec::new(), stderr);
    }
    let rows: serde_json::Value = serde_json::from_str(&stdout).expect("search JSON");
    let mut ids: Vec<i64> = rows
        .as_array()
        .expect("array")
        .iter()
        .map(|row| row["id"].as_i64().expect("id"))
        .collect();
    ids.sort_unstable();
    (code, ids, stderr)
}

const SCHEMAS: [(&str, &str); 2] = [("main", MAIN_SCHEMA), ("archive", ARCHIVE_SCHEMA)];

const JAPANESE_ROWS: &[(i64, &str, &str, &str)] = &[
    (
        10,
        "https://jp.test/tower",
        "東京タワーの歴史",
        "観光ガイド",
    ),
    (11, "https://jp.test/castle", "大阪城の歴史", "城めぐり"),
    (12, "https://jp.test/rust", "Rust入門ガイド", "所有権を学ぶ"),
    (13, "https://jp.test/food", "京都の食べ歩き", "抹茶と和菓子"),
];

#[test]
fn japanese_search_matches_by_characters_on_both_schemas() {
    // FTS5 trigram cannot match phrases under 3 characters, so a 2-char
    // Japanese query (6 UTF-8 bytes) must take the LIKE path: a byte-based
    // threshold would send it to FTS and return nothing on the main schema.
    let cases: &[(&str, &[i64])] = &[
        ("城", &[11]),
        ("歴史", &[10, 11]),
        ("東京タワー", &[10]),
        ("ガイド", &[10, 12]),
        ("Rust入門", &[12]),
        ("rust入門ガイド", &[12]),
        ("存在しない語", &[]),
    ];
    for (name, schema) in SCHEMAS {
        let fix = Fixture::with_schema(&format!("jp-{name}"), "", schema);
        assert_eq!(has_fts_table(&fix.db), name == "main");
        insert_rows(&fix.db, JAPANESE_ROWS);
        for (query, expected) in cases {
            let (code, ids, stderr) = search_ids(&fix, query);
            assert_eq!(code, 0, "{name} {query}: {stderr}");
            assert_eq!(ids, *expected, "{name} schema, query {query}");
        }
    }
}

/// Every file in `dir` with its bytes, sorted by name.
fn snapshot_dir(dir: &Path) -> Vec<(String, Vec<u8>)> {
    let mut files: Vec<(String, Vec<u8>)> = std::fs::read_dir(dir)
        .expect("read fixture dir")
        .map(|entry| {
            let path = entry.expect("dir entry").path();
            let name = path
                .file_name()
                .expect("file name")
                .to_string_lossy()
                .into_owned();
            let bytes = std::fs::read(&path).expect("read fixture file");
            (name, bytes)
        })
        .collect();
    files.sort();
    files
}

#[test]
fn every_subcommand_leaves_db_bytes_and_sidecars_untouched() {
    for (name, schema) in SCHEMAS {
        let fix = Fixture::with_schema(&format!("readonly-{name}"), "", schema);
        // A separate dir so the export file never shows up in the snapshot.
        let out_dir = unique_dir(&format!("readonly-out-{name}"));
        let out = out_dir.join("export.json");
        let before = snapshot_dir(&fix.dir);
        let names: Vec<&str> = before.iter().map(|(file, _)| file.as_str()).collect();
        assert_eq!(names, ["config.toml", "history.db"], "{name}");

        let out_arg = out.to_string_lossy().into_owned();
        let invocations: [&[&str]; 7] = [
            &["search", "--query", "Guide"],
            &["search", "--query", "Ne"],
            &["list", "--json"],
            &["show", "--id", "1"],
            &["stats", "--json"],
            &["export", "--format", "csv"],
            &["export", "--format", "json", "--out", &out_arg],
        ];
        for args in invocations {
            let mut cmd = fix.command();
            cmd.args(args).arg("--db").arg(&fix.db);
            let (code, _, stderr) = run(&mut cmd);
            assert_eq!(code, 0, "{name} {args:?}: {stderr}");
            let after = snapshot_dir(&fix.dir);
            // Compare names/sizes first and report the first differing byte
            // offset so a failure does not dump the whole DB image.
            let summary = |files: &[(String, Vec<u8>)]| -> Vec<(String, usize)> {
                files
                    .iter()
                    .map(|(file, bytes)| (file.clone(), bytes.len()))
                    .collect()
            };
            assert_eq!(
                summary(&after),
                summary(&before),
                "{name} {args:?} changed the fixture dir (-wal/-shm/-journal or size)"
            );
            for ((file, new), (_, old)) in after.iter().zip(&before) {
                let first_diff = new.iter().zip(old).position(|(a, b)| a != b);
                assert_eq!(first_diff, None, "{name} {args:?} modified {file} bytes");
            }
        }
        assert!(out.exists(), "export --out wrote its file");
        let _ = std::fs::remove_dir_all(&out_dir);
    }
}

fn json_rows(stdout: &str) -> Vec<serde_json::Value> {
    let value: serde_json::Value = serde_json::from_str(stdout).expect("JSON array");
    value.as_array().expect("array").clone()
}

#[test]
fn export_json_is_array_of_display_records() {
    let fix = Fixture::new("export-json", "");
    let mut cmd = fix.command();
    cmd.args(["export", "--format", "json", "--db"])
        .arg(&fix.db);
    let (code, stdout, stderr) = run(&mut cmd);
    assert_eq!(code, 0, "{stderr}");
    let rows = json_rows(&stdout);
    let ids: Vec<i64> = rows
        .iter()
        .map(|row| row["id"].as_i64().expect("id"))
        .collect();
    assert_eq!(ids, [2, 1], "newest first, deleted row excluded");
    let keys: Vec<&str> = rows[1]
        .as_object()
        .expect("record object")
        .keys()
        .map(String::as_str)
        .collect();
    for key in [
        "id",
        "url",
        "title",
        "summary",
        "tags",
        "created_at",
        "domain",
        "visit_duration",
        "scroll_ratio",
        "is_starred",
        "is_deleted",
        "obsidian_synced",
        "gist_synced",
    ] {
        assert!(keys.contains(&key), "missing {key}: {keys:?}");
    }
    assert_eq!(rows[1]["title"], "TypeScript Guide");
    assert_eq!(rows[1]["scroll_ratio"], 0.5);
}

#[test]
fn export_md_is_one_link_bullet_per_live_row() {
    let fix = Fixture::new("export-md", "");
    let mut cmd = fix.command();
    cmd.args(["export", "--format", "md", "--db"]).arg(&fix.db);
    let (code, stdout, stderr) = run(&mut cmd);
    assert_eq!(code, 0, "{stderr}");
    assert_eq!(
        stdout,
        "- [Daily News](https://other.org/news)\n\
         - [TypeScript Guide](https://example.com/guide)\n"
    );

    // A query with no hits yields an empty document, not an error.
    let mut cmd = fix.command();
    cmd.args([
        "export",
        "--format",
        "md",
        "--query",
        "nothing-matches",
        "--db",
    ])
    .arg(&fix.db);
    let (code, stdout, stderr) = run(&mut cmd);
    assert_eq!(code, 0, "{stderr}");
    assert_eq!(stdout, "");
}

#[test]
fn offset_skips_rows_and_past_the_end_is_empty() {
    let fix = Fixture::new("offset", "");
    let ids_for = |args: &[&str]| -> Vec<i64> {
        let mut cmd = fix.command();
        cmd.args(args).arg("--db").arg(&fix.db);
        let (code, stdout, stderr) = run(&mut cmd);
        assert_eq!(code, 0, "{args:?}: {stderr}");
        json_rows(&stdout)
            .iter()
            .map(|row| row["id"].as_i64().expect("id"))
            .collect()
    };
    assert_eq!(ids_for(&["list", "--json"]), [2, 1]);
    assert_eq!(ids_for(&["list", "--json", "--offset", "1"]), [1]);
    assert_eq!(
        ids_for(&["list", "--json", "--limit", "1", "--offset", "0"]),
        [2]
    );
    assert!(ids_for(&["list", "--json", "--offset", "2"]).is_empty());
    assert!(ids_for(&["list", "--json", "--offset", "100"]).is_empty());
    assert_eq!(
        ids_for(&["export", "--format", "json", "--offset", "1"]),
        [1]
    );
    assert!(ids_for(&["export", "--format", "json", "--offset", "5"]).is_empty());
    assert!(ids_for(&["search", "--query", "Guide", "--json", "--offset", "1"]).is_empty());
}

// Windows resolves `clip` from the system directory regardless of PATH, so
// the "no clipboard helper" state cannot be forced there.
#[cfg(not(windows))]
#[test]
fn copy_failure_exits_3_but_output_is_still_written() {
    let fix = Fixture::new("copy-fail", "");
    let empty_bin = fix.dir.join("empty-bin");
    std::fs::create_dir_all(&empty_bin).expect("empty PATH dir");

    let mut cmd = fix.command();
    cmd.env("PATH", &empty_bin)
        .args(["list", "--json", "--copy", "--db"])
        .arg(&fix.db);
    let (code, stdout, stderr) = run(&mut cmd);
    assert_eq!(code, 3, "{stderr}");
    assert_eq!(json_rows(&stdout).len(), 2, "stdout keeps the result");
    assert!(
        stderr.contains("copy failed") && stderr.contains("not found"),
        "{stderr}"
    );

    let out = fix.dir.join("copied.md");
    let mut cmd = fix.command();
    cmd.env("PATH", &empty_bin)
        .args(["export", "--format", "md", "--copy", "--out"])
        .arg(&out)
        .arg("--db")
        .arg(&fix.db);
    let (code, stdout, stderr) = run(&mut cmd);
    assert_eq!(code, 3, "{stderr}");
    assert!(stdout.is_empty(), "--out keeps stdout silent");
    assert!(stderr.contains("copy failed"), "{stderr}");
    let written = std::fs::read_to_string(&out).expect("export file");
    assert!(written.contains("[TypeScript Guide]"), "{written}");
}

#[test]
fn db_resolves_from_config_db_path_without_env_or_flag() {
    let dir = unique_dir("config-db-path");
    let db = dir.join("from-config.db");
    fixture_db(&db);
    let config = dir.join("config.toml");
    std::fs::write(&config, format!("db_path = '{}'\n", db.display())).expect("config fixture");
    // The cwd holds no `yasumaro.db`, so only the config entry can resolve.
    let cwd = unique_dir("config-db-path-cwd");
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_yasumaro"));
    cmd.current_dir(&cwd)
        .env_remove("YASUMARO_DB")
        .env("YASUMARO_CONFIG", &config)
        .env("TERM", "dumb")
        .args(["list", "--json"]);
    let (code, stdout, stderr) = run(&mut cmd);
    assert_eq!(code, 0, "{stderr}");
    assert_eq!(json_rows(&stdout).len(), 2);
    let _ = std::fs::remove_dir_all(&dir);
    let _ = std::fs::remove_dir_all(&cwd);
}

const FTS_SYNTAX_ROWS: &[(i64, &str, &str, &str)] = &[
    (20, "https://lit.test/or", "cats OR dogs", ""),
    (21, "https://lit.test/and-words", "cats and dogs", ""),
    (22, "https://lit.test/near", "alpha NEAR beta", ""),
    (23, "https://lit.test/near-words", "alpha beta", ""),
    (24, "https://lit.test/star", "wild* card", ""),
    (25, "https://lit.test/wildcard", "wildcard", ""),
    (26, "https://lit.test/and", "rock AND roll", ""),
    (27, "https://lit.test/rock", "rock roll", ""),
    (28, "https://lit.test/not", "NOT this one", ""),
    (29, "https://lit.test/this", "this one", ""),
    (30, "https://lit.test/paren", "(grouped) text", ""),
    (31, "https://lit.test/grouped", "grouped text", ""),
    (32, "https://lit.test/column", "see url:example here", ""),
    (33, "https://lit.test/quoted", "say \"hi\" now", ""),
    (34, "https://lit.test/unquoted", "say hi now", ""),
];

#[test]
fn fts_operators_in_queries_are_literal_text() {
    // Each query, read as FTS5 syntax, would also match the "decoy" rows
    // (OR / NEAR / prefix / AND / column filter on example.com URLs) or fail
    // to parse (NOT, parentheses); as a literal phrase only one row matches.
    let cases: &[(&str, &[i64])] = &[
        ("cats OR dogs", &[20]),
        ("alpha NEAR beta", &[22]),
        ("NEAR(alpha beta)", &[]),
        ("wild*", &[24]),
        ("rock AND roll", &[26]),
        ("NOT this", &[28]),
        ("(grouped)", &[30]),
        ("url:example", &[32]),
        ("title:cats", &[]),
        ("^cats", &[]),
    ];
    for (name, schema) in SCHEMAS {
        let fix = Fixture::with_schema(&format!("fts-literal-{name}"), "", schema);
        insert_rows(&fix.db, FTS_SYNTAX_ROWS);
        for (query, expected) in cases {
            let (code, ids, stderr) = search_ids(&fix, query);
            assert_eq!(code, 0, "{name} {query}: {stderr}");
            assert_eq!(ids, *expected, "{name} schema, query {query}");
        }
        // Embedded quotes: the FTS path strips them before quoting the phrase
        // while the LIKE path keeps them, so the two schemas may pick
        // different rows; either way the query must not error or reach rows
        // outside the say/hi/now pair.
        for query in ["say \"hi\" now", "\"cats OR dogs", "say \"\" hi"] {
            let (code, ids, stderr) = search_ids(&fix, query);
            assert_eq!(code, 0, "{name} {query}: {stderr}");
            assert!(
                ids.iter().all(|id| [20, 33, 34].contains(id)),
                "{name} schema, query {query}: {ids:?}"
            );
        }
    }
}
