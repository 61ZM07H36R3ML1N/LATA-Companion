import { rollDie } from './random';
import { rollExplodingDie } from './exploding';

import type { RandomSource } from './types';
import type { RollCategory, RollEvent } from './events';

export interface ResolveRollOptions {
  sides: number;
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
    label,
    category = 'standard',
    modifier = 0,
    explodes = false,
  } = options;

  if (!Number.isSafeInteger(modifier)) {
    throw new RangeError('Invalid roll modifier.');
  }

  const rolls = explodes
    ? rollExplodingDie(sides, random).rolls
    : [rollDie(sides, random)];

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
    exploded: explodes && rolls.length > 1,
  };
}