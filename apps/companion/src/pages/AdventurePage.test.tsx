// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { RollEvent } from '@lata/dice';
import type { CharacterSheet } from '../types';
import { getDefaultCharacter, useCharacterStore } from '../store/useCharacterStore';
import { appendSessionRoll, isInitiativeRoll } from '../engine/adventureSession';
import AdventurePage from './AdventurePage';
import { WORKSPACE_KEY } from '../engine/workspaceLayout';

vi.mock('../components/character/CharacterPortrait', () => ({ default: () => null }));
vi.mock('../components/combat/ResourceBar', () => ({
  default: ({ kind, current, onChange }: { kind: string; current: number; onChange: (delta: number) => void }) => (
    <div><p>{kind}: {current}</p><button type="button" onClick={() => onChange(-1)}>Spend {kind}</button></div>
  ),
}));
vi.mock('../components/equipment/GearManager', () => ({
  default: ({ combatOnly, onPublishRoll }: { combatOnly: boolean; onPublishRoll: (event: RollEvent) => void }) => (
    <div>
      <p>{combatOnly ? 'Combat-only loadout' : 'Editable equipment'}</p>
      <button type="button" onClick={() => onPublishRoll(makeEvent('Weapon damage', 6))}>Roll test damage</button>
    </div>
  ),
}));
vi.mock('../components/skills/SkillTable', () => ({
  default: ({ onRoll }: { onRoll: (sides: number, label: string) => RollEvent }) => (
    <button type="button" onClick={() => onRoll(20, 'Athletics')}>Roll Athletics</button>
  ),
}));
vi.mock('../components/notes/NotesTab', () => ({
  default: () => <p>Existing character notes workspace</p>,
}));
vi.mock('../components/combat/DiceRoller', () => ({
  default: ({ history, onRoll }: { history: RollEvent[]; onRoll: (sides: number, label: string) => RollEvent }) => (
    <div>
      <p>Dice history: {history.length}</p>
      <button type="button" onClick={() => onRoll(6, 'Test die')}>Roll test die</button>
      <ul>{history.map((roll, index) => <li key={index}>{roll.label}: {roll.total}</li>)}</ul>
    </div>
  ),
}));

function makeEvent(label: string, total: number): RollEvent {
  return { category: 'standard', label, rolls: [total], total, modifier: 0, exploded: false, breakdown: [] };
}

function open() {
  const actions = { roll: vi.fn(), studio: vi.fn(), equipage: vi.fn(), sync: vi.fn() };
  function Harness() {
    const [history, setHistory] = useState<RollEvent[]>([]);
    const [lastInitiativeRoll, setLastInitiativeRoll] = useState<RollEvent | null>(null);
    const publish = (event: RollEvent) => {
      setHistory((previous) => appendSessionRoll(previous, event));
      if (isInitiativeRoll(event)) setLastInitiativeRoll(event);
    };
    return (
      <AdventurePage maxHp={32} maxMp={6} history={history} lastInitiativeRoll={lastInitiativeRoll}
        onRoll={(sides, label, explodes) => {
          actions.roll(sides, label, explodes);
          const event = makeEvent(label, Math.min(sides, 4));
          publish(event);
          return event;
        }}
        onPublishRoll={publish}
        onCombatResult={vi.fn()}
        onClearHistory={() => { setHistory([]); setLastInitiativeRoll(null); }}
        onOpenStudio={actions.studio} onOpenEquipage={actions.equipage} onSyncCharacter={actions.sync}
      />
    );
  }
  return { ...render(<Harness />), ...actions };
}

const store = () => useCharacterStore.getState();
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const add = (id = 'hero', name = 'Kress', changes: Partial<CharacterSheet> = {}) => store().createCharacter({
  ...getDefaultCharacter(), id, name, ...changes,
});
async function resetStore() {
  useCharacterStore.setState(useCharacterStore.getInitialState(), true);
  localStorage.removeItem('last-arc-character-storage');
  await useCharacterStore.persist.rehydrate();
}
beforeEach(async () => {
  localStorage.removeItem(WORKSPACE_KEY);
  await resetStore();
});
afterEach(async () => {
  cleanup();
  localStorage.removeItem(WORKSPACE_KEY);
  vi.restoreAllMocks();
  await resetStore();
});

describe('Adventure workspace', () => {
  it('does not expose resources or dice controls for the hidden default fixture', () => {
    open();
    expect(screen.getByText(/Select or create a character/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Roll test die' })).not.toBeInTheDocument();
  });

  it('keeps character resources in the existing roster store across sections', () => {
    add();
    open();
    click('Spend hp');
    click('Spend mp');
    click('Spend 1');
    expect(store().sheet.currentHp).toBe(31);
    expect(store().sheet.currentMp).toBe(5);
    expect(store().sheet.heroPoints).toBe(0);
    click('Skills');
    expect(screen.getByText('hp: 31')).toBeInTheDocument();
    expect(screen.getByText('mp: 5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spend 1' })).toBeDisabled();
  });

  it('transitions through impaired, broken, and recovered states', () => {
    add();
    open();

    click('Step 4, penalty -10');

    expect(store().sheet.breakStep).toBe(4);
    expect(screen.getByText(
      'Break penalty: -10. Threshold is unchanged.'
    )).toBeInTheDocument();

    click('Broken, incapacitated');

    expect(store().sheet.breakStep).toBe(5);
    expect(screen.getByText('Status: Broken'))
      .toBeInTheDocument();

    expect(screen.getByText(
      'Broken — cannot act. Resolve recovery before taking actions.'
    )).toBeInTheDocument();

    click('Normal, penalty 0');

    expect(store().sheet.breakStep).toBe(0);
    expect(screen.getByText('Status: Normal'))
      .toBeInTheDocument();

    expect(screen.queryByText(
      /Resolve recovery before taking actions/
    )).not.toBeInTheDocument();
  });

  it('confirms daily hero-point reset', () => {
    add('hero', 'Kress', { heroPoints: 0 });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    open();
    click('Reset daily');
    expect(store().sheet.heroPoints).toBe(0);
    confirm.mockReturnValue(true);
    click('Reset daily');
    expect(store().sheet.heroPoints).toBe(1);
  });

  it('uses the larger class die and publishes initiative to the shared history', () => {
    add('hero', 'Kress', { classes: [{ name: 'Rogue', level: 1 }, { name: 'Warrior', level: 1 }] });
    const { roll } = open();
    click('Roll initiative (d10)');
    expect(roll).toHaveBeenCalledWith(10, 'Initiative (d10)', false);
    expect(screen.getByText('Most recent initiative')).toBeInTheDocument();
    expect(screen.getByText('Dice history: 1')).toBeInTheDocument();
  });

  it('requires explicit adjusted initiative for a repeatable legacy Technick', () => {
    add('hero', 'Kress', { technicks: ['Improved Initiative'] });
    const { roll } = open();
    expect(screen.getByRole('button', { name: 'Roll initiative' })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Initiative die' }), { target: { value: '6' } });
    click('Roll initiative (d6)');
    expect(roll).toHaveBeenCalledWith(6, 'Initiative (d6)', false);
    click('Notes');
    click('Combat');
    expect(screen.getByRole('combobox', { name: 'Initiative die' })).toHaveValue('6');
  });

  it('keeps the same dice panel available and shares skill, weapon and manual rolls', () => {
    add();
    open();
    expect(screen.getByText('Combat-only loadout')).toBeInTheDocument();
    click('Roll test damage');
    click('Skills');
    click('Roll Athletics');
    click('Notes');
    expect(screen.getByText('Existing character notes workspace')).toBeInTheDocument();
    click('Roll test die');
    expect(screen.getByText('Dice history: 3')).toBeInTheDocument();
    click('Combat');
    expect(screen.getByText('Dice history: 3')).toBeInTheDocument();
  });

  it('keeps the latest initiative after older rolls leave the ten-entry history', () => {
    add();
    open();
    click('Roll initiative (d10)');
    for (let index = 0; index < 10; index++) click('Roll test die');
    const dice = screen.getByRole('region', { name: 'Session dice' });
    expect(within(dice).getByText('Dice history: 10')).toBeInTheDocument();
    expect(within(dice).queryByText('Initiative (d10): 4')).not.toBeInTheDocument();
    expect(screen.getByText('Most recent initiative')).toBeInTheDocument();
  });

  it('clears ephemeral history only after confirmation', () => {
    add();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    open();
    click('Roll initiative (d10)');
    click('Clear dice history');
    expect(screen.getByText('Dice history: 1')).toBeInTheDocument();
    confirm.mockReturnValue(true);
    click('Clear dice history');
    expect(screen.getByText('Dice history: 0')).toBeInTheDocument();
    expect(screen.queryByText('Most recent initiative')).not.toBeInTheDocument();
    expect(store().sheet.currentHp).toBe(32);
  });

  it('routes to Studio, Equipage and backup without changing the sheet', () => {
    add();
    const original = store().sheet;
    const actions = open();
    click('Character Studio');
    click('Equipage');
    click('Backup / share');
    expect(actions.studio).toHaveBeenCalledTimes(1);
    expect(actions.equipage).toHaveBeenCalledTimes(1);
    expect(actions.sync).toHaveBeenCalledTimes(1);
    expect(store().sheet).toBe(original);
  });

  it('resets local Adventure section when the selected character changes', () => {
    const first = add('hero', 'Kress');
    const second = add('other', 'Lyra');
    store().selectCharacter(first);
    open();
    click('Notes');
    act(() => store().selectCharacter(second));
    expect(screen.getByRole('button', { name: 'Combat', pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lyra' })).toBeInTheDocument();
  });
});


describe('workspace responsive transitions', () => {
  it('preserves character and dice history when changing panel capacity', () => {
    const original = window.innerWidth;
    const setWidth = (width: number) => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      act(() => window.dispatchEvent(new Event('resize')));
    };
    try {
      setWidth(1600);
      add();
      const { container } = open();
      const workspace = () => container.querySelector('.adventure-workspace');
      expect(workspace()).toHaveAttribute('data-panel-count', '3');
      click('Roll test damage');
      setWidth(390);
      expect(workspace()).toHaveAttribute('data-panel-count', '1');
      expect(store().sheet.currentHp).toBe(32);
      fireEvent.click(screen.getByRole('button', { name: /Session dice/ }));
      expect(screen.getByText('Dice history: 1')).toBeVisible();
      setWidth(760);
      expect(workspace()).toHaveAttribute('data-panel-count', '2');
      setWidth(1600);
      expect(workspace()).toHaveAttribute('data-panel-count', '3');
      expect(screen.getByText('Dice history: 1')).toBeVisible();
    } finally { setWidth(original); }
  });

  it('remembers presets and user panel count locally', () => {
    add();
    const first = open();
    click('Customize layout');
    click('Exploration preset');
    fireEvent.change(screen.getByRole('combobox', { name: 'Preferred panel count' }), { target: { value: '1' } });
    expect(first.container.querySelector('.adventure-workspace')).toHaveAttribute('data-panel-count', '1');
    first.unmount();
    const second = open();
    expect(second.container.querySelector('.adventure-workspace')).toHaveAttribute('data-panel-count', '1');
    expect(screen.getByRole('button', { name: 'Skills', pressed: true })).toBeInTheDocument();
  });
});
