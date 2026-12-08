import { rollDie } from './random';

import type {
  RandomSource,
  ExplodingDieResult,
} from './types';

export const MAX_EXPLODING_ROLLS = 1000;

/**
 * Rolls a die repeatedly whenever its maximum
 * face is rolled.
 *
 * The roll limit is a technical safety guard,
 * not a gameplay restriction.
 */
export function rollExplodingDie(
  sides: number,
  random: RandomSource = Math.random,
): ExplodingDieResult {
  if (!Number.isSafeInteger(sides) || sides < 2) {
    throw new RangeError(
      'Invalid die size. Expected an integer >= 2.',
    );
  }

  const rolls: number[] = [];
  let total = 0;

  for (let i = 0; i < MAX_EXPLODING_ROLLS; i++) {
    const result = rollDie(sides, random);

    rolls.push(result);
    total += result;

    if (result !== sides) {
      return {
        rolls,
        total,
      };
    }
  }

  throw new Error(
    'Exploding die exceeded maximum roll count.',
  );
}