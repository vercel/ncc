const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const cli = require.resolve(global.coverage ? '../src/cli' : '../dist/ncc/cli');

// ncc does not read or write runtime V8 caches on Windows.
(process.platform === 'win32' ? it.skip : it)('replaces rejected V8 data but leaves accepted data untouched', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ncc-v8-cache-'));
  try {
    const entry = path.join(temp, 'input.js');
    const out = path.join(temp, 'out');
    fs.writeFileSync(entry, "console.log('ran cached bundle');");
    execFileSync(process.execPath, [cli, 'build', entry, '-C', '--v8-cache', '-o', out]);
    const file = path.join(out, 'index.js');
    const cache = file + '.cache';
    const run = () => expect(execFileSync(process.execPath, [file], { encoding: 'utf8' }).trim()).toBe('ran cached bundle');
    const rejected = Buffer.alloc(128);
    fs.writeFileSync(cache, rejected);
    run();
    expect(fs.readFileSync(cache).equals(rejected)).toBe(false);
    fs.utimesSync(cache, 1, 1);
    const before = fs.statSync(cache).mtimeMs;
    run();
    expect(fs.statSync(cache).mtimeMs).toBe(before);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
