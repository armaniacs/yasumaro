/**
 * aiLimits.test.ts
 * AIトークン制限ユーティリティの単体テスト
 */

import { validateMaxTokens, getProviderMaxTokens, getGlobalMaxTokens, PROVIDER_MAX_TOKENS, MIN_TOKENS, GLOBAL_MAX_TOKENS } from '../aiLimits.js';
import { PROVIDER_CATALOG } from '../../background/ai/providerCatalog.js';

// Mock global.crypto for @peculiar/webcrypto
Object.defineProperty(global, 'crypto', {
    value: {
        getRandomValues: () => new Uint32Array(10),
    },
});

describe('validateMaxTokens', () => {
    describe('最小値チェック', () => {
        it('rounds 9 tokens below the minimum up to 10', () => {
            expect(validateMaxTokens(9, 'openai')).toBe(MIN_TOKENS);
        });

        it('rounds 1 token below the minimum up to 10', () => {
            expect(validateMaxTokens(1, 'openai')).toBe(MIN_TOKENS);
        });

        it('rounds 0 tokens below the minimum up to 10', () => {
            expect(validateMaxTokens(0, 'openai')).toBe(MIN_TOKENS);
        });

        it('rounds negative values below the minimum up to 10', () => {
            expect(validateMaxTokens(-100, 'openai')).toBe(MIN_TOKENS);
        });

        it('treats NaN as 1000 (default)', () => {
            const result = validateMaxTokens(NaN, 'openai');
            expect(result).toBe(1000);
        });

        it('accepts 10 tokens as in range', () => {
            expect(validateMaxTokens(10, 'openai')).toBe(10);
        });

        it('accepts 11 tokens as in range', () => {
            expect(validateMaxTokens(11, 'openai')).toBe(11);
        });
    });

    describe('プロバイダー別上限チェック', () => {
        it('caps OpenAI at 16384 tokens', () => {
            expect(validateMaxTokens(16384, 'openai')).toBe(16384);
            expect(validateMaxTokens(20000, 'openai')).toBe(16384);
        });

        it('caps Gemini at 8192 tokens', () => {
            expect(validateMaxTokens(8192, 'gemini')).toBe(8192);
            expect(validateMaxTokens(10000, 'gemini')).toBe(8192);
        });

        it('applies the global cap to ids outside the catalog (anthropic/claude are not slot ids)', () => {
            // PBI 2026-10-22-01: the former hand-listed anthropic/claude rows
            // resolved to no slot id (createProviderStrategy throws for
            // non-catalog ids) and were unreachable caps. Their ids now fall
            // through to the global ceiling like any unknown id.
            expect(validateMaxTokens(100000, 'anthropic')).toBe(GLOBAL_MAX_TOKENS);
            expect(validateMaxTokens(150000, 'claude')).toBe(GLOBAL_MAX_TOKENS);
        });

        it('caps Built-in AI at 16384 tokens (the former phantom localai key)', () => {
            expect(validateMaxTokens(16384, 'built-in-ai')).toBe(16384);
            expect(validateMaxTokens(20000, 'built-in-ai')).toBe(16384);
        });

        it('caps OpenAI Compatible 2 at 16384 tokens (the openai family cap)', () => {
            expect(validateMaxTokens(16384, 'openai2')).toBe(16384);
            expect(validateMaxTokens(20000, 'openai2')).toBe(16384);
        });

        it('caps Ollama at 32000 tokens', () => {
            expect(validateMaxTokens(32000, 'ollama')).toBe(32000);
            expect(validateMaxTokens(40000, 'ollama')).toBe(32000);
        });

        it('applies the global cap to unknown providers', () => {
            // 10000はグローバル上限以下なのでそのまま
            expect(validateMaxTokens(10000, 'unknown')).toBe(10000);
            // 20000はグローバル上限なので16000に丸められる
            expect(validateMaxTokens(20000, 'unknown')).toBe(GLOBAL_MAX_TOKENS);
        });
    });

    describe('有効範囲内の値', () => {
        it('OpenAI: returns mid-range values unchanged', () => {
            expect(validateMaxTokens(1000, 'openai')).toBe(1000);
            expect(validateMaxTokens(5000, 'openai')).toBe(5000);
            expect(validateMaxTokens(10000, 'openai')).toBe(10000);
        });

        it('Gemini: returns mid-range values unchanged', () => {
            expect(validateMaxTokens(1000, 'gemini')).toBe(1000);
            expect(validateMaxTokens(4000, 'gemini')).toBe(4000);
            expect(validateMaxTokens(8000, 'gemini')).toBe(8000);
        });

        it('accepts the default 1000 for every catalog provider', () => {
            expect(validateMaxTokens(1000, 'openai')).toBe(1000);
            expect(validateMaxTokens(1000, 'openai2')).toBe(1000);
            expect(validateMaxTokens(1000, 'gemini')).toBe(1000);
            expect(validateMaxTokens(1000, 'lm-studio')).toBe(1000);
            expect(validateMaxTokens(1000, 'ollama')).toBe(1000);
            expect(validateMaxTokens(1000, 'openai-compatible')).toBe(1000);
            expect(validateMaxTokens(1000, 'built-in-ai')).toBe(1000);
            expect(validateMaxTokens(1000, 'unknown')).toBe(1000);
        });
    });

    describe('境界値チェック', () => {
        it('OpenAI: lower bound', () => {
            expect(validateMaxTokens(10, 'openai')).toBe(10);
        });

        it('OpenAI: upper bound', () => {
            expect(validateMaxTokens(16384, 'openai')).toBe(16384);
        });

        it('OpenAI: upper bound + 1', () => {
            expect(validateMaxTokens(16385, 'openai')).toBe(16384);
        });

        it('Gemini: lower bound', () => {
            expect(validateMaxTokens(10, 'gemini')).toBe(10);
        });

        it('Gemini: upper bound', () => {
            expect(validateMaxTokens(8192, 'gemini')).toBe(8192);
        });

        it('Gemini: upper bound + 1', () => {
            expect(validateMaxTokens(8193, 'gemini')).toBe(8192);
        });
    });

    describe('特殊値チェック', () => {
        it('handles undefined', () => {
            const result = validateMaxTokens(undefined as any, 'openai');
            expect(result).toBe(1000); // デフォルト値
        });

        it('handles null', () => {
            const result = validateMaxTokens(null as any, 'openai');
            expect(result).toBe(1000); // デフォルト値
        });

        it('handles strings', () => {
            const result = validateMaxTokens('1000' as any, 'openai');
            expect(result).toBe(1000);
        });
    });
});

describe('CONSTANTS', () => {
    it('sets MIN_TOKENS to 10', () => {
        expect(MIN_TOKENS).toBe(10);
    });

    it('sets GLOBAL_MAX_TOKENS to 16000', () => {
        expect(GLOBAL_MAX_TOKENS).toBe(16000);
    });

    it('includes exactly the catalog providers in PROVIDER_MAX_TOKENS', () => {
        expect(PROVIDER_MAX_TOKENS.get('openai')).toBe(16384);
        expect(PROVIDER_MAX_TOKENS.get('openai2')).toBe(16384);
        expect(PROVIDER_MAX_TOKENS.get('gemini')).toBe(8192);
        expect(PROVIDER_MAX_TOKENS.get('lm-studio')).toBe(16000);
        expect(PROVIDER_MAX_TOKENS.get('ollama')).toBe(32000);
        expect(PROVIDER_MAX_TOKENS.get('openai-compatible')).toBe(16000);
        expect(PROVIDER_MAX_TOKENS.get('built-in-ai')).toBe(16384);
    });
});

describe('cap 凍結 pin (PBI 2026-12-05-07)', () => {
    // cap の SSOT を手列表 (PROVIDER_MAX_TOKENS) から catalog 行の maxTokens
    // 属性へ移設する前後で、全プロバイダの cap 値が 1 つも変わらないこと。
    // 値の見直しはユーザー面の挙動変更になるため本 PBI では行わない。
    it('freezes the cap of all 8 providers (unchanged by the derivation move)', () => {
        expect(getProviderMaxTokens('gemini')).toBe(8192);
        expect(getProviderMaxTokens('openai-official')).toBe(16384);
        expect(getProviderMaxTokens('openai')).toBe(16384);
        expect(getProviderMaxTokens('openai2')).toBe(16384);
        expect(getProviderMaxTokens('lm-studio')).toBe(16000);
        expect(getProviderMaxTokens('ollama')).toBe(32000);
        expect(getProviderMaxTokens('openai-compatible')).toBe(16000);
        expect(getProviderMaxTokens('built-in-ai')).toBe(16384);
    });
});

describe('cap 派生 (PBI 2026-12-05-07)', () => {
    // catalog 行の maxTokens 属性が cap の唯一の宣言箇所。派生が切れて手列表
    // に戻ったら、このテスト (entry.maxTokens との照合) が赤になる。
    it.each([...PROVIDER_CATALOG])(
        'derives the cap of %s from the catalog row maxTokens attribute',
        (id, entry) => {
            expect(PROVIDER_MAX_TOKENS.get(id)).toBe(entry.maxTokens);
            expect(getProviderMaxTokens(id)).toBe(entry.maxTokens);
            expect(validateMaxTokens(Number.MAX_SAFE_INTEGER, id)).toBe(entry.maxTokens);
        },
    );

    it('keeps the GLOBAL_MAX_TOKENS fallback for ids outside the catalog', () => {
        // 派生後も未登録 id のフォールバック挙動は同一 (BDD シナリオ 2)。
        expect(getProviderMaxTokens('unknown-provider')).toBe(GLOBAL_MAX_TOKENS);
        expect(getProviderMaxTokens('')).toBe(GLOBAL_MAX_TOKENS);
        expect(validateMaxTokens(100000, 'anthropic')).toBe(GLOBAL_MAX_TOKENS);
    });
});

describe('getProviderMaxTokens', () => {
    it('returns max tokens for known providers', () => {
        expect(getProviderMaxTokens('openai')).toBe(16384);
        expect(getProviderMaxTokens('openai2')).toBe(16384);
        expect(getProviderMaxTokens('gemini')).toBe(8192);
        expect(getProviderMaxTokens('ollama')).toBe(32000);
        expect(getProviderMaxTokens('built-in-ai')).toBe(16384);
    });

    it('returns the global cap for unknown providers', () => {
        expect(getProviderMaxTokens('unknown_provider')).toBe(GLOBAL_MAX_TOKENS);
        expect(getProviderMaxTokens('')).toBe(GLOBAL_MAX_TOKENS);
        // Ids outside the catalog fall through to the global ceiling (the
        // former anthropic/claude/localai rows resolved to no slot id).
        expect(getProviderMaxTokens('anthropic')).toBe(GLOBAL_MAX_TOKENS);
        expect(getProviderMaxTokens('localai')).toBe(GLOBAL_MAX_TOKENS);
    });
});

describe('getGlobalMaxTokens', () => {
    it('returns the global max tokens', () => {
        expect(getGlobalMaxTokens()).toBe(16000);
        expect(getGlobalMaxTokens()).toBe(GLOBAL_MAX_TOKENS);
    });
});