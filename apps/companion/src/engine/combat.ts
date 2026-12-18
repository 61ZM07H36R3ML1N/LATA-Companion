import type { CharacterSheet, Equipment } from '../types';

import {
  rollDie,
  rollExplodingDie,
  parseDamageExpression,
  type RandomSource,
} from '@lata/dice';

import { getModifier } from './formulas';
import { calculateSkill } from './skills';
import { getBreakState } from './breakGauge';

// Legacy compatibility exports.
export { parseDamageExpression } from '@lata/dice';
export type { DamageExpression } from '@lata/dice';

// ============================================================
// Combat Types
// ============================================================

export const ATTACK_SKILLS = [
  '1-Handed',
  '2-Handed',
  'Light Weapon',
  'Ranged',
  'Spellcraft',
  'Unarmed',
] as const;

export type AttackSkill = (typeof ATTACK_SKILLS)[number];

export type DamageAttribute = 'str' | 'none';

export interface CombatWeapon {
  name: string;
  damageDice: string;
  atkBonus: number;
  damageType?: string;
}

export interface AttackOptions {
  skill: AttackSkill;
  skillBonus: number;
  situationalBonus?: number;
  breakPenalty?: number;
}

export interface DamageOptions {
  attribute: DamageAttribute;
  situationalBonus?: number;
  applyWandwork?: boolean;
  extraDice?: number;
  strengthMultiplier?: number;
}

export interface RollResult {
  rolls: number[];
  diceTotal: number;
  modifier: number;
  total: number;
  breakdown: string[];
}

export interface DamageModifierBreakdown {
  strengthBonus: number;
  wandworkBonus: number;
  situationalBonus: number;
  total: number;
}

// ============================================================
// Dice Compatibility
// ============================================================

/**
 * Resolves an exploding damage die through the V2 dice engine.
 *
 * Preserves the original combat engine return structure.
 */
export function rollExplodingDamageDie(
  sides: number,
  random: RandomSource = Math.random,
): { rolls: number[] } {
  const { rolls } = rollExplodingDie(sides, random);

  return { rolls };
}

// ============================================================
// Weapon Conversion
// ============================================================

/**
 * Converts an equipment entry into a combat-ready weapon.
 */
export function toCombatWeapon(
  equipment: Equipment,
): CombatWeapon {
  if (!equipment.damageDice) {
    throw new Error(
      `${equipment.name} has no weapon damage expression.`,
    );
  }

  return {
    name: equipment.name,
    damageDice: equipment.damageDice,
    atkBonus: equipment.atkBonus ?? 0,
    damageType: equipment.damageType,
  };
}

// ============================================================
// Attack Modifiers
// ============================================================

/**
 * Calculates the combined modifier for a weapon attack.
 */
export function calculateAttackModifier(
  weapon: CombatWeapon,
  options: AttackOptions,
): number {
  return (
    options.skillBonus +
    weapon.atkBonus +
    (options.situationalBonus ?? 0) +
    (options.breakPenalty ?? 0)
  );
}

/**
 * Calculates an attack modifier using character skill data.
 */
export function calculateCharacterAttackModifier(
  sheet: CharacterSheet,
  weapon: CombatWeapon,
  skillName: AttackSkill,
  situationalBonus = 0,
  breakPenalty = 0,
): number {
  const skill = calculateSkill(sheet, skillName);

  if (!skill.canRoll) {
    throw new Error(
      `Character cannot use skill: ${skillName}`,
    );
  }

  return calculateAttackModifier(weapon, {
    skill: skillName,
    skillBonus: skill.total,
    situationalBonus,
    breakPenalty,
  });
}

// ============================================================
// Attack Resolution
// ============================================================

/**
 * Resolves a standard d20 weapon attack.
 */
export function rollWeaponAttack(
  weapon: CombatWeapon,
  options: AttackOptions,
  random: RandomSource = Math.random,
): RollResult {
  const die = rollDie(20, random);

  const modifier = calculateAttackModifier(
    weapon,
    options,
  );

  return {
    rolls: [die],
    diceTotal: die,
    modifier,
    total: die + modifier,
    breakdown: [
      `d20: ${die}`,
      `${options.skill}: ${options.skillBonus}`,
      `Weapon: ${weapon.atkBonus}`,
      `Situational: ${options.situationalBonus ?? 0}`,
      `Break: ${options.breakPenalty ?? 0}`,
    ],
  };
}

/**
 * Resolves a weapon attack using character skill proficiency.
 */
export function rollCharacterWeaponAttack(
  sheet: CharacterSheet,
  weapon: CombatWeapon,
  skillName: AttackSkill,
  situationalBonus = 0,
  breakPenalty = 0,
  random: RandomSource = Math.random,
): RollResult {
  const skill = calculateSkill(sheet, skillName);

  if (!skill.canRoll) {
    throw new Error(
      `Character cannot use skill: ${skillName}`,
    );
  }

  return rollWeaponAttack(
    weapon,
    {
      skill: skillName,
      skillBonus: skill.total,
      situationalBonus,
      breakPenalty,
    },
    random,
  );
}

// ============================================================
// Damage Modifiers
// ============================================================

/**
 * Resolves individual damage modifiers.
 *
 * This is the authoritative implementation for both
 * damage previews and actual damage rolls.
 */
export function calculateDamageModifierBreakdown(
  sheet: CharacterSheet,
  options: DamageOptions,
): DamageModifierBreakdown {
  const strengthBonus =
    options.attribute === 'str'
      ? getModifier(sheet.baseAttributes.str) * (options.strengthMultiplier ?? 1)
      : 0;

  const hasWandwork = sheet.talents.some(
    (talent) => talent.toLowerCase() === 'wandwork',
  );

  const wandworkBonus =
    options.applyWandwork && hasWandwork
      ? getModifier(sheet.baseAttributes.int)
      : 0;

  const situationalBonus =
    options.situationalBonus ?? 0;

  return {
    strengthBonus,
    wandworkBonus,
    situationalBonus,
    total:
      strengthBonus +
      wandworkBonus +
      situationalBonus,
  };
}

/**
 * Calculates the combined character damage modifier.
 *
 * Weapon flat bonuses are handled separately during
 * weapon damage resolution.
 */
export function calculateDamageModifier(
  sheet: CharacterSheet,
  options: DamageOptions,
): number {
  return calculateDamageModifierBreakdown(
    sheet,
    options,
  ).total;
}

// ============================================================
// Damage Resolution
// ============================================================

/**
 * Resolves weapon damage using exploding damage dice.
 */
export function rollWeaponDamage(
  sheet: CharacterSheet,
  weapon: CombatWeapon,
  options: DamageOptions,
  random: RandomSource = Math.random,
): RollResult {
  if (!getBreakState(sheet.breakStep).canAct) throw new Error('Character is Broken and cannot attack.');
  const expression = parseDamageExpression(weapon.damageDice);
  const extraDice = options.extraDice ?? 0;
  if (!Number.isSafeInteger(extraDice) || extraDice < 0 || extraDice > 10) throw new RangeError('Invalid additional damage dice.');

  const rolls: number[] = [];
  const breakdown: string[] = [];

  for (let i = 0; i < expression.count + extraDice; i++) {
    const result = rollExplodingDie(
      expression.sides,
      random,
    );

    rolls.push(...result.rolls);

    breakdown.push(
      `Die ${i + 1}: ${result.rolls.join(' + ')}${
        result.rolls.length > 1
          ? ' (exploded)'
          : ''
      }`,
    );
  }

  const diceTotal = rolls.reduce(
    (sum, value) => sum + value,
    0,
  );

  const modifiers = calculateDamageModifierBreakdown(
    sheet,
    options,
  );

  const modifier =
    expression.flatBonus + modifiers.total;

  breakdown.push(
    `Weapon flat bonus: ${expression.flatBonus}`,
    `Strength: ${modifiers.strengthBonus}`,
    `Wandwork: ${modifiers.wandworkBonus}`,
    `Situational: ${modifiers.situationalBonus}`,
  );

  return {
    rolls,
    diceTotal,
    modifier,
    total: diceTotal + modifier,
    breakdown,
  };
}

// ============================================================
// Break Gauge Integration
// ============================================================

/**
 * Resolves a character weapon attack while accounting
 * for the current Break Gauge state.
 */
export function rollCharacterWeaponAttackWithBreak(
  sheet: CharacterSheet,
  weapon: CombatWeapon,
  skillName: AttackSkill,
  situationalBonus = 0,
  random: RandomSource = Math.random,
): RollResult {
  const breakState = getBreakState(
    sheet.breakStep,
  );

  if (!breakState.canAct) {
    throw new Error(
      'Character cannot attack at Break step 5.',
    );
  }

  return rollCharacterWeaponAttack(
    sheet,
    weapon,
    skillName,
    situationalBonus,
    breakState.penalty,
    random,
  );
}