// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CharacterSheet } from '../../types';
import JsonSyncModal from './JsonSyncModal';

const mocks = vi.hoisted(() => {
  const makeSheet = (id = 'existing', name = 'Kress'): CharacterSheet => ({
    id, name, race: 'Human', ethos: 'Neutral', zodiacSign: 'Aries',
    classes: [{ name: 'Warrior', level: 1 }],
    baseAttributes: { str: 16, vit: 14, agi: 12, int: 10, mnd: 10, chr: 8 },
    currentHp: 32, tempHp: 0, currentMp: 6, tempMp: 0,
    breakStep: 0, heroPoints: 1, gold: 10, notes: '',
    trainedSkills: [], focusedSkills: [], technicks: [], talents: [],
    equipped: {}, inventory: [],
  });

  return {
    makeSheet, sheet: makeSheet(), hasCharacter: true,
    importCharacter: vi.fn(), importSheet: vi.fn(),
    getPortrait: vi.fn(), putPortrait: vi.fn(), removePortrait: vi.fn(),
    notifyPortraitUpdated: vi.fn(),
    exportToFoundryActor: vi.fn(), importFromFoundryActor: vi.fn(),
  };
});

vi.mock('../../store/useCharacterStore', () => ({
  getDefaultCharacter: () => mocks.makeSheet('char-1', 'Kress'),
  useCharacterStore: () => ({
    sheet: mocks.sheet,
    hasCharacter: mocks.hasCharacter,
    importCharacter: mocks.importCharacter,
    importSheet: mocks.importSheet,
  }),
}));

vi.mock('../../engine/portraitStorage', () => ({
  getPortrait: mocks.getPortrait,
  putPortrait: mocks.putPortrait,
  removePortrait: mocks.removePortrait,
  notifyPortraitUpdated: mocks.notifyPortraitUpdated,
}));

vi.mock('../../engine/foundryAdapter', () => ({
  exportToFoundryActor: mocks.exportToFoundryActor,
  importFromFoundryActor: mocks.importFromFoundryActor,
}));

const PORTRAIT = 'data:image/png;base64,AAAA';
const open = () => {
  const onClose = vi.fn();
  const result = render(<JsonSyncModal isOpen onClose={onClose} />);
  return { ...result, onClose };
};

const submit = (payload: unknown) => {
  fireEvent.change(screen.getByLabelText('Character import JSON'), {
    target: { value: JSON.stringify(payload) },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Import to Roster' }));
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.sheet = mocks.makeSheet();
  mocks.hasCharacter = true;
  mocks.importCharacter.mockReturnValue('assigned-id');
  mocks.getPortrait.mockResolvedValue(null);
  mocks.putPortrait.mockResolvedValue(undefined);
  mocks.removePortrait.mockResolvedValue(undefined);
  mocks.exportToFoundryActor.mockImplementation((sheet: CharacterSheet) => ({
    name: sheet.name, system: {},
  }));
  mocks.importFromFoundryActor.mockImplementation((actor, base: CharacterSheet) => ({
    ...base, name: actor.name,
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('JsonSyncModal roster imports', () => {
  it('uses the store-assigned ID for a colliding native portrait backup', async () => {
    const { onClose } = open();
    const character = mocks.makeSheet('existing', 'Lyra');
    submit({ ...character, portraitDataUrl: PORTRAIT });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mocks.importCharacter).toHaveBeenCalledExactlyOnceWith(character);
    expect(mocks.putPortrait).toHaveBeenCalledExactlyOnceWith('assigned-id', PORTRAIT);
    expect(mocks.putPortrait).not.toHaveBeenCalledWith('existing', expect.anything());
    expect(mocks.notifyPortraitUpdated).toHaveBeenCalledExactlyOnceWith('assigned-id');
    expect(mocks.removePortrait).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(mocks.importCharacter.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.putPortrait.mock.invocationCallOrder[0],
    );
  });

  it('clears only the newly assigned portrait ID when a backup has no image', async () => {
    const { onClose } = open();
    submit(mocks.makeSheet('existing', 'Lyra'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mocks.removePortrait).toHaveBeenCalledExactlyOnceWith('assigned-id');
    expect(mocks.removePortrait).not.toHaveBeenCalledWith('existing');
    expect(mocks.putPortrait).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
  });

  it('accepts the first import without displaying the internal sample sheet', async () => {
    mocks.hasCharacter = false;
    const { onClose } = open();
    expect(screen.queryByLabelText('Character export JSON')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument();
    expect(mocks.getPortrait).not.toHaveBeenCalled();
    submit(mocks.makeSheet('first', 'Aldric'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mocks.importCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'first', name: 'Aldric' }),
    );
  });

  it('rejects malformed sheets before writing character or portrait data', async () => {
    const { onClose } = open();
    submit({ ...mocks.makeSheet(), classes: [], portraitDataUrl: PORTRAIT });

    expect(await screen.findByRole('alert')).toHaveTextContent(/classes must contain valid/i);
    expect(mocks.importCharacter).not.toHaveBeenCalled();
    expect(mocks.putPortrait).not.toHaveBeenCalled();
    expect(mocks.removePortrait).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('rejects non-image portrait data before importing the character', async () => {
    const { onClose } = open();
    submit({ ...mocks.makeSheet(), portraitDataUrl: 'https://example.com/portrait.png' });

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid portrait backup/i);
    expect(mocks.importCharacter).not.toHaveBeenCalled();
    expect(mocks.putPortrait).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not modify portrait storage if the store rejects an import', async () => {
    mocks.importCharacter.mockImplementationOnce(() => { throw new Error('Storage blocked.'); });
    const { onClose } = open();
    submit({ ...mocks.makeSheet(), portraitDataUrl: PORTRAIT });

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage blocked.');
    expect(mocks.putPortrait).not.toHaveBeenCalled();
    expect(mocks.removePortrait).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reports a successful character import with a portrait warning and prevents duplicates', async () => {
    mocks.putPortrait.mockRejectedValueOnce(new Error('IndexedDB unavailable'));
    const { onClose } = open();
    submit({ ...mocks.makeSheet('existing', 'Lyra'), portraitDataUrl: PORTRAIT });

    expect(await screen.findByText(/Lyra was added to your roster/i)).toBeInTheDocument();
    expect(mocks.importCharacter).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Import to Roster' })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('imports Foundry actors using an independent fallback instead of the active sheet', async () => {
    mocks.sheet = {
      ...mocks.makeSheet(), notes: 'Private campaign notes', gold: 500,
      technicks: ['Power Attack'], talents: ['Provoke'],
    };
    const { onClose } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Foundry VTT Actor' }));
    const actor = { name: 'Lyra', system: {} };
    submit(actor);

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mocks.importFromFoundryActor).toHaveBeenCalledWith(
      actor,
      expect.objectContaining({
        name: 'Lyra', notes: '', gold: 0, technicks: [], talents: [], equipped: {}, inventory: [],
      }),
    );
    const base = mocks.importFromFoundryActor.mock.calls[0][1] as CharacterSheet;
    expect(base.id).not.toBe(mocks.sheet.id);
    expect(base.abilityProgression).toBeUndefined();
    expect(mocks.importCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Lyra', notes: '' }),
    );
    expect(mocks.importSheet).not.toHaveBeenCalled();
  });
});

describe('JsonSyncModal native export', () => {
  it('waits for the selected portrait and includes it in the backup', async () => {
    mocks.getPortrait.mockResolvedValueOnce(PORTRAIT);
    open();

    await waitFor(() => {
      const exported = JSON.parse(
        (screen.getByLabelText('Character export JSON') as HTMLTextAreaElement).value,
      );
      expect(exported).toMatchObject({ id: 'existing', portraitDataUrl: PORTRAIT });
    });
    expect(screen.getByRole('button', { name: 'Copy JSON' })).toBeEnabled();
  });

  it('allows a sheet-only backup if portrait storage cannot be read', async () => {
    mocks.getPortrait.mockRejectedValueOnce(new Error('IndexedDB unavailable'));
    open();

    expect(await screen.findByText(/JSON export will contain the sheet only/i)).toBeInTheDocument();
    const exported = JSON.parse(
      (screen.getByLabelText('Character export JSON') as HTMLTextAreaElement).value,
    );
    expect(exported.id).toBe('existing');
    expect(exported).not.toHaveProperty('portraitDataUrl');
    expect(screen.getByRole('button', { name: 'Copy JSON' })).toBeEnabled();
  });
});
