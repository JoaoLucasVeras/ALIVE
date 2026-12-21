import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { civColours } from './art.ts';
import { type Frame, LEFT, type Look, Painter, TOP, WORLD_H, WORLD_W } from './draw.ts';
import { CELLS, centre, LAND_COUNT, R, WIDE } from './land.ts';
import { CIVS, STAGES, TIERS } from './peoples.ts';
import { sceneAt } from './scene.ts';
import type { Plan } from './town.ts';

/** What each stage is, in plain words. Examples only: the rules are designed with Joao, stage by stage. */
const ABOUT = [
  { text: 'A few families around one fire.', leads: 'The elders, by talking', border: 'Only the camp’s own region is marked. There is no border yet, and fog hides the rest.', seat: 'A campfire', home: 'Camp' },
  { text: 'A village and its camps share one name.', leads: 'A council that meets at the standing stones', border: 'A broken line with painted posts. It shows where your people roam.', seat: 'A painted pole', home: 'Village' },
  { text: 'One family leads, and smaller places send it food.', leads: 'A chief, from a great hall', border: 'A solid line with wooden watchtowers. Striped land is claimed by two peoples.', seat: 'A great hall', home: 'Town' },
  { text: 'One ruler, one law and many towns.', leads: 'A king or queen, from a castle', border: 'A double line with stone forts. Roads and bridges join the towns.', seat: 'A crown', home: 'City' },
  { text: 'Many lands under one crown.', leads: 'An emperor or empress, with a governor in each province', border: 'A gold line. Dotted lines divide provinces. Striped lands have sworn loyalty.', seat: 'A crown with laurels', home: 'City' },
];

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const painter = new Painter($<HTMLCanvasElement>('map'));
const { canvas } = painter;
const small = $<HTMLCanvasElement>('small');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const phone = (): boolean => painter.width <= 860;

const cam: Look = { x: 515, y: 534, z: 1.45 };
let stage = 0;
let before: number | undefined;
let grown = 1;
let lifted = false;
let picked: number | undefined;
let follow: 'people' | 'town' = 'people';
let time = 0;
let playing = 0;
let flight: { from: Look; to: Look; start: number; length: number } | undefined;
let smallDirty = true;

function applyTheme(): void {
  const name = currentThemeName();
  shareWithStyles(THEMES[name]);
  painter.setTheme(name);
  document.querySelectorAll<HTMLImageElement>('[data-icon]').forEach((img) => (img.src = painter.icon(`stage${img.dataset.icon}@0`)));
  if (picked !== undefined) showPlace();
  smallDirty = true;
}

// Camera
const leastZoom = (): number => Math.max(painter.width / (WORLD_W - WIDE), painter.height / (WORLD_H - R));
function clampCam(at: Look): Look {
  const z = Math.min(2.6, Math.max(leastZoom(), at.z));
  const w = painter.width / 2 / z;
  const h = painter.height / 2 / z;
  return {
    z,
    x: Math.min(LEFT + WORLD_W - WIDE / 2 - w, Math.max(LEFT + WIDE / 2 + w, at.x)),
    y: Math.min(TOP + WORLD_H - R / 2 - h, Math.max(TOP + R / 2 + h, at.y)),
  };
}
function moveTo(at: Look): void {
  Object.assign(cam, clampCam(at));
  smallDirty = true;
}
function fly(to: Look, length = 1700): void {
  const target = clampCam(to);
  if (calm.matches) {
    flight = undefined;
    moveTo(target);
    showZoom();
    return;
  }
  flight = { from: { ...cam }, to: target, start: performance.now(), length };
}
function stepFlight(now: number): void {
  if (!flight) return;
  const { from, to, start, length } = flight;
  const t = Math.min(1, (now - start) / length);
  const u = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const z = Math.exp(Math.log(from.z) + (Math.log(to.z) - Math.log(from.z)) * u);
  // Moving in step with the zoom keeps the target still on the screen.
  const w = Math.abs(1 / to.z - 1 / from.z) < 1e-4 ? u : (1 / z - 1 / from.z) / (1 / to.z - 1 / from.z);
  moveTo({ x: from.x + (to.x - from.x) * w, y: from.y + (to.y - from.y) * w, z });
  showZoom();
  if (t === 1) flight = undefined;
}
/** The part of the screen that no panel covers. */
function clearArea(): { x: number; y: number; w: number; h: number } {
  const strip = $('strip').getBoundingClientRect();
  if (phone()) return { x: 0, y: 118, w: painter.width, h: Math.max(160, strip.top - 128) };
  const left = $('about').getBoundingClientRect().right + 14;
  return { x: left, y: 78, w: painter.width - left - 14, h: strip.top - 92 };
}
function fit(l: number, t: number, r: number, b: number, most: number): Look {
  const area = clearArea();
  const z = Math.min(most, Math.max(leastZoom(), Math.min(area.w / (r - l), area.h / (b - t))));
  return {
    z,
    x: (l + r) / 2 - (area.x + area.w / 2 - painter.width / 2) / z,
    y: (t + b) / 2 - (area.y + area.h / 2 - painter.height / 2) / z,
  };
}
function viewOf(at: number): Look {
  if (at === 0) return phone() ? { x: 485, y: 544, z: 1.2 } : { x: 515, y: 534, z: 1.45 };
  const { world, plans } = sceneAt(at);
  if (follow === 'town') {
    const [l, t, r, b] = plans.find((p) => p.town.place.id === 0)!.box;
    return fit(l - 90, t - 60, r + 90, b + 70, 1.5);
  }
  const mine = CELLS.filter((h) => world.owner[h.i] === 0);
  const xs = mine.map((h) => h.x);
  const ys = mine.map((h) => h.y);
  return fit(Math.min(...xs) - 110, Math.min(...ys) - 110, Math.max(...xs) + 110, Math.max(...ys) + 110, 1.2);
}

// Stages
const number = (n: number): string => n.toLocaleString('en-US');
function setStage(next: number, move = true): void {
  if (next !== stage) {
    before = calm.matches ? undefined : stage;
    grown = calm.matches ? 1 : 0;
    stage = next;
    if (picked !== undefined && !sceneAt(stage).seats.has(picked)) picked = undefined;
  }
  if (move) fly(viewOf(stage), 2200);
  showStage();
  showPlace();
  smallDirty = true;
}
function showStage(): void {
  const { world } = sceneAt(stage);
  const about = ABOUT[stage]!;
  const home = world.towns[0]!;
  const places = world.towns.filter((t) => t.place.civ === 0);
  $('stage').textContent = STAGES[stage]!;
  $('numbers').innerHTML = `<div><i style="background:var(--accent)"></i>People ${number(world.people[0]!)}</div><div><i style="background:var(--tree)"></i>Regions ${number(world.held[0]!)}</div><div><i style="background:var(--roof)"></i>Places ${places.length}</div>`;
  $('about').innerHTML = `<h2>${STAGES[stage]} <span class="note">stage ${stage + 1} of 5</span></h2><p>${about.text}</p>
    <div class="more"><h3>Who leads</h3><p>${about.leads}</p><h3>On the map</h3><p>${about.border}</p>
    <h3>The first home</h3><p>Ashvale is a ${about.home.toLowerCase()} on ${home.span.length} region${home.span.length > 1 ? 's' : ''}, with ${number(home.people)} people.</p>
    <p class="note">All numbers and rules here are examples.</p></div>`;
  document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) => {
    const on = +b.dataset.stage! === stage;
    b.classList.toggle('on', on);
    b.classList.toggle('past', +b.dataset.stage! < stage);
    b.setAttribute('aria-pressed', String(on));
  });
}

// One place
const KNOWN: Record<string, string> = {
  castle: 'castle', chiefHall: 'great hall', townHall: 'town hall', longhouse: 'longhouse', market: 'market', dome: 'temple with a golden dome', landmark: 'temple', school: 'school', statue: 'statue',
  storehouse: 'storehouse', smithy: 'smithy', kiln: 'kiln', mill: 'windmill', fold: 'sheep', dock: 'dock', ship: 'ship', totem: 'painted pole', well: 'well',
};
/** What really stands in each region of a place, read from the drawing itself. */
function partsOf(plan: Plan): string[] {
  const found = plan.town.span.map(() => new Set<string>());
  for (const { name, x, y } of plan.things) {
    const word = KNOWN[name.split('@')[0]!];
    if (!word) continue;
    const far = plan.town.span.map((i) => Math.hypot(CELLS[i]!.x - x, CELLS[i]!.y - y));
    found[far.indexOf(Math.min(...far))]!.add(word);
  }
  const order = Object.values(KNOWN);
  return found.map((words) => {
    const list = [...words].sort((a, b) => order.indexOf(a) - order.indexOf(b)).slice(0, 3);
    const text = plan.town.tier === 0 ? 'fire and tents' : list.length ? list.join(', ') : 'homes';
    return text[0]!.toUpperCase() + text.slice(1);
  });
}
function showPlace(): void {
  const card = $('place');
  const { world, seats, plans } = sceneAt(stage);
  const town = picked === undefined ? undefined : seats.get(picked);
  card.hidden = !town;
  document.querySelector('.game')!.classList.toggle('picking', !!town);
  if (!town) return;
  const { place, tier, span, people, capital } = town;
  const civ = CIVS[place.civ]!;
  const ink = civColours(currentThemeName())[place.civ]!;
  const next = [50, 150, 400][tier];
  const parts = partsOf(plans.find((p) => p.town === town)!);
  card.innerHTML = `<div class="title"><b>${place.name}</b><button class="x" id="closePlace" aria-label="Close">×</button></div>
    <div class="note"><i class="dot" style="background:${ink}"></i>${civ.name} · ${STAGES[world.stageOf[place.civ]!]}${capital ? ' · first home' : ''}</div>
    <h3>${TIERS[tier]}</h3><div class="stores"><div><small>People</small>${number(people)}</div><div><small>Regions</small>${span.length}</div></div>
    ${next ? `<h3>Next: ${TIERS[tier + 1]}</h3><div class="prog"><div style="width:${Math.min(100, Math.round((people / next) * 100))}%"></div></div><div class="note">${number(people)} of ${next} people</div>` : ''}
    <h3>${span.length > 1 ? 'What stands in each region' : 'What stands here'}</h3><ol class="parts">${parts.map((p) => `<li>${p}</li>`).join('')}</ol>`;
  $('closePlace').onclick = () => {
    picked = undefined;
    showPlace();
    canvas.focus();
  };
}

function showZoom(): void {
  const { z } = cam;
  const name = z < Math.max(0.27, leastZoom() * 1.15) ? 'World' : z < 0.6 ? 'Strategic' : z > 1.35 ? 'Close' : 'Regional';
  document.querySelectorAll('[data-zoom]').forEach((b) => {
    const on = (b as HTMLElement).dataset.zoom === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function zoomTo(z: number, px = painter.width / 2, py = painter.height / 2): void {
  const next = Math.min(2.6, Math.max(leastZoom(), z));
  const wx = (px - painter.width / 2) / cam.z + cam.x;
  const wy = (py - painter.height / 2) / cam.z + cam.y;
  moveTo({ z: next, x: wx - (px - painter.width / 2) / next, y: wy - (py - painter.height / 2) / next });
  showZoom();
}

function stopPlaying(): void {
  clearTimeout(playing);
  playing = 0;
  $('play').textContent = 'Play the story';
}
function playOn(): void {
  if (stage === 4) {
    stopPlaying();
    return;
  }
  setStage(stage + 1);
  playing = window.setTimeout(playOn, 6500);
}

// Buttons
$('stages').innerHTML = STAGES.map((name, i) => `<button data-stage="${i}"><img data-icon="${i}" alt="" width="30" height="30"><span>${name}</span></button>`).join('');
$('stages').onclick = (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-stage]');
  if (!b) return;
  stopPlaying();
  setStage(+b.dataset.stage!);
};
$('play').onclick = () => {
  if (playing) {
    stopPlaying();
    return;
  }
  $('play').textContent = 'Stop';
  setStage(0);
  playing = window.setTimeout(playOn, 3000);
};
document.querySelectorAll<HTMLElement>('[data-follow]').forEach((b) => {
  b.onclick = () => {
    follow = b.dataset.follow as typeof follow;
    document.querySelectorAll('[data-follow]').forEach((o) => {
      o.classList.toggle('on', o === b);
      o.setAttribute('aria-pressed', String(o === b));
    });
    fly(viewOf(stage));
  };
});
$('fog').onclick = () => {
  lifted = !lifted;
  $('fog').textContent = lifted ? 'Bring back the fog' : 'Lift the fog';
  $('fog').setAttribute('aria-pressed', String(lifted));
  smallDirty = true;
};
document.querySelectorAll<HTMLElement>('[data-zoom]').forEach((b) => {
  b.onclick = () => {
    stopPlaying();
    const z = { World: 0, Strategic: 0.42, Regional: 0.9, Close: 1.8 }[b.dataset.zoom!]!;
    if (!z) fly({ x: LEFT + WORLD_W / 2, y: TOP + WORLD_H / 2, z: 0 });
    else if (cam.z < 0.3) {
      // Coming down from the whole world, land at home.
      const [x, y] = centre(5, 6);
      fly({ x, y, z });
    } else fly({ ...cam, z }, 900);
  };
});

// Mouse, touch and keyboard
const touches = new Map<number, [number, number]>();
let moved = 0;
let pinch = 0;
const local = (e: PointerEvent | WheelEvent): [number, number] => {
  const box = canvas.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top];
};
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  flight = undefined;
  stopPlaying();
  zoomTo(cam.z * Math.exp(-e.deltaY * 0.0015), ...local(e));
}, { passive: false });
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, local(e));
  if (touches.size === 1) moved = 0;
  flight = undefined;
  canvas.classList.add('drag');
  const [a, b] = [...touches.values()];
  pinch = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
});
canvas.addEventListener('pointermove', (e) => {
  const old = touches.get(e.pointerId);
  if (!old) return;
  const now = local(e);
  touches.set(e.pointerId, now);
  const [a, b] = [...touches.values()];
  if (a && b) {
    const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoomTo((cam.z * gap) / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    pinch = gap;
    moved += 10;
    return;
  }
  moved += Math.abs(now[0] - old[0]) + Math.abs(now[1] - old[1]);
  if (moved > 4) stopPlaying();
  moveTo({ ...cam, x: cam.x - (now[0] - old[0]) / cam.z, y: cam.y - (now[1] - old[1]) / cam.z });
});
function lift(e: PointerEvent): void {
  if (!touches.delete(e.pointerId)) return;
  pinch = 0;
  if (!touches.size) canvas.classList.remove('drag');
  if (e.type === 'pointercancel' || moved > 5) return;
  const [px, py] = local(e);
  const wx = (px - painter.width / 2) / cam.z + cam.x;
  const wy = (py - painter.height / 2) / cam.z + cam.y;
  const { world } = sceneAt(stage);
  let best: number | undefined;
  let gap = Math.max(R, 26 / cam.z);
  for (const t of world.towns) {
    if (!lifted && world.fog[t.place.cell.i] === 2) continue;
    if (cam.z < 0.25 && !t.capital && t.tier < 3) continue;
    for (const i of t.span) {
      const d = Math.hypot(CELLS[i]!.x - wx, CELLS[i]!.y - wy);
      if (d < gap) {
        gap = d;
        best = t.place.id;
      }
    }
  }
  picked = best;
  showPlace();
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('keydown', (e) => {
  const step = 60 / cam.z;
  const go: Record<string, () => void> = {
    ArrowLeft: () => moveTo({ ...cam, x: cam.x - step }),
    ArrowRight: () => moveTo({ ...cam, x: cam.x + step }),
    ArrowUp: () => moveTo({ ...cam, y: cam.y - step }),
    ArrowDown: () => moveTo({ ...cam, y: cam.y + step }),
    '+': () => zoomTo(cam.z * 1.2),
    '=': () => zoomTo(cam.z * 1.2),
    '-': () => zoomTo(cam.z / 1.2),
  };
  if (!go[e.key]) return;
  e.preventDefault();
  flight = undefined;
  stopPlaying();
  go[e.key]!();
});
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || picked === undefined) return;
  picked = undefined;
  showPlace();
});
small.addEventListener('click', (e) => {
  const box = small.getBoundingClientRect();
  stopPlaying();
  fly({ ...cam, x: LEFT + ((e.clientX - box.left) / box.width) * WORLD_W, y: TOP + ((e.clientY - box.top) / box.height) * WORLD_H }, 700);
});

// Every frame
const frame = (seconds: number): Frame => ({ stage, before, grown, cam, time, seconds, lifted, picked });
let last = performance.now();
let frozen = false;
function tick(now: number): void {
  const seconds = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(tick);
  if (frozen) return;
  const moving = calm.matches ? 0 : seconds;
  time += moving;
  if (before !== undefined) {
    grown = Math.min(1, grown + seconds / 2.4);
    if (grown === 1) before = undefined;
  }
  stepFlight(now);
  painter.draw(frame(moving));
  if (smallDirty) {
    painter.small(small, frame(0));
    smallDirty = false;
  }
}
function resized(): void {
  painter.resize();
  moveTo(cam);
  showZoom();
}
addEventListener('resize', resized);
new ResizeObserver(resized).observe(canvas);
onThemeChange(applyTheme);
painter.resize();
applyTheme();
moveTo(viewOf(0));
showStage();
showZoom();
$('size').textContent = `${number(LAND_COUNT)} land regions`;
document.fonts?.ready.then(() => (smallDirty = true));
requestAnimationFrame(tick);
// The next stage is made ready while nothing else happens, so buttons answer at once.
[1, 2, 3, 4].forEach((s, i) => setTimeout(() => sceneAt(s), 400 + i * 250));

/** For the checks only: fixed views and times. */
Object.assign(window, {
  alive: {
    cam, painter, sceneAt, WIDE,
    show(options: { stage?: number; cam?: Look; time?: number; lifted?: boolean; picked?: number }): void {
      frozen = true;
      flight = undefined;
      before = undefined;
      grown = 1;
      if (options.stage !== undefined) stage = options.stage;
      if (options.lifted !== undefined) lifted = options.lifted;
      if (options.cam) Object.assign(cam, clampCam(options.cam));
      picked = options.picked;
      time = options.time ?? 0;
      showStage();
      showPlace();
      showZoom();
      painter.draw(frame(0));
      painter.small(small, frame(0));
    },
    viewOf,
    state: () => ({ stage, picked, lifted, follow, playing: !!playing, flying: !!flight, changing: before !== undefined, cam: { ...cam } }),
  },
});
