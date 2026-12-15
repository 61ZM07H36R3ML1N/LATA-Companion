import type { ZodiacSign } from '../data/zodiac';
import type { AbilityProgressionState } from './abilities';

import type {
  AttributeKey,
  AttributeScores,
  AttributeAdjustments,
  Equipment,
  EquippedItems,
} from '@lata/types';

// Legacy compatibility exports.
// Existing application imports remain supported.

export type {
  AttributeKey,
  AttributeScores,
  AttributeAdjustments,
  DamageType,
  EquipmentSlot,
  Equipment,
  EquippedItems,
} from '@lata/types';

// ============================================================
// Character Domain
// ============================================================

export interface CharacterSheet {
  id: string;
  name: string;
  race: string;
  ethos: string;
  zodiacSign: ZodiacSign;

  // Ability acquisition and progression history.
  abilityProgression?: AbilityProgressionState;

  // Character class progression.
  classes: Array<{
    name: string;
    level: number;
  }>;

  // Raw attribute scores before racial and level bonuses.
  baseAttributes: AttributeScores;

  // Human / Half-Elf flexible racial +2 selection.
  racialAttributeChoice?: AttributeKey;

  // Attribute increases earned through progression.
  attributeIncreases?: AttributeAdjustments;

  // Character resources.
  currentHp: number;
  tempHp: number;

  currentMp: number;
  tempMp: number;

  breakStep: number;
  heroPoints: number;

  // Currency and personal notes.
  gold: number;
  notes: string;

  // Skills and acquired abilities.
  trainedSkills: string[];
  focusedSkills: string[];

  technicks: string[];
  talents: string[];

  // Equipment and inventory.
  equipped: EquippedItems;
  inventory: Equipment[];
}