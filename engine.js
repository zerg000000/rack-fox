/* Tile rummy rules, exact solver, and the explainer that turns a solution into human steps.
   Plain script: works from file://, on a server, and through require() in Node. */
(function (root) {
'use strict';

/* ---------- Tiles ----------
   id 0..103 : colour = id/26, number = id%13+1 (two copies of each)
   id 104,105: jokers */
const COLORS = ['red', 'blue', 'orange', 'black'];
const isJ = id => id >= 104;
const col = id => (id / 26) | 0;
const num = id => id % 13 + 1;
const kind = id => isJ(id) ? 'J' : col(id) * 13 + num(id);
const points = id => isJ(id) ? 30 : num(id);
const name = id => isJ(id) ? 'joker' : COLORS[col(id)] + ' ' + num(id);
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const tok = ids => ids.map(i => `[[${i}]]`).join(' ');       // UI replaces [[id]] with a small tile
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- Is this a legal set? Returns display order and joker values ---------- */
function layout(ids) {
  const bad = reason => ({ ok: false, order: sortTiles(ids), reason });
  const J = ids.filter(isJ), R = ids.filter(i => !isJ(i)).sort((a, b) => num(a) - num(b));
  if (ids.length < 3) return bad(`needs ${3 - ids.length} more`);
  if (!R.length) return bad('needs a numbered tile');
  const sameNum = R.every(i => num(i) === num(R[0])), sameCol = R.every(i => col(i) === col(R[0]));
  if (sameNum && !(R.length === 1 && num(R[0]) < 12)) {
    if (new Set(R.map(col)).size < R.length) return bad('same colour twice');
    if (ids.length > 4) return bad('a group holds 4 at most');
    return { ok: true, type: 'group', order: [...R, ...J], sum: num(R[0]) * ids.length };
  }
  if (!sameCol) return bad('mixed colours and numbers');
  if (new Set(R.map(num)).size < R.length) return bad('same number twice');
  if (ids.length > 13) return bad('too long');
  const js = J.slice(), order = [];
  let total = 0, n = num(R[0]);
  for (const id of R) {
    while (n < num(id)) { if (!js.length) return bad(`missing ${n}`); order.push(js.pop()); total += n++; }
    order.push(id); total += n++;
  }
  let lo = num(R[0]) - 1;
  while (js.length) {
    if (n <= 13) { order.push(js.pop()); total += n++; }
    else { order.unshift(js.pop()); total += lo--; }
  }
  return { ok: true, type: 'run', order, sum: total };
}
function sortTiles(ids, by) {
  const key = by === 'number' ? i => isJ(i) ? 999 : num(i) * 4 + col(i) : i => isJ(i) ? 999 : col(i) * 14 + num(i);
  return [...ids].sort((a, b) => key(a) - key(b) || a - b);
}

/* Arrange a rack: complete groups (by number) or runs (by colour) first, then the rest in order.
   Jokers stay loose, so the player decides where they go. */
function rackSets(ids, by) {
  let left = sortTiles(ids, by); const sets = [];
  for (let found = true; found;) {
    found = false;
    let cur = [];
    const close = () => { if (cur.length >= 3) { sets.push(cur); found = true; } cur = []; };
    for (const t of left) {
      if (isJ(t)) continue;
      const p = cur[cur.length - 1];
      if (p !== undefined && kind(p) === kind(t)) continue;      // a twin waits for the next pass
      if (p !== undefined && !(by === 'number' ? num(p) === num(t) : col(p) === col(t) && num(t) === num(p) + 1)) close();
      cur.push(t);
    }
    close();
    const used = new Set(sets.flat()); left = left.filter(t => !used.has(t));
  }
  return { sets, rest: left };
}

/* ---------- Exact solver ----------
   Walk the numbers 1..13. For each colour remember up to two unfinished runs and
   their length (0, 1, 2, or 3 = "3 or more, may stop"). At every number decide how
   many tiles extend runs, how many go to groups, and how many stay on the rack.
   Table tiles must all be used. Positions that share the same memory are merged and
   only the best is kept, so every arrangement is covered without listing them all.
   Two runs per colour are enough: a third can always be folded into the other two. */
const PAIRS = []; const PIDX = {};
for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) { PIDX[a * 4 + b] = PIDX[b * 4 + a] = PAIRS.length; PAIRS.push([a, b]); }

const groupMemo = [];
function groupsFor(g, j) {                        // split g[c] tiles of one number + j jokers into groups
  const key = (((g[0] * 3 + g[1]) * 3 + g[2]) * 3 + g[3]) * 3 + j;
  if (groupMemo[key] !== undefined) return groupMemo[key];
  let res = null;
  const first = g.findIndex(x => x > 0);
  if (first < 0) res = j ? null : [];
  else for (let m = 1; m < 16 && !res; m++) {
    if (!(m >> first & 1)) continue;
    const cs = [0, 1, 2, 3].filter(c => m >> c & 1);
    if (cs.some(c => !g[c])) continue;
    for (let k = Math.max(0, 3 - cs.length); k <= Math.min(j, 4 - cs.length) && !res; k++) {
      const rest = groupsFor(g.map((x, c) => x - (m >> c & 1)), j - k);
      if (rest) res = [{ cs, j: k }, ...rest];
    }
  }
  return groupMemo[key] = res;
}
const GROUP_OK = new Uint8Array(243);
for (let k = 0; k < 243; k++) GROUP_OK[k] = groupsFor([k / 81 | 0, (k / 27 | 0) % 3, (k / 9 | 0) % 3, (k / 3 | 0) % 3], k % 3) ? 1 : 0;

/* One flat table per number: best score, where it came from, what was done there.
   A state is four run-pair indexes (0..9) and the jokers used (0..2). */
const STATES = 30000, SC = [], FROM = [], ACT = [], LIST = [], LEN = new Int32Array(14);
for (let n = 0; n < 14; n++) { SC.push(new Float64Array(STATES).fill(-Infinity)); FROM.push(new Int32Array(STATES)); ACT.push(new Int32Array(STATES)); LIST.push(new Int32Array(STATES)); }
const OPT = Array.from({ length: 40 }, () => []);   // [colour*10+pair] -> flat list: action, tiles to groups, next pair, jokers, score

/* opts.tile(n, c): reward for playing a rack tile; opts.joker: reward for spending a rack
   joker; opts.jokerAt(n): extra reward by the number a joker stands for (opening only) */
function solve(tableIds, rackIds, opts = {}) {
  const tile = opts.tile || (n => 1000 + n), wJ = opts.joker ?? 1030, jAt = opts.jokerAt || (() => 0);
  const T = new Uint8Array(64), A = new Uint8Array(64);      // index n*4+c
  let TJ = 0, AJ = 0;
  for (const i of tableIds) if (isJ(i)) { TJ++; AJ++; } else { T[num(i) * 4 + col(i)]++; A[num(i) * 4 + col(i)]++; }
  for (const i of rackIds) if (isJ(i)) AJ++; else A[num(i) * 4 + col(i)]++;
  for (let n = 0; n < 14; n++) { const l = LIST[n], s = SC[n]; for (let i = 0; i < LEN[n]; i++) s[l[i]] = -Infinity; LEN[n] = 0; }
  SC[0][0] = 0; LIST[0][0] = 0; LEN[0] = 1;

  for (let n = 1; n <= 13; n++) {
    const wj = jAt(n), src = SC[n - 1], dst = SC[n], fr = FROM[n], ac = ACT[n], lst = LIST[n];
    let len = 0;
    for (let c = 0; c < 4; c++) {
      const t = T[n * 4 + c], av = A[n * 4 + c], n1 = n < 13 ? A[n * 4 + 4 + c] : 0, n2 = n < 12 ? A[n * 4 + 8 + c] : 0, w = tile(n, c);
      for (let p = 0; p < 10; p++) {
        const o = OPT[c * 10 + p], [a, b] = PAIRS[p]; o.length = 0;
        for (let x = 0; x < 3; x++) {             // 0 stop, 1 real tile, 2 joker
          if (!x && a % 3 || x && !a && n > 11) continue;
          for (let y = 0; y < 3; y++) {
            if (!y && b % 3 || y && !b && n > 11 || a === b && x < y) continue;
            const real = (x === 1) + (y === 1), jk = (x === 2) + (y === 2);
            if (real > av || jk > AJ) continue;
            const na = x ? Math.min(3, a + 1) : 0, nb = y ? Math.min(3, b + 1) : 0;
            // cut branches that cannot reach length 3 any more
            const need1 = (na === 1 || na === 2) + (nb === 1 || nb === 2), need2 = (na === 1) + (nb === 1);
            const debt = jk + Math.max(0, need1 - n1) + Math.max(0, need2 - n2);
            if (debt > AJ) continue;
            for (let q = Math.max(0, t - real); q <= av - real; q++) o.push(x * 9 + y * 3 + q, q, PIDX[na * 4 + nb], jk, (real + q - t) * w + jk * wj, debt);
          }
        }
      }
    }
    const count = LEN[n - 1], from = LIST[n - 1];
    for (let z = 0; z < count; z++) {
      const k = from[z], base = src[k], st = k / 3 | 0, ju = k % 3;
      const O0 = OPT[st / 1000 | 0], O1 = OPT[10 + (st / 100 | 0) % 10], O2 = OPT[20 + (st / 10 | 0) % 10], O3 = OPT[30 + st % 10];
      for (let a = 0; a < O0.length; a += 6) {
        if (ju + O0[a + 5] > AJ) continue;
        const j0 = ju + O0[a + 3], s0 = base + O0[a + 4];
        for (let b = 0; b < O1.length; b += 6) {
          if (j0 + O1[b + 5] > AJ) continue;
          const j1 = j0 + O1[b + 3], s1 = s0 + O1[b + 4], g1 = O0[a + 1] * 3 + O1[b + 1];
          for (let c = 0; c < O2.length; c += 6) {
            if (j1 + O2[c + 5] > AJ) continue;
            const j2 = j1 + O2[c + 3], s2 = s1 + O2[c + 4], g2 = g1 * 3 + O2[c + 1];
            for (let d = 0; d < O3.length; d += 6) {
              const j3 = j2 + O3[d + 3];
              if (j2 + O3[d + 5] > AJ) continue;
              const g = (g2 * 3 + O3[d + 1]) * 3, s3 = s2 + O3[d + 4];
              const key = (((O0[a + 2] * 10 + O1[b + 2]) * 10 + O2[c + 2]) * 10 + O3[d + 2]) * 3 + j3;
              for (let j = 0; j <= (g ? AJ - j3 : 0); j++) {
                if (!GROUP_OK[g + j]) continue;
                const to = key + j, s = s3 + j * wj, old = dst[to];
                if (s > old) {
                  if (old === -Infinity) lst[len++] = to;
                  dst[to] = s; fr[to] = k; ac[to] = (((O0[a] * 27 + O1[b]) * 27 + O2[c]) * 27 + O3[d]) * 3 + j;
                }
              }
            }
          }
        }
      }
    }
    LEN[n] = len;
  }
  let best = -Infinity, at = -1;
  for (let i = 0; i < LEN[13]; i++) {
    const k = LIST[13][i], ju = k % 3;
    if (ju < TJ || unfinished(k / 3 | 0)) continue;
    const s = SC[13][k] + (ju - TJ) * wJ;
    if (s > best) { best = s; at = k; }
  }
  if (at < 0) return null;

  // walk back, then rebuild the actual sets
  const acts = [];
  for (let n = 13; n > 0; n--) { acts[n] = ACT[n][at]; at = FROM[n][at]; }
  const sets = [], open = [0, 1, 2, 3].map(() => [{ l: 0, t: null }, { l: 0, t: null }]);
  for (let n = 1; n <= 13; n++) {
    const g = [], code = acts[n] / 3 | 0;
    for (let c = 0; c < 4; c++) {
      const v = (code / 27 ** (3 - c) | 0) % 27, xs = [v / 9 | 0, (v / 3 | 0) % 3];
      open[c] = open[c].map((r, s) => {
        const x = xs[s];
        if (!x) return { l: 0, t: null };
        if (!r.t) { r = { l: 0, t: [] }; sets.push(r.t); }
        r.t.push(x === 1 ? c * 13 + n : 'J');
        return { l: Math.min(3, r.l + 1), t: r.t };
      }).sort((p, q) => p.l - q.l);
      g[c] = v % 3;
    }
    for (const q of groupsFor(g, acts[n] % 3)) sets.push([...q.cs.map(c => c * 13 + n), ...Array(q.j).fill('J')]);
  }
  return { score: best, sets };
}
const unfinished = st => { for (let i = 0; i < 4; i++, st = st / 10 | 0) { const [a, b] = PAIRS[st % 10]; if (a % 3 || b % 3) return true; } return false; };

/* Give physical tiles to the abstract answer, keeping old sets together where possible */
function assign(kinds, tableSets, rack) {
  const want = kinds.map(k => k.slice()), out = kinds.map(() => []), src = tableSets.map(s => s.slice());
  const overlap = (w, s) => { const c = s.map(kind); let n = 0; for (const k of w) { const i = c.indexOf(k); if (i >= 0) { c.splice(i, 1); n++; } } return n; };
  const take = (f, pool) => { want[f] = want[f].filter(k => { const i = pool.findIndex(t => kind(t) === k); if (i < 0) return true; out[f].push(pool.splice(i, 1)[0]); return false; }); };
  for (;;) {
    let bf = -1, bo = -1, bn = 0;
    want.forEach((w, f) => src.forEach((s, o) => { const n = overlap(w, s); if (n > bn) { bn = n; bf = f; bo = o; } }));
    if (!bn) break;
    take(bf, src[bo]);
  }
  const r = rack.slice();
  want.forEach((_, f) => take(f, r));
  return out.map(s => layout(s).order);
}

/* Same best score, but leave as many table sets untouched as we can. Which sets get
   frozen depends on the order we try, so try several and keep the quickest to carry out. */
function solveCalm(table, rack, opts, tries = 1) {
  const best = solve(table.flat(), rack, opts);
  if (!best) return null;
  const size = table.map((_, i) => i).sort((a, b) => table[b].length - table[a].length);
  let pick = null, cost = Infinity;
  for (let k = 0; k < tries; k++) {
    const order = k === 0 ? size : k === 1 ? [...size].reverse() : size.map((_, i) => size[(i * 7 + k * 3) % size.length]);
    if (new Set(order).size < size.length) continue;
    let loose = size.slice(), cur = best;
    for (const i of order) {
      const rest = loose.filter(x => x !== i), r = solve(rest.flatMap(x => table[x]), rack, opts);
      if (r && r.score === best.score) { loose = rest; cur = r; }
    }
    const sets = [...table.filter((_, i) => !loose.includes(i)).map(s => s.slice()), ...assign(cur.sets, loose.map(i => table[i]), rack)];
    if (tries === 1) return sets;
    const secs = explain('full', table, rack, sets).secs;
    if (secs < cost) { cost = secs; pick = sets; }
  }
  return pick;
}

/* ---------- Plans ---------- */
const WHY = {
  hand: 'Only your own tiles.',
  add: 'Nothing on the table is taken apart.',
  full: 'Borrows from the table. Everything ends legal.'
};
const TITLE = { hand: 'From your rack', add: 'Add on', full: 'Rearrange' };

const HOLD = -9000;
function handSets(rack, joker) { const r = solve([], rack, { joker }); return r ? assign(r.sets, [], rack) : []; }

function openingSets(rack) {                       // first meld: 30+ points, own tiles only
  const opts = { tile: n => n * 100 + 1, jokerAt: n => n * 100, joker: 0 };
  let best = { sets: [], sum: 0 };
  for (const r of [rack.filter(i => !isJ(i)), rack]) {
    const sets = assign(solve([], r, opts).sets, [], r), s = sum(sets, x => layout(x).sum);
    if (s > best.sum) best = { sets, sum: s };
    if (best.sum >= 30) break;                     // no joker needed: keep it
  }
  return best;
}

function addOns(table, rack) {                     // greedily append single tiles, no joker
  const sets = table.map(s => s.slice()); let left = rack.slice(), hit = true;
  while (hit) {
    hit = false;
    for (const id of sortTiles(left, 'number').reverse()) {
      if (isJ(id)) continue;
      const i = sets.findIndex(s => layout([...s, id]).ok);
      if (i >= 0) { sets[i] = layout([...sets[i], id]).order; left = left.filter(x => x !== id); hit = true; }
    }
  }
  return sets;
}

/* All sensible plans, fewest tiles first: each later one gets more tiles out but takes
   longer. The strongest one carries best = true. */
function plans(table, rack, opened, danger = false) {
  if (!opened) {
    const o = openingSets(rack);
    if (o.sum < 30) return [];
    const p = explain('hand', table, rack, [...table, ...o.sets]); p.opening = o.sum; p.best = true;
    return [p];
  }
  const flat = table.flat(), all = [];
  const push = (tier, sets) => { if (!sets) return; const p = explain(tier, table, rack, sets); if (p.played.length) all.push(p); return p; };
  const win = solve(flat, rack, { joker: 1030 });
  const out = win && win.sets.flat().length === flat.length + rack.length;
  // Hold a joker until it wins the game or an opponent is nearly out. In 18,000 test games
  // this beat spending it as soon as it freed two more tiles (51.9% wins, even = 50%).
  const spend = out || danger, joker = spend ? 1030 : HOLD;
  const hand = handSets(rack, joker), used = new Set(hand.flat());
  push('hand', [...table, ...hand]);
  push('add', addOns([...table, ...hand], rack.filter(i => !used.has(i))));
  // small rearrangements: open up only one or two table sets
  const n = table.length, few = [];
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
    if (n > 12 && j > i && (i + j) % 2) continue;
    const loose = i === j ? [i] : [i, j], r = solve(loose.flatMap(k => table[k]), rack, { joker });
    if (r) few.push({ s: r.score, loose, sets: r.sets });
  }
  few.sort((a, b) => b.s - a.s || a.loose.length - b.loose.length);
  for (const f of few.slice(0, 6)) push('full', [...table.filter((_, i) => !f.loose.includes(i)), ...assign(f.sets, f.loose.map(i => table[i]), rack)]);
  push('full', solveCalm(table, rack, { joker }, 4));
  // keep a plan only if nothing else gets as many tiles out in less time
  all.sort((a, b) => a.played.length - b.played.length || a.secs - b.secs);
  let list = all.filter((p, i) => !all.some((q, k) => k !== i && q.played.length >= p.played.length && q.secs <= p.secs && (q.played.length > p.played.length || q.secs < p.secs || k < i)));
  if (list.length) list[list.length - 1].best = true;
  if (list.length > 3) list = [list[0], ...list.slice(-2)];
  list = list.map(p => p.steps.some(s => s.loose) ? Object.assign(explain(p.tier, table, rack, p.sets, true), p.best && { best: true }) : p);
  // also show what the joker could do now, but do not recommend it
  if (!spend && rack.some(isJ)) {
    const p = explain('full', table, rack, solveCalm(table, rack, { joker: 1030 }), true);
    if (p.played.some(isJ) && p.played.length > (list.length ? list[list.length - 1].played.length : 0)) { p.spends = true; list.push(p); }
  }
  return list;
}

/* ---------- Explainer: compare before and after, write the steps ---------- */
function explain(tier, table, rack, sets, deep) {     // deep: search harder for the calmest order
  const where = new Map(); table.forEach((s, i) => s.forEach(t => where.set(t, i)));
  const key = s => [...s].sort((a, b) => a - b).join();
  const same = new Set(table.map(key)), changed = sets.filter(s => !same.has(key(s)));
  const steps = order(table, changed, where, deep), kinds = new Set(steps.map(x => x.type));
  const name = kinds.has('mix') || kinds.has('split') ? 'full' : kinds.has('add') ? 'add' : 'hand';   // named by what you actually do
  const out = new Set(sets.flat()), played = rack.filter(t => out.has(t)), left = rack.filter(t => !out.has(t));
  return { tier, title: TITLE[name], why: WHY[name], sets, steps, played, left, wins: !left.length,
    value: sum(played, points), secs: 5 + sum(steps, s => s.secs) };
}
/* The order a careful player would use: keep every set on the table legal for as long as possible.
   Each new set grows on a site, the table set it shares most tiles with, or on free space. A step
   brings tiles to one site. We search for the order with the fewest broken sets left lying after
   each step, then the fewest steps. A step may bring only part of the tiles when that keeps things
   legal: first add the 6 to 3 4 5, then take the 3.
   A site may still hold tiles that belong elsewhere. Building among them would mix strangers into the
   new set, so such a set is built somewhere else, or in open space, and the strangers stay behind. */
const BROKEN = 10, STEP = 3, MESS = 1000;         // MESS: the set being built is itself not a set. Never worth it
function order(table, changed, where, deep) {
  const cap = deep ? 400 : 60, ban = new Set(), go = more => route(table, changed, where, new Set([...ban, ...more]), cap); let top = go([]);
  // try giving up each site that holds strangers, and keep whatever leaves less lying broken
  let work = top.work; const LIMIT = 1000;           // positions looked at: a hard table must not freeze the game
  while (deep && top.cost > top.least && work < LIMIT) {
    let next = null, won = null;
    for (const k of top.shared) {
      if (work >= LIMIT) break;
      const x = go([k]); work += x.work; if (x.cost < (next || top).cost - .5) { next = x; won = k; }
    }
    if (!next) break;
    ban.add(won); top = next;
  }
  while (top.cost >= MESS && top.shared.length) { top.shared.forEach(k => ban.add(k)); top = go([]); }
  return top.steps();
}
function route(table, changed, where, ban, cap) {
  // sites: match table sets with new sets, largest overlap first, untouched remainders before others
  const pairs = [];
  changed.forEach((s, f) => { const by = {}; s.forEach(t => where.has(t) && (by[where.get(t)] = (by[where.get(t)] || 0) + 1)); for (const o in by) pairs.push([by[o], by[o] === s.length ? 1 : 0, f, +o]); });
  pairs.sort((a, b) => b[0] - a[0] || b[1] - a[1] || a[2] - b[2]);
  const home = changed.map(() => -1), used = new Set();
  for (const [, , f, o] of pairs) if (home[f] < 0 && !used.has(o) && !ban.has(f + ':' + o)) { home[f] = o; used.add(o); }
  const moves = []; changed.forEach((s, f) => s.forEach(t => { if (home[f] < 0 || where.get(t) !== home[f]) moves.push({ t, f, o: where.has(t) ? where.get(t) : -1 }); }));
  const start = changed.map((_, f) => home[f] < 0 ? [] : table[home[f]]);
  const lost = [...new Set(moves.map(m => m.o))].filter(o => o >= 0 && !used.has(o)).map(o => table[o]);   // sets that are used up
  const spots = [...start, ...lost].map((s, i) => ({ base: s, f: i < changed.length ? i : -1, memo: new Map(),
    bits: moves.flatMap((m, b) => m.f === i || s.includes(m.t) ? [b] : []) }));
  const has = (st, b) => st[b] === '1';
  const content = (p, st) => { const out = new Set(p.base); for (const b of p.bits) if (has(st, b)) { if (moves[b].f === p.f) out.add(moves[b].t); else out.delete(moves[b].t); } return [...out]; };
  const bad = (p, st) => { let k = ''; for (const b of p.bits) k += st[b]; let v = p.memo.get(k); if (v === undefined) { const c = content(p, st); v = c.length && !layout(c).ok ? 1 : 0; p.memo.set(k, v); } return v; };
  const broken = st => sum(spots, p => bad(p, st));
  const touched = moves.map((m, b) => spots.filter(p => p.bits.includes(b)));
  const change = (st, nx, bits) => { let d = 0; const seen = []; for (const b of bits) for (const p of touched[b]) if (!seen.includes(p)) { seen.push(p); d += bad(p, nx) - bad(p, st); } return d; };   // only these spots can differ
  const put = (st, bits) => { let r = '', at = 0; for (const b of bits) { r += st.slice(at, b) + '1'; at = b + 1; } return r + st.slice(at); }   // bits in rising order;
  const options = st => {
    const out = [];
    changed.forEach((_, f) => {
      const rest = moves.flatMap((m, b) => m.f === f && !has(st, b) ? [b] : []); if (!rest.length) return;
      out.push([rest, put(st, rest)]); if (rest.length < 2) return;
      const parts = rest.length <= 4 ? Array.from({ length: (1 << rest.length) - 2 }, (_, k) => rest.filter((_, i) => k + 1 >> i & 1))
        : [rest.filter(b => moves[b].o < 0), ...new Set(rest.map(b => moves[b].o))].map(x => Array.isArray(x) ? x : rest.filter(b => moves[b].o === x)).concat(rest.map(b => [b]));
      for (const part of parts) if (part.length && part.length < rest.length) { const nx = put(st, part); if (!bad(spots[f], nx)) out.push([part, nx]); }
    });
    return out;
  };
  const todo = st => { let n = 0, was = -1; moves.forEach((m, b) => { if (st[b] === '0' && m.f !== was) { n++; was = m.f; } }); return n * STEP; };   // moves are grouped by set
  // cheapest-first search; a tiny charge on table tiles puts plays from the rack first
  const first = '0'.repeat(moves.length), goal = '1'.repeat(moves.length), seen = new Map([[first, { g: 0, b: broken(first) }]]), open = new Map([[0, [first]]]);
  const push = (f, st) => { const k = Math.round(f * 100); open.has(k) ? open.get(k).push(st) : open.set(k, [st]); };
  open.clear(); push(todo(first), first);
  let end = null, n = 0; const done = new Set();
  while (open.size) {
    const k = Math.min(...open.keys()), q = open.get(k), st = q.pop(); if (!q.length) open.delete(k);
    if (done.has(st)) continue; done.add(st);
    if (st === goal) { end = st; break; }
    const { g: at, b: now } = seen.get(st), left = st.split('0').length - 1, greedy = ++n > cap;   // very large rebuilds: go straight for the goal from here
    if (greedy) open.clear();
    let list = options(st).map(([bits, nx]) => { const b = now + change(st, nx, bits); return { nx, bits, b, g: at + STEP + BROKEN * b + MESS * bad(spots[moves[bits[0]].f], nx) + (sum(bits, x => moves[x].o >= 0 ? 1 : 0) + b) * .01 * left }; });
    if (greedy) list = [list.sort((a, b) => a.g + todo(a.nx) - b.g - todo(b.nx))[0]];
    for (const x of list) if (greedy || !seen.has(x.nx) || x.g < seen.get(x.nx).g - 1e-9) { if (greedy) done.delete(x.nx); seen.set(x.nx, { g: x.g, b: x.b, prev: st, bits: x.bits }); push(x.g + todo(x.nx), x.nx); }
  }
  const path = []; for (let st = end; st && seen.get(st).prev !== undefined; st = seen.get(st).prev) path.unshift({ before: seen.get(st).prev, after: st, bits: seen.get(st).bits });
  const shared = home.flatMap((o, f) => o >= 0 && table[o].some(t => !changed[f].includes(t)) ? [f + ':' + o] : []);   // sites with strangers
  return { cost: end ? seen.get(end).g : 0, least: todo(first) + 1, shared, work: n, steps: () => path.map((p, i) => {
    const f = moves[p.bits[0]].f, spot = spots[f], was = content(spot, p.before), tiles = layout(content(spot, p.after)).order;
    const move = p.bits.map(b => moves[b].t), mine = p.bits.filter(b => moves[b].o < 0).map(b => moves[b].t), by = {};
    p.bits.filter(b => moves[b].o >= 0).forEach(b => (by[moves[b].o] ||= []).push(moves[b].t));
    const from = Object.entries(by).map(([o, ts]) => {
      const src = spots.find(x => x.base === table[o]), all = layout(content(src, p.before)).order;
      return { set: +o, tiles: ts, all, rest: content(src, p.after) };
    });
    const L = layout(tiles), type = !from.length ? was.length ? 'add' : 'new' : !was.length && !mine.length && from.length === 1 ? 'split' : 'mix';
    const what = L.type === 'group' ? `a group: same number, ${tiles.length} different colours` : `a run: one colour, ${tiles.length} numbers in a row`;
    const loose = broken(p.after), lend = from.map(x => lendReason(x.all, x.tiles, x.rest)).join(' ');
    let text, why;
    if (type === 'new') { text = `Lay ${tok(tiles)} from your rack.`; why = `This is ${what}. It needs nothing from the table.`; }
    else if (type === 'add') { text = `Add ${tok(mine)} to ${tok(layout(was).order)}.`; why = L.ok ? `Now it is ${what}. Nothing else changes.` : 'The next step makes it legal.'; }
    else if (type === 'split') { text = `Split off ${tok(tiles)} as its own set.`; why = `This is ${what}, so it stands without the rest.`; }
    else {
      text = (was.length ? `Keep ${tok(layout(was).order)} where ${was.length > 1 ? 'they are' : 'it is'}. ` : '') + from.map(x => `Bring ${tok(x.tiles)} from ${tok(x.all)}. `).join('')
        + (mine.length ? `Add ${tok(mine)} from your rack. ` : '') + `That makes ${tok(tiles)}.`;
      why = (L.ok ? `Together they are ${what}. ` : '') + lend;
    }
    if (from.length) why += loose ? ` ${plural(loose, 'set')} still to repair.` : ' Every set on the table stays legal.';
    // how this site looks after this step and later: tells the app which steps are already done
    const then = [...new Set(path.slice(i).map(q => JSON.stringify(content(spot, q.after))))].map(x => JSON.parse(x)).filter(x => x.length);
    const st = { type, text, why, at: home[f], site: f, from, shape: L.type || (new Set(tiles.filter(t => !isJ(t)).map(num)).size === 1 ? 'group' : 'run'), tiles, mine, move, loose, then,
      secs: Math.max(4, Math.round(3 + move.length * 1.2 + (type === 'mix' ? 3 * from.length : 0) + 3 * loose)) };
    if (was.length && type !== 'add') st.home = was;
    return st;
  }) };
}
function lendReason(orig, lent, rest) {
  if (!rest.length) return `The old set ${tok(orig)} is used up completely, so no loose tile is left behind.`;
  const R = layout(rest), left = tok(R.order);
  if (!R.ok) return `${left} ${rest.length > 1 ? 'wait' : 'waits'} for a later step.`;
  return R.type === 'group' ? `The group of ${orig.length} can spare one, because ${left} is still three colours.` : `The run is long enough to lend: ${left} is still a legal run.`;
}
function applySteps(table, rack, steps, k = steps.length) {
  const t = table.map(s => s.slice()); let r = rack.slice();
  for (const st of steps.slice(0, k)) {
    const m = new Set(st.tiles);
    for (let i = 0; i < t.length; i++) t[i] = t[i].filter(x => !m.has(x));
    r = r.filter(x => !m.has(x));
    if (st.at >= 0) t[st.at] = st.tiles.slice(); else t.push(st.tiles.slice());
  }
  return { table: t.filter(s => s.length).map(s => layout(s).order), rack: r };
}

/* ---------- What the tiles you keep are waiting for ---------- */
function waits(table, rack, keep = rack) {
  const seen = {}; [...table.flat(), ...rack].forEach(i => { const k = kind(i); seen[k] = (seen[k] || 0) + 1; });
  const K = sortTiles(keep.filter(i => !isJ(i))), out = [];
  K.forEach((a, i) => K.slice(i + 1).forEach(b => {
    let miss = []; const id = (c, n) => c * 26 + n - 1, d = num(b) - num(a);
    if (!d && col(a) !== col(b)) miss = [0, 1, 2, 3].filter(c => c !== col(a) && c !== col(b)).map(c => id(c, num(a)));
    else if (col(a) === col(b) && d === 1) miss = [num(a) - 1, num(b) + 1].filter(n => n > 0 && n < 14).map(n => id(col(a), n));
    else if (col(a) === col(b) && d === 2) miss = [id(col(a), num(a) + 1)];
    miss = miss.map(t => ({ id: t, left: 2 - (seen[kind(t)] || 0) })).filter(m => m.left > 0);
    if (miss.length) out.push({ ids: [a, b], miss, n: sum(miss, m => m.left) });
  }));
  return out.sort((a, b) => b.n - a.n);
}

/* How many different three-tile sets a tile can still join, using tiles you hold or have
   not seen. A middle number starts at 6 (three runs, three groups), a 1 or 13 at 4. */
function ways(table, rack, id) {
  const seen = {}; for (const i of [...table.flat(), ...rack]) { const k = kind(i); seen[k] = (seen[k] || 0) + 1; }
  const mine = new Set(rack.map(kind)), c = col(id), n = num(id);
  const can = (cc, nn) => nn > 0 && nn < 14 && (mine.has(cc * 13 + nn) || (seen[cc * 13 + nn] || 0) < 2);
  let w = 0;
  for (let a = n - 2; a <= n; a++) if ([a, a + 1, a + 2].every(x => x === n || can(c, x))) w++;
  const o = [0, 1, 2, 3].filter(x => x !== c && can(x, n)).length;
  return w + o * (o - 1) / 2;
}

/* Which draw would help most? Tries every unseen tile: before opening, does it reach 30?
   After, how many tiles now stuck on the rack would it let out, table included? */
function draws(table, rack, opened) {
  const seen = new Set([...table.flat(), ...rack]), flat = table.flat(), out = [];
  for (let k = 0; k < 104; k++) {
    if (k % 26 > 12) continue;                     // second copies sit 13 higher
    const free = [k, k + 13].filter(i => !seen.has(i)); if (!free.length) continue;
    const id = free[0], hand = [...rack, id]; let frees;
    if (!opened) { const o = openingSets(hand); if (o.sum < 30) continue; frees = o.sets.flat(); }
    else { const r = solve(flat, hand, { joker: HOLD }); if (!r) continue;
      const pool = r.sets.flat(); flat.forEach(i => { const j = pool.indexOf(kind(i)); if (j >= 0) pool.splice(j, 1); });   // the solver answers in kinds
      frees = [id, ...rack].filter(i => { const j = pool.indexOf(kind(i)); if (j < 0) return false; pool.splice(j, 1); return true; }); }
    if (!frees.includes(id)) continue;
    frees = frees.filter(i => i !== id && !(isJ(i) && opened)); if (!frees.length) continue;
    out.push({ id, left: free.length, frees: sortTiles(frees) });
  }
  return out.sort((a, b) => b.frees.length - a.frees.length || b.left - a.left || num(b.id) - num(a.id));
}

/* ---------- Turn check ---------- */
function check(base, table, rack, opened) {
  const played = base.rack.filter(i => !rack.includes(i));
  const shape = t => t.map(s => [...s].sort().join()).sort().join('|');   // a tile put back where it came from is not a change
  const moved = shape(table) !== shape(base.table);
  if (!played.length) return { ok: false, idle: !moved, reason: moved ? 'Play at least one tile from your rack, or reset.' : '' };
  const bad = table.filter(s => !layout(s).ok).length;
  if (bad) return { ok: false, reason: `${plural(bad, 'set')} not legal yet.` };
  if (!opened) {
    const mine = new Set(played), fresh = table.filter(s => s.some(i => mine.has(i)));
    if (fresh.some(s => s.some(i => !mine.has(i)))) return { ok: false, reason: 'Your first play may only use your own tiles.' };
    const keep = new Set(table.map(s => [...s].sort().join()));
    if (base.table.some(s => !keep.has([...s].sort().join()))) return { ok: false, reason: 'Leave the table as it was until you have opened.' };
    const pts = sum(fresh, s => layout(s).sum);
    if (pts < 30) return { ok: false, reason: `Opening needs 30 points. You have ${pts}.` };
  }
  return { ok: true, played };
}

/* ---------- Opponents ---------- */
function npcPlan(level, table, rack, opened, danger, rnd = Math.random) {
  const list = plans(table, rack, opened, danger);
  if (!list.length) return null;
  if (!opened) return level === 'easy' && rnd() < .25 ? null : list[0];
  if (level === 'hard') return list.find(p => p.best) || null;
  const ok = list.filter(p => p.tier === 'hand' || (p.tier === 'add' && (level === 'medium' || rnd() < .5)));
  return ok[ok.length - 1] || null;
}

function deck(rnd = Math.random) {
  const d = Array.from({ length: 106 }, (_, i) => i);
  for (let i = 105; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

const api = {  COLORS, isJ, col, num, kind, points, name, sum, tok, plural, layout, sortTiles, rackSets, solve, solveCalm, plans, explain, applySteps, waits, draws, ways, check, npcPlan, deck, openingSets };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rummi = api;
})(typeof self !== 'undefined' ? self : this);
