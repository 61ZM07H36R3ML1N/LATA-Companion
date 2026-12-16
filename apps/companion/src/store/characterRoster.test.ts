// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSheet } from '../types';
import { getDefaultCharacter, useCharacterStore } from './useCharacterStore';

const STORAGE_KEY = 'last-arc-character-storage';
const store = () => useCharacterStore.getState();
const character = (id: string, name: string): CharacterSheet => ({
  ...getDefaultCharacter(), id, name,
});

function resetStore() {
  useCharacterStore.setState(useCharacterStore.getInitialState(), true);
  localStorage.removeItem(STORAGE_KEY);
}

async function loadSave(state: object) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: 0 }));
  await useCharacterStore.persist.rehydrate();
}

beforeEach(async () => {
  resetStore();
  await useCharacterStore.persist.rehydrate();
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetStore();
  await useCharacterStore.persist.rehydrate();
});

describe('Character roster', () => {
  it('starts empty without turning the Kress fixture into a playable character', () => {
    expect(store().getCharacterCount()).toBe(0);
    expect(store().hasCharacter).toBe(false);
    expect(store().roster.activeCharacterId).toBeNull();
  });

  it('creates characters and resolves ID collisions without overwriting', () => {
    const first = store().createCharacter(character('shared', 'Aldric'));
    const second = store().createCharacter(character('shared', 'Lyra'));
    expect(first).toBe('shared');
    expect(second).not.toBe(first);
    expect(store().getCharacterCount()).toBe(2);
    expect(store().roster.characters[first].sheet.name).toBe('Aldric');
    expect(store().sheet.name).toBe('Lyra');
  });

  it('keeps resources, notes, and progression isolated when switching', () => {
    const a = store().createCharacter(character('a', 'Aldric'));
    store().updateHp(-7);
    store().updateMp(-2);
    store().setBreakStep(2);
    store().useHeroPoint();
    store().updateNotes('Only Aldric knows this.');
    const edited = { ...store().sheet, technicks: [...store().sheet.technicks, 'Custom choice'] };
    store().updateCharacter(edited);
    const b = store().createCharacter(character('b', 'Lyra'));
    expect(store().sheet.currentHp).toBe(32);
    expect(store().sheet.technicks).not.toContain('Custom choice');
    store().selectCharacter(a);
    expect(store().sheet.currentHp).toBe(25);
    expect(store().sheet.currentMp).toBe(4);
    expect(store().sheet.breakStep).toBe(2);
    expect(store().sheet.heroPoints).toBe(0);
    expect(store().sheet.notes).toBe('Only Aldric knows this.');
    expect(store().sheet.technicks).toContain('Custom choice');
    expect(store().roster.characters[b].sheet.currentHp).toBe(32);
    expect(store().roster.characters[a].sheet).toBe(store().sheet);
  });

  it('edits the active character without adding a duplicate', () => {
    store().createCharacter(character('a', 'Aldric'));
    store().updateCharacter({ ...store().sheet, name: 'Aldric II', gold: 123 });
    expect(store().getCharacterCount()).toBe(1);
    expect(store().roster.characters.a.sheet.name).toBe('Aldric II');
    expect(store().sheet.gold).toBe(123);
  });

  it('rejects a stale edit after switching to a different character', () => {
    store().createCharacter(character('a', 'Aldric'));
    const stale = store().sheet;
    store().createCharacter(character('b', 'Lyra'));
    expect(() => store().updateCharacter(stale)).toThrow('Character changed');
    expect(store().sheet.id).toBe('b');
    expect(store().roster.characters.a.sheet).toBe(stale);
  });

  it('imports a colliding ID as a separate character', () => {
    store().createCharacter(character('a', 'Original'));
    const id = store().importCharacter(character('a', 'Imported'));
    expect(id).not.toBe('a');
    expect(store().roster.characters.a.sheet.name).toBe('Original');
    expect(store().sheet.id).toBe(id);
  });

  it('preserves legacy upsert behavior for existing ID-based callers', () => {
    store().importSheet(character('a', 'First'));
    store().importSheet(character('a', 'Edited'));
    expect(store().getCharacterCount()).toBe(1);
    expect(store().sheet.name).toBe('Edited');
    store().importSheet(character('b', 'Second'));
    expect(store().getCharacterCount()).toBe(2);
  });

  it('duplicates a character with independent nested state and a new ID', () => {
    const first = store().createCharacter(character('a', 'Aldric'));
    const original = store().sheet;
    const duplicate = store().duplicateCharacter(first);
    expect(duplicate).not.toBe(first);
    expect(store().sheet.name).toBe('Aldric (Copy)');
    expect(store().sheet.baseAttributes).not.toBe(original.baseAttributes);
    expect(store().sheet.abilityProgression).not.toBe(original.abilityProgression);
    store().updateCharacter({ ...store().sheet, baseAttributes: { ...store().sheet.baseAttributes, str: 8 } });
    expect(store().roster.characters[first].sheet.baseAttributes.str).toBe(16);
    expect(store().advancementUndo).toBeNull();
  });

  it('deletes an inactive character without changing the selected character', () => {
    store().createCharacter(character('a', 'Aldric'));
    store().createCharacter(character('b', 'Lyra'));
    store().deleteCharacter('a');
    expect(store().getCharacterCount()).toBe(1);
    expect(store().sheet.id).toBe('b');
  });

  it('selects a remaining character when resetting the active one, then returns to empty', () => {
    store().createCharacter(character('a', 'Aldric'));
    store().createCharacter(character('b', 'Lyra'));
    expect(() => store().resetCharacter('a')).toThrow('Character changed');
    store().resetCharacter('b');
    expect(store().sheet.id).toBe('a');
    store().deleteCharacter('a');
    expect(store().hasCharacter).toBe(false);
    expect(store().getCharacterCount()).toBe(0);
    expect(store().roster.activeCharacterId).toBeNull();
  });

  it('rehydrates the roster, active selection, and global Atlas preference', async () => {
    store().createCharacter(character('a', 'Aldric'));
    store().updateHp(-5);
    store().createCharacter(character('b', 'Lyra'));
    store().setAtlasEnabled(true);
    const saved = localStorage.getItem(STORAGE_KEY)!;
    resetStore();
    localStorage.setItem(STORAGE_KEY, saved);
    await useCharacterStore.persist.rehydrate();
    expect(store().getCharacterCount()).toBe(2);
    expect(store().sheet.id).toBe('b');
    expect(store().atlasEnabled).toBe(true);
    store().selectCharacter('a');
    expect(store().sheet.currentHp).toBe(27);
  });

  it('migrates legacy character data while preserving the original ID', async () => {
    const legacy = { ...character('legacy-1', 'Returning player'), notes: 'Keep my notes', currentHp: 9 };
    await loadSave({ sheet: legacy, hasCharacter: true, atlasEnabled: true });
    expect(store().getCharacterCount()).toBe(1);
    expect(store().sheet.id).toBe('legacy-1');
    expect(store().sheet.notes).toBe('Keep my notes');
    expect(store().sheet.currentHp).toBe(9);
    expect(store().atlasEnabled).toBe(true);
    store().updateNotes('Updated after migration');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.state.roster.characters['legacy-1'].sheet.notes).toBe('Updated after migration');
  });

  it('does not migrate a legacy fixture marked as not playable', async () => {
    await loadSave({ sheet: getDefaultCharacter(), hasCharacter: false });
    expect(store().getCharacterCount()).toBe(0);
    expect(store().hasCharacter).toBe(false);
  });

  it('retains valid legacy advancement snapshots per character across switches', async () => {
    const before = character('a', 'Aldric');
    const after = { ...before, classes: [{ name: 'Warrior', level: 2 }] };
    await loadSave({ sheet: after, hasCharacter: true, advancementUndo: before, advancementAfter: after });
    store().createCharacter(character('b', 'Lyra'));
    expect(store().advancementUndo).toBeNull();
    store().selectCharacter('a');
    expect(store().advancementUndo?.classes[0].level).toBe(1);
    store().backstepCharacter('a', 2);
    expect(store().sheet.classes[0].level).toBe(1);
    expect(store().roster.characters.b.sheet.classes[0].level).toBe(1);
  });

  it('blocks normal writes when a saved roster has an unsupported schema', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await loadSave({ roster: { schemaVersion: 999, activeCharacterId: null, characters: {} } });
    const saved = localStorage.getItem(STORAGE_KEY);
    expect(() => store().createCharacter(character('a', 'Aldric'))).toThrow('could not be loaded');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(saved);
    expect(log).toHaveBeenCalled();
  });
});
