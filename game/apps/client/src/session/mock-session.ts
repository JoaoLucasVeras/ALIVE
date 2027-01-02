import type { FocusArea, Guidance, OrderKind, PlayerCommand, Speed } from '@alive/sim';
import { checkCommand, FOCUS_AREAS, LIFE_AREAS, startingGuidance } from '@alive/sim';
import { cellToId } from '@alive/hex';
import { campMap } from '../render/sample-map.ts';
import { FOCUS_NAMES, LEVEL_NAMES, LIFE } from '../panels/words.ts';
import { dateAfter } from './calendar.ts';
import type { SampleDecision } from './sample-game.ts';
import { FOOD_GATHERED, LIFE_ADVISORS, newcomers, OUTWARD, SAMPLE_ORDERS } from './sample-game.ts';
import type {
  Advisor,
  GameState,
  Message,
  OrderOffer,
  RunningOrder,
  SessionView,
  StoreGroup,
  StoreState,
} from './session-view.ts';

const HOME = cellToId(campMap().size, campMap().homes[0]?.cell ?? { col: 0, row: 0 });
const DAY = 2; // seconds at normal speed
const DONE_SHOWN = 4; // seconds a finished order keeps its slot
const GAIN_SHOWN = 6;
const DECISION_AFTER = 10; // days after the first order
const MESSAGES_KEPT = 30;
const PEOPLE = 10;
const WORKERS = 6;
// Default numbers: a worker gathers 1.2 food a day, and a person eats 0.4.
const GATHERED = 1.2;
const EATEN = 0.4;

type Good = 'food' | 'wood' | 'stone';

/** The sample game always has one home. */
export interface SampleState extends GameState {
  settlements: [GameState['settlements'][number]];
}

interface Running {
  id: number;
  order: OrderKind;
  /** Game seconds when it began. */
  since: number;
  /** Real seconds since it finished. */
  done?: number;
}

/**
 * A made-up game that follows the mockup's Stone era camp. It stands in for the simulation, so
 * the panels can be built and tried first.
 */
export class MockSession implements SessionView {
  #civ = 'Ashvale';
  /** Game seconds since the start, at normal speed. */
  #time = 0;
  #speed: Speed = 1;
  #guidance = startingGuidance();
  #stores = { food: 60, wood: 10, stone: 5 };
  #gained: { good: Good; amount: number; left: number }[] = [];
  #orders: Running[] = [];
  #finished = new Set<OrderKind>();
  #ordersFinished = 0;
  #messages: Message[] = [];
  /** Game seconds when the one sample decision comes. The first order sets it. */
  #decisionAt: number | undefined;
  #decision: { id: number; card: SampleDecision } | undefined;
  #nextId = 1;
  #listeners = new Set<() => void>();
  #state: SampleState;

  /** Begins the game, and keeps it going. */
  static start(): MockSession {
    const session = new MockSession();
    let last = performance.now();
    setInterval(() => {
      const now = performance.now();
      // After the computer sleeps, the game goes on from where it was.
      session.advance(Math.min(0.25, (now - last) / 1000));
      last = now;
    }, 100);
    return session;
  }

  constructor() {
    this.#say('Steward', 'Ten of us, three tents and a few baskets of food. We are ready.');
    this.#say('Pathfinder', 'There is still smoke in the east. Someone else lives there.');
    this.#state = this.#describe();
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  getState(): SampleState {
    return this.#state;
  }

  /** The sample's land is only a picture. */
  region(): undefined {
    return undefined;
  }

  send(command: PlayerCommand): void {
    if (checkCommand(command, this.#state.guidance)) return;
    this.#apply(command);
    this.#changed();
  }

  /** Lets time pass. `seconds` are real ones; the game's own time follows its speed. */
  advance(seconds: number): void {
    const moved = this.#decision ? 0 : seconds * this.#speed;
    this.#time += moved;
    const perDay = this.#foodPerDay();
    this.#stores.food = Math.max(0, this.#stores.food + (perDay * moved) / DAY);

    for (const running of this.#orders) {
      const { days } = SAMPLE_ORDERS[running.order];
      if (running.done !== undefined) running.done += seconds;
      else if (this.#time - running.since >= days * DAY) this.#finish(running);
    }
    const kept = this.#orders.filter(({ done = 0 }) => done < DONE_SHOWN);
    const gained = this.#gained.filter((gain) => (gain.left -= seconds) > 0);
    const tidied = kept.length + gained.length < this.#orders.length + this.#gained.length;
    this.#orders = kept;
    this.#gained = gained;
    if (this.#decisionAt !== undefined && this.#time >= this.#decisionAt) {
      this.#decisionAt = Infinity;
      this.#decision = { id: this.#nextId++, card: newcomers(this.#civ) };
    }
    if (moved > 0 || tidied) this.#changed();
  }

  /** What is gathered less what is eaten. Orders do not change it in the sample game. */
  #foodPerDay(): number {
    const gatherers = [5, 3, 1][this.#guidance.wayOfLife.work] ?? 0;
    return gatherers * GATHERED - PEOPLE * EATEN;
  }

  #describeStores(): StoreState[] {
    const { food, wood, stone } = this.#stores;
    const gained = this.#gained.find(({ good }) => good === 'food')?.amount;
    const perDay = this.#foodPerDay();
    return [
      {
        id: 'food',
        name: 'Food',
        amount: Math.round(food),
        ...(perDay < 0 && { daysLeft: Math.floor(food / -perDay + 1e-6) }),
        ...(gained !== undefined && { gained }),
      },
      { id: 'wood', name: 'Wood', amount: wood },
      { id: 'stone', name: 'Stone', amount: stone },
    ];
  }

  /** The same stores for the camp's own panel. */
  #storeGroups(): StoreGroup[] {
    const all = this.#describeStores().map(({ id, name, amount, gained }) => {
      return { id, name, amount, full: false, ...(gained !== undefined && { gained }) };
    });
    return [
      { name: 'Food', goods: all.filter(({ id }) => id === 'food') },
      { name: 'Materials', goods: all.filter(({ id }) => id !== 'food') },
    ];
  }

  #apply(command: PlayerCommand): void {
    switch (command.type) {
      case 'SetFocus': {
        const { area, level } = command;
        this.#guidance.focus = { ...this.#guidance.focus, [area]: level };
        const now = `${FOCUS_NAMES[area]} is now ${LEVEL_NAMES[level]}.`;
        return this.#say('Steward', `${now} I will shift workers within 5 days.`);
      }
      case 'SetWayOfLife': {
        const { area, choice } = command;
        this.#guidance.wayOfLife = { ...this.#guidance.wayOfLife, [area]: choice };
        const { name, choices } = LIFE[area];
        const [title, gives, costs] = choices[choice];
        const but = costs.charAt(0).toLowerCase() + costs.slice(1);
        return this.#say(LIFE_ADVISORS[area], `${name} is now “${title}”. ${gives}, but ${but}.`);
      }
      case 'GiveOrder':
        this.#orders.push({ id: this.#nextId++, order: command.order, since: this.#time });
        this.#decisionAt ??= this.#time + DECISION_AFTER * DAY;
        return;
      case 'CancelOrder': {
        const running = this.#orders.find(({ id }) => id === command.id);
        if (!running || running.done !== undefined) return;
        this.#orders = this.#orders.filter((order) => order !== running);
        const { advisor, title, cancelled } = SAMPLE_ORDERS[running.order];
        return this.#say(advisor, `Order cancelled: ${title}. ${cancelled}`);
      }
      case 'AnswerDecision': {
        const option = this.#decision?.card.options[command.option];
        this.#decision = undefined;
        return option && this.#say(...option.answer);
      }
      case 'SetSpeed':
        this.#speed = command.speed;
        return;
      case 'ProposeDeal':
      case 'RespondDeal':
        return; // The sample game has no deals.
    }
  }

  #finish(running: Running): void {
    running.done = 0;
    this.#ordersFinished += 1;
    const { advisor, ended, onceOnly } = SAMPLE_ORDERS[running.order];
    if (onceOnly) this.#finished.add(running.order);
    if (running.order === 'gatherFood') {
      this.#stores.food += FOOD_GATHERED;
      this.#gained.push({ good: 'food', amount: FOOD_GATHERED, left: GAIN_SHOWN });
    }
    this.#say(advisor, ended);
  }

  #say(advisor: Advisor, text: string): void {
    this.#messages = [
      { id: this.#nextId++, advisor, level: 'note' as const, text, when: this.#today() },
      ...this.#messages,
    ].slice(0, MESSAGES_KEPT);
  }

  #today(): string {
    const { season, day } = dateAfter(Math.floor(this.#time / DAY + 1e-6));
    return `${season} ${day}`;
  }

  #changed(): void {
    this.#state = this.#describe();
    for (const listener of this.#listeners) listener();
  }

  #describe(): SampleState {
    const day = Math.floor(this.#time / DAY + 1e-6);
    const offers = this.#offers();
    const guidance: Guidance = {
      ...this.#guidance,
      orders: this.#orders.map(({ id, order }) => ({ id, order })),
      onOffer: offers.filter(({ blocked }) => !blocked).map(({ order }) => order),
      ...(this.#decision && {
        decision: { id: this.#decision.id, options: this.#decision.card.options.length },
      }),
    };
    return {
      civ: this.#civ,
      era: 'Stone era',
      date: dateAfter(day),
      speed: this.#speed,
      settlements: [
        {
          id: 0,
          name: this.#civ,
          tier: 'Camp',
          roles: [],
          title: 'first home',
          people: PEOPLE,
          regions: [HOME],
          next: {
            tier: 'Village',
            people: 50,
            needs: [
              { what: 'A storehouse', done: false },
              { what: 'Food for 15 days', done: false },
            ],
          },
          homes: {
            room: PEOPLE,
            words: this.#finished.has('buildHuts') ? 'Two huts.' : 'Three tents.',
            full: false,
          },
          sites: [],
          huts: this.#huts(),
          work: this.#work(),
          others: 'The other four are children and elders.',
          stores: this.#storeGroups(),
          sharedWith: [],
          neighbours: this.#finished.has('scoutEast')
            ? ['Korran · camp in the east · Strangers no more']
            : [],
        },
      ],
      stores: this.#describeStores(),
      guidance,
      followed: { focus: FOCUS_AREAS, life: LIFE_AREAS },
      wayChanges: {},
      orders: this.#orders.map((order) => this.#describeOrder(order)),
      offers,
      ordersFinished: this.#ordersFinished,
      messages: this.#messages,
      advisors: {
        Steward: { text: 'Looks after food, homes and tools.' },
        Pathfinder: { text: 'Looks for land and neighbours.' },
        Scholar: { text: 'Waits until research begins.', waits: true },
        Envoy: { text: 'Waits to meet other peoples.', waits: true },
      },
      ...(this.#decision && {
        decision: { ...this.#decision.card, id: this.#decision.id },
      }),
    };
  }

  #describeOrder({ id, order, since, done }: Running): RunningOrder {
    const { title, advisor, days, steps } = SAMPLE_ORDERS[order];
    const progress = done === undefined ? Math.min(1, (this.#time - since) / (days * DAY)) : 1;
    return {
      id,
      order,
      title,
      advisor,
      step: steps.filter(([from]) => progress >= from).at(-1)?.[1] ?? '',
      daysLeft: Math.max(1, Math.ceil(days * (1 - progress) - 1e-6)),
      progress,
      done: done !== undefined,
    };
  }

  #offers(): OrderOffer[] {
    const { focus } = this.#guidance;
    const high = FOCUS_AREAS.filter((area) => focus[area] === 'high');
    const outward = high.find((area: FocusArea) => OUTWARD.includes(area));
    const ranked: OrderKind[] = outward
      ? ['scoutEast', 'buildHuts', 'gatherFood']
      : ['buildHuts', 'gatherFood', 'scoutEast'];
    return ranked.map((order) => {
      const { title, costs, brings, days, advisor, why } = SAMPLE_ORDERS[order];
      const running = this.#orders.some((other) => other.order === order);
      const blocked = this.#finished.has(order)
        ? 'That is already done.'
        : running
          ? 'We are already working on that order.'
          : undefined;
      const because =
        order === 'scoutEast' && outward
          ? `Because ${outward} is High, we should find out who lit those fires.`
          : why;
      return {
        order,
        title,
        costs,
        brings,
        days,
        advisor,
        why: because,
        ...(blocked && { blocked }),
      };
    });
  }

  /** The first third of the order is cutting wood; then one hut goes up after the other. */
  #huts(): [number, number] {
    if (this.#finished.has('buildHuts')) return [1, 1];
    const running = this.#orders.find(({ order }) => order === 'buildHuts');
    if (!running) return [0, 0];
    const { progress } = this.#describeOrder(running);
    const share = (from: number): number => Math.min(1, Math.max(0, progress * 3 - from));
    return [share(1), share(2)];
  }

  /** Who does what, as in the mockup: orders take workers from daily work. */
  #work(): { kind: string; people: number; parts: string[] }[] {
    const active = (kind: OrderKind): boolean =>
      this.#orders.some(({ order, done }) => order === kind && done === undefined);
    const scouting = active('scoutEast') ? 2 : 0;
    const home = WORKERS - scouting;
    const usual = [5, 3, 1][this.#guidance.wayOfLife.work] ?? 0;
    let gathering = Math.min(home, usual);
    if (active('gatherFood')) gathering = home - (active('buildHuts') ? 2 : 0);
    else if (active('buildHuts')) gathering = Math.min(gathering, home - 4);
    return [
      { kind: 'Gathering', people: gathering, parts: [] },
      { kind: 'Building', people: home - gathering, parts: [] },
      { kind: 'Scouting', people: scouting, parts: [] },
    ].filter(({ people }) => people > 0);
  }
}
