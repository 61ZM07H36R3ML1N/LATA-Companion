export type RandomSource = () => number;

export interface DamageExpression {
  count: number;
  sides: number;
  flatBonus: number;
}

export interface ExplodingDieResult {
  rolls: number[];
  total: number;
}

export interface DiceRollResult {
  rolls: number[];
  explosions: number[];
  total: number;
  isCrit: boolean;
}