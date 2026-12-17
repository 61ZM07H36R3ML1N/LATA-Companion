// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { CharacterSheet } from '../types';
import { getDefaultCharacter, useCharacterStore } from '../store/useCharacterStore';
import StudioPage from './StudioPage';

vi.mock('../components/character/CharacterPortrait', () => ({ default: () => null }));
vi.mock('../components/character/CharacterAdvancementControl', () => ({
  default: () => <button type="button">Existing level-up control</button>,
}));
vi.mock('../components/character/CharacterHistoryTab', () => ({
  default: () => <div>Existing progression history</div>,
}));
vi.mock('../components/talents/TalentsTab', () => ({
  default: () => <div>Existing ability selection workspace</div>,
}));

const store = () => useCharacterStore.getState();
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
function open() {
  const props = {
    onCreateCharacter: vi.fn(), onImportCharacter: vi.fn(),
    onEditCharacter: vi.fn(), onOpenRoster: vi.fn(),
  };
  return { ...render(<StudioPage {...props} />), ...props };
}
function add(id = 'hero', name = 'Kress', changes: Partial<CharacterSheet> = {}) {
  return store().createCharacter({ ...getDefaultCharacter(), id, name, ...changes });
}
async function resetStore() {
  useCharacterStore.setState(useCharacterStore.getInitialState(), true);
  localStorage.removeItem('last-arc-character-storage');
  await useCharacterStore.persist.rehydrate();
}
beforeEach(resetStore);
afterEach(async () => {
  cleanup();
  await resetStore();
});

describe('Character Studio', () => {
  it('offers first-character creation and import without showing the hidden default sheet', () => {
    const callbacks = open();
    expect(screen.getByRole('heading', { name: 'Create or import a character' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kress' })).not.toBeInTheDocument();
    click('Create character');
    click('Import character');
    click('Go to characters');
    expect(callbacks.onCreateCharacter).toHaveBeenCalledTimes(1);
    expect(callbacks.onImportCharacter).toHaveBeenCalledTimes(1);
    expect(callbacks.onOpenRoster).toHaveBeenCalledTimes(1);
    expect(store().getCharacterCount()).toBe(0);
  });

  it('opens the existing editor for the selected ID and allows a separate new character', () => {
    const id = add();
    const callbacks = open();
    expect(screen.getByRole('heading', { name: 'Kress' })).toBeInTheDocument();
    click('Edit character');
    click('New character');
    click('Characters');
    expect(callbacks.onEditCharacter).toHaveBeenCalledWith(id);
    expect(callbacks.onCreateCharacter).toHaveBeenCalledTimes(1);
    expect(callbacks.onOpenRoster).toHaveBeenCalledTimes(1);
  });

  it('delegates ability choices to the existing validated workspace', () => {
    add();
    open();
    expect(screen.queryByText('Existing ability selection workspace')).not.toBeInTheDocument();
    click('Manage abilities');
    expect(screen.getByText('Existing ability selection workspace')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abilities', pressed: true })).toBeInTheDocument();
  });

  it('delegates advancement and history to the existing controls', () => {
    add();
    open();
    click('Manage advancement');
    expect(screen.getByRole('button', { name: 'Existing level-up control' })).toBeInTheDocument();
    expect(screen.getByText('Existing progression history')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Progression', pressed: true })).toBeInTheDocument();
  });

  it('routes legacy characters to the existing ability reconciliation tools', () => {
    const original = getDefaultCharacter();
    add('hero', 'Kress', {
      abilityProgression: { ...original.abilityProgression!, needsReconciliation: true },
    });
    open();
    expect(screen.getByText('Progression history needs review')).toBeInTheDocument();
    click('Review abilities');
    expect(screen.getByText('Existing ability selection workspace')).toBeInTheDocument();
  });

  it('renders the attributable preview and skill training without changing base scores', () => {
    add('hero', 'Kress', {
      racialAttributeChoice: 'str', attributeIncreases: { str: 1 },
      trainedSkills: ['Athletics'], focusedSkills: ['Athletics'],
    });
    open();
    const strength = screen.getByText('Strength').closest('div')!;
    expect(within(strength).getByText('19')).toBeInTheDocument();
    expect(within(strength).getByText('Base 16')).toBeInTheDocument();
    expect(within(strength).getByText('Race +2')).toBeInTheDocument();
    expect(within(strength).getByText('Earned +1')).toBeInTheDocument();
    expect(screen.getAllByText('Athletics')).toHaveLength(2);
    expect(store().sheet.baseAttributes.str).toBe(16);
  });

  it('persists the roster-wide Atlas setting while preserving character abilities', async () => {
    add();
    const before = store().sheet;
    open();
    const atlas = screen.getByRole('checkbox', { name: 'Enable Last Arc Atlas DTR' });
    expect(atlas).not.toBeChecked();
    fireEvent.click(atlas);
    expect(store().atlasEnabled).toBe(true);
    expect(store().sheet).toEqual(before);
    cleanup();
    const saved = localStorage.getItem('last-arc-character-storage')!;
    useCharacterStore.setState(useCharacterStore.getInitialState(), true);
    localStorage.setItem('last-arc-character-storage', saved);
    await useCharacterStore.persist.rehydrate();
    expect(store().atlasEnabled).toBe(true);
    open();
    expect(screen.getByRole('checkbox', { name: 'Enable Last Arc Atlas DTR' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Enable Last Arc Atlas DTR' }));
    expect(store().sheet.technicks).toEqual(before.technicks);
    expect(store().sheet.talents).toEqual(before.talents);
  });

  it('resets local Studio navigation and opens the correct editor when the active character changes', () => {
    const first = add('hero', 'Kress');
    const second = add('other', 'Lyra');
    store().selectCharacter(first);
    const callbacks = open();
    click('Abilities');
    act(() => store().selectCharacter(second));
    expect(screen.getByRole('button', { name: 'Profile', pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lyra' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kress' })).not.toBeInTheDocument();
    click('Edit character');
    expect(callbacks.onEditCharacter).toHaveBeenCalledWith(second);
  });
});
