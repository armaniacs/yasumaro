// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/defaults.ts
 * デフォルト設定定数
 * storage.tsからDEFAULT_SETTINGSを分離したモジュール
 */

import { StorageKeys, isPrivacyMode } from './types.js';
import { PROVIDER_DEFAULT_BASE_URLS, OPENAI_2_DEFAULT_BASE_URL } from './providerDefaultBaseUrls.js';
import type { PrivacyMode, Settings } from './types.js';
import type { DeepReadonly } from '../typeUtils.js';
import { CLEANSING_RULES, THRESHOLD_RULES } from '../aiSummaryCleaner/rules.js';
import { INITIAL_KEYWORDS } from '../contentCleaner.js';

/**
 * Cleansing rule defaults, derived from CLEANSING_RULES instead of restated.
 *
 * Before this, the same 32 defaults were hand-copied here and had already
 * drifted from the rule table on 7 rules — see pbi/2026-08-09-20.
 */
const CLEANSING_RULE_DEFAULTS = Object.fromEntries(
    CLEANSING_RULES.map(rule => [rule.storageKey, rule.newUserDefault]),
) as Record<string, boolean>;

const THRESHOLD_SETTING_DEFAULTS: Record<string, number> = Object.fromEntries(
    THRESHOLD_RULES.map(r => [r.storageKey, r.default]),
);

export const DEFAULT_SETTINGS: DeepReadonly<Settings> = {
    [StorageKeys.OBSIDIAN_API_KEY]: '',
    [StorageKeys.OBSIDIAN_PROTOCOL]: 'https',
    [StorageKeys.OBSIDIAN_PORT]: '27124',
    [StorageKeys.OBSIDIAN_HOST]: '127.0.0.1',
    [StorageKeys.GEMINI_API_VERSION]: 'v1beta',
    [StorageKeys.OBSIDIAN_ENABLED]: false,
    [StorageKeys.MIN_VISIT_DURATION]: 5,
    [StorageKeys.MIN_SCROLL_DEPTH]: 50,
    [StorageKeys.MEDIA_THRESHOLDS]: {},
    [StorageKeys.SAVED_COLLECTIONS]: {},
    [StorageKeys.AUTO_TAG_RULES]: {},
    [StorageKeys.AUTO_TAG_APPLICATIONS]: [],
    [StorageKeys.ONBOARDING_DISMISSED]: false,
    [StorageKeys.GEMINI_API_KEY]: '',
    [StorageKeys.GEMINI_MODEL]: 'gemini-3.1-flash-lite',
    [StorageKeys.OBSIDIAN_DAILY_PATH]: '092.Daily',
    // PBI 2026-12-03-02: 空 = 従来どおり YYYY-MM-DD.md (既存設定からの生成パス不変)
    [StorageKeys.OBSIDIAN_DAILY_FILENAME]: '',
    [StorageKeys.AI_PROVIDER]: 'openai',
    [StorageKeys.AI_PROVIDER_PRIORITY_LIST]: [],
    [StorageKeys.AI_PROVIDER_LAYOUT]: 'a',
    [StorageKeys.SUMMARY_MIN_LENGTH]: 10,
    [StorageKeys.AI_PROVIDER_BREAKER_ENABLED]: true,
    [StorageKeys.OPENAI_OFFICIAL_API_KEY]: '',
    // OPENAI_OFFICIAL_MODEL の有効性は四半期レビュー PBI (pbi/2026-11-07-backlog-ai-model-review.md) で追跡する。
    [StorageKeys.OPENAI_OFFICIAL_MODEL]: 'gpt-6-luna',
    [StorageKeys.OPENAI_BASE_URL]: 'https://api.groq.com/openai/v1',
    [StorageKeys.OPENAI_API_KEY]: '',
    [StorageKeys.OPENAI_MODEL]: 'openai/gpt-oss-20b',
    [StorageKeys.OPENAI_2_BASE_URL]: OPENAI_2_DEFAULT_BASE_URL,
    [StorageKeys.OPENAI_2_API_KEY]: '',
    [StorageKeys.OPENAI_2_MODEL]: 'llama3',
    [StorageKeys.LM_STUDIO_BASE_URL]: PROVIDER_DEFAULT_BASE_URLS['lm-studio'],
    [StorageKeys.LM_STUDIO_MODEL]: '',
    [StorageKeys.OLLAMA_BASE_URL]: PROVIDER_DEFAULT_BASE_URLS['ollama'],
    [StorageKeys.OLLAMA_MODEL]: '',
    [StorageKeys.PROVIDER_TYPE]: '',
    [StorageKeys.PROVIDER_BASE_URL]: '',
    [StorageKeys.PROVIDER_API_KEY]: '',
    [StorageKeys.PROVIDER_MODEL]: '',
    [StorageKeys.DOMAIN_WHITELIST]: [],
    [StorageKeys.DOMAIN_BLACKLIST]: [
        'amazon.co.jp', 'amazon.com', 'yahoo.co.jp', 'yahoo.com',
        'facebook.com', 'twitter.com', 'x.com', 'instagram.com',
        'youtube.com', 'google.com', 'google.co.jp'
    ],
    [StorageKeys.DOMAIN_FILTER_MODE]: 'blacklist',
    [StorageKeys.DOMAIN_SUBDOMAIN_MATCHING]: false,
    [StorageKeys.PRIVACY_MODE]: 'masked_cloud',
    [StorageKeys.AI_DOMAIN_POLICY]: {},
    [StorageKeys.PII_CONFIRMATION_UI]: true,
    [StorageKeys.PII_SANITIZE_LOGS]: true,
    [StorageKeys.AUTO_SAVE_PRIVACY_BEHAVIOR]: 'save',
    [StorageKeys.CONTENT_STRIP_HARD_ENABLED]: true,
    [StorageKeys.CONTENT_STRIP_KEYWORDS]: [...INITIAL_KEYWORDS],
    [StorageKeys.CONTENT_STRIP_KEYWORD_ENABLED]: true,
    [StorageKeys.UBLOCK_RULES]: { blockDomains: [], exceptionDomains: [], metadata: { importedAt: 0, ruleCount: 0 } },
    [StorageKeys.UBLOCK_SOURCES]: [],
    [StorageKeys.UBLOCK_FORMAT_ENABLED]: false,
    [StorageKeys.SIMPLE_FORMAT_ENABLED]: true,
    [StorageKeys.ALLOWED_URLS]: [],
    [StorageKeys.ALLOWED_URLS_HASH]: '',
    [StorageKeys.CUSTOM_PROMPTS]: [],
    [StorageKeys.MARKDOWN_EXPORT_TEMPLATES]: [],
    [StorageKeys.DOMAIN_FILTER_CACHE]: [],
    [StorageKeys.DOMAIN_FILTER_CACHE_TIMESTAMP]: 0,
    [StorageKeys.MP_PROTECTION_ENABLED]: false,
    [StorageKeys.MP_ENCRYPT_API_KEYS]: false,
    [StorageKeys.MP_ENCRYPT_ON_EXPORT]: true,
    [StorageKeys.MP_REQUIRE_ON_IMPORT]: false,
    [StorageKeys.TAG_CATEGORIES]: [],
    [StorageKeys.TAG_SUMMARY_MODE]: false,
    [StorageKeys.TAG_NORMALIZATION_DICT]: [],
    [StorageKeys.L0_EXTRACTIVE_ENABLED]: true,
    [StorageKeys.L0_EXTRACTIVE_TOP_K]: 10,
    [StorageKeys.L0_EXTRACTIVE_MIN_LENGTH]: 20,
    [StorageKeys.L0_EXTRACTIVE_SIMILARITY_THRESHOLD]: 0.3,
    [StorageKeys.L0_EXTRACTIVE_PERFORMANCE_THRESHOLD]: 1000,
    [StorageKeys.PRIVACY_CONSENT]: false,
    [StorageKeys.PRIVACY_CONSENT_DENIED_COUNT]: 0,
    [StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME]: 0,
    [StorageKeys.PRIVACY_CONSENT_VERSION]: null,
    [StorageKeys.ONBOARDING_WIZARD_COMPLETED]: false,
    [StorageKeys.ONBOARDING_WIZARD_TYPE]: '',
    [StorageKeys.AUTO_CONTENT_FETCH_ENABLED]: false,
    [StorageKeys.ALERT_FINANCE]: true,
    [StorageKeys.ALERT_SENSITIVE]: true,
    [StorageKeys.ALERT_UNVERIFIED]: false,
    [StorageKeys.SAVE_ABORTED_PAGES]: false,
    [StorageKeys.DENIED_DOMAINS]: {},
    [StorageKeys.PERMISSION_NOTIFY_THRESHOLD]: 3,
    [StorageKeys.CONDITIONAL_CSP_ENABLED]: true,
    [StorageKeys.CONDITIONAL_CSP_PROVIDERS]: [],
    [StorageKeys.MAX_TOKENS_PER_PROMPT]: 1000,
    [StorageKeys.AI_TIMEOUT_MS]: 0,
    [StorageKeys.MAX_MONTHLY_TOKENS]: 1000000,
    [StorageKeys.AI_RATE_LIMIT_MAX]: 10,
    [StorageKeys.OPENAI_CONTENT_CHARS]: 10000,
    [StorageKeys.GEMINI_CONTENT_CHARS]: 30000,
    [StorageKeys.SKIP_AI_RATE_LIMIT_MAX]: 5,
    [StorageKeys.SKIP_AI_RATE_LIMIT_WINDOW_MS]: 60000,
    [StorageKeys.AI_SUMMARY_CLEANSING_ENABLED]: true,
    // The 32 per-rule enable flags are derived from CLEANSING_RULES (see
    // CLEANSING_RULE_DEFAULTS above) rather than listed here individually.
    ...CLEANSING_RULE_DEFAULTS,
    [StorageKeys.AI_SUMMARY_CLEANSING_LINK_RATIO_THRESHOLD]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_LINK_RATIO_THRESHOLD]!,
    [StorageKeys.AI_SUMMARY_CLEANSING_SHORT_TEXT_THRESHOLD]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_SHORT_TEXT_THRESHOLD]!,
    [StorageKeys.AI_SUMMARY_CLEANSING_SHORT_SEQ_COUNT]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_SHORT_SEQ_COUNT]!,
    [StorageKeys.AI_SUMMARY_CLEANSING_LINK_PARA_THRESHOLD]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_LINK_PARA_THRESHOLD]!,
    [StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_RATIO]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_RATIO]!,
    [StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_BYTES]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_BYTES]!,
    [StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_CHARS]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_CHARS]!,
    // PBI 05 overcut guards — default ON (deep-dig 2026-09-22)
    [StorageKeys.EXTRACTION_GUARD_CANDIDATE_ENABLED]: true,
    [StorageKeys.EXTRACTION_GUARD_CONTENT_CLEANSE_ENABLED]: true,
    [StorageKeys.AI_SUMMARY_CLEANSING_CUSTOM_PATTERNS]: [],
    [StorageKeys.CLEANSING_PRESET]: 'balanced',
    [StorageKeys.DOMAIN_CLEANSING_OVERRIDES]: [],
    [StorageKeys.ALLOW_ALL_URLS_OPT_IN]: false,
    // Domain Whitelist Extraction Mode — default true for new users (existing users migrated to false)
    [StorageKeys.WHITELIST_EXTRACTION_ENABLED]: true,
    [StorageKeys.AI_SUMMARY_CLEANSING_BODY_PROTECTION_ENABLED]: true,
    [StorageKeys.AI_SUMMARY_CLEANSING_BODY_PROTECTION_THRESHOLD]: 200,
    [StorageKeys.TRANCO_VERSION]: '',
    [StorageKeys.TRANCO_DOMAINS]: [],
    [StorageKeys.TRANCO_CONSENT_GRANTED]: null,
    [StorageKeys.TRANCO_CONSENT_DENIED_REASON]: null,
    [StorageKeys.TRANCO_CONSENT_DENIED_TIMESTAMP]: null,
    [StorageKeys.AI_USAGE_MONTH]: '',
    [StorageKeys.AI_USAGE_TOKENS_SENT]: 0,
    [StorageKeys.AI_USAGE_TOKENS_RECEIVED]: 0,
    [StorageKeys.AI_USAGE_REQUEST_COUNT]: 0,
    [StorageKeys.AI_RATE_LIMIT_WINDOW_START]: 0,
    [StorageKeys.AI_RATE_LIMIT_COUNT]: 0,
    [StorageKeys.CONTENT_DEDUP_ENABLED]: true,
    [StorageKeys.CONTENT_DEDUP_THRESHOLD]: THRESHOLD_SETTING_DEFAULTS[StorageKeys.CONTENT_DEDUP_THRESHOLD]!,
    [StorageKeys.SUMMARY_NORMALIZE_ENABLED]: true,
    [StorageKeys.OPFS_MIGRATION_V2_DONE]: false,
    [StorageKeys.OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT]: null,
    [StorageKeys.OPFS_MIGRATION_V2_COMPLETED_AT]: null,
    [StorageKeys.OPFS_MIGRATION_V2_RECORD_COUNT]: 0,
    [StorageKeys.IDB_MIGRATION_V2_DONE]: false,
    [StorageKeys.SQLITE_RETENTION_DAYS]: 365,
    [StorageKeys.SQLITE_MAX_RECORDS]: null,
    [StorageKeys.CONTENT_RETENTION_DAYS]: 7,
    [StorageKeys.CONTENT_MAX_RECORDS]: null,
    [StorageKeys.CONTENT_PURGE_INCLUDE_STARRED]: false,
    [StorageKeys.CONTENT_STORAGE_ENABLED]: false,
    [StorageKeys.SHOW_SQLITE_CONTENT]: false,
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_ENABLED]: false,
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_AUTO_ENABLED]: false,
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_TIMING]: 'idle',
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH]: 'Yasumaro',
    [StorageKeys.REVIEW_SUMMARY_ENABLED]: false,
    [StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK]: '',
    [StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH]: '',
    [StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK]: '',
    [StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH]: '',
    [StorageKeys.GIST_ENABLED]: false,
    [StorageKeys.GITHUB_PAT]: '',
    [StorageKeys.GIST_ID]: '',
    [StorageKeys.LEGACY_DUAL_WRITE_ENABLED]: true,
    [StorageKeys.CLEANSING_FEEDBACK_QUEUE]: [],
    [StorageKeys.CLEANSING_OFFSCREEN_ENABLED]: false,
};

/**
 * Resolve a persisted or imported privacy mode defensively.
 *
 * An unknown/corrupted value must fail closed to the default (`masked_cloud`):
 * `privacyPipeline` derives `useMasking` from this value, so treating garbage as
 * "some other mode" would silently disable PII masking while still sending the
 * page body to cloud AI. `cloud_only` remains a legal explicit user choice.
 */
export function normalizePrivacyMode(value: unknown): PrivacyMode {
    return isPrivacyMode(value)
        ? value
        : (DEFAULT_SETTINGS[StorageKeys.PRIVACY_MODE] as PrivacyMode);
}

// Per-domain egress policy normalization lives in aiDomainPolicy.ts — deriving
// here would close a utils-internal import cycle (defaults → domainUtils →
// SettingsRepository → settingsMigration → defaults).