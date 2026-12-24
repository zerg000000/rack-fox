/* Run before every release: node stamp.js. Writes a fingerprint of the site's files into sw.js. */
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const sw = () => fs.readFileSync(at('sw.js'), 'utf8');
function fingerprint() {
  const files = JSON.parse(sw().match(/FILES = (\[.*?\])/s)[1].replace(/'/g, '"')).filter(f => f !== './'), h = require('crypto').createHash('sha256');
  for (const f of files) h.update(f).update(fs.readFileSync(at(f)));
  return h.update(sw().replace(/VERSION = '\w+'/, '')).digest('hex').slice(0, 10);
}
const stamped = () => sw().match(/VERSION = '(\w+)'/)[1];
module.exports = { fingerprint, stamped };
if (require.main === module) { const v = fingerprint(); fs.writeFileSync(at('sw.js'), sw().replace(/VERSION = '\w+'/, `VERSION = '${v}'`)); console.log('sw.js is now version', stamped()); }
