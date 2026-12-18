/**
 * fakeBuiltInAi.ts — deterministic stand-in for the on-device model in E2E
 * (PBI 2026-12-18-08).
 *
 * Ask history forces `mode: 'local_only'` (askHistoryHandlers.ts), which goes
 * LocalAIService -> BuiltInAiProvider -> BuiltInAIClient. That path makes no
 * HTTP request at all: BuiltInAIClient reads `globalThis.LanguageModel` in the
 * service worker on every call and caches the first availability answer. CI's
 * Chromium has no on-device model, so the only boundary a test can substitute
 * without touching production code is that global in the service worker.
 *
 * Install BEFORE the first availability check of a service worker: an
 * 'unavailable' verdict cached there sticks (BuiltInAIClient only re-checks
 * while the cached value is 'downloading'). Each test gets a fresh context and
 * service worker, so installing in beforeEach and restoring in afterEach is
 * enough. If the service worker dies mid-test the injection dies with it and
 * restore is a no-op.
 *
 * The fake keeps the real-language round trip out of the assertions on
 * purpose: what the test verifies is the wiring (local_only routing, evidence
 * prompt, answer paint, citation paint), not model quality.
 */
import { expect, type BrowserContext, type Worker } from '@playwright/test';

/** Key on the service worker globalThis where the record lives. */
export const FAKE_LANGUAGE_MODEL_KEY = '__owE2eFakeLanguageModel';

export type FakeBuiltInAiAvailability = 'available' | 'unavailable' | 'downloadable' | 'downloading';

export interface FakeBuiltInAiOptions {
  /** Text the fake session returns from prompt(). */
  answer?: string;
  /** Value availability() resolves to; defaults to 'available'. */
  availability?: FakeBuiltInAiAvailability;
}

export interface FakeBuiltInAiRecord {
  availabilityCalls: number;
  prompts: string[];
}

/** Distinctive on purpose: a test can prove the painted answer came from here. */
export const FAKE_BUILT_IN_AI_ANSWER =
  'E2E-FAKE-BUILT-IN-AI-ANSWER: generated without an on-device model.';

/**
 * Opt-in switch for running against a real on-device model locally:
 *   E2E_REAL_BUILTIN_AI=1 npx playwright test ... --project=interaction
 * CI never sets it.
 */
export function shouldUseFakeBuiltInAi(): boolean {
  return process.env.E2E_REAL_BUILTIN_AI !== '1';
}

function serviceWorker(context: BrowserContext): Worker {
  const sw = context.serviceWorkers()[0];
  expect(sw, 'fake built-in AI needs a running extension service worker').toBeTruthy();
  return sw!;
}

/**
 * Replace globalThis.LanguageModel in the service worker with a fake that
 * reports `availability` and answers every prompt with `answer`.
 *
 * The original property descriptor is saved on the worker global so
 * restoreFakeLanguageModel() puts it back (a developer with a real model gets
 * it back; CI's original is absent, so restore deletes the own property).
 */
export async function installFakeLanguageModel(
  context: BrowserContext,
  options: FakeBuiltInAiOptions = {},
): Promise<void> {
  const answer = options.answer ?? FAKE_BUILT_IN_AI_ANSWER;
  const availability = options.availability ?? 'available';
  const key = FAKE_LANGUAGE_MODEL_KEY;
  await serviceWorker(context).evaluate(
    ({ key, answer, availability }) => {
      const g = globalThis as unknown as Record<string, unknown>;
      const originalKey = `${key}:original`;
      if (g[key] === undefined) {
        g[originalKey] = {
          own: Object.prototype.hasOwnProperty.call(globalThis, 'LanguageModel'),
          descriptor: Object.getOwnPropertyDescriptor(globalThis, 'LanguageModel'),
        };
      }
      const record = { availabilityCalls: 0, prompts: [] as string[] };
      g[key] = record;
      g.LanguageModel = {
        availability: async () => {
          record.availabilityCalls += 1;
          return availability;
        },
        create: async () => ({
          contextWindow: 4096,
          inputQuota: 4096,
          oncontextoverflow: null,
          prompt: async (text: string) => {
            record.prompts.push(text);
            return answer;
          },
          destroy: () => {},
        }),
      };
    },
    { key, answer, availability },
  );
}

/**
 * Undo installFakeLanguageModel() in the live service worker. A no-op when the
 * worker or the injection is gone (worker restart already wiped it).
 */
export async function restoreFakeLanguageModel(context: BrowserContext): Promise<void> {
  const sw = context.serviceWorkers()[0];
  if (!sw) return;
  const key = FAKE_LANGUAGE_MODEL_KEY;
  await sw.evaluate((key) => {
    const g = globalThis as unknown as Record<string, unknown>;
    if (g[key] === undefined) return;
    const originalKey = `${key}:original`;
    const original = g[originalKey] as { own: boolean; descriptor?: PropertyDescriptor } | undefined;
    if (original?.own && original.descriptor) {
      Object.defineProperty(globalThis, 'LanguageModel', original.descriptor);
    } else {
      delete g.LanguageModel;
    }
    delete g[key];
    delete g[originalKey];
  }, key);
}

/** Read the calls the fake observed: availability() count and prompt() texts. */
export async function readFakeLanguageModel(context: BrowserContext): Promise<FakeBuiltInAiRecord> {
  const sw = context.serviceWorkers()[0];
  expect(sw, 'fake built-in AI needs a running extension service worker').toBeTruthy();
  const record = await sw!.evaluate((key) => {
    const g = globalThis as unknown as Record<string, unknown>;
    const stored = g[key] as { availabilityCalls?: number; prompts?: string[] } | undefined;
    return {
      availabilityCalls: stored?.availabilityCalls ?? 0,
      prompts: stored?.prompts ?? [],
    };
  }, FAKE_LANGUAGE_MODEL_KEY);
  return { availabilityCalls: record.availabilityCalls, prompts: record.prompts };
}
