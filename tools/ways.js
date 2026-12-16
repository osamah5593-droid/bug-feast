// Rebuilds the boxes of every level in levels.json so that each level has an
// exact number of winning orders ("ways").
//
// A way = the order in which the player taps the boxes (each column keeps its
// own order, so a way is an interleaving of the 4 columns).
//
// Each colour has exactly ONE box holding all its pixels. Then the result never
// depends on timing: after any set of boxes is placed, the bugs eat exactly the
// pixels reachable from the picture's edge through placed colours. A slot frees
// when its colour is fully eaten. The player loses if, before all boxes are
// placed, every slot holds a colour that can no longer finish.
//
// Targets: levels 1-20 = 100 ways, 21-25 = 90, 26-30 = 80, ... down to 20.
//   node tools/ways.js            all levels
//   node tools/ways.js 5 18 40    only these
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'levels.json');

const WAYS = lv => (lv <= 20 ? 100 : Math.max(20, 90 - 10 * Math.floor((lv - 21) / 5)));
// how many random tappers should still win (only used to choose among exact matches)
const RATIO = lv => (lv <= 20 ? 0.99 : Math.max(0.2, 0.95 - 0.05 * Math.floor((lv - 21) / 5)));
const MAXC = 12;
const PAL = ['#ff4757','#ff9f1a','#ffd32a','#2ed573','#1fc8f5','#3b5bfd','#9c55f2','#ff5fb0','#a0612f','#ffffff','#2f3542','#00c2a0','#ffc8a2','#a8e6ff','#a4b0be','#1f8a45','#9b1d2a','#b8f03c','#1e2a78','#f5d98f','#d4b8ff','#ffc2dc','#5c3317','#b6f5d8'];
const RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));

const decode = (t, N) => { const g = new Int8Array(N * N); let i = 0; for (const m of t.matchAll(/([A-X])(\d*)/g)) { const n = m[2] ? +m[2] : 1; g.fill(m[1].charCodeAt(0) - 65, i, i + n); i += n } return g };
const encode = g => { let s = '', i = 0; while (i < g.length) { let j = i; while (j < g.length && g[j] == g[i]) j++; s += String.fromCharCode(65 + g[i]) + (j - i > 1 ? j - i : ''); i = j } return s };
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 };

function mergeColours(g) {
  for (;;) {
    const cnt = {}; for (const v of g) cnt[v] = (cnt[v] || 0) + 1;
    const cs = Object.keys(cnt).map(Number); if (cs.length <= MAXC) return;
    const r = cs.sort((a, b) => cnt[a] - cnt[b])[0];
    let best = -1, bd = 1e9;
    for (const c of cs) if (c != r) { const d = RGB[c].reduce((s, v, k) => s + (v - RGB[r][k]) ** 2, 0); if (d < bd) { bd = d; best = c } }
    for (let i = 0; i < g.length; i++) if (g[i] == r) g[i] = best;
  }
}

function solver(g, N) {
  const cols = [...new Set(g)].sort((a, b) => a - b), idx = {}; cols.forEach((c, i) => (idx[c] = i));
  const n = cols.length, cell = Int8Array.from(g, v => idx[v]), total = new Int32Array(n);
  for (const v of cell) total[v]++;
  const border = []; for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; if (!x || !y || x == N - 1 || y == N - 1) border.push(i) }
  const cache = new Map(), vis = new Map(), seen = new Uint32Array(N * N); let stamp = 0;
  // bitmask of placed colours that will finish once the board settles
  function done(mask) {
    let r = cache.get(mask); if (r !== undefined) return r;
    stamp++; const eaten = new Int32Array(n), q = [];
    for (const i of border) if (mask >> cell[i] & 1) { seen[i] = stamp; q.push(i) }
    for (let k = 0; k < q.length; k++) {
      const i = q[k]; eaten[cell[i]]++; const x = i % N;
      for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && seen[j] != stamp && (mask >> cell[j] & 1)) { seen[j] = stamp; q.push(j) }
    }
    r = 0; for (let c = 0; c < n; c++) if (mask >> c & 1 && eaten[c] == total[c]) r |= 1 << c;
    let v = 0; for (let i = 0; i < N * N; i++) { if (seen[i] == stamp) continue; const x = i % N;
      if (!x || x == N - 1 || i < N || i >= N * N - N || seen[i - 1] == stamp || seen[i + 1] == stamp || seen[i - N] == stamp || seen[i + N] == stamp) v |= 1 << cell[i] }
    vis.set(mask, v); cache.set(mask, r); return r;
  }
  const pop = m => { let k = 0; while (m) { m &= m - 1; k++ } return k };
  // number of winning interleavings of the columns with `slots` slots
  function ways(colsArr, slots) {
    const L = colsArr.map(c => c.length), pm = colsArr.map(c => { const a = [0]; for (const v of c) a.push(a[a.length - 1] | 1 << v); return a });
    const memo = new Map();
    const rec = (a, b, c, d) => {
      if (a == L[0] && b == L[1] && c == L[2] && d == L[3]) return 1;
      const key = ((a * 32 + b) * 32 + c) * 32 + d; let v = memo.get(key); if (v !== undefined) return v;
      const m = pm[0][a] | pm[1][b] | pm[2][c] | pm[3][d]; v = 0;
      if (pop(m & ~done(m)) < slots) {
        if (a < L[0]) v += rec(a + 1, b, c, d); if (b < L[1]) v += rec(a, b + 1, c, d);
        if (c < L[2]) v += rec(a, b, c + 1, d); if (d < L[3]) v += rec(a, b, c, d + 1);
      }
      memo.set(key, v); return v;
    };
    return rec(0, 0, 0, 0);
  }
  // win chance of a sensible player: taps a front box whose colour is showing (any if none is)
  function smart(colsArr, slots) {
    const L = colsArr.map(c => c.length), pm = colsArr.map(c => { const a = [0]; for (const v of c) a.push(a[a.length - 1] | 1 << v); return a });
    const memo = new Map();
    const rec = p => {
      if (p.every((v, k) => v == L[k])) return 1;
      const key = ((p[0] * 32 + p[1]) * 32 + p[2]) * 32 + p[3]; let v = memo.get(key); if (v !== undefined) return v;
      const m = pm[0][p[0]] | pm[1][p[1]] | pm[2][p[2]] | pm[3][p[3]], d = done(m); v = 0;
      if (pop(m & ~d) < slots) {
        const fr = [0, 1, 2, 3].filter(k => p[k] < L[k]), sv = vis.get(m);
        let good = fr.filter(k => sv >> colsArr[k][p[k]] & 1); if (!good.length) good = fr;
        for (const k of good) { const q = p.slice(); q[k]++; v += rec(q) } v /= good.length;
      }
      memo.set(key, v); return v;
    };
    return rec([0, 0, 0, 0]);
  }
  return { n, cols, total, ways, smart };
}
const fact = k => { let r = 1; for (let i = 2; i <= k; i++) r *= i; return r };
const multi = comp => fact(comp.reduce((a, b) => a + b, 0)) / comp.reduce((a, b) => a * fact(b), 1);

function solveLevel(L, lv) {
  const T = WAYS(lv), N = L.N, g = decode(L.g, N);
  mergeColours(g);
  const S = solver(g, N), n = S.n;
  // shape score: share of winning orders near RATIO(lv), all four columns used, columns of similar length
  const fit = (tot, comp) => 0.6 * Math.abs(Math.log((T / tot) / RATIO(lv))) + comp.filter(x => !x).length * 2 + 0.35 * Math.max(0, comp[0] - comp[3] - 2);
  // candidate shapes: column lengths (non-increasing, empty columns last) x slot count
  const shapes = [];
  for (let a = 1; a <= n; a++) for (let b = 0; b <= a; b++) for (let c = 0; c <= b; c++) { const d = n - a - b - c; if (d < 0 || d > c) continue;
    const comp = [a, b, c, d], tot = multi(comp); if (tot < T) continue;
    for (const s of [5, 4, 3]) {
      const sc = fit(tot, comp) + (lv <= 20 ? (5 - s) * 0.3 : 0);
      shapes.push({ comp, s, tot, sc });
    } }
  shapes.sort((p, q) => p.sc - q.sc);
  seed = lv * 7919 + 1 + (+process.env.SEED || 0);
  // try many shapes; among exact matches keep the one whose share of winning orders is closest to RATIO(lv)
  let best = null;
  const goal = RATIO(lv);
  for (const sh of shapes.slice(0, +process.env.SHAPES || 40)) {
    if (best && best.q < 0.02 && sh.sc >= best.f) break;
    const split = p => { const out = []; let k = 0; for (const len of sh.comp) { out.push(p.slice(k, k + len)); k += len } return out };
    for (let restart = 0; restart < (lv <= 20 ? 12 : 6); restart++) {
      let perm = [...Array(n).keys()];
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]] }
      let w = S.ways(split(perm), sh.s), err = Math.abs(w - T);
      for (let it = 0; it < 600 && err; it++) {
        const i = Math.floor(rnd() * n), j = Math.floor(rnd() * n); if (i == j) continue;
        [perm[i], perm[j]] = [perm[j], perm[i]];
        const w2 = S.ways(split(perm), sh.s), e2 = Math.abs(w2 - T);
        if (e2 <= err || rnd() < 0.05) { w = w2; err = e2 } else [perm[i], perm[j]] = [perm[j], perm[i]];
      }
      if (err) continue;
      // walk among exact arrangements toward the wanted share of sensible players who win
      let sm = S.smart(split(perm), sh.s), q = Math.abs(sm - goal);
      for (let it = 0; it < (lv <= 20 ? 1500 : 500) && q > 0.01; it++) {
        const i = Math.floor(rnd() * n), j = Math.floor(rnd() * n); if (i == j) continue;
        [perm[i], perm[j]] = [perm[j], perm[i]];
        if (S.ways(split(perm), sh.s) == T) { const s2 = S.smart(split(perm), sh.s), q2 = Math.abs(s2 - goal); if (q2 <= q) { sm = s2; q = q2; continue } }
        [perm[i], perm[j]] = [perm[j], perm[i]];
      }
      const score = q * 4 + sh.sc * 0.15;
      if (!best || score < best.score) best = { score, q, f: sh.sc, r: { ...L, g: encode(g), c: split(perm).map(col => col.map(k => [S.cols[k], S.total[k]])), s: sh.s, w: T, tot: sh.tot, sm: Math.round(sm * 100) } };
    }
  }
  if (best) return best.r;
  return null;
}

if (require.main === module) {
  const levels = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const only = process.argv.slice(2).map(Number);
  const fails = [];
  levels.forEach((L, i) => {
    const lv = i + 1; if (only.length && !only.includes(lv)) return;
    const t0 = Date.now(), r = solveLevel(L, lv);
    if (!r) { fails.push(lv); console.log(lv, 'FAILED', 'target', WAYS(lv)); return }
    delete r.r; levels[i] = r;
    console.log(lv, L.n, 'colours', r.c.flat().length, 'slots', r.s, 'cols', r.c.map(c => c.length).join(''), 'ways', r.w, '/', r.tot, 'smart', r.sm + '%', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  });
  fs.writeFileSync(FILE, JSON.stringify(levels));
  if (fails.length) console.log('FAILED', fails.join(','));
}
module.exports = { solveLevel, solver, decode, WAYS };
