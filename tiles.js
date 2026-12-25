/* How tiles and steps are drawn. Shared by the game (app.js) and the solver (solver.js). */
var Tiles = (() => {
const R = Rummi, SHAPE = ['●', '◆', '▲', '■'];
const label = id => R.isJ(id) ? 'J' : R.num(id);
const cls = id => 'c' + (R.isJ(id) ? 'J' : R.col(id));
const mini = id => `<span class="m ${cls(id)}" role="img" aria-label="${R.name(id)}">${label(id)}<i>${R.isJ(id) ? '★' : SHAPE[R.col(id)]}</i></span>`;
const rich = s => s.replace(/\[\[(\d+)\]\]/g, (_, i) => mini(+i));
const faceOf = id => `${label(id)}<i>${R.isJ(id) ? '★' : SHAPE[R.col(id)]}</i>`;
const plain = s => s.replace(/\[\[(\d+)\]\]/g, (_, i) => R.name(+i));
const stays = s => s.type === 'add' ? s.tiles.filter(t => !s.mine.includes(t)) : s.home || [];
const sources = s => (stays(s).length ? `<span class="src"><small>Table</small>${stays(s).map(mini).join('')}</span>` : '')
  + s.from.map(f => `<span class="src"><small>Take</small>${f.all.map(t => mini(t).replace('class="m', f.tiles.includes(t) ? 'class="m up' : 'class="m off')).join('')}</span>`).join('')
  + (s.mine.length ? `<span class="src wood"><small>Rack</small>${s.mine.map(mini).join('')}</span>` : '');
const strip = (s, i, state = '', time = '') => `<li class="${state}"><u>${state === 'done' ? '✓' : i + 1}</u><div aria-label="${plain(s.text)} ${plain(s.why)}">${sources(s)}<span class="res"><small>${s.shape === 'run' ? 'Run' : 'Group'} of ${s.tiles.length}${s.from.length ? s.loose ? `<em>${s.loose} to repair</em>` : '<em class="fine">✓ all legal</em>' : ''}</small>${s.tiles.map(mini).join('')}</span></div><time>${time}</time></li>`;
const named = o => o.spends ? 'Use the joker' : o.title;
// the plans side by side. attr: what a press does. top, word: which one is marked, and how. time: show seconds
const tabs = (list, on, attr, top, word, time) => `<div class="opts" role="group" aria-label="Plans">${list.map((o, i) => `<button class="opt${i === on ? ' on' : ''}" ${attr(i)} aria-pressed="${i === on}" aria-label="${named(o)}: ${R.plural(o.played.length, 'tile')}${time ? `, ${o.secs} seconds` : ''}${i === top ? ', ' + word.toLowerCase() : ''}"><span><b>${o.played.length}</b> ${o.played.length > 1 ? 'tiles' : 'tile'}</span>${time ? `<small>${o.secs} s</small>` : ''}${i === top ? `<mark>${word}</mark>` : o.spends ? '<mark class="no">Joker</mark>' : ''}</button>`).join('')}</div>`;
const chosen = (o, note = '') => `<div class="chosen"><b>${named(o)}</b>${note && `<small>${note}</small>`}<div>${R.sortTiles(o.played).map(mini).join('')}</div></div>`;
return { tabs, chosen, label, cls, mini, rich, faceOf, plain, strip };
})();
