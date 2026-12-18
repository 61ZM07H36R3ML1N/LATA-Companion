import type { AbilityAcquisition, AbilitySlot, ClassLevelEvent } from '../types/abilities';
import type { EligibilityContext } from './abilityEligibility';
import { getEnabledSourcebooks } from '../data/sourcebooks';

/**
 * Construct identical eligibility facts for the UI and the authoritative store.
 * Historical attributes and trained skills are intentionally omitted until
 * trustworthy per-level snapshots are available.
 *
 * For explicit progression histories, already recorded same-level acquisitions can satisfy prerequisites.
 */
export function getAbilityEligibilityContext(
  slot: AbilitySlot,
  acquired: readonly AbilityAcquisition[],
  atlasEnabled = false,
  history: readonly ClassLevelEvent[] = [],
): EligibilityContext {
  const event = history.find((entry) => entry.characterLevel === slot.characterLevel && entry.classId === slot.classId);
  return {
    slot,
    acquired,
    attributesAtLevel: event?.attributesAtLevel,
    trainedSkillsAtLevel: event?.trainedSkillsAtLevel,
    enabledSourcebooks: getEnabledSourcebooks(atlasEnabled),
    knownAbilitiesAtLevel: acquired
      .filter((item) =>
        item.provenance === 'recorded' &&
        item.characterLevel !== null &&
        (item.characterLevel < slot.characterLevel || (history.length > 0 && item.characterLevel === slot.characterLevel)),
      )
      .map((item) => item.abilityName),
  };
}
