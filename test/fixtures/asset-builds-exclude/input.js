const fs = require('fs');
const path = require('path');

const esm = fs.readFileSync(path.resolve(__dirname, 'client.esm.js'), 'utf8');
const script = fs.readFileSync(path.resolve(__dirname, 'client.js'), 'utf8');
const worker = path.resolve(__dirname, 'worker.js');
const obscureRequire = eval('(function (file) { return require(file); })');

module.exports = { esm, script, worker: obscureRequire(worker) };
