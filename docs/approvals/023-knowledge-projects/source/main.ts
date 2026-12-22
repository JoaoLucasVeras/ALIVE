import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import { type Frame, Painter } from '../../011-larger-world/source/draw.ts';
import { sceneAt } from '../../011-larger-world/source/scene.ts';
import { DATA } from '../../021-seven-eras/source/eras.ts';
import { PROJECT_ART, STEPS } from './art.ts';
import { daysLeft, isDone, nextDay, partsOf, PROJECTS, start, type Project, type Work } from './rules.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const painter = new Painter($<HTMLCanvasElement>('map')), calm = matchMedia('(prefers-reduced-motion: reduce)');
const nameOf = new Map([['research', 'Research'], ...DATA.goods.map((g) => [g.id, g.name] as [string, string])]);
const technology = new Map(DATA.technologies.map((t) => [t.id, t.name]));
const LIST = PROJECTS.projects, eraName = (p: Project): string => DATA.eras.find((e) => e.id === p.era)!.name;
/** Bronze and Iron stand beside a town, because a city needs the Medieval era. */
const stageOf = (p: Project): number => (['bronze', 'iron'].includes(p.era) ? 2 : 3);

let goal = LIST[2]!.era, project = LIST[2]!, work: Work = start(), begun = false, running = false, lost = false, all = false, frozen = false;
let out = new Set<string>(), clock = 0, time = 0, last = performance.now();
const parts = () => partsOf(PROJECTS, project.id, DATA);
const n0 = (n: number): string => Math.floor(n / 1000).toLocaleString('en-US');

function step(): number {
  if (isDone(parts(), work)) return STEPS;
  return Math.min(STEPS - 1, Math.floor(Math.min(...parts().map((p) => (work.done[p.id] ?? 0) / p.need)) * STEPS));
}
const thing = () => sceneAt(stageOf(project)).plans.find((p) => p.town.place.id === 0)!.things.find((t) => t.name.startsWith('project-'))!;
function paint(seconds: number): void {
  const at = thing(); at.name = `project-${project.id}-${step()}@0`;
  const z = Math.min(painter.width / 380, painter.height / 270, 2.6);
  const f: Frame = { stage: stageOf(project), grown: 1, cam: { x: at.x, y: at.y - 14, z }, time, seconds, lifted: false };
  painter.draw(f);
}
function day(): void {
  const have = Object.fromEntries(parts().map((p) => [p.id, out.has(p.id) ? 0 : 1e9]));
  ({ work } = nextDay(PROJECTS, parts(), work, have));
  if (isDone(parts(), work)) running = false;
}
const html = (id: string, text: string): void => { if ($(id).innerHTML !== text) $(id).innerHTML = text; };
function show(): void {
  const done = isDone(parts(), work), waits = [...out].filter((id) => (work.done[id] ?? 0) < parts().find((p) => p.id === id)!.need);
  html('eras', LIST.map((p) => `<button type="button" data-id="${p.id}" aria-pressed="${p === project}">${eraName(p)}</button>`).join(''));
  $('name').textContent = project.name; $('what').textContent = `${project.what}.`;
  $('more').textContent = `You can begin once you know ${project.requires.map((r) => technology.get(r)).join(', ').replace(/, ([^,]*)$/, ' and $1')}. The idea comes from ${project.like.replace(/^The/, 'the')}.`;
  const wins = project.era === goal, at = 'Ashvale', left = daysLeft(PROJECTS, parts(), work);
  html('reward', `<b>Reward</b> ${project.reward.effect}`);
  html('goals', `<button type="button" data-goal="yes" aria-pressed="${wins}">It wins the game</button><button type="button" data-goal="no" aria-pressed="${!wins}">Only its reward</button>`);
  const [title, text] = done ? wins ? ['Your people win by Knowledge', `The ${project.name} was finished in ${work.days} days. If you play on, its reward stays.`] : [`${project.reward.effect}`, `The ${project.name} was finished in ${work.days} days. Its reward lasts as long as you hold ${at}.`]
    : lost ? [`${at} is lost`, 'All work on the project is lost with it. You can begin again somewhere else, from nothing.']
    : !begun ? ['Not begun yet', `It will stand in ${at}. ${wins ? 'Finishing it wins this game, so every people hears when work begins.' : 'It is not this game’s goal, so you build it for its reward.'}`]
    : waits.length ? [`Day ${work.days}: waiting for ${waits.map((w) => nameOf.get(w)!.toLowerCase()).join(' and ')}`, `At least ${left} days left once the wait is over. Trade for more, or make it.`]
    : [`Day ${work.days}: ${left} days left`, wins ? 'Every people knows, and may try to stop you.' : 'It uses its share every day. The rest of your research goes on.'];
  html('state', `<b>${title}</b><span>${text}</span>`); $('state').className = waits.length && !done && begun ? 'warn' : '';
  $('play').textContent = done || lost ? 'Start again' : running ? 'Pause' : begun ? 'Go on' : 'Begin the work';
  ($('lose') as HTMLButtonElement).disabled = !begun || done || lost;
  const share = (need: number): string => (need / PROJECTS.rules.days / 1000).toLocaleString('en-US');
  html('parts', parts().map((p) => { const got = work.done[p.id] ?? 0, stopped = out.has(p.id), label = nameOf.get(p.id)!;
    return `<div class="part${stopped ? ' out' : ''}"><b>${label}</b><span class="n">${n0(got)} of ${n0(p.need)} · ${share(p.need)} a day</span><div class="bar"><i style="width:${(got / p.need) * 100}%"></i></div>${p.id === 'research' ? '<span class="always">every day</span>' : `<button type="button" data-out="${p.id}" aria-pressed="${stopped}" aria-label="${stopped ? `${label} arrive again` : `${label} run out`}">${stopped ? 'Bring back' : 'Run out'}</button>`}</div>`; }).join(''));
  $('view').textContent = all ? 'Back to the town' : 'See all six'; $('view').className = all ? 'all' : '';
  $('all').hidden = !all;
  if (all) for (const b of $('all').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === project.id));
}
function gallery(): void {
  const theme = THEMES[currentThemeName()];
  $('all').innerHTML = LIST.map((p) => `<button type="button" data-id="${p.id}"><canvas width="560" height="520" aria-hidden="true"></canvas><b>${p.name}</b><span>${eraName(p)} · ${p.reward.effect}</span></button>`).join('');
  [...$('all').querySelectorAll('canvas')].forEach((canvas, i) => { const c = canvas.getContext('2d')!; c.setTransform(4.5, 0, 0, 4.5, 278, 430); PROJECT_ART[`project-${LIST[i]!.id}-${STEPS}`]!.draw(new Pen(c, theme)); });
}
function pick(id: string): void { const wins = project.era === goal; project = LIST.find((p) => p.id === id)!; if (wins) goal = project.era; else if (project.era === goal) goal = ''; reset(); }
function reset(): void { work = start(); begun = running = lost = false; out = new Set(); clock = 0; show(); if (frozen) paint(0); }
function toggle(): void {
  if (isDone(parts(), work) || lost) { reset(); return; }
  begun = true; running = !running; show();
}
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button:not(:disabled)'); if (!b) return;
  const again = (s: string): void => document.querySelector<HTMLElement>(s)?.focus({ preventScroll: true });
  if (b.dataset.id) { const inside = !!b.closest('#all'); all = false; pick(b.dataset.id); again(inside ? '#view' : `#eras [data-id=${b.dataset.id}]`); }
  else if (b.dataset.goal) { goal = b.dataset.goal === 'yes' ? project.era : ''; show(); again(`[data-goal=${b.dataset.goal}]`); }
  else if (b.dataset.out) { const id = b.dataset.out; if (!out.delete(id)) out.add(id); show(); again(`[data-out=${id}]`); }
  else if (b.id === 'play') toggle();
  else if (b.id === 'lose') { running = false; lost = true; work = start(); show(); $('play').focus(); }
  else if (b.id === 'view') { all = !all; show(); }
});
function advance(seconds: number): void {
  if (!calm.matches) time += seconds;
  if (!running) return;
  clock += seconds * 5; const days = Math.floor(clock); clock -= days;
  for (let k = 0; k < days && running; k++) day();
  if (days) show();
}
function tick(now: number): void {
  const seconds = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(tick);
  if (frozen) return; advance(seconds); paint(calm.matches ? 0 : seconds);
}
function applyTheme(): void { const theme = currentThemeName(); shareWithStyles(THEMES[theme]); painter.setTheme(theme); gallery(); show(); }
new ResizeObserver(() => { painter.resize(); paint(0); }).observe(painter.canvas);
onThemeChange(applyTheme); painter.resize(); applyTheme(); requestAnimationFrame(tick);
/** For the checks and the clip only: time moves when told to. */
Object.assign(window, { page: { freeze: () => { frozen = true; }, advance: (s: number) => { advance(s); paint(s); }, days: (n: number) => { for (let k = 0; k < n && running; k++) day(); show(); paint(0.016); }, get work() { return work; }, get step() { return step(); } } });
