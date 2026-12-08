import type { CharacterSheet } from '../types';
import { getBreakState } from './breakGauge';

// V2 dice engine compatibility exports.
export { rollExplodingDie } from '@lata/dice';
export type { DiceRollResult } from '@lata/dice';

/**
 * Calculates the modifier associated with an attribute score.
 */
export function getModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

/**
 * Calculates the total character level across all classes.
 */
export function getTotalLevel(sheet: CharacterSheet): number {
  return sheet.classes.reduce(
    (sum, c) => sum + c.level,
    0,
  ) || 1;
}

/**
 * Calculates base character defences and Break Threshold.
 */
export function calculateDefenses(sheet: CharacterSheet) {
  const totalLevel = getTotalLevel(sheet);
  const halfLevel = Math.floor(totalLevel / 2);

  const agiMod = getModifier(sheet.baseAttributes.agi);
  const vitMod = getModifier(sheet.baseAttributes.vit);
  const mndMod = getModifier(sheet.baseAttributes.mnd);
  const chrMod = getModifier(sheet.baseAttributes.chr);

  // Atlas Technick: Dynamism
  const willAttrMod = sheet.technicks?.includes('Dynamism')
    ? Math.max(mndMod, chrMod)
    : mndMod;

  // Take the highest class bonus for each defence.
  let classRef = 0;
  let classFort = 0;
  let classWill = 0;

  sheet.classes.forEach((c) => {
    switch (c.name) {
      // Corebook Base Classes
      case 'Bard':
        classRef = Math.max(classRef, 2);
        classWill = Math.max(classWill, 1);
        break;

      case 'Initiate':
        classFort = Math.max(classFort, 1);
        classWill = Math.max(classWill, 2);
        break;

      case 'Mage':
        classRef = Math.max(classRef, 1);
        classWill = Math.max(classWill, 2);
        break;

      case 'Ranger':
        classFort = Math.max(classFort, 2);
        classRef = Math.max(classRef, 1);
        break;

      case 'Rogue':
        classFort = Math.max(classFort, 1);
        classRef = Math.max(classRef, 2);
        break;

      case 'Warrior':
        classFort = Math.max(classFort, 2);
        classWill = Math.max(classWill, 1);
        break;

      // Atlas Advanced Classes
      case 'Aeronaut':
        classRef = Math.max(classRef, 4);
        classFort = Math.max(classFort, 2);
        break;

      case 'Astrologian':
        classWill = Math.max(classWill, 4);
        classRef = Math.max(classRef, 2);
        break;

      case 'Condottiere':
        classFort = Math.max(classFort, 4);
        classWill = Math.max(classWill, 2);
        break;

      case 'Magnate':
        classRef = Math.max(classRef, 4);
        classWill = Math.max(classWill, 2);
        break;

      case 'Mstovari':
        classFort = Math.max(classFort, 4);
        classWill = Math.max(classWill, 2);
        break;

      case 'Scholar':
        classRef = Math.max(classRef, 3);
        classWill = Math.max(classWill, 3);
        break;
    }
  });

  // Racial traits and size bonuses.
  let racialDef = 0;
  let racialWill = 0;
  let racialRef = 0;

  // Hardy: +1 to all defences.
  if (sheet.race === 'Dark Dwarf') {
    racialDef += 1;
  }

  // Iron Will: +2 Will Defence.
  if (['Black Goblin', 'Blood Orc'].includes(sheet.race)) {
    racialWill += 2;
  }

  // Small Size: +1 Reflex Defence.
  if (['Black Goblin', 'Hobgoblin'].includes(sheet.race)) {
    racialRef += 1;
  }

  // Equipment modifiers.
  const armor = sheet.equipped.armor;
  const armorRef = armor?.reflexBonus || 0;

  // Apply the armour's maximum Agility bonus.
  const effectiveAgiMod =
    armor?.maxAgiBonus !== undefined
      ? Math.min(agiMod, armor.maxAgiBonus)
      : agiMod;

  // Calculate base defences.
  const reflex =
    10 +
    halfLevel +
    effectiveAgiMod +
    classRef +
    armorRef +
    racialDef +
    racialRef;

  const fortitude =
    10 +
    halfLevel +
    vitMod +
    classFort +
    racialDef;

  const will =
    10 +
    halfLevel +
    willAttrMod +
    classWill +
    racialDef +
    racialWill;

  // Threshold Up grants +5 Break Threshold.
  const breakThreshold =
    fortitude +
    (sheet.technicks?.includes('Threshold Up') ? 5 : 0);

  return {
    reflex,
    fortitude,
    will,
    breakThreshold,
  };
}

/**
 * Calculates effective defences after applying Break penalties.
 *
 * Break Threshold remains based on unmodified Fortitude.
 */
export function calculateDefensesWithBreak(
  sheet: CharacterSheet,
) {
  const base = calculateDefenses(sheet);
  const breakState = getBreakState(sheet.breakStep);

  return {
    reflex: base.reflex + breakState.penalty,
    fortitude: base.fortitude + breakState.penalty,
    will: base.will + breakState.penalty,

    // Break Threshold is deliberately unchanged.
    breakThreshold: base.breakThreshold,

    breakPenalty: breakState.penalty,
    canAct: breakState.canAct,
  };
}