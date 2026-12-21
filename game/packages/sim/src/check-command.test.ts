import { describe, expect, it } from 'vitest';
import { checkCommand } from './check-command.ts';
import type { PlayerCommand } from './commands.ts';
import { fx } from './fx.ts';
import type { Guidance } from './guidance.ts';
import { startingGuidance } from './guidance.ts';

const now = (change: Partial<Guidance> = {}): Guidance => ({
  ...startingGuidance(),
  onOffer: ['gatherFood', 'buildHuts', 'scoutEast'],
  ...change,
});
const focus = startingGuidance().focus;
const grain = { good: 'grain', amount: fx(20) };
const deal = { type: 'ProposeDeal', to: 1, give: [grain], receive: [grain] } as const;

/** [what happens, the command, the situation, the refusal if any] */
const RULES: [string, PlayerCommand, Guidance, string | undefined][] = [
  ['raises a focus area', { type: 'SetFocus', area: 'trade', level: 'high' }, now(), undefined],
  [
    'allows a second High area',
    { type: 'SetFocus', area: 'trade', level: 'high' },
    now({ focus: { ...focus, culture: 'high' } }),
    undefined,
  ],
  [
    'refuses a third High area',
    { type: 'SetFocus', area: 'trade', level: 'high' },
    now({ focus: { ...focus, culture: 'high', diplomacy: 'high' } }),
    'two areas are already high',
  ],
  [
    'lets a High area be set to High again',
    { type: 'SetFocus', area: 'culture', level: 'high' },
    now({ focus: { ...focus, culture: 'high', diplomacy: 'high' } }),
    undefined,
  ],
  ['starts an order', { type: 'GiveOrder', order: 'gatherFood' }, now(), undefined],
  [
    'refuses a fourth order',
    { type: 'GiveOrder', order: 'gatherFood' },
    now({ orders: [1, 2, 3].map((id) => ({ id, order: 'buildHuts' })) }),
    'all slots are in use',
  ],
  [
    'refuses the same order twice',
    { type: 'GiveOrder', order: 'gatherFood' },
    now({ orders: [{ id: 1, order: 'gatherFood' }] }),
    'already working on it',
  ],
  [
    'refuses an order that is not on offer',
    { type: 'GiveOrder', order: 'buildHuts' },
    now({ onOffer: ['gatherFood'] }),
    'not on offer',
  ],
  [
    'refuses an order about an unknown region',
    { type: 'GiveOrder', order: 'scoutEast', region: 7 },
    now({ knownRegions: [6] }),
    'place not known',
  ],
  [
    'accepts an order about a known region',
    { type: 'GiveOrder', order: 'scoutEast', region: 6 },
    now({ knownRegions: [6] }),
    undefined,
  ],
  [
    'cancels a running order',
    { type: 'CancelOrder', id: 4 },
    now({ orders: [{ id: 4, order: 'gatherFood' }] }),
    undefined,
  ],
  ['refuses to cancel an unknown order', { type: 'CancelOrder', id: 4 }, now(), 'no such order'],
  ['changes daily life', { type: 'SetWayOfLife', area: 'food', choice: 2 }, now(), undefined],
  [
    'answers the decision that is waiting',
    { type: 'AnswerDecision', id: 3, option: 1 },
    now({ decision: { id: 3, options: 2 } }),
    undefined,
  ],
  [
    'refuses an answer to an older decision',
    { type: 'AnswerDecision', id: 2, option: 1 },
    now({ decision: { id: 3, options: 2 } }),
    'no such decision',
  ],
  [
    'refuses an option the decision does not have',
    { type: 'AnswerDecision', id: 3, option: 2 },
    now({ decision: { id: 3, options: 2 } }),
    'unknown value',
  ],
  ['refuses a deal with strangers not yet met', { ...deal, repeats: 'once' }, now(), 'not met'],
  [
    'offers a single exchange to someone new',
    { ...deal, repeats: 'once' },
    now({ met: [{ civ: 1, contacts: false }] }),
    undefined,
  ],
  [
    'refuses a deal every season below Contacts',
    { ...deal, repeats: 'everySeason' },
    now({ met: [{ civ: 1, contacts: false }] }),
    'needs contacts',
  ],
  [
    'refuses a deal where one side gives nothing',
    { ...deal, give: [], repeats: 'once' },
    now({ met: [{ civ: 1, contacts: true }] }),
    'nothing to exchange',
  ],
  [
    'refuses a deal with a negative amount',
    { ...deal, give: [{ good: 'grain', amount: fx(-5) }], repeats: 'once' },
    now({ met: [{ civ: 1, contacts: true }] }),
    'nothing to exchange',
  ],
  [
    'accepts an open offer',
    { type: 'RespondDeal', id: 9, accept: true },
    now({ openDeals: [9] }),
    undefined,
  ],
  [
    'refuses an offer that is gone',
    { type: 'RespondDeal', id: 9, accept: true },
    now(),
    'no such deal',
  ],
  ['pauses the game', { type: 'SetSpeed', speed: 0 }, now(), undefined],
  [
    'lets only the host set the speed',
    { type: 'SetSpeed', speed: 2 },
    now({ setsSpeed: false }),
    'only the host sets the speed',
  ],
];

describe('the rules for commands', () => {
  it.each(RULES)('%s', (_, command, guidance, refusal) => {
    expect(checkCommand(command, guidance)).toBe(refusal);
  });

  it('refuses values that do not exist, as they can come from another computer', () => {
    const broken = [
      { type: 'SetFocus', area: 'war', level: 'high' },
      { type: 'SetFocus', area: 'trade', level: 'huge' },
      { type: 'GiveOrder', order: 'fly' },
      { type: 'SetWayOfLife', area: 'food', choice: 3 },
      { type: 'SetSpeed', speed: 100 },
      { type: 'SomethingElse' },
    ] as unknown as PlayerCommand[];
    for (const command of broken) expect(checkCommand(command, now())).toBe('unknown value');
  });
});
