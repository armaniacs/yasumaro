# Security Policy

## Reporting a Vulnerability

We take the security of Yasumaro seriously. If you discover a security vulnerability, please report it responsibly.

**Do not** report security vulnerabilities through public GitHub Issues.

Instead, please report them via:

- **GitHub Security Advisory**: https://github.com/armaniacs/yasumaro/security/advisories/new
- **Email**: Open a [GitHub Security Advisory](https://github.com/armaniacs/yasumaro/security/advisories/new) for encrypted communication.

When reporting, please include:

- A description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if available)

We aim to acknowledge reports within 48 hours and provide a timeline for the fix.

## Scope

This security policy covers:

- The Yasumaro Chrome extension (Manifest V3)
- API key storage and encryption
- PII handling and sanitization
- Diagnostic log PII handling (see `dev-docs/SECURITY_REVIEW_GUIDE.md`)
- Content Security Policy
- Egress destinations: user-selected AI providers, user-configured Obsidian Local REST API, and the opt-in Gist sync feature (`api.github.com`, PAT-based) ― declared in `wxt.config.ts` host_permissions and derived from `src/utils/cspDomains.ts`; undeclared origins are blocked by the runtime CSP validator and browser declarations
- Egress policy: per-domain send policy (send allowed / record without summary / mask required) owned by `src/utils/storage/aiDomainPolicy.ts` and enforced in the privacy pipeline; the send audit ledger records the time, destination, character count, and policy verdict
- Webhook export (opt-in, off by default): a user-configured https destination receiving a masked title, a masked summary, tags, and URL only. Only https destinations whose origin is in the dedicated webhook allowlist (16 fixed loopback entries: 8 https functional plus 8 http kept for the grandfather clause and always send-rejected by the https rule) are saved and sent; anything else is rejected at save time and blocked before any network access. Manifest changes do not widen the list; the extension-pages CSP connect-src is a second layer. PII masking (title and summary) and the privacy verdict are applied pre-send; a record without a verdict is never sent; page bodies are never transmitted
- Third-party dependency vulnerabilities

## Supported Versions

| Version | Supported          |
|---------|--------------------|
| 6.10.x  | :white_check_mark: |
| 6.8.x   | :white_check_mark: until the EOL date (30 days after the v6.10.0 release; `<EOL_DATE: fill in YYYY-MM-DD at release>`) |
| 6.9.x and earlier than 6.8 | :x: |

Applies after v6.10.0 is released. Security fixes for 6.10.x ship from the `support/6.10` branch.
