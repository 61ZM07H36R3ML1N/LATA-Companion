import { describe, expect, it } from 'vitest';
import type { RollEvent } from '@lata/dice';
import {
  appendSessionRoll, getClassInitiativeDie, hasImprovedInitiative,
  initiativeRollLabel, isInitiativeRoll, MAX_SESSION_ROLLS, parseInitiativeDie,
} from './adventureSession';

const classes = [
  { name: 'Warrior', initiativeDie: 'd10' },
  { name: 'Rogue', initiativeDie: 'd4' },
  { name: 'Ranger', initiativeDie: 'd8' },
  { name: 'Mage', initiativeDie: 'd12' },
];
const event = (label: string, total = 1): RollEvent => ({
  label, category: 'standard', rolls: [total], modifier: 0,
  total, exploded: false, breakdown: [],
});

describe('Adventure initiative', () => {
  it.each([
    ['d3', 3], ['d4', 4], ['d6', 6], ['d8', 8], ['d10', 10], ['1D12', 12],
  ] as const)('parses supported die %s', (label, sides) => {
    expect(parseInitiativeDie(label)).toBe(sides);
  });

  it.each(['', 'd20', 'd2', 'd5', '2d6', 'd10+1'])('rejects unsupported class die %s', (label) => {
    expect(parseInitiativeDie(label)).toBeNull();
  });

  it('resolves the actual class catalogue rather than a hard-coded first class', () => {
    expect(getClassInitiativeDie([{ name: ' warrior ', level: 1 }], classes)).toBe(10);
  });

  it('uses the largest die regardless of multiclass order', () => {
    const levels = [{ name: 'Rogue', level: 2 }, { name: 'Ranger', level: 1 }, { name: 'Mage', level: 1 }];
    expect(getClassInitiativeDie(levels, classes)).toBe(12);
    expect(getClassInitiativeDie([...levels].reverse(), classes)).toBe(12);
  });

  it('requires manual choice when any class is unknown or invalid', () => {
    expect(getClassInitiativeDie([], classes)).toBeNull();
    expect(getClassInitiativeDie([{ name: 'Warrior', level: 0 }], classes)).toBeNull();
    expect(getClassInitiativeDie([{ name: 'Warrior', level: 1 }, { name: 'Unknown', level: 1 }], classes)).toBeNull();
    expect(getClassInitiativeDie([{ name: 'Custom', level: 1 }], [{ name: 'Custom', initiativeDie: 'd5' }])).toBeNull();
  });

  it('recognizes legacy Improved Initiative names without inventing repeatable counts', () => {
    expect(hasImprovedInitiative(['Improved Initiative'])).toBe(true);
    expect(hasImprovedInitiative(['improved initiative (2)'])).toBe(true);
    expect(hasImprovedInitiative(['Power Attack', 'Improved Charge'])).toBe(false);
  });

  it('labels distinct initiative results without classifying ordinary rolls as initiative', () => {
    expect(initiativeRollLabel(10)).toBe('Initiative (d10)');
    expect(isInitiativeRoll(event(initiativeRollLabel(3)))).toBe(true);
    expect(isInitiativeRoll(event('Athletics'))).toBe(false);
    expect(isInitiativeRoll(event('Initiative (d20)'))).toBe(false);
  });
});

describe('Shared session dice log', () => {
  it('preserves newest-first order without mutating earlier histories', () => {
    const previous = [event('Older roll')];
    const newest = event('New roll');
    expect(appendSessionRoll(previous, newest)).toEqual([newest, previous[0]]);
    expect(previous).toHaveLength(1);
  });

  it('retains exactly ten recent events while removing the oldest', () => {
    const previous = Array.from({ length: 10 }, (_, index) => event('Roll ' + index));
    const next = appendSessionRoll(previous, event('Newest'));
    expect(next).toHaveLength(MAX_SESSION_ROLLS);
    expect(next[0].label).toBe('Newest');
    expect(next[9].label).toBe('Roll 8');
    expect(previous[9].label).toBe('Roll 9');
  });
});
