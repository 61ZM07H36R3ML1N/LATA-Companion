import { describe, expect, it } from 'vitest';
import { rollDie } from '../random';

describe('rollDie', () => {
  it('returns the minimum possible result', () => {
    expect(rollDie(20, () => 0)).toBe(1);
  });

  it('returns the maximum possible result', () => {
    expect(rollDie(20, () => 0.999999)).toBe(20);
  });

  it('supports deterministic randomness', () => {
    expect(rollDie(20, () => 0.5)).toBe(11);
  });

  it.each([4, 6, 8, 10, 12, 20, 100])(
    'supports a d%i',
    (sides) => {
      expect(rollDie(sides, () => 0)).toBe(1);
      expect(rollDie(sides, () => 0.999999)).toBe(sides);
    },
  );

  it.each([0, -1, 2.5, NaN, Infinity])(
    'rejects invalid dice sides: %s',
    (sides) => {
      expect(() => rollDie(sides)).toThrow(RangeError);
    },
  );

  it.each([-0.1, 1, 1.5, NaN, Infinity])(
    'rejects invalid random values: %s',
    (value) => {
      expect(() => rollDie(20, () => value))
        .toThrow(RangeError);
    },
  );
});