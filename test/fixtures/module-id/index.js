const assert = require('assert');
const child = require('./child');
assert.strictEqual(module.id.startsWith('node:'), false);
assert.strictEqual(child.id.startsWith('node:'), false);
assert.notStrictEqual(module.id, child.id);
assert.strictEqual(require('./child'), child);
