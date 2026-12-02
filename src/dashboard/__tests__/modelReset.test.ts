// @vitest-environment wasm-quickjs-dom
/**
 * modelReset.test.ts
 * モデル欄リセットの意図マーカー管理のテスト (PBI 2026-12-02-04)。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  MODEL_RESET_MARKER,
  requestModelReset,
  collectModelResetKeys,
  clearModelResetMarkers,
} from '../modelReset.js';

function makeModelInput(storageKey: string, value: string): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'text';
  el.setAttribute('data-storage-key', storageKey);
  el.value = value;
  document.body.appendChild(el);
  return el;
}

describe('requestModelReset', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('marks and clears every input bound to the storage key (A/B layouts alike)', () => {
    const a = makeModelInput('gemini_model', 'gemini-1.5-flash');
    const b = makeModelInput('gemini_model', 'gemini-1.5-flash');
    const other = makeModelInput('openai_model', 'gpt-3.5-turbo');

    requestModelReset('gemini_model');

    expect(a.getAttribute(MODEL_RESET_MARKER)).toBe('true');
    expect(a.value).toBe('');
    expect(b.getAttribute(MODEL_RESET_MARKER)).toBe('true');
    expect(b.value).toBe('');
    // 他プロバイダの欄は触らない
    expect(other.getAttribute(MODEL_RESET_MARKER)).toBeNull();
    expect(other.value).toBe('gpt-3.5-turbo');
  });

  it('does nothing when no input is bound to the key', () => {
    expect(() => requestModelReset('gemini_model')).not.toThrow();
  });
});

describe('collectModelResetKeys', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('collects the deduplicated storage keys of marked inputs inside the container', () => {
    makeModelInput('gemini_model', 'gemini-1.5-flash');
    makeModelInput('gemini_model', 'gemini-1.5-flash');
    makeModelInput('openai_model', 'gpt-3.5-turbo');
    requestModelReset('gemini_model');
    requestModelReset('openai_model');

    const keys = collectModelResetKeys(document.body);
    expect(keys).toEqual(['gemini_model', 'openai_model']);
  });

  it('ignores unmarked inputs and markers outside the container', () => {
    const inside = makeModelInput('gemini_model', 'gemini-1.5-flash');
    inside.setAttribute(MODEL_RESET_MARKER, 'true');
    const outsideContainer = document.createElement('div');
    const outside = document.createElement('input');
    outside.setAttribute('data-storage-key', 'openai_model');
    outside.setAttribute(MODEL_RESET_MARKER, 'true');
    outsideContainer.appendChild(outside);
    document.body.appendChild(outsideContainer);

    const container = document.createElement('div');
    container.appendChild(inside);
    document.body.appendChild(container);

    expect(collectModelResetKeys(container)).toEqual(['gemini_model']);
  });
});

describe('clearModelResetMarkers', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('removes the marker from every input without touching values', () => {
    const el = makeModelInput('gemini_model', 'gemini-1.5-flash');
    requestModelReset('gemini_model');
    el.value = 'gemini-3.1-flash-lite';

    clearModelResetMarkers();

    expect(el.hasAttribute(MODEL_RESET_MARKER)).toBe(false);
    expect(el.value).toBe('gemini-3.1-flash-lite');
  });
});
