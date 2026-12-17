/**
 * reviewSummaryGenerator.ts
 * 週次/月次レビューサマリの生成ロジック
 *
 * 対象期間の閲覧履歴を集計し、AI要約を用いたダイジェストMarkdownファイルを生成する。
 * 出力先: ~/Downloads/Yasumaro/YYYY-week-NN.md / YYYY-month-NN.md
 *
 * AIServiceとSQLite queryはfactory引数で注入する（ADR 2026-07-27、deep-dig 子PBI 5）。
 * インスタンスはcomposition rootで1度だけ生成し、alarmとGENERATE_REVIEW_SUMMARYが共有する。
 */

import { textToBase64 } from '../utils/crypto/primitives.js';
import { settingsRepository, type SettingsRepository } from '../utils/storage/SettingsRepository.js';
import { DEFAULT_SETTINGS } from '../utils/storage/defaults.js';
import { StorageKeys } from '../utils/storage/types.js';
import type { AIService } from './ai/AIService.js';
import type { SqliteClient } from './sqlite/offscreenGateway.js';
import { LogType } from '../utils/logger/types.js';
import { addLog } from '../utils/logger/core.js';
import { errorMessage } from '../utils/errorUtils.js';
import { sanitizeForObsidian } from '../utils/markdownSanitizer.js';
import { resolveSafeExportDir } from '../utils/pathSanitizer.js';
import type { BrowsingLogRecord } from '../utils/sqlite-types.js';
import type { ReviewSummaryResult } from '../messaging/types.js';
import { formatLocalDateString } from '../utils/localDate.js';
import { getUserLocale } from '../utils/localeUtils.js';
import { Mutex } from '../utils/Mutex.js';

type ReviewLogEntry = BrowsingLogRecord & { id: number };

/** Review summary生成器。alarmとmessage handlerが同一インスタンスを共有する。 */
export interface ReviewSummaryGenerator {
  /**
   * Builds the weekly digest. `targetDate` is the reference instant the
   * completed previous week is derived from (default now): the digest
   * summarizes the week that has ENDED (動作変更, see
   * buildCompletedWeekPeriod), so a Monday firing carries the previous
   * week's full data.
   *
   * `options.manual` marks a user button press: a manual run always attempts
   * the AI call (PBI 2026-12-09-03). Automatic runs (alarm, digest batch)
   * stop resending after REVIEW_SUMMARY_MAX_AI_ATTEMPTS failures.
   */
  generateWeeklySummary(targetDate?: Date, options?: GenerateSummaryOptions): Promise<ReviewSummaryResult>;
  /** Builds the monthly digest for the completed previous calendar month. */
  generateMonthlySummary(targetDate?: Date, options?: GenerateSummaryOptions): Promise<ReviewSummaryResult>;
}

/** generateWeeklySummary / generateMonthlySummary の呼び出し元区分。 */
export interface GenerateSummaryOptions {
  /**
   * True for a user-initiated button press (GENERATE_REVIEW_SUMMARY handler).
   * Manual runs always attempt the AI call even after the automatic retry cap
   * is exhausted, so the user can retry a failed period on demand.
   */
  manual?: boolean;
}

/**
 * 同一期間の自動再送上限 (PBI 2026-12-09-03)。AI 失敗は生成済みにしないため、
 * 上限なしでは定期実行 (5 分 tick の digest batch) のたびに AI へ再送する。
 * 前例: offlineNetworkQueue MAX_RETRY_COUNT = 3、trancoUpdater maxRetries = 3。
 */
export const REVIEW_SUMMARY_MAX_AI_ATTEMPTS = 3;

export interface CreateReviewSummaryGeneratorOptions {
  /** AI要約の実行先。provider選択・token policyはcomposition rootの構成に従う。 */
  aiService: AIService;
  /** 対象期間の閲覧履歴を引くSQLite query。 */
  sqliteClient: Pick<SqliteClient, 'query'>;
  /** 設定の読み書き先。テストでは InMemory repo を注入する。 */
  repo?: Pick<SettingsRepository, 'getMany' | 'getAll' | 'set'>;
  /**
   * Re-read consent at execution time (PBI 2026-10-19-10). The weekly/monthly
   * digest joins every record in the period and sends it to the AI service, so a
   * withdrawal that happened after REVIEW_SUMMARY_ENABLED was turned on must stop
   * it. Wired from the composition's consent seam, never read here directly.
   */
  isConsentGranted: () => Promise<boolean>;
}

/**
 * ISO週番号を取得する
 */
function getISOWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

/**
 * ISO年を取得する（週番号が前年の12月末に跨る場合に対応）
 */
function getISOWeekYear(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  return d.getUTCFullYear();
}

/**
 * 対象期間の開始・終了タイムスタンプを計算する（週次）
 */
function getWeekPeriod(date: Date): { start: number; end: number } {
  const d = new Date(date);
  // 月曜日に合わせる
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { start: monday.getTime(), end: sunday.getTime() };
}

/**
 * 対象期間の開始・終了タイムスタンプを計算する（月次）
 */
function getMonthPeriod(date: Date): { start: number; end: number } {
  const year = date.getFullYear();
  const month = date.getMonth();

  const start = new Date(year, month, 1, 0, 0, 0, 0);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);

  return { start: start.getTime(), end: end.getTime() };
}

/**
 * 統計セクションを生成する
 */
function generateStatsSection(entries: ReviewLogEntry[]): string {
  if (entries.length === 0) {
    return '## Statistics\n\nNo entries in this period.\n';
  }

  const totalVisitDuration = entries.reduce((sum, e) => sum + (e.visit_duration || 0), 0);
  const avgVisitDuration = totalVisitDuration / entries.length;

  // Domain breakdown
  const domainCounts: Record<string, number> = {};
  for (const entry of entries) {
    const domain = entry.domain || 'unknown';
    domainCounts[domain] = (domainCounts[domain] || 0) + 1;
  }

  const domainLines = Object.entries(domainCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([domain, count]) => `  - ${domain}: ${count} entries`)
    .join('\n');

  return `## Statistics

- **Total entries:** ${entries.length}
- **Average visit duration:** ${(avgVisitDuration / 1000).toFixed(1)}s

### Top Domains
${domainLines || '  - No data'}
`;
}

/**
 * レビューサマリMarkdownを生成する
 */
function generateReviewMarkdown(
  periodLabel: string,
  entries: ReviewLogEntry[],
  digest: string
): string {
  // PBI 2026-10-21-09: "Generated on" is the LOCAL calendar date (SSOT
  // formatLocalDateString), not the UTC date the old toISOString().split('T')[0]
  // emitted — a JST-morning digest was dated the previous day.
  const dateStr = formatLocalDateString(Date.now());

  const entryList = entries.map((e, i) => {
    const title = sanitizeForObsidian(e.title || e.url || 'Untitled');
    const domain = e.domain || new URL(e.url).hostname;
    const summary = sanitizeForObsidian(e.summary || 'No summary available');
    const url = sanitizeForObsidian(e.url);
    // Same contract as the markdownFormatter heading Date line (PBI 16):
    // explicit user locale instead of the no-arg toLocaleDateString, whose
    // output was decided by the host's default Intl locale.
    return `### ${i + 1}. ${title}\n\n**URL:** ${url}\n**Domain:** ${domain}\n**Date:** ${new Date(e.created_at).toLocaleDateString(getUserLocale())}\n\n${summary}`;
  }).join('\n\n---\n\n');

  return `# Yasumaro Review: ${periodLabel}

Generated on: ${dateStr}

## Digest

${sanitizeForObsidian(digest)}

${generateStatsSection(entries)}

## Entries

${entryList || 'No entries in this period.'}
`;
}

/**
 * ファイルをダウンロードする。research report生成路 (PBI 2026-10-23-09) が
 * 同一のローカル Markdown 配信先を使うため export する（同一責務の再実装を
 * 避ける: このモジュールが Markdown ダウンロードの唯一の実装）。
 */
export async function downloadMarkdown(content: string, filename: string, exportPath: string): Promise<boolean> {
  try {
    const base64 = textToBase64(content);
    const dataUrl = `data:text/markdown;base64,${base64}`;

    // PBI 27: exportPath はユーザー設定の自由文字列。filename 組み立て時に
    // sanitize し、失敗時は既定フォルダにフォールバックする。filename 自体は
    // week-NN / month-NN の内部生成で安全。
    await chrome.downloads.download({
      url: dataUrl,
      filename: `${resolveSafeExportDir(exportPath)}/${filename}`,
      saveAs: false,
      // PBI 27 上書きガード方針: 期間キーの冪等な再書き込みが正しい動作の
      // ため明示 'overwrite'（全 4 箇所で統一）。
      conflictAction: 'overwrite'
    });

    addLog(LogType.INFO, 'Review summary downloaded', { filename, exportPath });
    return true;
  } catch (error) {
    addLog(LogType.ERROR, 'Failed to download review summary', { error: errorMessage(error), filename });
    return false;
  }
}

interface SummaryPeriod {
  kind: 'week' | 'month';
  /** Markdown見出し・digestプロンプトに使う人間可読ラベル。 */
  label: string;
  start: number;
  end: number;
  storageKey: string;
  lastGeneratedKey: typeof StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK | typeof StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH;
  /** 同一期間の AI 失敗回数を記録するキー (PBI 2026-12-09-03)。 */
  retryKey: typeof StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK | typeof StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH;
  /** digestプロンプト・ログの文言に使う単位表現（例: "1週間" / "1ヶ月間"）。 */
  digestPromptUnit: string;
}

function buildWeekPeriod(date: Date): SummaryPeriod {
  const weekYear = getISOWeekYear(date);
  const weekNum = getISOWeekNumber(date);
  const weekKey = `${weekYear}-W${String(weekNum).padStart(2, '0')}`;
  const { start, end } = getWeekPeriod(date);

  return {
    kind: 'week',
    label: `Week ${weekNum} (${weekYear})`,
    start,
    end,
    storageKey: weekKey,
    lastGeneratedKey: StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK,
    retryKey: StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK,
    digestPromptUnit: '1週間'
  };
}

/**
 * The instant whose week is the completed previous week relative to `date`:
 * -7 calendar days lands on the same weekday of the previous week, so
 * buildWeekPeriod pins the previous Monday 00:00 .. Sunday 23:59:59.999
 * window and the same ISO week key.
 */
function completedWeekDate(date: Date): Date {
  const previous = new Date(date);
  previous.setDate(previous.getDate() - 7);
  return previous;
}

/**
 * The completed previous week relative to `date`.
 *
 * 動作変更 (ユーザー可視, PBI 2026-10-22-03 third-party review): the weekly
 * digest summarizes the week that has ENDED, not the week that just started.
 * getWeekPeriod(月曜当日) pointed both the weekly alarm and the batch at the
 * week containing `now`, so a Monday 09:00 firing summarized a few minutes of
 * a nearly empty new week and pinned the marker over it. Both paths now
 * derive the same completed week from this single owner, so they guard the
 * same marker value without drift.
 */
function buildCompletedWeekPeriod(date: Date): SummaryPeriod {
  return buildWeekPeriod(completedWeekDate(date));
}

function buildMonthPeriod(date: Date): SummaryPeriod {
  const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const { start, end } = getMonthPeriod(date);

  return {
    kind: 'month',
    label: `${date.getFullYear()}年${date.getMonth() + 1}月`,
    start,
    end,
    storageKey: monthKey,
    lastGeneratedKey: StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH,
    retryKey: StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH,
    digestPromptUnit: '1ヶ月間'
  };
}

/**
 * The instant whose month is the completed previous month relative to `date`:
 * the same time-of-day in the previous month, so buildMonthPeriod pins the
 * full previous-month window and the same 'YYYY-MM' key. The day is pinned to
 * the 1st before shifting so month-end dates (e.g. Mar 31, where a naive
 * setMonth(-1) overflows Feb 31 into March) still land in the previous month.
 */
function completedMonthDate(date: Date): Date {
  const previous = new Date(date);
  previous.setDate(1);
  previous.setMonth(previous.getMonth() - 1);
  return previous;
}

/**
 * The completed previous month relative to `date` (PBI 2026-12-09-02).
 *
 * 動作変更 (ユーザー可視): the monthly digest summarizes the month that has
 * ENDED, not the month that just started. getMonthPeriod(1日当日) pointed the
 * monthly alarm at the month containing `now`, so a 1st 09:00 firing
 * summarized a few minutes of a nearly empty new month. The generator and the
 * alarm re-arm derive the same completed month from this single owner.
 */
function buildCompletedMonthPeriod(date: Date): SummaryPeriod {
  return buildMonthPeriod(completedMonthDate(date));
}

function filenameForPeriod(period: SummaryPeriod, date: Date): string {
  if (period.kind === 'week') {
    const weekYear = getISOWeekYear(date);
    const weekNum = getISOWeekNumber(date);
    return `${weekYear}-week-${String(weekNum).padStart(2, '0')}.md`;
  }
  return `${date.getFullYear()}-month-${String(date.getMonth() + 1).padStart(2, '0')}.md`;
}

/**
 * AI 失敗カウンタの読み取り (PBI 2026-12-09-03)。保存形は
 * `"<periodKey>:<attempts>"`、空文字・欠損・破損は「当該期間の失敗なし」。
 */
function readAiAttempts(raw: unknown, periodKey: string): number {
  if (typeof raw !== 'string' || raw === '') return 0;
  const sep = raw.lastIndexOf(':');
  if (sep < 0) return 0;
  if (raw.slice(0, sep) !== periodKey) return 0;
  const attempts = Number(raw.slice(sep + 1));
  if (!Number.isInteger(attempts) || attempts < 0) return 0;
  return attempts;
}

/**
 * 週次/月次レビューサマリ生成器を組み立てる。
 *
 * aiServiceとsqliteClientは呼び出し側から注入し、生成器自身はAIClient等を直接生成しない。
 */
export function createReviewSummaryGenerator(options: CreateReviewSummaryGeneratorOptions): ReviewSummaryGenerator {
  const { aiService, sqliteClient, repo = settingsRepository } = options;
  const weeklyMutex = new Mutex();
  const monthlyMutex = new Mutex();

  async function generatePeriodSummary(
    period: SummaryPeriod,
    mutex: Mutex,
    date: Date,
    runOptions: GenerateSummaryOptions = {},
  ): Promise<ReviewSummaryResult> {
    const periodNoun = period.kind === 'week' ? 'weekly' : 'monthly';
    const periodKeyLabel = `${period.kind}Key`;
    await mutex.acquire();
    try {
      const settings = await repo.getAll();
      const enabled = settings[StorageKeys.REVIEW_SUMMARY_ENABLED];
      if (!enabled) {
        addLog(LogType.INFO, `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} review summary is disabled`);
        return { generated: false, reason: 'disabled' };
      }

      // PBI 2026-10-19-10: re-read consent at execution time. The digest joins
      // every record in the period, so a withdrawal must stop it even though
      // the setting is still on. Returning here also leaves
      // REVIEW_SUMMARY_LAST_GENERATED_* untouched, so a re-granted consent can
      // still generate this period once.
      if (!(await options.isConsentGranted())) {
        addLog(LogType.INFO, `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} review summary skipped: privacy consent not granted`);
        return { generated: false, reason: 'no-consent' };
      }

      // Check if already generated
      const lastGenerated = settings[period.lastGeneratedKey];
      if (lastGenerated === period.storageKey) {
        addLog(
          LogType.INFO,
          `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} summary already generated for this ${period.kind}`,
          { [periodKeyLabel]: period.storageKey }
        );
        return { generated: false, reason: 'already-generated' };
      }

      const queryRes = await sqliteClient.query({ dateFrom: period.start, dateTo: period.end, limit: 10000 });

      if (!queryRes.success) {
        addLog(LogType.ERROR, `Failed to query entries for ${periodNoun} summary`, {
          [periodKeyLabel]: period.storageKey,
          error: queryRes.error.message
        });
        return { generated: false, reason: 'query-failed' };
      }
      const result = queryRes.data;
      if (result.rows.length === 0) {
        addLog(LogType.INFO, `No entries for this ${period.kind}, skipping`, { [periodKeyLabel]: period.storageKey });
        return { generated: false, reason: 'no-history' };
      }

      // Generate digest using AI
      const summaries = result.rows
        .map((e) => e.summary)
        .filter(Boolean)
        .join('\n\n');

      let digest = `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} review digest generation requires AI provider configuration.`;
      if (summaries) {
        // PBI 2026-12-09-03: an AI failure must not save a boilerplate file
        // and must not mark the period generated — the next run retries the
        // same period. Automatic runs stop resending after
        // REVIEW_SUMMARY_MAX_AI_ATTEMPTS attempts; manual runs always retry.
        if (!runOptions.manual && readAiAttempts(settings[period.retryKey], period.storageKey) >= REVIEW_SUMMARY_MAX_AI_ATTEMPTS) {
          addLog(LogType.WARN, `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} summary AI retry cap reached, skipping until next ${period.kind}`, {
            [periodKeyLabel]: period.storageKey,
            maxAttempts: REVIEW_SUMMARY_MAX_AI_ATTEMPTS,
          });
          return { generated: false, reason: 'ai-failed' };
        }
        const digestResult = await aiService.generateSummary(
          `以下の${period.digestPromptUnit}の閲覧ページの要約を統合して、${periodNoun === 'weekly' ? '週次' : '月次'}振り返りダイジェストを生成してください。\n\n${summaries}`
        );
        if (digestResult.success) {
          digest = digestResult.summary;
        } else {
          // PBI 2026-12-09-03: manual presses neither check nor consume the
          // automatic budget of REVIEW_SUMMARY_MAX_AI_ATTEMPTS per period —
          // only automatic failures advance the counter.
          if (!runOptions.manual) {
            const attempts = readAiAttempts(settings[period.retryKey], period.storageKey) + 1;
            await repo.set(period.retryKey, `${period.storageKey}:${attempts}`);
            addLog(LogType.WARN, `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} summary AI digest failed, leaving period unmarked for retry`, {
              [periodKeyLabel]: period.storageKey,
              attempts,
            });
          } else {
            addLog(LogType.WARN, `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} summary AI digest failed, leaving period unmarked for retry`, {
              [periodKeyLabel]: period.storageKey,
              manual: true,
            });
          }
          return { generated: false, reason: 'ai-failed' };
        }
      }

      const entries = result.rows as ReviewLogEntry[];

      const markdown = generateReviewMarkdown(period.label, entries, digest);
      const filename = filenameForPeriod(period, date);
      const exportPath = settings[StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH]
        ?? (DEFAULT_SETTINGS[StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH] as string);

      const success = await downloadMarkdown(markdown, filename, exportPath);

      if (success) {
        // Same seam as the getAll() read above: a raw chrome.storage.local.set
        // here is invisible to blob-authoritative getAll() in migrated
        // profiles, which re-ran the AI digest every alarm.
        await repo.set(period.lastGeneratedKey, period.storageKey);
        // A stale AI-failure counter must not linger past a success: without
        // the clear, a later period reusing the same key shape could inherit
        // it (and the key stays clean in storage).
        if (settings[period.retryKey]) {
          await repo.set(period.retryKey, '');
        }
        addLog(LogType.INFO, `${periodNoun === 'weekly' ? 'Weekly' : 'Monthly'} review summary generated`, {
          [periodKeyLabel]: period.storageKey,
          entryCount: result.rows.length
        });
        return { generated: true, reason: 'generated' };
      }

      return { generated: false, reason: 'download-failed' };
    } finally {
      mutex.release();
    }
  }

  async function generateWeeklySummary(targetDate?: Date, options: GenerateSummaryOptions = {}): Promise<ReviewSummaryResult> {
    // 動作変更 (ユーザー可視): the weekly digest summarizes the COMPLETED
    // previous week (Monday-7 .. Sunday), not the week that just started —
    // a Monday 09:00 alarm firing now carries the previous week's full data
    // instead of a few minutes of the new week. The date is also the
    // filename anchor, so it moves with the period (the digest is dated
    // "Generated on: <today>" inside the file, which stays the firing day).
    const date = completedWeekDate(targetDate || new Date());
    return generatePeriodSummary(buildWeekPeriod(date), weeklyMutex, date, options);
  }

  async function generateMonthlySummary(targetDate?: Date, options: GenerateSummaryOptions = {}): Promise<ReviewSummaryResult> {
    // 動作変更 (ユーザー可視, PBI 2026-12-09-02): the monthly digest summarizes
    // the COMPLETED previous month, not the month that just started — a 1st
    // 09:00 alarm firing now carries the previous month's full data instead
    // of a few minutes of the new month. The date is also the filename
    // anchor, so it moves with the period (the digest is dated "Generated on:
    // <today>" inside the file, which stays the firing day).
    const now = targetDate || new Date();
    return generatePeriodSummary(buildCompletedMonthPeriod(now), monthlyMutex, completedMonthDate(now), options);
  }

  return { generateWeeklySummary, generateMonthlySummary };
}

// Exported for testing. buildWeekPeriod and buildCompletedWeekPeriod are
// also the digest batch's owners of the weekly period key + window
// (digestBatchAlarm.ts reuses buildCompletedWeekPeriod so both paths guard
// the same completed-week 'YYYY-Www' marker value without drift).
// buildCompletedMonthPeriod is the monthly counterpart for the generator:
// generateMonthlySummary derives the completed 'YYYY-MM' marker from it. The
// alarm side does not share it — the registry re-arms with
// getNextMonthFirstDayAt (the next 1st at 09:00) and the generator derives the
// completed month from the firing time, so the two meet at the firing, not at
// a shared marker builder.
export { getISOWeekNumber, getISOWeekYear, getWeekPeriod, getMonthPeriod, buildWeekPeriod, buildCompletedWeekPeriod, buildMonthPeriod, buildCompletedMonthPeriod, generateStatsSection, generateReviewMarkdown };
