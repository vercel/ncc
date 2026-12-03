const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ncc = global.coverage ? require('../src/index') : require('../');

it('shares data files across asset builds without merging basename collisions', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ncc-asset-builds-'));
  const src = path.join(root, 'src');
  const entry = path.join(src, 'main.js');
  try {
    fs.mkdirSync(src);
    fs.writeFileSync(path.join(src, 'schema.prisma'), 'shared');
    for (const side of ['left', 'right']) {
      fs.mkdirSync(path.join(src, side));
      fs.writeFileSync(path.join(src, side, 'tag.txt'), side);
      fs.writeFileSync(path.join(src, side + '.js'), `
        const fs = require('fs'), path = require('path');
        const schema = path.join(__dirname, 'schema.prisma');
        const tag = path.join(__dirname, '${side}/tag.txt');
        console.log(fs.readFileSync(schema, 'utf8'), fs.readFileSync(tag, 'utf8'));
      `);
    }
    for (const [index, sides] of [['left', 'right'], ['right'], ['left', 'right']].entries()) {
      const parentReadsSchema = index === 2;
      const parent = parentReadsSchema
        ? "console.log(require('fs').readFileSync(require('path').join(__dirname, 'schema.prisma'), 'utf8'));\n"
        : '';
      fs.writeFileSync(entry, parent + sides.map(side =>
        `require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, '${side}.js')], { stdio: 'inherit' });`
      ).join('\n'));
      const { code, assets } = await ncc(entry, {
        assetBuilds: true, filterAssetBase: src, cache: path.join(root, 'cache'), quiet: true
      });
      expect(Object.keys(assets).filter(name => name.endsWith('.prisma'))).toHaveLength(1);
      expect(Object.keys(assets).filter(name => name.endsWith('.txt'))).toHaveLength(sides.length);
      const out = path.join(root, 'out' + index);
      fs.mkdirSync(out);
      fs.writeFileSync(path.join(out, 'index.js'), code);
      for (const [name, { source }] of Object.entries(assets))
        fs.writeFileSync(path.join(out, name), source);
      expect(execFileSync(process.execPath, [path.join(out, 'index.js')], { encoding: 'utf8' }).trim().split(/\r?\n/))
        .toEqual((parentReadsSchema ? ['shared'] : []).concat(sides.map(side => 'shared ' + side)));
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}, 30000);
