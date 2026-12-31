// @layer 1 — Infrastructure (depends on Layer 0 only)
/**
 * storage/types.ts
 * ストレージキー定数・型定義
 * storage.tsから型・定数を分離したモジュール
 */

import type { EncryptedData } from '../crypto/types.js';
import type { SecretEnvelope } from '../crypto/secretWrappingKey.js';
import type { UblockRules, Source, CustomPrompt, MarkdownExportTemplate, TagCategory, TagNormalizationEntry } from '../types.js';
import type { AiSummaryRemovedStats } from '../commonTypes.js';
import type { TrustDatabase } from '../trustDb/trustDbSchema.js';
import type { NavTrailConsent } from './navTrailConsent.js';
import type { SavedCollection } from './savedCollections.js';
import type { AutoTagApplication, AutoTagRule } from './autoTagRules.js';

export type SqliteHealthCheck = () => Promise<boolean>;

export type ProviderId = 'gemini' | 'openai-official' | 'openai' | 'openai2' | 'lm-studio' | 'ollama' | 'openai-compatible' | 'built-in-ai';

/**
 * AIプロバイダ優先度スロット
 * provider: ProviderCatalogに登録されたプロバイダーID
 * model: 省略時はそのプロバイダの既存モデル設定値（例: gemini_model）を使用する
 */
export interface ProviderSlot {
    provider: ProviderId | (string & {});
    model?: string;
}

export const StorageKeys = {
    OBSIDIAN_API_KEY: 'obsidian_api_key',
    OBSIDIAN_PROTOCOL: 'obsidian_protocol', // 'http' or 'https'
    OBSIDIAN_PORT: 'obsidian_port',
    OBSIDIAN_HOST: 'obsidian_host', // Obsidian Local REST API のホスト（デフォルト: 127.0.0.1）
    OBSIDIAN_ENABLED: 'obsidian_enabled', // true | false
    GEMINI_API_KEY: 'gemini_api_key',
    GEMINI_API_VERSION: 'gemini_api_version', // Gemini API バージョン（デフォルト: v1beta）
    MIN_VISIT_DURATION: 'min_visit_duration',
    MIN_SCROLL_DEPTH: 'min_scroll_depth',
    /** PBI 2026-10-23-02: per-media-kind threshold overrides. */
    MEDIA_THRESHOLDS: 'media_thresholds',
    /** PBI 2026-10-23-06: named saved collections (search conditions + tag rules). */
    SAVED_COLLECTIONS: 'saved_collections',
    /** PBI 2026-10-23-06: auto-tag rules (conditions → tag) applied at save time. */
    AUTO_TAG_RULES: 'auto_tag_rules',
    /** PBI 2026-10-23-06: bounded provenance log for rule-tag undo. */
    AUTO_TAG_APPLICATIONS: 'auto_tag_applications',
    /** PBI 2026-10-22-02: first-launch onboarding banner dismissed once by the user. */
    ONBOARDING_DISMISSED: 'onboarding_dismissed',
    GEMINI_MODEL: 'gemini_model',
    OBSIDIAN_DAILY_PATH: 'obsidian_daily_path',
    /** PBI 2026-12-03-02: daily note のファイル名テンプレート (空 = 従来どおり YYYY-MM-DD.md)。 */
    OBSIDIAN_DAILY_FILENAME: 'obsidian_daily_filename',
    HISTORY_SORT_PREFERENCE: 'history_sort_preference', // 履歴パネルのソート設定 { sortBy, sortDir } をJSON文字列で保存
    AI_PROVIDER: 'ai_provider',
    AI_PROVIDER_PRIORITY_LIST: 'ai_provider_priority_list', // 優先度1〜3位のプロバイダ設定（ProviderSlot[]）
    AI_PROVIDER_LAYOUT: 'ai_provider_layout', // A/Bレイアウト切替 'a'|'b'
    SUMMARY_MIN_LENGTH: 'summary_min_length', // 要約の最小文字数しきい値（デフォルト: 10）。未満の場合フォールバック対象
    AI_PROVIDER_BREAKER_ENABLED: 'ai_provider_breaker_enabled', // AIプロバイダの circuit breaker を無効化する kill switch（デフォルト: true。false にすると cooldown による抑制と breaker state の記録を完全に止める）
    OPENAI_OFFICIAL_API_KEY: 'openai_official_api_key',
    OPENAI_OFFICIAL_MODEL: 'openai_official_model',
    OPENAI_BASE_URL: 'openai_base_url',
    OPENAI_API_KEY: 'openai_api_key',
    OPENAI_MODEL: 'openai_model',
    OPENAI_2_BASE_URL: 'openai_2_base_url',
    OPENAI_2_API_KEY: 'openai_2_api_key',
    OPENAI_2_MODEL: 'openai_2_model',
    // LM Studio settings
    LM_STUDIO_BASE_URL: 'lm_studio_base_url',
    LM_STUDIO_MODEL: 'lm_studio_model',
    // Ollama settings
    OLLAMA_BASE_URL: 'ollama_base_url',
    OLLAMA_MODEL: 'ollama_model',
    // OpenAI-compatible provider settings (dynamic)
    PROVIDER_TYPE: 'provider_type',       // 'openrouter' | 'perplexity' | 'groq' | ...
    PROVIDER_BASE_URL: 'provider_base_url', // Dynamic API URL
    PROVIDER_API_KEY: 'provider_api_key',   // Dynamic API key
    PROVIDER_MODEL: 'provider_model',       // Dynamic model ID
    // Domain filter settings
    DOMAIN_WHITELIST: 'domain_whitelist',
    DOMAIN_BLACKLIST: 'domain_blacklist',
    DOMAIN_FILTER_MODE: 'domain_filter_mode',
    DOMAIN_SUBDOMAIN_MATCHING: 'domain_subdomain_matching',
    // Privacy settings（Phase 3）
    PRIVACY_MODE: 'privacy_mode',           // 'local_only' | 'full_pipeline' | 'masked_cloud' | 'cloud_only'
    PII_CONFIRMATION_UI: 'pii_confirmation_ui', // true | false
    PII_SANITIZE_LOGS: 'pii_sanitize_logs',  // true | false
    AUTO_SAVE_PRIVACY_BEHAVIOR: 'auto_save_privacy_behavior', // 'save' | 'skip' | 'confirm'
    // Content cleansing settings (Phase 0)
    CONTENT_STRIP_HARD_ENABLED: 'content_strip_hard_enabled', // Hard Strip 有効化フラグ
    CONTENT_STRIP_KEYWORDS: 'content_strip_keywords', // Keyword Strip キーワードリスト
    CONTENT_STRIP_KEYWORD_ENABLED: 'content_strip_keyword_enabled', // Keyword Strip 有効化フラグ
    // uBlock Origin format settings
    UBLOCK_RULES: 'ublock_rules',           // uBlock形式ルールセット（マージ済み）
    UBLOCK_SOURCES: 'ublock_sources',       // uBlockソースリスト（複数対応）
    UBLOCK_FORMAT_ENABLED: 'ublock_format_enabled', // uBlock形式有効化フラグ
    SIMPLE_FORMAT_ENABLED: 'simple_format_enabled', // シンプル形式有効化フラグ
    // Dynamic URL validation settings (CSP tightening)
    ALLOWED_URLS: 'allowed_urls',           // 許可されたURLのリスト（配列）
    ALLOWED_URLS_HASH: 'allowed_urls_hash', // URLリストのハッシュ（変更検出用）
    // Device-local security state: origins the user explicitly confirmed for
    // user-configurable provider base URLs (per baseUrlKey). Deliberately
    // absent from DEFAULT_SETTINGS so exports never carry it and imports
    // cannot smuggle authorizations in (settingsExportImport strips it).
    CONFIRMED_PROVIDER_ORIGINS: 'confirmed_provider_origins',
    // Navigation-trail opt-in. Device-local consent, so it is absent from
    // DEFAULT_SETTINGS and from the restore allowlist: a backup restored on
    // another device must not inherit an authorization the user never gave
    // there (PBI 2026-09-26-03).
    NAV_TRAIL_CONSENT: 'nav_trail_consent',
    // Encryption settings
    ENCRYPTION_SALT: 'encryption_salt',     // PBKDF2用ソルト（Base64）
    ENCRYPTION_SECRET: 'encryption_secret', // マスターパスワード未設定時の自動暗号化鍵導出に使う自動生成シークレット。PBI 25-25 以降は専用 KEK でラップした envelope（object）として保存し、legacy は Base64 平文（読み取り時に移行） — 新鍵管理スキームへのマイグレーションなしに削除すると、既存の暗号化データ（APIキー等）が復号不能になる
    HMAC_SECRET: 'hmac_secret',             // 設定エクスポート用HMACシークレット（Base64）
    // 【セキュリティ修正】マスターパスワード関連
    MASTER_PASSWORD_ENABLED: 'master_password_enabled', // マスターパスワード設定済みフラグ
    MASTER_PASSWORD_SALT: 'master_password_salt',       // マスターパスワード用ソルト（Base64）
    MASTER_PASSWORD_HASH: 'master_password_hash',       // マスターパスワードのハッシュ（Base64）
    MASTER_PASSWORD_KDF_ITERATIONS: 'master_password_kdf_iterations', // KDF反復回数（VULN-019）
    MASTER_PASSWORD_PENDING_SALT: 'master_password_pending_salt', // KEK 切替中の新 salt 一時置き場。成功時に MASTER_PASSWORD_SALT へ昇格して削除、中断時は再開用に保持。再開可能性のアンカーであり認証状態は変えない
    MASTER_PASSWORD_PENDING_HASH: 'master_password_pending_hash', // 上記 salt で導出した新パスワードの hash。別パスワードでの再試行を検出する
    IS_LOCKED: 'is_locked',                  // 暗号化がロックされているかどうか
    // 【マスターパスワード保護オプション】
    MP_PROTECTION_ENABLED: 'mp_protection_enabled',    // マスターパスワード保護有効フラグ
    MP_ENCRYPT_API_KEYS: 'mp_encrypt_api_keys',         // APIキー暗号化フラグ
    // タグ機能設定
    TAG_CATEGORIES: 'tag_categories',                  // ユーザー追加カテゴリ + デフォルト管理
    TAG_SUMMARY_MODE: 'tag_summary_mode',              // タグ付き要約を使用するか
    TAG_NORMALIZATION_DICT: 'tag_normalization_dict',  // タグ正規化辞書
    // L0 Extractive Compression Settings
    L0_EXTRACTIVE_ENABLED: 'l0_extractive_enabled',   // L0抽出を有効化するか（デフォルト: true）
    L0_EXTRACTIVE_TOP_K: 'l0_extractive_top_k',       // 抽出する文数（デフォルト: 10）
    L0_EXTRACTIVE_MIN_LENGTH: 'l0_extractive_min_length', // 最小文長（デフォルト: 20）
    L0_EXTRACTIVE_SIMILARITY_THRESHOLD: 'l0_extractive_similarity_threshold', // 類似度閾値（デフォルト: 0.3）
    L0_EXTRACTIVE_PERFORMANCE_THRESHOLD: 'l0_extractive_performance_threshold', // パフォーマンス閾値ms（デフォルト: 1000）
    MP_ENCRYPT_ON_EXPORT: 'mp_encrypt_on_export',       // エクスポート時暗号化フラグ
    MP_REQUIRE_ON_IMPORT: 'mp_require_on_import',       // インポート時パスワード要求フラグ
    // Custom prompts
    CUSTOM_PROMPTS: 'custom_prompts', // カスタムプロンプト設定
    // Markdown export templates
    MARKDOWN_EXPORT_TEMPLATES: 'markdown_export_templates', // ローカルMarkdown書き出しテンプレート一覧
    ACTIVE_MARKDOWN_EXPORT_TEMPLATE_ID: 'active_markdown_export_template_id', // 選択中テンプレートID
    // Domain filter cache for content scripts (Task #19)
    DOMAIN_FILTER_CACHE: 'domain_filter_cache', // 許可ドメインキャッシュ（content script用）
    DOMAIN_FILTER_CACHE_TIMESTAMP: 'domain_filter_cache_timestamp', // キャッシュタイムスタンプ
    // Privacy consent (GDPR/CCPA compliance)
    PRIVACY_CONSENT: 'privacy_consent', // プライバシーポリシーへの同意状態
    PRIVACY_CONSENT_DENIED_COUNT: 'privacy_consent_denied_count', // 同意拒否回数（3回で一時非表示）
    PRIVACY_CONSENT_LAST_DENIAL_TIME: 'privacy_consent_last_denial_time', // 最終拒否時刻（30日後に再表示）
    PRIVACY_CONSENT_VERSION: 'privacy_consent_version', // 最後に確認したポリシーバージョン
    // Onboarding wizard
    ONBOARDING_WIZARD_COMPLETED: 'onboarding_wizard_completed', // オンボーディングウィザード完了フラグ
    ONBOARDING_WIZARD_TYPE: 'onboarding_wizard_type', // オンボーディングウィザードタイプ
    // Privacy（v4.2.1） - 自動コンテンツフェッチ設定（明示的 consent を要求）
    AUTO_CONTENT_FETCH_ENABLED: 'auto_content_fetch_enabled', // バックグラウンドタブからのコンテンツフェッチを有効化するか（デフォルト: false）
    // Trust & Alert Settings (Phase 2)
    ALERT_FINANCE: 'alert_finance', // 金融サイト警告（デフォルト: true）
    ALERT_SENSITIVE: 'alert_sensitive', // 警戒リスト警告（デフォルト: true）
    ALERT_UNVERIFIED: 'alert_unverified', // 未検証サイト警告（デフォルト: false）
    SAVE_ABORTED_PAGES: 'save_aborted_pages', // 警告で中断したページを履歴に残す（デフォルト: false）
    // Trust Database Settings (Phase 1)
    TRUST_DB: 'trust_db:json', // Trust database persistence key — owned by storage layer, used via StoragePort/Admin seam
    // Permission Manager Settings (P0)
    DENIED_DOMAINS: 'denied_domains', // 拒否ドメイン情報: { [domain: string]: { count: number; lastDenied: string; lastDismissed?: string } }
    PERMISSION_NOTIFY_THRESHOLD: 'permission_notify_threshold', // 通知する訪問回数の閾値（デフォルト: 3、範囲: 1〜50）
    // Conditional CSP Settings (P1)
    CONDITIONAL_CSP_ENABLED: 'conditional_csp_enabled', // 条件付きCSP有効フラグ（デフォルト: true）
    CONDITIONAL_CSP_PROVIDERS: 'conditional_csp_providers', // 追加するAIプロバイダーIDリスト（デフォルト: []）
    // Egress ledger domain policy (PBI 2026-10-23-01)
    AI_DOMAIN_POLICY: 'ai_domain_policy', // ドメイン別送信政策: { [domain: string]: 'allowed' | 'no-summary' | 'mask-required' }（デフォルト: {}）
    // AI Limits Settings
    MAX_TOKENS_PER_PROMPT: 'max_tokens_per_prompt', // 最大トークン数（デフォルト: 1000、範囲: 10〜16000）
    AI_TIMEOUT_MS: 'ai_timeout_ms', // AIリクエストタイムアウト（デフォルト: 自動、ローカル=120000ms、クラウド=30000ms）
    MAX_MONTHLY_TOKENS: 'max_monthly_tokens', // 月間トークン使用上限（0=無制限、デフォルト: 1,000,000）
    AI_RATE_LIMIT_MAX: 'ai_rate_limit_max', // 1分間のAIリクエスト数上限（デフォルト: 10）
    OPENAI_CONTENT_CHARS: 'openai_content_chars', // OpenAI プロバイダーの送信コンテンツ文字数上限（デフォルト: 10,000）
    GEMINI_CONTENT_CHARS: 'gemini_content_chars', // Gemini プロバイダーの送信コンテンツ文字数上限（デフォルト: 30,000）
    // Rate Limit Settings (Configurable)
    SKIP_AI_RATE_LIMIT_MAX: 'skip_ai_rate_limit_max', // skipAI操作の最大回数（デフォルト: 5）
    SKIP_AI_RATE_LIMIT_WINDOW_MS: 'skip_ai_rate_limit_window_ms', // skipAIレートリミットウィンドウ（デフォルト: 60000ms）
    // AI Summary Cleansing Settings
    AI_SUMMARY_CLEANSING_ENABLED: 'ai_summary_cleansing_enabled', // AI要約用クレンジング有効フラグ（デフォルト: true）
    AI_SUMMARY_CLEANSING_ALT: 'ai_summary_cleansing_alt', // 画像alt属性削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_METADATA: 'ai_summary_cleansing_metadata', // メタデータ削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_ADS: 'ai_summary_cleansing_ads', // 広告関連要素削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_NAV: 'ai_summary_cleansing_nav', // ナビゲーション・フッター削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_SOCIAL: 'ai_summary_cleansing_social', // コメント・ソーシャルウィジェット削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_DEEP: 'ai_summary_cleansing_deep', // 積極的クレンジング（デフォルト: false）
    AI_SUMMARY_CLEANSING_LINK_DENSITY: 'ai_summary_cleansing_link_density', // リンク密度フィルタ（デフォルト: false）
    AI_SUMMARY_CLEANSING_JSON_LD: 'ai_summary_cleansing_json_ld', // JSON-LD構造化データ削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_LAZY_LOAD: 'ai_summary_cleansing_lazy_load', // 遅延読み込み要素削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_SKIP_LINK: 'ai_summary_cleansing_skip_link', // スキップリンク削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_CARD: 'ai_summary_cleansing_card', // カード型要素削除（デフォルト: false）
    // NEW: Advanced cleansing options
    AI_SUMMARY_CLEANSING_FIXED: 'ai_summary_cleansing_fixed', // 固定要素削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_RECOMMEND: 'ai_summary_cleansing_recommend', // 推荐セクション削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_PAGINATION: 'ai_summary_cleansing_pagination', // ページネーション削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_SNS_PROMO: 'ai_summary_cleansing_sns_promo', // SNSプロモ削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_POPUP: 'ai_summary_cleansing_popup', // ポップアップ削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_COOKIE: 'ai_summary_cleansing_cookie', // Cookie同意バナー削除（デフォルト: true）
    AI_SUMMARY_CLEANSING_PLATFORM: 'ai_summary_cleansing_platform', // プラットフォーム噪声削除（デフォルト: false）
    // NEW: 9 additional cleansing options
    AI_SUMMARY_CLEANSING_TEXT_DENSITY: 'ai_summary_cleansing_text_density', // テキスト密度フィルタリング（デフォルト: false）
    AI_SUMMARY_CLEANSING_SHORT_SEQ: 'ai_summary_cleansing_short_seq', // 短文要素の連続削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_SYMBOL_LINE: 'ai_summary_cleansing_symbol_line', // 特殊記号行の削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_LINK_PARA: 'ai_summary_cleansing_link_para', // リンクのみ段落の削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_ENHANCED_HIDDEN: 'ai_summary_cleansing_enhanced_hidden', // 非表示要素強化削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_EMPTY_ELEM: 'ai_summary_cleansing_empty_elem', // 空要素の削除（デフォルト: false）
    AI_SUMMARY_CLEANSING_JP_LAYOUT: 'ai_summary_cleansing_jp_layout', // JP BEM系レイアウトパターン（デフォルト: false）
    AI_SUMMARY_CLEANSING_JP_NAVIGATION: 'ai_summary_cleansing_jp_navigation', // JP ナビ・剰利用語（デフォルト: false）
    AI_SUMMARY_CLEANSING_AUTHOR: 'ai_summary_cleansing_author', // 執筆者・メタ情報（デフォルト: false）
    // Category A: WordPress Theme Specific Patterns
    AI_SUMMARY_CLEANSING_AFFILIATE: 'ai_summary_cleansing_affiliate', // アフィリエイト要素プレーンテキスト化（デフォルト: false）
    AI_SUMMARY_CLEANSING_SPEECH_BUBBLE: 'ai_summary_cleansing_speech_bubble', // 吹き出し要素クレンジング（デフォルト: false）
    // Category B: Site-Type Specific Patterns (News/EC/QA/Video)
    AI_SUMMARY_CLEANSING_NEWS_MEDIA: 'ai_summary_cleansing_news_media', // ニュースメディア固有パターン（デフォルト: true、新規ユーザーのみ）
    AI_SUMMARY_CLEANSING_EC_SITE: 'ai_summary_cleansing_ec_site', // EC・通販固有パターン（デフォルト: true、新規ユーザーのみ）
    AI_SUMMARY_CLEANSING_QA_SITE: 'ai_summary_cleansing_qa_site', // Q&A・知恵袋固有パターン（デフォルト: true、新規ユーザーのみ）
    AI_SUMMARY_CLEANSING_VIDEO_SITE: 'ai_summary_cleansing_video_site', // 動画プラットフォーム固有パターン（デフォルト: true、新規ユーザーのみ）
    // Body protection settings (Readability score)
    AI_SUMMARY_CLEANSING_BODY_PROTECTION_ENABLED: 'ai_summary_cleansing_body_protection_enabled', // 本文保護機能（デフォルト: true）
    AI_SUMMARY_CLEANSING_BODY_PROTECTION_THRESHOLD: 'ai_summary_cleansing_body_protection_threshold', // 本文スコア閾値（デフォルト: 200）
    // Threshold settings for numeric cleansing
    AI_SUMMARY_CLEANSING_LINK_RATIO_THRESHOLD: 'ai_summary_cleansing_link_ratio_threshold', // リンク密度閾値（デフォルト: 70）
    AI_SUMMARY_CLEANSING_SHORT_TEXT_THRESHOLD: 'ai_summary_cleansing_short_text_threshold', // 短文閾値文字数（デフォルト: 30）
    AI_SUMMARY_CLEANSING_SHORT_SEQ_COUNT: 'ai_summary_cleansing_short_seq_count', // 短文連続数閾値（デフォルト: 5）
    AI_SUMMARY_CLEANSING_LINK_PARA_THRESHOLD: 'ai_summary_cleansing_link_para_threshold', // リンクのみ段落閾値（デフォルト: 50）
    // Over-cleansed fallback settings
    AI_SUMMARY_CLEANSING_FALLBACK_RATIO: 'ai_summary_cleansing_fallback_ratio', // 過剰削減フォールバック比率閾値（デフォルト: 0.20）
    AI_SUMMARY_CLEANSING_FALLBACK_MIN_BYTES: 'ai_summary_cleansing_fallback_min_bytes', // 過剰削減フォールバック絶対量閾値（デフォルト: 300バイト）
    // PBI 05 overcut guards (hot path compares CHARS — Ask Q3B)
    AI_SUMMARY_CLEANSING_FALLBACK_MIN_CHARS: 'ai_summary_cleansing_fallback_min_chars', // ①②絶対量閾値（文字数・デフォルト: 100）
    EXTRACTION_GUARD_CANDIDATE_ENABLED: 'extraction_guard_candidate_enabled', // ①候補選択フロアガード（デフォルト: true）
    EXTRACTION_GUARD_CONTENT_CLEANSE_ENABLED: 'extraction_guard_content_cleanse_enabled', // ②Content Cleansing過剰削減ガード（デフォルト: true）
    // Custom pattern settings
    AI_SUMMARY_CLEANSING_CUSTOM_PATTERNS: 'ai_summary_cleansing_custom_patterns', // カスタムパターン列表
    // Cleansing preset (minimal | balanced | aggressive | custom)
    CLEANSING_PRESET: 'cleansing_preset',
    // Domain Whitelist Extraction Mode
    WHITELIST_EXTRACTION_ENABLED: 'whitelist_extraction_enabled', // ホワイトリスト抽出モード有効フラグ（デフォルト: true、新規ユーザーのみ）
    MIGRATION_WHITELIST_EXTRACTION_DEFAULT_DONE: 'migration_whitelist_extraction_default_done', // 既存ユーザー移行完了フラグ
    // Per-site cleansing overrides
    DOMAIN_CLEANSING_OVERRIDES: 'domain_cleansing_overrides', // ドメイン別クレンジング上書き（DomainCleansingOverride[]）
    // Tranco List Update Notification (Phase 1)
    TRANCO_VERSION: 'tranco_version', // 現在の Tranco リストバージョン（ISO 8601形式）
    TRANCO_DOMAINS: 'tranco_domains', // 保存された Tranco ドメインリスト（旧リスト保持用）
    TRANCO_CONSENT_GRANTED: 'tranco_consent_granted', // 同意が与えられたバージョン
    TRANCO_CONSENT_DENIED_REASON: 'tranco_consent_denied_reason', // 同意拒否の理由
    TRANCO_CONSENT_DENIED_TIMESTAMP: 'tranco_consent_denied_timestamp', // 同意拒否タイムスタンプ（30日再確認用）
    // AI Usage Tracking (FinOps)
    AI_USAGE_MONTH: 'ai_usage_month', // 現在の月（YYYY-MM形式）
    AI_USAGE_TOKENS_SENT: 'ai_usage_tokens_sent', // 当月送信トークン数
    AI_USAGE_TOKENS_RECEIVED: 'ai_usage_tokens_received', // 当月受信トークン数
    AI_USAGE_REQUEST_COUNT: 'ai_usage_request_count', // 当月リクエスト数
    AI_RATE_LIMIT_WINDOW_START: 'ai_rate_limit_window_start', // レート制限ウィンドウ開始時刻
    AI_RATE_LIMIT_COUNT: 'ai_rate_limit_count', // 現在のウィンドウ内リクエスト数
    // Dashboard SQLite history content toggle
    SHOW_SQLITE_CONTENT: 'show_sqlite_content',
    // Text Quality
    CONTENT_DEDUP_ENABLED: 'content_dedup_enabled',     // センテンス冗長除去（デフォルト: true）
    CONTENT_DEDUP_THRESHOLD: 'content_dedup_threshold', // Jaccard類似度閾値（デフォルト: 0.7）
    SUMMARY_NORMALIZE_ENABLED: 'summary_normalize_enabled', // 日本語文末正規化（デフォルト: true）
    // Recording trigger settings
    RECORDING_TRIGGERS: 'recording_triggers', // 記録トリガー設定（JSON）
    RECORDING_PAUSED_UNTIL: 'recording_paused_until', // 一時停止期限（ms epoch、PBI 2026-10-17-01）
    SNAPSHOT_INTERVAL_MINUTES: 'snapshot_interval_minutes', // 定期スナップショット間隔（分）
    // SQLite migration tracking
    YASUMARO_MIGRATION_STATUS: 'yasumaro_migration_status', // 'pending' | 'completed' | 'fresh_install' | 'failed_permanently' | null
    YASUMARO_MIGRATION_PROGRESS: 'yasumaro_migration_progress', // 移行済み件数（再開用）
    YASUMARO_MIGRATION_RETRY_COUNT: 'yasumaro_migration_retry_count', // 連続失敗リトライ回数（上限到達でfailed_permanently）
    MIGRATION_JP_LAYOUT_DEFAULT_DONE: 'migration_jp_layout_default_done', // Category A jpLayout デフォルト移行完了フラグ
    MIGRATION_CATEGORY_B_DEFAULT_DONE: 'migration_category_b_default_done', // Category B デフォルト移行完了フラグ
    // OPFS fallback mode tracking
    OPFS_FALLBACK_MODE: 'opfs_fallback_mode', // true when OPFS is unavailable and using chrome.storage.local fallback
    OPFS_MIGRATION_V2_DONE: 'opfs_migration_v2_done', // true when AccessHandlePoolVFS→OPFSCoopSyncVFS migration completed
    OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT: 'opfs_migration_v2_last_attempted_at', // ISO timestamp of last migration attempt
    OPFS_MIGRATION_V2_COMPLETED_AT: 'opfs_migration_v2_completed_at', // ISO timestamp when migration finished
    OPFS_MIGRATION_V2_RECORD_COUNT: 'opfs_migration_v2_record_count', // number of records migrated
    // IDB fallback path: wa-sqlite → @subframe7536/sqlite-wasm migration (PBI: 2026-07-16-06)
    IDB_MIGRATION_V2_DONE: 'idb_migration_v2_done', // true when wa-sqlite IDBBatchAtomicVFS→@subframe7536 IDB VFS migration completed
    IDB_MIGRATION_BACKUP: 'idb_migration_backup', // temporary JSON snapshot of records, written before migration and cleared on success
    // SQLite retention policy (null = unlimited / no purge)
    SQLITE_RETENTION_DAYS: 'sqlite_retention_days',
    SQLITE_MAX_RECORDS: 'sqlite_max_records',
    // PBI-3: content retention policy (null = unlimited / no purge)
    CONTENT_RETENTION_DAYS: 'content_retention_days',
    CONTENT_MAX_RECORDS: 'content_max_records',
    CONTENT_PURGE_INCLUDE_STARRED: 'content_purge_include_starred',
    CONTENT_STORAGE_ENABLED: 'content_storage_enabled',
    // Local Markdown export settings
    LOCAL_MARKDOWN_EXPORT_ENABLED: 'local_markdown_export_enabled',
    LOCAL_MARKDOWN_EXPORT_AUTO_ENABLED: 'local_markdown_export_auto_enabled',
    LOCAL_MARKDOWN_EXPORT_TIMING: 'local_markdown_export_timing',
    LOCAL_MARKDOWN_EXPORT_PATH: 'local_markdown_export_path',
    // Weekly/Monthly Review Summary settings
    REVIEW_SUMMARY_ENABLED: 'review_summary_enabled', // 週次/月次サマリ機能の有効/無効
    REVIEW_SUMMARY_LAST_GENERATED_WEEK: 'review_summary_last_generated_week', // 最終生成済みISO週（例: "2026-W27"）
    REVIEW_SUMMARY_LAST_GENERATED_MONTH: 'review_summary_last_generated_month', // 最終生成済み月（例: "2026-07"）
    // PBI 2026-12-09-03: per-period consecutive AI-failure attempts
    // ("<periodKey>:<count>", "" when none). The completion marker must stay
    // untouched on AI failure so the next run can retry the same period; the
    // counter bounds the automatic resends that policy would otherwise cause.
    REVIEW_SUMMARY_AI_RETRY_WEEK: 'review_summary_ai_retry_week',
    REVIEW_SUMMARY_AI_RETRY_MONTH: 'review_summary_ai_retry_month',
    // GitHub Gist sync target
    GIST_ENABLED: 'gist_enabled',
    GITHUB_PAT: 'github_pat',
    GIST_ID: 'gist_id', // Gist ID for updating existing Gist
    // Legacy dual-write end-condition flag (M9)
    // When false, the chrome.storage.local legacy write (saveMetadataStep) is
    // skipped, leaving SQLite as the single source of truth.
    // Default: true (legacy dual-write behavior preserved).
    LEGACY_DUAL_WRITE_ENABLED: 'legacy_dual_write_enabled',
    // Permission ladder opt-in for <all_urls> (VULN-042 fix): when false, tabContentFetcher never requests <all_urls>
    ALLOW_ALL_URLS_OPT_IN: 'allow_all_urls_opt_in',
    // Cleansing feedback queue (PBI 2026-08-30-08)
    CLEANSING_FEEDBACK_QUEUE: 'cleansing_feedback_queue',
    // Cleansing Offscreen delegation PoC (PBI 2026-08-30-05) — default OFF
    CLEANSING_OFFSCREEN_ENABLED: 'cleansing_offscreen_enabled',
    // Last settled capture outcome (PBI 2026-10-22-06 slice 2, diag wiring):
    // { code, at } only — no content, URL, or title. Written straight from
    // the content script and read straight by the dashboard collector, so it
    // stays top-level (see TOP_LEVEL_ONLY_KEYS in settingsMigrationState.ts).
    LAST_CAPTURE_OUTCOME: 'last_capture_outcome',
} as const;

export type StorageKey = typeof StorageKeys[keyof typeof StorageKeys];

/** Runtime set of every known StorageKeys value (dependency-free SSOT). */
export const STORAGE_KEY_VALUES: ReadonlySet<string> = new Set<string>(
    Object.values(StorageKeys) as string[]
);

/**
 * Privacy modes. `cloud_only` intentionally sends raw text to cloud AI (the user
 * picks it explicitly and the UI labels it as such), so it stays a legal value.
 * *Unknown* values must never be treated as `cloud_only`: they fail closed to the
 * default (`masked_cloud`) so PII masking is not silently disabled.
 *
 * This is the type of the *resolved* mode, not of the persisted value: storage
 * is untrusted (corrupt backups, older versions), so `StorageKeyValues` keeps
 * `privacy_mode: string` and every reader goes through `normalizePrivacyMode()`.
 */
export const PRIVACY_MODES = ['local_only', 'full_pipeline', 'masked_cloud', 'cloud_only'] as const;

export type PrivacyMode = (typeof PRIVACY_MODES)[number];

/** Type guard for a persisted/imported privacy mode value. */
export function isPrivacyMode(value: unknown): value is PrivacyMode {
    return typeof value === 'string' && (PRIVACY_MODES as readonly string[]).includes(value);
}

/**
 * Per-domain egress policy (PBI 2026-10-23-01). The resolved policy decides
 * what happens to the content of a page on this domain before any external
 * send: allowed (send as configured), no-summary (record the visit without a
 * summary, no AI at all), mask-required (force PII masking before the send).
 * Persisted value is untrusted, so every reader goes through
 * `normalizeAiDomainPolicy()` / `normalizeAiDomainPolicyMap()`.
 */
export const AI_DOMAIN_POLICIES = ['allowed', 'no-summary', 'mask-required'] as const;

export type AiDomainPolicy = (typeof AI_DOMAIN_POLICIES)[number];

/** Type guard for a persisted/imported per-domain policy value. */
export function isAiDomainPolicy(value: unknown): value is AiDomainPolicy {
    return typeof value === 'string' && (AI_DOMAIN_POLICIES as readonly string[]).includes(value);
}

// 各 StorageKey に対応する値型
export interface StorageKeyValues {
    [StorageKeys.OBSIDIAN_API_KEY]: string | EncryptedData;
    [StorageKeys.OBSIDIAN_PROTOCOL]: 'http' | 'https';
    [StorageKeys.OBSIDIAN_PORT]: string;
    [StorageKeys.OBSIDIAN_HOST]: string;
    [StorageKeys.OBSIDIAN_ENABLED]: boolean;
    [StorageKeys.GEMINI_API_KEY]: string | EncryptedData;
    [StorageKeys.GEMINI_API_VERSION]: string;
    [StorageKeys.MIN_VISIT_DURATION]: number;
    [StorageKeys.MIN_SCROLL_DEPTH]: number;
    /** PBI 2026-10-23-02: per-media-kind threshold overrides (empty = defaults). */
    [StorageKeys.MEDIA_THRESHOLDS]: Record<string, Record<string, number>>;
    /**
     * PBI 2026-10-23-06: named saved collections (empty = none). Type-only
     * import: the edge is erased at compile time, so savedCollections.ts
     * (which imports nothing) cannot form a runtime cycle — same pattern as
     * NavTrailConsent above.
     */
    [StorageKeys.SAVED_COLLECTIONS]: Record<string, SavedCollection>;
    /**
     * PBI 2026-10-23-06: auto-tag rules (empty = none). Type-only import for
     * the same cycle reason as SavedCollection above.
     */
    [StorageKeys.AUTO_TAG_RULES]: Record<string, AutoTagRule>;
    /** PBI 2026-10-23-06: bounded provenance log for rule-tag undo. */
    [StorageKeys.AUTO_TAG_APPLICATIONS]: AutoTagApplication[];
    /** PBI 2026-10-22-02: the first-launch onboarding banner was dismissed once. */
    [StorageKeys.ONBOARDING_DISMISSED]: boolean;
    [StorageKeys.GEMINI_MODEL]: string;
    [StorageKeys.OBSIDIAN_DAILY_PATH]: string;
    /** PBI 2026-12-03-02: filename template (empty = YYYY-MM-DD.md). */
    [StorageKeys.OBSIDIAN_DAILY_FILENAME]: string;
    [StorageKeys.HISTORY_SORT_PREFERENCE]: string;
    [StorageKeys.AI_PROVIDER]: string;
    [StorageKeys.AI_PROVIDER_PRIORITY_LIST]: ProviderSlot[];
    [StorageKeys.AI_PROVIDER_LAYOUT]: 'a' | 'b';
    [StorageKeys.SUMMARY_MIN_LENGTH]: number;
    [StorageKeys.AI_PROVIDER_BREAKER_ENABLED]: boolean;
    [StorageKeys.OPENAI_OFFICIAL_API_KEY]: string | EncryptedData;
    [StorageKeys.OPENAI_OFFICIAL_MODEL]: string;
    [StorageKeys.OPENAI_BASE_URL]: string;
    [StorageKeys.OPENAI_API_KEY]: string | EncryptedData;
    [StorageKeys.OPENAI_MODEL]: string;
    [StorageKeys.OPENAI_2_BASE_URL]: string;
    [StorageKeys.OPENAI_2_API_KEY]: string | EncryptedData;
    [StorageKeys.OPENAI_2_MODEL]: string;
    [StorageKeys.LM_STUDIO_BASE_URL]: string;
    [StorageKeys.LM_STUDIO_MODEL]: string;
    [StorageKeys.OLLAMA_BASE_URL]: string;
    [StorageKeys.OLLAMA_MODEL]: string;
    [StorageKeys.PROVIDER_TYPE]: string;
    [StorageKeys.PROVIDER_BASE_URL]: string;
    [StorageKeys.PROVIDER_API_KEY]: string | EncryptedData;
    [StorageKeys.PROVIDER_MODEL]: string;
    [StorageKeys.DOMAIN_WHITELIST]: string[];
    [StorageKeys.DOMAIN_BLACKLIST]: string[];
    [StorageKeys.DOMAIN_FILTER_MODE]: string;
    [StorageKeys.DOMAIN_SUBDOMAIN_MATCHING]: boolean;
    // Persisted values are untrusted: keep `string` here and resolve through
    // `normalizePrivacyMode()` (see PRIVACY_MODES above).
    [StorageKeys.PRIVACY_MODE]: string;
    [StorageKeys.PII_CONFIRMATION_UI]: boolean;
    [StorageKeys.PII_SANITIZE_LOGS]: boolean;
    [StorageKeys.AUTO_SAVE_PRIVACY_BEHAVIOR]: 'save' | 'skip' | 'confirm';
    [StorageKeys.CONTENT_STRIP_HARD_ENABLED]: boolean;
    [StorageKeys.CONTENT_STRIP_KEYWORDS]: string[];
    [StorageKeys.CONTENT_STRIP_KEYWORD_ENABLED]: boolean;
    [StorageKeys.UBLOCK_RULES]: UblockRules;
    [StorageKeys.UBLOCK_SOURCES]: Source[];
    [StorageKeys.UBLOCK_FORMAT_ENABLED]: boolean;
    [StorageKeys.SIMPLE_FORMAT_ENABLED]: boolean;
    [StorageKeys.ALLOWED_URLS]: string[];
    [StorageKeys.ALLOWED_URLS_HASH]: string;
    /** Per-baseUrlKey list of user-confirmed origins. Absent until the first confirmation. */
    [StorageKeys.CONFIRMED_PROVIDER_ORIGINS]: Record<string, string[]>;
    /**
     * Navigation-trail opt-in. Type-only import: this edge is erased at
     * compile time, so navTrailConsent.ts can keep importing StorageKeys as a
     * value without a runtime cycle.
     */
    [StorageKeys.NAV_TRAIL_CONSENT]: NavTrailConsent;
    [StorageKeys.ENCRYPTION_SALT]: string;
    // PBI 25-25: wrapped envelope object for new saves; legacy Base64 string
    // still readable (migrated on read). Never persist a new plaintext string.
    [StorageKeys.ENCRYPTION_SECRET]: string | SecretEnvelope;
    [StorageKeys.HMAC_SECRET]: string;
    [StorageKeys.MASTER_PASSWORD_ENABLED]: boolean;
    [StorageKeys.MASTER_PASSWORD_SALT]: string;
    [StorageKeys.MASTER_PASSWORD_HASH]: string;
    [StorageKeys.MASTER_PASSWORD_KDF_ITERATIONS]: number;
    [StorageKeys.MASTER_PASSWORD_PENDING_SALT]: string;
    [StorageKeys.MASTER_PASSWORD_PENDING_HASH]: string;
    [StorageKeys.IS_LOCKED]: boolean;
    [StorageKeys.MP_PROTECTION_ENABLED]: boolean;
    [StorageKeys.MP_ENCRYPT_API_KEYS]: boolean;
    [StorageKeys.MP_ENCRYPT_ON_EXPORT]: boolean;
    [StorageKeys.MP_REQUIRE_ON_IMPORT]: boolean;
    [StorageKeys.CUSTOM_PROMPTS]: CustomPrompt[];
    [StorageKeys.MARKDOWN_EXPORT_TEMPLATES]: MarkdownExportTemplate[];
    [StorageKeys.ACTIVE_MARKDOWN_EXPORT_TEMPLATE_ID]: string;
    [StorageKeys.DOMAIN_FILTER_CACHE]: string[];
    [StorageKeys.DOMAIN_FILTER_CACHE_TIMESTAMP]: number;
    [StorageKeys.TAG_CATEGORIES]: TagCategory[];
    [StorageKeys.TAG_SUMMARY_MODE]: boolean;
    [StorageKeys.TAG_NORMALIZATION_DICT]: TagNormalizationEntry[];
    [StorageKeys.L0_EXTRACTIVE_ENABLED]: boolean;
    [StorageKeys.L0_EXTRACTIVE_TOP_K]: number;
    [StorageKeys.L0_EXTRACTIVE_MIN_LENGTH]: number;
    [StorageKeys.L0_EXTRACTIVE_SIMILARITY_THRESHOLD]: number;
    [StorageKeys.L0_EXTRACTIVE_PERFORMANCE_THRESHOLD]: number;
    [StorageKeys.PRIVACY_CONSENT]: { hasConsented: boolean; consentDate?: string; consentVersion?: string } | boolean;
    [StorageKeys.PRIVACY_CONSENT_DENIED_COUNT]: number;
    [StorageKeys.PRIVACY_CONSENT_LAST_DENIAL_TIME]: number;
    [StorageKeys.PRIVACY_CONSENT_VERSION]: string | null;
    [StorageKeys.ONBOARDING_WIZARD_COMPLETED]: boolean;
    [StorageKeys.ONBOARDING_WIZARD_TYPE]: 'obsidian' | 'sqlite' | 'minimal' | string;
    [StorageKeys.AUTO_CONTENT_FETCH_ENABLED]: boolean;
    [StorageKeys.ALERT_FINANCE]: boolean;
    [StorageKeys.ALERT_SENSITIVE]: boolean;
    [StorageKeys.ALERT_UNVERIFIED]: boolean;
    [StorageKeys.SAVE_ABORTED_PAGES]: boolean;
    [StorageKeys.TRUST_DB]: TrustDatabase;
    [StorageKeys.DENIED_DOMAINS]: Record<string, { count: number; lastDenied: string; lastDismissed?: string }>;
    [StorageKeys.PERMISSION_NOTIFY_THRESHOLD]: number;
    [StorageKeys.CONDITIONAL_CSP_ENABLED]: boolean;
    [StorageKeys.CONDITIONAL_CSP_PROVIDERS]: string[];
    [StorageKeys.MAX_TOKENS_PER_PROMPT]: number;
    [StorageKeys.AI_TIMEOUT_MS]: number;
    [StorageKeys.MAX_MONTHLY_TOKENS]: number;
    [StorageKeys.AI_RATE_LIMIT_MAX]: number;
    [StorageKeys.OPENAI_CONTENT_CHARS]: number;
    [StorageKeys.GEMINI_CONTENT_CHARS]: number;
    [StorageKeys.SKIP_AI_RATE_LIMIT_MAX]: number;
    [StorageKeys.SKIP_AI_RATE_LIMIT_WINDOW_MS]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_ENABLED]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_ALT]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_METADATA]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_ADS]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_NAV]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_SOCIAL]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_DEEP]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_LINK_DENSITY]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_JSON_LD]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_LAZY_LOAD]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_SKIP_LINK]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_CARD]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_FIXED]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_RECOMMEND]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_PAGINATION]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_SNS_PROMO]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_POPUP]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_COOKIE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_PLATFORM]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_TEXT_DENSITY]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_SHORT_SEQ]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_SYMBOL_LINE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_LINK_PARA]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_ENHANCED_HIDDEN]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_EMPTY_ELEM]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_JP_LAYOUT]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_JP_NAVIGATION]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_AUTHOR]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_AFFILIATE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_SPEECH_BUBBLE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_NEWS_MEDIA]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_EC_SITE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_QA_SITE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_VIDEO_SITE]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_BODY_PROTECTION_ENABLED]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_BODY_PROTECTION_THRESHOLD]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_LINK_RATIO_THRESHOLD]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_SHORT_TEXT_THRESHOLD]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_SHORT_SEQ_COUNT]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_LINK_PARA_THRESHOLD]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_RATIO]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_BYTES]: number;
    [StorageKeys.AI_SUMMARY_CLEANSING_FALLBACK_MIN_CHARS]: number;
    [StorageKeys.EXTRACTION_GUARD_CANDIDATE_ENABLED]: boolean;
    [StorageKeys.EXTRACTION_GUARD_CONTENT_CLEANSE_ENABLED]: boolean;
    [StorageKeys.AI_SUMMARY_CLEANSING_CUSTOM_PATTERNS]: string[];
    [StorageKeys.CLEANSING_PRESET]: string;
    [StorageKeys.DOMAIN_CLEANSING_OVERRIDES]: DomainCleansingOverride[];
    [StorageKeys.WHITELIST_EXTRACTION_ENABLED]: boolean;
    [StorageKeys.MIGRATION_WHITELIST_EXTRACTION_DEFAULT_DONE]: boolean;
    [StorageKeys.TRANCO_VERSION]: string;
    [StorageKeys.TRANCO_DOMAINS]: string[];
    [StorageKeys.TRANCO_CONSENT_GRANTED]: string | null;
    [StorageKeys.TRANCO_CONSENT_DENIED_REASON]: string | null;
    [StorageKeys.TRANCO_CONSENT_DENIED_TIMESTAMP]: number | null;
    [StorageKeys.AI_USAGE_MONTH]: string;
    [StorageKeys.AI_USAGE_TOKENS_SENT]: number;
    [StorageKeys.AI_USAGE_TOKENS_RECEIVED]: number;
    [StorageKeys.AI_USAGE_REQUEST_COUNT]: number;
    [StorageKeys.AI_RATE_LIMIT_WINDOW_START]: number;
    [StorageKeys.AI_RATE_LIMIT_COUNT]: number;
    [StorageKeys.CONTENT_DEDUP_ENABLED]: boolean;
    [StorageKeys.CONTENT_DEDUP_THRESHOLD]: number;
    [StorageKeys.SUMMARY_NORMALIZE_ENABLED]: boolean;
    [StorageKeys.RECORDING_TRIGGERS]: string;
    [StorageKeys.RECORDING_PAUSED_UNTIL]: number;
    [StorageKeys.SNAPSHOT_INTERVAL_MINUTES]: number;
    [StorageKeys.YASUMARO_MIGRATION_STATUS]: 'pending' | 'completed' | 'fresh_install' | 'failed_permanently' | null;
    [StorageKeys.YASUMARO_MIGRATION_PROGRESS]: number;
    [StorageKeys.YASUMARO_MIGRATION_RETRY_COUNT]: number;
    [StorageKeys.MIGRATION_JP_LAYOUT_DEFAULT_DONE]: boolean;
    [StorageKeys.MIGRATION_CATEGORY_B_DEFAULT_DONE]: boolean;
    [StorageKeys.OPFS_FALLBACK_MODE]: boolean;
    [StorageKeys.OPFS_MIGRATION_V2_DONE]: boolean;
    [StorageKeys.OPFS_MIGRATION_V2_LAST_ATTEMPTED_AT]: string | null;
    [StorageKeys.OPFS_MIGRATION_V2_COMPLETED_AT]: string | null;
    [StorageKeys.OPFS_MIGRATION_V2_RECORD_COUNT]: number;
    [StorageKeys.IDB_MIGRATION_V2_DONE]: boolean;
    [StorageKeys.IDB_MIGRATION_BACKUP]: string | null;
    [StorageKeys.SQLITE_RETENTION_DAYS]: number | null;
    [StorageKeys.SQLITE_MAX_RECORDS]: number | null;
    [StorageKeys.CONTENT_RETENTION_DAYS]: number | null;
    [StorageKeys.CONTENT_MAX_RECORDS]: number | null;
    [StorageKeys.CONTENT_PURGE_INCLUDE_STARRED]: boolean;
    [StorageKeys.CONTENT_STORAGE_ENABLED]: boolean;
    [StorageKeys.SHOW_SQLITE_CONTENT]: boolean;
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_ENABLED]: boolean;
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_AUTO_ENABLED]: boolean;
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_TIMING]: 'manual' | 'immediate' | 'idle' | 'daily';
    [StorageKeys.LOCAL_MARKDOWN_EXPORT_PATH]: string;
    [StorageKeys.REVIEW_SUMMARY_ENABLED]: boolean;
    [StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_WEEK]: string;
    [StorageKeys.REVIEW_SUMMARY_LAST_GENERATED_MONTH]: string;
    [StorageKeys.REVIEW_SUMMARY_AI_RETRY_WEEK]: string;
    [StorageKeys.REVIEW_SUMMARY_AI_RETRY_MONTH]: string;
    [StorageKeys.GIST_ENABLED]: boolean;
    [StorageKeys.GITHUB_PAT]: string | EncryptedData;
    [StorageKeys.GIST_ID]: string;
    [StorageKeys.LEGACY_DUAL_WRITE_ENABLED]: boolean;
    [StorageKeys.ALLOW_ALL_URLS_OPT_IN]: boolean;
    [StorageKeys.CLEANSING_FEEDBACK_QUEUE]: CleansingFeedbackEntry[];
    [StorageKeys.CLEANSING_OFFSCREEN_ENABLED]: boolean;
    [StorageKeys.AI_DOMAIN_POLICY]: Record<string, AiDomainPolicy>;
    [StorageKeys.LAST_CAPTURE_OUTCOME]: { code: string; at: number };
}

// 厳格な Settings 型（後方互換性のため StrictSettings エイリアスを残す）
export type StrictSettings = {
    [K in StorageKey]: StorageKeyValues[K];
};

/**
 * Per-site cleansing override.
 * `domain` は完全一致（小文字正規化後に比較）。`overrides` は CleansingConfig の差分のみ。
 * CleansingConfig 自体の型は pageState.ts / aiSummaryCleaner/types.ts で定義されるが、
 * storage/types は下位レイヤーのため循環を避けて Record<string, unknown> で保持し、
 * 呼び出し側で Partial<CleansingConfig> として扱う。
 */
export interface DomainCleansingOverride {
    domain: string;
    overrides: Record<string, boolean | number | string | string[]>;
}

export interface CleansingFeedbackEntry {
    id: string;
    url: string;
    domain: string;
    htmlSnippet: string;
    /** Removal counts only. AI-summary byte totals and reason labels must never
     *  be merged in here — they live in `aiSummary` so the two units can not be
     *  read as the same number. */
    removedByReason: Record<string, number>;
    /** AI-summary cleansing stats, stored separately from the counts. Optional
     *  so entries written before the split keep loading unchanged; a missing
     *  field means "the report carried no AI stats", not zero. */
    aiSummary?: AiSummaryRemovedStats;
    createdAt: number;
}

export interface ProviderBagConfig {
    maxTokens?: number;
    maxContentChars?: number;
}

export type Settings = Partial<StrictSettings> & { providers?: Record<string, ProviderBagConfig> };