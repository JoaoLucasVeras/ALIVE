// The new settlement panel, drawn from what a place holds on one day. It is the look to approve; the game's own panel is built after that.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { Shot } from './states.ts';

const data = loadGameData(gameData), all = [...data.resources, ...data.goods], rules = data.defaults, SEASON = rules.time.daysPerSeason / (rules.time.daysPerSeason > 1000 ? 1000 : 1);
const nameOf = (id: string): string => [...all, ...data.buildings].find((row) => row.id === id)!.name, small = (id: string): string => nameOf(id).toLowerCase(), foodOf = (id: string) => all.find((row) => row.id === id)?.food ?? null;
/** What people wear, carry or work with. Everything else that is no food is a material. */
const MADE = ['flint_tools', 'baskets', 'hide_clothing'];
const KINDS = [['gather', 'Gathering'], ['craft', 'Crafting'], ['build', 'Building'], ['haul', 'Hauling'], ['learn', 'Learning']] as const, GROUPS = [['staple', 'Staples'], ['protein', 'Protein'], ['extras', 'Extras']] as const;
const whole = (n: number): string => (n < 1 ? '<1' : Math.floor(n).toLocaleString('en')), list = (words: string[], and = 'and'): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${and} ${words.at(-1)}`);

export interface Shown { shot: Shot; title?: string; village?: boolean }
const head = (title: string, side = ''): string => `<h3>${title}${side && `<span>${side}</span>`}</h3>`, bar = (share: number): string => `<div class="bar"><div style="width:${Math.min(100, share * 100)}%"></div></div>`;

function next({ shot, village }: Shown): string {
  const people = Math.floor(shot.place.people / 1000), most = village ? 150 : 50, days = Math.floor(shot.foodDays || 0), has = (id: string) => shot.place.buildings.includes(id);
  const needs: [boolean, string][] = village ? [[people >= 150, '150 people'], [has('market'), 'A market'], [true, 'A claimed region next to it'], [false, 'A Bronze era technology']] : [[people >= 50, '50 people'], [has('storehouse'), 'A storehouse'], [days >= SEASON, `Food for ${SEASON} days`]];
  return head(`Next: ${village ? 'Town' : 'Village'}`, `${people} of ${most} people`) + `<div class="prog"><div style="width:${Math.min(100, (people / most) * 100)}%"></div></div><ul class="needs">${needs.slice(1).map(([done, what]) => `<li class="${done ? 'done' : ''}"><i aria-hidden="true">${done ? '✓' : ''}</i>${what}<span class="unseen">${done ? ' (done)' : ' (still needed)'}</span></li>`).join('')}</ul>`;
}
function homes({ shot: { homes, place } }: Shown): string {
  const people = Math.floor(place.people / 1000), houses = place.buildings.filter((id) => id === 'house').length, full = people >= homes;
  const sites = place.sites.map(({ building, work, stopped }) => { const days = data.buildings.find(({ id }) => id === building)!.days / 1000, waits = stopped?.why === 'materials'; return `<span>${nameOf(building)}</span>${waits ? '' : bar(work / 1000 / days)}<span class="${waits ? 'wait' : ''}">${waits ? `waits for ${list(stopped.missing.map((any) => list(any.map(small), 'or')))}` : work > 0 ? `${Math.floor((work / 10) / days)}%` : 'next'}</span>`; }).join('');
  return head('Homes', `room for ${homes}`) + `<div class="note ${full ? 'warn' : ''}">${houses ? `${houses} ${houses > 1 ? 'houses' : 'house'} and the first tents` : 'The first tents'}${full ? ' are full, so nobody can be born' : ''}.</div>${sites && `<div class="jobs sites">${sites}</div>`}`;
}
function food({ shot: { place, store, foodDays, ate } }: Shown): string {
  if (place.store === null) return '';
  const hungry = place.hungryDays, grows = Math.round((rules.people.growthByFoodGroups[Math.max(0, ate.length - 1)]! / 1000 - 1) * 100), days = Math.floor(foodDays);
  const chips = GROUPS.map(([id, name]) => `<span class="chip ${!hungry && ate.includes(id) ? '' : 'off'}">${name}</span>`).join('');
  const words = hungry ? `Not enough to eat for ${hungry} days. ${hungry > 5 ? 'People are dying.' : 'After 5 days people die.'}` : ate.length === 1 ? 'Everyone eats the same. Other foods would help them grow faster.' : `A varied diet: your people grow ${grows}% faster.`;
  return head('Food', Object.keys(store).some(foodOf) ? days < 1 ? 'less than a day left' : `for ${days} ${days === 1 ? 'day' : 'days'}` : 'none left') + `<div class="chips">${chips}</div><div class="note ${hungry ? 'warn' : ''}">${words}</div>`;
}
function work({ shot: { place, workers } }: Shown): string {
  const people = Math.floor(place.people / 1000), busy = place.jobs.reduce((n, job) => n + job.workers, 0); if (!busy) return head('Work') + '<div class="note">Nobody has a job yet.</div>';
  const rows = KINDS.flatMap(([kind, name]) => { const jobs = place.jobs.filter((job) => job.kind === kind).sort((a, b) => b.workers - a.workers), n = jobs.reduce((sum, job) => sum + job.workers, 0); if (!n) return [];
    const parts = jobs.flatMap((job) => (job.kind === 'gather' ? [`${nameOf(job.resource)} ${job.workers}`] : job.kind === 'craft' ? [`${nameOf(job.recipe)} ${job.workers}`] : [])); return [`<span>${name}</span>${bar(n / busy)}<span>${n}</span>${parts.length ? `<small>${parts.join(' · ')}</small>` : ''}`]; });
  return head('Work', `${busy} of ${people} people`) + `<div class="jobs">${rows.join('')}</div><div class="note rest">${people - workers} are children and elders${workers > busy ? `, and ${workers - busy} have no work` : ''}.</div>`;
}
function stores({ shot: { place, store, room, shared } }: Shown): string {
  if (place.store === null) return head('Stores') + '<div class="note">Nothing in store yet.</div>';
  const groups: [string, string[]][] = [['Food', []], ['Materials', []], ['Tools and goods', []]];
  for (const id of Object.keys(store)) groups[foodOf(id) ? 0 : MADE.includes(id) ? 2 : 1]![1].push(id);
  const cells = (ids: string[]) => ids.sort((a, b) => store[b]! - store[a]!).map((id) => { const full = store[id]! >= (foodOf(id) ? room.food : room.other) * 0.99; return `<div><small>${nameOf(id)}</small>${whole(store[id]!)}${full ? '<em>full</em>' : ''}</div>`; }).join('');
  return head('Stores') + (shared.length ? `<div class="note">Shared by road with ${list(shared)}</div>` : '') + groups.filter(([, ids]) => ids.length).map(([name, ids]) => `<h4>${name}<span>up to ${name === 'Food' ? room.food : room.other} of each</span></h4><div class="stores">${cells(ids)}</div>`).join('');
}
export function panel(shown: Shown): string {
  const { shot: { place }, title, village } = shown, people = Math.floor(place.people / 1000);
  return `<div class="title"><b>${place.name || 'Ashvale'}</b><span class="tier">${village ? 'Village' : 'Camp'}${title ? ` · ${title}` : ''}</span></div><div class="under"><span class="note">${people} people · 1 region</span><button class="btn here">See the land</button></div>${next(shown)}${food(shown)}${homes(shown)}${work(shown)}${stores(shown)}`;
}
/** Somebody else's place. Made up, because neighbours come with version 0.6. */
export const rival = (): string => `<div class="title"><b>Korrhold</b><span class="tier rv">Village</span></div><div class="under"><span class="note"><span class="dot" style="background:var(--rival)"></span>Korran people · 2 regions</span><button class="btn here">See the land</button></div><div class="note hidden">You know where it lies and how large it is. Its people, food, work and stores are its own secret.</div>`;
