import { describe, expect, it } from 'vitest';
import {
  ARMORS, CLASSES, INSTRUMENTS, MASKS, RACES, SHIELDS, SKILLS, TOMES, WEAPONS,
} from '../registries';
import { TALENTS_REGISTRY, TECHNICKS_REGISTRY } from '../abilities';
import { isValidSourcebookId, SOURCEBOOK_IDS, SOURCEBOOKS } from '../sourcebooks';
import { ZODIAC_SIGNS } from '../zodiac';
import { buildCodexIndex, getCodexIndex } from './buildIndex';
import { findCodexEntry, searchCodex } from './search';

describe('Codex canonical index', () => {
  const index = buildCodexIndex();

  it('indexes every canonical registry entry exactly once', () => {
    const expected =
      RACES.length + CLASSES.flat().length + SKILLS.length +
      TECHNICKS_REGISTRY.length + TALENTS_REGISTRY.length +
      WEAPONS.length + ARMORS.length + SHIELDS.length +
      MASKS.length + TOMES.length + INSTRUMENTS.length +
      Object.keys(ZODIAC_SIGNS).length + SOURCEBOOKS.length;

    expect(index).toHaveLength(expected);
    expect(new Set(index.map((entry) => entry.id)).size).toBe(expected);
    expect(index.every((entry) => !!entry.name.trim())).toBe(true);
  });

  it('keeps each race and class tied to its original registry object', () => {
    for (const race of RACES) {
      expect(findCodexEntry(index, `race:${race.id}`)?.data).toBe(race);
    }

    for (const characterClass of CLASSES.flat()) {
      expect(findCodexEntry(index, `class:${characterClass.id}`)?.data).toBe(characterClass);
    }
  });

  it('indexes canonical talents and Technicks rather than legacy talent trees', () => {
    expect(searchCodex(index, { categories: ['talent'] })).toHaveLength(TALENTS_REGISTRY.length);
    expect(searchCodex(index, { categories: ['technick'] })).toHaveLength(TECHNICKS_REGISTRY.length);

    for (const ability of [...TECHNICKS_REGISTRY, ...TALENTS_REGISTRY]) {
      const entry = findCodexEntry(index, ability.id);
      expect(entry?.data).toBe(ability);
      expect(entry?.sourcebookId).toBe(
        isValidSourcebookId(ability.sourcebookId) ? ability.sourcebookId : null,
      );
    }
  });

  it('retains each equipment subtype and its canonical object', () => {
    const kinds = [
      ['weapon', WEAPONS],
      ['armor', ARMORS],
      ['shield', SHIELDS],
      ['mask', MASKS],
      ['tome', TOMES],
      ['instrument', INSTRUMENTS],
    ] as const;

    for (const [kind, catalog] of kinds) {
      expect(searchCodex(index, { equipmentKinds: [kind] })).toHaveLength(catalog.length);
      for (const item of catalog) {
        expect(findCodexEntry(index, `equipment:${kind}:${item.id}`)?.data).toBe(item);
      }
    }
  });

  it('preserves verified sourcebook attribution and permits unclassified entries', () => {
    expect(findCodexEntry(index, 'technick:power-attack')?.sourcebookId).toBe(SOURCEBOOK_IDS.CORE);
    expect(findCodexEntry(index, 'talent:stargazer:antapex')?.sourcebookId).toBe(SOURCEBOOK_IDS.ATLAS_DTR);
    expect(index.every((entry) => entry.sourcebookId === null || isValidSourcebookId(entry.sourcebookId)))
      .toBe(true);
  });

  it('finds representative entries by exact title and category', () => {
    expect(searchCodex(index, { query: 'Power Attack', categories: ['technick'] })[0]?.id)
      .toBe('technick:power-attack');
    expect(searchCodex(index, { query: 'Stone Hatchet', categories: ['equipment'] })[0]?.id)
      .toBe('equipment:weapon:stone_hatchet');
    expect(searchCodex(index, { query: 'Human', categories: ['race'] })[0]?.id)
      .toBe('race:human');
  });

  it('returns the same lazily cached index on subsequent requests', () => {
    expect(getCodexIndex()).toBe(getCodexIndex());
    expect(getCodexIndex()).not.toBe(index);
  });
});
