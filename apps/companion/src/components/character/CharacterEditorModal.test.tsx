// @vitest-environment jsdom

/**
 * Regression coverage for the reactive Character Editor and roster integration.
 * Rules/catalogs and store actions are mocked independently. The store's actual
 * persistence and non-destructive roster operations are tested in
 * src/store/characterRoster.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import type { CharacterSheet } from '../../types';
import CharacterEditorModal from './CharacterEditorModal';

const mocks = vi.hoisted(() => {
  const makeSheet = (): CharacterSheet => ({
    id: 'hero-1',
    name: 'Kress',
    race: 'Human',
    ethos: 'Neutral',
    zodiacSign: 'Aries',
    classes: [{ name: 'Warrior', level: 1 }],
    baseAttributes: { str: 16, vit: 14, agi: 12, int: 10, mnd: 10, chr: 8 },
    racialAttributeChoice: 'vit',
    attributeIncreases: {},
    currentHp: 32,
    tempHp: 0,
    currentMp: 6,
    tempMp: 0,
    breakStep: 0,
    heroPoints: 1,
    gold: 10,
    notes: '',
    trainedSkills: [],
    focusedSkills: [],
    technicks: [],
    talents: [],
    equipped: {},
    inventory: [],
  });

  return {
    makeSheet,
    sheet: makeSheet(),
    hasCharacter: true,
    // Lifecycle engine: constructs or validates a sheet.
    createCharacter: vi.fn(),
    editCharacter: vi.fn(),
    // Roster store: persists the result.
    storeCreateCharacter: vi.fn(),
    storeUpdateCharacter: vi.fn(),
    // Legacy action: must no longer be called by this component.
    importSheet: vi.fn(),
  };
});

vi.mock('../../store/useCharacterStore', () => ({
  useCharacterStore: () => ({
    sheet: mocks.sheet,
    hasCharacter: mocks.hasCharacter,
    createCharacter: mocks.storeCreateCharacter,
    updateCharacter: mocks.storeUpdateCharacter,
    importSheet: mocks.importSheet,
  }),
}));

// Portrait storage is unrelated to editor/roster behavior and may require IndexedDB.
vi.mock('./CharacterPortrait', () => ({
  default: () => null,
}));

vi.mock('../../data', () => ({
  RACES: [
    {
      id: 'human', name: 'Human', size: 'Medium', speed: 6,
      attributeAdjustments: { any: 2 }, attributeCaps: {}, traits: [],
    },
    {
      id: 'dwarf', name: 'Dwarf', size: 'Medium', speed: 4,
      attributeAdjustments: { vit: 2, mnd: 2, chr: -2 },
      attributeCaps: { vit: 16 }, traits: [],
    },
  ],
  ETHOS_LIST: ['Neutral'],
  SKILLS: [],
}));

vi.mock('../../data/zodiac', () => ({
  ZODIAC_LIST: ['Aries'],
  ZODIAC_SIGNS: { Aries: { symbol: '♈', celestial: 'Sirius', domain: 'Flame' } },
}));

vi.mock('../../engine/formulas', () => ({
  getModifier: (score: number) => Math.floor((score - 10) / 2),
}));

vi.mock('../../engine/characterLifecycle', () => ({
  BASE_CLASSES: [{
    id: 'warrior', name: 'Warrior', initiativeDie: 'd10',
    startingHp: 30, startingMp: 6, startingGold: 10,
    defenseBonuses: { reflex: 0, fortitude: 0, will: 0 },
    baseTrainedSkillsCount: 2, classSkills: [],
  }],
  editCharacter: mocks.editCharacter,
  createCharacter: mocks.createCharacter,
}));

type EditorProps = ComponentProps<typeof CharacterEditorModal>;

const open = (mode: EditorProps['mode'] = 'edit', required = false) => {
  const onClose = vi.fn();
  const result = render(
    <CharacterEditorModal isOpen onClose={onClose} mode={mode} required={required} />,
  );
  return { ...result, onClose };
};

const raceSelect = () => screen.getAllByRole('combobox').find((element) =>
  Array.from((element as HTMLSelectElement).options).some((option) => option.value === 'dwarf'),
) as HTMLSelectElement;

const nameInput = () => screen.getByPlaceholderText('e.g. Kress') as HTMLInputElement;

const attributeCard = (key: string) => {
  const input = document.getElementById(`base-${key}`);
  if (!input) throw new Error(`Missing base-${key} input`);
  const card = input.closest('div.p-2');
  if (!card) throw new Error(`Missing ${key} attribute card`);
  return card as HTMLElement;
};

const effectiveScore = (key: string) => {
  const card = attributeCard(key);
  const score = card.querySelector('.text-xl');
  if (!score) throw new Error(`Missing final score for ${key}`);
  return score.textContent;
};

const expectNoPersistence = () => {
  expect(mocks.storeCreateCharacter).not.toHaveBeenCalled();
  expect(mocks.storeUpdateCharacter).not.toHaveBeenCalled();
  expect(mocks.importSheet).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.sheet = mocks.makeSheet();
  mocks.hasCharacter = true;
  mocks.editCharacter.mockImplementation((sheet, changes) => ({ ...sheet, ...changes }));
  mocks.createCharacter.mockImplementation((options) => ({
    ...mocks.makeSheet(),
    id: options.id,
    name: options.name,
    race: options.race,
    ethos: options.ethos,
    zodiacSign: options.zodiacSign,
    classes: [{ name: 'Warrior', level: options.level }],
    baseAttributes: { ...options.baseAttributes },
    racialAttributeChoice: options.racialAttributeChoice,
    trainedSkills: [...options.trainedSkills],
  }));
  mocks.storeCreateCharacter.mockImplementation((sheet: CharacterSheet) => sheet.id);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CharacterEditorModal racial attribute regressions', () => {
  it('renders the correct create/edit heading', () => {
    const { unmount } = open('edit');
    expect(screen.getByRole('heading', { name: 'Edit Character' })).toBeInTheDocument();
    unmount();
    open('create');
    expect(screen.getByRole('heading', { name: 'Create New Character' })).toBeInTheDocument();
  });

  it('updates final attributes immediately on race change without altering base scores', () => {
    open();
    // Saved Human choice is VIT, so initial VIT = 14 + 2.
    expect(effectiveScore('vit')).toBe('16');
    fireEvent.change(raceSelect(), { target: { value: 'dwarf' } });
    expect(effectiveScore('vit')).toBe('16');
    expect(effectiveScore('mnd')).toBe('12');
    expect(effectiveScore('chr')).toBe('6');
    expect((document.getElementById('base-vit') as HTMLInputElement).value).toBe('14');
    expect((document.getElementById('base-chr') as HTMLInputElement).value).toBe('8');
  });

  it('restores a saved flexible racial choice and recalculates when it changes', () => {
    open();
    const flexible = screen.getAllByRole('combobox').find((element) =>
      Array.from((element as HTMLSelectElement).options).some((option) => option.value === 'vit'),
    ) as HTMLSelectElement;
    expect(flexible.value).toBe('vit');
    expect(effectiveScore('vit')).toBe('16');
    fireEvent.change(flexible, { target: { value: 'str' } });
    expect(effectiveScore('str')).toBe('18');
    expect(effectiveScore('vit')).toBe('14');
  });

  it('keeps base attributes editable in edit mode and updates the final score', () => {
    open();
    const input = document.getElementById('base-str') as HTMLInputElement;
    expect(input).toBeEnabled();
    fireEvent.change(input, { target: { value: '17' } });
    expect(input.value).toBe('17');
    expect(effectiveScore('str')).toBe('17');
  });

  it('shows an over-cap warning and prevents saving an invalid score', () => {
    const { onClose } = open();
    fireEvent.change(raceSelect(), { target: { value: 'dwarf' } });
    fireEvent.change(document.getElementById('base-vit')!, { target: { value: '16' } });
    expect(effectiveScore('vit')).toBe('18');
    expect(screen.getByRole('alert')).toHaveTextContent(/VIT 18 exceeds the Dwarf cap of 16/i);
    const save = screen.getByRole('button', { name: 'Save Changes' });
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(mocks.editCharacter).not.toHaveBeenCalled();
    expect(mocks.createCharacter).not.toHaveBeenCalled();
    expectNoPersistence();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('saves profile edits without changing class or level', () => {
    const { onClose } = open();
    fireEvent.change(raceSelect(), { target: { value: 'dwarf' } });
    fireEvent.change(document.getElementById('base-str')!, { target: { value: '15' } });
    const levelInput = screen.getAllByRole('spinbutton').find((node) => !node.id) as HTMLInputElement;
    expect(levelInput).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(mocks.editCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'hero-1' }),
      expect.objectContaining({
        race: 'Dwarf',
        baseAttributes: expect.objectContaining({ str: 15, vit: 14 }),
        racialAttributeChoice: 'vit',
      }),
    );
    const changes = mocks.editCharacter.mock.calls[0][1];
    expect(changes).not.toHaveProperty('level');
    expect(changes).not.toHaveProperty('classId');
    expect(mocks.storeUpdateCharacter).toHaveBeenCalledTimes(1);
    expect(mocks.storeUpdateCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'hero-1', classes: [{ name: 'Warrior', level: 1 }] }),
    );
    expect(mocks.storeUpdateCharacter).toHaveBeenCalledWith(mocks.editCharacter.mock.results[0].value);
    expect(mocks.storeCreateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('creates with raw attributes rather than baking in racial bonuses', () => {
    const { onClose } = open('create');
    expect(effectiveScore('str')).toBe('18'); // Human defaults to +2 STR.
    fireEvent.click(screen.getByRole('button', { name: 'Create Character' }));
    expect(mocks.createCharacter).toHaveBeenCalledWith(expect.objectContaining({
      race: 'Human',
      baseAttributes: { str: 16, vit: 14, agi: 12, int: 10, mnd: 10, chr: 8 },
      racialAttributeChoice: 'str',
    }));
    expect(mocks.storeCreateCharacter).toHaveBeenCalledTimes(1);
    expect(mocks.storeCreateCharacter).toHaveBeenCalledWith(mocks.createCharacter.mock.results[0].value);
    expect(mocks.editCharacter).not.toHaveBeenCalled();
    expect(mocks.storeUpdateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('CharacterEditorModal roster integration', () => {
  it('creates a separate character while another is active without a replacement prompt', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const previous = mocks.sheet;
    const { onClose } = open('create');
    expect(nameInput().value).toBe('');
    fireEvent.change(nameInput(), { target: { value: '  Lyra  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Character' }));

    expect(confirm).not.toHaveBeenCalled();
    expect(mocks.createCharacter).toHaveBeenCalledTimes(1);
    const result = mocks.createCharacter.mock.results[0].value as CharacterSheet;
    expect(result.id).toEqual(expect.any(String));
    expect(result.id).not.toBe(previous.id);
    expect(result.name).toBe('Lyra');
    expect(mocks.storeCreateCharacter).toHaveBeenCalledTimes(1);
    expect(mocks.storeCreateCharacter).toHaveBeenCalledWith(result);
    expect(mocks.storeUpdateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(previous).toEqual(mocks.makeSheet());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports required first-character creation with an empty roster', () => {
    mocks.hasCharacter = false;
    const { onClose } = open('create', true);
    expect(nameInput().value).toBe('');
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close editor' })).not.toBeInTheDocument();
    fireEvent.change(nameInput(), { target: { value: 'Aldric' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Character' }));
    expect(mocks.storeCreateCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Aldric' }),
    );
    expect(mocks.storeUpdateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('resets the edit draft when the active character changes', () => {
    const { rerender, onClose } = open('edit');
    expect(nameInput().value).toBe('Kress');
    fireEvent.change(nameInput(), { target: { value: 'Unsaved Kress draft' } });
    fireEvent.change(document.getElementById('base-str')!, { target: { value: '17' } });

    mocks.sheet = {
      ...mocks.makeSheet(),
      id: 'hero-2',
      name: 'Lyra',
      baseAttributes: { str: 12, vit: 14, agi: 12, int: 10, mnd: 10, chr: 8 },
    };
    rerender(<CharacterEditorModal isOpen onClose={onClose} mode="edit" />);

    expect(nameInput().value).toBe('Lyra');
    expect(document.getElementById('base-str')).toHaveValue(12);
    fireEvent.change(nameInput(), { target: { value: 'Lyra II' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(mocks.editCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'hero-2' }),
      expect.objectContaining({ name: 'Lyra II', baseAttributes: expect.objectContaining({ str: 12 }) }),
    );
    expect(mocks.storeUpdateCharacter).toHaveBeenCalledTimes(1);
    expect(mocks.storeUpdateCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'hero-2', name: 'Lyra II' }),
    );
    expect(mocks.storeCreateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('opens a clean creation draft when switching from edit to create', () => {
    const { rerender, onClose } = open('edit');
    fireEvent.change(nameInput(), { target: { value: 'Unsaved edit' } });
    fireEvent.change(document.getElementById('base-str')!, { target: { value: '17' } });
    rerender(<CharacterEditorModal isOpen onClose={onClose} mode="create" />);

    expect(nameInput().value).toBe('');
    expect(document.getElementById('base-str')).toHaveValue(16);
    expect(effectiveScore('str')).toBe('18');
    expectNoPersistence();
  });

  it('cancels a draft without calling the lifecycle engine or writing to the roster', () => {
    const { onClose } = open('create');
    fireEvent.change(nameInput(), { target: { value: 'Discard me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mocks.createCharacter).not.toHaveBeenCalled();
    expect(mocks.editCharacter).not.toHaveBeenCalled();
    expectNoPersistence();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the editor open if the lifecycle engine rejects the draft', () => {
    mocks.createCharacter.mockImplementationOnce(() => {
      throw new Error('Invalid character details.');
    });
    const { onClose } = open('create');
    fireEvent.click(screen.getByRole('button', { name: 'Create Character' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Invalid character details.');
    expectNoPersistence();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reports a rejected roster update without closing the editor', () => {
    mocks.storeUpdateCharacter.mockImplementationOnce(() => {
      throw new Error('Character changed. Reopen the editor before saving.');
    });
    const { onClose } = open('edit');
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(mocks.storeUpdateCharacter).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(/Character changed/);
    expect(mocks.storeCreateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reports a failed roster creation without falling back to an overwrite', () => {
    mocks.storeCreateCharacter.mockImplementationOnce(() => {
      throw new Error('Unable to add character to the roster.');
    });
    const { onClose } = open('create');
    fireEvent.change(nameInput(), { target: { value: 'Lyra' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Character' }));

    expect(mocks.storeCreateCharacter).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to add character to the roster.');
    expect(nameInput().value).toBe('Lyra');
    expect(mocks.storeUpdateCharacter).not.toHaveBeenCalled();
    expect(mocks.importSheet).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
