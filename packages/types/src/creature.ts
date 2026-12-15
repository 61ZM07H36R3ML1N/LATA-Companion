export const SIZE_RANKS = {
  Tiny: 0,
  Small: 1,
  Medium: 2,
  Large: 3,
} as const;

export type CreatureSize = keyof typeof SIZE_RANKS;

export function isCreatureSize(
  value: string,
): value is CreatureSize {
  return Object.prototype.hasOwnProperty.call(
    SIZE_RANKS,
    value,
  );
}

export function getSizeRank(
  size: CreatureSize,
): number {
  return SIZE_RANKS[size];
}