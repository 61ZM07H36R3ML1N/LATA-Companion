// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getDefaultCharacter, useCharacterStore } from '../store/useCharacterStore';
import EquipagePage from './EquipagePage';

const store = () => useCharacterStore.getState();
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const findItem = (name: string) => {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search equipment' }), { target: { value: name } });
  click('View ' + name);
};

const addHero = (id = 'hero', gold = 100) => store().createCharacter({
  ...getDefaultCharacter(), id, name: id === 'hero' ? 'Kress' : 'Lyra',
  equipped: {}, inventory: [], gold,
});

async function resetStore() {
  useCharacterStore.setState(useCharacterStore.getInitialState(), true);
  localStorage.removeItem('last-arc-character-storage');
  await useCharacterStore.persist.rehydrate();
}

beforeEach(resetStore);
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await resetStore();
});

describe('Equipage page', () => {
  it('does not expose the internal character fixture as a wallet', () => {
    render(<EquipagePage />);
    expect(screen.getByText(/Select or create a character/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Merchant' })).not.toBeInTheDocument();
  });

  it('buys a common weapon and uses the real roster store to equip and unequip it', () => {
    addHero();
    render(<EquipagePage />);
    click('Merchant');
    findItem('Stone Hatchet');
    click('Buy Stone Hatchet');
    expect(store().sheet.gold).toBe(50);
    expect(store().sheet.inventory).toHaveLength(1);
    click('Inventory & loadout');
    click('Equip Stone Hatchet in Main hand');
    expect(store().sheet.inventory).toHaveLength(0);
    expect(store().sheet.equipped.mainHand?.id).toBe('stone_hatchet');
    click('Unequip Main hand');
    expect(store().sheet.inventory).toHaveLength(1);
    expect(store().sheet.equipped.mainHand).toBeUndefined();
    expect(store().roster.characters[store().sheet.id].sheet.gold).toBe(50);
  });

  it('rejects unaffordable gear', () => {
    addHero('hero', 49);
    render(<EquipagePage />);
    click('Merchant');
    findItem('Stone Hatchet');
    expect(screen.getByRole('button', { name: 'Buy Stone Hatchet' })).toBeDisabled();
    expect(screen.getByText('Not enough gold.')).toBeInTheDocument();
    expect(store().sheet.inventory).toHaveLength(0);
  });

  it('requires stock confirmation before purchasing a rare mask', () => {
    addHero('hero', 1000);
    render(<EquipagePage />);
    click('Merchant');
    findItem('Gilded Volto');
    expect(screen.getByRole('button', { name: 'Buy Gilded Volto' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'GM confirmed this item is in stock' }));
    click('Buy Gilded Volto');
    expect(store().sheet.gold).toBe(0);
    expect(store().sheet.inventory[0].id).toBe('gilded_volto');
  });

  it('records awarded loot without charging the character', () => {
    addHero('hero', 0);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<EquipagePage />);
    click('Merchant');
    findItem('Stone Hatchet');
    click('Record loot Stone Hatchet');
    expect(store().sheet.gold).toBe(0);
    expect(store().sheet.inventory[0].id).toBe('stone_hatchet');
  });

  it('cancels a discard without losing equipment', () => {
    addHero();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<EquipagePage />);
    click('Merchant');
    findItem('Stone Hatchet');
    click('Buy Stone Hatchet');
    click('Inventory & loadout');
    click('Discard Stone Hatchet');
    expect(store().sheet.inventory).toHaveLength(1);
  });

  it('maintains independent wallets and inventories across roster selections', () => {
    const first = addHero();
    const second = addHero('other', 200);
    store().selectCharacter(first);
    render(<EquipagePage />);
    click('Merchant');
    findItem('Stone Hatchet');
    click('Buy Stone Hatchet');
    act(() => store().selectCharacter(second));
    expect(store().sheet.gold).toBe(200);
    expect(screen.getByText('Your inventory is empty.')).toBeInTheDocument();
    act(() => store().selectCharacter(first));
    expect(store().sheet.gold).toBe(50);
    expect(screen.getByRole('button', { name: 'Equip Stone Hatchet in Main hand' })).toBeInTheDocument();
  });

  it('filters by category and handles no matching catalogue items', () => {
    addHero();
    render(<EquipagePage />);
    click('Merchant');
    fireEvent.change(screen.getByRole('combobox', { name: 'Equipment type' }), { target: { value: 'shield' } });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Stone Hatchet' } });
    expect(screen.getByText('No matching equipment.')).toBeInTheDocument();
  });

  it('persists purchased items through store rehydration', async () => {
    const id = addHero();
    render(<EquipagePage />);
    click('Merchant');
    findItem('Stone Hatchet');
    click('Buy Stone Hatchet');
    cleanup();
    const saved = localStorage.getItem('last-arc-character-storage');
    expect(saved).not.toBeNull();
    useCharacterStore.setState(useCharacterStore.getInitialState(), true);
    localStorage.setItem('last-arc-character-storage', saved!);
    await useCharacterStore.persist.rehydrate();
    expect(store().sheet.id).toBe(id);
    expect(store().sheet.gold).toBe(50);
    expect(store().sheet.inventory[0].id).toBe('stone_hatchet');
  });
});
