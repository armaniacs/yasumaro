/**
 * encryptedBackupService.ts
 * 履歴(SQLite DB全体)と設定を1つの暗号化ファイルにまとめてエクスポート/インポートする。
 */

import { settingsRepository } from '../utils/storage/SettingsRepository.js';
import { exportDb } from './exportLogsService.js';
import { restoreDb, isServiceError } from './dashboardSqliteService.js';
import { encryptEnvelope, decryptBackupEnvelope, isEncryptionEnvelope } from '../utils/crypto/index.js';
import type { EncryptionEnvelope } from '../utils/crypto/index.js';
import {
  createSplitBackup,
  parseSplitBackup,
  isSplitBackupContainer,
  type SplitBackupContainer,
  type SplitBackupInput,
  type CreateSplitBackupOptions,
} from './encryptedBackupSplitCodec.js';
import type { Settings } from '../utils/storage/types.js';
import { errorMessage } from '../utils/errorUtils.js';
import { validateRestorableSettings } from '../utils/storage/restorableSettings.js';
import { DAILY_NOTE_PATH_JUDGES, EXPORT_PATH_JUDGES } from '../utils/settingsExportImport.js';
import { bytesToBase64, base64ToBytes } from '../utils/crypto/index.js';
import { isMasterPasswordEnabled, unlockWithPassword } from '../utils/storage/encryptionSession.js';
import { isLocked } from '../utils/storage/authGuard.js';

export const BACKUP_PAYLOAD_VERSION = 1;

interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: Settings;
  historyDbBase64: string;
}

async function buildBackupPayload(): Promise<BackupPayload> {
  const settings = await settingsRepository.getAll();
  const dbBlob = await exportDb();
  const dbBuffer = await dbBlob.arrayBuffer();
  const historyDbBase64 = bytesToBase64(new Uint8Array(dbBuffer));

  return {
    version: BACKUP_PAYLOAD_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    historyDbBase64,
  };
}

function isBackupPayload(data: unknown): data is BackupPayload {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.version === 'number' &&
    typeof d.exportedAt === 'string' &&
    typeof d.settings === 'object' && d.settings !== null &&
    typeof d.historyDbBase64 === 'string'
  );
}

/**
 * 履歴+設定を暗号化バックアップとしてエクスポートする。
 * @throws exportDb() が失敗した場合（履歴DBが読めない場合）
 */
export async function exportEncryptedBackup(
  password: string,
  onStage?: (s: 'readingDb' | 'encrypting') => void,
): Promise<EncryptionEnvelope> {
  onStage?.('readingDb');
  const payload = await buildBackupPayload();
  const json = JSON.stringify(payload);
  onStage?.('encrypting');
  return encryptEnvelope(json, password);
}

/**
 * 履歴+設定を分割暗号化バックアップとしてエクスポートする。
 * 単一エンベロープでは汎用上限に収まらない大容量 DB 向け。各パートは
 * 汎用上限内に収まる。@throws exportDb() が失敗した場合
 */
export async function exportEncryptedSplitBackup(
  password: string,
  onStage?: (s: 'readingDb' | 'encrypting') => void,
  options?: CreateSplitBackupOptions,
): Promise<SplitBackupContainer> {
  onStage?.('readingDb');
  const payload = await buildBackupPayload();
  onStage?.('encrypting');
  // WHY payload directly, not a restated SplitBackupInput literal: the payload
  // already satisfies SplitBackupInput structurally, and restating its fields
  // one by one would silently drop any future payload field from the split
  // path only (the compiler cannot catch a missing re-copied field). Passing
  // the whole object makes "every payload field flows into the split backup"
  // the structural contract (PBI 2026-12-03-08).
  return createSplitBackup(payload, password, options);
}

/**
 * 分割暗号化バックアップをインポートし、設定と DB を復元する。
 * 単一形式と同じく、失敗時は既存データを一切変更せず失敗を返す。
 */
export async function importEncryptedSplitBackup(
  container: SplitBackupContainer,
  password: string,
  onStage?: (s: 'decrypting' | 'restoringDb' | 'restoringSettings') => void,
): Promise<{ success: boolean; error?: string; skippedKeys?: string[] }> {
  let payload: SplitBackupInput;
  try {
    onStage?.('decrypting');
    payload = await parseSplitBackup(container, password, { expectedVersion: BACKUP_PAYLOAD_VERSION });
  } catch (error) {
    return { success: false, error: `Decryption failed: ${errorMessage(error)}` };
  }
  return restorePayloadObject(payload, password, onStage);
}

export function isEncryptedSplitBackupFile(data: unknown): data is SplitBackupContainer {
  return isSplitBackupContainer(data);
}

type RestoreStage = 'decrypting' | 'restoringDb' | 'restoringSettings';

/**
 * 暗号化バックアップをインポートし、設定とDBを復元する。
 * パスフレーズ誤り・データ破損・バージョン不一致の場合は既存データを一切変更せず失敗を返す。
 */
export async function importEncryptedBackup(
  envelope: EncryptionEnvelope,
  password: string,
  onStage?: (s: 'decrypting' | 'restoringDb' | 'restoringSettings') => void,
): Promise<{ success: boolean; error?: string; skippedKeys?: string[] }> {
  let json: string;
  try {
    onStage?.('decrypting');
    // WHY backup context, not the generic decryptEnvelope: a legitimate
    // backup embeds a base64 SQLite DB and may exceed the generic 10 MiB
    // pre-decode cap. The backup cap (limits.ts) is still a pre-auth length
    // gate — cheap-auth-first order is unchanged — it only budgets for the
    // file size the panel already enforces at pick time.
    json = await decryptBackupEnvelope(envelope, password);
  } catch (error) {
    return { success: false, error: `Decryption failed: ${errorMessage(error)}` };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch (error) {
    return { success: false, error: `Invalid backup content: ${errorMessage(error)}` };
  }

  return restorePayloadObject(payload, password, onStage);
}

/**
 * 復号済みペイロードの検証と復元。単一形式と分割形式で共有し、
 * バージョン確認、セッション確立、DB 復元、設定復元の順序を統一する。
 */
async function restorePayloadObject(
  payload: unknown,
  password: string,
  onStage?: (s: RestoreStage) => void,
): Promise<{ success: boolean; error?: string; skippedKeys?: string[] }> {
  if (!isBackupPayload(payload)) {
    return { success: false, error: 'Invalid backup payload structure' };
  }

  if (payload.version !== BACKUP_PAYLOAD_VERSION) {
    return { success: false, error: `Unsupported backup version: ${payload.version}` };
  }

  // WHY: the dashboard auth modal verifies the password but deliberately
  // does not unlock the session, and a fresh set starts locked — so a
  // correct password alone would still fail below at setAll with
  // ENCRYPTION_LOCKED. Three cases after decryption proved the backup
  // password: (1) no master password is set — the anonymous-key path
  // applies untouched, nothing to unlock; (2) a master password is set and
  // the session is already unlocked — skip the unlock attempt entirely,
  // because the backup password is not necessarily the master password and
  // trying it would fail (or disturb) a ready session; (3) a master
  // password is set and the session is locked — establish the session from
  // the verified password (the same takeover changeMasterPassword performs)
  // before touching settings. A mismatch in case (3) means the backup
  // password is not the master password, so the error tells the user to
  // unlock with the master password first instead of failing at setAll.
  if (await isMasterPasswordEnabled()) {
    if (await isLocked()) {
      const unlocked = await unlockWithPassword(password);
      if (!unlocked) {
        return { success: false, error: 'Could not unlock the encryption session with the provided password. Unlock with the master password first, then retry the import.' };
      }
    }
  }

  const dbBytes = base64ToBytes(payload.historyDbBase64);
  onStage?.('restoringDb');
  const restored = await restoreDb(dbBytes);
  if (isServiceError(restored)) {
    return { success: false, error: `Failed to restore history database: ${restored.error}` };
  }

  // WHY: the runtime value is untrusted parsed JSON; the declared Settings
  // type is not verified, so the validator re-checks every key before restore.
  const { sanitized, skippedKeys } = validateRestorableSettings(payload.settings);

  // Review follow-up (PBI 2026-12-03-01/-02 daily note path/filename,
  // PBI 2026-12-04-01 export folder): the allowlist checks types only, so a
  // type-valid but unsafe path value would survive restore — making every
  // recording throw (daily) or silently redirect the export folder (export).
  // Drop such keys here the same way the type validation drops bad keys:
  // setAll then keeps the current safe value instead of importing a broken
  // configuration. The key -> judge mapping is the shared path-judge tables
  // (settingsExportImport); only the policy differs (drop key here, reject
  // the payload there).
  for (const [pathKey, judge] of [...DAILY_NOTE_PATH_JUDGES, ...EXPORT_PATH_JUDGES]) {
    const pathValue = sanitized[pathKey];
    if (pathValue === undefined) continue;
    if (typeof pathValue !== 'string' || judge(pathValue) !== null) {
      delete sanitized[pathKey];
      skippedKeys.push(pathKey);
    }
  }

  onStage?.('restoringSettings');
  await settingsRepository.setAll(sanitized);

  return { success: true, skippedKeys };
}

export function isEncryptedBackupFile(data: unknown): data is EncryptionEnvelope {
  return isEncryptionEnvelope(data);
}
