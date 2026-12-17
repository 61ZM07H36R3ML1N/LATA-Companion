import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSheet } from '../types';
import { getStudioAttributes, getStudioProgression } from './studioSummary';

const rules = vi.hoisted(() => ({
  validateLevelHistory: vi.fn(),
  validateAcquisitionSlots: vi.fn(),
  generateAbilitySlots: vi.fn(),
}));
vi.mock('./abilityProgression', () => rules);

const classes = [{ id: 'warrior', name: 'Warrior' }, { id: 'rogue', name: 'Rogue' }];
const races: Array<{ id: string; name: string; attributeAdjustments: Record<string, number>; attributeCaps: Record<string, number> }> = [
  { id: 'human', name: 'Human', attributeAdjustments: { any: 2 }, attributeCaps: { str: 20, vit: 20 } },
  { id: 'test', name: 'Test Race', attributeAdjustments: { vit: 2, str: -2 }, attributeCaps: { str: 14, vit: 15 } },
];

function sheet(changes: Partial<CharacterSheet> = {}): CharacterSheet {
  return {
    id: 'hero', name: 'Kress', race: 'Human', ethos: 'Neutral', zodiacSign: 'Aries',
    classes: [{ name: 'Warrior', level: 1 }],
    baseAttributes: { str: 16, vit: 14, agi: 12, int: 10, mnd: 10, chr: 8 },
    currentHp: 32, tempHp: 0, currentMp: 6, tempMp: 0, breakStep: 0, heroPoints: 1,
    gold: 100, notes: '', trainedSkills: [], focusedSkills: [], technicks: [], talents: [],
    inventory: [], equipped: {}, ...changes,
  };
}

// These deliberately minimal ledger fixtures isolate the Studio's read-only
// presentation logic. The actual progression engines have their own tests.
function ledger(
  history: Array<{ classId: string; classLevel: number }>,
  acquisitions: Array<{ slotId: string }> = [],
  needsReconciliation = false,
): NonNullable<CharacterSheet['abilityProgression']> {
  return { levelHistory: history, acquisitions, needsReconciliation } as unknown as NonNullable<CharacterSheet['abilityProgression']>;
}

beforeEach(() => {
  vi.resetAllMocks();
  rules.validateLevelHistory.mockReturnValue([]);
  rules.validateAcquisitionSlots.mockReturnValue([]);
  rules.generateAbilitySlots.mockReturnValue([{ id: 'slot-a' }, { id: 'slot-b' }]);
});

describe('Studio attribute preview', () => {
  it('shows all six raw scores with earned and flexible racial adjustments separately', () => {
    const original = sheet({ racialAttributeChoice: 'str', attributeIncreases: { str: 1 } });
    const rows = getStudioAttributes(original, races);
    expect(rows).toHaveLength(6);
    expect(rows.find((row) => row.key === 'str')).toMatchObject({ base: 16, racial: 2, earned: 1, score: 19, cap: 20 });
    expect(original.baseAttributes.str).toBe(16);
  });

  it('applies a saved flexible choice to the correct attribute', () => {
    const rows = getStudioAttributes(sheet({ racialAttributeChoice: 'vit' }), races);
    expect(rows.find((row) => row.key === 'str')?.score).toBe(16);
    expect(rows.find((row) => row.key === 'vit')?.score).toBe(16);
  });

  it('matches race names or IDs case-insensitively and identifies over-cap values', () => {
    const rows = getStudioAttributes(sheet({ race: ' TEST ' }), races);
    expect(rows.find((row) => row.key === 'str')).toMatchObject({ racial: -2, score: 14, overCap: false });
    expect(rows.find((row) => row.key === 'vit')).toMatchObject({ racial: 2, score: 16, cap: 15, overCap: true });
  });

  it('does not invent racial bonuses or caps for an unknown imported race', () => {
    const rows = getStudioAttributes(sheet({ race: 'Custom race' }), races);
    expect(rows[0]).toMatchObject({ base: 16, racial: null, score: null, cap: null, overCap: false });
  });
});

describe('Studio progression overview', () => {
  it('marks missing progression as needing review and does not calculate available slots', () => {
    expect(getStudioProgression(sheet(), classes)).toMatchObject({
      totalLevel: 1, recordedLevels: 0, status: 'review', unspentSlots: null,
    });
    expect(rules.generateAbilitySlots).not.toHaveBeenCalled();
  });

  it('preserves legacy reconciliation requirements even when a history exists', () => {
    const original = sheet({ abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }], [], true) });
    expect(getStudioProgression(original, classes)).toMatchObject({ status: 'review', unspentSlots: null });
    expect(rules.generateAbilitySlots).not.toHaveBeenCalled();
  });

  it('rejects incomplete histories rather than estimating new slots', () => {
    const original = sheet({
      classes: [{ name: 'Warrior', level: 2 }],
      abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }]),
    });
    expect(getStudioProgression(original, classes)).toMatchObject({ totalLevel: 2, recordedLevels: 1, unspentSlots: null });
  });

  it('uses generated slots and authoritative ledger slot IDs, not legacy names', () => {
    const original = sheet({
      technicks: ['Power Attack', 'Manual entry'], talents: ['Old talent'],
      abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }], [{ slotId: 'slot-a' }]),
    });
    expect(getStudioProgression(original, classes)).toMatchObject({
      totalLevel: 1, recordedLevels: 1, ledgerEntries: 1, totalSlots: 2, unspentSlots: 1, status: 'recorded',
    });
    expect(rules.generateAbilitySlots).toHaveBeenCalledWith(original.abilityProgression!.levelHistory);
  });

  it('supports authoritative multiclass histories', () => {
    const original = sheet({
      classes: [{ name: 'Warrior', level: 1 }, { name: 'Rogue', level: 1 }],
      abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }, { classId: 'rogue', classLevel: 1 }]),
    });
    expect(getStudioProgression(original, classes)).toMatchObject({ totalLevel: 2, recordedLevels: 2, unspentSlots: 2, status: 'recorded' });
  });

  it('rejects a recorded class distribution that does not match the sheet', () => {
    const original = sheet({ abilityProgression: ledger([{ classId: 'rogue', classLevel: 1 }]) });
    expect(getStudioProgression(original, classes)).toMatchObject({
      status: 'review', reason: 'Recorded class levels do not match the character sheet.', unspentSlots: null,
    });
  });

  it('defers to the existing level-history validator', () => {
    const original = sheet({ abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }]) });
    rules.validateLevelHistory.mockReturnValue(['Invalid level order']);
    expect(getStudioProgression(original, classes).reason).toContain('Invalid level order');
    expect(rules.generateAbilitySlots).not.toHaveBeenCalled();
  });

  it('defers to the existing acquisition-slot validator', () => {
    const original = sheet({ abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }], [{ slotId: 'invalid' }]) });
    rules.validateAcquisitionSlots.mockReturnValue(['Unknown slot']);
    expect(getStudioProgression(original, classes)).toMatchObject({ status: 'review', unspentSlots: null });
    expect(getStudioProgression(original, classes).reason).toContain('Unknown slot');
  });

  it('surfaces validation errors without crashing the Studio', () => {
    const original = sheet({ abilityProgression: ledger([{ classId: 'warrior', classLevel: 1 }]) });
    rules.generateAbilitySlots.mockImplementation(() => { throw new Error('Invalid history'); });
    expect(getStudioProgression(original, classes)).toMatchObject({ status: 'review', reason: 'Invalid history', unspentSlots: null });
  });
});
