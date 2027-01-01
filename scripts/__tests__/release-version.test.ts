import { describe, it, expect } from 'vitest';
import {
  stripPrerelease,
  isStableReleaseLine,
  changelogHasVersionHeading,
} from '../release-checks/release-version.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

describe('stripPrerelease', () => {
  it('keeps two-digit minor versions intact', () => {
    expect(stripPrerelease('6.10.0')).toBe('6.10.0');
    expect(stripPrerelease('6.9.88')).toBe('6.9.88');
  });

  it('strips the dev suffix of the next development line', () => {
    expect(stripPrerelease('6.11.0-dev')).toBe('6.11.0');
  });
});

describe('isStableReleaseLine', () => {
  it('treats even-minor versions as stable lines', () => {
    expect(isStableReleaseLine('6.10.0')).toBe(true);
    expect(isStableReleaseLine('6.10.1')).toBe(true);
    expect(isStableReleaseLine('6.12.0')).toBe(true);
  });

  it('treats odd-minor versions as development lines', () => {
    expect(isStableReleaseLine('6.11.0')).toBe(false);
    expect(isStableReleaseLine('6.11.1')).toBe(false);
    expect(isStableReleaseLine('6.9.88')).toBe(false);
  });

  it('rejects malformed versions', () => {
    expect(isStableReleaseLine('6.10')).toBe(false);
    expect(isStableReleaseLine('dev')).toBe(false);
    expect(isStableReleaseLine('')).toBe(false);
  });
});

describe('release.yml stable-line store gate', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const workflow = readFileSync(join(repoRoot, '.github', 'workflows', 'release.yml'), 'utf8');

  it('computes the stable line before build steps', () => {
    expect(workflow).toContain('id: release-line');
    expect(workflow).toContain("steps.release-line.outputs.stable == 'true'");
  });

  it.each([
    'Upload to Chrome Web Store',
    'Upload to Edge Add-ons',
    'Prepare AMO sources archive',
    'Submit to Firefox Add-ons (AMO)',
  ])('gates %s on the stable line', (stepName) => {
    const start = workflow.indexOf(`- name: ${stepName}`);
    expect(start).toBeGreaterThan(-1);
    const next = workflow.indexOf('\n      - name:', start + 1);
    const block = workflow.slice(start, next === -1 ? undefined : next);
    expect(block).toContain("steps.release-line.outputs.stable == 'true'");
  });
});

describe('manifest version format (6.10.0)', () => {
  it('has integer segments without leading zeros', () => {
    const segments = stripPrerelease('6.10.0').split('.');
    for (const s of segments) {
      expect(s).toMatch(/^(0|[1-9][0-9]*)$/);
    }
    expect(segments).toHaveLength(3);
  });
});

describe('changelogHasVersionHeading', () => {
  const changelog = '# Changelog\n\n## [Unreleased]\n\n## [6.10.0] - 2026-12-30\n\n## [6.9.88] - 2026-12-20\n';

  it('accepts a bracketed heading for 6.10.0', () => {
    expect(changelogHasVersionHeading(changelog, '6.10.0')).toBe(true);
  });

  it('accepts an unbracketed heading', () => {
    expect(changelogHasVersionHeading('## 6.10.0\n', '6.10.0')).toBe(true);
  });

  it('rejects a body-only mention without a heading', () => {
    expect(changelogHasVersionHeading('## [6.9.88]\n\nUpgrade to 6.10.0 later.\n', '6.10.0')).toBe(false);
  });

  it('does not match a longer version that contains it', () => {
    expect(changelogHasVersionHeading('## [16.10.0]\n', '6.10.0')).toBe(false);
    expect(changelogHasVersionHeading('## [6.10.01]\n', '6.10.0')).toBe(false);
    expect(changelogHasVersionHeading('## [6.10.0.1]\n', '6.10.0')).toBe(false);
  });

  it('does not treat "." as a wildcard', () => {
    expect(changelogHasVersionHeading('## [6x10y0]\n', '6.10.0')).toBe(false);
  });
});
