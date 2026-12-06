/**
 * message-types-consistency.test.ts
 *
 * ExtensionMessage / VALID_MESSAGE_TYPES / ResponseForType の整合性を守るテスト。
 *
 * PBI 2026-08-08-04:
 * 以前はチェック対象のメッセージ型を**このファイル内に手書きで複製**していた。
 * そのため新しい型（LOG_FORWARD）が追加されてもリストが更新されず、
 * 「整合性を守るはずのテストが最新の型を見落とす」状態になっていた。
 *
 * 現在は VALID_MESSAGE_TYPES を唯一の真実の源として、そこからの導出と
 * 型レベルの網羅性チェック（never 判定）で担保する。手書きリストは持たない。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRootFromUrl } from '../../../testDir/repoRoot.js';
import type { ExtensionMessage } from '../messageTypes.js';
import { VALID_MESSAGE_TYPES, CONTENT_SCRIPT_ALLOWED_TYPES, NO_PAYLOAD_TYPES } from '../messageTypes.js';
// PBI 2026-12-05-01: the exemption table dispatch itself consults. Imported,
// not re-parsed from source, so the runtime fail-closed set and this pin can
// never drift apart.
import { VALIDATOR_EXEMPT_TYPES } from '../handlers/MessageRouter.js';

type ValidType = ExtensionMessage['type'];

/**
 * 型レベルの網羅性チェック。
 *
 * ExtensionMessage の型のうち VALID_MESSAGE_TYPES に無いものがあれば
 * Missing が never にならず、`npm run type-check` がエラーになる。
 * ただし vitest は実行時に型を消すため、**このチェックだけでは
 * テストは失敗しない**。実行時の担保は下の「ソースから導出」テストで行う。
 */
type Missing = Exclude<ValidType, (typeof VALID_MESSAGE_TYPES)[number]>;
const _noMissingTypes: Missing extends never ? true : never = true;

type Extra = Exclude<(typeof VALID_MESSAGE_TYPES)[number], ValidType>;
const _noExtraTypes: Extra extends never ? true : never = true;

const messageTypesSource = readFileSync(
    // Source-scanning gate: always read the real repo tree, even when this
    // test itself runs from inside a Stryker sandbox copy (instrumentation
    // embeds mutant-altered literals that would poison the pin).
    // PBI 2026-12-06-02: the union home moved to the neutral wire layer;
    // background/messageTypes.ts is a re-export shim with no union text.
    join(repoRootFromUrl(import.meta.url), 'src/messaging/messageEnvelope.ts'),
    'utf-8',
);

// PBI 2026-12-05-01: read once for the handlers⇔validators parity pin below.
// Same real-tree read as messageTypesSource (Stryker-safe).
const messageRouterSource = readFileSync(
    join(repoRootFromUrl(import.meta.url), 'src/background/handlers/MessageRouter.ts'),
    'utf-8',
);

/**
 * PBI 2026-12-05-01: handlers⇔validators parity.
 *
 * Pure extraction over the MessageRouter.ts source text: returns one entry
 * per violation. A handler type is covered when ANY of these holds:
 * - a validator is registered for it (`this.setValidator('TYPE'` call form,
 *   anchored to the line start so a comment mentioning setValidator is not
 *   mistaken for a registration),
 * - it is classified as carrying no payload (NO_PAYLOAD_TYPES),
 * - it appears in the reason-bearing exemption table dispatch consults
 *   (passed in, see the import note above).
 *
 * The function takes the source as a plain string so the drift samples below
 * can reproduce a red pin: a deleted setValidator call or a reason-less
 * exemption makes the output non-empty, which keeps the pin itself from
 * rotting into always-green.
 */
function findValidatorParityViolations(
    routerSourceText: string,
    exemptions: ReadonlyArray<{ readonly type: string; readonly reason: string }>,
): string[] {
    const recordBlock = routerSourceText.match(
        /const handlers: Record<string, MessageHandler> = \{([\s\S]*?)\n    \};/,
    );
    if (!recordBlock) throw new Error('handlers Record not found in MessageRouter.ts');
    const handlerTypes = [...recordBlock[1]!.matchAll(/^\s{6}([A-Z][A-Z0-9_]*):/gm)].map((m) => m[1]!);

    const validatorTypes = new Set(
        [...routerSourceText.matchAll(/^[ \t]*this\.setValidator\('([A-Z][A-Z0-9_]*)'/gm)].map((m) => m[1]!),
    );

    const noPayload = new Set<string>(NO_PAYLOAD_TYPES as readonly string[]);
    const violations: string[] = [];
    for (const type of handlerTypes) {
        if (validatorTypes.has(type) || noPayload.has(type)) continue;
        const exemption = exemptions.find((entry) => entry.type === type);
        if (exemption !== undefined && exemption.reason.trim() !== '') continue;
        violations.push(
            `${type}: handler registered but no validator, not in NO_PAYLOAD_TYPES, and not exempted with a reason`,
        );
    }
    for (const entry of exemptions) {
        if (entry.reason.trim() === '') {
            violations.push(`${entry.type}: exemption lacks a reason string`);
        }
        if (!handlerTypes.includes(entry.type)) {
            violations.push(`${entry.type}: exemption names a type with no router handler`);
        }
    }
    return violations;
}

/**
 * ExtensionMessage union のメンバー名をソースから読み取る。
 *
 * 手書きのリストを持たないことが目的。型情報は実行時に消えるため、
 * ソーステキストから導出して VALID_MESSAGE_TYPES と突き合わせる。
 */
function unionMemberTypeNames(): string[] {
    const unionBlock = messageTypesSource.match(
        /export type ExtensionMessage = \(([\s\S]*?)\) & \{/,
    );
    if (!unionBlock) throw new Error('ExtensionMessage union not found in messageEnvelope.ts');

    const memberInterfaceNames = [...unionBlock[1]!.matchAll(/\|\s*(\w+)/g)].map(m => m[1]!);
    return memberInterfaceNames.map(interfaceName => {
        // 各メンバー interface の `type: 'NAME'` を引く
        const literal = messageTypesSource.match(
            new RegExp(`(?:type|interface)\\s+${interfaceName}\\b[\\s\\S]*?type:\\s*'([A-Z_]+)'`),
        );
        if (!literal) throw new Error(`type literal not found for ${interfaceName}`);
        return literal[1]!;
    });
}

describe('Message Type Consistency', () => {
    test('includes all ExtensionMessage members in VALID_MESSAGE_TYPES', () => {
        // 手書きリストではなくソースから導出するため、新しい型を追加して
        // VALID_MESSAGE_TYPES への追加を忘れると、このテストが失敗する。
        const declared = unionMemberTypeNames();
        expect(declared.length).toBeGreaterThan(0);
        for (const type of declared) {
            expect(VALID_MESSAGE_TYPES).toContain(type);
        }
    });

    test('contains no types outside ExtensionMessage in VALID_MESSAGE_TYPES', () => {
        const declared = new Set(unionMemberTypeNames());
        for (const type of VALID_MESSAGE_TYPES) {
            expect(declared.has(type)).toBe(true);
        }
    });

    test('holds the type-level exhaustiveness check', () => {
        expect(_noMissingTypes).toBe(true);
        expect(_noExtraTypes).toBe(true);
    });

    test('has no duplicates in VALID_MESSAGE_TYPES', () => {
        const unique = new Set<string>(VALID_MESSAGE_TYPES);
        expect(unique.size).toBe(VALID_MESSAGE_TYPES.length);
    });

    test('VALID_VISIT is in CONTENT_SCRIPT_ALLOWED_TYPES', () => {
        expect(CONTENT_SCRIPT_ALLOWED_TYPES).toContain('VALID_VISIT');
    });

    test('NO_PAYLOAD_TYPES are a subset of VALID_MESSAGE_TYPES', () => {
        for (const type of NO_PAYLOAD_TYPES) {
            expect(VALID_MESSAGE_TYPES).toContain(type);
        }
    });

    test('CONTENT_SCRIPT_ALLOWED_TYPES are a subset of VALID_MESSAGE_TYPES', () => {
        for (const type of CONTENT_SCRIPT_ALLOWED_TYPES) {
            expect(VALID_MESSAGE_TYPES).toContain(type);
        }
    });

    test('every VALID_MESSAGE_TYPES entry has a router handler or an allow-listed reason', () => {
        // PBI 2026-09-28-26: the contract tables and the handler table drifted
        // apart before (a type could exist with no handler and no test noticing).
        const routerSource = readFileSync(
            join(repoRootFromUrl(import.meta.url), 'src/background/handlers/MessageRouter.ts'),
            'utf-8',
        );
        const recordBlock = routerSource.match(
            /const handlers: Record<string, MessageHandler> = \{([\s\S]*?)\n    \};/,
        );
        if (!recordBlock) throw new Error('handlers Record not found in MessageRouter.ts');
        const registered = new Set(
            [...recordBlock[1]!.matchAll(/^\s{6}([A-Z][A-Z0-9_]*):/gm)].map((m) => m[1]!),
        );
        expect(registered.size).toBeGreaterThan(0);
        // Intentionally handler-less: delivered to the content script, never dispatched.
        // GET_SELECTION (PBI 2026-10-31-03) is tab-delivered the same way.
        const INTENTIONALLY_UNREGISTERED = new Set(['GET_CONTENT', 'GET_SELECTION']);
        for (const type of VALID_MESSAGE_TYPES) {
            expect(registered.has(type) || INTENTIONALLY_UNREGISTERED.has(type)).toBe(true);
        }
    });

    test('every registered router handler is a VALID_MESSAGE_TYPES entry', () => {
        const routerSource = readFileSync(
            join(repoRootFromUrl(import.meta.url), 'src/background/handlers/MessageRouter.ts'),
            'utf-8',
        );
        const recordBlock = routerSource.match(
            /const handlers: Record<string, MessageHandler> = \{([\s\S]*?)\n    \};/,
        );
        if (!recordBlock) throw new Error('handlers Record not found in MessageRouter.ts');
        const valid = new Set<string>(VALID_MESSAGE_TYPES);
        for (const [, type] of recordBlock[1]!.matchAll(/^\s{6}([A-Z][A-Z0-9_]*):/gm)) {
            expect(valid.has(type!)).toBe(true);
        }
    });
});

describe('MessageRouter handlers ⇔ validators parity (PBI 2026-12-05-01)', () => {
    test('every handler type has a validator, NO_PAYLOAD_TYPES membership, or a reasoned exemption', () => {
        // PBI 2026-12-05-01: the GENERATE_REVIEW_SUMMARY / LOG_FORWARD
        // incident (PBI 2026-10-21-02) was a handler added without a
        // registered validator, and nothing went red. This pin names any
        // handler type that would ride dispatch's fail-open path today.
        const violations = findValidatorParityViolations(messageRouterSource, VALIDATOR_EXEMPT_TYPES);
        expect(violations).toEqual([]);
    });

    test('the exemption table is PAUSE_RECORDING only and every entry carries a reason', () => {
        // A new exemption means a new type reaches its handler unvalidated;
        // it must be added here consciously, with a reason, never silently.
        expect(VALIDATOR_EXEMPT_TYPES.map((entry) => entry.type)).toEqual(['PAUSE_RECORDING']);
        for (const entry of VALIDATOR_EXEMPT_TYPES) {
            expect(entry.reason.trim().length).toBeGreaterThan(0);
        }
    });

    test('a removed setValidator call turns the pin red and names the type (drift reproduction)', () => {
        const drifted = messageRouterSource.replace("this.setValidator('FETCH_URL', fetchUrlValidator);", '');
        expect(drifted).not.toBe(messageRouterSource);
        const violations = findValidatorParityViolations(drifted, VALIDATOR_EXEMPT_TYPES);
        expect(violations.some((v) => v.startsWith('FETCH_URL:'))).toBe(true);
    });

    test('a comment mentioning setValidator is not read as a registration', () => {
        // The extraction anchors the call form to the line start, so a
        // comment cannot satisfy the parity check for a dropped validator.
        const drifted = messageRouterSource.replace(
            "this.setValidator('FETCH_URL', fetchUrlValidator);",
            "// registration removed on purpose; a comment must not rescue it: this.setValidator('FETCH_URL', fetchUrlValidator);",
        );
        expect(drifted).not.toBe(messageRouterSource);
        const violations = findValidatorParityViolations(drifted, VALIDATOR_EXEMPT_TYPES);
        expect(violations.some((v) => v.startsWith('FETCH_URL:'))).toBe(true);
    });

    test('an exemption without a reason is a violation even when the type is otherwise unvalidated', () => {
        const violations = findValidatorParityViolations(messageRouterSource, [
            { type: 'PAUSE_RECORDING', reason: '   ' },
        ]);
        expect(violations.some((v) => v.includes('reason'))).toBe(true);
    });

    test('an exemption naming a type without a handler is a violation', () => {
        const violations = findValidatorParityViolations(messageRouterSource, [
            { type: 'NOT_A_HANDLER_TYPE', reason: 'unused' },
        ]);
        expect(violations.some((v) => v.startsWith('NOT_A_HANDLER_TYPE:'))).toBe(true);
    });
});
