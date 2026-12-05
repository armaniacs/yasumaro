/**
 * escapeHtml and clearElement each have one canonical module. The popup utility
 * modules re-export them only for backward compatibility, while also owning
 * unrelated exports, so the ban is per (module, name) and not per module.
 *
 * A core `no-restricted-imports` entry cannot carry this: a later override
 * replaces the whole rule config, so it would fight the layer-direction blocks
 * for the same files.
 */
import { dirname, posix } from 'node:path';

const SHIMS = [
  {
    module: 'src/popup/domUtils',
    names: {
      escapeHtml: 'src/utils/htmlEscape.ts',
      clearElement: 'src/utils/domClear.ts',
    },
  },
  {
    module: 'src/popup/errorUtils',
    names: { escapeHtml: 'src/utils/htmlEscape.ts' },
  },
];

function findShim(filename, specifier) {
  if (typeof specifier !== 'string') return undefined;
  let target;
  if (specifier.startsWith('.')) {
    target = posix.join(dirname(filename.replaceAll('\\', '/')), specifier);
  } else if (specifier.startsWith('src/')) {
    target = specifier;
  } else {
    return undefined;
  }
  const stem = target.replace(/\.(js|ts)$/, '');
  return SHIMS.find((shim) => stem === shim.module || stem.endsWith(`/${shim.module}`));
}

function nameOf(node) {
  return node.type === 'Identifier' ? node.name : node.value;
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'forbid importing canonical helpers through the popup compatibility re-exports',
    },
    messages: {
      useCanonical: "Import '{{name}}' from its canonical module {{canonical}}, not from the {{shim}} re-export.",
      noExportAll: 'Do not re-export everything from {{shim}}: it forwards canonical helpers through a compatibility re-export.',
    },
    schema: [],
  },
  create(context) {
    const filename = context.filename ?? context.getPhysicalFilename?.() ?? '';

    function check(node, key) {
      const shim = findShim(filename, node.source?.value);
      if (!shim) return;
      for (const specifier of node.specifiers) {
        if (!specifier[key]) continue;
        const name = nameOf(specifier[key]);
        if (!Object.hasOwn(shim.names, name)) continue;
        context.report({
          node: specifier,
          messageId: 'useCanonical',
          data: { name, canonical: shim.names[name], shim: shim.module },
        });
      }
    }

    return {
      ImportDeclaration(node) {
        check(node, 'imported');
      },
      ExportNamedDeclaration(node) {
        if (node.source) check(node, 'local');
      },
      ExportAllDeclaration(node) {
        const shim = findShim(filename, node.source?.value);
        if (shim) context.report({ node, messageId: 'noExportAll', data: { shim: shim.module } });
      },
    };
  },
};
