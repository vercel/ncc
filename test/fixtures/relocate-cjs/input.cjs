const fs = require('fs');
const path = require('path');

console.log(fs.readFileSync(path.join(__dirname, 'message.txt'), 'utf8').trim());
