import {
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs';

import {
  dirname,
  join,
  resolve,
  sep,
} from 'node:path';

import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(
  dirname(fileURLToPath(import.meta.url)),
);

const app = join(root, 'apps/companion');
const target = 'last-arc-sheet-v2-preview';

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    ...options,
  });

  if (result.error) throw result.error;

  check(result.status === 0, command + ' failed.');
}

function git(args) {
  const result = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
  });

  if (result.error) throw result.error;

  check(
    result.status === 0,
    result.stderr || 'Git check failed.',
  );

  return result.stdout.trim();
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function inside(path, directory) {
  return (
    path === directory ||
    path.startsWith(directory + sep)
  );
}

try {
  const args = process.argv.slice(2);

  check(
    args.length === 0 ||
      (args.length === 1 && args[0] === '--publish'),
    'Usage: node scripts/deploy-preview.mjs [--publish]',
  );

  const publish = args.includes('--publish');

  check(
  git(['branch', '--show-current']) === 'develop/v2',
  'Preview deployment must run from the develop/v2 branch.',
);

  if (publish) {
    check(
      git(['status', '--porcelain']) === '',
      'Commit your changes before publishing the preview.',
    );
  }

  run(
    process.execPath,
    [join(root, 'scripts/release-check.mjs')],
    {
      env: {
        ...process.env,
        CLOUDFLARE_ENV: 'preview',
      },
    },
  );

  const redirect = join(
    app,
    '.wrangler/deploy/config.json',
  );

  const { configPath } = readJson(redirect);

  check(
    typeof configPath === 'string' &&
      configPath.length > 0,
    'Missing generated Wrangler config path.',
  );

  const generated = realpathSync(
    resolve(dirname(redirect), configPath),
  );

  const dist = realpathSync(join(app, 'dist'));

  check(
    inside(generated, dist),
    'Generated config is outside the companion build.',
  );

  const config = readJson(generated);

  check(
    config.name === target,
    'Refusing deployment: expected ' +
      target +
      ', found ' +
      config.name,
  );

  check(
    config.workers_dev === true,
    'Preview workers.dev route must be enabled.',
  );

  check(
    !config.route &&
      (!config.routes ||
        (Array.isArray(config.routes) &&
          config.routes.length === 0)),
    'Refusing deployment: unexpected custom routes.',
  );

  check(
    !config.env ||
      Object.keys(config.env).length === 0,
    'Expected a flattened generated configuration.',
  );

  check(
    typeof config.assets?.directory === 'string',
    'Missing generated assets directory.',
  );

  const assets = realpathSync(
    resolve(
      dirname(generated),
      config.assets.directory,
    ),
  );

  check(
    inside(assets, dist),
    'Assets directory is outside the companion build.',
  );

  for (const file of [
    'index.html',
    'sw.js',
    'manifest.webmanifest',
    'icons/icon-192.png',
    'icons/icon-512.png',
  ]) {
    check(
      statSync(join(assets, file)).isFile(),
      'Missing PWA asset: ' + file,
    );
  }

  if (publish) {
    check(
      git(['status', '--porcelain']) === '',
      'Build changed the worktree. Review before publishing.',
    );
  }

  console.log('\nVerified preview target: ' + target);
  console.log('Generated config: ' + generated);
  console.log('Assets: ' + assets);

  console.log(
    publish
      ? 'Publishing isolated preview.'
      : 'Dry run only; nothing will be published.',
  );

  const env = { ...process.env };
  delete env.CLOUDFLARE_ENV;

  run(
    'pnpm',
    [
      'exec',
      'wrangler',
      'deploy',
      '--config',
      generated,
      '--name',
      target,
      ...(publish ? [] : ['--dry-run']),
    ],
    {
      cwd: app,
      env,
    },
  );

  console.log(
    publish
      ? 'Preview deployment completed.'
      : 'Preview dry run passed.',
  );
} catch (error) {
  console.error(
    'Preview deployment stopped: ' +
      (error instanceof Error
        ? error.message
        : String(error)),
  );

  process.exitCode = 1;
}