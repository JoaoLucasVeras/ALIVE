import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { createWorld, startingGuidance } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { OPEN_NOW, usualGame, worldSettings } from './new-game.ts';
import type { ChosenPeople, Moment } from './story.ts';
import { NAME_IDEAS, Story, STORY_LINES, STORY_SECONDS, WALKED_BEFORE } from './story.ts';

const { focus, wayOfLife } = startingGuidance();

function begun() {
  const made: ChosenPeople[] = [];
  let plays = 0;
  const story = new Story({ onBegin: (people) => made.push(people), onPlay: () => plays++ });
  /** Lets time pass, 20 pictures a second. */
  const wait = (seconds: number, calm = false): void => {
    for (let i = 0; i < Math.round(seconds * 20); i++) story.step(0.05, calm);
  };
  return { story, made, wait, played: () => plays };
}

/** At the screen with this name, without skipping the story. */
function at(moment: Moment) {
  const all = begun();
  all.wait(STORY_SECONDS + 1);
  if (moment === 'name') return all;
  all.story.callThem('Stonemere');
  if (moment === 'smoke') return all;
  all.story.toLife();
  if (moment === 'life') return all;
  all.story.toGoals();
  return all;
}

describe('the story', () => {
  it('tells its four lines by itself and then asks for a name', () => {
    const { story, wait } = begun();
    const seen = new Set<string>();
    let seconds = 0;
    for (; story.moment === 'lines' && seconds < 60; seconds += 0.05) {
      seen.add(story.line);
      wait(0.05);
    }
    expect([...seen]).toEqual(STORY_LINES.map(([line]) => line));
    expect(seconds).toBeCloseTo(20, 0);
    expect(story.moment).toBe('name');
  });

  it('fades each line in and out, and never tells two at once', () => {
    const { story, wait } = begun();
    expect(story.strength).toBe(0);
    wait(0.35);
    expect(story.strength).toBeCloseTo(0.5);
    wait(2);
    expect(story.strength).toBe(1);
    wait(5.3 - 2.35);
    expect(story.line).toBe(STORY_LINES[1][0]);
    expect(story.strength).toBeLessThan(0.2);
  });

  it('has people who walk on from where they waited, and only then make a camp', () => {
    const { story, wait } = begun();
    expect([story.walked, story.camp]).toEqual([WALKED_BEFORE, 0]);
    let before = story.walked;
    for (let i = 0; i < 11 * 20; i++) {
      wait(0.05);
      expect(story.walked).toBeGreaterThanOrEqual(before);
      expect(story.camp).toBe(0);
      before = story.walked;
    }
    wait(3);
    expect([story.walked, story.camp]).toEqual([1, 1]);
  });

  it('stands still while it is paused', () => {
    const { story, wait } = begun();
    wait(6);
    const { line, walked } = story;
    story.pause();
    wait(30);
    expect([story.moment, story.line, story.walked, story.paused]).toEqual([
      'lines',
      line,
      walked,
      true,
    ]);
    story.pause();
    wait(15);
    expect(story.moment).toBe('name');
  });

  it('takes the same time without motion, in a few still pictures', () => {
    const { story, wait } = begun();
    const places = new Set<number>();
    for (let i = 0; i < 19 * 20; i++) {
      wait(0.05, true);
      places.add(story.walked);
      expect(story.strength).toBe(1);
    }
    expect(places.size).toBe(4);
    wait(2, true);
    expect(story.moment).toBe('name');
  });

  it('goes from the name to the smoke, the way of life, the priorities and the world', () => {
    const { story, wait, made, played } = at('name');
    expect(story.callThem(' Stone   mere ')).toBe(true);
    expect([story.name, story.moment]).toEqual(['Stone mere', 'smoke']);
    wait(6);
    expect([story.moment, story.living]).toEqual(['life', true]);
    story.toGoals();
    wait(60);
    expect([story.moment, made.length]).toEqual(['goals', 0]);
    story.begin();
    expect(made).toEqual([{ name: 'Stone mere', focus, wayOfLife }]);
    story.lift();
    wait(6);
    expect(story.moment).toBe('begin');
    wait(1);
    expect([story.moment, played()]).toEqual(['done', 0]);
    story.play();
    expect(played()).toBe(1);
  });

  it('is told again with everything the player chose', () => {
    const { story, wait, made } = at('goals');
    story.prefer('trade', 'high');
    story.live('food', 0);
    story.begin();
    story.lift();
    wait(7);
    story.again();
    expect([story.moment, story.line, story.walked, story.camp, story.lifted]).toEqual([
      'lines',
      STORY_LINES[0][0],
      0,
      0,
      0,
    ]);
    wait(21);
    expect([story.moment, story.name]).toEqual(['name', 'Stonemere']);
    story.callThem(story.name);
    story.toLife();
    story.toGoals();
    story.begin();
    expect(made[1]).toEqual(made[0]);
    expect(made[1]?.focus.trade).toBe('high');
  });
});

describe('skipping the story', () => {
  it('takes two clicks: Skip story, and Begin below the suggested name', () => {
    const { story, wait, made, played } = begun();
    wait(1);
    story.skip();
    expect([story.moment, story.walked, story.camp]).toEqual(['name', 1, 1]);
    expect(story.callThem(story.name)).toBe(true);
    expect(made).toEqual([{ name: NAME_IDEAS[0], focus, wayOfLife }]);
    story.lift();
    wait(8);
    // The game takes over once, although time goes on until the opening is gone.
    expect(played()).toBe(1);
  });

  it('is over when the story is told again', () => {
    const { story, wait, played } = begun();
    story.skip();
    story.again();
    wait(21);
    story.callThem('Fenwatch');
    expect([story.moment, played()]).toEqual(['smoke', 0]);
  });
});

describe('the fog', () => {
  it('waits for the world, however long that takes', () => {
    const { story, wait } = at('goals');
    story.begin();
    wait(30);
    expect([story.moment, story.lifted, story.strength]).toEqual(['begin', 0, 0]);
    story.lift();
    wait(3.25);
    expect(story.lifted).toBeCloseTo(0.5);
    wait(3.3);
    expect([story.moment, story.lifted]).toEqual(['done', 1]);
  });

  it('is gone at once without motion', () => {
    const { story, wait } = at('goals');
    story.begin();
    wait(1, true);
    expect(story.lifted).toBe(0);
    story.lift();
    wait(0.05, true);
    expect(story.lifted).toBe(1);
  });
});

describe('what the player chooses in the story', () => {
  it('refuses a name with nothing in it, and stays there', () => {
    const { story } = at('name');
    for (const typed of ['', '   ', 'x'.repeat(25)]) expect(story.callThem(typed)).toBe(false);
    expect([story.moment, story.name]).toEqual(['name', NAME_IDEAS[0]]);
  });

  it('refuses a third High and keeps what was there', () => {
    const { story } = at('goals');
    expect(story.prefer('trade', 'high')).toBe(true);
    expect(story.prefer('culture', 'high')).toBe(true);
    expect(story.prefer('expansion', 'high')).toBe(false);
    expect(story.focus.expansion).toBe('normal');
    expect(story.prefer('trade', 'low')).toBe(true);
    expect(story.prefer('expansion', 'high')).toBe(true);
  });

  it('goes back to the middle way of life', () => {
    const { story } = at('life');
    story.live('work', 2);
    story.live('land', 0);
    expect(story.wayOfLife).toEqual({ ...wayOfLife, work: 2, land: 0 });
    story.liveInTheMiddle();
    expect(story.wayOfLife).toEqual(wayOfLife);
  });

  it('is part of the world that is made', () => {
    const { story, made } = at('goals');
    story.live('neighbours', 0);
    story.prefer('exploration', 'high');
    story.begin();
    const [people] = made;
    const settings = worldSettings({ ...usualGame(7), size: 'small' }, OPEN_NOW, people);
    const world = createWorld(settings, loadGameData(gameData));
    expect(world.civilisations).toHaveLength(1);
    expect(world.civilisations[0]).toMatchObject({
      name: 'Stonemere',
      focus: { ...focus, exploration: 'high' },
      wayOfLife: { ...wayOfLife, neighbours: 0 },
    });
  });

  it('suggests only names that a people can have', () => {
    for (const name of NAME_IDEAS) expect(at('name').story.callThem(name)).toBe(true);
  });
});
