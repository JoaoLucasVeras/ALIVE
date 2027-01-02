// The game's own world thread and rules. Each world has already lived for a while when the page opens it. Time can run faster than the game allows, and the page can read where settlers and roads are.
import gameData from "../../../../game/packages/data/game_data.json";
import { loadGameData } from "../../../../game/packages/data/src/index.ts";
import type { World } from "../../../../game/packages/sim/src/index.ts";
import {
  applyCommands,
  foodDaysIn,
  startGame,
  step,
  SYSTEMS,
  toNumber,
} from "../../../../game/packages/sim/src/index.ts";
import { GameHost } from "../../../../game/apps/client/src/session/game-host.ts";

const data = loadGameData(gameData);
/** By world: the day on which the page begins, and what Expansion was all the time. */
const BEGIN: Record<number, { day: number; expansion: "high" | "normal" }> = {
  12: { day: 311, expansion: "high" },
  6: { day: 313, expansion: "high" },
  13: { day: 504, expansion: "normal" },
};
let fast = 1,
  began = performance.now(),
  before = 0;
const now = () => before + (performance.now() - began) * fast;
const notes: { day: number; text: string }[] = [],
  places = new Set<number>(),
  roads = new Map<number, number>(),
  groups = new Set<number>();

function tell(w: World): void {
  const day = Math.floor(w.tick / 20),
    own = w.settlements.filter(({ civ }) => civ === 0),
    settlers = w.movers.find(
      ({ civ, kind }) => civ === 0 && kind === "settlers",
    );
  const name = (id: number) =>
      own.find((home) => home.id === id)?.name || "The first village",
    note = (text: string) => void notes.unshift({ day, text });
  if (settlers?.kind === "settlers" && !groups.has(settlers.since)) {
    groups.add(settlers.since);
    note(
      `${toNumber(settlers.people)} people leave with food for ${Math.round(settlers.goods.reduce((sum, { amount }) => sum + toNumber(amount), 0) / toNumber(settlers.people) / toNumber(data.defaults.people.foodPerDay))} days${settlers.cause === "full" ? ", as the village is full" : ", as Expansion is High"}`,
    );
  }
  for (const home of own) {
    if (!places.has(home.id)) {
      places.add(home.id);
      if (home.id) note(`${home.name} is founded`);
    }
    const to = roads.get(home.id);
    if (home.road && to === undefined) {
      roads.set(home.id, home.road.to);
      note(
        `Work begins on a road of ${home.road.way.length - 1} regions to ${name(home.road.to)}`,
      );
    }
    if (!home.road && to !== undefined) {
      roads.delete(home.id);
      note(`The road to ${name(to)} is ready. They share one store`);
    }
  }
  const people = w.civilisations[0]!,
    road = own.find((home) => home.road)?.road;
  postMessage({
    type: "camps",
    day,
    level: people.focus.expansion,
    out: settlers !== undefined,
    laying: road
      ? {
          to: name(road.to),
          laid: road.laid,
          of: road.way.length - 1,
          left:
            road.laid +
            toNumber(road.work) / toNumber(data.defaults.roads.workPerRegion),
        }
      : null,
    notes,
    places: own.map((home) => ({
      name: home.name || "The first village",
      people: Math.floor(toNumber(home.people)),
      food: Math.floor(toNumber(foodDaysIn(w, home, data))),
      joined: home.store === own[0]?.store && home !== own[0],
    })),
  });
}
const host = new GameHost({
  data,
  post: (message) => postMessage(message),
  clock: {
    now,
    after(ms, call) {
      const timer = setTimeout(call, ms / fast);
      return () => clearTimeout(timer);
    },
  },
  start: (settings, rules) => {
    const world = startGame(settings, rules),
      begin = BEGIN[settings.seed];
    if (begin) {
      applyCommands(world, [
        { type: "SetFocus", civ: 0, area: "expansion", level: begin.expansion },
      ]);
      for (let i = 0; i < begin.day * 20; i++) step(world, rules);
    }
    return world;
  },
  systems: [...SYSTEMS, { name: "for the report", every: "day", run: tell }],
});
addEventListener("message", ({ data: message }) => {
  if (message.type !== "fast") return void host.handle(message);
  before = now();
  began = performance.now();
  fast = message.fast;
});
