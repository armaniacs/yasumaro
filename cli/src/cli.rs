use std::path::PathBuf;

use clap::{Args, CommandFactory, FromArgMatches, Parser, Subcommand};

use crate::config;

/// Read-only CLI for exported Yasumaro history databases.
///
/// Bare invocation (no subcommand) starts the interactive shell. Value flags
/// stay `String` so the [`crate::params`] parsers — not clap's type errors — produce
/// the user-facing message text (`invalid --limit: …` and friends, exit 2),
/// which is shared with the REPL.
#[derive(Debug, Parser)]
#[command(
    name = "yasumaro",
    version,
    about = "Read-only CLI for exported Yasumaro history databases"
)]
pub(crate) struct Cli {
    #[command(subcommand)]
    pub(crate) command: Option<Commands>,
}

#[derive(Debug, PartialEq, Eq, Subcommand)]
pub(crate) enum Commands {
    /// Search history (requires --query TEXT)
    Search(SearchArgs),
    /// List history with filters
    List(ListArgs),
    /// Show one record by id
    Show(ShowArgs),
    /// Database statistics
    Stats(StatsArgs),
    /// Export records as json/csv/md
    Export(ExportArgs),
    /// Show resolved config paths and defaults
    Config(ConfigArgs),
}

#[derive(Debug, Default, PartialEq, Eq, Args)]
pub(crate) struct SearchArgs {
    /// Full-text query
    #[arg(long)]
    pub(crate) query: Option<String>,
    /// Exact domain match
    #[arg(long)]
    pub(crate) domain: Option<String>,
    /// Tag substring match
    #[arg(long)]
    pub(crate) tag: Option<String>,
    /// Only starred rows
    #[arg(long)]
    pub(crate) starred: bool,
    /// Max rows (positive integer, default from config)
    #[arg(long)]
    pub(crate) limit: Option<String>,
    /// Rows to skip (default 0)
    #[arg(long)]
    pub(crate) offset: Option<String>,
    /// Earliest date (YYYY-MM-DD or ISO-8601)
    #[arg(long)]
    pub(crate) from: Option<String>,
    /// Latest date, end-of-day inclusive
    #[arg(long)]
    pub(crate) to: Option<String>,
    /// Database path (overrides env/config)
    #[arg(long)]
    pub(crate) db: Option<String>,
    /// JSON output
    #[arg(long)]
    pub(crate) json: bool,
    /// Copy the output to the clipboard
    #[arg(long)]
    pub(crate) copy: bool,
}

#[derive(Debug, Default, PartialEq, Eq, Args)]
pub(crate) struct ListArgs {
    /// Exact domain match
    #[arg(long)]
    pub(crate) domain: Option<String>,
    /// Tag substring match
    #[arg(long)]
    pub(crate) tag: Option<String>,
    /// Only starred rows
    #[arg(long)]
    pub(crate) starred: bool,
    /// Earliest date (YYYY-MM-DD or ISO-8601)
    #[arg(long)]
    pub(crate) from: Option<String>,
    /// Latest date, end-of-day inclusive
    #[arg(long)]
    pub(crate) to: Option<String>,
    /// Max rows (positive integer, default from config)
    #[arg(long)]
    pub(crate) limit: Option<String>,
    /// Rows to skip (default 0)
    #[arg(long)]
    pub(crate) offset: Option<String>,
    /// Database path (overrides env/config)
    #[arg(long)]
    pub(crate) db: Option<String>,
    /// JSON output
    #[arg(long)]
    pub(crate) json: bool,
    /// Copy the output to the clipboard
    #[arg(long)]
    pub(crate) copy: bool,
}

#[derive(Debug, Default, PartialEq, Eq, Args)]
pub(crate) struct ShowArgs {
    /// Record id
    #[arg(long)]
    pub(crate) id: Option<String>,
    /// Database path (overrides env/config)
    #[arg(long)]
    pub(crate) db: Option<String>,
    /// JSON output
    #[arg(long)]
    pub(crate) json: bool,
    /// Copy the output to the clipboard
    #[arg(long)]
    pub(crate) copy: bool,
}

#[derive(Debug, Default, PartialEq, Eq, Args)]
pub(crate) struct StatsArgs {
    /// Database path (overrides env/config)
    #[arg(long)]
    pub(crate) db: Option<String>,
    /// JSON output
    #[arg(long)]
    pub(crate) json: bool,
    /// Copy the output to the clipboard
    #[arg(long)]
    pub(crate) copy: bool,
}

#[derive(Debug, Default, PartialEq, Eq, Args)]
pub(crate) struct ExportArgs {
    /// Export format: json, csv, or md (default json)
    #[arg(long)]
    pub(crate) format: Option<String>,
    /// Full-text query (empty lists with filters)
    #[arg(long)]
    pub(crate) query: Option<String>,
    /// Exact domain match
    #[arg(long)]
    pub(crate) domain: Option<String>,
    /// Tag substring match
    #[arg(long)]
    pub(crate) tag: Option<String>,
    /// Only starred rows
    #[arg(long)]
    pub(crate) starred: bool,
    /// Earliest date (YYYY-MM-DD or ISO-8601)
    #[arg(long)]
    pub(crate) from: Option<String>,
    /// Latest date, end-of-day inclusive
    #[arg(long)]
    pub(crate) to: Option<String>,
    /// Max rows (positive integer, default from config)
    #[arg(long)]
    pub(crate) limit: Option<String>,
    /// Rows to skip (default 0)
    #[arg(long)]
    pub(crate) offset: Option<String>,
    /// Database path (overrides env/config)
    #[arg(long)]
    pub(crate) db: Option<String>,
    /// Write to FILE instead of stdout (only when explicit)
    #[arg(long)]
    pub(crate) out: Option<String>,
    /// Copy the exported text to the clipboard
    #[arg(long)]
    pub(crate) copy: bool,
}

#[derive(Debug, Default, PartialEq, Eq, Args)]
pub(crate) struct ConfigArgs {
    /// JSON output
    #[arg(long)]
    pub(crate) json: bool,
}

/// Process environment inputs for one dispatch: the resolved config file
/// path plus the `$YASUMARO_DB` value read at startup. Threaded through
/// explicitly (instead of read deep inside `with_db`) so tests can point at
/// fixture files without touching process-global env vars.
#[derive(Debug, Clone)]
pub(crate) struct Env {
    pub(crate) config_path: PathBuf,
    pub(crate) env_db: Option<String>,
}

impl Env {
    pub(crate) fn from_process() -> Self {
        Self {
            config_path: config::default_config_path(),
            env_db: std::env::var("YASUMARO_DB").ok(),
        }
    }
}

/// Usage text. It doubles as the top-level `--help` long body (see
/// [`parse_cli`]) so the hand-written overview and clap's help stay one text.
fn usage_text() -> &'static str {
    "yasumaro - read-only CLI for exported Yasumaro history databases\n\
     \n\
     Usage:\n\
     \x20 yasumaro search --query \"TEXT\" [--domain D] [--tag T] [--starred] [--limit N] [--db PATH] [--json] [--copy]\n\
     \x20 yasumaro list [--domain D] [--tag T] [--starred] [--from DATE] [--to DATE] [--db PATH] [--json] [--copy]\n\
     \x20 yasumaro show --id N [--db PATH] [--json] [--copy]\n\
     \x20 yasumaro stats [--db PATH] [--json]\n\
     \x20 yasumaro export --format json|csv|md [--query TEXT] [--db PATH] [--out FILE]\n\
     \x20 yasumaro config [--json]\n\
     \x20 yasumaro               interactive shell (Ctrl+R searches history, exit to quit)\n\
     \n\
     Common flags: --db PATH  --json  --copy  --limit N  --offset N  --help  --version\n\
     Config file: ~/.config/yasumaro/config.toml (or $YASUMARO_CONFIG)\n\
     Database resolution: --db > $YASUMARO_DB > config db_path > ./yasumaro.db\n"
}

/// Parse stdio args: like `Cli::try_parse` but with [`usage_text`] as the
/// `--help` long body. Parse failures print to the right stream and exit
/// with clap's code (0 for help/version, 2 for usage errors, matching
/// [`crate::EXIT_USAGE`] for unknown commands/flags).
pub(crate) fn parse_cli() -> Cli {
    let command = Cli::command().long_about(usage_text());
    let matches = command
        .try_get_matches_from(std::env::args())
        .unwrap_or_else(|err| err.exit());
    Cli::from_arg_matches(&matches).unwrap_or_else(|err| err.exit())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn help_flag_exits_zero_equivalent() {
        let err =
            Cli::try_parse_from(["yasumaro", "--help"]).expect_err("--help must short-circuit");
        assert_eq!(err.kind(), clap::error::ErrorKind::DisplayHelp);
    }

    #[test]
    fn version_flag_exits_zero_equivalent() {
        let err = Cli::try_parse_from(["yasumaro", "--version"])
            .expect_err("--version must short-circuit");
        assert_eq!(err.kind(), clap::error::ErrorKind::DisplayVersion);
    }

    #[test]
    fn bare_invocation_parses() {
        let cli = Cli::try_parse_from(["yasumaro"]).expect("bare invocation must parse");
        assert_eq!(cli.command, None);
    }

    #[test]
    fn clap_version_matches_package_version() {
        let cmd = Cli::command();
        let version = cmd.get_version().unwrap_or_default();
        assert_eq!(version, env!("CARGO_PKG_VERSION"));
    }

    #[test]
    fn usage_text_covers_commands_and_resolution() {
        let text = usage_text();
        for needle in [
            "yasumaro search",
            "yasumaro list",
            "yasumaro show",
            "yasumaro stats",
            "yasumaro export",
            "yasumaro config",
            "--db > $YASUMARO_DB > config db_path > ./yasumaro.db",
        ] {
            assert!(text.contains(needle), "usage text missing: {needle}");
        }
    }

    #[test]
    fn unknown_command_is_a_parse_error() {
        let err =
            Cli::try_parse_from(["yasumaro", "frobnicate"]).expect_err("unknown command must fail");
        assert_ne!(err.kind(), clap::error::ErrorKind::DisplayHelp);
    }

    #[test]
    fn unknown_flag_is_a_parse_error() {
        let err = Cli::try_parse_from(["yasumaro", "search", "--bogus"])
            .expect_err("unknown flag must fail");
        assert_ne!(err.kind(), clap::error::ErrorKind::DisplayHelp);
    }

    #[test]
    fn subcommands_parse_their_flags() {
        let cli = Cli::try_parse_from([
            "yasumaro",
            "search",
            "--query",
            "Guide",
            "--domain",
            "example.com",
            "--json",
            "--copy",
        ])
        .expect("search flags must parse");
        match cli.command {
            Some(Commands::Search(args)) => {
                assert_eq!(args.query.as_deref(), Some("Guide"));
                assert_eq!(args.domain.as_deref(), Some("example.com"));
                assert!(args.json && args.copy);
            }
            other => panic!("expected search, got {other:?}"),
        }
        let cli = Cli::try_parse_from(["yasumaro", "export", "--format", "csv", "--out", "f"])
            .expect("export flags must parse");
        assert!(matches!(cli.command, Some(Commands::Export(_))));
    }

    #[test]
    fn short_aliases_parse() {
        assert_eq!(
            Cli::try_parse_from(["yasumaro", "-h"])
                .expect_err("-h must short-circuit")
                .kind(),
            clap::error::ErrorKind::DisplayHelp
        );
        assert_eq!(
            Cli::try_parse_from(["yasumaro", "-V"])
                .expect_err("-V must short-circuit")
                .kind(),
            clap::error::ErrorKind::DisplayVersion
        );
    }
}
