#!/usr/bin/env node
/**
 * Interactive first-time setup: dependencies, Playwright Chromium, config.json bootstrap,
 * and guided Playwright Codegen login into userDataDir (same folder the tests use).
 *
 * Codegen is spawned (not spawnSync) so the user can press Enter in this terminal to stop it.
 * Closing only the browser window often leaves Codegen running, which previously blocked setup.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { spawnSync, spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const examplePath = path.join(projectRoot, 'config.example.json');
const configPath = path.join(projectRoot, 'config.json');

function banner(title) {
  console.log('\n' + '═'.repeat(56));
  console.log(`  ${title}`);
  console.log('═'.repeat(56) + '\n');
}

function run(cmd, args, label) {
  banner(label);
  const result = spawnSync(cmd, args, {
    cwd: projectRoot,
    stdio: 'inherit',
    shell: true,
  });
  if (result.status !== 0) {
    console.error(`\nCommand failed: ${cmd} ${args.join(' ')}`);
    process.exit(result.status ?? 1);
  }
}

const playwrightPackagePath = path.join(
  projectRoot,
  'node_modules',
  '@playwright',
  'test',
  'package.json',
);

function assertPlaywrightPackageInstalled() {
  if (!fs.existsSync(playwrightPackagePath)) {
    console.error(
      '\n@playwright/test was not found after npm install.\n' +
        `Expected: ${playwrightPackagePath}\n` +
        'Fix any npm errors above, then run npm install in this folder and try setup again.\n',
    );
    process.exit(1);
  }
}

function copyConfigIfMissing() {
  if (fs.existsSync(configPath)) {
    console.log(`Using existing ${path.basename(configPath)}.`);
    return;
  }
  if (!fs.existsSync(examplePath)) {
    console.error(`Missing ${path.basename(examplePath)}. Cannot create config.`);
    process.exit(1);
  }
  fs.copyFileSync(examplePath, configPath);
  console.log(`Created ${path.basename(configPath)} from ${path.basename(examplePath)}.`);
  console.log('Edit it to set your message, resume path, search URL, and sentByMarker.\n');
}

function readUserDataDirFromConfig() {
  const raw = fs.readFileSync(configPath, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error('config.json is not valid JSON. Fix it and run setup again.');
    process.exit(1);
  }
  const rel = typeof parsed.userDataDir === 'string' ? parsed.userDataDir : 'linkedin-session';
  return path.isAbsolute(rel) ? rel : path.resolve(projectRoot, rel);
}

function codegenUrl() {
  const raw = fs.readFileSync(configPath, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.setupCodegenStartUrl === 'string' && parsed.setupCodegenStartUrl.trim()) {
      return parsed.setupCodegenStartUrl.trim();
    }
  } catch {
    /* fall through */
  }
  return 'https://www.linkedin.com/feed';
}

/**
 * @param {import('child_process').ChildProcess} child
 * @param {number} ms
 * @returns {Promise<boolean>} true if child exited
 */
function waitForExit(child, ms) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve(true);
      return;
    }
    const timer = setTimeout(() => resolve(false), ms);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

/**
 * @param {import('child_process').ChildProcess | null} child
 */
async function stopCodegen(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;

  child.kill('SIGTERM');
  const exited = await waitForExit(child, 10000);
  if (!exited && child.exitCode === null && child.signalCode === null) {
    try {
      child.kill('SIGKILL');
    } catch {
      /* ignore */
    }
    await waitForExit(child, 5000);
  }
}

/**
 * @param {import('readline/promises').Interface} rl
 * @param {string} userDataDirAbs
 * @param {string} startUrl
 */
async function runCodegenWithEnterToStop(rl, userDataDirAbs, startUrl) {
  const child = spawn(
    'npx',
    ['playwright', 'codegen', '--user-data-dir', userDataDirAbs, startUrl],
    { cwd: projectRoot, stdio: 'inherit', shell: true },
  );

  let cleanupSignals = () => {};

  const onAbort = async () => {
    await stopCodegen(child);
    cleanupSignals();
    process.exit(130);
  };

  const sigIntHandler = () => {
    void onAbort();
  };
  const sigTermHandler = () => {
    void onAbort();
  };

  process.once('SIGINT', sigIntHandler);
  process.once('SIGTERM', sigTermHandler);

  cleanupSignals = () => {
    process.off('SIGINT', sigIntHandler);
    process.off('SIGTERM', sigTermHandler);
  };

  child.once('error', (err) => {
    console.error('Failed to start Playwright Codegen:', err.message);
    cleanupSignals();
  });

  console.log('\nCodegen is running. Log in to LinkedIn in the browser window.');
  console.log(
    'When you are finished logging in, return to THIS terminal and press Enter to stop Codegen and continue.\n',
  );
  console.log(
    'Note: Closing only the browser window often does not stop Codegen — use Enter here to finish this step.\n',
  );

  await rl.question('Press Enter here after you are logged in... ');

  await stopCodegen(child);
  cleanupSignals();

  if (child.exitCode !== null && child.exitCode !== 0) {
    console.warn(
      `\nCodegen exited with code ${child.exitCode} (this is usually fine if setup stopped it).\n`,
    );
  }
}

async function main() {
  const rl = readline.createInterface({ input, output });

  banner('LinkedIn agent — interactive setup');
  console.log(
    'This script will:\n' +
      '  1) Run npm install (installs Node deps, including the @playwright/test package)\n' +
      '  2) Run playwright install chromium (downloads the Chromium browser for Playwright)\n' +
      '  3) Create config.json from the example if needed\n' +
      '  4) Launch Playwright Codegen with your userDataDir so you can log in to LinkedIn once\n' +
      '  5) That folder is reused when you run: npm test\n',
  );

  run(
    'npm',
    ['install'],
    'Step 1 — npm install (includes @playwright/test npm package)',
  );
  assertPlaywrightPackageInstalled();

  run(
    'npx',
    ['playwright', 'install', 'chromium'],
    'Step 2 — Install Playwright browsers (Chromium binary)',
  );

  banner('Step 3 — Configuration file');
  copyConfigIfMissing();
  await rl.question('Open config.json in your editor if you want, then press Enter to continue... ');

  const userDataDirAbs = readUserDataDirFromConfig();
  fs.mkdirSync(userDataDirAbs, { recursive: true });

  const startUrl = codegenUrl();
  banner('Step 4 — Log in to LinkedIn (Playwright Codegen)');
  console.log(
    'A browser window will open with the same profile folder your tests use:\n' +
      `  ${userDataDirAbs}\n\n` +
      'What to do:\n' +
      '  • Log in to LinkedIn (complete any verification if prompted).\n' +
      '  • When you are logged in, come back to this terminal and press Enter to stop Codegen.\n' +
      '    (Do not rely only on closing the browser — that often leaves Codegen running.)\n\n' +
      `Opening: ${startUrl}\n`,
  );

  await rl.question('Press Enter to launch Codegen now... ');

  await runCodegenWithEnterToStop(rl, userDataDirAbs, startUrl);

  banner('Step 5 — Done');
  try {
    const stats = fs.statSync(userDataDirAbs);
    if (!stats.isDirectory()) {
      console.warn('userDataDir path is not a directory. Check config.json.');
    }
  } catch {
    console.warn(`Could not read userDataDir: ${userDataDirAbs}`);
  }

  console.log(
    'Next steps:\n' +
      `  • Put your resume PDF where config "resumePath" points (project root relative path is fine).\n` +
      `  • Finish editing config.json (message, searchUrl, sentByMarker, peopleToSkip).\n` +
      `  • Run: npm test\n\n` +
      'Do not commit config.json or your session folder to public repos.\n',
  );

  await rl.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
