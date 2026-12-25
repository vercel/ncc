let optional = null;
try {
  optional = require('not-installed');
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err;
}

module.exports = optional;
