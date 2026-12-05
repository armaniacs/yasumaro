/**
 * RuleTester tests for no-compat-shim-import
 */
import { createRepeatSafeRuleTester } from './repeatSafeRuleTester.js';
import noCompatShimImport from '../rules/no-compat-shim-import.mjs';

const ruleTester = createRepeatSafeRuleTester({
    languageOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
    },
});

const filename = '/repo/src/popup/panel.ts';

ruleTester.run('no-compat-shim-import', noCompatShimImport, {
    valid: [
        {
            name: 'other exports of the same module stay allowed',
            code: "import { wireOnce, updateStatusIcon } from './domUtils.js';",
            filename,
        },
        {
            name: 'canonical modules',
            code: "import { escapeHtml } from '../utils/htmlEscape.js';",
            filename,
        },
        {
            name: 'the utils errorUtils is a different module from the popup one',
            code: "import { escapeHtml } from '../utils/errorUtils.js';",
            filename,
        },
        {
            name: 'the shim itself re-exports from the canonical module',
            code: "export { escapeHtml } from '../utils/htmlEscape.js';",
            filename: '/repo/src/popup/domUtils.ts',
        },
    ],
    invalid: [
        {
            name: 'both helpers through domUtils',
            code: "import { escapeHtml, clearElement, wireOnce } from './domUtils.js';",
            filename,
            errors: [{ messageId: 'useCanonical' }, { messageId: 'useCanonical' }],
        },
        {
            name: 'aliased import through errorUtils from a nested directory',
            code: "import { escapeHtml as esc } from '../errorUtils.js';",
            filename: '/repo/src/popup/sub/panel.ts',
            errors: [{ messageId: 'useCanonical' }],
        },
        {
            name: 'from an entrypoint',
            code: "import { clearElement } from '../../src/popup/domUtils.js';",
            filename: '/repo/entrypoints/popup/main.ts',
            errors: [{ messageId: 'useCanonical' }],
        },
        {
            name: 're-export through the shim',
            code: "export { clearElement } from './domUtils.js';",
            filename,
            errors: [{ messageId: 'useCanonical' }],
        },
        {
            name: 'star re-export of the shim',
            code: "export * from './domUtils.js';",
            filename,
            errors: [{ messageId: 'noExportAll' }],
        },
    ],
});
