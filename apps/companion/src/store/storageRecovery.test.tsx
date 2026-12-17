// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { getDefaultCharacter, useCharacterStore } from './useCharacterStore';
import {
  CHARACTER_STORAGE_KEY,
  createCharacterStorage,
  getStorageHealth,
  subscribeStorageHealth,
  validateStorageEnvelope,
} from './storageHealth';
import StorageRecoveryPage from '../components/shared/StorageRecoveryPage';
import { downloadRecoveryFile } from '../engine/rosterRecovery';

vi.mock('../engine/rosterRecovery', async (importOriginal) => ({
  ...await importOriginal<typeof import('../engine/rosterRecovery')>(),
  downloadRecoveryFile: vi.fn(),
}));

const store = () => useCharacterStore.getState();
const sheet = () => ({ ...getDefaultCharacter(), id: 'hero-1', name: 'Aldric' });
const envelope = (state: object, version = 0) => JSON.stringify({ state, version });

async function load(raw: string) {
  localStorage.setItem(CHARACTER_STORAGE_KEY, raw);
  await useCharacterStore.persist.rehydrate();
}

async function reset() {
  vi.restoreAllMocks();
  useCharacterStore.setState(useCharacterStore.getInitialState(), true);
  localStorage.removeItem(CHARACTER_STORAGE_KEY);
  await useCharacterStore.persist.rehydrate();
  vi.spyOn(console, 'error').mockImplementation(() => {});
}

function RecoveryHarness() {
  const health = useSyncExternalStore(subscribeStorageHealth, getStorageHealth, getStorageHealth);
  return health.kind === 'ready' ? <p>Roster ready</p> : <StorageRecoveryPage health={health} />;
}

beforeEach(async () => {
  vi.clearAllMocks();
  await reset();
});
afterEach(async () => {
  cleanup();
  await reset();
  vi.restoreAllMocks();
});

describe('Save envelope validation', () => {
  it('accepts the previous Zustand envelope and unversioned legacy saves', () => {
    expect(() => validateStorageEnvelope(envelope({ sheet: sheet() }))).not.toThrow();
    expect(() => validateStorageEnvelope(JSON.stringify({ state: { sheet: sheet() } }))).not.toThrow();
  });

  it.each(['', '{', 'null', '[]', '{}', '{"state":null}', '{"state":[]}', '{"state":{},"version":99}'])(
    'rejects invalid envelopes without treating them as absent: %s',
    (raw) => expect(() => validateStorageEnvelope(raw)).toThrow(),
  );

  it('does not fall back to memory if browser storage is inaccessible', () => {
    const adapter = createCharacterStorage(() => { throw new Error('Storage denied'); });
    expect(() => adapter.getItem(CHARACTER_STORAGE_KEY)).toThrow('Storage denied');
  });
});

describe('Roster migration and recovery', () => {
  it('preserves a pre-flag save even when it resembles the default fixture', async () => {
    const old = { ...getDefaultCharacter(), currentHp: 12, notes: 'A returning player' };
    await load(envelope({ sheet: old }));
    expect(getStorageHealth().kind).toBe('ready');
    expect(store().getCharacterCount()).toBe(1);
    expect(store().sheet.id).toBe(old.id);
    expect(store().sheet.currentHp).toBe(12);
    expect(store().sheet.notes).toBe('A returning player');
  });

  it('honors an explicitly nonplayable legacy fixture', async () => {
    await load(envelope({ sheet: getDefaultCharacter(), hasCharacter: false }));
    expect(getStorageHealth().kind).toBe('ready');
    expect(store().getCharacterCount()).toBe(0);
  });

  it.each([
    '{',
    envelope({}),
    envelope({ sheet: sheet() }, 99),
    envelope({ sheet: { ...sheet(), classes: [] }, hasCharacter: true }),
    envelope({ roster: { schemaVersion: 99, activeCharacterId: null, characters: {} } }),
    envelope({ roster: { schemaVersion: 1, activeCharacterId: 'hero-1', characters: {} } }),
  ])('protects unreadable saves from normal writes and allows exact recovery export: %s', async (raw) => {
    await load(raw);
    expect(getStorageHealth().kind).toBe('read-error');
    expect(() => store().createCharacter(sheet())).toThrow('could not be loaded');
    expect(localStorage.getItem(CHARACTER_STORAGE_KEY)).toBe(raw);
    render(<RecoveryHarness />);
    expect(screen.getByRole('heading', { name: 'Saved characters could not be loaded' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download existing saved data' }));
    expect(downloadRecoveryFile).toHaveBeenCalledWith(raw, 'saved');
    expect(localStorage.getItem(CHARACTER_STORAGE_KEY)).toBe(raw);
  });

  it('can retry a corrected save without clearing it automatically', async () => {
    await load('{');
    render(<RecoveryHarness />);
    const corrected = envelope({ sheet: sheet(), hasCharacter: true });
    localStorage.setItem(CHARACTER_STORAGE_KEY, corrected);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
    });
    expect(getStorageHealth().kind).toBe('ready');
    expect(screen.getByText('Roster ready')).toBeInTheDocument();
    expect(store().sheet.id).toBe('hero-1');
  });

  it('retains the last disk save and exposes newer memory state after a failed write', () => {
    store().createCharacter(sheet());
    const raw = localStorage.getItem(CHARACTER_STORAGE_KEY);
    render(<RecoveryHarness />);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('Storage quota reached', 'QuotaExceededError');
    });
    act(() => {
      expect(() => store().updateNotes('Latest unsaved notes')).toThrow('Storage quota reached');
    });
    expect(getStorageHealth().kind).toBe('write-error');
    expect(localStorage.getItem(CHARACTER_STORAGE_KEY)).toBe(raw);
    expect(() => store().updateNotes('Should be blocked')).toThrow('could not be written');
    expect(screen.getByRole('heading', { name: 'Character changes could not be saved' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download current recovery file' }));
    const [contents, suffix] = vi.mocked(downloadRecoveryFile).mock.calls[0];
    expect(suffix).toBe('current');
    const recovered = JSON.parse(contents);
    expect(recovered.state.roster.characters['hero-1'].sheet.notes).toBe('Latest unsaved notes');
    expect(screen.queryByRole('button', { name: 'Retry loading' })).not.toBeInTheDocument();
    expect(localStorage.getItem(CHARACTER_STORAGE_KEY)).toBe(raw);
  });
});
