// Rebuilds the boxes of every level in levels.json so that each level has an
// exact number of winning orders ("ways"), with many boxes and only 3 slots.
//
// A way = the order in which the player taps the boxes (each column keeps its
// own order, so a way is an interleaving of the 4 columns).
//
// Rules are in core.js: a box eats any showing pixel of its colour (nearest the
// anthill first), the slots take turns, and the result of a tap is fixed, never
// timing. The player loses when the 3 slots are full and none can eat.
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
const TEMP = +process.env.TEMP || 0.3; // search temperature (accepting worse moves)
const CAP = +process.env.CAP || 15000, HUGE = 1e18, TOO_MANY = new Error('too many states');
const WAYS = lv => (lv <= 20 ? 100 : Math.max(20, 90 - 10 * Math.floor((lv - 21) / 5)));
const RATIO = lv => (lv <= 20 ? 0.99 : Math.max(0.2, 0.95 - 0.05 * Math.floor((lv - 21) / 5)));
const BOXES = lv => Math.round(16 + lv * 0.2); // 16 boxes at level 1, 36 at level 100

const { rankOf, newState, settle, canEat, cloneState } = require('./core');
const decode = (t, N) => { const g = new Int8Array(N * N); let i = 0; for (const m of t.matchAll(/([A-X])(\d*)/g)) { const n = m[2] ? +m[2] : 1; g.fill(m[1].charCodeAt(0) - 65, i, i + n); i += n } return g };
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 };

// Boxes: each colour is split into boxes of about `cap` pixels (as even as
// possible), so big colours come back as several boxes (blue, red, blue) and
// rare colours are one small box. makeBoxes finds the cap that gives B boxes.
function cutBoxes(g, N, cap) {
  const cnt = []; for (const v of g) cnt[v] = (cnt[v] || 0) + 1;
  const boxes = [];
  cnt.forEach((n, c) => { if (!n) return; const k = Math.ceil(n / cap); for (let j = 0; j < k; j++) boxes.push({ c, n: Math.floor(n / k) + (j < n % k ? 1 : 0) }) });
  return { boxes };
}
function makeBoxes(g, N, B) {
  let lo = 2, hi = N * N, best = null;
  while (lo <= hi) { const cap = (lo + hi) >> 1, r = cutBoxes(g, N, cap);
    if (!best || Math.abs(r.boxes.length - B) < Math.abs(best.boxes.length - B)) best = r;
    if (r.boxes.length > B) lo = cap + 1; else hi = cap - 1 }
  return best;
}

// counts winning orders exactly: walk all interleavings of the 4 columns,
// merging orders that reach the same state (eaten pixels + slots).
function solver(N, boxes, g, h = 0) {
  const rank = rankOf(N, h), NN = N * N, zh = new Int32Array(2 * NN); for (let i = 0; i < 2 * NN; i++) zh[i] = (rnd() * 4294967296) | 0;
  const hash = a => { let h1 = 2166136261, h2 = 5381; for (let i = 0; i < a.length; i++) if (a[i]) { h1 = Math.imul(h1 ^ i, 16777619); h2 = (h2 * 33 + i) | 0 } return h1 + ':' + h2 };
  const full = st => st.slots.every(s => s);
  function place(st, b) { const s2 = cloneState(st), k = s2.slots.indexOf(null); s2.slots[k] = { c: boxes[b].c, left: boxes[b].n }; settle(s2, g, N, rank); return s2 }
  function run(cols, mode, cap) {
    const L = cols.map(c => c.length), B = L.reduce((a, b) => a + b), memo = new Map();
    const rec = (p, st, used) => {
      if (used == B) return st.slots.every(s => !s) ? 1 : 0;
      const key = p.join(',') + '|' + st.slots.map(s => s ? s.c + ':' + s.left : '').join(',') + '|' + st.h1 + ':' + st.h2;
      let v = memo.get(key); if (v !== undefined) return v;
      if (cap && memo.size > cap) throw TOO_MANY;
      v = 0;
      if (!full(st)) {
        const next = [0, 1, 2, 3].filter(k => p[k] < L[k]).map(k => { const q = p.slice(); q[k]++; return { k, s2: place(st, cols[k][p[k]]), q } });
        let opts = next;
        if (mode == 'smart') { // careful player: never a tap that loses at once; prefer boxes that can eat
          const safe = next.filter(o => used + 1 == B || !full(o.s2)); if (safe.length) opts = safe;
          const eat = opts.filter(o => canEat(st, boxes[cols[o.k][p[o.k]]].c)); if (eat.length) opts = eat;
        }
        for (const o of opts) v += rec(o.q, o.s2, used + 1);
        if (mode == 'smart') v /= opts.length;
      }
      memo.set(key, v); return v;
    };
    const st0 = newState(g, N, rank, SLOTS); st0.zh = zh; st0.h1 = 0; st0.h2 = 0; const r = rec([0, 0, 0, 0], st0, 0); run.states = memo.size; return r;
  }
  // too many to count: estimate from random plays (share of wins x number of orders)
  const lf = n => { let r = 0; for (let k = 2; k <= n; k++) r += Math.log(k); return r };
  // Knuth's estimator: walk down the tree of taps that don't lose at once,
  // weight = product of the choices met; the mean over walks estimates the count
  function estimate(cols, n = 40) {
    const L = cols.map(c => c.length), B = L.reduce((a, b) => a + b); let sum = 0;
    for (let t = 0; t < n; t++) {
      let st = newState(g, N, rank, SLOTS); const p = [0, 0, 0, 0]; let wt = 1;
      for (let u = 0; u < B; u++) {
        const opts = [];
        for (let k = 0; k < 4; k++) if (p[k] < L[k]) { const s2 = cloneState(st), b = boxes[cols[k][p[k]]]; s2.slots[s2.slots.indexOf(null)] = { c: b.c, left: b.n }; settle(s2, g, N, rank);
          if (u + 1 == B ? s2.slots.every(s => !s) : !s2.slots.every(s => s)) opts.push({ k, s2 }) }
        if (!opts.length) { wt = 0; break }
        wt *= opts.length; const o = opts[Math.floor(rnd() * opts.length)]; p[o.k]++; st = o.s2;
      }
      sum += wt;
    }
    return Math.max(CAP, sum / n);
  }
  // ways with a cap on the work: arrangements with a huge count come back as an estimate
  const capped = (c, cap = CAP) => { try { return run(c, 'ways', cap) } catch (e) { if (e === TOO_MANY) return HUGE + estimate(c); throw e } };
  return { capped, ways: c => capped(c), exact: c => run(c, 'ways'), smart: c => run(c, 'smart'), run };
}

// reference play: a careful greedy player (box whose colour shows the most
// pixels). Gives the start order for the search.
function refOrder(N, boxes, g) {
  const rank = rankOf(N); let st = newState(g, N, rank, SLOTS); const left = boxes.map((_, i) => i), out = [];
  while (left.length) {
    let bi = -1, bs = -1, bst = null;
    for (let j = 0; j < left.length; j++) { const b = left[j]; if (!canEat(st, boxes[b].c)) continue; const s2 = cloneState(st), k = s2.slots.indexOf(null); s2.slots[k] = { c: boxes[b].c, left: boxes[b].n }; settle(s2, g, N, rank);
      const score = (s2.slots.every(s => s) ? -1e9 : 0) + st.hp[boxes[b].c].length - boxes[b].n * 0.01; if (score > bs) { bs = score; bi = j; bst = s2 } }
    if (bi < 0) { bi = 0; const s2 = cloneState(st), k = s2.slots.indexOf(null); if (k < 0) break; s2.slots[k] = { c: boxes[left[0]].c, left: boxes[left[0]].n }; settle(s2, g, N, rank); bst = s2 }
    out.push(left[bi]); left.splice(bi, 1); st = bst;
  }
  return out;
}

// an arrangement = the 4 columns of box ids. Start: the reference order cut into
// 4 stages (stage 1 = first column). Moves: swap neighbours, or move a box to
// the top of / anywhere in another column.
function startArrangement(B, S) {
  const m = Math.max(2, Math.floor(B / 6)), shapes = [];
  { const c = [[], [], [], []]; for (let i = 0; i < B; i++) c[Math.min(3, Math.floor(i / B * 4))].push(i); shapes.push(c) }
  { const c = [[], [], [], []]; let i = 0; while (i < B - 3 * m) c[0].push(i++); for (let k = 1; k < 4; k++) for (let j = 0; j < m; j++) c[k].push(i++); shapes.push(c) }
  { const c = [[], [], [], []]; let i = 0; for (let k = 1; k < 4; k++) for (let j = 0; j < m; j++) c[k].push(i++); while (i < B) c[0].push(i++); shapes.push(c) }
  if (!S) return shapes[0];
  let best = shapes[0], bw = Infinity;
  for (const c of shapes) { let w = S.capped(c); if (w >= HUGE) w -= HUGE; if (w && w < bw) { bw = w; best = c } }
  return best;
}
function mutate(cols, B) {
  const c = cols.map(x => x.slice()), r = rnd();
  if (r < 0.5) { const k = Math.floor(rnd() * 4); if (c[k].length < 2) return c; const i = Math.floor(rnd() * (c[k].length - 1)); [c[k][i], c[k][i + 1]] = [c[k][i + 1], c[k][i]]; return c }
  const a = Math.floor(rnd() * 4); if (c[a].length <= Math.max(2, Math.floor(B / 6))) return c;
  const [id] = c[a].splice(Math.floor(rnd() * c[a].length), 1), b = Math.floor(rnd() * 4);
  c[b].splice(r < 0.75 ? 0 : Math.floor(rnd() * (c[b].length + 1)), 0, id); return c;
}

function neighbours(cols, B) {
  const out = [], minL = Math.max(2, Math.floor(B / 6));
  for (let k = 0; k < 4; k++) for (let i = 0; i + 1 < cols[k].length; i++) { const c = cols.map(x => x.slice()); [c[k][i], c[k][i + 1]] = [c[k][i + 1], c[k][i]]; out.push(c) }
  for (let a = 0; a < 4; a++) if (cols[a].length > minL) for (let i = 0; i < cols[a].length; i++) for (let b = 0; b < 4; b++) if (b != a) for (let j = 0; j <= cols[b].length; j++) {
    const c = cols.map(x => x.slice()); const [id] = c[a].splice(i, 1); c[b].splice(j, 0, id); out.push(c) }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out;
}
function solveLevel(L, lv, budget = 1, fewer = 0) {
  const T = WAYS(lv), N = L.N, g = decode(L.g, N);
  seed = lv * 7919 + 1 + (+process.env.SEED || 0);
  const M0 = makeBoxes(g, N, BOXES(lv) - fewer), M = { boxes: refOrder(N, M0.boxes, g).map(b => M0.boxes[b]) }, goal = RATIO(lv), B = M.boxes.length;
  let S = solver(N, M.boxes, g), H = 0, best = null, near = null;
  const t0 = Date.now(), limit = 60000 * budget, time = () => Date.now() - t0 < limit;
  const spread = cols => { const l = cols.map(c => c.length); return (Math.max(...l) - Math.min(...l)) / B };
  const cost = (w, sm, cols) => (w == 0 ? 60 : 0) + 3 * Math.abs(Math.log(((w >= HUGE ? w - HUGE : w) + 1) / (T + 1))) + Math.abs(sm - goal) + spread(cols);
  for (let restart = 0; time() && !best; restart++) {
    // first get the count right (ways only, never 0), then tune the rest
    // restarts: kick the closest arrangement so far with a few random moves
    let cols = startArrangement(B, S);
    if (near) { cols = near.cols; for (let k = 0; k < 3 + (restart * 3) % 20; k++) cols = mutate(cols, B) }
    let w = S.ways(cols), sm = 0, e = cost(w, 0.5, cols), stale = 0;
    let itA = 0; for (let it = 0; time() && w != T && stale < 400; it++) { itA = it; if (process.env.DBG && it % 100 == 0) console.log('A', it, w, stale, ((Date.now() - t0) / 1000).toFixed(0) + 's');
      const c2 = mutate(cols, B), w2 = S.capped(c2, w >= HUGE ? 2000 : w < T * 1000 ? 3000 : CAP); if (!w2) { stale++; continue }
      const e2 = cost(w2, 0.5, c2);
      if (e2 < e) stale = 0; else stale++;
      if (e2 <= e || rnd() < Math.exp(-(e2 - e) / TEMP)) { cols = c2; w = w2; e = e2 }
      if (!near || e < near.e) near = { cols, e };
    }
    const pool = [];
    // close but not exact: wander among arrangements with a count near the target
    if (w != T && near && near.e < 3 * Math.log(4.5) + 1 && time()) {
      let c = near.cols; const hist = {}; pool.push(c);
      for (let it = 0; it < 300000 && Date.now() - t0 < limit * 0.5 && it < 3000; it++) {
        const c2 = mutate(c, B), w2 = S.capped(c2, 1500);
        if (w2 == T) { cols = c2; w = T; break }
        if (w2 >= T / 4 && w2 <= T * 4) { c = c2; if (pool.length < 12 && w2 != pool[pool.length - 1].w) { c2.w = w2; pool.push(c2) } }
        if (process.env.DBG) (hist[w2 >= HUGE ? 'H' : w2] = (hist[w2 >= HUGE ? 'H' : w2] || 0) + 1);
      }
      if (process.env.DBG) console.log('walk', JSON.stringify(Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 25)));
    }
    // still not exact: shift where the bugs head (h) for the closest arrangements
    if (w != T && pool.length && time()) {
      if (process.env.DBG) console.log('h-phase pool', pool.length, pool.map(c => c.w).join(','), ((Date.now() - t0) / 1000).toFixed(0) + 's');
      const hs = []; for (let h = -N; h <= N; h++) if (h) hs.push(h);
      for (const h of hs.sort(() => rnd() - 0.5)) { const S2 = solver(N, M.boxes, g, h);
        for (const c of pool) { if (S2.capped(c, 3000) == T) { S = S2; H = h; cols = c; w = T; break } }
        if (w == T || !time()) break }
    }
    // close but not exact: try every single move around the closest ones (beam)
    if (w != T && near && time()) {
      let beam = [near.cols]; const seen = new Set();
      for (let d = 0; d < 1 && w != T && time(); d++) {
        const cand = [];
        for (const b of beam) for (const c2 of neighbours(b, B)) { const k = c2.map(c => c.join(',')).join('|'); if (seen.has(k)) continue; seen.add(k);
          const w2 = S.ways(c2); if (!w2) continue; if (w2 == T) { cols = c2; w = T; break } cand.push({ c2, e: cost(w2, 0.5, c2) }); if (!time()) break }
        if (w == T) break;
        cand.sort((a, b) => a.e - b.e); beam = cand.slice(0, 4).map(x => x.c2);
        if (cand.length && cand[0].e < near.e) near = { cols: cand[0].c2, e: cand[0].e };
      }
    }
    // still not exact: move a few pixels between two boxes of the same colour
    // (sizes stay within 60%-140% of their average), a finer knob than the order
    if (w != T && near && time()) {
      cols = near.cols; let e0 = near.e;
      const bx = M.boxes, pairs = [];
      for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) if (i != j && bx[i].c == bx[j].c) pairs.push([i, j]);
      for (let round = 0; round < 3 && w != T && time(); round++) for (const [i, j] of pairs) {
        const avg = (bx[i].n + bx[j].n) / 2;
        for (const d of [1, 2, 3, 5, 8, 13]) {
          if (bx[i].n + d > avg * 1.4 || bx[j].n - d < Math.max(1, avg * 0.6)) break;
          bx[i].n += d; bx[j].n -= d; const w2 = S.ways(cols);
          if (w2 == T) { w = T; break }
          const e2 = w2 ? cost(w2, 0.5, cols) : 99; if (e2 < e0) { e0 = e2; near = { cols, e: e2 }; break }
          bx[i].n -= d; bx[j].n += d;
        }
        if (w == T || !time()) break;
      }
    }
    if (w == T) sm = S.smart(cols);
    if (process.env.DBG) console.log("restart", restart, "w", w, "sm", sm.toFixed(2), "e", e.toFixed(2));
    if (w != T) continue;
    // walk among exact arrangements toward the wanted win share and even columns
    let q = Math.abs(sm - goal) + spread(cols) * 0.5;
    for (let it = 0; it < 4000 && q > 0.04 && time(); it++) {
      const c2 = mutate(cols, B); if (S.ways(c2) != T) continue;
      const s2 = S.smart(c2), q2 = Math.abs(s2 - goal) + spread(c2) * 0.5; if (q2 <= q) { cols = c2; sm = s2; q = q2 }
    }
    if (!best || q < best.q) best = { q, cols, sm, H };
  }
  if (!best) return null;
  const c = best.cols.map(col => col.map(id => [M.boxes[id].c, M.boxes[id].n]));
  const out = { ...L, c, s: SLOTS, w: T, sm: Math.round(best.sm * 100) }; if (best.H) out.h = best.H; else delete out.h;
  delete out.tot; delete out.o; return out;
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
module.exports = { solveLevel, solver, makeBoxes, refOrder, decode, WAYS };
