import type { CharacterSheet } from '../types';
import type { AttackSkill } from './combat';
import { effectiveScore } from './characterResources';
import { getTotalLevel } from './formulas';

export type AttackTechnick = 'none' | 'Power Attack' | 'Rapid Strike' | 'Rapid Shot' | 'Mighty Strikes';
const owns = (sheet: CharacterSheet, name: string) => sheet.technicks.some((entry) => entry.toLowerCase() === name.toLowerCase());

export function dualWieldPenalty(sheet: CharacterSheet): number {
  return owns(sheet, 'Dual Wield III') ? 0 : owns(sheet, 'Dual Wield II') ? -2 : owns(sheet, 'Dual Wield I') ? -5 : -10;
}

export function attackTechnickChoices(sheet: CharacterSheet, skill: AttackSkill): AttackTechnick[] {
  const melee = ['1-Handed', '2-Handed', 'Light Weapon', 'Unarmed'].includes(skill);
  const options: AttackTechnick[] = melee ? ['Power Attack', 'Rapid Strike', 'Mighty Strikes']
    : skill === 'Ranged' ? ['Rapid Shot'] : [];
  return ['none', ...options.filter((name) => owns(sheet, name))];
}

/** Corebook v0.4 pp. 80–82: players confirm action/ammo costs at the table. */
export function attackTechnickEffects(sheet: CharacterSheet, skill: AttackSkill, technick: AttackTechnick, mightyPenalty = 1) {
  if (!attackTechnickChoices(sheet, skill).includes(technick)) throw new Error('Technick is not available for this attack.');
  switch (technick) {
    case 'Power Attack': return { attack: 0, damage: 0, extraDice: 1 };
    case 'Rapid Strike': return { attack: effectiveScore(sheet, 'agi') >= 13 ? -2 : -5, damage: 0, extraDice: 1 };
    case 'Rapid Shot': return { attack: effectiveScore(sheet, 'str') >= 13 ? -2 : -5, damage: 0, extraDice: 1 };
    case 'Mighty Strikes': {
      const limit = Math.min(5, 1 + Math.floor(getTotalLevel(sheet) / 4));
      if (!Number.isSafeInteger(mightyPenalty) || mightyPenalty < 1 || mightyPenalty > limit) throw new Error('Invalid Mighty Strikes penalty.');
      return { attack: -mightyPenalty, damage: mightyPenalty * (skill === '2-Handed' ? 2 : 1), extraDice: 0 };
    }
    default: return { attack: 0, damage: 0, extraDice: 0 };
  }
}
