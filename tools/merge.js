// merge OUT/<lv>.json files (from `OUT=dir node tools/ways.js <lv>`) into levels.json
// usage: node tools/merge.js <dir>
const fs = require('fs'), path = require('path');
const F = path.join(__dirname, '..', 'levels.json'), L = JSON.parse(fs.readFileSync(F, 'utf8')), names = require('./names-en.json');
const O = process.argv[2]; let n = 0; const miss = [];
for (let lv = 1; lv <= L.length; lv++) {
  const f = `${O}/${lv}.json`; if (!fs.existsSync(f)) { miss.push(lv); continue }
  const r = JSON.parse(fs.readFileSync(f, 'utf8')); r.e = names[r.n] || r.n; L[lv - 1] = r; n++;
}
fs.writeFileSync(F, JSON.stringify(L)); console.log('merged', n, 'missing', miss.join(','));
