/**
 * sqliteAlert.ts
 * Tracks consecutive SQLite failures and fires chrome.notifications
 * when a persistent failure threshold is reached.
 *
 * Initialization errors (OPFS unavailable, offscreen not ready) are
 * excluded from the critical alert to avoid noisy alerts during startup.
 */

import { LogType, ErrorCode } from '../utils/logger/types.js';
import { addLog } from '../utils/logger/core.js';
import { logCritical } from '../utils/logger/api.js';
import { ChromeNotificationCriticalSink } from '../utils/logger/criticalAlertSink.js';
import { createSessionPersistedState } from './sessionPersistedState.js';

const ALERT_THRESHOLD = 3;
const ALERT_COOLDOWN_MS = 60 * 60 * 1000;
/** Skip critical alert for errors matching these patterns during first 30s */
const INIT_GRACE_PERIOD_MS = 30_000;
const INIT_SUPPRESSED_PATTERNS = ['OPFS Worker unavailable', 'timed out', 'offscreen'];

/**
 * Session key for the alert counters. The service worker is ephemeral (MV3):
 * module variables alone lose the consecutive-failure count on every restart,
 * so the counters are written through to chrome.storage.session (which
 * survives SW restarts within the browser session) and rehydrated at module
 * load. A plain string key is used — this is SW-lifetime state, not a user
 * setting, so it stays out of StorageKeys/DEFAULT_SETTINGS.
 */
const SQLITE_ALERT_SESSION_KEY = 'sqliteAlertState';

interface SqliteAlertState {
    consecutiveFailures: number;
    lastAlertTime: number;
    firstFailureTime: number;
}

const alertState = createSessionPersistedState<SqliteAlertState>({
    key: SQLITE_ALERT_SESSION_KEY,
    initial: { consecutiveFailures: 0, lastAlertTime: 0, firstFailureTime: 0 },
    validate: (raw) => {
        if (raw === null || typeof raw !== 'object') return null;
        const state = raw as Partial<SqliteAlertState>;
        if (
            typeof state.consecutiveFailures === 'number' &&
            typeof state.lastAlertTime === 'number' &&
            typeof state.firstFailureTime === 'number'
        ) {
            return {
                consecutiveFailures: state.consecutiveFailures,
                lastAlertTime: state.lastAlertTime,
                firstFailureTime: state.firstFailureTime,
            };
        }
        return null;
    },
});

/**
 * Rehydrate the alert counters after a service worker restart. Called once at
 * module load (module top-level code runs on every SW wake); callers that
 * need the restored values synchronously after a restart should await this.
 */
export function restoreSqliteAlertState(): Promise<void> {
    return alertState.restore().then(() => undefined);
}

// SW wake re-runs module top-level code, so this rehydrates the counters that
// the previous SW lifetime persisted.
void restoreSqliteAlertState();

const criticalSink = new ChromeNotificationCriticalSink();

export function recordSqliteFailure(component: string, error: string): void {
    // PBI 2027-01-01-15: a failure arriving before restore must not mark state
    // mutated and discard the persisted counters; queue it after restore.
    alertState.afterRestore(() => {
        const current = alertState.value;
        let consecutiveFailures = current.consecutiveFailures + 1;
        let firstFailureTime = current.firstFailureTime === 0 ? Date.now() : current.firstFailureTime;
        let lastAlertTime = current.lastAlertTime;

        addLog(LogType.ERROR, `SqliteAlert: ${component} failure`, {
            consecutiveFailures,
            error,
            _errorCode: ErrorCode.STORAGE_READ_FAILURE,
            _source: 'sqliteAlert',
        });

        const elapsed = Date.now() - firstFailureTime;
        const isInitError = elapsed < INIT_GRACE_PERIOD_MS &&
            INIT_SUPPRESSED_PATTERNS.some(p => error.includes(p));

        if (!isInitError &&
            consecutiveFailures >= ALERT_THRESHOLD &&
            Date.now() - lastAlertTime > ALERT_COOLDOWN_MS) {
            lastAlertTime = Date.now();
            consecutiveFailures = 0;

            void logCritical(
                `SQLite persistent failure in ${component}`,
                { component, totalFailures: ALERT_THRESHOLD, lastError: error },
                ErrorCode.STORAGE_READ_FAILURE,
                'sqliteAlert',
                criticalSink
            );
        }

        alertState.update(() => ({ consecutiveFailures, lastAlertTime, firstFailureTime }));
    });
}

export function recordSqliteSuccess(): void {
    alertState.afterRestore(() => {
        const current = alertState.value;
        // Skip the session write in the steady success state — every gateway call
        // lands here and the snapshot is already the all-zero default.
        if (current.consecutiveFailures !== 0 || current.firstFailureTime !== 0) {
            alertState.update((state) => ({
                ...state,
                consecutiveFailures: 0,
                firstFailureTime: 0,
            }));
        }
    });
}

function _resetForTesting(): void {
    alertState.resetForTesting();
}
