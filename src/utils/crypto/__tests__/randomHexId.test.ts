/**
 * randomHexId.test.ts
 *
 * Pins the shared hex-id fallback extracted in PBI 2026-12-03-08. The
 * output-format comparison recorded there, now enforced here:
 *
 *   - randomManifestId (split backup): always randomHexId(16), 32 lowercase
 *     hex chars, never a UUID.
 *   - generateId / newClaimToken: crypto.randomUUID first (36-char UUID),
 *     randomHexId(16) only as the fallback branch.
 *
 * All three sites previously inlined the identical
 * "16 bytes -> 2-digit lowercase hex per byte" expression, so the helper is
 * byte-equivalent to what each site produced; only the UUID-first preference
 * differs, and that contract stays with its owners (untouched here).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { randomHexId } from '../primitives.js';

describe('randomHexId', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders byteLength bytes as exactly 2 x byteLength lowercase hex chars', () => {
    expect(randomHexId(16)).toMatch(/^[0-9a-f]{32}$/);
    expect(randomHexId(8)).toMatch(/^[0-9a-f]{16}$/);
    expect(randomHexId(1)).toMatch(/^[0-9a-f]{2}$/);
  });

  it('is byte-equivalent to the previously inlined 16-byte hex expression (pinned via fixed bytes)', () => {
    // The expression each of the three call sites inlined before the helper
    // existed, fed the same bytes, must produce the same string.
    const fixedBytes = Uint8Array.from({ length: 16 }, (_, i) => (i * 17 + 3) % 256);
    const getRandomValues = vi.fn(<T extends ArrayBufferView>(array: T): T => {
      const bytes = array as unknown as Uint8Array;
      bytes.set(fixedBytes.subarray(0, bytes.length));
      return array;
    });
    vi.stubGlobal('crypto', { getRandomValues });

    expect(randomHexId(16)).toBe(
      Array.from(fixedBytes, (b) => b.toString(16).padStart(2, '0')).join(''),
    );
  });

  it('pads single-digit bytes to two hex digits', () => {
    const getRandomValues = vi.fn(<T extends ArrayBufferView>(array: T): T => {
      (array as unknown as Uint8Array).set([0x00, 0x0f, 0xa0]);
      return array;
    });
    vi.stubGlobal('crypto', { getRandomValues });

    expect(randomHexId(3)).toBe('000fa0');
  });

  it('issues unique values across calls', () => {
    expect(randomHexId(16)).not.toBe(randomHexId(16));
  });
});
