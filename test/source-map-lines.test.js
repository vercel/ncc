const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ncc = global.coverage ? require('../src/index') : require('../');

it('maps minified stack frames to the original source line after adding a preamble', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ncc-map-lines-'));
  try {
    for (const shebang of [false, true]) {
      const file = path.join(root, 'sample.js');
      fs.writeFileSync(file, (shebang ? '#!/usr/bin/env node\n' : '') +
        'function show() {\n  const trace = new Error();\n  console.log(trace.stack.split("\\n")[1]);\n}\nshow();\n');
      const frame = file => execFileSync(process.execPath, ['--enable-source-maps', file], { encoding: 'utf8' })
        .trim().replace(/:\d+\)$/, ')'); // ncc uses line-only source maps
      const original = frame(file);
      for (const sourceMapRegister of [false, true]) {
        const out = path.join(root, 'dist');
        const { code, map, assets } = await ncc(file, {
          cache: false, minify: true, sourceMap: true, sourceMapRegister, quiet: true,
          sourceMapBasePrefix: path.relative(out, process.cwd()).replace(/\\/g, '/') + '/'
        });
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, 'index.js'), code);
        for (const [name, { source }] of Object.entries(assets))
          fs.writeFileSync(path.join(out, name), source);
        expect(frame(path.join(out, 'index.js'))).toBe(original);
        expect(assets['index.js.map'].source).toBe(map);
      }
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}, 30000);
