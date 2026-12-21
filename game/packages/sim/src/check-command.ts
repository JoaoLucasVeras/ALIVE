import type { Goods, PlayerCommand } from './commands.ts';
import { ORDER_KINDS, SPEEDS } from './commands.ts';
import type { Guidance } from './guidance.ts';
import {
  FOCUS_AREAS,
  FOCUS_LEVELS,
  LIFE_AREAS,
  LIFE_CHOICES,
  MAX_HIGH_AREAS,
  ORDER_SLOTS,
} from './guidance.ts';

/** Why a command is not allowed. The interface turns these into words. */
export type Refusal =
  | 'unknown value'
  | 'two areas are already high'
  | 'all slots are in use'
  | 'already working on it'
  | 'not on offer'
  | 'place not known'
  | 'no such order'
  | 'no such decision'
  | 'no such deal'
  | 'not met'
  | 'nothing to exchange'
  | 'needs contacts'
  | 'only the host sets the speed';

const has = (list: readonly unknown[], value: unknown): boolean => list.includes(value);

/**
 * The rules for every command, in one place. The simulation ignores a command that breaks one,
 * and the interface asks first, so it can say why. Commands may come from another computer, so
 * their values are checked too.
 */
export function checkCommand(command: PlayerCommand, now: Guidance): Refusal | undefined {
  switch (command.type) {
    case 'SetFocus': {
      const { area, level } = command;
      if (!has(FOCUS_AREAS, area) || !has(FOCUS_LEVELS, level)) return 'unknown value';
      const otherHighs = FOCUS_AREAS.filter((a) => a !== area && now.focus[a] === 'high').length;
      if (level === 'high' && otherHighs >= MAX_HIGH_AREAS) return 'two areas are already high';
      return undefined;
    }
    case 'GiveOrder': {
      const { order, region } = command;
      if (!has(ORDER_KINDS, order)) return 'unknown value';
      if (now.orders.length >= ORDER_SLOTS) return 'all slots are in use';
      if (now.orders.some((running) => running.order === order)) return 'already working on it';
      if (!now.onOffer.includes(order)) return 'not on offer';
      if (region !== undefined && !now.knownRegions.includes(region)) return 'place not known';
      return undefined;
    }
    case 'CancelOrder':
      return now.orders.some(({ id }) => id === command.id) ? undefined : 'no such order';
    case 'SetWayOfLife': {
      const known = has(LIFE_AREAS, command.area) && has(LIFE_CHOICES, command.choice);
      return known ? undefined : 'unknown value';
    }
    case 'AnswerDecision': {
      if (now.decision?.id !== command.id) return 'no such decision';
      const { option } = command;
      const exists = Number.isInteger(option) && option >= 0 && option < now.decision.options;
      return exists ? undefined : 'unknown value';
    }
    case 'ProposeDeal': {
      const partner = now.met.find(({ civ }) => civ === command.to);
      if (!partner) return 'not met';
      if (!has(['once', 'everySeason'], command.repeats)) return 'unknown value';
      if (![command.give, command.receive].every(isExchange)) return 'nothing to exchange';
      if (command.repeats === 'everySeason' && !partner.contacts) return 'needs contacts';
      return undefined;
    }
    case 'RespondDeal':
      if (typeof command.accept !== 'boolean') return 'unknown value';
      return now.openDeals.includes(command.id) ? undefined : 'no such deal';
    case 'SetSpeed':
      if (!has(SPEEDS, command.speed)) return 'unknown value';
      return now.setsSpeed ? undefined : 'only the host sets the speed';
  }
  return 'unknown value';
}

const isExchange = (goods: readonly Goods[]): boolean =>
  Array.isArray(goods) &&
  goods.length > 0 &&
  goods.every(({ amount }) => Number.isSafeInteger(amount) && amount > 0);
