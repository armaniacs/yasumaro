import requireSanitizedMarkdown from './rules/require-sanitized-markdown.mjs';
import requireResponseSizeLimit from './rules/require-response-size-limit.mjs';
import noTautologyExpect from './rules/no-tautology-expect.mjs';
import noGreedyFakeTimers from './rules/no-greedy-fake-timers.mjs';
import noTestSleep from './rules/no-test-sleep.mjs';
import noFixedWait from './rules/no-fixed-wait.mjs';
import noVacuousNegativeWait from './rules/no-vacuous-negative-wait.mjs';
import noManualProtocolVersion from './rules/no-manual-protocol-version.mjs';
import utilsLayerBoundary from './rules/utils-layer-boundary.mjs';
import noDeadTestSkip from './rules/no-dead-test-skip.mjs';
import noRawStorage from './rules/no-raw-storage.mjs';
import noDirectConsoleLog from './rules/no-direct-console-log.mjs';
import noCompatShimImport from './rules/no-compat-shim-import.mjs';

export default {
  rules: {
    'no-compat-shim-import': noCompatShimImport,
    'require-sanitized-markdown': requireSanitizedMarkdown,
    'require-response-size-limit': requireResponseSizeLimit,
    'no-tautology-expect': noTautologyExpect,
    'no-greedy-fake-timers': noGreedyFakeTimers,
    'no-test-sleep': noTestSleep,
    'no-fixed-wait': noFixedWait,
    'no-vacuous-negative-wait': noVacuousNegativeWait,
    'no-manual-protocol-version': noManualProtocolVersion,
    'utils-layer-boundary': utilsLayerBoundary,
    'no-dead-test-skip': noDeadTestSkip,
    'no-raw-storage': noRawStorage,
    'no-direct-console-log': noDirectConsoleLog,
  },
};
