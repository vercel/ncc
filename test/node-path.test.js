const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const cli = require.resolve(global.coverage ? '../src/cli' : '../dist/ncc/cli');

it('bundles CommonJS imports from NODE_PATH after node_modules and respects changes with cache', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ncc-node-path-'));
  try {
    const source = path.join(temp, 'source');
    fs.mkdirSync(source);
    const entry = path.join(source, 'input.js');
    fs.writeFileSync(entry, "console.log(require('fallback'), require('nearby'));");
    for (const dir of ['first', 'second', 'node_modules'])
      fs.mkdirSync(path.join(source, dir));
    fs.writeFileSync(path.join(source, 'node_modules/nearby.js'), "module.exports = 'local';");
    for (const dir of ['first', 'second']) {
      fs.writeFileSync(path.join(source, dir, 'fallback.js'), `module.exports = '${dir}';`);
      fs.writeFileSync(path.join(source, dir, 'nearby.js'), "module.exports = 'not local';");
    }
    const output = path.join(temp, 'output');
    for (const dirs of [['first', 'second'], ['second', 'first']]) {
      execFileSync(process.execPath, [cli, 'build', entry, '-o', output], {
        cwd: source, env: { ...process.env, XDG_CACHE_HOME: temp, NODE_PATH: dirs.join(path.delimiter) }
      });
      const env = { ...process.env };
      delete env.NODE_PATH;
      expect(execFileSync(process.execPath, [path.join(output, 'index.js')], { env, encoding: 'utf8' }).trim()).toBe(`${dirs[0]} local`);
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}, 20000);
