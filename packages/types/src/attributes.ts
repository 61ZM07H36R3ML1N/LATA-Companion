export const ATTRIBUTE_KEYS = [
  'str',
  'vit',
  'agi',
  'int',
  'mnd',
  'chr',
] as const;

export type AttributeKey =
  (typeof ATTRIBUTE_KEYS)[number];

export type AttributeScores =
  Record<AttributeKey, number>;

export type AttributeAdjustments =
  Partial<Record<AttributeKey, number>>;