// setup: the world and how it is won, before the story. The numbers are put in by build.mjs from rules.ts.
const WIN = /*rules*/null;
const SETUP = { size: 'medium', land: 0, rivals: 4, mood: 1, sides: false, world: 482913 };
let setup = { ...SETUP }, goals = WIN.goalsOf('medium');
const waiting = () => opening.line === 'world' || opening.line === 'wins';
const SIZE_NAMES = { small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge' };
const SIZE_SAYS = { small: ['Rivals are close from the start', 'Little room to grow'], medium: ['Room to grow before you meet', 'Some land is worth fighting over'], large: ['Room for several great peoples', 'Longer journeys'], huge: ['The most peoples and the most to find', 'Needs a fast computer'] };
const LANDS = [['One continent', 'Everybody can be reached on foot', 'Borders fill up sooner'], ['Several continents', 'Time to grow on your own', 'Others are reached only by sea'], ['Islands', 'Fish, and trade by sea from the start', 'Little land for each people']];
const MOODS = [['Calm', 'They never attack you', 'They still race you to the goals'], ['Normal', 'They attack only with a good reason', 'Trust and borders need care'], ['Fierce', 'Danger keeps every year alive', 'They attack whenever they may win']];
const LENGTH_SAYS = { short: 'Smaller goals, up to the Iron era', medium: 'Goals up to the Medieval era', long: 'The largest goals, up to the last era' };
const ERAS_HERE = { 1: 'Bronze', 2: 'Iron', 3: 'Medieval', [WIN.LAST]: 'Last era' };
const big = n => n.toLocaleString('en-US');
const ICONS = {
  prosperity: '<ellipse cx="15" cy="24" rx="11" ry="2.6" fill="var(--shadow)"/><path d="M6 13h16v10H6z" fill="var(--wall)"/><path d="M3.5 14 14 4l10.5 10z" fill="var(--roof)"/><path d="M12 17h4v6h-4z" fill="var(--roof2)"/>',
  knowledge: '<ellipse cx="15" cy="24" rx="11" ry="2.4" fill="var(--shadow)"/><path d="M14 8C11 5.500 7 5.500 4 6.500v15c3-1 7-1 10 1.500z" fill="var(--wall)"/><path d="M14 8c3-2.500 7-2.500 10-1.500v15c-3-1-7-1-10 1.500z" fill="var(--field)"/><path d="M6.500 10.500c2-.4 3.500-.2 5 .6M6.500 14c2-.4 3.500-.2 5 .6M16.500 11.100c1.500-.8 3-1 5-.6M16.500 14.600c1.500-.8 3-1 5-.6" stroke="var(--roof2)" stroke-width="1.300" fill="none"/>',
  influence: '<ellipse cx="15" cy="24" rx="12" ry="2.6" fill="var(--shadow)"/><path d="M3 23V12l3-2 2.500 2v11zM19.500 23V12l3-2 2.500 2v11z" fill="var(--t-mount)"/><path d="M10.500 23V8l3.500-3 3.500 3v15z" fill="var(--t-mount)"/><path d="M14 5l3.500 3v15H14z" fill="var(--shadow)"/>',
  conquest: '<path d="M5 24 22 6M23 24 6 6" stroke="var(--roof2)" stroke-width="2.200" stroke-linecap="round"/><path d="m25 3-1 6-5-4.500zM3 3l1 6 5-4.500z" fill="var(--muted)"/><circle cx="14" cy="16" r="5.500" fill="var(--accent)" stroke="var(--roof2)" stroke-width="1.300"/><circle cx="14" cy="16" r="1.600" fill="var(--wall)"/>',
};
const WAY_ROWS = { prosperity: ['Prosperity', () => `${big(goals.people)} people, all eating well, for a year`, 'people', () => big(goals.people), 'people'],
  knowledge: ['Knowledge', () => goals.era === WIN.LAST ? 'Finish the last era’s great project' : `Finish the ${ERAS_HERE[goals.era]} great project`, 'era', () => ERAS_HERE[goals.era], 'era'],
  influence: ['Influence', () => `Win ${goals.votes}% of the council’s votes`, 'votes', () => goals.votes + '%', 'share of the votes'],
  conquest: ['Conquest', () => 'Every rival is gone or loyal to you, for a year'] };
const pick = (name, now, list, n = '') => `<div class="three ${n}">${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${v === now ? ' checked' : ''}>${t}</label>`).join('')}</div>`;
const flip = (name, on, label) => `<label class="switch"><input type="checkbox" role="switch" name="${name}" aria-label="${label}"${on ? ' checked' : ''}><i></i></label>`;
const stepper = (key, text, label, low, high) => `<div class="steps" role="group" aria-label="${label}"><button type="button" data-by="-1" data-key="${key}" aria-label="Less: ${label}" aria-disabled="${low}">−</button><output id="out-${key}" aria-live="polite">${text}</output><button type="button" data-by="1" data-key="${key}" aria-label="More: ${label}" aria-disabled="${high}">+</button></div>`;
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`;
const screenOf = (id, html) => { const y = storyBox.querySelector('.areas')?.scrollTop ?? 0, same = document.getElementById(id), f = document.activeElement, at = same && f && [f.name, f.value, f.dataset?.key, f.dataset?.by, f.dataset?.story];
  storyBox.innerHTML = html; if (!same) return storyBox.querySelector('h2').focus({ preventScroll: true });
  storyBox.querySelector('.areas').scrollTop = y; [...storyBox.querySelectorAll('input,button')].find(e => at && [e.name, e.value, e.dataset.key, e.dataset.by, e.dataset.story].every((v, i) => v === at[i]))?.focus({ preventScroll: true }); };
function showWorld() { opening.line = 'world'; storyEl.classList.add('side'); const [land, most] = WIN.SIZES[setup.size], s = SIZE_SAYS[setup.size], note = a => `<div class="fx" aria-live="polite">${fx(a)}</div>`;
  screenOf('worldForm', `<form class="life setup" id="worldForm"><header><h2 tabindex="-1">What kind of world?</h2><small>This stays the same for the whole game.</small></header>
    <div class="areas"><fieldset><legend>Size<span>${big(land)} land regions</span></legend>${pick('size', setup.size, Object.entries(SIZE_NAMES), 'four')}${note(['', ...s])}</fieldset>
    <fieldset><legend>Land</legend>${pick('land', setup.land, LANDS.map((l, i) => [i, l[0]]))}${note(LANDS[setup.land])}</fieldset>
    <div class="one"><div class="txt"><b>Rivals</b>Up to ${most} in this world</div>${stepper('rivals', setup.rivals, 'rivals', setup.rivals <= 1, setup.rivals >= most)}</div>
    <fieldset><legend>How rivals behave</legend>${pick('mood', setup.mood, MOODS.map((l, i) => [i, l[0]]))}${note(MOODS[setup.mood])}</fieldset>
    <div class="one"><div class="txt"><b>Places can change sides</b>A town may vote to join a neighbour</div>${flip('sides', setup.sides, 'Places can change sides')}</div>
    <div class="one"><div class="txt"><b><label for="worldNo" style="font:inherit">World number</label></b>The same number gives the same world</div><div class="world"><input id="worldNo" name="world" inputmode="numeric" maxlength="9" autocomplete="off" value="${setup.world}"><button type="button" class="btn" data-story="roll">New</button></div></div></div>
    <footer><button type="button" class="btn quiet" data-story="quick">Quick start</button><button class="btn main">Continue</button></footer></form>`); }
function showWins(warn) { opening.line = 'wins'; storyEl.classList.add('side'); const len = WIN.lengthOf(goals), on = WIN.WAYS.filter(w => goals.on[w]), S = WIN.STEPS;
  const says = warn ? 'One way to win has to stay on.' : on.length === 1 ? `${WAY_ROWS[on[0]][0]} is the only way to win this game.` : `Reach any one of these ${on.length} goals and you win.${goals.rivalsWin ? ' So does a rival who gets there first.' : ''}`;
  screenOf('winForm', `<form class="life setup" id="winForm"><header><h2 tabindex="-1">How is the game won?</h2><small>The first people to reach a goal wins. There is no time limit.</small></header>
    <div class="areas"><fieldset><legend>Length</legend>${pick('length', len, [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']])}<div class="fx" aria-live="polite">${len ? LENGTH_SAYS[len] : 'Your own numbers'}</div></fieldset>
    <div class="ways" role="group" aria-label="Ways to win">${WIN.WAYS.map(w => { const [n, t, key, text, label] = WAY_ROWS[w]; return `<div class="one${goals.on[w] ? '' : ' off'}">${flip('way-' + w, goals.on[w], n)}<svg viewBox="0 0 28 28" aria-hidden="true">${ICONS[w]}</svg><div class="txt"><b>${n}</b>${t()}</div>${key && goals.on[w] ? stepper(key, text(), label, goals[key] === S[key][0], goals[key] === S[key][S[key].length - 1]) : ''}</div>`; }).join('')}</div>
    <div class="one"><div class="txt"><b>Rivals can win too</b>${goals.rivalsWin ? 'You are warned a year before one does' : 'The game waits until you reach a goal'}</div>${flip('rivalsWin', goals.rivalsWin, 'Rivals can win too')}</div></div>
    <div class="adv${warn ? ' warn' : ''}" aria-live="polite">${advice('E', says)}</div>
    <footer><button type="button" class="btn quiet" data-story="toWorld">Back</button><button class="btn main">Start the story</button></footer></form>`); }
storyEl.addEventListener('change', e => { const { name, value, checked } = e.target;
  if (e.target.closest('#worldForm')) { if (name === 'size') { setup.size = value; setup.rivals = WIN.SIZES[value][1]; } else if (name === 'sides') setup.sides = checked; else if (name === 'world') { const n = parseInt(value.replace(/\D/g, ''), 10); if (n) setup.world = n; return; } else setup[name] = +value; showWorld(); }
  else if (e.target.closest('#winForm')) { let warn = false; if (name === 'length') goals = { ...goals, ...WIN.LENGTHS[value] }; else if (name === 'rivalsWin') goals = { ...goals, rivalsWin: checked }; else { const g = WIN.turn(goals, name.slice(4)); warn = g === goals; goals = g; } showWins(warn); } });
storyEl.addEventListener('submit', e => { if (e.target.id === 'worldForm') { e.stopImmediatePropagation(); e.preventDefault(); const no = document.getElementById('worldNo').value.replace(/\D/g, ''); if (+no) setup.world = +no; showWins(); } else if (e.target.id === 'winForm') { e.stopImmediatePropagation(); e.preventDefault(); setOut(); } }, true); // first, because the opening's own listener takes every other form for the name
storyEl.addEventListener('click', e => { const b = e.target.closest('button'), a = b?.dataset.story; if (!b) return;
  if (b.dataset.key) { if (b.getAttribute('aria-disabled') === 'true') return; const by = +b.dataset.by; if (b.dataset.key === 'rivals') { setup.rivals = Math.max(1, Math.min(WIN.SIZES[setup.size][1], setup.rivals + by)); showWorld(); } else { goals = WIN.step(goals, b.dataset.key, by); showWins(); } }
  else if (a === 'quick') { setup = { ...SETUP }; goals = WIN.goalsOf('medium'); setOut(); }
  else if (a === 'roll') { setup.world = 100000 + (setup.world * 16807 + 11) % 900000; showWorld(); }
  else if (a === 'toWorld') showWorld(); });
function setOut() { openStory(); walked = 0.1; storyCam(); } // the story goes on from where they stand
function openSetup() { openStory(); showWorld(); }
