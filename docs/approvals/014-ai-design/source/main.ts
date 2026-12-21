// The page of report 014: the note's rules, thinking about the note's example.
import { deal, foodDays, free, goals, harvest, mockupFocus, toolDays } from './examples.ts';
import { AREAS, fx, plan } from './model.ts';
import type { Focus, Goal, Level, Verdict } from './model.ts';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const TITLES: Record<string, string> = {
  tools: 'Make tools', food: 'Fill the food stores', homes: 'Build homes', claimTin: 'Claim the Tin Hills',
  tradeTin: 'Swap grain for tin', border: 'Settle the river crossing', wheel: 'Invent the wheel',
  learn: 'Learning', scoutNorth: 'Scout the north', festival: 'Hold a festival',
};
const LEVELS: Level[] = ['low', 'normal', 'high'];
const name = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const days = (value: number) => Math.trunc(value / 1000);

let focus: Focus = { ...mockupFocus };
const on = { ordered: false, failed: false, full: false };

function today(): Goal[] {
  return goals()
    .filter((g) => g.id !== 'tradeTin' || (!on.full && !on.failed))
    .map((g) => {
      if (g.id === 'claimTin') return { ...g, ordered: on.ordered };
      if (g.id === 'food' && on.failed) return { ...g, need: fx(1), danger: true, asks: harvest.extra };
      return g;
    });
}

/** Each sentence is made from what the plan did, never written beside it. */
function advice(verdicts: Verdict[]): [string, string][] {
  const of = (id: string) => verdicts.find((v) => v.id === id);
  const lines: [string, string][] = [];
  const claim = of('claimTin');
  if (on.failed) lines.push(['Steward', `The harvest failed and food runs out in ${days(harvest.dayOneLasts)} days. 60 of us are looking for berries.`]);
  if (claim?.outcome === 'waits') lines.push(['Pathfinder', on.ordered ? 'Your order waits until our stores are safe. Then the settlers leave.' : 'The settlers wait until our stores are safe.']);
  else if (claim?.outcome === 'suggested') lines.push(['Pathfinder', 'There is tin in the Tin Hills, and nobody owns it yet. Shall we claim it?']);
  else if (claim) lines.push(['Pathfinder', `${claim.cause === 'order' ? 'As you ordered' : 'Because expansion is High'}, ${claim.workers} settlers left for the Tin Hills.`]);
  if (on.failed) lines.push(['Envoy', 'We need all our food, so no grain goes to Korran.']);
  else if (on.full) lines.push(['Envoy', 'Korran has plenty of grain and turned our offer down.']);
  else lines.push(['Envoy', 'We need tin, so I sent a caravan to Korran with 20 grain.']);
  lines.push(['Steward', `Tools run out in ${days(toolDays)} days. The smithy is making 12 more, and then we need tin.`]);
  const learn = of('learn');
  if (learn?.cause === 'focus') lines.push(['Scholar', `Because technology is ${name(focus.technology)}, ${focus.technology === 'low' ? 'only ' : ''}${learn.workers} of us work on new ideas. The wheel waits for 20 bronze.`]);
  else lines.push(['Scholar', 'The wheel waits for 20 bronze.']);
  return lines;
}

function draw(): void {
  const { verdicts } = plan(today(), focus, free);
  const bar = (v: Verdict) => {
    const state = v.outcome === 'chosen' ? String(v.workers) : v.id === 'wheel' ? 'Waits for bronze' : v.outcome === 'waits' ? 'Waits: danger' : v.outcome === 'suggested' ? 'Suggested to you' : 'Not now';
    const score = v.cause === 'danger' && v.outcome === 'chosen' ? 'danger, goes first' : `score ${(v.score / 1000).toFixed(2)}`;
    return `<li class="${v.outcome === 'chosen' ? '' : 'off'} ${v.cause === 'danger' && v.workers ? 'danger' : ''}"><span>${TITLES[v.id]}<small>${score}</small></span><i><u style="width:${Math.min(100, (v.workers / 40) * 100)}%"></u></i><b>${state}</b></li>`;
  };
  $('goals').innerHTML = verdicts.map(bar).join('');
  $('food').textContent = on.failed ? `Food runs out in ${days(harvest.dayOneLasts)} days: danger` : `Food in store for ${days(foodDays)} days, and holding steady`;
  $('says').innerHTML = advice(verdicts).map(([who, text]) => `<p><b>${who}</b> ${text}</p>`).join('');
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-area]'))
    b.setAttribute('aria-pressed', String(focus[b.dataset.area as keyof Focus] === b.dataset.level));
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-on]'))
    b.setAttribute('aria-pressed', String(on[b.dataset.on as keyof typeof on]));
}

$('areas').innerHTML = AREAS.map((a) => `<div class="area"><span>${name(a)}</span><div role="group" aria-label="${name(a)}">${LEVELS.map((l) => `<button type="button" data-area="${a}" data-level="${l}">${name(l)}</button>`).join('')}</div></div>`).join('');
document.addEventListener('click', (event) => {
  const b = (event.target as Element).closest('button');
  if (!b) return;
  const { area, level } = b.dataset;
  if (area && level) {
    const highs = AREAS.filter((a) => a !== area && focus[a] === 'high').length;
    const refused = level === 'high' && highs >= 2;
    $('note').textContent = refused ? 'Two areas are already High. Lower one first.' : 'Up to two areas can be High.';
    if (!refused) focus = { ...focus, [area]: level };
  } else if (b.dataset.on) {
    const key = b.dataset.on as keyof typeof on;
    on[key] = !on[key];
  } else {
    focus = { ...mockupFocus };
    on.ordered = on.failed = on.full = false;
  }
  draw();
});
// The page only says Korran agrees or refuses if the model does.
if (!deal(10, 20, 4).them.yes || deal(10, 20, 8).them.yes) throw new Error('The deal of the note changed');
draw();
