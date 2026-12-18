// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { getDefaultCharacter, useCharacterStore } from '../../store/useCharacterStore';
import { EQUIPMENT_CATALOG } from '../../data/equipmentCatalog';
import GearManager from './GearManager';

vi.mock('../combat/ClassCombatHelper', () => ({ default: () => null }));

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

describe('Adventure combat-only gear', () => {
  it('shows the existing readied loadout and damage actions instead of catalogue setup dropdowns', () => {
    const hatchet = EQUIPMENT_CATALOG.find((entry) => entry.key === 'weapon:stone_hatchet')!;
    useCharacterStore.getState().createCharacter({
      ...getDefaultCharacter(), id: 'owned-combat-gear',
      equipped: { mainHand: { ...hatchet.item } }, inventory: [],
    });
    render(<GearManager combatOnly onPublishRoll={vi.fn()} onCombatResult={vi.fn()} />);
    const loadout = screen.getByRole('region', { name: 'Readied loadout' });
    expect(within(loadout).getByText('Stone Hatchet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Roll Damage' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Main Hand Weapon' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Off-Hand / Shield' })).not.toBeInTheDocument();
  });

  it('does not expose catalogue grants when the character has no readied weapon', () => {
    useCharacterStore.getState().createCharacter({
      ...getDefaultCharacter(), id: 'unarmed-combat-gear',
      equipped: {}, inventory: [],
    });
    render(<GearManager combatOnly onPublishRoll={vi.fn()} onCombatResult={vi.fn()} />);
    expect(screen.getByText(/No main weapon equipped/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Main Hand Weapon' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Off-Hand / Shield' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Roll Damage' })).not.toBeInTheDocument();
  });
});
