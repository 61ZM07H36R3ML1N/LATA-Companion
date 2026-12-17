import {
  ARMORS,
  CLASSES,
  INSTRUMENTS,
  MASKS,
  RACES,
  SHIELDS,
  SKILLS,
  TOMES,
  WEAPONS,
} from '../registries';
import { TALENTS_REGISTRY, TECHNICKS_REGISTRY } from '../abilities';
import { getSourcebook, isValidSourcebookId, SOURCEBOOKS } from '../sourcebooks';
import { ZODIAC_SIGNS } from '../zodiac';
import { normalizeCodexText } from './search';
import type {
  CodexClassEntry,
  CodexEntry,
  CodexEntryBase,
  CodexEquipmentData,
  CodexEquipmentEntryOf,
  CodexEquipmentKind,
  CodexRaceEntry,
  CodexSkillEntry,
  CodexSourcebookEntry,
  CodexTalentEntry,
  CodexTechnickEntry,
  CodexZodiacEntry,
} from './types';

type SearchTerm = string | number | null | undefined;

function terms(values: readonly SearchTerm[]): string[] {
  return [...new Set(values.flatMap((value) => {
    if (value === null || value === undefined) return [];
    const text = String(value).trim();
    return text ? [text] : [];
  }))];
}

function field(record: object, key: string): unknown {
  return (record as Record<string, unknown>)[key];
}

function textField(record: object, key: string): string | undefined {
  const value = field(record, key);
  return typeof value === 'string' ? value : undefined;
}

function textArrayField(record: object, key: string): string[] {
  const value = field(record, key);
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function recordSourcebook(record: object) {
  const value = field(record, 'sourcebookId');
  return isValidSourcebookId(value) ? value : null;
}

function base(
  id: string,
  name: string,
  record: object,
  description: string | null | undefined,
  keywords: readonly SearchTerm[] = [],
): CodexEntryBase {
  const sourcebookId = recordSourcebook(record);
  const sourcebook = sourcebookId === null ? undefined : getSourcebook(sourcebookId);

  return {
    id,
    name,
    sourcebookId,
    description: description?.trim() || null,
    keywords: terms([
      ...keywords,
      sourcebook?.name,
      sourcebook?.version,
    ]),
  };
}

function equipment<K extends CodexEquipmentKind>(
  equipmentKind: K,
  data: CodexEquipmentData[K],
  extraKeywords: readonly SearchTerm[] = [],
): CodexEquipmentEntryOf<K> {
  return {
    ...base(
      `equipment:${equipmentKind}:${data.id}`,
      data.name,
      data,
      data.special,
      [equipmentKind, data.availability, ...extraKeywords],
    ),
    category: 'equipment',
    equipmentKind,
    data,
  };
}

function skillId(name: string): string {
  return `skill:${normalizeCodexText(name).replace(/ /g, '-')}`;
}

/** Build a fresh index from canonical registries, never the legacy talent file. */
export function buildCodexIndex(): readonly CodexEntry[] {
  const entries: CodexEntry[] = [
    ...RACES.map((race): CodexRaceEntry => ({
      ...base(
        `race:${race.id}`,
        race.name,
        race,
        (race.traits ?? []).map((trait) => `${trait.name}: ${trait.description}`).join('\n'),
        [
          race.size,
          textField(race, 'specialSenses'),
          ...textArrayField(race, 'languages'),
          ...Object.keys(race.attributeAdjustments ?? {}),
          ...(race.traits ?? []).map((trait) => trait.name),
        ],
      ),
      category: 'race',
      data: race,
    })),

    ...CLASSES.flat().map((characterClass): CodexClassEntry => ({
      ...base(
        `class:${characterClass.id}`,
        characterClass.name,
        characterClass,
        textField(characterClass, 'description'),
        [
          characterClass.type ?? 'base',
          characterClass.initiativeDie,
          ...(characterClass.startingTechnicks ?? []),
          ...(characterClass.classSkills ?? []),
          ...(characterClass.requirements?.skills ?? []),
          ...(characterClass.requirements?.technicks ?? []),
          ...(characterClass.requirements?.talents ?? []),
          characterClass.requirements?.special,
        ],
      ),
      category: 'class',
      data: characterClass,
    })),

    ...SKILLS.map((skill): CodexSkillEntry => ({
      ...base(
        skillId(skill.name),
        skill.name,
        skill,
        skill.description,
        [
          skill.attribute,
          skill.armorPenalty ? 'armor penalty armour penalty' : undefined,
          field(skill, 'trainedOnly') === true ? 'trained only' : undefined,
        ],
      ),
      category: 'skill',
      data: skill,
    })),

    ...TECHNICKS_REGISTRY.map((ability): CodexTechnickEntry => ({
      ...base(
        ability.id,
        ability.name,
        ability,
        textField(ability, 'description'),
        [
          textField(ability, 'prerequisiteText'),
          textField(ability, 'classId'),
          field(ability, 'repeatable') === true ? 'repeatable' : undefined,
        ],
      ),
      category: 'technick',
      data: ability,
    })),

    ...TALENTS_REGISTRY.map((ability): CodexTalentEntry => ({
      ...base(
        ability.id,
        ability.name,
        ability,
        textField(ability, 'description'),
        [
          textField(ability, 'prerequisiteText'),
          textField(ability, 'classId'),
          textField(ability, 'talentTreeId'),
          field(ability, 'repeatable') === true ? 'repeatable' : undefined,
        ],
      ),
      category: 'talent',
      data: ability,
    })),

    ...WEAPONS.map((item) => equipment('weapon', item, [
      item.category, item.size, item.damage, item.damageType,
    ])),
    ...ARMORS.map((item) => equipment('armor', item, [item.type, 'armour'])),
    ...SHIELDS.map((item) => equipment('shield', item, [item.size])),
    ...MASKS.map((item) => equipment('mask', item)),
    ...TOMES.map((item) => equipment('tome', item, [item.field])),
    ...INSTRUMENTS.map((item) => equipment('instrument', item, ['performance'])),

    ...Object.values(ZODIAC_SIGNS).map((zodiac): CodexZodiacEntry => ({
      ...base(
        `zodiac:${zodiac.sign.toLowerCase()}`,
        zodiac.sign,
        zodiac,
        null,
        [
          zodiac.title,
          zodiac.month,
          zodiac.celestial,
          zodiac.domain,
          zodiac.celestialType,
          ...zodiac.associatedSkills,
          ...zodiac.compatible,
          ...zodiac.incompatible,
        ],
      ),
      category: 'zodiac',
      data: zodiac,
    })),

    ...SOURCEBOOKS.map((book): CodexSourcebookEntry => ({
      ...base(`sourcebook:${book.id}`, book.name, book, null, [book.version]),
      category: 'sourcebook',
      sourcebookId: book.id,
      data: book,
    })),
  ];

  // Duplicate IDs would make detail navigation ambiguous. Surface data errors
  // when the Codex loads, rather than silently replacing a registry entry.
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry.id.trim() || !entry.name.trim()) {
      throw new Error('Codex contains an entry with an empty ID or name.');
    }
    if (seen.has(entry.id)) throw new Error(`Duplicate Codex entry ID: ${entry.id}`);
    seen.add(entry.id);
  }

  return Object.freeze(entries);
}

let cachedIndex: readonly CodexEntry[] | undefined;

/** Lazy initialization avoids building the Codex on every companion launch. */
export function getCodexIndex(): readonly CodexEntry[] {
  if (!cachedIndex) cachedIndex = buildCodexIndex();
  return cachedIndex;
}
