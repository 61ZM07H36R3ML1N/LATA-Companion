import type { CharacterSheet } from '../types';

const ATTRIBUTE_KEYS = ['str', 'vit', 'agi', 'int', 'mnd', 'chr'] as const;

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isNonemptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

function isEquipment(value: unknown): boolean {
  return isObject(value) &&
    isNonemptyString(value.id) &&
    isNonemptyString(value.name) &&
    isNonemptyString(value.slot) &&
    isFiniteNumber(value.bulk);
}

/**
 * Structural validation at the JSON boundary. Rules validation and legacy
 * ability-history reconciliation remain the responsibility of the engine.
 */
export function assertCharacterSheet(value: unknown): asserts value is CharacterSheet {
  if (!isObject(value)) throw new Error('Expected a character sheet object.');

  for (const key of ['id', 'name', 'race', 'ethos', 'zodiacSign'] as const) {
    if (!isNonemptyString(value[key])) {
      throw new Error(`Invalid character sheet: missing or invalid ${key}.`);
    }
  }

  if (
    !Array.isArray(value.classes) ||
    value.classes.length === 0 ||
    !value.classes.every((entry: unknown) =>
      isObject(entry) &&
      isNonemptyString(entry.name) &&
      isFiniteNumber(entry.level) &&
      Number.isInteger(entry.level) &&
      entry.level >= 1,
    )
  ) {
    throw new Error('Invalid character sheet: classes must contain valid names and levels.');
  }

  const attributes = value.baseAttributes;
  if (!isObject(attributes) || !ATTRIBUTE_KEYS.every((key) => isFiniteNumber(attributes[key]))) {
    throw new Error('Invalid character sheet: all six base attributes are required.');
  }

  for (const key of ['currentHp', 'tempHp', 'currentMp', 'tempMp', 'breakStep', 'heroPoints', 'gold'] as const) {
    if (!isFiniteNumber(value[key])) {
      throw new Error(`Invalid character sheet: missing or invalid ${key}.`);
    }
  }

  for (const key of ['trainedSkills', 'focusedSkills', 'technicks', 'talents'] as const) {
    if (!isStringArray(value[key])) {
      throw new Error(`Invalid character sheet: ${key} must be an array of names.`);
    }
  }

  if (typeof value.notes !== 'string') {
    throw new Error('Invalid character sheet: notes must be text.');
  }

  if (!isObject(value.equipped) || !Object.values(value.equipped).every((item) => item === undefined || isEquipment(item))) {
    throw new Error('Invalid character sheet: equipped items are invalid.');
  }

  if (!Array.isArray(value.inventory) || !value.inventory.every(isEquipment)) {
    throw new Error('Invalid character sheet: inventory is invalid.');
  }

  if (value.racialAttributeChoice !== undefined &&
      !ATTRIBUTE_KEYS.some((key) => key === value.racialAttributeChoice)) {
    throw new Error('Invalid character sheet: racial attribute choice.');
  }

  if (value.attributeIncreases !== undefined &&
      (!isObject(value.attributeIncreases) ||
       !Object.values(value.attributeIncreases).every(isFiniteNumber))) {
    throw new Error('Invalid character sheet: attribute increases are invalid.');
  }

  const progression = value.abilityProgression;
  if (progression !== undefined &&
      (!isObject(progression) ||
       !Array.isArray(progression.levelHistory) ||
       !Array.isArray(progression.acquisitions) ||
       !progression.levelHistory.every(isObject) ||
       !progression.acquisitions.every(isObject))) {
    throw new Error('Invalid character sheet: ability progression is invalid.');
  }
}

