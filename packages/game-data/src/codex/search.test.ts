import { describe, expect, it } from 'vitest';
import { SOURCEBOOK_IDS, type SourcebookId } from '../sourcebooks';
import { findCodexEntry, normalizeCodexText, searchCodex } from './search';
import type { CodexEntry, CodexSkillEntry, CodexEquipmentEntryOf } from './types';

function skill(
  id: string,
  name: string,
  sourcebookId: SourcebookId | null,
  keywords: readonly string[] = [],
  description: string | null = null,
): CodexSkillEntry {
  return {
    id,
    name,
    category: 'skill',
    sourcebookId,
    keywords,
    description,
    data: { name, attribute: 'str' },
  };
}

const weapon: CodexEquipmentEntryOf<'weapon'> = {
  id: 'equipment:weapon:fixture',
  name: 'Fixture Axe',
  category: 'equipment',
  equipmentKind: 'weapon',
  sourcebookId: null,
  description: null,
  keywords: ['axes', 'slashing', '2d6-1'],
  data: {
    id: 'fixture', name: 'Fixture Axe', category: 'axes', size: 'Small',
    damage: '2d6-1', damageType: 'slashing', cost: 50, bulk: 0.1,
    atkBonus: 0, availability: 'Common',
  },
};

const entries: readonly CodexEntry[] = Object.freeze([
  skill('c', 'Mighty Blow', SOURCEBOOK_IDS.CORE, ['power attack']),
  skill('b', 'Power Attack Mastery', SOURCEBOOK_IDS.ATLAS_DTR),
  skill('a', 'Power Attack', SOURCEBOOK_IDS.CORE),
  skill('d', '1-Handed', null, ['weapon skill']),
  skill('e', 'Élan', null, [], 'A movement-related example.'),
  weapon,
]);

describe('Codex text normalization', () => {
  it('normalizes case, spacing, punctuation, and accents', () => {
    expect(normalizeCodexText('  ÉLAN — 1-Handed ')).toBe('elan 1 handed');
  });
});

describe('Codex search', () => {
  it('ranks exact names above longer title and keyword matches', () => {
    expect(searchCodex(entries, { query: 'Power Attack' }).map((entry) => entry.id))
      .toEqual(['a', 'b', 'c']);
  });

  it('matches query tokens regardless of case or punctuation', () => {
    expect(searchCodex(entries, { query: '1 HANDED' })[0]?.id).toBe('d');
    expect(searchCodex(entries, { query: 'elan' })[0]?.id).toBe('e');
  });

  it('searches across names, keywords, and descriptions', () => {
    expect(searchCodex(entries, { query: 'elan movement' })[0]?.id).toBe('e');
    expect(searchCodex(entries, { query: 'fixture slashing' })[0]?.id).toBe(weapon.id);
  });

  it('requires all query tokens to match', () => {
    expect(searchCodex(entries, { query: 'power nonexistent' })).toEqual([]);
  });

  it('filters by category', () => {
    expect(searchCodex(entries, { categories: ['equipment'] })).toEqual([weapon]);
    expect(searchCodex(entries, { categories: [] })).toEqual([]);
  });

  it('filters by equipment kind', () => {
    expect(searchCodex(entries, { equipmentKinds: ['weapon'] })).toEqual([weapon]);
    expect(searchCodex(entries, { equipmentKinds: ['armor'] })).toEqual([]);
  });

  it('filters verified sourcebooks without misclassifying untagged entries', () => {
    const result = searchCodex(entries, { sourcebookIds: new Set([SOURCEBOOK_IDS.CORE]) });
    expect(result.map((entry) => entry.id)).toEqual(['c', 'a']);
    expect(result.every((entry) => entry.sourcebookId === SOURCEBOOK_IDS.CORE)).toBe(true);
  });

  it('allows unclassified records explicitly with a sourcebook filter', () => {
    const result = searchCodex(entries, {
      sourcebookIds: new Set([SOURCEBOOK_IDS.ATLAS_DTR]),
      includeUnclassified: true,
    });
    expect(result).toContain(weapon);
    expect(result.some((entry) => entry.id === 'b')).toBe(true);
    expect(result.some((entry) => entry.id === 'a')).toBe(false);
  });

  it('can exclude unclassified records without restricting known books', () => {
    expect(searchCodex(entries, { includeUnclassified: false })).toHaveLength(3);
  });

  it('combines query, category, and sourcebook filters', () => {
    expect(searchCodex(entries, {
      query: 'power attack',
      categories: ['skill'],
      sourcebookIds: new Set([SOURCEBOOK_IDS.ATLAS_DTR]),
    }).map((entry) => entry.id)).toEqual(['b']);
  });

  it('returns all entries for empty search and does not modify the index', () => {
    const result = searchCodex(entries, { query: '  ' });
    expect(result).toHaveLength(entries.length);
    expect(result).not.toBe(entries);
    expect(entries.map((entry) => entry.id)).toEqual(['c', 'b', 'a', 'd', 'e', weapon.id]);
  });

  it('finds exact canonical IDs and returns undefined for unknown IDs', () => {
    expect(findCodexEntry(entries, weapon.id)).toBe(weapon);
    expect(findCodexEntry(entries, 'unknown')).toBeUndefined();
  });
});
