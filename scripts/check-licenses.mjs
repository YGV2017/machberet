import { readFileSync } from 'node:fs';

// Exact SPDX declarations keep the policy fail-closed. The evaluated SPDX tools
// introduce dependencies whose licenses are themselves outside the allowlist.
const allowedLicenses = new Set([
  'MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'Unlicense',
  'CC0-1.0', 'Zlib', 'MPL-2.0', 'OFL-1.1',
  'Apache-2.0 OR MIT', 'MIT OR Apache-2.0', '(MIT AND Zlib)',
]);
// Approved versions and licenses are recorded in docs/DEPENDENCY_LICENSES.md.
const exceptions = new Map([
  ['node_modules/@isaacs/nonrecursive-glob-match', ['1.1.0', 'BlueOak-1.0.0']],
  ['node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/tslib', ['2.8.1', '0BSD']],
  ['node_modules/argparse', ['3.0.4', 'PSF-2.0']],
  ['node_modules/graceful-fs', ['4.2.12', 'BlueOak-1.0.0']],
  ['node_modules/minimatch', ['11.0.10', 'BlueOak-1.0.0']],
  ['node_modules/tslib', ['1.14.1', '0BSD']],
]);
const { packages } = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const dependencies = Object.entries(packages).filter(([path]) => path !== '');
const rejected = dependencies.filter(([path, { version, license }]) => {
  const approved = exceptions.get(path);
  return !allowedLicenses.has(license) && (!approved || approved[0] !== version || approved[1] !== license);
});

if (rejected.length > 0) {
  for (const [path, { version, license }] of rejected) {
    console.error(`${path}@${version}: ${license ?? 'missing SPDX license'}`);
  }
  process.exitCode = 1;
} else {
  console.log(`License policy passed for ${dependencies.length} locked npm packages.`);
}
