# AGENTS.md

Agent guidance for the Yasumaro Chrome extension (Manifest V3). Setup, test commands, coding standards and PR workflow: [CONTRIBUTING.md](CONTRIBUTING.md).

## Where to Start

| Task | Read first |
|------|-----------|
| Adding a feature | [Architecture Map](dev-docs/ARCHITECTURE_MAP.md) |
| Fixing a bug | [Debugging Guide](dev-docs/DEBUGGING_GUIDE.md) |
| Reviewing code or security | [Security Review Guide](dev-docs/SECURITY_REVIEW_GUIDE.md) + [Error Codes](dev-docs/ERROR_CODES.md) |
| Writing or updating docs | [Documentation Guide](dev-docs/DOCUMENTATION_GUIDE.md) + [Naming Guidelines](dev-docs/NAMING_GUIDELINES.md) |
| Writing or changing tests | [Test Rule](dev-docs/TEST_RULE.md) + [Testing Guide](dev-docs/TESTING_GUIDE.md) |
| Design decisions | [Design Specifications](dev-docs/DESIGN_SPECIFICATIONS.md) + [ADR](dev-docs/ADR/) |
| API endpoints / design tokens | [API Endpoints](dev-docs/API_ENDPOINTS.md) + [Design Tokens](dev-docs/DESIGN_TOKENS.md) |

## Rules

- Verify with `npm run validate`. Run `npm run build` before checking anything manually in Chrome.
- Critical storage updates go through `withOptimisticLock()` (`src/utils/storage/storageTransaction.ts`).
- All user-facing text uses `data-i18n` ([i18n Guide](docs/i18n-guide.md)). Only message keys are checked; nothing detects hardcoded text.
- UI follows WCAG 2.1 Level AA ([Accessibility Guide](docs/ACCESSIBILITY.md)).
- High-risk areas for breaking changes: manifest permissions, storage key structure, API endpoints.
- An `onMessage` listener that responds asynchronously must `return true`: `(async () => { ... })(); return true;`.
- Without the `tabs` permission, `tab.url` and `tab.title` are `undefined`, with no error.
- `entrypoints/` is outside the `tsc` include: add the `.js` extension to ESM imports there by hand.
- Performance work: compare `npm run bench:micro` before and after and attach the diff to the PR ([Performance Guide](dev-docs/PERFORMANCE_GUIDE.md), [Performance Testing](docs/PERFORMANCE_TEST.md)).
- `.agents/` (local skills) and `AGENTS.local.md` (local rules; read it if present) are gitignored and absent from a clone.
- **Long-running job progress reports**: Report progress every 10 minutes for background or long-running jobs (training, evaluation, builds, large test suites, data generation, etc.). Every report must include the job start time, report time, and estimated completion time.

## Documentation Characters

Documents must use only Shift-JIS characters (`―` U+2015, never U+2014) and the allowed emoji; `scripts/check-docs-chars.mjs --list` shows violations.

## Async / Timing Failures

Cause classification, fixes, definition of done and exceptions: [Test Rule: 実時間待ちの禁止と代替手段](dev-docs/TEST_RULE.md#実時間待ちの禁止と代替手段).

### Waiting for processes in the shell

Do not write `cmd & sleep N`. Block on the command (foreground, or `wait` on its PID), or poll a readiness condition with an upper bound. macOS has no `timeout` command; use a bounded loop or `gtimeout`.

**Keep every polling interval at 10 seconds or less** (`gh run watch`, readiness polling, any `sleep N` used to wait):

```bash
gh run watch <id> --exit-status --interval 10   # OK
gh run watch <id> --exit-status --interval 30   # violation
```

The interval is the worst-case latency of each wait: a long one burns wall clock on every poll, invisibly, and delays `--exit-status`. `src/__tests__/agent-poll-interval.test.ts` enforces this rule.

## Release

Checklist and flow: [CONTRIBUTING.md](CONTRIBUTING.md).

Branch and version policy: [docs/RELEASE_POLICY.md](docs/RELEASE_POLICY.md).

- Store uploads (Chrome Web Store, Edge Add-ons, Firefox Add-ons / AMO) are allowed only for stable-line updates. As of 2027-01-01, `v6.10.0` is the latest stable release: do not upload to any store unless the user explicitly instructs it.
- Pushing a release tag triggers `.github/workflows/release.yml`. The workflow uploads to stores only for stable-line versions (even minor, e.g. `6.10.x`) and skips all store uploads for development-line versions (odd minor, e.g. `6.11.x`). Do not push stable release tags or run store uploads without the user's explicit instruction.
