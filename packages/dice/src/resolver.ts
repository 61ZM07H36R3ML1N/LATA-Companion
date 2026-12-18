import { rollDie } from './random';
import { rollExplodingDie } from './exploding';

import type { RandomSource } from './types';
import type { RollCategory, RollEvent } from './events';

export interface ResolveRollOptions {
  sides: number;
  count?: number;
  label: string;
  category?: RollCategory;
  modifier?: number;
  explodes?: boolean;
}

export function resolveRoll(
  options: ResolveRollOptions,
  random: RandomSource = Math.random,
): RollEvent {
  const {
    sides,
    count = 1,
    label,
    category = 'standard',
    modifier = 0,
    explodes = false,
  } = options;

  if (!Number.isSafeInteger(modifier)) {
    throw new RangeError('Invalid roll modifier.');
  }

  if (!Number.isSafeInteger(count) || count < 1 || count > 100) {
    throw new RangeError('Roll between 1 and 100 dice.');
  }
  const groups = Array.from({ length: count }, () => explodes
    ? rollExplodingDie(sides, random).rolls
    : [rollDie(sides, random)]);
  const rolls = groups.flat();

  const diceTotal = rolls.reduce(
    (sum, roll) => sum + roll,
    0,
  );

  return {
    label,
    category,
    sides,
    rolls,
    modifier,
    total: diceTotal + modifier,
    exploded: explodes && groups.some((group) => group.length > 1),
    ...(count > 1 ? { breakdown: groups.map((group, index) =>
      `Die ${index + 1}: ${group.join(' + ')}${group.length > 1 ? ' (exploded)' : ''}`) } : {}),
  };
}