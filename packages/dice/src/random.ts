import type { RandomSource } from './types';

/**
 * Rolls a single die with the specified number of sides.
 *
 * Supports injectable randomness for deterministic testing.
 */
export function rollDie(
  sides: number,
  random: RandomSource = Math.random,
): number {
  if (!Number.isSafeInteger(sides) || sides < 1) {
    throw new RangeError(
      'Dice sides must be a positive safe integer.',
    );
  }

  const value = random();

  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError(
      'Random source must return a value between 0 (inclusive) and 1 (exclusive).',
    );
  }

  return Math.floor(value * sides) + 1;
}