// your nation: the ways it follows and what its land has
const P = pathRules, PATHS = P.PATHS, wayOf = id => PATHS.ways.find(w => w.id === id), kindOf = id => PATHS.kinds.find(k => k.id === id);
const LAND_NAMES = Object.fromEntries([...PATHS.resources.map(r => [r.id, r]), ...Object.entries(D.raw).map(([n, r]) => [n.replaceAll(' ', '_'), { name: n[0].toUpperCase() + n.slice(1), found: r.w }])]);
let choice = {}, land = new Set();
const says = id => { const w = wayOf(id); return w.effect.replace('{n}', P.strength(PATHS, id, land)); };
const eraAt = era => ERAS.findIndex(n => n.toLowerCase() === era);
const costNow = id => P.cost(PATHS, choice, id, D.base[eraAt(wayOf(id).era)] * 1000) / 1000;
function nationKind() {
  const n = PATHS.kinds.map(k => [k.id, Object.values(choice).filter(id => wayOf(id).kind === k.id).length]).sort((a, b) => b[1] - a[1]);
  return n[0][1] === 0 ? null : n[0][1] === n[1][1] ? 'mixed' : n[0][0];
}
function drawNation() {
  document.getElementById('nation').innerHTML = PATHS.crossroads.map(c => `<button type="button" data-cross="${c.era}" class="${choice[c.era] ? 'on' : ''}"><small>${ERAS[eraAt(c.era)]}</small>${choice[c.era] ? wayOf(choice[c.era]).name : 'Not chosen'}</button>`).join('');
  PATHS.ways.forEach(w => { const on = choice[w.era] === w.id, off = !!choice[w.era] && !on; nodeEls[w.id].classList.toggle('taken', on); nodeEls[w.id].classList.toggle('closed', off); miniEls[w.id].classList.toggle('taken', on); });
  const at = PATHS.crossroads.map(c => choice[c.era]).filter(Boolean).map(id => pos[id]);
  document.getElementById('road').setAttribute('d', at.map((p, i) => { if (!i) return `M${p.x + NW} ${p.y + NH / 2}`; const q = at[i - 1], a = q.x + NW, m = (a + p.x) / 2; return `C${m} ${q.y + NH / 2},${m} ${p.y + NH / 2},${p.x} ${p.y + NH / 2}` + (i < at.length - 1 ? `M${p.x + NW} ${p.y + NH / 2}` : ''); }).join(''));
}
function nationPanel() {
  const kind = nationKind(), taken = PATHS.crossroads.map(c => choice[c.era]).filter(Boolean), k = kind && kind !== 'mixed' ? kindOf(kind) : null;
  return `<h2>Your nation</h2><div class="meta">${k ? `Mostly ${k.name}. ${k.says}` : kind ? 'A mix of kinds' : 'Pick a way at each crossroad to see it grow'}</div>
    ${taken.length ? `<div class="sec"><div class="lab">What makes it different</div><ul class="goods">${taken.map(id => `<li><b>${wayOf(id).name}</b> <span>${says(id)}</span>${land.has(wayOf(id).land) ? ` <span class="strong">with ${LAND_NAMES[wayOf(id).land].name.toLowerCase()}</span>` : ''}</li>`).join('')}</ul></div>` : `<div class="sec effect">In the bottom row, each era from Bronze on asks a question with two answers. Tap one, or start with the bar at the top.</div>`}
    <div class="sec"><div class="lab">Your land has</div>${[...new Set(PATHS.ways.map(w => w.land))].map(id => `<button type="button" class="has" data-has="${id}" aria-pressed="${land.has(id)}">${LAND_NAMES[id].name}</button>`).join('')}<div class="note">The right land makes a way half again as strong. You never need it.</div></div>
    <div class="sec"><div class="lab">Three kinds of way</div><ul class="goods">${PATHS.kinds.map(x => `<li><b>${x.name}</b> <span>${x.says}</span></li>`).join('')}</ul><div class="note">Each way of the same kind you took before makes the next a quarter cheaper, up to half.</div></div>
    ${taken.length ? '<button type="button" class="big quiet" data-over>Start over</button>' : ''}`;
}
function wayPanel(id) {
  const w = wayOf(id), e = eraAt(w.era), on = choice[w.era] === id, other = choice[w.era] && !on ? wayOf(choice[w.era]) : null, kin = P.kin(PATHS, choice, id), l = LAND_NAMES[w.land];
  return `<h2>${w.name}</h2><div class="meta">${ERAS[e]} crossroad · ${kindOf(w.kind).name}</div>
    <div class="sec"><div class="lab">What it does</div><div class="effect">${says(id)}${land.has(w.land) ? ` <span class="strong">with ${l.name.toLowerCase()}</span>` : ''}</div></div>
    <div class="sec"><div class="lab">What you would see</div><div class="effect">${w.see}</div></div>
    <div class="sec"><div class="lab">Best with</div><div class="effect">${l.name} <span class="note">${l.found}. Then ${Math.floor(w.amount * PATHS.rules.landStrengthPercent / 100)} instead of ${w.amount}</span></div></div>
    <div class="sec"><div class="lab">Research cost</div><div class="effect">${costNow(id)} ${kin.length ? `<span class="strong">cheaper thanks to ${kin.map(x => x.name.toLowerCase()).join(' and ')}</span>` : ''}</div></div>
    <div class="sec"><div class="lab">Requires</div>${T[id].p.map(p => ref(p, 'p')).join('')}<div class="note">and ${T[id].q} ${w.needs.replaceAll('_', ' ')}</div></div>
    <div class="sec">${on ? `<p class="strong">Your nation follows this way.</p><button type="button" class="big quiet" data-drop="${w.era}">Undo</button>` : other ? `<p class="effect">You follow ${other.name.toLowerCase()}. In the game you could change after ${PATHS.rules.changeAfterYears} years, for three times the price.</p><button type="button" class="big" data-take="${id}">Change to this way</button>` : `<button type="button" class="big" data-take="${id}">Take this way</button>`}</div>
    <button type="button" class="ref" data-home>See your nation</button>`;
}
function pathClick(ev) {
  const b = ev.target.closest('button'); if (!b) return;
  const { take, drop, has, cross } = b.dataset;
  if (take) { choice = P.take(PATHS, choice, take); drawNation(); select(take, false); }
  else if (drop) { const { [drop]: _, ...rest } = choice; choice = rest; drawNation(); select(sel, false); }
  else if (has) { land.has(has) ? land.delete(has) : land.add(has); clear(); document.querySelector(`[data-has=${has}]`).focus(); }
  else if ('over' in b.dataset) { choice = {}; drawNation(); clear(); }
  else if ('home' in b.dataset) clear();
  else if (cross) { touched = true; const c = PATHS.crossroads.find(x => x.era === cross); select(choice[cross] || PATHS.ways.find(w => w.era === cross).id, true); }
}
document.getElementById('panel').addEventListener('click', pathClick);
document.getElementById('nation').addEventListener('click', pathClick);
