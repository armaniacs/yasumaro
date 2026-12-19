#!/usr/bin/env node
/**
 * generate-sbom.mjs — CycloneDX SBOM generation with license metadata correction.
 *
 * WHY: cyclonedx-npm derives licenses from each package's package.json `license`
 * field. Some upstream packages omit that field even though their bundled
 * LICENSE file allows the license; such cases are corrected post-generation
 * through the allowlist below.
 *
 * The table below is an allowlist: only packages whose LICENSE file was
 * human-verified belong in it. Adding an entry without verifying the LICENSE
 * file is a compliance bug, not a shortcut.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

// License verified against the package's bundled LICENSE file by a human.
const LICENSE_CORRECTIONS = {};

// cyclonedx-npm 7 defaults to spec 1.7, but validate-json.mjs pins the SBOM
// contract to 1.6. Keep 1.6 explicitly until the 1.7 migration is scheduled.
execFileSync('npx', ['cyclonedx-npm', '--spec-version', '1.6', '--output-file', 'sbom.json'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const sbom = JSON.parse(readFileSync('sbom.json', 'utf-8'));
let corrected = 0;
for (const component of sbom.components ?? []) {
  const license = LICENSE_CORRECTIONS[component.name];
  if (license && (!component.licenses || component.licenses.length === 0)) {
    component.licenses = [{ license: { id: license } }];
    corrected += 1;
  }
}
writeFileSync('sbom.json', `${JSON.stringify(sbom, null, 2)}\n`);
console.log(`SBOM license corrections applied: ${corrected}`);
