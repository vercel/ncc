const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ncc = global.coverage ? require('../src/index') : require('../');
const cli = path.join(__dirname, global.coverage ? '../src/cli.js' : '../dist/ncc/cli.js');
const fixture = path.join(__dirname, 'fixtures/asset-builds-exclude');
const entry = path.join(fixture, 'input.js');
const options = { cache: false, quiet: true };

jest.setTimeout(20000);

const original = name => fs.readFileSync(path.join(fixture, name), 'utf8');

function expectOutput(dir) {
  const result = JSON.parse(execFileSync(process.execPath, [
    '-e', 'console.log(JSON.stringify(require("./index.js")))',
  ], { cwd: dir, encoding: 'utf8' }));
  expect(result.esm).toBe(original('client.esm.js'));
  expect(result.script).toBe(original('client.js'));
  expect(result.worker).toBe(123);
}

it('preserves selected raw JS assets while building other JS assets', async () => {
  const { code, assets } = await ncc(entry, {
    ...options,
    assetBuilds: true,
    assetBuildsExclude: ['**/*.esm.js', '**/client.js'],
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ncc-assets-'));
  try {
    fs.writeFileSync(path.join(dir, 'index.js'), code);
    for (const [asset, { source }] of Object.entries(assets)) {
      const target = path.join(dir, asset);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, source);
    }
    expectOutput(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

it('keeps the default recursive build error for unmatched assets', async () => {
  await expect(ncc(entry, {
    ...options,
    assetBuilds: true,
    assetBuildsExclude: ['**/other.js'],
  })).rejects.toThrow("'import' and 'export' may appear only with 'sourceType: module'");
});

it('does not enable recursive builds by specifying exclusions alone', async () => {
  const { assets } = await ncc(entry, {
    ...options,
    assetBuildsExclude: ['**/*.esm.js'],
  });
  expect(assets['worker.js'].source.toString()).toBe(original('worker.js'));
  expect(assets['client.esm.js'].source.toString()).toBe(original('client.esm.js'));
});

it('accepts repeated exclusion patterns in the CLI', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ncc-assets-'));
  try {
    execFileSync(process.execPath, [
      cli, 'build', entry, '--no-cache', '--quiet', '--asset-builds',
      '--asset-builds-exclude', '**/*.esm.js',
      '--asset-builds-exclude', '**/client.js', '-o', dir,
    ]);
    expectOutput(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
