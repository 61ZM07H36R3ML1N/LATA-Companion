import { getSourcebook, type CodexEntry } from '@lata/game-data';

export const CATEGORY_LABELS = {
  race: 'Races',
  class: 'Classes',
  skill: 'Skills',
  technick: 'Technicks',
  talent: 'Talents',
  equipment: 'Equipment',
  zodiac: 'Zodiac',
  sourcebook: 'Sourcebooks',
} as const;

export const EQUIPMENT_LABELS = {
  weapon: 'Weapon',
  armor: 'Armour',
  shield: 'Shield',
  mask: 'Mask',
  tome: 'Tome',
  instrument: 'Instrument',
} as const;

const ENTRY_LABELS = {
  race: 'Race',
  class: 'Class',
  skill: 'Skill',
  technick: 'Technick',
  talent: 'Talent',
  equipment: 'Equipment',
  zodiac: 'Zodiac',
  sourcebook: 'Sourcebook',
} as const;

export function entryCategoryLabel(entry: CodexEntry): string {
  return entry.category === 'equipment'
    ? EQUIPMENT_LABELS[entry.equipmentKind]
    : ENTRY_LABELS[entry.category];
}

export function entrySourceLabel(entry: CodexEntry): string {
  return entry.sourcebookId === null
    ? 'Source not recorded'
    : getSourcebook(entry.sourcebookId)?.name ?? entry.sourcebookId;
}

