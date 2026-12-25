{
const R = Rummi, $ = s => document.querySelector(s), KEY = 'rummi-practice-1';
const { label, cls, mini, rich, faceOf, plain, strip } = Tiles, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const CAST = [
  { n: 'Pebble', l: 'easy' }, { n: 'Juno', l: 'medium' }, { n: 'Atlas', l: 'hard' }
];
const FACE = {
  Pebble: '<circle cx="24" cy="26" r="20" fill="#7a9a5a"/><path d="M4 26a20 20 0 0 1 40 0z" fill="#59763f"/><path d="M14 12l6 7 8 0 6-7M20 19l-3 7M28 19l3 7" stroke="#415a2c" stroke-width="2" fill="none"/><ellipse cx="24" cy="33" rx="13" ry="10" fill="#c5dc9c"/><circle cx="19" cy="31" r="2.4"/><circle cx="29" cy="31" r="2.4"/><path d="M19 37q5 3 10 0" stroke="#111" stroke-width="1.8" fill="none"/>',
  Juno: '<path d="M7 5l12 9h10L41 5l1 22L24 45 6 27z" fill="#e8762c"/><path d="M29 14L41 5l1 22-18 18z" fill="#c95d1b"/><path d="M6 27l12 1 6 9 6-9 12-1-18 18z" fill="#fff3e2"/><circle cx="17" cy="23" r="2.4"/><circle cx="31" cy="23" r="2.4"/><circle cx="24" cy="38" r="3"/>',
  Atlas: '<path d="M7 6l9 5h16l9-5v20a17 19 0 0 1-34 0z" fill="#7b5ea7"/><path d="M41 6v20a17 19 0 0 1-17 19V11h8z" fill="#62488c"/><circle cx="16" cy="22" r="8.5" fill="#fff"/><circle cx="32" cy="22" r="8.5" fill="#fff"/><circle cx="17" cy="22" r="4"/><circle cx="31" cy="22" r="4"/><path d="M20 28h8l-4 7z" fill="#ffc23f"/>'
};
// guide: draw the plan on the table. away: the player went their own way this turn.
let guide = false, away = false, manual = [], placed = new Set();
let rackTurn = '', dropAt = null, freshAt = null;
let sure = 0, sureOff = 0; const unsure = () => { sure = 0; clearTimeout(sureOff); };
let tour = null, toured = true;                    // the tutorial, and whether it was finished or skipped
let seenStep = '', drag = null, skip = false;
let G, cfg = { n: 2, l: 'mixed', t: 90 }, mode = 'full', sel = new Set(), list = [], pick = 0, where = false, job = 0, started = false, moved = new Set(), sortBy = 'color';

/* ---------- icons: [name, drawing]. The name is the tooltip and what screen readers say ---------- */
const ICON = {
  reset: ['Reset turn', '<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 3.500v5h5"/>', 'Reset'],
  number: ['Set by number', '<path d="M9.500 4l-2 16M16.500 4l-2 16M4.500 9h16M3.500 15h16"/>', 'By number'],
  color: ['Set by colour', '<path d="M12 3a9 9 0 0 0 0 18c1.500 0 2.100-1 1.700-2.200-.5-1.500.4-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><g fill="currentColor"><circle cx="7.500" cy="12" r=".7"/><circle cx="10" cy="7.800" r=".7"/><circle cx="14.800" cy="8" r=".7"/></g>', 'By colour'],
  coach: ['Coach: tap or slide up to see every plan', '<path d="M9 17.500c0-2-3.500-3.500-3.500-8a6.500 6.500 0 0 1 13 0c0 4.500-3.500 6-3.500 8zM9.500 21h5"/>', 'Coach'],
  pause: ['Pause (P)', '<path d="M8 5v14M16 5v14"/>'],
  resume: ['Resume (P)', '<path d="M7 4l12 8-12 8z" fill="currentColor"/>'],
  lock: ['Has not opened yet', '<rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'],
  tips: ['Tips', '<circle cx="12" cy="12" r="9"/><path d="M9.300 9.600a2.700 2.700 0 1 1 4 2.300c-.9.5-1.300 1-1.300 1.900M12 16.900v.1"/>', 'Tips'],
  solve: ['Solve a real table', '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 12.500l3 3 5-6.500"/>', 'Solve'],
  fresh: ['New game', '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>', 'New<i> game</i>']
};
const icon = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[k][1]}</svg>`;
function face(q, k) { const b = $(q); if (b.dataset.icon === k) return; b.dataset.icon = k; b.innerHTML = icon(k) + (ICON[k][2] ? `<span class="lb">${ICON[k][2]}</span>` : ''); b.title = ICON[k][0]; b.setAttribute('aria-label', ICON[k][0].replace(' (P)', '')); }
for (const [q, k] of [['#reset', 'reset'], ['#tips', 'tips'], ['#new', 'fresh'], ['#solver', 'solve']]) face(q, k);
$('#legend').innerHTML = ['reset', 'number', 'color', 'coach', 'pause', 'lock', 'tips', 'solve', 'fresh'].map(k => `<li class="k-${k}">${icon(k)}${ICON[k][0].replace(' (P)', '')}</li>`).join('');

/* ---------- drawing ---------- */
const mmss = s => s >= 60 ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : `0:${String(Math.max(0, s)).padStart(2, '0')}`;
const best = () => list.find(p => p.best);
const small = () => innerWidth <= 940;
// On phones there is no side panel, so "guide" without the drawing on the table is simply off
const help = () => small() && mode === 'full' && !guide ? 'off' : mode;
const plan = () => guide && !away && mode === 'full' && myTurn() ? list[pick] : null;
const current = () => { const p = plan(); if (!p) return null; const i = progress(p).indexOf(false); return i < 0 ? null : { ...p.steps[i], i, of: p.steps.length, plan: p }; };
const ghost = id => `<span class="tile g ${cls(id)}" data-g="${id}">${faceOf(id)}</span>`;
const me = () => G.ps[0], myTurn = () => G.turn === 0 && !G.over;
const tileBtn = (id, more = '', step) => `<button class="tile ${cls(id)}${sel.has(id) ? ' sel' : ''} ${more}" data-id="${id}" aria-pressed="${sel.has(id)}" aria-label="${R.name(id)}${step ? ', step ' + step : ''}">${faceOf(id)}${step ? `<em>${step}</em>` : ''}</button>`;

/* The table, with the current step drawn into it: glowing tiles to take, ghost tiles where they go */
function tableHTML(cur, turn, base) {
  const need = new Set(cur ? cur.tiles : []), lend = turn && where && mode === 'hint' ? lending() : new Set();
  const grown = growing(cur), items = G.table.map((s, i) => ({ tiles: i === grown ? cur.tiles : s, i }));
  if (cur && grown < 0) items.push({ tiles: cur.tiles, ghost: true });
  if (turn) items.push({ tiles: [], fresh: true });         // where chosen tiles will land. In view only once some are chosen, or on an empty table
  const box = place(items);
  return `<div class="field" style="height:${box.height}px">` + items.map((it, n) => {
    const at = `style="left:${it.px}px;top:${it.py}px${it.wrap ? ';width:100%;flex-wrap:wrap' : ''}"`;
    if (it.fresh) return `<button class="fresh${sel.size ? ' on' : G.table.length ? ' rest' : ''}" ${at} data-put="new"${sel.size ? '' : ' disabled'}>New set</button>`;
    if (it.ghost) return `<button class="set gset" ${at} data-do="step" aria-label="Do step ${cur.i + 1}. ${plain(cur.text)}"><b class="tag"><u>${cur.i + 1}</u>${cur.shape === 'run' ? 'Run' : 'Group'}</b>${cur.tiles.map(ghost).join('')}</button>`;
    const i = it.i, s = G.table[i], L = R.layout(s), hit = s.filter(t => need.has(t)), rest = s.filter(t => !need.has(t)), grow = i === grown;
    const inner = grow ? cur.tiles.map(t => s.includes(t) ? tileBtn(t) : `<button class="tile g ${cls(t)}" data-g="${t}" data-do="step" aria-label="Add ${R.name(t)} here">${faceOf(t)}</button>`).join('')
      : L.order.map(t => tileBtn(t, (need.has(t) || glows(t) ? 'go ' : '') + (lend.has(t) ? 'hint ' : '') + (moved.has(t) || turn && base.has(t) ? 'mine' : ''))).join('');
    let note = '';
    if (cur && !grow && hit.length && rest.length) {
      const later = cur.plan.steps.findIndex((x, k) => k > cur.i && x.tiles.some(t => rest.includes(t)));
      note = R.layout(rest).ok ? '<b class="tag ok">✓ rest is legal</b>' : later >= 0 ? `<b class="tag">rest: step ${later + 1}</b>` : '';
    }
    const can = turn && sel.size && !s.every(t => sel.has(t));
    return `<div class="set${L.ok || grow || !turn ? '' : ' bad'}${cur && !hit.length && L.ok ? ' dim' : ''}${grow ? ' grow' : ''}${can ? ' can' : ''}${it.right ? ' right' : ''}" ${at} data-set="${i}" data-r="${L.ok ? '' : L.reason}">${grow ? `<b class="tag"><u>${cur.i + 1}</u>${cur.type === 'add' ? 'Add' : cur.shape === 'run' ? 'Run' : 'Group'}</b>` : note}${inner}${can ? `<button class="put" data-put="${i}" aria-label="Add here">+</button>` : ''}</div>`;
  }).join('') + '</div>';
}
/* The set the current step builds on: the largest one whose tiles all belong to the step.
   That may be a set it extends, what is left of a set, or one the player has begun. */
const growing = cur => cur ? cur.home?.length && G.table.some(s => faces(s) === faces(cur.home)) ? G.table.findIndex(s => faces(s) === faces(cur.home) && s.some(t => cur.tiles.includes(t))) : G.table.reduce((b, s, i) => s.every(t => cur.tiles.includes(t)) && (b < 0 || s.length > G.table[b].length) ? i : b, -1) : -1;

/* ---------- A desk where things stay put ----------
   Sets have fixed spots, measured in half tiles across and rows down. A set keeps the spot
   it shares most tiles with. It moves only if it no longer fits there, and then as little as
   possible. New sets take the first gap, leaving room for one more tile where they can. */
const probe = () => $('#probe').offsetWidth, padding = () => $('#probe').offsetHeight;   // tile width, space between rows
function place(items) {
  const el = $('#table'), cs = getComputedStyle(el), wide = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const t = probe(), half = (t + 3) / 2, tall = Math.round(t * 1.32) + padding(), cols = Math.max(9, Math.floor((wide + 6) / half));
  if (G.cols !== cols) { G.spots = []; G.cols = cols; }        // new screen shape: lay the table afresh
  const seen = Math.max(3, Math.floor(el.clientHeight / tall)), old = (G.spots || []).slice(), full = [];
  for (const it of items) { const n = it.fresh ? 3 : Math.max(3, it.tiles.length); it.w = n * 2 + 1; it.h = 1; if (it.w > cols) { it.h = Math.ceil(n / Math.floor((cols - 1) / 2)); it.w = cols; it.wrap = true; } }
  const free = (x, y, w, h) => x >= 0 && y >= 0 && x + w <= cols && !full.some(f => x < f.x + f.w && f.x < x + w && y < f.y + f.h && f.y < y + h);
  const put = (it, x, y) => { it.x = x; it.y = y; full.push(it); };
  // who inherits which old spot: largest overlap first
  const pairs = [];
  items.forEach(it => old.forEach((o, k) => { const n = it.tiles.filter(a => o.tiles.includes(a)).length; if (n) pairs.push({ it, k, n: n - (it.ghost ? .5 : 0) }); }));
  pairs.sort((a, b) => b.n - a.n);
  const taken = new Set();
  for (const { it, k } of pairs) if (!it.was && !taken.has(k)) { it.was = old[k]; taken.add(k); }
  const near = (it, from) => {
    let pick = null, cost = Infinity;
    for (let y = 0; y < 60 && Math.abs(y - from.y) * 6 < cost || y <= from.y; y++) for (let x = 0; x + it.w <= cols; x++) {
      const c = Math.abs(y - from.y) * 6 + Math.abs(x - from.x); if (c < cost && free(x, y, it.w, it.h)) { cost = c; pick = [x, y]; }
    }
    return pick;
  };
  const gap = it => {
    for (const [room, rows] of [[2, seen], [0, seen], [2, 99]]) for (let y = 0; y < rows; y++) for (let x = 0; x + it.w <= cols; x++)
      if (free(x, y, it.w, it.h) && free(x, y, Math.min(it.w + room, cols - x), it.h) && (!room || !x || free(x - room, y, room, it.h))) return [x, y];
    return [0, full.reduce((a, f) => Math.max(a, f.y + f.h), 0)];
  };
  const kept = items.filter(it => it.was && !it.ghost), rest = items.filter(it => !kept.includes(it));
  kept.sort((a, b) => (a.tiles.length > a.was.tiles.length) - (b.tiles.length > b.was.tiles.length));
  for (const it of kept) if (free(it.was.x, it.was.y, it.w, it.h)) put(it, it.was.x, it.was.y); else put(it, ...(near(it, it.was) || gap(it)));
  for (const it of rest) {
    const src = it.ghost ? items.find(o => o.i >= 0 && o.x !== undefined && G.table[o.i].some(a => it.tiles.includes(a))) : null;
    const want = it.i >= 0 && dropAt ? { x: Math.round(dropAt.x / half - it.tiles.length - .5), y: Math.max(0, Math.floor(dropAt.y / tall)) } : it.i >= 0 && freshAt && it.tiles.some(a => placed.has(a)) ? freshAt : it.ghost && it.was?.ghost ? it.was : src;
    put(it, ...(want && near(it, want) || gap(it)));
  }
  dropAt = null; const f = items.find(it => it.fresh); freshAt = f ? { x: f.x, y: f.y } : null;
  G.spots = items.filter(it => !it.fresh).map(it => ({ tiles: it.tiles.slice(), x: it.x, y: it.y, ghost: it.ghost }));
  for (const it of items) { it.px = Math.round(it.x * half); it.py = it.y * tall + 14; it.right = it.x > cols / 2; }
  return { height: Math.max(...items.map(it => (it.y + it.h) * tall), 0) + 14 };
}

/* Arrows from each source to its ghost tile */
function arrows() {
  const svg = $('#arrows'), cur = current(); if (!cur || drag?.el) { svg.innerHTML = ''; return; }
  const box = els => { const b = els.map(e => e.getBoundingClientRect()); return { l: Math.min(...b.map(x => x.left)), r: Math.max(...b.map(x => x.right)), t: Math.min(...b.map(x => x.top)), b: Math.max(...b.map(x => x.bottom)) }; };
  const tile = t => $(`.tile[data-id="${t}"]`), aim = t => $(`.tile[data-g="${t}"]`), out = [];
  const add = (ids, rack) => {
    const from = ids.map(tile).filter(Boolean), to = ids.map(aim).filter(Boolean); if (!from.length || !to.length) return;
    const a = box(from), b = box(to), lid = $('.rackbox').getBoundingClientRect().top;
    if (b.t > lid - 10 || !rack && a.t > lid - 10) return;      // hidden behind the rack on a phone
    const up = a.t > b.b - 4, down = a.b < b.t + 4;
    const top = $(`.tile[data-g="${ids[0]}"]`).closest('.set').getBoundingClientRect().top - 8, x1 = (a.l + a.r) / 2, x2 = (b.l + b.r) / 2;
    let d;
    if (up || down) { const y1 = rack ? Math.max(lid - 2, b.b + 28) : up ? a.t - 2 : a.b + 4, y2 = up ? b.b + 9 : top, m = (y1 + y2) / 2; d = `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}`; }
    else { const h = Math.min(a.t, top); d = `M${x1} ${a.t - 2}C${x1} ${h - 34} ${x2} ${h - 34} ${x2} ${top}`; }
    out.push(`<path class="${rack ? 'fr' : 'ft'}" d="${d}" marker-end="url(#${rack ? 'hr' : 'ht'})"/>`);
  };
  const own = new Set(me().rack);
  cur.tiles.filter(t => own.has(t)).forEach(t => add([t], true));
  const g = growing(cur);
  if (cur.type !== 'add') G.table.forEach((s, i) => { if (i === g) return; const h = s.filter(t => cur.tiles.includes(t)); if (h.length) add(h, false); });
  const head = (id, c) => `<marker id="${id}" class="${c}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z"/></marker>`;
  svg.innerHTML = `<defs>${head('hr', 'fr')}${head('ht', 'ft')}</defs>` + out.join('');
}

/* Tiles that change zone (rack, table, an opponent's hand, the pool) cross the screen on a layer of
   their own, because the rack and the table both cut off what leaves them. */
const landed = new Map();                          // where dragged tiles were let go
function fly(list) {
  const box = $('#fly'), slow = G.turn > 0;
  list.forEach(([e, a, b], i) => {
    const c = document.createElement('span'), s = getComputedStyle(e), time = { duration: slow ? 420 : 240, delay: slow ? Math.min(i * 60, 240) : 0, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' };
    c.className = e.className; c.innerHTML = e.innerHTML;
    c.style.cssText = `position:absolute;left:${b.x}px;top:${b.y}px;width:${b.width}px;height:${b.height}px;font-size:${s.fontSize};--t:${b.width}px`;
    box.append(c);
    const x = a.x + a.width / 2 - b.x - b.width / 2, y = a.y + a.height / 2 - b.y - b.height / 2;
    c.animate([{ transform: `translate(${x}px,${y}px) scale(${Math.min(1, a.width / b.width)})` }, { transform: 'none' }], time).finished?.then(() => c.remove(), () => {});
    e.animate([{ opacity: 0 }, { opacity: 0 }], { ...time, easing: 'linear' });
  });
}
// in the tutorial: tiles of the lesson's goal that still have to move
const glows = t => { const g = !tour || tour.done ? null : tour.step.goal; return !!g?.includes(t) && !G.table.some(s => s.includes(t) && s.every(x => g.includes(x))); };
function draw() {
  if (hurry && G.turn && !G.over) return;
  $('#fly').textContent = '';
  const inRack = new Set([...document.querySelectorAll('#rack .tile')].map(e => e.dataset.id));
  const old = new Map(), focus = document.activeElement?.dataset?.id;
  if (!calm) document.querySelectorAll('.tile[data-id]').forEach(e => old.set(e.dataset.id, e.getBoundingClientRect()));
  const base = new Set(G.base.rack), st = R.check(G.base, G.table, me().rack, me().open), turn = myTurn(), cur = current(), pl = plan();
  $('#foes').innerHTML = G.ps.slice(1).map((p, i) => `<div class="foe${G.turn === i + 1 && !G.over ? ' on' : ''}${p.rack.length <= 3 ? ' low' : ''}"><svg viewBox="0 0 48 48" aria-hidden="true">${FACE[p.name]}</svg><div><b>${p.name}</b><span>${p.rack.length}<s> ${p.rack.length === 1 ? 'tile' : 'tiles'}</s><i>, ${p.level}${p.open ? '' : ', not open'}</i>${p.open ? '' : `<u title="Not open yet">${icon('lock')}</u>`}</span></div></div>`).join('');
  $('#table').innerHTML = (G.table.length ? '' : `<p class="empty">${me().open ? 'The table is empty.' : 'Open with sets from your rack worth 30 or more.'}</p>`)
    + tableHTML(cur, turn, base);
  const hot = turn && mode === 'hint' && best() ? new Set(best().played) : new Set(), at = new Map();
  if (pl) pl.steps.forEach((s, i) => s.mine.forEach(t => at.set(t, i + 1)));
  const one = t => tileBtn(t, (moved.has(t) ? 'mine ' : '') + (hot.has(t) ? 'hint ' : '') + (cur?.tiles.includes(t) || glows(t) ? 'go' : ''), at.get(t));
  const kit = t => kits.findIndex(k => k.includes(t)), runs = [];
  for (const t of me().rack) { const k = kit(t), last = runs[runs.length - 1]; if (last && k >= 0 && last.k === k) last.t.push(t); else runs.push({ k, t: [t] }); }
  const rack = $('#rack'); if (rackTurn !== G.log[0]?.k + '/' + innerWidth) { rack.style.minHeight = ''; rackTurn = G.log[0]?.k + '/' + innerWidth; }
  rack.innerHTML = runs.map(g => g.k < 0 ? g.t.map(one).join('') : `<span class="kit">${g.t.map(one).join('')}</span>`).join('');
  rack.classList.toggle('many', G.base.rack.length > 16);
  rack.style.minHeight = rack.offsetHeight + 'px';   // the desk must not jump when the rack loses a row
  const end = $('#end');
  if (!turn || !st.idle) unsure();
  end.classList.toggle('sure', sure);
  // the pool count shows only where it matters: on the button that draws from it
  const n = G.pool.length, act = sure ? (n ? 'Draw anyway' : 'Pass anyway') : G.over ? 'Play again' : !turn ? 'Skip' : !st.idle ? 'End' : n ? `Draw (${n})` : 'Pass';
  end.textContent = act; end.setAttribute('aria-label', act === 'End' ? 'End turn' : act === 'Skip' ? 'Skip to your turn' : act.startsWith('Draw (') ? `Draw a tile, ${n} left` : act);
  end.classList.toggle('pulse', !!(turn && st.ok && (!pl || !cur)) || !!(turn && st.idle && help() === 'full' && !best()));
  end.classList.toggle('skip', act === 'Skip');
  end.disabled = !G.over && (turn ? !(st.ok || st.idle) : G.paused || hurry);
  $('#msg').textContent = G.over || (sure ? help() !== 'off' && best() ? `You can play ${R.plural(best().played.length, 'tile')}. Tap again to draw.` : 'Tap again to draw.' : G.paused ? `Paused.${turn ? ' Tiles still move.' : ''}` : !turn ? `${G.ps[G.turn].name} is ${busy === 'play' ? 'playing' : 'thinking'}.` : cur ? `Step ${cur.i + 1} of ${cur.of}: ${cur.type === 'add' ? 'fill the gap' : 'lay the set'}` : st.ok ? `${R.plural(st.played.length, 'tile')} down, all legal` : st.idle ? ((help() === 'full' || small() && help() === 'hint') && !best() ? `Best move: ${G.pool.length ? 'draw' : 'pass'}` : small() && hot.size ? `Play the ${hot.size === 1 ? '' : hot.size + ' '}pink ${hot.size === 1 ? 'tile' : 'tiles'}` : 'Your turn: tap or drag') : st.reason);
  $('#reset').disabled = !turn || st.idle;
  face('#sort', sortBy === 'color' ? 'number' : 'color');   // shows what a press does
  $('.rackbox').classList.toggle('paused', G.paused); $('#clock').disabled = !!G.over; $('#clock').setAttribute('aria-label', G.paused ? 'Resume the clock' : 'Pause the clock');
  // measure before any scrolling, so only tiles that really changed place slide
  const slides = [], flights = [];
  if (!calm && old.size) for (const e of document.querySelectorAll('.tile[data-id]')) {
    const t = e.dataset.id, was = old.get(t), here = !!e.closest('#rack'), b = e.getBoundingClientRect();
    const a = landed.get(t) || was || (moved.has(+t) ? $(here ? '#end' : '.foe.on')?.getBoundingClientRect() : null);
    if (!a || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 2) continue;
    if (landed.has(t) || !was || inRack.has(t) !== here) flights.push([e, a, b]); else slides.push([e, a.x - b.x, a.y - b.y]);
  }
  landed.clear();
  const aim = document.querySelector('.gset,.grow'), id = cur ? cur.i + '/' + pick + '/' + G.pool.length + G.ps.map(p => p.rack.length) : '';
  if (aim && id !== seenStep && started) aim.scrollIntoView({ block: 'nearest' });
  seenStep = id; arrows();
  let ani; for (const [e, x, y] of slides) ani = e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: getComputedStyle(e).transform }], { duration: 220, easing: 'ease-out' });
  fly(flights); ani?.finished?.then(arrows, () => {});
  if (focus) $(`.tile[data-id="${focus}"]`)?.focus({ preventScroll: true });
  aidBar(); pace(); clock(); coach(); save(); if (tour) tourCheck();
}

function clock() {
  const c = $('#clock'); c.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${G.paused ? 'M5 2l13 8-13 8z' : 'M4 2h4v16H4zM12 2h4v16h-4z'}"/></svg>` + (cfg.t ? mmss(Math.ceil(G.left)) : '∞');
  c.classList.toggle('low', !!cfg.t && G.left <= 10);
  const u = $('#pace u'); if (u) u.style.width = (1 - G.left / cfg.t) * 100 + '%';
  $('#pace').classList.toggle('low', !!cfg.t && G.left <= 10);
}
function pace() {
  const el = $('#pace'), p = plan(); el.hidden = !cfg.t; if (!cfg.t) return;
  const d = p ? progress(p) : [];
  el.innerHTML = (p ? `<span style="width:${5 / cfg.t * 100}%"></span>` + p.steps.map((s, i) => `<span class="${d[i] ? 'done' : i === d.indexOf(false) ? 'now' : ''}" style="width:${s.secs / cfg.t * 100}%"></span>`).join('') : '') + '<u></u>';
}

/* ---------- coach ---------- */
const faces = s => s.map(R.kind).sort().join();
function progress(p) {                            // steps already visible on the table
  let have = G.table.map(faces);
  if (have.slice().sort().join('|') === p.sets.map(faces).sort().join('|')) return p.steps.map(() => true);
  // table sets still exactly as they were are nobody's progress, even if a twin of them is planned
  const old = new Set(G.base.table.map(s => [...s].sort().join()));
  have = G.table.filter(s => !old.has([...s].sort().join())).map(faces);
  // one set can grow over several steps: find how far each has come
  const far = {};
  p.steps.forEach((s, i) => { if (s.site in far) return; far[s.site] = -1;
    for (let k = p.steps.length - 1; k >= i; k--) { const q = p.steps.slice(0, k + 1).filter(x => x.site === s.site).pop(); const at = q.then.map(faces).map(f => have.indexOf(f)).filter(x => x >= 0)[0]; if (at !== undefined) { have.splice(at, 1); far[s.site] = k; break; } } });
  return p.steps.map((s, i) => i <= far[s.site]).map((d, i, all) => d && !(i === all.length - 1 && all.every(Boolean)));   // all ticked but not the final table: redo the last
}
// The plan recommended when the player started moving. The turn is judged against that one.
const idle = () => R.check(G.base, G.table, me().rack, me().open).idle;
const goal = () => list[G.aim] || (best() ? list.find(p => !p.spends) : null);
/* Strongest plan that still fits the clock. After the first move it stays on the plan recommended
   then (G.aim), and leaves it only while that plan cannot be finished in time and another can. */
function advice() {
  const fits = p => { const d = progress(p); return !cfg.t || d.every(Boolean) || (G.left < cfg.t - 5 ? 0 : 5) + p.steps.reduce((a, s, k) => a + (d[k] ? 0 : s.secs), 0) <= G.left; };
  const kept = list[G.aim] && !idle();
  if (kept && fits(list[G.aim])) return G.aim;
  let top = -1; list.forEach((p, i) => { if (!p.spends && fits(p)) top = i; });
  return top < 0 && kept ? G.aim : top;
}
let lastAdvice = -2;
/* What to look for next time: the hardest idea this plan uses, shown on the player's own tiles.
   Which tiles to hold or hope for is left out: in test games only saving the joker mattered (README). */
function trick(p) {
  const legal = f => f.rest.length && R.layout(f.rest).ok, group = f => R.layout(f.all).type === 'group';
  const show = (ids, up) => `<span>${ids.map(t => mini(t).replace('class="m', up.includes(t) ? 'class="m up' : 'class="m')).join('')}</span>`;
  const takes = p.steps.flatMap(s => s.from), fed = p.steps.flatMap((s, i) => s.type !== 'add' ? [] : p.steps.slice(i + 1).flatMap(x => x.from).filter(f => legal(f) && s.mine.some(t => f.rest.includes(t))))[0];
  if (fed) return ['Add a tile first, and the set can spare another.', show(fed.all, fed.tiles)];
  const four = takes.find(f => legal(f) && group(f)); if (four) return ['A group of four can spare any one tile.', show(four.all, four.tiles)];
  const end = takes.find(f => legal(f) && !group(f)); if (end) return ['A run of four or more can spare an end.', show(end.all, end.tiles)];
  if (takes.length) return ['A set can break up if every tile finds a new home.', show(takes[0].all, takes[0].tiles)];
  const add = p.steps.find(s => s.type === 'add');
  if (add) return [add.shape === 'run' ? 'Check both ends of every run.' : 'A group of three has room for the missing colour.', show(add.tiles, add.mine)];
  return ['Check your rack for full sets before you look at the table.', ''];
}
/* The joker is the one tile worth holding, so the coach says why it is kept or spent */
function jokerNote(p) {
  const kept = (p ? p.left : G.base.rack).filter(R.isJ), spent = p ? p.played.filter(R.isJ) : [];
  const say = spent.length ? p.spends ? '<b>Better saved</b> for your winning move' : `<b>Spend it</b> ${p.wins ? 'to win now' : p.opening ? 'to reach 30 points' : 'an opponent is nearly out'}` : '<b>Save it</b> for your winning move';
  return kept.length || spent.length ? `<div class="jk">${(spent.length ? spent : kept).map(mini).join('')}<span>${say}</span></div>` : '';
}
/* Table tiles the best play touches */
const lending = () => new Set(best() ? best().steps.flatMap(s => [...(s.home || []), ...s.from.flatMap(f => f.tiles), ...(s.type === 'add' ? s.tiles.filter(t => !s.mine.includes(t)) : [])]).filter(t => !G.base.rack.includes(t)) : []);
const toggle = (act, on, text) => `<button class="switch" role="switch" aria-checked="${on}" data-do="${act}">${text}<i></i></button>`;
function coach() {
  const had = document.activeElement?.closest('#coach button')?.dataset; coachHTML();
  if (had) $(had.plan ? `#coach [data-plan="${had.plan}"]` : `#coach [data-do="${had.do}"]`)?.focus({ preventScroll: true });   // the panel is drawn afresh: keep the keyboard's place
}
function coachHTML() {
  document.querySelectorAll('#mode button').forEach(b => { b.classList.toggle('on', b.dataset.m === help()); b.setAttribute('aria-pressed', b.dataset.m === help()); });
  const box = $('#coach');
  document.body.classList.toggle('over', !!G.over); $('.chead h2').textContent = G.over ? 'Result' : 'Coach';
  if (G.over) { box.innerHTML = G.won === undefined ? `<p>${G.over}</p>${G.score}` : result(); return; }
  if (help() === 'off') { box.innerHTML = '<p>Coach is off. Choose Guide or Hint above for help.</p>'; return; }
  if (!myTurn()) { box.innerHTML = `<p>${G.ps[G.turn].name} is playing.</p>`; return; }
  const top = best();
  if (mode === 'hint') {
    box.innerHTML = top ? `<div class="big"><b>${top.played.length}</b><span>${top.played.length > 1 ? 'tiles' : 'tile'} can go, marked pink</span></div>${toggle('where', where, 'Show where they fit')}${where && !lending().size ? '<p class="cap">They make new sets without the table.</p>' : ''}`
      : '<div class="drawit"><span class="tile g">?</span><b>Draw a tile</b></div>';
    return;
  }
  const adv = lastAdvice = advice(), p = list[pick], tabs = list.length > 1 || list.length && !p;
  const opts = tabs ? Tiles.tabs(list, pick, i => `data-plan="${i}"`, adv, 'Best now', true) : '';
  let head = '';
  if (!top) {
    if (!me().open) { const o = R.openingSets(G.base.rack); head = `<div class="big"><b>${o.sum}</b><span>of 30 points to open</span></div><div class="meter"><i style="width:${Math.min(100, o.sum / .3)}%"></i></div>${o.sets.length ? `<p>${o.sets.flat().map(mini).join('')}</p>` : ''}`; }
    head += '<div class="drawit"><span class="tile g">?</span><b>Draw a tile</b></div>';
  }
  let left = cfg.t - 5, el = 5; const done = p ? progress(p) : [], now = done.indexOf(false);
  const on = !!plan();
  const off = now < 0 ? ' disabled' : '';
  // actions come before the steps and stay in view while a long list scrolls under them
  const acts = p ? `${Tiles.chosen(p, tabs ? '' : `${R.plural(p.played.length, 'tile')}, ${p.secs} s`)}${on && small() ? '' : toggle('guide', on, 'Show on table')}<div class="act"><button class="main" data-do="step"${off}>Do a step</button><button data-do="all"${off}>Do all</button></div>` : '';
  const steps = p ? `<ol class="steps">${p.steps.map((s, i) => { left -= s.secs; el += s.secs; return strip(s, i, done[i] ? 'done' : i === now ? 'now' : '', done[i] ? '' : cfg.t ? (left < 0 ? 'late' : mmss(left)) : el + ' s'); }).join('')}</ol>` : '';
  const tip = p ? trick(p) : null;
  box.innerHTML = head + opts + acts + steps + (p && p.wins ? '<div class="big"><b>0</b><span>left: you win</span></div>' : '') + jokerNote(p) + (tip ? `<div class="spot"><h3>Look for this next time</h3><p>${tip[0]}</p>${tip[1]}</div>` : '');
}

/* The history: who, what they did, the tiles. Open a row for the steps. */
function log(text, detail, more = {}) { G.log.unshift({ text, detail: detail || '', k: (G.log[0]?.k || 0) + 1, ...more }); G.log.length = Math.min(G.log.length, 40); drawLog(); }
const PERSON = '<circle cx="24" cy="24" r="20" fill="#ffd23f"/><circle cx="24" cy="19" r="7" fill="#7a5200"/><path d="M10 38a14 12 0 0 1 28 0 20 20 0 0 1-28 0z" fill="#7a5200"/>';
function drawLog() {
  const open = new Set([...document.querySelectorAll('#log details[open]')].map(d => d.dataset.k));
  const face = l => { const who = l.who || Object.keys(FACE).find(n => l.text.startsWith(n)) || 'You'; return `<svg viewBox="0 0 48 48" aria-hidden="true">${FACE[who] || PERSON}</svg>`; };
  const row = l => `${face(l)}<div><b>${rich(l.text)}</b>${l.note ? `<small class="${l.good ? 'good' : ''}">${l.note}</small>` : ''}${l.tiles ? `<span>${l.tiles.map(mini).join('')}</span>` : ''}</div>`;
  $('#log').innerHTML = G.log.map(l => `<li class="${l.tiles ? 'played' : ''}${l.end ? ' end' : ''}">${l.detail ? `<details data-k="${l.k}"${open.has(String(l.k)) ? ' open' : ''}><summary>${row(l)}</summary><div class="more">${rich(l.detail)}</div></details>` : `<div class="line">${row(l)}</div>`}</li>`).join('') || '<li class="none">No turns yet.</li>';
  const l = G.log[0]; $('#latest').innerHTML = l ? face(l) + `<span>${rich(l.text)}</span>` : '<span>No turns yet</span>';
}
const story = p => `<ol class="steps">${p.steps.map((s, i) => strip(s, i)).join('')}</ol>`;

/* ---------- moves by the player ---------- */
const snap = () => ({ table: G.table.map(s => s.slice()), rack: me().rack.slice(), spots: G.spots });
const put = s => { G.table = s.table.map(x => x.slice()); me().rack = restore(s.rack); if (s.spots) G.spots = s.spots; };
// Rack order is decided once (new turn, drawn tile, button press) and then kept, so
// playing or taking back a tile never reshuffles the others. kits = complete sets shown on a tray.
let kits = [];
const restore = r => { const at = t => { const i = manual.indexOf(t); return i < 0 ? 999 : i; }; return [...r].sort((a, b) => at(a) - at(b)); };
function arrange(r) {
  if (!sortBy) { kits = []; return restore(r); }
  const a = R.rackSets(r, sortBy), out = [...a.sets.flat(), ...a.rest];
  kits = a.sets; manual = [...out, ...(G ? G.base?.rack || [] : []).filter(t => !out.includes(t))];
  return out;
}
function move(ids, to) {
  if (!myTurn() || !ids.length) return;
  const own = new Set(G.base.rack);
  if (to === 'rack') ids = ids.filter(t => own.has(t) && !me().rack.includes(t));
  if (!ids.length) { sel.clear(); return draw(); }
  if (idle()) G.aim = advice();
  const cur = current(); if (cur && !ids.every(t => cur.tiles.includes(t))) away = true;
  ids.forEach(t => placed.add(t));
  const m = new Set(ids);
  G.table = G.table.map((s, i) => { s = s.filter(t => !m.has(t)); return i === to ? R.layout([...s, ...ids]).order : R.layout(s).order; });
  me().rack = me().rack.filter(t => !m.has(t));
  if (to === 'new') G.table.push(R.layout(ids).order);
  if (to === 'rack') me().rack = restore([...me().rack, ...ids]);
  G.table = G.table.filter(s => s.length); sel.clear(); draw();
}
function follow(all) {
  const p = list[pick]; if (!p) return;
  if (idle()) G.aim = advice();
  const d = progress(p), k = all ? p.steps.length : d.indexOf(false) + 1;
  put(R.applySteps(G.base.table, G.base.rack, p.steps, k));
  sel.clear(); draw();
}
/* Put rack tiles where the player drops them */
function reorder(ids, x, y) {
  const rest = me().rack.filter(t => !ids.includes(t)), next = [...document.querySelectorAll('#rack .tile')].find(e => { const b = e.getBoundingClientRect(); return !ids.includes(+e.dataset.id) && (y < b.top || y < b.bottom + 4 && x < b.left + b.width / 2); });
  const i = next ? rest.indexOf(+next.dataset.id) : rest.length;
  const now = [...rest.slice(0, i), ...ids, ...rest.slice(i)];
  manual = [...now, ...G.base.rack.filter(t => !now.includes(t))]; sortBy = ''; kits = []; me().rack = now; sel.clear(); draw();
}

/* ---------- turn flow ---------- */
let noticeOff = 0;
function notice(html) { const n = $('#notice'); n.innerHTML = html; n.classList.add('show'); clearTimeout(noticeOff); noticeOff = setTimeout(() => n.classList.remove('show'), 7000); }
let waitingFor = null;                             // an opponent's next action, held while paused
let hurry = false, skipAt = -1e9, soon = null, busy = false;   // Skip was pressed, and when; the timed action; a half-made play is on the table
/* An opponent's next action, after ms. It never lands while the player holds a tile.
   After Skip nothing waits: every opponent finishes at once, and only the player's new turn is drawn. */
const later = (f, ms) => {
  if (hurry && !drag && !G.paused) return f();
  const j = job; let timer = 0, over = false;
  const go = () => { if (over) return; if (j !== job) { over = true; return; } if (drag) { timer = setTimeout(go, 120); return; } over = true; if (G.paused) waitingFor = f; else f(); };
  timer = setTimeout(go, ms);
  soon = () => { clearTimeout(timer); go(); };
};
const skipAhead = () => { hurry = true; skipAt = performance.now(); soon?.(); };
function setPause(on) {
  if (G.over || G.paused === on) return;
  G.paused = on; if (!on) started = true;
  const f = waitingFor; if (!on) waitingFor = null;
  draw(); if (!on && f) f();
}
const danger = i => G.ps.some((p, k) => k !== i && p.rack.length <= 3);
function begin(resume) {
  sel.clear(); away = false; placed = new Set();
  if (!resume) { G.left = cfg.t; }
  if (G.turn === 0) {
    hurry = false;
    if (!resume) G.base = snap(); else me().rack = arrange(me().rack);
    list = R.plans(G.base.table, G.base.rack, me().open, danger(0));
    if (!resume || G.aim === undefined) { G.aim = -1; G.aim = advice(); }
    pick = best() ? Math.max(0, advice()) : -1;
    draw();
    if (!resume && !calm && G.log.length) $('#rack').animate([{ boxShadow: '0 0 0 3px #ffd23f' }, { boxShadow: '0 0 0 3px #ffd23f00' }], { duration: 900, easing: 'ease-out' });
  } else { G.base = { table: G.table.map(s => s.slice()), rack: me().rack.slice() }; draw(); later(npc, 300); }
}
function next() {
  busy = false;
  if (!G.ps[G.turn].rack.length) return finish(G.turn);
  if (G.pass >= G.ps.length) return finish(-1);
  G.turn = (G.turn + 1) % G.ps.length; begin();
}
function take(p) {
  if (!G.pool.length) { G.pass++; return null; }
  G.pass = 0; const t = G.pool.pop(); p.rack.push(t); return t;
}
function endTurn(timeout) {
  G.paused = false;                                // ending the turn starts play again
  let st = R.check(G.base, G.table, me().rack, me().open); const top = best(), ideal = goal(), n = ideal ? ideal.played.length : 0, more = top ? top.played.length : 0;
  moved = new Set();
  const compare = k => !n ? (k ? 'The coach would have saved the joker.' : 'Drawing was right.') : k >= more ? '✓ Best play' : k >= n ? `✓ Best in the time. ${more} possible with more` : `Best play: ${R.plural(n, 'tile')}`;
  if (st.ok) {
    me().rack = arrange(me().rack); me().open = true; G.pass = 0; G.stat.got += st.played.length; G.stat.max += Math.max(n, st.played.length);
    if (timeout) notice(`<b>Time’s up.</b> Your ${R.plural(st.played.length, 'tile')} stay on the table.`);
    log(`${timeout ? 'Time is up. ' : ''}You played ${R.plural(st.played.length, 'tile')}`, st.played.length < n ? story(ideal) : st.played.length < more ? story(top) : '', { who: 'You', tiles: R.sortTiles(st.played), note: compare(st.played.length), good: n && st.played.length >= n });
  } else {
    const back = !st.idle; put(G.base); const t = take(me());
    if (timeout) notice(`<b>Time’s up.</b> ${back ? 'The table was reset. ' : ''}${t === null ? 'You passed.' : `You drew ${mini(t)}`}`); G.stat.max += n;
    if (t !== null) { me().rack = arrange(me().rack); moved.add(t); }
    log(`${timeout ? 'Time is up. ' : ''}You ${t === null ? 'passed' : `drew ${R.tok([t])}`}`, n ? story(ideal) : '', { who: 'You', note: compare(0), good: !n });
  }
  next();
}
const tokens = ids => R.tok(R.sortTiles(ids));
/* An opponent's turn is also the player's time to think, so it goes at the pace of a person at a table:
   a look at the rack, then one tile after another, with a breath between sets. A turn takes a third of
   the player's own time at most, and never over 20 seconds. */
const BEAT = { look: 2200, draw: 900, tile: 1000, set: 900, done: 1300 };
function npc() {
  const i = G.turn, p = G.ps[i], plan = R.npcPlan(p.level, G.table, p.rack, p.open, danger(i)), look = BEAT.look + Math.random() * 1200;
  busy = 'look';                                   // from here on the saved game waits until the turn is over
  if (!plan) return later(() => {
    const t = take(p);
    log(`${p.name} ${t === null ? 'passed' : 'drew a tile'}`, '', { who: p.name, note: p.open ? '' : 'Not open yet' });
    draw(); later(next, BEAT.done);
  }, look + BEAT.draw);
  const base = { t: G.table, r: p.rack }, shots = []; if (!hurry) moved = new Set();        // skipped turns are marked together
  plan.steps.forEach((st, k) => {
    const old = R.applySteps(base.t, base.r, plan.steps, k).table, move = st.tiles.filter(t => st.move.includes(t)), own = st.tiles.filter(t => !st.move.includes(t));
    move.forEach((t, n) => {
      const down = new Set(move.slice(0, n + 1)), set = st.tiles.filter(x => own.includes(x) || down.has(x)), at = old.findIndex(s => own.length && s.some(x => own.includes(x)));
      const table = old.map((s, x) => x === at ? set : s.filter(y => !down.has(y))); if (at < 0) table.push(set);
      shots.push({ t, first: !n && k, table: n === move.length - 1 ? R.applySteps(base.t, base.r, plan.steps, k + 1).table : table.filter(s => s.length) });
    });
  });
  const beat = (x, i) => i ? BEAT.tile + (x.first ? BEAT.set : 0) : look, all = shots.reduce((a, x, i) => a + beat(x, i), BEAT.done);
  const pace = Math.min(1, Math.min(20000, cfg.t ? cfg.t / 3 * 1000 : 20000) / all);
  const lay = n => later(() => {
    const x = shots[n]; busy = 'play'; G.table = G.base.table = x.table; moved.add(x.t); p.rack = p.rack.filter(t => t !== x.t); draw();
    if (n + 1 < shots.length) return lay(n + 1);
    p.open = true; G.pass = 0;
    log(`${p.name} played ${R.plural(plan.played.length, 'tile')}`, story(plan), { who: p.name, tiles: R.sortTiles(plan.played) });
    draw(); later(next, BEAT.done * pace);
  }, beat(shots[n], n) * pace);
  lay(0);
}
/* The result: winner first, points, what was left on each rack, and how your turns compared with the coach */
function result(big) {
  const pts = G.ps.map(p => p.rack.reduce((a, t) => a + R.points(t), 0)), w = G.won, total = pts.reduce((a, x) => a + x, 0) - pts[w] * G.ps.length;
  const face = i => `<svg viewBox="0 0 48 48" aria-hidden="true">${FACE[G.ps[i].name] || PERSON}</svg>`, pc = G.stat.max ? Math.min(100, Math.round(G.stat.got / G.stat.max * 100)) : 100;
  const order = G.ps.map((_, i) => i).sort((a, b) => (b === w) - (a === w) || pts[a] - pts[b]);
  return `<div class="won">${big ? face(w) : ''}<h2${big ? ' id="res-t"' : ''}>${G.over.replace(/\.$/, '')}</h2></div><ul class="ranks">${order.map(i => `<li class="${i === w ? 'first' : ''}">${face(i)}<div><b>${i ? G.ps[i].name : 'You'}</b><span>${G.ps[i].rack.length ? R.sortTiles(G.ps[i].rack).map(mini).join('') : 'Empty rack'}</span></div><strong>${i === w ? '+' + total : pts[w] - pts[i]}</strong></li>`).join('')}</ul>`
    + `<p class="versus">You played <b>${pc}%</b> of the tiles the coach would have</p><div class="meter"><i style="width:${pc}%"></i></div>`;
}
function finish(w) {
  hurry = false;
  const pts = G.ps.map(p => p.rack.reduce((a, t) => a + R.points(t), 0));
  if (w < 0) w = pts.indexOf(Math.min(...pts));
  G.over = `${w ? G.ps[w].name + ' wins' : 'You win'}${G.ps[w].rack.length ? ' with the lowest rack' : ''}.`;
  G.won = w; log(G.over, '', { who: G.ps[w].name, end: true }); draw(); panel('');
  const d = $('#result'); d.innerHTML = `${w || calm ? '' : `<div class="rain" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i class="tile ${cls(i * 29 % 104)}" style="left:${i * 7 + 1}%;animation-delay:${i * 5 % 14 * 70}ms">${label(i * 29 % 104)}</i>`).join('')}</div>`}${result(true)}<div class="row"><button data-do="look">See the table</button><button data-do="again" class="main">Play again</button></div>`;
  setTimeout(() => { if (G.over && !d.open && !$('#setup').open) d.showModal(); }, calm ? 0 : 500);
}

/* ---------- start, save, resume ---------- */
const castOf = (n, l) => n === 1 ? [CAST[l === 'mixed' ? 1 : ['easy', 'medium', 'hard'].indexOf(l)]] : n === 2 ? [CAST[1], CAST[2]] : CAST;
function deal() {
  panel(''); if ($('#result').open) $('#result').close();
  job++; waitingFor = null; busy = hurry = false; started = false; moved = new Set(); clean();
  const d = R.deck(), cast = castOf(cfg.n, cfg.l);
  const ps = [{ name: 'You' }, ...cast.map(c => ({ name: c.n, level: cfg.l === 'mixed' ? c.l : cfg.l }))];
  ps.forEach(p => { p.rack = d.splice(0, 14); p.open = false; });
  sortBy ||= 'color'; ps[0].rack = arrange(ps[0].rack);
  G = { ps, table: [], pool: d, turn: 0, pass: 0, log: [], left: cfg.t, over: '', score: '', paused: false, stat: { got: 0, max: 0 } };
  drawLog(); routine(); begin();
  if (!calm) document.querySelectorAll('#rack .tile').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 200, delay: i * 25, easing: 'ease-out', fill: 'backwards' }));
}
let kept = null;
function save() {
  if (tour || busy) return;                        // the tutorial's table is never stored, nor an opponent's half-made play
  // opponents' half-finished plays are never stored: keep the last state with all 106 tiles
  const count = G.pool.length + G.table.flat().length + G.ps.reduce((a, p) => a + p.rack.length, 0);
  if (count === 106) { kept = JSON.parse(JSON.stringify({ G, cfg, mode, sortBy, guide, where, manual, toured })); try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch {} }
}
function start(data) {
  let s = data && data.G ? data : null;
  if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!s || !s.G) { toured = false; deal(); return startTour(); }
  ({ G, cfg, mode, sortBy, guide = false, where = false, manual = [], toured = true } = s); drawLog(); routine();
  if (G.over) return draw();
  begin(G.turn === 0); if (!toured) startTour();
}
/* ---------- tutorial: the real table and the real buttons, with prepared tiles ----------
   Each lesson has one goal set. cue() looks at the table and returns the next single action:
   what to say, and what the hand points at (to) or drags (from, to). */
const TOUR = () => {
  const r = n => T('r', n), b = n => T('b', n), o = n => T('o', n), k = n => T('k', n), tens = [r(10), b(10), k(10)], run = [b(5), b(6), b(7)];
  const at = t => `.tile[data-id="${t}"]`, setOf = t => `.set[data-set="${G.table.findIndex(s => s.includes(t))}"]`;
  const made = goal => G.table.some(s => goal.every(t => s.includes(t))) && G.table.every(s => R.layout(s).ok);
  const lesson = l => ({ ...l, when: l.end ? null : () => made(l.goal), cue: () => {
    const { goal } = l, was = G.base.table, own = G.table.filter(s => s.every(t => goal.includes(t)));
    if (made(goal)) return { say: l.then, to: '#end' };
    if (own.length > 1 || G.table.some(s => !own.includes(s) && !was.some(x => s.every(t => x.includes(t))))) return { say: 'Not quite. Tap <b>Reset</b> to try again.', to: '#reset' };
    const extra = [...sel].find(t => !goal.includes(t)), home = own[0]?.[0], place = home === undefined ? '.fresh' : setOf(home);
    if (extra !== undefined) return { say: 'Not that one. Tap it again.', to: at(extra) };
    const todo = goal.filter(t => !own[0]?.includes(t)), next = todo.filter(t => !sel.has(t));
    if (!next.length || l.drag && sel.size) return home === undefined ? { say: 'Now tap <b>New set</b>.', to: '.fresh' } : { say: 'Now tap <b>+</b> on the set.', to: place + ' .put' };
    return l.drag ? { say: l.drag(todo), from: at(next[0]), to: place } : { say: l.tap(next), to: at(next[0]) };
  } });
  return [
    { t: 'Welcome', intro: true, say: 'Empty your rack first to win.', go: 'Show me', rack: [...tens, ...run, r(2)], table: [] },
    lesson({ goal: tens, keep: true, end: true, tap: n => n.length === 3 ? 'Tap the three 10s.' : n.length === 2 ? 'Two more 10s.' : 'One more 10.', then: 'A group! It makes 30. Tap <b>End</b>.', done: 'You are open', ok: 'Your first play needs 30 points. After that, any set counts.' }),
    lesson({ goal: run, rack: [...run, r(2), k(12)], table: [tens], open: true, drag: n => n.length === 3 ? 'Hold the blue 5 and drag it to <b>New set</b>.' : n.length === 2 ? 'Drag the 6 next to it.' : 'Now drag the 7.', done: 'That is a run', ok: 'One colour, numbers in a row.' }),
    lesson({ goal: [...run, b(8)], rack: [b(8), r(2), k(12)], table: [tens, run], open: true, drag: () => 'Drag your blue 8 onto the run.', done: 'One tile gone', ok: 'You can add to any set on the table.' }),
    lesson({ goal: [o(7), o(8), o(9)], rack: [o(7), o(8), r(2), k(12)], table: [[r(9), b(9), o(9), k(9)], tens], open: true, tap: n => n.length === 3 ? 'Tap your orange 7 and 8.' : n.includes(o(9)) && n.length === 1 ? 'Four 9s can spare one. Tap the orange 9.' : 'Now tap the other one.', done: 'You borrowed a tile', ok: 'Any table tile can move, if every set stays legal.' }),
    { t: 'Draw', rack: [r(2), b(4), k(12)], table: [[r(9), b(9), k(9)], tens], open: true, end: true, cue: () => ({ say: 'Nothing fits here. Tap <b>Draw</b>.', to: '#end' }), done: 'Turn over', ok: 'You got one new tile. That is normal, about every second turn.' },
    { t: 'Coach', coach: true, rack: [r(7), o(3), k(12)], table: [[r(4), r(5), r(6)], tens], open: true, when: () => small() ? aid() !== 'off' : !!plan(),
      cue: () => small() ? wideAid ? { say: 'Now tap <b>Hint</b>.', to: '#aid-hint' } : { say: 'Stuck? The coach is <b>Off</b>. Tap it.', to: '#aid-off' } : { say: 'Stuck? Turn on <b>Show on table</b>.', to: '[data-do=guide]' },
      done: 'That is your coach', get ok() { return small() ? 'Pink means play. Guide shows where.' : 'Follow the arrows, or play your own way.'; } }
  ];
};
function startTour() {
  if (!kept || tour) return;
  panel(''); if ($('#setup').open) $('#setup').close(); scrollTo(0, 0);
  const back = JSON.parse(JSON.stringify(kept)); if (G.turn === 0) back.G.left = G.left;   // the real game waits exactly as it is
  $('#notice').classList.remove('show');
  tour = { back, steps: TOUR(), i: -1 }; cfg = { n: 1, l: 'easy', t: 0 }; mode = 'off'; guide = false; sortBy = 'color';
  document.body.classList.add('touring'); $('#tour-card').dataset.k = ''; tourNext();
}
const clean = () => { rackTurn = ''; $('#rack').innerHTML = $('#table').innerHTML = ''; };   // a new scene appears at once, nothing slides over from the last
function endTour() {
  const b = tour.back; tour = null; toured = b.toured = true; document.body.classList.remove('touring', 'ask'); point();
  document.querySelectorAll('#aid button').forEach(b => b.disabled = false);
  job++; waitingFor = null; busy = hurry = false; started = false; moved = new Set(); clean(); start(b);
}
function tourNext() {
  if (++tour.i >= tour.steps.length) return endTour();
  const s = tour.step = tour.steps[tour.i]; tour.done = false; job++; unsure();
  document.body.classList.toggle('ask', !!s.coach);
  unfold(false); if (s.coach) { mode = small() ? 'off' : 'full'; guide = false; }
  if (!s.keep) {
    const used = new Set([...s.rack, ...s.table.flat()]), pool = R.deck().filter(t => !used.has(t));
    moved = new Set(); G = { ps: [{ name: 'You', rack: s.rack.slice(), open: !!s.open }, { name: 'Juno', level: 'easy', rack: pool.splice(0, 14), open: true }], table: s.table.map(x => x.slice()), pool, turn: 0, pass: 0, log: [], left: 0, over: '', score: '', paused: false, stat: { got: 0, max: 0 } };
    me().rack = arrange(me().rack); drawLog(); clean(); begin();
  } else draw();
  $('#tour-t').focus({ preventScroll: true });
}
function tourCheck() {
  const s = tour.step; if (!tour.done && s.when?.()) tour.done = true;
  const last = tour.i === tour.steps.length - 1, n = $('#tour-next'), card = $('#tour-card'), c = tour.cue = tour.done || s.intro ? null : s.cue(), say = tour.done ? s.done : s.intro ? s.say : c.say;
  card.classList.toggle('done', tour.done);
  if (card.dataset.k !== tour.i + say) {
    card.dataset.k = tour.i + say; $('#tour-t').innerHTML = say; $('#tour-p').textContent = tour.done ? s.ok : '';
    n.hidden = !!c; n.textContent = s.intro ? s.go : last ? 'Start playing' : 'Next'; $('#tour-skip').hidden = tour.done && last;
    $('#tour-dots').innerHTML = tour.steps.slice(1).map((_, i) => `<i class="${i + 1 < tour.i || i + 1 === tour.i && tour.done ? 'ok' : i + 1 === tour.i ? 'now' : ''}"></i>`).join('');
    $('#tour-dots').setAttribute('aria-label', s.intro ? 'Tutorial, 6 short lessons' : `Lesson ${tour.i} of ${tour.steps.length - 1}`);
    if (!n.hidden) n.focus({ preventScroll: true });
  }
  document.querySelectorAll('.aim').forEach(e => e.classList.remove('aim')); if (c) $(c.to)?.classList.add('aim');
  $('#end').disabled = c?.to !== '#end'; $('#end').classList.remove('pulse'); document.querySelectorAll('#aid button').forEach(b => b.disabled = !s.coach);
  point(260);
}
/* The hand: taps on its target, or carries on from one place to another. It leaves while a finger is down. */
let pointing = 0, wave = null;
function point(wait) {
  const h = $('#hand'); clearTimeout(pointing); wave?.cancel(); wave = null; h.hidden = true;
  if (!wait || !tour?.cue) return;
  pointing = setTimeout(() => {
    const c = tour?.cue, to = c && $(c.to), from = c?.from && $(c.from); if (!to || drag || document.body.matches('.coaching')) return;
    to.scrollIntoView({ block: 'nearest' });
    const mid = e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height * .62]; }, [x, y] = mid(to), [a, b] = from ? mid(from) : [x, y], flip = !from && y > innerHeight - 64;
    h.hidden = false; h.classList.toggle('flip', flip); h.style.left = a + 'px'; h.style.top = b + 'px';
    if (calm) return;
    const off = flip ? -12 : 12;
    wave = from ? h.animate([{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .15 }, { transform: 'scale(.9)', offset: .28 }, { transform: `translate(${x - a}px,${y - b}px) scale(.9)`, offset: .72, easing: 'ease-out' }, { transform: `translate(${x - a}px,${y - b}px)`, opacity: 1, offset: .85 }, { transform: `translate(${x - a}px,${y - b + 12}px)`, opacity: 0 }], { duration: 2400, iterations: Infinity, easing: 'ease-in-out' })
      : h.animate([{ transform: `translateY(${off}px)` }, { transform: 'scale(.92)', offset: .45 }, { transform: 'scale(.92)', offset: .55 }, { transform: `translateY(${off}px)` }], { duration: 1200, iterations: Infinity, easing: 'ease-in-out' });
  }, wait);
}
addEventListener('pointerdown', () => { if (tour) point(); }, true);
for (const k of ['pointerup', 'pointercancel', 'resize']) addEventListener(k, () => { if (tour) point(500); });
function tourEnd() {
  const s = tour.step; if (!s.end || tour.done) return;
  const st = R.check(G.base, G.table, me().rack, me().open); if (!st.ok && !st.idle) return;
  if (st.idle) { put(G.base); const t = G.pool.pop(); me().rack = arrange([...me().rack, t]); moved.add(t); } else me().open = true;
  G.base = snap(); list = []; pick = -1; tour.done = true; draw();
}
const T = (c, n) => 'rbok'.indexOf(c) * 26 + n - 1;
const LESSONS = [
  ['Group of four: one is spare', [[T('r', 8), T('b', 8), T('o', 8)], [T('k', 8)]], 1],
  ['Run of four or more: take an end', [[T('b', 4), T('b', 5), T('b', 6)], [T('b', 7)]], 1],
  ['Run of seven: take the middle', [[T('r', 3), T('r', 4), T('r', 5)], [T('r', 6)], [T('r', 7), T('r', 8), T('r', 9)]], 1],
  ['Save the joker for the last move', [[104]], 0]
];
function routine() {
  const all = cfg.t || 90, parts = [[.12, 'Rack', 'Full sets?'], [.13, 'Table', 'One tile fits?'], [.35, 'Borrow', 'What is spare?'], [.3, 'Lay', 'Own sets first'], [.1, 'Check', 'All legal?']];
  $('#lim').textContent = cfg.t ? cfg.t + ' seconds' : 'turn';
  $('#routine').innerHTML = parts.map(([f, h, d]) => `<li style="flex-grow:${f * 100 + 12}"><b>${Math.round(all * f)} s</b><span><strong>${h}</strong><br> ${d}</span></li>`).join('');
  $('#key').innerHTML = Array.from({ length: 13 }, (_, i) => { const n = i + 1, w = Math.min(3, n, 14 - n); return `<span class="${w === 3 ? 'top' : ''}"><i style="height:${w * 26}px">${w}</i><span class="tile c1">${faceOf(T('b', n))}</span></span>`; }).join('');
  $('#lessons').innerHTML = LESSONS.map(([h, g, up]) => `<figure><div>${g.map((s, i) => `<span class="${i === up ? 'lift' : ''}">${s.map(t => `<span class="tile ${cls(t)}">${faceOf(t)}</span>`).join('')}</span>`).join('')}</div><figcaption>${h}</figcaption></figure>`).join('');
}
// Tips cover the game: reading them never costs time
const reading = () => tour || document.body.matches('.tips,.solving');
let last = performance.now();
setInterval(() => {
  const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
  if (!G || !cfg.t || !myTurn() || !started || G.paused || document.hidden || $('#setup').open || reading()) return;
  G.left = Math.max(0, G.left - dt); clock();
  if (help() === 'full' && best() && advice() !== lastAdvice) coach();
  if (!G.left) endTurn(true);
}, 200);

/* ---------- input ---------- */
const canDrag = t => !G.over && (myTurn() || t.closest('#rack'));
document.addEventListener('pointerdown', e => {
  if (e.target.closest('.play .rackbox,#table,#coach')) started = true;
  const t = e.target.closest('.tile[data-id]');
  if (!t || e.button || !e.isPrimary || !canDrag(t)) return;
  const d = drag = { id: +t.dataset.id, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
  // on a touch screen hold for a moment to pick up, so a quick swipe still scrolls
  if (d.touch) d.hold = setTimeout(() => { if (drag === d) lift(d.x, d.y); }, 180);
});
const zone = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.gset,.grow,.set,#rack,#table');
const unmark = () => document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
function lift(x, y) {
  drag.ids = sel.has(drag.id) ? [...sel] : [drag.id];
  drag.el = document.createElement('div'); drag.el.className = 'ghosty';
  drag.el.innerHTML = drag.ids.map(t => tileBtn(t)).join('').replace(/data-id="\d+"/g, ''); document.body.append(drag.el);
  drag.ids.forEach(t => $(`.tile[data-id="${t}"]`)?.classList.add('held'));
  drag.el.style.left = x + 'px'; drag.el.style.top = y + 'px';
}
document.addEventListener('pointermove', e => {
  if (!drag || !e.isPrimary) return;
  if (!drag.el) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (drag.touch) { clearTimeout(drag.hold); drag = null; return; }
    lift(e.clientX, e.clientY);
  }
  drag.el.style.left = e.clientX + 'px'; drag.el.style.top = e.clientY + 'px';
  unmark(); const z = zone(e); z?.classList.add('over'); drag.el.classList.toggle('new', z?.id === 'table' && myTurn());
});
document.addEventListener('touchmove', e => { if (drag?.el) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest('.tile')) e.preventDefault(); });
// Safari can ignore the page's no-zoom setting, so stop the pinch itself on touch screens
document.addEventListener('gesturestart', e => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); });
document.addEventListener('pointerup', e => {
  const d = drag; drag = null; if (!d) return; clearTimeout(d.hold); if (!d.el) return;
  [...d.el.children].forEach((c, i) => landed.set(String(d.ids[i]), c.getBoundingClientRect()));
  d.el.remove(); unmark(); skip = true; setTimeout(() => skip = false, 50);
  const z = zone(e), cur = current();
  if (!z) return draw();
  if (z.id === 'rack') { const own = d.ids.filter(t => me().rack.includes(t)); return own.length === d.ids.length ? reorder(d.ids, e.clientX, e.clientY) : move(d.ids, 'rack'); }
  if (z.id === 'table') { const f = $('.field').getBoundingClientRect(); dropAt = { x: e.clientX - f.left, y: e.clientY - f.top }; return move(d.ids, 'new'); }
  if (z.matches('.gset')) {                        // join what the player already put down for this step
    const i = cur ? G.table.findIndex(s => s.some(t => placed.has(t)) && s.every(t => cur.tiles.includes(t))) : -1;
    return move(d.ids, i < 0 ? 'new' : i);
  }
  move(d.ids, +z.dataset.set);
});
document.addEventListener('pointercancel', () => { if (!drag) return; clearTimeout(drag.hold); const had = drag.el; had?.remove(); drag = null; if (had) { unmark(); draw(); } });
function assist(m) { mode = m; if (small()) { guide = m === 'full'; away = false; } draw(); }
document.addEventListener('click', e => {
  if (skip || slid) return;
  const b = e.target.closest('button');
  if (!b?.closest('.track')) unfold(false); else if (!b.disabled && !wideAid && aid() !== 'back') return unfold(true);
  if (sure && b?.id !== 'end') { unsure(); if (!b) draw(); }
  if (!b && sel.size && myTurn()) {                // tap a set, the bare table or the rack to put the chosen tiles there
    const z = e.target.closest('.set,#table,#rack'); if (!z) return;
    return move([...sel], z.id === 'rack' ? 'rack' : z.id === 'table' ? 'new' : +z.dataset.set);
  }
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.id) { if (!myTurn()) return; started = true; const t = +d.id; sel.has(t) ? sel.delete(t) : sel.add(t); const cur = current(); if (cur && !cur.tiles.includes(t)) away = true; draw(); }
  else if (d.do === 'guide') { guide = !(guide && !away); away = false; if (guide) panel(''); draw(); }
  else if (d.put) move([...sel], d.put === 'new' ? 'new' : +d.put);
  else if (d.m) { assist(d.m); unfold(false); }
  else if (d.plan) { pick = +d.plan; draw(); }
  else if (d.do === 'step') { panel(''); follow(); } else if (d.do === 'all') { panel(''); follow(true); }
  else if (d.do === 'again') deal(); else if (d.do === 'look') $('#result').close();
  else if (d.choose) { $('#' + d.choose).value = d.v; picks(); $(`[data-choose=${d.choose}][data-v="${d.v}"]`).focus(); }
  else if (d.do === 'where') { where = !where; draw(); }
});
let wide = ''; const size = () => innerWidth + 'x' + (innerWidth <= 940 ? innerHeight : 0); addEventListener('resize', () => { if (size() !== wide) { wide = size(); if (G && !drag) return draw(); } arrows(); }); document.addEventListener('scroll', arrows, { capture: true, passive: true }); document.fonts?.ready.then(() => G && arrows());
// tips is a panel over the game; on phones and narrow panes the coach is one too
const PANEL = { coach: ['coaching', 'aside', '#shutCoach', '#openCoach'], tips: ['tips', '.learn', '#shutTips', '#tips'], solve: ['solving', '#solve', '#shutSolve', '#solver'] };
const panel = name => {
  unslide();
  const was = Object.keys(PANEL).find(k => k !== 'coach' && document.body.classList.contains(PANEL[k][0]));
  for (const k in PANEL) { const [c, , , b] = PANEL[k]; document.body.classList.toggle(c, k === name); $(b).setAttribute('aria-expanded', k === name); }
  if (name) { const box = $(PANEL[name][1]); box.scrollTop = box.lastElementChild.scrollTop = 0; $(PANEL[name][2]).focus({ preventScroll: true }); if (name === 'solve') solver.show(); }
  else if (was) $(PANEL[was][3]).focus({ preventScroll: true });
  if (name !== 'solve' && location.hash === '#solver') history.replaceState(null, '', location.pathname + location.search);
};
const openSolver = () => { if ($('#setup').open) $('#setup').close(); panel('solve'); };
/* The coach on phones: one button for the plans, and three places to choose from, off, hint and guide.
   The colour of the chosen place is the colour its help has on the tiles. */
const aid = () => help() === 'hint' ? 'hint' : help() === 'full' && guide ? away ? 'back' : 'guide' : 'off';
face('#openCoach', 'coach');
/* Folded, the switch shows only the place it is in. A press unfolds the three, a choice folds it again.
   When the guide is waiting ('back'), one press brings it back. */
let wideAid = false;
function unfold(on) {
  if (wideAid === on) return; wideAid = on; const had = $('.track').contains(document.activeElement);
  $('.tools').classList.toggle('unfold', on); aidBar(); if (had) $('.track [aria-pressed=true]').focus({ preventScroll: true }); if (tour) tourCheck();
}
function aidBar() {
  const k = aid(), top = best(), left = top ? top.played.filter(t => me().rack.includes(t)).length : 0;
  $('#aid').dataset.aid = k;                       // 'back': the player left the guide's path, and Guide brings it back
  // hint: how many of the best play's tiles are still on the rack; 0 = nothing to play, so draw
  const n = k === 'hint' && myTurn() ? top && !left ? '✓' : String(left) : '';
  $('#aid-hint').innerHTML = 'Hint' + (n && `<b>${n}</b>`);
  $('#aid-hint').setAttribute('aria-label', 'Hint' + (n === '✓' ? ', all played' : n ? `, ${R.plural(left, 'tile')} to play` : ''));
  $('#aid-off').setAttribute('aria-label', 'Off'); $('#aid-full').setAttribute('aria-label', 'Guide');
  document.querySelectorAll('#aid [data-m]').forEach(b => {
    const on = b.dataset.m === (k === 'off' || k === 'hint' ? k : 'full'); b.setAttribute('aria-pressed', on);
    if (on && !wideAid) b.setAttribute('aria-label', k === 'back' ? 'Guide is waiting. Press to bring it back' : `Coach: ${b.getAttribute('aria-label')}. Press to change`);
  });
}
$('#openCoach').onclick = () => { if (!slid) panel('coach'); };
/* Drag the sheet: up from the button to open, down from its header or its body to close.
   The end of a drag can get lost: a menu, another window, a panel drawn afresh under the finger. So the
   whole window listens, a mouse that moves with no button down has let go, and panel() always clears it. */
let slide = null, slid = false, slidOff = 0;
const sheet = $('aside'), shade = $('#shade');
const slideFrom = (y, opening, id, el) => { slid = false; slide = { opening, id, el, y, last: y, at: performance.now(), v: 0, h: sheet.offsetHeight, on: false }; };
function unslide() { slide = null; sheet.style.cssText = shade.style.cssText = ''; clearTimeout(slidOff); slidOff = setTimeout(() => slid = false, 50); }
function grab(e, opening) {
  if (!small() || e.button || !e.isPrimary || slide) return;
  if (!opening && !e.target.closest('.chead') && (e.pointerType !== 'mouse' || e.clientX > sheet.getBoundingClientRect().left + sheet.clientWidth)) return;   // fingers on the body: below. The scrollbar is not a handle
  slideFrom(e.clientY, opening, e.pointerId, e.currentTarget);
}
function pull(y) {
  const s = slide, now = performance.now();
  if (!s.on) {
    if (Math.abs(y - s.y) < 8) return;
    s.on = slid = true; clearTimeout(slidOff); try { s.el?.setPointerCapture(s.id); } catch {}   // only now, or a pressed button would lose its click
    if (s.opening) sheet.scrollTop = 0; sheet.style.visibility = 'visible'; sheet.style.transition = shade.style.transition = 'none';
  }
  s.v = (y - s.last) / Math.max(1, now - s.at); s.last = y; s.at = now;
  s.pos = Math.min(s.h, Math.max(0, s.opening ? y - (innerHeight - s.h) : y - s.y));
  sheet.style.transform = `translateY(${s.pos}px)`; shade.style.visibility = 'visible'; shade.style.opacity = 1 - s.pos / s.h;
}
function drop(cancel) {
  const s = slide; if (!s) return; if (!s.on) { slide = null; return; }
  // a flick decides by direction, a slow drag by where it stops
  panel(cancel ? (s.opening ? '' : 'coach') : (Math.abs(s.v) > .35 ? s.v < 0 : s.pos < s.h * (s.opening ? .72 : .3)) ? 'coach' : '');
}
$('#aid').addEventListener('pointerdown', e => grab(e, true)); sheet.addEventListener('pointerdown', e => grab(e, false));
const ours = e => slide?.id !== undefined && e.pointerId === slide.id;
addEventListener('pointermove', e => { if (ours(e)) e.pointerType === 'mouse' && !(e.buttons & 1) ? drop() : pull(e.clientY); });
addEventListener('pointerup', e => { if (ours(e)) drop(); }); addEventListener('pointercancel', e => { if (ours(e)) drop(true); });
addEventListener('blur', () => drop(true)); addEventListener('contextmenu', () => drop(true));
addEventListener('click', e => { if (slid) { e.stopPropagation(); e.preventDefault(); } }, true);   // the end of a drag is not a click
/* A finger on the sheet's body drags it down once it is scrolled to its top. Touch events, because the
   browser takes pointer events away as soon as it starts to scroll. They stay with the element first
   touched, even when the panel is drawn afresh, so that is where to listen. */
sheet.addEventListener('touchstart', e => {
  if (!small() || e.touches.length > 1 || e.target.closest('.chead') || sheet.scrollTop > 0 || e.target.closest('#log')?.scrollTop > 0) return;
  const el = e.target, { clientX: x0, clientY: y0 } = e.touches[0]; let on = false;
  const move = m => {
    const t = m.touches[0], y = t.clientY - y0, x = Math.abs(t.clientX - x0);
    if (!on) { if (Math.abs(y) < 4 && x < 4) return; if (y <= x || !m.cancelable || slide) return stop(); on = true; slideFrom(y0, false); }
    if (!slide) return stop();
    m.preventDefault(); pull(t.clientY);
  };
  const up = m => { stop(); if (on && slide) drop(m.type === 'touchcancel'); };
  const stop = () => { el.removeEventListener('touchmove', move); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', up); };
  el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
}, { passive: true });
const solver = RackSolver($('#sv'));
for (const q of ['#solver', '#solver-new', '#solver-tips']) $(q).onclick = openSolver;
addEventListener('hashchange', () => { if (location.hash === '#solver') openSolver(); });
$('#tips').onclick = () => panel('tips'); $('#tour-start').onclick = startTour; $('#tour-next').onclick = tourNext; $('#tour-skip').onclick = endTour;
$('#shutCoach').onclick = () => { if (!slid) panel(''); };
$('#shade').onclick = $('#shutTips').onclick = $('#shutSolve').onclick = () => panel('');
document.addEventListener('keydown', e => { if (e.key === 'Escape') { panel(''); unfold(false); } });
// While a tile is held at the table's edge, scroll it. Only after a pause, and a longer one over a set:
// otherwise the set the player is aiming at slides away just as they let go.
let edge = 0, edgeAt = 0;
setInterval(() => {
  if (!drag?.el) { edge = 0; return; }
  const t = $('#table'), b = t.getBoundingClientRect(), y = parseFloat(drag.el.style.top);
  const e = y > b.top - 20 && y < b.top + 34 ? -1 : y > b.bottom - 34 && y < b.bottom + 8 ? 1 : 0;
  if (e !== edge) { edge = e; edgeAt = performance.now(); }
  if (e && performance.now() - edgeAt > (document.querySelector('.set.over,.gset.over') ? 800 : 300)) t.scrollTop += 7 * e;
}, 16);
$('#reset').onclick = () => { put(G.base); sel.clear(); draw(); };
$('#sort').onclick = () => { sortBy = sortBy === 'color' ? 'number' : 'color'; me().rack = arrange(me().rack); draw(); };
/* Drawing ends the turn for good, so a stray tap must not do it. Before opening it asks only if the
   rack can reach 30: below that no play is allowed. Once open, it asks when a play exists, and with
   the coach off always, because asking only sometimes would give the answer away. */
const askFirst = () => !me().open ? !!best() : help() === 'off' || !!best() || sel.size > 0 && list.length > 0;
$('#end').onclick = () => {
  if (performance.now() - skipAt < 700) return;    // a second tap on Skip must not draw or deal
  if (G.over) return deal();
  if (tour) return tourEnd();
  if (!myTurn()) return skipAhead();
  if (R.check(G.base, G.table, me().rack, me().open).idle && askFirst()) {
    if (!sure) { sure = performance.now(); clearTimeout(sureOff); sureOff = setTimeout(() => { unsure(); if (!drag) draw(); }, 4000); return draw(); }
    if (performance.now() - sure < 300) return;    // a double tap is one tap
  }
  unsure(); endTurn();
};
$('#clock').onclick = () => setPause(!G.paused);
document.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'p' && !tour && !document.body.classList.contains('solving') && !e.metaKey && !e.ctrlKey && !e.altKey && !$('#setup').open && !e.target.closest('select,input')) setPause(!G.paused); });
const openSetup = () => { $('#s-n').value = cfg.n; $('#s-l').value = cfg.l; $('#s-t').value = cfg.t; picks(); $('#setup').showModal(); };
/* Setup: every choice in view. The hidden selects hold the values. */
function picks() {
  const l = $('#s-l').value, short = { 30: '30 s', 60: '60 s', 90: '90 s', 120: '2 min', 0: '∞' };
  document.querySelectorAll('#setup select').forEach(s => {
    let box = s.nextElementSibling;
    if (!box?.matches('.pick')) { box = document.createElement('div'); box.className = 'pick'; box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', s.id + '-h'); s.after(box); }
    const now = [...s.options].find(o => o.value === s.value) || s.options[0];
    box.innerHTML = [...s.options].map(o => `<button type="button" data-choose="${s.id}" data-v="${o.value}" aria-label="${o.text}" aria-pressed="${o === now}">${s.id === 's-n' ? castOf(+o.value, l).map(c => `<svg viewBox="0 0 48 48" aria-hidden="true">${FACE[c.n]}</svg>`).join('') : s.id === 's-t' ? short[o.value] : o.text.split(':')[0]}</button>`).join('')
      + (s.id === 's-l' ? `<p>${now.text.split(': ')[1] || 'Each opponent plays at a different strength'}</p>` : '');
  });
}
$('#new').onclick = openSetup; $('#s-x').onclick = () => $('#setup').close();
$('#s-go').onclick = () => { cfg = { n: +$('#s-n').value, l: $('#s-l').value, t: +$('#s-t').value }; $('#setup').close(); deal(); };

// on its own website the game also reopens without internet, and links to its guide
if (window.claude) $('#more').remove();
else if (/^https?:$/.test(location.protocol)) try { updates(); } catch {}
/* An installed app can stay open for days. Look for a new version at each return to it. If one arrives
   before the player has touched anything, load it at once, otherwise offer it. The game is saved either way. */
function updates() {
  const sw = navigator.serviceWorker; if (!sw) return;
  let had = !!sw.controller, back = performance.now(), touched = false, reg, asked = 0;
  addEventListener('pointerdown', () => touched = true, true);
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => reg = r, () => {});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return; back = performance.now(); touched = false;
    if (back - asked > 60000) { asked = back; reg?.update().catch(() => {}); }
  });
  sw.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }              // the very first visit, not an update
    if (!touched && !tour && performance.now() - back < 8000) location.reload(); else $('#news').hidden = false;
  });
  $('#news-go').onclick = () => location.reload();
}

window.claude?.hot?.snapshot(() => kept);
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
if (location.hash === '#solver') openSolver();
}
