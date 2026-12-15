import { RACES } from '@lata/game-data';

import {
  isCreatureSize,
  type CreatureSize,
} from '@lata/types';

// Preserve existing engine imports.
export {
  SIZE_RANKS,
  isCreatureSize,
  getSizeRank,
} from '@lata/types';

export type { CreatureSize } from '@lata/types';

/**
 * Resolves a character's creature size using
 * the authoritative race registry.
 */
export function resolveCharacterSize(
  race: string,
  override?: CreatureSize,
): CreatureSize {
  if (override) return override;

  const normalized = race.trim().toLowerCase();

  const matchedRace = RACES.find(
    (entry) =>
      entry.id.toLowerCase() === normalized ||
      entry.name.toLowerCase() === normalized,
  );

  if (!matchedRace) {
    throw new Error(
      `Unknown character race: ${race}`,
    );
  }

  if (!isCreatureSize(matchedRace.size)) {
    throw new Error(
      `Unsupported size for race: ${matchedRace.name}`,
    );
  }

  return matchedRace.size;
}