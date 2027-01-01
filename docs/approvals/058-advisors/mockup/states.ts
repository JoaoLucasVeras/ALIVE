// What the advisors say on six days. All but the last are days of world 7 as the game's own rules play it, and the numbers are from there.
import type { News, Shown, Status } from './panel.ts';

const PLACE = 'Ashvale';
const steward = (level: News['level'], when: string, text: string, more: Partial<News> = {}): News => ({ advisor: 'Steward', level, when, text, place: PLACE, ...more });
const others = { Pathfinder: { text: 'Waits until you can claim land.', waits: true }, Scholar: { text: 'Waits until research begins.', waits: true }, Envoy: { text: 'Waits to meet other peoples.', waits: true } } satisfies Partial<Record<string, Status>>;
const status = (text: string) => ({ Steward: { text }, ...others });

const HOUSE = steward('note', 'Spring 2', 'We want room for children, so two of us are fetching wood for a house.');
const FIRST_TOOLS = steward('urgent', 'Summer 7', 'We have a knapper’s hut but no tools yet, so two of us are fetching stone for them.', { over: true });
const TOOLS_LOW = steward('warning', 'Autumn 3', 'Our tools last 8 more days, so two of us are working on new ones.');
const NO_FOOD = steward('urgent', 'Spring 1', 'Nothing is in store yet, so everybody who can work is gathering food.');
const TOOLS_OUT = steward('urgent', 'Winter 5', 'Our tools last 4 more days. New ones have to wait, as everybody is out hunting.');
const HUNGER = steward('urgent', 'Winter 13', 'Food lasts 2 more days, so everybody who can work is out hunting.');
const TOOLS_AGAIN = steward('urgent', 'Spring 6', 'Our tools last 4 more days, so three of us are working on new ones.', { over: true });

export interface Day { date: string; season: 'summer' | 'winter'; words: string; shown: Omit<Shown, 'open'> }
export const DAYS: Record<string, Day> = {
  start: { date: 'Year 1 · Spring · day 1', season: 'summer', words: 'The first day. Nothing is in store, so the first news is urgent. It is over the next day.', shown: { urgent: [NO_FOOD], feed: [], status: status('No food in store and no tools.') } },
  normal: { date: 'Year 1 · Autumn · day 12', season: 'summer', words: 'Most of the time it looks like this: news with the newest on top, and a line from each advisor. Click a message and the map goes there.', shown: { urgent: [], feed: [TOOLS_LOW, FIRST_TOOLS, HOUSE, { ...NO_FOOD, over: true }], status: status('Food for 7 days, tools for 9.') } },
  urgent: { date: 'Year 1 · Winter · day 5', season: 'winter', words: 'Tools are about to run out. Urgent news stays on top until the danger is over, and the game goes on.', shown: { urgent: [TOOLS_OUT], feed: [TOOLS_LOW, FIRST_TOOLS, HOUSE, { ...NO_FOOD, over: true }], status: status('Food for 6 days, tools for 4.') } },
  two: { date: 'Year 1 · Winter · day 13', season: 'winter', words: 'Food and tools at once, late in the first winter. In this world it happens once in ten years.', shown: { urgent: [HUNGER, { ...TOOLS_OUT, text: 'We have no tools left. New ones have to wait, as everybody is out hunting.' }], feed: [TOOLS_LOW, FIRST_TOOLS, HOUSE, { ...NO_FOOD, over: true }], status: status('Food for 2 days, no tools.') } },
  over: { date: 'Year 2 · Spring · day 12', season: 'summer', words: 'Spring has come and the danger is over. Urgent news has moved down into the list, marked “Over”.', shown: { urgent: [], feed: [TOOLS_AGAIN, { ...HUNGER, over: true }, { ...TOOLS_OUT, over: true }, TOOLS_LOW, FIRST_TOOLS, HOUSE], status: status('Food for 5 days, tools for 11.') } },
  later: {
    date: 'Year 31 · Summer · day 5', season: 'summer', words: 'An example of a later version, where all four have work. These places, people and numbers are made up.',
    shown: {
      urgent: [],
      feed: [
        { advisor: 'Pathfinder', level: 'note', when: 'Summer 5', text: 'Because Expansion is High, ten settlers left for the Tin Hills.', place: 'Tin Hills' },
        { advisor: 'Envoy', level: 'note', when: 'Summer 3', text: 'Because Trade is High, a caravan is on its way to the Reed People.', place: 'Reed People' },
        { advisor: 'Steward', level: 'warning', when: 'Spring 14', text: 'Our tools last 7 more days, so the smithy is making 12 more.', place: PLACE },
        { advisor: 'Scholar', level: 'note', when: 'Spring 9', text: 'The wheel waits for 20 bronze.' },
      ],
      status: { Steward: { text: 'Food is steady, tools for 7 days.' }, Pathfinder: { text: 'Settlers reach the Tin Hills in 6 days.' }, Scholar: { text: 'The wheel waits for 20 bronze.' }, Envoy: { text: 'The Reed People are partners.' } },
    },
  },
};
