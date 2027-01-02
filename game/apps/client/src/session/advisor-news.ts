import type { LifeArea, Mover, Scout, Settlement, Settlers } from '@alive/sim';
import { LIFE_AREAS, TICKS_PER_DAY } from '@alive/sim';
import { LIFE } from '../panels/words.ts';
import { NEW_WAYS } from './advisor-words.ts';
import { dateAfter } from './calendar.ts';
import type { StoreHistory } from './describe-stores.ts';
import { describeStores } from './describe-stores.ts';
import { DESIGN } from './design-data.ts';
import { hardshipNews } from './hardship-news.ts';
import { landSayings, spreadText } from './land-words.ts';
import { learnedText, scholarSayings } from './scholar-says.ts';
import { backText, leftText, scoutSayings } from './scout-says.ts';
import {
  foundedText,
  roadBegunText,
  roadReadyText,
  roadSayings,
  settlersLeftText,
  settlerSayings,
  turnedBackText,
} from './settler-says.ts';
import type { PlaceBefore } from './place-news.ts';
import { placeNews, placeNow } from './place-news.ts';
import type { Advisor, Message } from './session-view.ts';
import type { Basic, Past, Saying } from './steward-says.ts';
import {
  BASICS,
  builtText,
  calmText,
  dangerText,
  daysLeft,
  inDanger,
  sayings,
} from './steward-says.ts';
import type { WorldState } from './worker-session.ts';

/** An advisor says at most one thing a minute, but for what is urgent. */
const PAUSE_SECONDS = 60;
const SECONDS_PER_DAY = 2; // at normal speed
/** A danger is over when it has stayed away for so many days, so that news does not come and go. */
const CALM_DAYS = 3;
/** News of something that happened is too old to tell after so many days. */
const FRESH_DAYS = 5;
/** An answer to the player keeps for longer than the pause, so that it is never lost. */
const ANSWER_DAYS = PAUSE_SECONDS / SECONDS_PER_DAY + 1;
/** Something has to wait for so many days before that is news. */
const PATIENCE_DAYS = 5;
/** What was not so for a season is new when it comes back. */
const FORGET_DAYS = DESIGN.defaults.time.daysPerSeason;
/** A store that is empty within one season is worth a warning. */
const WARN_DAYS = DESIGN.defaults.time.daysPerSeason;
const MESSAGES_KEPT = 30;

interface Danger {
  message: Message;
  /** What was said when it was worst, and how many days were left then. */
  text: string;
  left: number;
  calm: number;
}
interface Event extends Saying {
  /** The last day on which it is worth telling. */
  until: number;
  home?: Settlement['id'];
}
interface Said {
  key: string;
  /** The last day on which it was still so. */
  seen: number;
}

/** What `AdvisorNews` knows, as plain data. */
export interface KeptNews {
  messages: readonly Message[];
  nextId: number;
  day: number;
  wait: number;
  dangers: [string, Danger][];
  said: [string, Said][];
  waiting: [string, number][];
  built: [number, readonly string[]][];
  tools: number[];
  ways?: Partial<Record<LifeArea, number>>;
  known?: readonly string[];
  hardships?: readonly string[];
  places?: [number, PlaceBefore][];
  scouts?: [number, Mover][];
  roads?: [number, number][];
  events: readonly Event[];
}

/**
 * Turns what the people decided, and the reasons they saved, into what the advisors say. It looks at
 * the world once a day. Nothing is said that is not in the world. It belongs to the screen, so a save
 * keeps it beside the world, as `kept`.
 */
export class AdvisorNews {
  #messages: readonly Message[];
  #nextId: number;
  #day: number;
  #wait: number;
  readonly #dangers: Map<string, Danger>;
  readonly #said: Map<string, Said>;
  /** Since which day something waits. */
  readonly #waiting: Map<string, number>;
  readonly #built: Map<number, readonly string[]>;
  readonly #tools: Set<number>;
  #people = '';
  #ways: Partial<Record<LifeArea, number>> | undefined;
  #known: readonly string[] | undefined;
  /** What was told about droughts and floods. */
  #hardships: readonly string[];
  /** How large each place was yesterday, and its roles. */
  readonly #places: Map<number, PlaceBefore>;
  /** Who was out on the last day, by id. */
  #movers: Map<number, Mover>;
  /** To which place each place was laying a road on the last day. */
  #roads: Map<number, number> | undefined;
  #events: readonly Event[];

  /** For a game that was saved, give what `kept` was then. */
  constructor(kept?: KeptNews) {
    this.#messages = kept?.messages ?? [];
    this.#nextId = kept?.nextId ?? 1;
    this.#day = kept?.day ?? -1;
    this.#wait = kept?.wait ?? 0;
    this.#dangers = new Map(kept?.dangers);
    this.#said = new Map(kept?.said);
    this.#waiting = new Map(kept?.waiting);
    this.#built = new Map(kept?.built);
    this.#tools = new Set(kept?.tools);
    this.#ways = kept?.ways;
    this.#known = kept?.known;
    this.#hardships = kept?.hardships ?? [];
    this.#places = new Map(kept?.places);
    this.#movers = new Map(kept?.scouts);
    this.#roads = kept?.roads && new Map(kept.roads);
    this.#events = kept?.events ?? [];
  }

  /** Everything it knows, as plain data for a save. */
  get kept(): KeptNews {
    return {
      messages: this.#messages,
      nextId: this.#nextId,
      day: this.#day,
      wait: this.#wait,
      // Copies, as these are changed while they wait to be sent.
      dangers: [...this.#dangers].map(([key, danger]) => [key, { ...danger }]),
      said: [...this.#said].map(([key, said]) => [key, { ...said }]),
      waiting: [...this.#waiting],
      built: [...this.#built],
      tools: [...this.#tools],
      ...(this.#ways && { ways: this.#ways }),
      ...(this.#known && { known: this.#known }),
      hardships: this.#hardships,
      places: [...this.#places],
      scouts: [...this.#movers],
      ...(this.#roads && { roads: [...this.#roads] }),
      events: this.#events,
    };
  }

  /** What was said, newest first. */
  get messages(): readonly Message[] {
    return this.#messages;
  }

  /**
   * Call it with every state of the world. Only the first one after the morning of a day counts.
   * `people` is the name of the people, for a place without its own.
   */
  note(world: WorldState, history: StoreHistory, people: string): void {
    if (world.tick === 0) return;
    // Everything a day brings happens on its first tick.
    const day = Math.floor((world.tick - 1) / TICKS_PER_DAY);
    if (day === this.#day) return;
    this.#people = people;
    const first = this.#day < 0;
    this.#wait -= first ? 0 : ((day - this.#day) * SECONDS_PER_DAY) / Math.max(1, world.speed);
    this.#day = day;
    const runsOut = soonEmpty(world, history);
    const all: (Saying & { home?: Settlement['id'] })[] = [];
    const before = this.#movers;
    this.#movers = new Map(world.movers.map((mover) => [mover.id, mover]));
    if (!first) this.#watchSettlers(world, before);
    for (const home of world.settlements) {
      this.#watchBuildings(home, first);
      const past: Past = { hadTools: this.#hadTools(world, home, first), firstDay: day === 0 };
      this.#watchLand(world, home);
      this.#watchPlace(world, home);
      for (const basic of BASICS) this.#watchDanger(world, home, basic, past);
      const everybody = [
        ...sayings(world, home, runsOut),
        ...landSayings(world, home),
        ...scholarSayings(world, home),
        ...roadSayings(world.settlements, home),
      ];
      const calm = everybody.filter(({ topic }) => !this.#isUrgent(home, topic));
      all.push(...calm.map((saying) => ({ ...saying, home: home.id })));
    }
    this.#watchWays(world);
    this.#watchLearning(world);
    this.#watchScouts(world, before);
    this.#watchRoads(world);
    this.#events = this.#events.filter(({ until }) => day <= until);
    this.#tell(world, [...this.#events, ...scoutSayings(world), ...settlerSayings(world), ...all]);
  }

  /** Says the one thing that matters most, when it is time again and it is new. */
  #tell(world: WorldState, all: readonly (Saying & { home?: Settlement['id'] })[]): void {
    const name = ({ topic, home }: (typeof all)[number]): string => `${home ?? ''} ${topic}`;
    const waited = (one: (typeof all)[number]): boolean => {
      const id = `${name(one)} ${one.key}`;
      const since = this.#waiting.get(id) ?? this.#day;
      this.#waiting.set(id, since);
      return this.#day - since >= PATIENCE_DAYS;
    };
    const waiting = new Set(
      all.filter(({ waits }) => waits).map((one) => `${name(one)} ${one.key}`),
    );
    for (const id of this.#waiting.keys()) if (!waiting.has(id)) this.#waiting.delete(id);
    const isNew = (one: (typeof all)[number]): boolean => {
      const said = this.#said.get(name(one));
      return said?.key !== one.key || this.#day - said.seen > FORGET_DAYS;
    };
    const news = all
      .filter((one) => (!one.waits || waited(one)) && isNew(one))
      .sort((a, b) => b.rank - a.rank);
    for (const one of all) {
      const said = this.#said.get(name(one));
      if (said && !isNew(one)) said.seen = this.#day;
    }
    const [best] = news;
    if (!best || this.#wait > 0) return;
    this.#wait = PAUSE_SECONDS;
    this.#said.set(name(best), { key: best.key, seen: this.#day });
    this.#events = this.#events.filter((event) => event !== best);
    const home = world.settlements.find(({ id }) => id === best.home);
    this.#add(best.level, best.text, home, best.advisor);
  }

  #watchDanger(world: WorldState, home: Settlement, basic: Basic, past: Past): void {
    const key = `${home.id} ${basic}`;
    const danger = this.#dangers.get(key);
    if (inDanger(home, basic)) {
      const text = dangerText(world, home, basic, past);
      const left = daysLeft(world, home, basic);
      if (!danger) {
        const message = this.#add('urgent', text, home);
        this.#dangers.set(key, { message, text, left, calm: 0 });
      } else {
        danger.calm = 0;
        if (left <= danger.left) Object.assign(danger, { text, left });
        this.#change(danger, { text });
      }
    } else if (danger) {
      danger.calm += 1;
      const over = danger.calm >= CALM_DAYS;
      this.#change(
        danger,
        over ? { text: danger.text, over } : { text: calmText(world, home, basic) },
      );
      if (over) this.#dangers.delete(key);
    }
  }

  /** The land does not wait until an advisor may speak again, so this is told at once. */
  #watchLand(world: WorldState, home: Settlement): void {
    const isTold = (key: string): boolean => this.#hardships.includes(key);
    for (const { key, level, text } of hardshipNews(world, home, this.#day, isTold)) {
      this.#hardships = [...this.#hardships, key].slice(-MESSAGES_KEPT);
      this.#add(level, text, home);
    }
  }

  /** That a place has become larger, or covers more land, is told at once. News of its role waits for its turn. */
  #watchPlace(world: WorldState, home: Settlement): void {
    const before = this.#places.get(home.id);
    this.#places.set(home.id, placeNow(home));
    if (before && home.regions.length > before.regions) {
      this.#add('note', spreadText(world, home), home, 'Pathfinder');
    }
    const news = before && placeNews(home, before, world.civilisation);
    if (!news) return;
    const topic = 'role';
    this.#events = this.#events.filter((one) => one.topic !== topic || one.home !== home.id);
    if (news.grew) return void this.#add('note', news.text, home);
    this.#tellLater({
      ...{ topic, key: `${this.#day}`, level: 'note', rank: 5, text: news.text },
      ...{ until: this.#day + ANSWER_DAYS, home: home.id },
    });
  }

  #isUrgent(home: Settlement, topic: string): boolean {
    return BASICS.some(
      (basic) => topic.startsWith(basic) && this.#dangers.has(`${home.id} ${basic}`),
    );
  }

  #watchBuildings(home: Settlement, first: boolean): void {
    const before = [...(this.#built.get(home.id) ?? [])];
    this.#built.set(home.id, home.buildings);
    if (first) return;
    for (const building of home.buildings) {
      const at = before.indexOf(building);
      if (at >= 0) before.splice(at, 1);
      else {
        // Only the newest house is news.
        const topic = `${building} ready`;
        this.#events = this.#events.filter((one) => one.topic !== topic || one.home !== home.id);
        const text = builtText(home, building);
        this.#tellLater({
          topic,
          key: text,
          level: 'note',
          rank: 3,
          text,
          until: this.#day + FRESH_DAYS,
          home: home.id,
        });
      }
    }
  }

  #tellLater(event: Event): void {
    this.#events = [...this.#events, event];
  }

  /** People take in a new way of life in the morning. */
  #watchWays({ civilisation: { habits } }: WorldState): void {
    const before = this.#ways;
    this.#ways = Object.fromEntries(LIFE_AREAS.map((area) => [area, habits[area].toward]));
    if (!before) return;
    for (const area of LIFE_AREAS) {
      const { toward } = habits[area];
      const does = NEW_WAYS[area]?.[toward];
      if (before[area] === toward) continue;
      this.#events = this.#events.filter(({ topic }) => topic !== `way ${area}`);
      if (!does) continue;
      const text = `You chose “${LIFE[area].choices[toward][0]}”, so ${does}.`;
      this.#tellLater({
        topic: `way ${area}`,
        key: `${toward} ${this.#day}`,
        level: 'note',
        rank: 5,
        text,
        until: this.#day + ANSWER_DAYS,
      });
    }
  }

  /** What people learned keeps for two minutes, so that other news cannot push it out. */
  #watchLearning({ civilisation: { technologies } }: WorldState): void {
    const before = this.#known;
    this.#known = technologies;
    if (!before) return;
    for (const id of technologies) {
      if (before.includes(id)) continue;
      this.#tellLater({
        advisor: 'Scholar',
        topic: `learned ${id}`,
        key: id,
        level: 'note',
        rank: 4,
        text: learnedText(id),
        until: this.#day + 2 * ANSWER_DAYS,
      });
    }
  }

  /** When a scout leaves and what they have seen. What they bring home keeps for two minutes. */
  #watchScouts(world: WorldState, before: ReadonlyMap<number, Mover>): void {
    const scoutsIn = (list: Iterable<Mover>): Scout[] =>
      [...list].filter((mover) => mover.kind === 'scout');
    const tell = (key: number, rank: number, text: string, until: number, home: number): void => {
      this.#events = this.#events.filter(({ topic }) => topic !== 'scout');
      const news = { advisor: 'Pathfinder', topic: 'scout', level: 'note' } as const;
      this.#tellLater({ ...news, key: `${key} ${rank}`, rank, text, until, home });
    };
    for (const scout of scoutsIn(before.values())) {
      const home = world.settlements.find(({ id }) => id === scout.home);
      if (isOut(scout, this.#movers) || !home || home.people === 0) continue;
      const text = backText(world, home, scout, this.#day - scout.since);
      tell(scout.since, 4, text, this.#day + 2 * ANSWER_DAYS, home.id);
    }
    for (const scout of scoutsIn(this.#movers.values())) {
      if (isOut(scout, before)) continue;
      // What the one before them saw matters more than that somebody left again.
      if (this.#events.some(({ topic }) => topic === 'scout')) continue;
      tell(scout.since, 3, leftText(world, scout), this.#day + ANSWER_DAYS, scout.home);
    }
  }

  /** People who leave for good, and a new place, are too large to wait for a turn. */
  #watchSettlers(world: WorldState, before: ReadonlyMap<number, Mover>): void {
    const settlersIn = (list: Iterable<Mover>): Settlers[] =>
      [...list].filter((mover) => mover.kind === 'settlers');
    const homeOf = ({ home }: Settlers) => world.settlements.find(({ id }) => id === home);
    for (const settlers of settlersIn(this.#movers.values())) {
      if (isOut(settlers, before)) continue;
      this.#add('note', settlersLeftText(world, settlers), homeOf(settlers), 'Pathfinder');
    }
    for (const settlers of settlersIn(before.values())) {
      if (isOut(settlers, this.#movers)) continue;
      const camp = world.settlements.find(
        ({ id, regions }) => regions[0] === settlers.goal && !this.#places.has(id),
      );
      const [end] = world.settlements.filter(({ regions }) => regions[0] === settlers.goal);
      if (camp) {
        this.#add('note', foundedText(world, camp, homeOf(settlers)), camp, 'Pathfinder');
      } else if (end) {
        this.#add('note', turnedBackText(end.name || this.#people), end, 'Pathfinder');
      }
    }
  }

  /** When work on a road begins, and when two places share a store. */
  #watchRoads({ settlements }: WorldState): void {
    const before = this.#roads;
    this.#roads = new Map(settlements.flatMap(({ id, road }) => (road ? [[id, road.to]] : [])));
    if (!before) return;
    for (const home of settlements) {
      const [was, is] = [before.get(home.id), this.#roads.get(home.id)];
      if (was === is) continue;
      const tell = (to: number, rank: number, text: (place: string) => string): void => {
        const end = settlements.find(({ id }) => id === to);
        if (!end) return;
        this.#events = this.#events.filter(({ topic }) => topic !== `road ${to}`);
        this.#tellLater({
          ...{ advisor: 'Pathfinder', topic: `road ${to}`, key: `${rank}`, level: 'note', rank },
          ...{ text: text(end.name || this.#people), until: this.#day + 2 * ANSWER_DAYS },
          home: home.id,
        });
      };
      const joined = settlements.find(({ id }) => id === was)?.store === home.store;
      if (was !== undefined && joined) tell(was, 5, roadReadyText);
      if (is !== undefined) tell(is, 4, roadBegunText);
    }
  }

  #hadTools(world: WorldState, home: Settlement, first: boolean): boolean {
    const store = world.stores.find(({ id }) => id === home.store);
    const has = DESIGN.tools.some(({ good }) =>
      store?.goods.some((row) => row.good === good && row.amount > 0),
    );
    // Nobody knows what came before a game that was loaded.
    if (has || (first && this.#day > 0)) this.#tools.add(home.id);
    return this.#tools.has(home.id);
  }

  #add(
    level: Message['level'],
    text: string,
    home?: Settlement,
    advisor: Advisor = 'Steward',
  ): Message {
    const { season, day } = dateAfter(this.#day);
    const region = home?.regions[0];
    const message: Message = {
      id: this.#nextId++,
      advisor,
      level,
      text,
      when: `${season} ${day}`,
      ...(home &&
        region !== undefined && {
          place: { name: home.name || this.#people, settlement: home.id, region },
        }),
    };
    this.#messages = [message, ...this.#messages].slice(0, MESSAGES_KEPT);
    return message;
  }

  #change(danger: Danger, now: Partial<Message>): void {
    const { message } = danger;
    danger.message = { ...message, ...now };
    this.#messages = this.#messages.map((one) => (one.id === message.id ? danger.message : one));
  }
}

/** Whether the same people are still on the way. An id is used again once nobody has it. */
const isOut = ({ id, since }: Mover, list: ReadonlyMap<number, Mover>): boolean =>
  list.get(id)?.since === since;

/** In how many days food and tools run out if it goes on as now, where that is within a season. */
function soonEmpty(
  world: WorldState,
  history: StoreHistory,
): Partial<Record<'food' | 'tools', number>> {
  const stores = describeStores(world.stores, world.settlements, history) ?? [];
  return Object.fromEntries(
    stores.flatMap(({ id, daysLeft }) =>
      daysLeft !== undefined && daysLeft <= WARN_DAYS ? [[id, daysLeft]] : [],
    ),
  );
}
