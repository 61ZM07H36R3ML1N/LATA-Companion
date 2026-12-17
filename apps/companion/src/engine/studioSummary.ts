import type { CharacterSheet, AttributeKey } from '../types';
import {
  generateAbilitySlots,
  validateAcquisitionSlots,
  validateLevelHistory,
} from './abilityProgression';

export const STUDIO_ATTRIBUTES = [
  { key: 'str', label: 'Strength' },
  { key: 'vit', label: 'Vitality' },
  { key: 'agi', label: 'Agility' },
  { key: 'int', label: 'Intelligence' },
  { key: 'mnd', label: 'Mind' },
  { key: 'chr', label: 'Charisma' },
] as const satisfies readonly { key: AttributeKey; label: string }[];

interface StudioRace {
  id: string;
  name: string;
  attributeAdjustments: Record<string, number>;
  attributeCaps: Record<string, number>;
}

interface StudioClass {
  id: string;
  name: string;
}

const normalize = (value: string) => value.trim().toLowerCase();

/** Read-only preview, following the character editor's raw-score convention. */
export function getStudioAttributes(sheet: CharacterSheet, races: readonly StudioRace[]) {
  const race = races.find((entry) => [entry.id, entry.name].some((value) =>
    normalize(value) === normalize(sheet.race)));
  return STUDIO_ATTRIBUTES.map(({ key, label }) => {
    const base = sheet.baseAttributes[key];
    const earned = sheet.attributeIncreases?.[key] ?? 0;
    const racial = race
      ? (race.attributeAdjustments[key] ?? 0)
        + ((sheet.racialAttributeChoice ?? 'str') === key ? (race.attributeAdjustments.any ?? 0) : 0)
      : null;
    const score = racial === null ? null : base + earned + racial;
    const cap = race ? (race.attributeCaps[key] ?? 20) : null;
    return { key, label, base, earned, racial, score, cap, overCap: score !== null && cap !== null && score > cap };
  });
}

export interface StudioProgressionSummary {
  totalLevel: number;
  recordedLevels: number;
  ledgerEntries: number;
  totalSlots: number | null;
  unspentSlots: number | null;
  status: 'recorded' | 'review';
  reason: string | null;
}

/**
 * Read-only status assessment. Acquisition eligibility is still enforced by
 * the existing store/ability engines, never by an overview card.
 */
export function getStudioProgression(
  sheet: CharacterSheet,
  classes: readonly StudioClass[],
): StudioProgressionSummary {
  const totalLevel = sheet.classes.reduce((sum, entry) => sum + entry.level, 0);
  const progression = sheet.abilityProgression;
  const history = progression?.levelHistory ?? [];
  const acquisitions = progression?.acquisitions ?? [];
  const base = { totalLevel, recordedLevels: history.length, ledgerEntries: acquisitions.length };
  const review = (reason: string): StudioProgressionSummary => ({
    ...base, totalSlots: null, unspentSlots: null, status: 'review', reason,
  });

  if (!progression || progression.needsReconciliation) {
    return review('Legacy ability history needs reconciliation before selecting new abilities.');
  }
  if (!Number.isSafeInteger(totalLevel) || totalLevel < 1 || history.length !== totalLevel) {
    return review('The recorded level history does not match the current character level.');
  }

  try {
    const levelIssues = validateLevelHistory(history);
    if (levelIssues.length) return review('Level history needs review: ' + levelIssues.join('; '));

    // Cross-check the recorded class distribution against the sheet. The
    // existing acquisition action also checks this before permitting choices.
    const currentLevels = new Map<string, number>();
    for (const entry of sheet.classes) {
      const definition = classes.find((candidate) =>
        normalize(candidate.name) === normalize(entry.name));
      if (!definition) return review('Unknown character class: ' + entry.name);
      currentLevels.set(definition.id, (currentLevels.get(definition.id) ?? 0) + entry.level);
    }
    const recordedLevels = new Map<string, number>();
    for (const entry of history) recordedLevels.set(entry.classId, entry.classLevel);
    if (recordedLevels.size !== currentLevels.size || [...currentLevels].some(
      ([id, count]) => recordedLevels.get(id) !== count,
    )) {
      return review('Recorded class levels do not match the character sheet.');
    }

    const slots = generateAbilitySlots(history);
    const acquisitionIssues = validateAcquisitionSlots(slots, acquisitions);
    if (acquisitionIssues.length) return review('Ability history needs review: ' + acquisitionIssues.join('; '));
    const spent = new Set(acquisitions.map((entry) => entry.slotId));
    return {
      ...base,
      totalSlots: slots.length,
      unspentSlots: slots.filter((slot) => !spent.has(slot.id)).length,
      status: 'recorded',
      reason: null,
    };
  } catch (error: unknown) {
    return review(error instanceof Error ? error.message : 'Progression history could not be checked.');
  }
}
