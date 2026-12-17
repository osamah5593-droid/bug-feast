// Copies the game into www/ for the Android app (Capacitor webDir).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
for (const f of ['index.html', 'levels.json', 'icon-192.png', 'icon-512.png']) fs.copyFileSync(path.join(root, f), path.join(out, f));
for (const f of fs.readdirSync(path.join(root, 'fonts'))) if (!f.endsWith('.md')) fs.copyFileSync(path.join(root, 'fonts', f), path.join(out, 'fonts', f));
// the app has its own icon and no install prompt: drop the web-app manifest links
const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8').split('\n').filter(l => !/rel="(manifest|apple-touch-icon)"/.test(l)).join('\n');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('www ready:', fs.readdirSync(out).join(' '));
