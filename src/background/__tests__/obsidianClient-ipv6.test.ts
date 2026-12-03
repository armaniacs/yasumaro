/**
 * obsidianClient-ipv6.test.ts
 * validateObsidianHost の IPv6 対応テスト
 * PBI-11: IPv6 ループバック（::1）の許可と、通常ホスト検証の維持
 * PBI 2026-12-03-11: ObsidianClient の委譲メソッド廃止に伴い、
 * obsidianConfigValidator の validateObsidianHost を直参照する
 * (引数・戻り値・例外メッセージは移行前と同一)。
 */

import { validateObsidianHost } from '../../utils/obsidianConfigValidator.js';

describe('validateObsidianHost - IPv6対応', () => {
  describe('IPv6アドレスの許可', () => {
    it('allows ::1 (IPv6 loopback) and returns it bracketed for URL construction', () => {
      expect(validateObsidianHost('::1')).toBe('[::1]');
    });

    it('allows the bracketed [::1] form', () => {
      expect(validateObsidianHost('[::1]')).toBe('[::1]');
    });

    it('allows global IPv6 addresses', () => {
      expect(validateObsidianHost('2001:db8::1')).toBe('[2001:db8::1]');
    });

    it('allows IPv4-mapped IPv6 addresses', () => {
      expect(validateObsidianHost('::ffff:127.0.0.1')).toBe('[::ffff:127.0.0.1]');
    });
  });

  describe('通常ホストの既存検証を維持', () => {
    it('returns the IPv4 loopback as-is', () => {
      expect(validateObsidianHost('127.0.0.1')).toBe('127.0.0.1');
    });

    it('returns localhost as-is', () => {
      expect(validateObsidianHost('localhost')).toBe('localhost');
    });

    it('returns regular hostnames as-is', () => {
      expect(validateObsidianHost('example.com')).toBe('example.com');
    });

    it('returns the default host when empty or unspecified', () => {
      expect(validateObsidianHost('')).toBe('127.0.0.1');
      expect(validateObsidianHost(undefined)).toBe('127.0.0.1');
      expect(validateObsidianHost(null)).toBe('127.0.0.1');
    });
  });

  describe('不正なホストの拒否', () => {
    it('rejects hosts containing spaces', () => {
      expect(() => validateObsidianHost('foo bar')).toThrow('Obsidian host contains invalid characters.');
    });

    it('rejects hosts containing slashes', () => {
      expect(() => validateObsidianHost('example.com/path')).toThrow('Obsidian host contains invalid characters.');
    });

    it('rejects hosts containing backslashes', () => {
      expect(() => validateObsidianHost('example.com\\path')).toThrow('Obsidian host contains invalid characters.');
    });

    it('rejects hosts containing a protocol', () => {
      expect(() => validateObsidianHost('https://example.com')).toThrow('Obsidian host contains invalid characters.');
    });

    it('rejects colon-containing hosts that are not valid IPv6', () => {
      expect(() => validateObsidianHost('foo:bar')).toThrow('Obsidian host contains invalid characters.');
    });

    it('rejects bracketed forms containing invalid characters', () => {
      expect(() => validateObsidianHost('[not:ipv6]')).toThrow('Obsidian host contains invalid characters.');
    });
  });
});
