// Game rules, shared by the level tools. index.html has the same code (keep them in step).
//
// A box eats pixels of its colour, any pixel of that colour that is showing
// (on the picture's edge or next to an eaten pixel). It always takes the showing
// pixel nearest the anthill (rank), so the result depends only on the order of taps,
// never on timing. Boxes in the slots take turns, one pixel each, until none can eat.
// A slot frees when its box has eaten all its pixels. Lose: every slot is full
// and none can eat.
// h (per level, levels.json `h`) shifts the point the bugs head for sideways, in half pixels
function rankOf(N, h = 0) { const NN = N * N, r = new Float64Array(NN); for (let i = 0; i < NN; i++) { const x = i % N, y = i / N | 0, dx = 2 * x - (N - 1) - h, dy = 2 * (N + 2) - 2 * y; r[i] = (dx * dx + dy * dy) * NN + i } return r }
function newState(g, N, rank, sc) {
  const NN = N * N, st = { eat: new Uint8Array(NN), inq: new Uint8Array(NN), hp: [], slots: Array(sc).fill(null) };
  for (let i = 0; i < NN; i++) { const x = i % N, y = i / N | 0; if (!x || !y || x == N - 1 || y == N - 1) hpush(st, g[i], i, rank) }
  return st;
}
function hpush(st, c, i, rank) { st.inq[i] = 1; const h = (st.hp[c] ??= []); h.push(i); let k = h.length - 1; while (k) { const p = (k - 1) >> 1; if (rank[h[p]] <= rank[i]) break; h[k] = h[p]; k = p } h[k] = i }
function hpop(h, rank) { const top = h[0], last = h.pop(); if (h.length) { let k = 0; const n = h.length; for (;;) { let a = 2 * k + 1; if (a >= n) break; if (a + 1 < n && rank[h[a + 1]] < rank[h[a]]) a++; if (rank[h[a]] >= rank[last]) break; h[k] = h[a]; k = a } h[k] = last } return top }
const canEat = (st, c) => !!(st.hp[c] && st.hp[c].length);
// let the boxes in the slots eat until none can; ev (optional) gets [slot, pixel] per bite
function settle(st, g, N, rank, ev) {
  const NN = N * N;
  for (let any = true; any;) {
    any = false;
    for (let si = 0; si < st.slots.length; si++) {
      const s = st.slots[si]; if (!s) continue; const h = st.hp[s.c]; if (!h || !h.length) continue;
      const p = hpop(h, rank); st.eat[p] = 1; if (st.zh) { st.h1 ^= st.zh[p]; st.h2 ^= st.zh[p + NN] } s.left--; any = true; if (ev) ev.push([si, p]);
      const x = p % N; for (const j of [x ? p - 1 : -1, x < N - 1 ? p + 1 : -1, p - N, p + N]) if (j >= 0 && j < NN && !st.inq[j]) hpush(st, g[j], j, rank);
      if (s.left <= 0) st.slots[si] = null;
    }
  }
}
const cloneState = st => ({ eat: st.eat.slice(), inq: st.inq.slice(), hp: st.hp.map(h => h && h.slice()), slots: st.slots.map(s => s && { ...s }), zh: st.zh, h1: st.h1, h2: st.h2 });
module.exports = { rankOf, newState, settle, canEat, cloneState };
