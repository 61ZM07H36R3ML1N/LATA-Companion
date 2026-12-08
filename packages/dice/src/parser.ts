import type { DamageExpression } from './types';

export function parseDamageExpression(
  expression: string,
): DamageExpression {
  const normalized = expression.replace(/\s+/g, '');

  const match = /^(\d+)d(\d+)([+-]\d+)?$/i.exec(
    normalized,
  );

  if (!match) {
    throw new Error(
      `Invalid damage expression: ${expression}`,
    );
  }

  const count = Number(match[1]);
  const sides = Number(match[2]);
  const flatBonus = Number(match[3] ?? 0);

  if (
    !Number.isSafeInteger(count) ||
    !Number.isSafeInteger(sides) ||
    !Number.isSafeInteger(flatBonus) ||
    count < 1 ||
    count > 100 ||
    sides < 2 ||
    sides > 1000
  ) {
    throw new Error(
      `Unsupported damage expression: ${expression}`,
    );
  }

  return {
    count,
    sides,
    flatBonus,
  };
}