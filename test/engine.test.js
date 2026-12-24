// node --test
const test = require('node:test'), assert = require('node:assert');
const R = require('../engine.js');
const t = (c, n, copy = 0) => 'rbok'.indexOf(c) * 26 + n - 1 + copy * 13;
const rng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;

test('legal and illegal sets', () => {
  const ok = a => R.layout(a).ok;
  assert(ok([t('r', 5), t('b', 5), t('k', 5)]));
  assert(!ok([t('r', 5), t('r', 5, 1), t('k', 5)]));
  assert(ok([t('r', 5), t('r', 7), 104]));
  assert(!ok([t('r', 5), t('r', 8), 104]));
  assert(!ok([t('r', 12), t('r', 13), t('r', 1)]));
  assert.equal(R.layout([104, t('r', 12), t('r', 13)]).sum, 36);
  assert(!ok([t('r', 5), t('b', 5), t('k', 5), t('o', 5), 104]));
});

// Independent check: list every legal set, then try all exact covers.
function brute(table, rack) {
  const ids = [...table, ...rack], n = ids.length, sets = [];
  for (let m = 0; m < 1 << n; m++) { const s = ids.filter((_, i) => m >> i & 1); if (s.length >= 3 && s.length <= 5 && R.layout(s).ok) sets.push(m); }
  const must = (1 << table.length) - 1, memo = new Map();
  const bits = m => { let c = 0; for (; m; m &= m - 1) c++; return c; };
  const go = used => {
    if (memo.has(used)) return memo.get(used);
    let b = (used & must) === must ? bits(used) - table.length : -1;
    for (const s of sets) if (!(s & used)) b = Math.max(b, go(used | s));
    memo.set(used, b); return b;
  };
  return go(0);
}
test('solver matches brute force', () => {
  const rnd = rng(7); let hits = 0;
  for (let k = 0; k < 250; k++) {
    // a narrow deck makes sets, overlaps and rearrangements common
    const pool = R.deck(rnd).filter(i => R.isJ(i) ? rnd() < .5 : R.num(i) >= 4 && R.num(i) <= 8 && R.col(i) < 3);
    const table = []; const cand = pool.slice(0, 12);
    const p = R.solve([], cand); if (p.sets.length) table.push(...(R.solveCalm([], cand, {})[0]));
    const rack = pool.filter(i => !table.includes(i)).slice(0, 12 - table.length);
    const s = R.solve(table, rack, { tile: () => 1, joker: 1 });
    const b = brute(table, rack);
    assert.equal(s.score, b, JSON.stringify({ table, rack }));
    if (b > 0) hits++;
  }
  assert(hits > 100);
});

test('full games: plans are legal, steps reach them, no tile is lost', () => {
  let slow = 0, tiers = {}, wins = 0;
  for (let g = 0; g < 25; g++) {
    const rnd = rng(100 + g), d = R.deck(rnd), n = 2 + g % 3;
    const ps = Array.from({ length: n }, () => ({ rack: d.splice(0, 14), open: false }));
    let table = [], pass = 0;
    for (let i = 0; pass < n; i = (i + 1) % n) {
      const p = ps[i], t0 = performance.now();
      const list = R.plans(table, p.rack, p.open, ps.some(q => q !== p && q.rack.length < 4));
      slow = Math.max(slow, performance.now() - t0);
      assert(list.filter(x => x.best).length <= 1); R.waits(table, p.rack);
      for (const pl of list) {
        tiers[pl.tier] = (tiers[pl.tier] || 0) + 1;
        const r = R.applySteps(table, p.rack, pl.steps), key = a => a.map(s => [...s].sort((x, y) => x - y).join()).sort().join('|');
        assert.equal(key(r.table), key(pl.sets));
        const c = R.check({ table, rack: p.rack }, r.table, r.rack, p.open);
        assert(c.ok, c.reason);
      }
      const pl = R.npcPlan(['hard', 'medium', 'easy'][i % 3], table, p.rack, p.open, false, rnd);
      if (pl) { ({ table, rack: p.rack } = R.applySteps(table, p.rack, pl.steps)); p.open = true; pass = 0; }
      else if (d.length) { p.rack.push(d.pop()); pass = 0; } else pass++;
      const all = [...d, ...table.flat(), ...ps.flatMap(q => q.rack)];
      assert.equal(new Set(all).size, 106); assert.equal(all.length, 106);
      if (!p.rack.length) { wins++; break; }
    }
  }
  console.log({ slowestTurnMs: Math.round(slow), tiers, wins });
});

test('rack arranging: complete sets first, every tile kept', () => {
  const rack = [t('r', 4), t('r', 5), t('r', 6), t('r', 5, 1), t('b', 5), t('k', 5), t('o', 9), 104];
  const n = R.rackSets(rack, 'number'), c = R.rackSets(rack, 'color');
  assert.deepEqual(n.sets.map(s => s.map(R.num)), [[5, 5, 5]]);
  assert.deepEqual(c.sets.map(s => s.map(R.num)), [[4, 5, 6]]);
  const rnd = rng(3);
  for (let i = 0; i < 300; i++) for (const by of ['number', 'color']) {
    const r = R.deck(rnd).slice(0, 30), k = R.rackSets(r, by);
    assert(k.sets.every(s => R.layout(s).ok));
    assert.deepEqual([...k.sets.flat(), ...k.rest].sort(), [...r].sort());
  }
});

test('ways a kept tile can still join a set', () => {
  assert.equal(R.ways([], [t('r', 7)], t('r', 7)), 6);
  assert.equal(R.ways([], [t('r', 1)], t('r', 1)), 4);
  assert.equal(R.ways([], [t('r', 12)], t('r', 12)), 5);
  // both copies of red 8 are on the table: only 5-6-7 is left as a run
  assert.equal(R.ways([[t('r', 8), t('b', 8), t('k', 8)], [t('r', 8, 1), t('b', 8, 1), t('o', 8)]], [t('r', 7)], t('r', 7)), 4);
});

test('a step builds on the closest existing set', () => {
  // red 3 leaves for the red run; blue 3 and orange 3 stay and become a new group of 3s
  const table = [[t('r', 3), t('b', 3), t('o', 3)], [t('r', 9), t('b', 9), t('o', 9)]], rack = [t('r', 1), t('r', 2), t('k', 3), t('r', 3, 1)];
  const sets = [[t('r', 1), t('r', 2), t('r', 3)], [t('b', 3), t('o', 3), t('k', 3), t('r', 3, 1)], table[1]];
  const p = R.explain('full', table, rack, sets);
  // black 3 goes on first, so the group can spare red 3 and no set is ever broken
  assert(p.steps.every(s => !s.loose), 'every step ends legal');
  const moved = p.steps.flatMap(s => s.move);
  assert(!moved.includes(t('b', 3)) && !moved.includes(t('o', 3)), 'blue 3 and orange 3 stay put');
});

test('a tile put back where it came from leaves the turn untouched', () => {
  const base = { table: [[12, 38, 64], [0, 1, 2]], rack: [5, 6] };
  assert.equal(R.check(base, [[2, 0, 1], [38, 64, 12]], [5, 6], true).idle, true);
  assert.equal(R.check(base, [[0, 1, 2, 12], [38, 64]], [5, 6], true).idle, false);
});

test('draws: finds every opening tile, and uses the table', () => {
  // red 8 9 10 is 27 points: red 7 gives 34, red 11 gives 38, a third 10 would need two more tens
  const id = (c, n) => c * 26 + n - 1, names = (t, r, o) => R.draws(t, r, o).map(d => R.name(d.id));
  const open = names([], [id(0, 8), id(0, 9), id(0, 10), id(1, 2)], false);
  assert(open.includes('red 7') && open.includes('red 11'));
  // orange 1 2 3 on the table and orange 5 on the rack: orange 4 lets it out
  const d = R.draws([[id(2, 1), id(2, 2), id(2, 3)]], [id(2, 5), id(0, 12)], true);
  assert(d.some(x => R.name(x.id) === 'orange 4' && x.frees.includes(id(2, 5))));
});

test('draws agree with the full planner on random positions', () => {
  const rnd = rng(77); let checked = 0;
  for (let g = 0; g < 8; g++) {
    const d = R.deck(rnd), ps = [0, 1].map(() => ({ r: d.splice(0, 14), o: false })); let T = [];
    for (let k = 0; k < 40 && d.length; k++) {
      const p = ps[k % 2], b = R.plans(T, p.r, p.o).find(x => x.best);
      if (b) { const z = R.applySteps(T, p.r, b.steps, b.steps.length); T = z.table; p.r = z.rack; p.o = true; } else p.r.push(d.pop());
      if (!p.r.length) break;
      if (k % 5 || p.r.some(R.isJ)) continue;
      const D = new Map(R.draws(T, p.r, p.o).map(x => [x.id, x]));
      for (const id of d.filter(i => !R.isJ(i)).slice(0, 12)) {
        const twin = [...D.keys()].find(i => R.kind(i) === R.kind(id)), x = D.get(twin);
        const best = R.plans(T, [...p.r, id], p.o).find(q => q.best), base = R.plans(T, p.r, p.o).find(q => q.best);
        if (!base && !p.o) assert.equal(!!x, !!best, 'opens');
        if (!base && p.o) assert.equal(x ? x.frees.length + 1 : 0, best && best.played.length > 1 ? best.played.length : 0);
        if (!base) checked++;
      }
    }
  }
  assert(checked > 100, 'enough positions: ' + checked);
});

test('steps keep sets legal: add before you take', () => {
  // the run gets its 6 first, only then gives up the 3
  const table = [[t('r', 3), t('r', 4), t('r', 5)]], rack = [t('r', 6), t('b', 3), t('k', 3)];
  const p = R.explain('full', table, rack, [[t('r', 4), t('r', 5), t('r', 6)], [t('r', 3), t('b', 3), t('k', 3)]]);
  assert.deepEqual(p.steps.map(s => s.move), [[t('r', 6)], [t('r', 3), t('b', 3), t('k', 3)]]);
  assert(p.steps.every((_, k) => R.applySteps(table, rack, p.steps, k + 1).table.every(s => R.layout(s).ok)));
});

test('in full games every step moves each tile once and says truly how many sets it leaves broken', () => {
  const rnd = rng(9);
  for (let g = 0; g < 6; g++) {
    const d = R.deck(rnd), ps = [0, 1].map(() => ({ r: d.splice(0, 14), o: false })); let T = [];
    for (let k = 0; k < 60 && d.length; k++) {
      const p = ps[k % 2], b = R.plans(T, p.r, p.o).find(x => x.best);
      if (!b) { p.r.push(d.pop()); continue; }
      const moved = b.steps.flatMap(s => s.move); assert.equal(new Set(moved).size, moved.length);
      b.steps.forEach((s, i) => assert.equal(R.applySteps(T, p.r, b.steps, i + 1).table.filter(x => !R.layout(x).ok).length, s.loose));
      const z = R.applySteps(T, p.r, b.steps); T = z.table; p.r = z.rack; p.o = true; if (!p.r.length) break;
    }
  }
});

test('a step never leaves strangers in the set it builds', () => {
  const T = x => x === 'J' ? 104 : t(x[0], +x.slice(1)), S = x => x.split(' ').map(T);
  // each of these once put new tiles among old ones that had to leave a step later
  const hard = [['r7 k7 o7|o6 r6 k6', 'r5 r8 o5 k8'], ['b6 r6 k6|k1 k2 k3 k4 k5|o1 o2 J', 'r2 o6'], ['r2 k2 o2 b2|b11 J b13|b8 b9 b10|r10 r11 r12 r13|J o12 o13', 'k1 k4 k12'], ['o2 r2 k2 b2|k3 k4 k5|b5 b6 b7 b8 b9 b10|o5 o6 o7', 'r7 k6']];
  const look = (table, rack, list) => { for (const pl of list) pl.steps.forEach((s, k) => {
    const set = R.applySteps(table, rack, pl.steps, k + 1).table.find(x => x.includes(s.tiles[0]));
    assert(R.layout(set).ok, JSON.stringify({ table, rack, step: k + 1, set }));
  }); return list; };
  for (const [a, b] of hard) assert(look(a.split('|').map(S), S(b), R.plans(a.split('|').map(S), S(b), true)).length);
  let n = 0;
  for (let g = 0; g < 16; g++) {
    const d = R.deck(rng(500 + g)), ps = [0, 1, 2].map(() => ({ rack: d.splice(0, 14), open: false })); let table = [];
    for (let i = 0, pass = 0; pass < 3; i = (i + 1) % 3) {
      const p = ps[i], list = look(table, p.rack, R.plans(table, p.rack, p.open, ps.some(q => q !== p && q.rack.length < 4))), b = list.find(x => x.best); n += list.length;
      if (b) { ({ table, rack: p.rack } = R.applySteps(table, p.rack, b.steps)); p.open = true; pass = 0; if (!p.rack.length) break; } else if (d.length) { p.rack.push(d.pop()); pass = 0; } else pass++;
    }
  }
  assert(n > 300);
});

test('sw.js carries the version of the files it serves (run: node stamp.js)', () => {
  const { fingerprint, stamped } = require('../stamp.js');
  assert.equal(stamped(), fingerprint());
});
