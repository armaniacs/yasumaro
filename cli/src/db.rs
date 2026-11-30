//! Read-only SQLite access for the Yasumaro CLI.
//!
//! - the database is opened read-only and never created;
//! - an open failure names the path and points at the Dashboard
//!   Diagnostics/Export flow (exit code 2: the user passed an unusable path);
//! - a missing `browsing_logs` table is exit code 1 (the file opened but is
//!   not a history database).

use std::path::Path;

use rusqlite::{Connection, OpenFlags, OptionalExtension};
use thiserror::Error;

use crate::{EXIT_COPY, EXIT_ERROR, EXIT_USAGE};

/// Process exit codes shared with `main.rs`: Usage -> 2, Db/Internal -> 1,
/// Copy -> 3.
#[derive(Debug, Error)]
pub enum CliError {
    /// Usage or resolution failure (bad flag, unresolvable DB path,
    /// broken TOML): exit 2.
    #[error("{0}")]
    Usage(String),
    /// Database problem (missing `browsing_logs` table, ...): exit 1.
    #[error("{0}")]
    Db(String),
    /// Other internal failure (unexpected query error, ...): exit 1.
    #[error("{0}")]
    Internal(String),
    /// Clipboard copy failure: exit 3.
    #[error("{0}")]
    Copy(String),
}

impl CliError {
    /// Map the error to its process exit code.
    #[must_use]
    pub fn exit_code(&self) -> i32 {
        match self {
            Self::Usage(_) => EXIT_USAGE,
            Self::Db(_) | Self::Internal(_) => EXIT_ERROR,
            Self::Copy(_) => EXIT_COPY,
        }
    }
}

impl From<crate::config::ConfigError> for CliError {
    /// Broken TOML and invalid values are usage errors (exit 2);
    /// an unreadable config file is an internal failure (exit 1).
    fn from(err: crate::config::ConfigError) -> Self {
        match err {
            crate::config::ConfigError::Parse(message)
            | crate::config::ConfigError::Invalid(message) => Self::Usage(message),
            crate::config::ConfigError::Io(message) => Self::Internal(message),
        }
    }
}

/// Open the SQLite database strictly read-only (never creates the file).
///
/// The error names `path` and points at the Dashboard Diagnostics/Export
/// flow, because the usual cause is that no database was exported yet.
pub fn open_readonly(path: &Path) -> Result<Connection, CliError> {
    let opened = match immutable_uri(path) {
        Some(uri) => Connection::open_with_flags(
            uri,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_URI,
        ),
        None => Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY),
    };
    opened.map_err(|_| {
        CliError::Usage(format!(
            "cannot open database: {}\nExport it first from the Yasumaro dashboard \
             (Diagnostics/Export) or the archive panel, then pass --db PATH.",
            path.display()
        ))
    })
}

/// SQLite header bytes 18/19 (file format write/read version) are `2` in
/// WAL mode.
const WAL_FORMAT_VERSION: u8 = 2;

/// `file:` URI with `immutable=1` for a WAL-mode file that has no `-wal`
/// sibling, else `None` (plain read-only open).
///
/// Even a read-only connection to a WAL database creates `-shm`/`-wal`
/// files beside it and leaves them behind, because it may not checkpoint or
/// delete them. `immutable=1` skips the WAL index entirely. That is only
/// safe when no `-wal` file exists: such a file may hold committed pages not
/// yet checkpointed (or belong to a live writer), and immutable mode would
/// silently ignore them.
///
/// A leftover `-wal` (e.g. after a crash) therefore forces the plain open,
/// and SQLite may then leave a `-shm` behind. That is accepted: skipping
/// unread WAL frames would return stale data.
fn immutable_uri(path: &Path) -> Option<String> {
    let mut wal_name = path.as_os_str().to_owned();
    wal_name.push("-wal");
    if Path::new(&wal_name).exists() {
        return None;
    }
    let mut header = [0u8; 20];
    let mut file = std::fs::File::open(path).ok()?;
    std::io::Read::read_exact(&mut file, &mut header).ok()?;
    if header[18] != WAL_FORMAT_VERSION || header[19] != WAL_FORMAT_VERSION {
        return None;
    }
    immutable_uri_for(path.to_str()?, cfg!(windows))
}

/// Build the `immutable=1` URI for `text`; `windows` selects Windows path
/// syntax so both styles are testable on any OS. `None` means the path
/// cannot be expressed safely as a URI and the caller falls back to a plain
/// open.
fn immutable_uri_for(text: &str, windows: bool) -> Option<String> {
    let (prefix, rest) = if windows {
        // `canonicalize` yields verbatim `\\?\C:\...`; only the drive form
        // maps onto SQLite's `file:///C:/...` syntax. UNC and other verbatim
        // forms have no unambiguous URI spelling.
        let stripped = text.strip_prefix(r"\\?\").unwrap_or(text);
        let slashed = stripped.replace('\\', "/");
        if slashed.starts_with("//") {
            return None;
        }
        let bytes = slashed.as_bytes();
        if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
            // Drive-relative `C:x.db` depends on per-drive cwd state.
            if bytes.get(2) != Some(&b'/') {
                return None;
            }
            (
                format!("file:///{}:", char::from(bytes[0])),
                slashed[2..].to_owned(),
            )
        } else if text.starts_with(r"\\?\") {
            return None;
        } else {
            (uri_scheme_prefix(&slashed).to_owned(), slashed)
        }
    } else {
        (uri_scheme_prefix(text).to_owned(), text.to_owned())
    };
    let mut uri = prefix;
    for byte in rest.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'/' | b'.' | b'_' | b'-' | b'~') {
            uri.push(char::from(byte));
        } else {
            uri.push_str(&format!("%{byte:02X}"));
        }
    }
    uri.push_str("?immutable=1");
    Some(uri)
}

fn uri_scheme_prefix(path: &str) -> &'static str {
    if path.starts_with('/') {
        // An empty authority keeps a leading `//` in the path from being
        // parsed as a host.
        "file://"
    } else {
        "file:"
    }
}

/// Whether a table named `name` exists in `sqlite_master`.
fn table_present(conn: &Connection, name: &str) -> Result<bool, CliError> {
    let present: Option<String> = conn
        .query_row(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
            [name],
            |row| row.get(0),
        )
        .optional()
        .map_err(|err| CliError::Internal(format!("cannot inspect database schema: {err}")))?;
    Ok(present.is_some())
}

/// Require the `browsing_logs` table.
pub fn assert_browsing_logs(conn: &Connection) -> Result<(), CliError> {
    if table_present(conn, "browsing_logs")? {
        Ok(())
    } else {
        Err(CliError::Db(
            "not a Yasumaro history database: table browsing_logs is missing".to_owned(),
        ))
    }
}

/// Whether the `browsing_logs_fts` table exists.
pub fn has_fts(conn: &Connection) -> Result<bool, CliError> {
    table_present(conn, "browsing_logs_fts")
}

/// Real column names of `browsing_logs` via `PRAGMA table_info`.
pub fn real_columns(conn: &Connection) -> Result<Vec<String>, CliError> {
    let mut stmt = conn
        .prepare("PRAGMA table_info(browsing_logs)")
        .map_err(|err| CliError::Internal(format!("cannot inspect database schema: {err}")))?;
    let names = stmt
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|err| CliError::Internal(format!("cannot inspect database schema: {err}")))?;
    names
        .map(|name| {
            name.map_err(|err| CliError::Internal(format!("cannot read column name: {err}")))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};

    /// Unique temp DB path so parallel tests never share a file.
    fn unique_db_path(tag: &str) -> PathBuf {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        std::env::temp_dir().join(format!(
            "yasumaro-db-test-{}-{n}-{tag}.db",
            std::process::id()
        ))
    }

    /// Create a scratch DB file with `schema`; the connection is closed
    /// (dropped) before the test reopens it read-only.
    fn create_db(path: &Path, schema: &str) {
        let conn = Connection::open(path).expect("test fixture: create db");
        conn.execute_batch(schema)
            .expect("test fixture: apply schema");
    }

    /// Remove a scratch DB file; failures are ignored (best effort).
    fn remove_db(path: &Path) {
        let _ = std::fs::remove_file(path);
    }

    const LOGS_SCHEMA: &str = "CREATE TABLE browsing_logs (\
        id INTEGER PRIMARY KEY, \
        url TEXT NOT NULL, \
        title TEXT, \
        created_at INTEGER NOT NULL\
        );";

    #[test]
    fn exit_codes_match_spec() {
        assert_eq!(CliError::Usage("u".to_owned()).exit_code(), 2);
        assert_eq!(CliError::Db("d".to_owned()).exit_code(), 1);
        assert_eq!(CliError::Internal("i".to_owned()).exit_code(), 1);
        assert_eq!(CliError::Copy("c".to_owned()).exit_code(), 3);
    }

    #[test]
    fn readonly_open_missing_file_fails_without_creating() {
        let path = unique_db_path("missing");
        assert!(!path.exists());
        let err = open_readonly(&path).expect_err("missing db must fail");
        assert!(!path.exists(), "read-only open must not create the file");
        let message = err.to_string();
        assert!(
            message.contains(path.to_string_lossy().as_ref()),
            "error must name the path: {message}"
        );
        assert!(
            message.contains("Diagnostics/Export"),
            "error must point at Dashboard Diagnostics/Export: {message}"
        );
        assert_eq!(err.exit_code(), 2);
    }

    fn sidecar(path: &Path, suffix: &str) -> PathBuf {
        let mut name = path.as_os_str().to_owned();
        name.push(suffix);
        PathBuf::from(name)
    }

    fn remove_with_sidecars(path: &Path) {
        for suffix in ["-wal", "-shm"] {
            let _ = std::fs::remove_file(sidecar(path, suffix));
        }
        remove_db(path);
    }

    fn create_wal_db(path: &Path) {
        create_db(
            path,
            "PRAGMA journal_mode=WAL; CREATE TABLE browsing_logs (id INTEGER); \
             INSERT INTO browsing_logs VALUES (1);",
        );
        assert!(
            !sidecar(path, "-wal").exists(),
            "closing the writer checkpoints and removes -wal"
        );
    }

    fn row_count(conn: &Connection) -> i64 {
        conn.query_row("SELECT COUNT(*) FROM browsing_logs", [], |row| row.get(0))
            .expect("count rows")
    }

    #[test]
    fn readonly_open_of_wal_db_leaves_no_sidecar_files() {
        // Characters that need URI escaping must still reach the same file.
        let path = unique_db_path("wal dir?#%");
        create_wal_db(&path);
        let before = std::fs::read(&path).expect("db bytes");
        let conn = open_readonly(&path).expect("WAL db must open");
        assert_eq!(row_count(&conn), 1);
        assert!(conn.execute("CREATE TABLE probe (id INTEGER)", []).is_err());
        drop(conn);
        assert!(!sidecar(&path, "-wal").exists(), "no -wal left behind");
        assert!(!sidecar(&path, "-shm").exists(), "no -shm left behind");
        assert_eq!(std::fs::read(&path).expect("db bytes"), before);
        remove_with_sidecars(&path);
    }

    #[test]
    fn readonly_open_reads_uncheckpointed_wal_content() {
        let path = unique_db_path("wal-live");
        create_wal_db(&path);
        let writer = Connection::open(&path).expect("writer");
        writer
            .execute_batch("PRAGMA wal_autocheckpoint=0; INSERT INTO browsing_logs VALUES (2);")
            .expect("uncheckpointed insert");
        assert!(sidecar(&path, "-wal").exists());
        let conn = open_readonly(&path).expect("WAL db with live -wal must open");
        assert_eq!(row_count(&conn), 2, "rows still in -wal must be visible");
        drop(conn);
        drop(writer);
        remove_with_sidecars(&path);
    }

    #[test]
    fn immutable_uri_unix_forms() {
        assert_eq!(
            immutable_uri_for("/tmp/x.db", false).as_deref(),
            Some("file:///tmp/x.db?immutable=1")
        );
        assert_eq!(
            immutable_uri_for("/a b/%?#/日本.db", false).as_deref(),
            Some("file:///a%20b/%25%3F%23/%E6%97%A5%E6%9C%AC.db?immutable=1")
        );
        assert_eq!(
            immutable_uri_for("//host/x.db", false).as_deref(),
            Some("file:////host/x.db?immutable=1")
        );
    }

    #[test]
    fn immutable_uri_windows_forms() {
        assert_eq!(
            immutable_uri_for(r"C:\a b\日本.db", true).as_deref(),
            Some("file:///C:/a%20b/%E6%97%A5%E6%9C%AC.db?immutable=1")
        );
        assert_eq!(
            immutable_uri_for(r"\\?\C:\x.db", true).as_deref(),
            Some("file:///C:/x.db?immutable=1")
        );
        assert_eq!(immutable_uri_for(r"\\server\share\x.db", true), None);
        assert_eq!(immutable_uri_for(r"\\?\UNC\server\share\x.db", true), None);
        assert_eq!(immutable_uri_for("C:x.db", true), None);
    }

    #[test]
    fn readonly_open_rejects_writes() {
        let path = unique_db_path("readonly");
        create_db(&path, LOGS_SCHEMA);
        let conn = open_readonly(&path).expect("fixture db must open");
        let write = conn.execute("CREATE TABLE probe (id INTEGER)", []);
        assert!(write.is_err(), "read-only handle must reject writes");
        remove_db(&path);
    }

    #[test]
    fn assert_browsing_logs_detects_missing_table() {
        let path = unique_db_path("notable");
        create_db(&path, "CREATE TABLE other (id INTEGER);");
        let conn = open_readonly(&path).expect("fixture db must open");
        let err = assert_browsing_logs(&conn).expect_err("missing table must fail");
        assert_eq!(
            err.to_string(),
            "not a Yasumaro history database: table browsing_logs is missing"
        );
        assert_eq!(err.exit_code(), 1);
        remove_db(&path);
    }

    #[test]
    fn assert_browsing_logs_passes_when_present() {
        let path = unique_db_path("logs");
        create_db(&path, LOGS_SCHEMA);
        let conn = open_readonly(&path).expect("fixture db must open");
        assert_browsing_logs(&conn).expect("browsing_logs exists");
        remove_db(&path);
    }

    #[test]
    fn has_fts_reports_presence() {
        let with_fts = unique_db_path("fts-yes");
        create_db(
            &with_fts,
            "CREATE TABLE browsing_logs (id INTEGER); \
             CREATE TABLE browsing_logs_fts (term TEXT);",
        );
        let conn = open_readonly(&with_fts).expect("fixture db must open");
        assert!(has_fts(&conn).expect("has_fts must not fail"));

        let without_fts = unique_db_path("fts-no");
        create_db(&without_fts, "CREATE TABLE browsing_logs (id INTEGER);");
        let conn = open_readonly(&without_fts).expect("fixture db must open");
        assert!(!has_fts(&conn).expect("has_fts must not fail"));

        remove_db(&with_fts);
        remove_db(&without_fts);
    }

    #[test]
    fn real_columns_lists_table_columns() {
        let path = unique_db_path("cols");
        create_db(&path, LOGS_SCHEMA);
        let conn = open_readonly(&path).expect("fixture db must open");
        let columns = real_columns(&conn).expect("PRAGMA must succeed");
        for expected in ["id", "url", "created_at"] {
            assert!(
                columns.iter().any(|c| c == expected),
                "missing column {expected}: {columns:?}"
            );
        }
        remove_db(&path);
    }

    #[test]
    fn config_errors_map_to_exit_codes() {
        let broken: CliError = crate::config::parse_config_str("[[[")
            .expect_err("broken TOML must fail")
            .into();
        assert_eq!(broken.exit_code(), 2);

        let invalid: CliError = crate::config::parse_config_str("limit = 0")
            .expect_err("invalid value must fail")
            .into();
        assert_eq!(invalid.exit_code(), 2);
    }
}
