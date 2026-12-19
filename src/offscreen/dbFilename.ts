/**
 * dbFilename.ts — the SQLite database file name, declared exactly once.
 *
 * The OPFS worker, the IDB VFS engine, the backup/restore path and the status
 * path all open the same file, and each used to carry its own `const
 * DB_FILENAME = 'yasumaro.db'`. A rename then needed four edits, and a partial
 * rename is not a failure that announces itself: the backend opens a second,
 * empty database and the history simply reads as gone.
 *
 * The historical AccessHandlePoolVFS filename constant was removed with the
 * legacy migration sunset (2026-12-17); this declaration is now the single
 * source for the current database name.
 */
export const DB_FILENAME = 'yasumaro.db';
