// @layer 1 — Export download helpers: shared timestamped filename + Blob anchor click (PBI 2026-12-03-14)

/**
 * Shared timestamped export filename (PBI 2026-12-03-14).
 *
 * Single owner of the pad-start `YYYYMMDD-HHMMSS` stamp that
 * `settingsExportImport` and `encryptedBackupPanel` previously duplicated.
 * The prefix and suffix are parameters so each caller keeps its historical
 * filename byte-identical (pinned in `__tests__/exportDownload.test.ts`):
 * - plaintext settings export: `yasumaro-settings-YYYYMMDD-HHMMSS.json`
 * - encrypted settings export: `yasumaro-settings-YYYYMMDD-HHMMSS-encrypted.json`
 * - encrypted backup export: `yasumaro-backup-YYYYMMDD-HHMMSS.encrypted.json`
 *
 * @param prefix - filename prefix, including its trailing dash
 * @param suffix - filename suffix, including its leading dot
 */
export function timestampedExportFilename(prefix: string, suffix: string): string {
  const date = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${prefix}${day}-${time}${suffix}`;
}

/**
 * Persist a JSON payload as a downloadable file, owning the
 * Blob anchor click revoke lifecycle in one place. Moved verbatim from
 * `settingsExportImport.saveJsonToFile` (PBI 2026-12-03-14) so the settings
 * module keeps no DOM side effects of its own; callers are limited to the
 * settings export paths. The synchronous revoke is kept as-is on purpose:
 * settings exports are small, unlike the large backups for which
 * `exportLogsService.downloadBlob` keeps a bounded 60s revoke timer (see
 * `exportLogsRevokeJustification.test.ts`).
 *
 * @param json - serialized payload to save
 * @param filename - download filename for the anchor
 */
export function downloadJsonFile(json: string, filename: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
