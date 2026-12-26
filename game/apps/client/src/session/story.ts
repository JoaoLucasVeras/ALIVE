import type {
  FocusArea,
  FocusLevel,
  Guidance,
  LifeArea,
  LifeChoice,
  OpeningChoices,
} from '@alive/sim';
import { checkOpening, startingGuidance, tidyName } from '@alive/sim';

/** The lines that follow one another by themselves, each with its seconds on the screen. */
export const STORY_LINES = [
  ['The long winter drove your people from the north.', 5.2],
  ['Ten of you are left.', 3.6],
  ['You have reached a river valley no one has named.', 5.2],
  ['Your people will make a home here. They look to you for the way.', 6],
] as const;
/** The names that Suggest goes through. The first one is there from the start. */
export const NAME_IDEAS = [
  'Ashvale',
  'Rivermark',
  'Stonemere',
  'Hearthwood',
  'Fenwatch',
  'Dawnreach',
] as const;

const STARTS = STORY_LINES.map((_, i) =>
  STORY_LINES.slice(0, i).reduce((sum, [, seconds]) => sum + seconds, 0),
);
export const STORY_SECONDS = STORY_LINES.reduce((sum, [, seconds]) => sum + seconds, 0);
/** Seconds until the people reach the valley. */
const WALK_SECONDS = 11.5;
/** How far they have come while the player sets up the game. The whole way is 1. */
export const WALKED_BEFORE = 0.1;
const SMOKE_SECONDS = 5.5;
/** How long the fog takes to lift. */
const LIFT_SECONDS = 6.5;
const CAMP_PER_SECOND = 0.6;

/**
 * Where the opening is: the lines, the name, smoke in the east, the way of life, the priorities, the
 * fog that lifts, and the end, from which the game begins.
 */
export type Moment = 'lines' | 'name' | 'smoke' | 'life' | 'goals' | 'begin' | 'done';

/** Everything the story lets the player choose. */
export type ChosenPeople = Required<OpeningChoices>;

export interface StoryActions {
  /** Makes the world with these choices. The fog waits for it. */
  onBegin: (choices: ChosenPeople) => void;
  /** The game begins. */
  onPlay: () => void;
}

/**
 * The opening of mockup 0.1, without its pictures: what is on the screen when, what the player has
 * chosen, and how far the people and the fog are. `step` moves it on, once for each picture.
 */
export class Story {
  readonly #actions: StoryActions;
  readonly #listeners = new Set<() => void>();
  #moment: Moment = 'lines';
  /** Seconds in this moment. */
  #seconds = 0;
  #line = 0;
  #paused = false;
  /** Whether the player skipped the lines, and so goes from the name straight to the game. */
  #skipped = false;
  #worldIsThere = false;
  /** Whether the game has taken over, which happens once. */
  #played = false;
  #walked = WALKED_BEFORE;
  #camp = 0;
  #calm = false;
  #name: string = NAME_IDEAS[0];
  #choices: Pick<Guidance, 'focus' | 'wayOfLife'> = usualChoices();

  constructor(actions: StoryActions) {
    this.#actions = actions;
  }

  /** Calls back when something else is on the screen, but not for each picture. */
  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  get moment(): Moment {
    return this.#moment;
  }
  get paused(): boolean {
    return this.#paused;
  }
  get name(): string {
    return this.#name;
  }
  get wayOfLife(): Guidance['wayOfLife'] {
    return this.#choices.wayOfLife;
  }
  get focus(): Guidance['focus'] {
    return this.#choices.focus;
  }
  /** The line that tells itself now. */
  get line(): string {
    return STORY_LINES[this.#line]?.[0] ?? '';
  }

  /** How far the people have come, from 0 to 1. */
  get walked(): number {
    return this.#walked;
  }
  /** How far the camp is up, from 0 to 1. */
  get camp(): number {
    return this.#camp;
  }
  /** Whether the camp shows the way of life. */
  get living(): boolean {
    return ['life', 'goals', 'begin', 'done'].includes(this.#moment);
  }
  /** How far the fog is lifted, from 0 to 1. */
  get lifted(): number {
    if (this.#moment === 'done') return 1;
    if (this.#moment !== 'begin' || !this.#worldIsThere) return 0;
    return this.#calm ? 1 : Math.min(1, this.#seconds / LIFT_SECONDS);
  }
  /** How strongly the line is written now. Lines fade in and out. */
  get strength(): number {
    const seconds = this.#seconds;
    const fade = (since: number, left: number): number =>
      this.#calm ? 1 : Math.max(0, Math.min(1, since / 0.7, left / 0.5));
    if (this.#moment === 'lines') {
      const since = seconds - (STARTS[this.#line] ?? 0);
      return fade(since, (STORY_LINES[this.#line]?.[1] ?? 0) - since);
    }
    if (this.#moment === 'smoke') return fade(seconds, SMOKE_SECONDS - seconds);
    if (this.#moment === 'begin') return fade(seconds, LIFT_SECONDS - seconds);
    return 1;
  }

  /** Moves everything on. With `calm`, for people who want no motion, things change at once. */
  step(seconds: number, calm: boolean): void {
    this.#calm = calm;
    if (this.#paused) return;
    // The fog lifts from the real land, so it waits until that is there.
    if (this.#moment !== 'begin' || this.#worldIsThere) this.#seconds += seconds;
    if (this.#moment === 'lines') this.#walkOn();
    if (this.#moment !== 'lines') this.#walked = 1;
    if (this.#walked >= 1)
      this.#camp = calm ? 1 : Math.min(1, this.#camp + seconds * CAMP_PER_SECOND);
    if (this.#moment === 'smoke' && this.#seconds >= SMOKE_SECONDS) this.#go('life');
    else if (this.#moment === 'begin' && this.#seconds >= LIFT_SECONDS) {
      // Who skipped the story is not held up by its last words.
      if (this.#skipped) this.play();
      else this.#go('done');
    }
  }

  #walkOn(): void {
    if (this.#seconds >= STORY_SECONDS) return this.#go('name');
    const line = STARTS.filter((start) => this.#seconds >= start).length - 1;
    if (line !== this.#line) {
      this.#line = line;
      this.#tell();
    }
    const part = Math.min(1, this.#seconds / WALK_SECONDS);
    const along = this.#calm ? Math.floor(part * 3 + 0.01) / 3 : 1 - (1 - part) ** 1.35;
    this.#walked = Math.min(1, Math.max(this.#walked, along));
  }

  pause(): void {
    this.#paused = !this.#paused;
    this.#tell();
  }

  /** Goes to the name at once. After it the game begins, with the usual choices. */
  skip(): void {
    if (this.#moment !== 'lines') return;
    this.#skipped = true;
    this.#walked = this.#camp = 1;
    this.#go('name');
  }

  /** Takes the name that was typed. False when there is none in it. */
  callThem(typed: string): boolean {
    const name = tidyName(typed);
    if (this.#moment !== 'name' || checkOpening({ name })) return false;
    this.#name = name;
    if (this.#skipped) this.begin();
    else this.#go('smoke');
    return true;
  }

  /** From the smoke, or back from the priorities, to the way of life. */
  toLife(): void {
    this.#go('life');
  }
  toGoals(): void {
    this.#go('goals');
  }

  live(area: LifeArea, choice: LifeChoice): void {
    this.#choose({ wayOfLife: { ...this.wayOfLife, [area]: choice } });
  }
  /** The middle choice in every area. */
  liveInTheMiddle(): void {
    this.#choose({ wayOfLife: usualChoices().wayOfLife });
  }

  /** Sets a priority. False when two others are High already. */
  prefer(area: FocusArea, level: FocusLevel): boolean {
    const focus = { ...this.focus, [area]: level };
    if (checkOpening({ focus })) return false;
    this.#choose({ focus });
    return true;
  }

  /** Makes the world. */
  begin(): void {
    this.#worldIsThere = false;
    this.#played = false;
    this.#go('begin');
    this.#actions.onBegin({ name: this.#name, ...this.#choices });
  }

  /** The world is made, so the fog can lift. */
  lift(): void {
    this.#worldIsThere = true;
  }

  play(): void {
    if (this.#played) return;
    this.#played = true;
    this.#actions.onPlay();
  }

  /** Tells the story from the start. What was chosen stays chosen. */
  again(): void {
    this.#line = 0;
    this.#walked = 0;
    this.#camp = 0;
    this.#skipped = false;
    this.#go('lines');
  }

  #choose(choices: Partial<Pick<Guidance, 'focus' | 'wayOfLife'>>): void {
    this.#choices = { ...this.#choices, ...choices };
    this.#tell();
  }

  #go(moment: Moment): void {
    this.#moment = moment;
    this.#seconds = 0;
    this.#paused = false;
    this.#tell();
  }

  #tell(): void {
    for (const listener of this.#listeners) listener();
  }
}

/** Everything Normal, and the middle choice everywhere. */
function usualChoices(): Pick<Guidance, 'focus' | 'wayOfLife'> {
  const { focus, wayOfLife } = startingGuidance();
  return { focus, wayOfLife };
}
