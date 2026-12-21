import { describe, it, expect } from 'vitest';
import { stripPrerelease, changelogHasVersionHeading } from '../release-checks/release-version.mjs';

describe('stripPrerelease', () => {
  it('keeps two-digit minor versions intact', () => {
    expect(stripPrerelease('6.10.0')).toBe('6.10.0');
    expect(stripPrerelease('6.9.88')).toBe('6.9.88');
  });

  it('strips the dev suffix of the next development line', () => {
    expect(stripPrerelease('6.11.0-dev')).toBe('6.11.0');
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
