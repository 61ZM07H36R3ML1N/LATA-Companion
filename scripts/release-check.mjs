#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function json(relativePath) {
  try {
    return JSON.parse(readFileSync(join(root, relativePath), 'utf8'));
  } catch (error) {
    throw new Error(relativePath + ': ' + error.message);
  }
}

function run(args) {
  console.log('\n$ pnpm ' + args.join(' '));
  const result = spawnSync('pnpm', args, { cwd: root, stdio: 'inherit', shell: false });
  if (result.error) throw result.error;
  requireCondition(result.status === 0, 'Command failed: pnpm ' + args.join(' '));
}

function runTests(name, manifest, fallback = []) {
  if (manifest.scripts?.['test:run']) return run(['--filter', name, 'test:run']);
  const test = manifest.scripts?.test ?? '';
  if (test.includes('vitest')) {
    return run(['--filter', name, 'exec', 'vitest', 'run', ...fallback]);
  }
  if (test.includes('node --test')) return run(['--filter', name, 'test']);
  return run(['--filter', name, 'exec', 'vitest', 'run', ...fallback]);
}

try {
  const flags = process.argv.slice(2);
  requireCondition(flags.every((flag) => flag === '--static-only'), 'Usage: node scripts/release-check.mjs [--static-only]');

  for (const file of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    requireCondition(existsSync(join(root, file)), 'Missing workspace file: ' + file);
  }
  const manifests = {};
  for (const [directory, expected] of [
    ['apps/companion', '@lata/companion'],
    ['packages/game-data', '@lata/game-data'],
    ['packages/types', '@lata/types'],
    ['packages/dice', '@lata/dice'],
  ]) {
    const manifest = json(directory + '/package.json');
    requireCondition(manifest.name === expected, directory + ' must be named ' + expected);
    manifests[expected] = manifest;
  }

  const registry = 'packages/game-data/src/registries/';
  for (const file of ['races.json', 'baseClasses.json', 'skills.json', 'talents.registry.json', 'technicks.registry.json']) {
    const raw = json(registry + file);
    const entries =
      file === 'baseClasses.json' && Array.isArray(raw)
        ? raw.flat()
        : raw;
    requireCondition(Array.isArray(entries) && entries.length > 0, file + ' must be a nonempty array.');
    requireCondition(entries.every((entry) => entry && typeof entry === 'object' && !Array.isArray(entry)), file + ' contains a malformed entry.');
    console.log('OK ' + file + ': ' + entries.length + ' entries');
  }
  const equipment = json(registry + 'equipment.json');
  for (const category of ['weapons', 'armors', 'shields', 'masks', 'tomes', 'instruments']) {
    const entries = equipment?.[category];
    requireCondition(Array.isArray(entries) && entries.length > 0, 'Missing equipment category: ' + category);
    requireCondition(entries.every((entry) => entry && typeof entry === 'object' && typeof entry.id === 'string' && typeof entry.name === 'string'), 'Invalid equipment entry: ' + category);
    console.log('OK equipment/' + category + ': ' + entries.length + ' entries');
  }
  for (const legacy of ['talents.json', 'talentTrees.json']) {
    if (existsSync(join(root, registry + legacy))) {
      json(registry + legacy);
      console.log('OK optional legacy registry: ' + legacy);
    }
  }
  console.log('\nStatic workspace and registry checks passed.');
  if (flags.includes('--static-only')) {
    console.log('Tests, lint and build were not run.');
  } else {
    runTests('@lata/dice', manifests['@lata/dice']);
    runTests('@lata/game-data', manifests['@lata/game-data'], ['src/codex']);
    run(['--filter', '@lata/companion', 'test:run']);
    run(['--filter', '@lata/companion', 'lint']);
    run(['--filter', '@lata/companion', 'build']);
    console.log('\nAutomated release checks passed. Complete docs/BACKER-RELEASE-QA.md before deploying.');
  }
} catch (error) {
  console.error('\nRelease check failed: ' + (error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
