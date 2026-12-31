import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  InMemorySessionStoragePort,
  getSessionStoragePort,
  setSessionStoragePortOverrideForTesting,
  isSessionStorageAvailable,
} from '../sessionStoragePort.js';

function walkSource(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      files.push(...walkSource(full));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      files.push(full);
    }
  }
  return files;
}

describe('SessionStoragePort', () => {
  it('remembers and removes keys in the in-memory implementation', async () => {
    const port = new InMemorySessionStoragePort({ a: 1 });
    expect(await port.get('a')).toEqual({ a: 1 });
    await port.set({ b: 2 });
    expect(await port.get(null)).toEqual({ a: 1, b: 2 });
    await port.remove(['a']);
    expect(await port.get(['a', 'b'])).toEqual({ b: 2 });
  });

  it('routes callers through the test override and restores the default', async () => {
    const port = new InMemorySessionStoragePort();
    setSessionStoragePortOverrideForTesting(port);
    try {
      expect(getSessionStoragePort()).toBe(port);
    } finally {
      setSessionStoragePortOverrideForTesting(null);
    }
    expect(getSessionStoragePort()).not.toBe(port);
  });

  it('keeps direct chrome.storage.session calls confined to the port module', () => {
    const root = join(process.cwd(), 'src');
    const violations = walkSource(root).flatMap((file) => {
      const rel = relative(process.cwd(), file).replace(/\\/g, '/');
      if (rel === 'src/utils/storage/sessionStoragePort.ts') return [];
      const source = readFileSync(file, 'utf-8');
      return /chrome(?:\.|\?\.)storage(?:\.|\?\.)session\.(?:get|set|remove)/.test(source)
        ? [rel]
        : [];
    });
    expect(violations).toEqual([]);
  });

  it('reports availability from the current chrome global', () => {
    expect(typeof isSessionStorageAvailable()).toBe('boolean');
  });
});
