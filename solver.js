/* Solve my table: enter the rack and table of a real game, get the best play as steps.
   Runs inside the game (index.html) and on its own page (solver.html). A tile is stored as the id of
   its first copy (colour * 26 + number - 1, joker 104); real ids are dealt out when needed. */
var RackSolver = root => {
const R = Rummi, { cls, mini, faceOf, strip } = Tiles, KEY = 'rack-fox-solver-1', NEW = -1;
const NAMES = ['Red', 'Blue', 'Orange', 'Black'];
const first = id => R.isJ(id) ? 104 : R.col(id) * 26 + R.num(id) - 1;
const blank = () => ({ rack: [], sets: [], open: true, at: 'rack' });
const T = (c, ...n) => n.map(x => c * 26 + x - 1);
const EXAMPLE = { rack: [...T(0, 6, 11), ...T(1, 3), ...T(3, 3, 12)], sets: [T(0, 3, 4, 5), [...T(0, 9), ...T(1, 9), ...T(2, 9), ...T(3, 9)], T(3, 9, 10, 11)], open: true, at: 'rack' };
let s = blank(), color = 0, answer = null, pick = 0, past = [], more = '';
try { const k = JSON.parse(localStorage.getItem(KEY)); if (k && Array.isArray(k.rack) && Array.isArray(k.sets)) s = { ...blank(), ...k }; } catch {}

const used = k => [...s.rack, ...s.sets.flat()].filter(x => x === k).length;
/* real ids: the second copy of a kind gets the second id */
function deal() {
  const n = {}, id = k => k + (n[k] = (n[k] || 0) + 1, n[k] > 1 ? (k === 104 ? 1 : 13) : 0);
  return { table: s.sets.map(x => x.map(id)), rack: s.rack.map(id) };
}
const legal = x => R.layout(x).ok;
const change = f => { past.push(JSON.stringify(s)); past = past.slice(-60); more = ''; f(); answer = null; s.sets = s.sets.map((x, i) => [x, i]).filter(([x, i]) => { if (!x.length && s.at > i) s.at--; else if (!x.length && s.at === i) s.at = NEW; return x.length; }).map(([x]) => x); draw(); };
function add(k) {
  if (used(k) > 1) return;
  if (!R.isJ(k)) color = R.col(k);
  change(() => {
    if (s.at === 'rack') return s.rack.push(k);
    const now = s.sets[s.at];
    // a finished set that this tile cannot join: it must be the start of the next one
    if (!now || legal(now) && !legal([...now, k])) { s.sets.push([k]); s.at = s.sets.length - 1; }
    else s.sets[s.at] = [...now, k];
  });
}
/* the tiles most likely to come next in the set being entered */
function likely() {
  const x = s.sets[s.at]; if (s.at === 'rack' || !x) return [];
  const all = [...Array(4)].flatMap((_, c) => [...Array(13)].map((_, i) => c * 26 + i)).filter(k => used(k) < 2);
  if (x.length > 1) return all.filter(k => legal([...x, k])).slice(0, 6);
  const [t] = x; if (R.isJ(t)) return [];
  return all.filter(k => R.num(k) === R.num(t) && R.col(k) !== R.col(t) || R.col(k) === R.col(t) && Math.abs(R.num(k) - R.num(t)) === 1);
}
function solve() {
  const { table, rack } = deal(), list = R.plans(table, rack, s.open, false);
  const top = list.findIndex(p => p.best); pick = Math.max(0, top);
  answer = { table, rack, list };
  draw(); root.querySelector('.sv-top')?.scrollIntoView({ block: 'start' }); root.querySelector('[data-sv=edit]')?.focus({ preventScroll: true });
}

const tile = (id, act, note) => `<button class="tile ${cls(id)}" ${act} aria-label="${R.name(id)}${note}">${faceOf(id)}</button>`;
function editor() {
  const { table, rack } = deal(), bad = table.filter(x => !legal(x)).length, next = likely(), inRack = s.at === 'rack';
  const count = rack.length + table.flat().length, key = k => `<button class="tile ${cls(k)}" data-sv="add" data-k="${k}"${used(k) > 1 ? ' disabled' : ''} aria-label="Add ${R.name(k)}">${faceOf(k)}</button>`;
  const why = !rack.length ? 'Add the tiles on your rack.' : bad ? `${bad === 1 ? 'One set is' : bad + ' sets are'} not legal yet.` : '';
  return `<div class="sv-edit"><div class="sv-top">
    <div class="sv-line"><p>Tap a placed tile to remove it.</p>
      <button data-sv="undo"${past.length ? '' : ' disabled'}>Undo</button>${count ? '<button data-sv="clear">Clear</button>' : '<button data-sv="example">Try an example</button>'}</div>
    <div class="sv-rack${inRack ? ' on' : ''}" data-sv="at" data-i="rack"><button class="sv-name" data-sv="at" data-i="rack" aria-pressed="${inRack}">Your rack${rack.length ? ` (${rack.length})` : ''}</button><div>${R.sortTiles(rack).map(t => tile(t, `data-sv="drop" data-i="rack" data-k="${first(t)}"`, ', remove')).join('') || '<span>Which tiles do you hold?</span>'}</div></div>
    <div class="sv-line"><span id="sv-open">Have you made your first 30?</span><div class="seg" role="group" aria-labelledby="sv-open"><button data-sv="open" data-v="1" class="${s.open ? 'on' : ''}" aria-pressed="${s.open}">Yes</button><button data-sv="open" data-v="" class="${s.open ? '' : 'on'}" aria-pressed="${!s.open}">Not yet</button></div></div>
    <div class="sv-table"><b class="sv-name">On the table${table.length ? ` (${R.plural(table.length, 'set')})` : ''}</b><div>${table.map((x, i) => { const L = R.layout(x); return `<div class="sv-set${s.at === i ? ' on' : ''}${L.ok ? '' : ' bad'}" data-sv="at" data-i="${i}">${L.order.map(t => tile(t, `data-sv="drop" data-i="${i}" data-k="${first(t)}"`, ', remove')).join('')}<button class="sv-more" data-sv="at" data-i="${i}" aria-pressed="${s.at === i}" aria-label="Add tiles to set ${i + 1}">+</button>${L.ok ? '' : `<small>${L.reason}</small>`}</div>`; }).join('')}<button class="sv-new${s.at === NEW ? ' on' : ''}" data-sv="at" data-i="${NEW}" aria-pressed="${s.at === NEW}">New set</button></div></div></div>
    <div class="sv-pad">
      <div class="sv-next">${next.length ? `<span>Next?</span>${next.map(key).join('')}` : `<span>${inRack ? 'Adding to your rack' : s.at === NEW ? 'Adding a new table set' : 'Adding to this set'}</span>`}</div>
      <div class="sv-colors">${NAMES.map((n, c) => `<button class="c${c}" data-sv="color" data-c="${c}" aria-pressed="${c === color}"><i></i>${n}</button>`).join('')}${key(104)}</div>
      <div class="sv-keys">${NAMES.map((n, c) => `<div class="${c === color ? 'now' : ''}">${[...Array(13)].map((_, i) => key(c * 26 + i)).join('')}</div>`).join('')}</div>
      <div class="sv-go"><p role="status">${more || why}</p><button class="main" data-sv="solve"${why ? ' disabled' : ''}>Show best play</button></div>
    </div></div>`;
}
function result() {
  const { table, rack, list } = answer, p = list[pick], hit = p && new Set(p.played);
  const back = '<button data-sv="edit">Edit tiles</button>';
  if (!p) {
    const o = s.open ? null : R.openingSets(rack), d = R.draws(table, rack, s.open).slice(0, 10);
    return `<div class="sv-top sv-none"><h3>No play: draw a tile</h3><p>${s.open ? 'None of your tiles fit, even after rearranging the table.' : `Your rack reaches ${o.sum} of the 30 points you need to open.`}</p>${d.length ? `<h3>Tiles that would let you play</h3><p>${d.map(x => mini(x.id)).join('')}</p>` : ''}<div class="act">${back}</div></div>`;
  }
  return `<div class="sv-top sv-answer"><div>
    <h3 role="status">${p.wins ? 'You can win now' : `Play ${R.plural(p.played.length, 'tile')}`}</h3>
    <div class="opts">${list.map((o, i) => `<button class="opt${i === pick ? ' on' : ''}" data-sv="pick" data-i="${i}" aria-pressed="${i === pick}"><b>${o.spends ? 'Use the joker' : o.title}${o.best ? '<mark>Best</mark>' : o.spends ? '<mark class="no">Better saved</mark>' : ''}</b><em>${o.played.length}</em><span class="t">${R.sortTiles(o.played).map(mini).join('')}</span></button>`).join('')}</div>
    <ol class="steps">${p.steps.map((x, i) => strip(x, i)).join('')}</ol></div>
    <div><h3>The table after your play</h3><div class="sv-after">${p.sets.map(x => `<span>${R.layout(x).order.map(t => mini(t).replace('class="m', hit.has(t) ? 'class="m up' : 'class="m')).join('')}</span>`).join('')}</div>
    <h3>Left on your rack</h3><p>${p.left.length ? R.sortTiles(p.left).map(mini).join('') : 'Nothing. You win.'}</p>
    <div class="act"><button class="main" data-sv="played">I played this</button>${back}</div>
    <p class="fine">“I played this” updates the tiles, ready for your next turn. Then change what the others did.</p></div></div>`;
}
function draw() {
  root.classList.add('sv'); const at = document.activeElement, f = root.contains(at) ? { ...at.dataset } : null;
  root.innerHTML = answer ? result() : editor();
  if (!answer) root.querySelector('.sv-set.on,.sv-new.on,.sv-rack.on')?.scrollIntoView({ block: 'nearest' });
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  if (f?.sv) [...root.querySelectorAll('button')].find(b => !b.disabled && b.dataset.sv === f.sv && b.dataset.k === f.k && b.dataset.i === f.i && b.dataset.c === f.c && b.dataset.v === f.v)?.focus({ preventScroll: true });
}
root.addEventListener('click', e => {
  const b = e.target.closest('[data-sv]'); if (!b || b.disabled) return; e.stopPropagation();
  const d = b.dataset, i = d.i === 'rack' ? 'rack' : +d.i;
  if (d.sv === 'add') add(+d.k);
  else if (d.sv === 'at') { s.at = i; draw(); }
  else if (d.sv === 'drop') change(() => { const x = i === 'rack' ? s.rack : s.sets[i]; x.splice(x.indexOf(+d.k), 1); s.at = i; });
  else if (d.sv === 'color') { color = +d.c; draw(); }
  else if (d.sv === 'open') change(() => s.open = !!d.v);
  else if (d.sv === 'undo') { s = JSON.parse(past.pop()); draw(); }
  else if (d.sv === 'clear') change(() => s = blank());
  else if (d.sv === 'example') change(() => s = JSON.parse(JSON.stringify(EXAMPLE)));
  else if (d.sv === 'solve') solve();
  else if (d.sv === 'edit') { answer = null; draw(); }
  else if (d.sv === 'pick') { pick = i; draw(); }
  else if (d.sv === 'played') { const p = answer.list[pick]; change(() => { s.sets = p.sets.map(x => R.layout(x).order.map(first)); s.rack = p.left.map(first); s.open = true; s.at = NEW; more = 'Updated. Add what the others play.'; }); }
});
draw();
return { show: draw };
};
