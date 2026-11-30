mod cli;
mod commands;
mod config;
mod copy;
mod db;
mod output;
mod params;
mod queries;
mod repl;

/// Process exit codes. They are part of the CLI's scripting contract:
/// 1 = runtime/database error, 2 = usage error,
/// 3 = clipboard copy failed after the output was already written.
pub const EXIT_OK: i32 = 0;
pub const EXIT_ERROR: i32 = 1;
pub const EXIT_USAGE: i32 = 2;
pub const EXIT_COPY: i32 = 3;

fn real_main() -> i32 {
    let cli = cli::parse_cli();
    match cli.command {
        None => repl::run_repl(),
        Some(command) => {
            let stdout = std::io::stdout();
            let mut out = stdout.lock();
            let stderr = std::io::stderr();
            let mut err_out = stderr.lock();
            let env = cli::Env::from_process();
            commands::dispatch(&command, &env, &mut out, &mut err_out, &commands::real_copy)
        }
    }
}

fn main() {
    std::process::exit(real_main());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exit_codes_match_spec() {
        assert_eq!(EXIT_OK, 0);
        assert_eq!(EXIT_ERROR, 1);
        assert_eq!(EXIT_USAGE, 2);
        assert_eq!(EXIT_COPY, 3);
    }
}
