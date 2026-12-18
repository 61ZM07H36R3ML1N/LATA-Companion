import { CLASSES, RACES } from '../data';
import type { AttributeKey, CharacterSheet } from '../types';
import { getModifier } from './formulas';

/** Read effective scores from the saved raw scores, never bake in racial bonuses. */
export function effectiveScore(sheet: CharacterSheet, key: AttributeKey): number {
  const race = RACES.find((entry) => entry.name.toLowerCase() === sheet.race.toLowerCase());
  const adjustments = race?.attributeAdjustments;
  return sheet.baseAttributes[key] + (adjustments?.[key] ?? 0)
    + ((sheet.racialAttributeChoice ?? 'str') === key ? (adjustments?.any ?? 0) : 0)
    + (sheet.attributeIncreases?.[key] ?? 0);
}

/** Corebook v0.4 pp. 35, 54. Only the first class grants starting resources. */
export function classResourceTotals(
  classes: CharacterSheet['classes'], vitality: number, mind: number,
): { maxHp: number; maxMp: number } {
  const vit = getModifier(vitality);
  const mnd = getModifier(mind);
  let maxHp = 0;
  let maxMp = 0;
  classes.forEach((entry, index) => {
    const definition = CLASSES.flat().find((item) => item.name === entry.name);
    if (!definition) return;
    const gainedLevels = entry.level - (index === 0 ? 1 : 0);
    if (index === 0) {
      maxHp += Math.max(1, definition.startingHp + vit);
      maxMp += Math.max(1, definition.startingMp + mnd);
    }
    maxHp += gainedLevels * Math.max(1, definition.hpPerLevel + vit);
    maxMp += gainedLevels * Math.max(1, definition.mpPerLevel + mnd);
  });
  return { maxHp: Math.max(1, maxHp), maxMp: Math.max(0, maxMp) };
}

export function getCharacterResources(sheet: CharacterSheet) {
  const totals = classResourceTotals(sheet.classes, effectiveScore(sheet, 'vit'), effectiveScore(sheet, 'mnd'));
  const bonus = 5 + sheet.classes.reduce((sum, entry) => sum + entry.level, 0);
  return {
    maxHp: totals.maxHp + (sheet.technicks.includes('HP Up') ? bonus : 0),
    maxMp: totals.maxMp + (sheet.technicks.includes('MP Up') ? bonus : 0),
  };
}
