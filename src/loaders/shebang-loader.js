const stripShebang = require("shebang-loader");

module.exports = function (source) {
  // Keep the original line numbers for the source map.
  if (this.sourceMap && typeof source === 'string')
    return source.replace(/^#![^\r\n]*/, '');
  return stripShebang.call(this, source);
};
