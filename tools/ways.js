// Rebuilds the boxes of every level in levels.json so that each level has an
// exact number of winning orders ("ways"), with many boxes and only 3 slots.
//
// A way = the order in which the player taps the boxes (each column keeps its
// own order, so a way is an interleaving of the 4 columns).
//
// Every box owns a fixed group of pixels of its colour (a layer, see cutBoxes)
// and eats only those.
// So after any set of boxes is placed, the eaten pixels are always the same:
// those reachable from the edge through pixels of placed boxes. Timing never
// matters, and every order has one fixed result. A slot frees when its box's
// pixels are all eaten; the player loses when the 3 slots hold boxes that can
// no longer finish while boxes are still waiting.
//
// Targets: levels 1-20 = 100 ways, 21-25 = 90, 26-30 = 80, ... down to 20.
// Among exact matches we keep the box order where a careful player (never makes a
// tap that loses at once, prefers boxes that can eat) wins about RATIO(lv) of the time.
//   node tools/ways.js            all levels
//   node tools/ways.js 5 18 40    only these
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'levels.json');

const SLOTS = 3;
const WAYS = lv => (lv <= 20 ? 100 : Math.max(20, 90 - 10 * Math.floor((lv - 21) / 5)));
const RATIO = lv => (lv <= 20 ? 0.99 : Math.max(0.2, 0.95 - 0.05 * Math.floor((lv - 21) / 5)));
const BOXES = lv => Math.round(16 + lv * 0.2); // 16 boxes at level 1, 36 at level 100

const decode = (t, N) => { const g = new Int8Array(N * N); let i = 0; for (const m of t.matchAll(/([A-X])(\d*)/g)) { const n = m[2] ? +m[2] : 1; g.fill(m[1].charCodeAt(0) - 65, i, i + n); i += n } return g };
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 };

// Boxes come from one reference play, outside-in: at each step take the colour
// with the biggest patch reachable right now (through its own colour from the
// eaten area) and make a box of the first `cap` pixels of it (nearest first).
// So big colours become several boxes of about the same size, and a colour can
// come back later (blue, red, blue). Small patches (rare colours) stay one small
// box. Played in this order every box finishes at once, so a solution exists;
// inner boxes depend on outer ones, which is what makes the order matter.
function cutBoxes(g, N, cap) {
  const NN = N * N, eaten = new Uint8Array(NN), owner = new Int16Array(NN).fill(-1), boxes = [];
  const isB = i => { const x = i % N, y = i / N | 0; return !x || !y || x == N - 1 || y == N - 1 };
  const nb = i => { const x = i % N; return [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N].filter(j => j >= 0 && j < NN) };
  let left = NN;
  while (left > 0) {
    const patch = {}, seen = new Uint8Array(NN);
    for (let i = 0; i < NN; i++) if (!eaten[i] && (isB(i) || nb(i).some(j => eaten[j])) && !seen[i]) { seen[i] = 1; (patch[g[i]] ??= []).push(i) }
    let bc = -1, bp = null;
    for (const c in patch) { // grow from all showing pixels of this colour, nearest first
      const q = patch[c];
      for (let k = 0; k < q.length; k++) for (const j of nb(q[k])) if (!eaten[j] && !seen[j] && g[j] == c) { seen[j] = 1; q.push(j) }
      if (!bp || q.length > bp.length) { bp = q; bc = +c }
    }
    const px = bp.length <= cap * 1.4 ? bp : bp.slice(0, cap), id = boxes.length;
    for (const i of px) { eaten[i] = 1; owner[i] = id } left -= px.length;
    boxes.push({ id, c: bc, n: px.length, px });
  }
  return { boxes, owner };
}
function makeBoxes(g, N, B) {
  let lo = 4, hi = N * N, best = null;
  while (lo <= hi) { const cap = (lo + hi) >> 1, r = cutBoxes(g, N, cap);
    if (!best || Math.abs(r.boxes.length - B) < Math.abs(best.boxes.length - B)) best = r;
    if (r.boxes.length > B) lo = cap + 1; else hi = cap - 1 }
  return best;
}

function solver(N, boxes, owner) {
  const NN = N * N, B = boxes.length;
  const isBorder = new Uint8Array(NN); for (let i = 0; i < NN; i++) { const x = i % N, y = i / N | 0; if (!x || !y || x == N - 1 || y == N - 1) isBorder[i] = 1 }
  const NB = Array.from({ length: NN }, (_, i) => { const x = i % N; return [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N].filter(j => j >= 0 && j < NN) });
  // place box b: eat everything now reachable from the edge through placed boxes
  function add(st, b) {
    st.placed[b] = 1; const q = [];
    for (const i of boxes[b].px) if (!st.eaten[i] && (isBorder[i] || NB[i].some(j => st.eaten[j]))) { st.eaten[i] = 1; q.push(i) }
    for (let k = 0; k < q.length; k++) { const i = q[k]; st.cnt[owner[i]]++; for (const j of NB[i]) if (!st.eaten[j] && st.placed[owner[j]]) { st.eaten[j] = 1; q.push(j) } }
  }
  const clone = st => ({ eaten: st.eaten.slice(), cnt: st.cnt.slice(), placed: st.placed.slice() });
  const canEat = (st, b) => boxes[b].px.some(i => !st.eaten[i] && (isBorder[i] || NB[i].some(j => st.eaten[j])));
  // walk all orders: 'ways' counts winners, 'smart' gives a sensible player's win chance
  function run(cols, mode) {
    const L = cols.map(c => c.length), memo = new Map();
    const rec = (p, st, used) => {
      if (used == B) return 1;
      const key = ((p[0] * 64 + p[1]) * 64 + p[2]) * 64 + p[3]; let v = memo.get(key); if (v !== undefined) return v;
      let occ = 0; for (let b = 0; b < B; b++) if (st.placed[b] && st.cnt[b] < boxes[b].n) occ++;
      v = 0;
      if (occ < SLOTS) {
        let fr = [0, 1, 2, 3].filter(k => p[k] < L[k]);
        const next = fr.map(k => { const s2 = clone(st); add(s2, cols[k][p[k]]); const q = p.slice(); q[k]++; return { k, s2, q } });
        let opts = next;
        if (mode == 'smart') { // careful player: never a tap that loses at once; prefer boxes that can eat
          const occ2 = o => { let n = 0; for (let b = 0; b < B; b++) if (o.s2.placed[b] && o.s2.cnt[b] < boxes[b].n) n++; return n };
          const safe = next.filter(o => used + 1 == B || occ2(o) < SLOTS); if (safe.length) opts = safe;
          const eat = opts.filter(o => canEat(st, cols[o.k][p[o.k]])); if (eat.length) opts = eat;
        }
        for (const o of opts) v += rec(o.q, o.s2, used + 1);
        fr = opts;
        if (mode == 'smart') v /= fr.length;
      }
      memo.set(key, v); return v;
    };
    return rec([0, 0, 0, 0], { eaten: new Uint8Array(NN), cnt: new Int32Array(B), placed: new Uint8Array(B) }, 0);
  }
  return { ways: c => run(c, 'ways'), smart: c => run(c, 'smart') };
}

// an arrangement = the 4 columns of box ids. Start: the reference order cut into
// 4 stages (stage 1 = first column). Moves: swap neighbours, or move a box to
// the top of / anywhere in another column.
function startArrangement(B) { const cols = [[], [], [], []]; for (let i = 0; i < B; i++) cols[Math.min(3, Math.floor(i / B * 4))].push(i); return cols }
function mutate(cols, B) {
  const c = cols.map(x => x.slice()), r = rnd();
  if (r < 0.5) { const k = Math.floor(rnd() * 4); if (c[k].length < 2) return c; const i = Math.floor(rnd() * (c[k].length - 1)); [c[k][i], c[k][i + 1]] = [c[k][i + 1], c[k][i]]; return c }
  const a = Math.floor(rnd() * 4); if (c[a].length <= Math.max(2, Math.floor(B / 6))) return c;
  const [id] = c[a].splice(Math.floor(rnd() * c[a].length), 1), b = Math.floor(rnd() * 4);
  c[b].splice(r < 0.75 ? 0 : Math.floor(rnd() * (c[b].length + 1)), 0, id); return c;
}

function solveLevel(L, lv, budget = 1, fewer = 0) {
  const T = WAYS(lv), N = L.N, g = decode(L.g, N);
  seed = lv * 7919 + 1 + (+process.env.SEED || 0);
  const M = makeBoxes(g, N, BOXES(lv) - fewer), S = solver(N, M.boxes, M.owner), goal = RATIO(lv), B = M.boxes.length;
  let best = null;
  const t0 = Date.now(), limit = 60000 * budget, time = () => Date.now() - t0 < limit;
  const spread = cols => { const l = cols.map(c => c.length); return (Math.max(...l) - Math.min(...l)) / B };
  const cost = (w, sm, cols) => 3 * Math.abs(Math.log((w + 1) / (T + 1))) + Math.abs(sm - goal) + spread(cols);
  for (let restart = 0; time() && !(best && best.q < 0.04); restart++) {
    let cols = startArrangement(B), w = S.ways(cols), sm = S.smart(cols), e = cost(w, sm, cols);
    for (let it = 0; it < 20000 && time(); it++) {
      const c2 = mutate(cols, B), w2 = S.ways(c2), s2 = S.smart(c2), e2 = cost(w2, s2, c2);
      if (e2 <= e || rnd() < 0.02) { cols = c2; w = w2; sm = s2; e = e2 }
      if (w == T) break;
    }
    if (w != T) continue;
    // walk among exact arrangements toward the wanted win share and even columns
    let q = Math.abs(sm - goal) + spread(cols) * 0.5;
    for (let it = 0; it < 4000 && q > 0.04 && time(); it++) {
      const c2 = mutate(cols, B); if (S.ways(c2) != T) continue;
      const s2 = S.smart(c2), q2 = Math.abs(s2 - goal) + spread(c2) * 0.5; if (q2 <= q) { cols = c2; sm = s2; q = q2 }
    }
    if (!best || q < best.q) best = { q, cols, sm };
  }
  if (!best) return null;
  const c = best.cols.map(col => col.map(id => [M.boxes[id].c, M.boxes[id].n, id]));
  let o = '', i = 0; const own = M.owner; while (i < own.length) { let j = i; while (j < own.length && own[j] == own[i]) j++; o += String.fromCharCode(192 + own[i]) + (j - i > 1 ? j - i : ''); i = j }
  const out = { ...L, c, o, s: SLOTS, w: T, sm: Math.round(best.sm * 100) };
  delete out.tot; return out;
}

if (require.main === module) {
  const levels = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const only = process.argv.slice(2).map(Number);
  const fails = [];
  levels.forEach((L, i) => {
    const lv = i + 1; if (only.length && !only.includes(lv)) return;
    const t0 = Date.now();
    let r = null; // if the exact count isn't found in time, try again with a few boxes less
    for (const fewer of (process.env.FEWER || "0,3,6").split(",").map(Number)) { r = solveLevel(L, lv, +process.env.BUDGET || 1, fewer); if (r) break }
    if (!r) { fails.push(lv); console.log(lv, 'FAILED', 'target', WAYS(lv)); return }
    levels[i] = r;
    if (process.env.OUT) { fs.writeFileSync(path.join(process.env.OUT, lv + '.json'), JSON.stringify(r)); console.log(lv, 'ok', r.sm + '%', ((Date.now() - t0) / 1000).toFixed(0) + 's'); return }
    console.log(lv, L.n, 'boxes', r.c.flat().length, 'cols', r.c.map(c => c.length).join('-'), 'ways', r.w, 'smart', r.sm + '%', ((Date.now() - t0) / 1000).toFixed(1) + 's');
    fs.writeFileSync(FILE, JSON.stringify(levels));
  });
  if (fails.length) console.log('FAILED', fails.join(','));
}
module.exports = { solveLevel, solver, makeBoxes, decode, WAYS };
