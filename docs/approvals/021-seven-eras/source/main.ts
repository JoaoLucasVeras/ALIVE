import { DATA, look, total, type Why, type World } from './eras.ts';

/** What each era brings to play, and the rules that still have to be designed for it (new item 114). */
const SAYS: Record<string, { theme: string; asks: string[] }> = {
  stone: { theme: 'Gathering, hunting and the first farms', asks: [] },
  bronze: { theme: 'Metal, pottery and writing', asks: [] },
  iron: { theme: 'Iron tools, crafts and coins', asks: [] },
  medieval: { theme: 'Mills, guilds, steel and learning', asks: [] },
  renaissance: { theme: 'Printing, banking and ocean voyages', asks: ['Crossing an ocean and settling on the other side', 'Bringing crops back from overseas', 'How influence travels with books'] },
  industrial: { theme: 'Coal, steam, factories and railways', asks: ['Pollution: where it spreads and what it harms', 'Factories that run without workers', 'Railways that share stores across the map'] },
  modern: { theme: 'Electricity, oil, electronics and data', asks: ['How power reaches a place', 'Oil at sea and in deserts', 'Runoff, and clean power that ends pollution', 'How many more people a dense city holds'] },
};
const BRANCH: Record<string, string> = { land: 'Land', craft: 'Craft', society: 'Society' };
const WHY: Record<Exclude<Why, null>, string> = { ocean: 'Needs land across the ocean', price: 'Stuck: the first buildings cannot be paid for' };
const $ = (id: string) => document.getElementById(id)!;
let world: World = { overseas: true, olderPrice: false }, open = 'renaissance';

function draw(): void {
  const eras = look(world), sum = total(eras), era = eras.find((e) => e.id === open)!, says = SAYS[open]!;
  $('eras').innerHTML = eras.map((e) => {
    const all = [...e.technologies, ...e.buildings], ok = all.filter((x) => !x.why).length;
    return `<button type="button" data-era="${e.id}" aria-pressed="${e.id === open}" class="${ok < all.length ? 'short' : ''}"><b>${name(e.id)}</b><i><u style="width:${(ok / all.length) * 100}%"></u></i><small>${ok} of ${all.length}</small></button>`;
  }).join('');
  $('sum').innerHTML = `<b>${sum.learned} of ${sum.technologies}</b> technologies and <b>${sum.built} of ${sum.buildings}</b> kinds of building can be reached without trade.`;
  document.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(String(world[b.dataset.set as keyof World]) === b.dataset.to)));
  const branch = (id: string) => `<section><h3>${BRANCH[id]}</h3>${era.technologies.filter((t) => t.branch === id).map((t) => `<p class="${t.why ? 'no' : ''}"><b>${t.signature ? '★ ' : ''}${t.name}</b> ${t.effect}${t.why ? `<em>${WHY[t.why]}</em>` : ''}</p>`).join('')}</section>`;
  $('era').innerHTML = `<h2>${name(open)}</h2><p class="soft">${says.theme}</p><div class="three">${['land', 'craft', 'society'].map(branch).join('')}</div>
    <div class="two"><section><h3>Buildings</h3><div class="cols">${era.buildings.map((b) => `<p class="${b.why ? 'no' : ''}"><b>${b.name}</b>${b.makes.length ? ` makes ${b.makes.join(', ').toLowerCase()}` : ''}${b.why ? `<em>${WHY[b.why]}</em>` : ''}</p>`).join('')}</div></section>
    <section><h3>Still to design</h3>${says.asks.length ? says.asks.map((a) => `<p>${a}</p>`).join('') : '<p>The new rules of this era are in the build plan already.</p>'}</section></div>`;
}
const name = (id: string) => DATA.eras.find((e) => e.id === id)!.name;
document.addEventListener('click', (event) => {
  const b = (event.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
  const { era, set, to } = b.dataset;
  if (era) open = era;
  if (set) world = { ...world, [set]: to === 'true' };
  draw();
  if (era) document.querySelector<HTMLElement>(`[data-era=${era}]`)?.focus();
});
draw();
