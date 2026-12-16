import type { CharacterSheet } from './index';

export const CHARACTER_ROSTER_SCHEMA_VERSION = 1;

export interface CharacterRecord {
  id: string;
  sheet: CharacterSheet;
  advancementUndo: CharacterSheet | null;
  advancementAfter: CharacterSheet | null;
  createdAt: string;
  updatedAt: string;
  lastPlayedAt: string | null;
}

export interface CharacterRoster {
  schemaVersion: number;
  activeCharacterId: string | null;
  characters: Record<string, CharacterRecord>;
}

export interface CharacterSummary {
  id: string;
  name: string;
  race: string;
  totalLevel: number;
  classes: CharacterSheet['classes'];
  currentHp: number;
  currentMp: number;
  updatedAt: string;
  lastPlayedAt: string | null;
}

export function createEmptyRoster(): CharacterRoster {
  return {
    schemaVersion: CHARACTER_ROSTER_SCHEMA_VERSION,
    activeCharacterId: null,
    characters: {},
  };
}

export function summarizeCharacter(record: CharacterRecord): CharacterSummary {
  const { sheet } = record;
  return {
    id: record.id,
    name: sheet.name,
    race: sheet.race,
    totalLevel: sheet.classes.reduce((total, entry) => total + entry.level, 0),
    classes: sheet.classes.map((entry) => ({ ...entry })),
    currentHp: sheet.currentHp,
    currentMp: sheet.currentMp,
    updatedAt: record.updatedAt,
    lastPlayedAt: record.lastPlayedAt,
  };
}
