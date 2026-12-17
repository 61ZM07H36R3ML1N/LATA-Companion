import type { RollEvent } from '@lata/dice';
import type { CharacterSheet } from '../types';

export const MAX_SESSION_ROLLS = 10;
export const INITIATIVE_DICE = [3, 4, 6, 8, 10, 12] as const;
export type InitiativeDie = (typeof INITIATIVE_DICE)[number];

interface InitiativeClass {
  name: string;
  initiativeDie: string;
}

export function parseInitiativeDie(text: string): InitiativeDie | null {
  const match = /^1?d(3|4|6|8|10|12)$/i.exec(text.trim());
  if (!match) return null;
  const sides = Number(match[1]);
  return INITIATIVE_DICE.find((die) => die === sides) ?? null;
}

/** Corebook v0.4: multiclass initiative uses the highest class die. */
export function getClassInitiativeDie(
  levels: CharacterSheet['classes'],
  catalogue: readonly InitiativeClass[],
): InitiativeDie | null {
  if (!levels.length) return null;
  let highest: InitiativeDie | null = null;
  for (const level of levels) {
    if (!Number.isSafeInteger(level.level) || level.level < 1) return null;
    const definition = catalogue.find((entry) =>
      entry.name.trim().toLowerCase() === level.name.trim().toLowerCase());
    if (!definition || typeof definition.initiativeDie !== 'string') return null;
    const die = parseInitiativeDie(definition.initiativeDie);
    if (die === null) return null;
    if (highest === null || die > highest) highest = die;
  }
  return highest;
}

/** A legacy name records the ability but not necessarily how many times it was taken. */
export function hasImprovedInitiative(technicks: readonly string[]): boolean {
  return technicks.some((name) => /^improved initiative(?:\b|$)/i.test(name.trim()));
}

export function initiativeRollLabel(die: InitiativeDie): string {
  return 'Initiative (d' + die + ')';
}

export function isInitiativeRoll(event: RollEvent): boolean {
  return /^Initiative \(d(?:3|4|6|8|10|12)\)$/.test(event.label);
}

export function appendSessionRoll(history: readonly RollEvent[], event: RollEvent): RollEvent[] {
  return [event, ...history.slice(0, MAX_SESSION_ROLLS - 1)];
}
