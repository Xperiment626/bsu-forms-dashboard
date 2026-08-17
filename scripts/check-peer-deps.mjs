/**
 * Peer dependency checker.
 *
 * `.npmrc` sets `legacy-peer-deps=true`, which stops npm auto-installing peers and
 * also stops it complaining when one is unsatisfied. That is deliberate (see .npmrc),
 * but it removes a safety net — so this script puts it back, and reports which peers
 * across the installed tree are missing or version-mismatched.
 *
 * No dependencies: a small semver subset is implemented inline.
 */

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const NODE_MODULES = path.join(ROOT, 'node_modules');

/**
 * Peers we knowingly decline. Anything listed here is expected to be unsatisfied and
 * is reported as an accepted exception rather than a failure.
 */
const ACCEPTED_MISSING = new Map([
  [
    '@chakra-ui/cli',
    'Declined on purpose: build-time typegen only, and its transitive chain ' +
      '(cli-welcome -> clear-any-console -> command-code -> ai) carried every ' +
      'npm audit advisory. See .npmrc.',
  ],
]);

/* ------------------------------------------------------------------ */
/* Minimal semver                                                      */
/* ------------------------------------------------------------------ */

function parseVersion(input) {
  const cleaned = String(input).trim().replace(/^v/, '');
  const [core] = cleaned.split('-');
  const parts = core.split('.').map((n) => Number.parseInt(n, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function compare(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

function satisfiesComparator(version, comparator) {
  const token = comparator.trim();
  if (!token || token === '*' || token === 'x' || token === 'latest') return true;

  // Ranges npm supports that we do not parse (URLs, git, workspace, npm: aliases).
  if (/^(https?:|git|file:|workspace:|npm:)/.test(token)) return true;

  const match = token.match(/^(\^|~|>=|<=|>|<|=)?\s*(.+)$/);
  if (!match) return true;

  const [, operator = '=', rawVersion] = match;
  if (!/^\d/.test(rawVersion)) return true; // tags, unparseable — do not guess

  const target = parseVersion(rawVersion);
  const result = compare(version, target);

  switch (operator) {
    case '>=':
      return result >= 0;
    case '>':
      return result > 0;
    case '<=':
      return result <= 0;
    case '<':
      return result < 0;
    case '^': {
      if (result < 0) return false;
      if (target[0] > 0) return version[0] === target[0];
      if (target[1] > 0) return version[0] === 0 && version[1] === target[1];
      return version[0] === 0 && version[1] === 0 && version[2] === target[2];
    }
    case '~': {
      if (result < 0) return false;
      return version[0] === target[0] && version[1] === target[1];
    }
    default:
      return result === 0;
  }
}

function satisfies(versionString, range) {
  const version = parseVersion(versionString);

  // Ranges may be written with a space after the operator (">= 4.21.0"). Comparators
  // are whitespace-separated, so that space has to be closed up first or the operator
  // and its version are read as two independent comparators.
  const normalized = String(range).replace(/(\^|~|>=|<=|>|<|=)\s+/g, '$1');

  return normalized
    .split('||')
    .some((set) =>
      set
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .every((comparator) => satisfiesComparator(version, comparator)),
    );
}

/**
 * Self-test for the hand-rolled range matching above. Runs on every invocation —
 * it is microseconds, and a silently wrong comparator would make this whole script
 * report a false "all satisfied".
 */
function selfTest() {
  const cases = [
    ['4.28.8', '>= 4.21.0', true], // space after operator
    ['4.28.8', '>=4.21.0', true],
    ['4.20.0', '>= 4.21.0', false],
    ['2.10.10', '>=2.0.0', true],
    ['2.10.10', '^2.0.0', true],
    ['3.0.1', '^2.0.0', false],
    ['18.3.1', '>=18', true],
    ['18.3.1', '^18.2.0 || ^19.0.0', true],
    ['19.2.0', '^18.2.0 || ^19.0.0', true],
    ['17.0.2', '^18.2.0 || ^19.0.0', false],
    ['2.2.6', '~2.2.0', true],
    ['2.3.0', '~2.2.0', false],
    ['1.2.3', '*', true],
    ['0.3.6', '^0.3.0', true],
    ['0.4.0', '^0.3.0', false],
  ];

  const failures = cases.filter(([version, range, expected]) => satisfies(version, range) !== expected);
  if (failures.length > 0) {
    console.error('[deps:check] semver self-test failed — results below are not trustworthy:');
    for (const [version, range, expected] of failures) {
      console.error(`  satisfies(${version}, "${range}") should be ${expected}`);
    }
    process.exit(1);
  }
}

/* ------------------------------------------------------------------ */
/* Tree walk                                                           */
/* ------------------------------------------------------------------ */

async function readManifest(dir) {
  try {
    return JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
}

async function listPackageDirs() {
  const dirs = [];
  let entries;
  try {
    entries = await readdir(NODE_MODULES, { withFileTypes: true });
  } catch {
    console.error('node_modules not found — run `npm install` first.');
    process.exit(1);
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === '.bin' || entry.name.startsWith('.')) continue;
    if (entry.name.startsWith('@')) {
      const scoped = await readdir(path.join(NODE_MODULES, entry.name), {
        withFileTypes: true,
      });
      for (const child of scoped) {
        if (child.isDirectory()) dirs.push(path.join(NODE_MODULES, entry.name, child.name));
      }
    } else {
      dirs.push(path.join(NODE_MODULES, entry.name));
    }
  }
  return dirs;
}

async function main() {
  selfTest();
  const dirs = await listPackageDirs();

  const installed = new Map();
  const manifests = [];

  for (const dir of dirs) {
    const manifest = await readManifest(dir);
    if (!manifest?.name || !manifest.version) continue;
    installed.set(manifest.name, manifest.version);
    manifests.push(manifest);
  }

  const problems = [];
  const accepted = [];

  for (const manifest of manifests) {
    const peers = manifest.peerDependencies ?? {};
    const meta = manifest.peerDependenciesMeta ?? {};

    for (const [peerName, range] of Object.entries(peers)) {
      if (meta[peerName]?.optional) continue;

      const actual = installed.get(peerName);
      const note = ACCEPTED_MISSING.get(peerName);

      if (!actual) {
        if (note) accepted.push({ requiredBy: manifest.name, peerName, range, note });
        else problems.push({ requiredBy: manifest.name, peerName, range, actual: '(missing)' });
        continue;
      }

      if (!satisfies(actual, range)) {
        problems.push({ requiredBy: manifest.name, peerName, range, actual });
      }
    }
  }

  console.log(`Checked ${manifests.length} installed packages.\n`);

  if (accepted.length > 0) {
    console.log('Accepted exceptions:');
    for (const item of accepted) {
      console.log(`  - ${item.requiredBy} wants ${item.peerName}@${item.range}`);
      console.log(`    ${item.note}`);
    }
    console.log('');
  }

  if (problems.length === 0) {
    console.log('✔ All required peer dependencies are satisfied.');
    return;
  }

  console.log(`✖ ${problems.length} unsatisfied peer dependenc${problems.length === 1 ? 'y' : 'ies'}:`);
  for (const problem of problems) {
    console.log(
      `  - ${problem.requiredBy} requires ${problem.peerName}@${problem.range}, found ${problem.actual}`,
    );
  }
  console.log('\nDeclare the correct version in package.json, or add a documented exception.');
  process.exitCode = 1;
}

main().catch((error) => {
  console.error('[deps:check] failed:', error);
  process.exit(1);
});
