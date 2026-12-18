import { useState } from 'react';
import { BookOpen, Dice5, NotebookPen, Shield, Swords, Trash2 } from 'lucide-react';
import { CLASSES } from '@lata/game-data';
import type { RollEvent } from '@lata/dice';
import CharacterPortrait from '../components/character/CharacterPortrait';
import BreakGaugeTracker from '../components/combat/BreakGaugeTracker';
import DiceRoller from '../components/combat/DiceRoller';
import ResourceBar from '../components/combat/ResourceBar';
import GearManager from '../components/equipment/GearManager';
import NotesTab from '../components/notes/NotesTab';
import SkillTable from '../components/skills/SkillTable';
import { calculateDefensesWithBreak } from '../engine/formulas';
import type { RollResult } from '../engine/combat';
import {
  getClassInitiativeDie,
  hasImprovedInitiative,
  initiativeRollLabel,
  INITIATIVE_DICE,
  type InitiativeDie,
} from '../engine/adventureSession';
import { getCharacterLevel, getMaxHeroPoints, useCharacterStore, type CharacterStore } from '../store/useCharacterStore';
import type { CharacterSheet } from '../types';

interface AdventurePageProps {
  maxHp: number;
  maxMp: number;
  history: RollEvent[];
  lastInitiativeRoll: RollEvent | null;
  onRoll: (sides: number, label: string, explodes?: boolean, count?: number, modifier?: number) => RollEvent;
  onPublishRoll: (event: RollEvent) => void;
  onCombatResult: (label: string, result: RollResult) => void;
  onClearHistory: () => void;
  onOpenStudio: () => void;
  onOpenEquipage: () => void;
  onSyncCharacter: () => void;
}

type AdventureView = 'combat' | 'skills' | 'notes';
const VIEWS = [
  { id: 'combat', label: 'Combat', icon: Swords },
  { id: 'skills', label: 'Skills', icon: BookOpen },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
] as const;

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-arc-border bg-arc-bg px-3 py-2 text-sm font-semibold text-slate-200 hover:border-arc-gold hover:bg-arc-cardHover disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-arc-accent';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-arc-gold bg-arc-gold/10 px-3 py-2 text-sm font-semibold text-arc-gold hover:bg-arc-gold/20 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-arc-accent';

export default function AdventurePage(props: AdventurePageProps) {
  const { sheet, hasCharacter } = useCharacterStore();
  if (!hasCharacter) {
    return (
      <section className="rounded-xl border border-arc-border bg-arc-card p-6">
        <h1 className="font-serif text-2xl font-semibold text-slate-100">Adventure</h1>
        <p className="mt-2 text-sm text-slate-400">Select or create a character before adventuring.</p>
      </section>
    );
  }
  return <ActiveAdventure key={sheet.id} sheet={sheet} {...props} />;
}

function InitiativePanel({ sheet, lastRoll, override, onOverride, onRoll }: {
  sheet: CharacterSheet;
  lastRoll: RollEvent | null;
  override: InitiativeDie | null;
  onOverride: (die: InitiativeDie | null) => void;
  onRoll: AdventurePageProps['onRoll'];
}) {
  const base = getClassInitiativeDie(sheet.classes, CLASSES.flat());
  const needsAdjustment = hasImprovedInitiative(sheet.technicks);
  const [error, setError] = useState<string | null>(null);
  const selected = override ?? (needsAdjustment ? null : base);
  function roll() {
    if (selected === null) return;
    setError(null);
    try {
      const current = useCharacterStore.getState();
      if (!current.hasCharacter || current.sheet.id !== sheet.id) throw new Error('Character changed.');
      if (!calculateDefensesWithBreak(current.sheet).canAct) throw new Error('Character is Broken and cannot act.');
      onRoll(selected, initiativeRollLabel(selected), false);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Unable to roll initiative.');
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4" aria-label="Initiative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-slate-100">Initiative</h2>
        <p className="text-xs text-slate-400">Lower rolls act first.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="space-y-1">
          <span className="block text-xs font-semibold text-slate-400">Initiative die</span>
          <select className="min-h-11 w-full rounded-lg border border-arc-border bg-arc-bg px-3 text-sm text-slate-100"
            value={override === null ? '' : String(override)}
            onChange={(event) => {
              const value = INITIATIVE_DICE.find((die) => String(die) === event.target.value);
              onOverride(value ?? null);
            }}>
            <option value="">{base === null ? 'Choose a die' : needsAdjustment ? 'Choose adjusted die (base d' + base + ')' : 'Use class die (d' + base + ')'}</option>
            {INITIATIVE_DICE.map((die) => <option key={die} value={die}>d{die}</option>)}
          </select>
        </label>
        <button type="button" disabled={selected === null || !calculateDefensesWithBreak(sheet).canAct} className={primary} onClick={roll}>
          <Dice5 size={17} aria-hidden="true" /> Roll initiative{selected === null ? '' : ' (d' + selected + ')'}
        </button>
      </div>
      {needsAdjustment ? (
        <p className="text-xs text-amber-300">Improved Initiative is recorded. Choose the die after applying all reductions (minimum d3).</p>
      ) : (
        <p className="text-xs text-slate-400">{base === null ? 'Class initiative was not resolved from the catalogue. Select the correct die manually.' : 'The default uses the largest class die. Override it for applicable bonuses or effects.'}</p>
      )}
      {lastRoll && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-arc-border bg-arc-bg p-3" aria-live="polite">
          <div><p className="text-xs text-slate-400">Most recent initiative</p><p className="text-sm text-slate-200">{lastRoll.label}</p></div>
          <p className="text-2xl font-bold tabular-nums text-arc-gold">{lastRoll.total}</p>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    </section>
  );
}

function DefenseSummary({ sheet }: { sheet: CharacterSheet }) {
  const defenses = calculateDefensesWithBreak(sheet);
  return (
    <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
      <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-slate-100"><Shield size={18} className="text-arc-gold" aria-hidden="true" /> Defenses</h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Reflex', defenses.reflex],
          ['Fortitude', defenses.fortitude],
          ['Will', defenses.will],
          ['Break threshold', defenses.breakThreshold],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-arc-border bg-arc-bg p-3">
            <dt className="text-xs text-slate-400">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>
      {defenses.breakPenalty !== 0 && <p className="text-sm text-amber-300">Break penalty: {defenses.breakPenalty}. Threshold is unchanged.</p>}
      {!defenses.canAct && <p role="status" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm font-semibold text-rose-300">Broken — cannot act. Resolve recovery before taking actions.</p>}
    </section>
  );
}

function ActiveAdventure({
  sheet, maxHp, maxMp, history, lastInitiativeRoll, onRoll, onPublishRoll, onCombatResult,
  onClearHistory, onOpenStudio, onOpenEquipage, onSyncCharacter,
}: AdventurePageProps & { sheet: CharacterSheet }) {
  const [view, setView] = useState<AdventureView>('combat');
  const [split, setSplit] = useState(false);
  const [diceOpen, setDiceOpen] = useState(true);
  const canAct = calculateDefensesWithBreak(sheet).canAct;
  const [initiativeOverride, setInitiativeOverride] = useState<InitiativeDie | null>(null);
  const [error, setError] = useState<string | null>(null);
  const maxHero = getMaxHeroPoints(getCharacterLevel(sheet));

  function mutate(action: (state: CharacterStore) => void) {
    setError(null);
    try {
      const state = useCharacterStore.getState();
      if (!state.hasCharacter || state.sheet.id !== sheet.id) throw new Error('Character changed. Reopen Adventure.');
      action(state);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Unable to update character.');
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl font-bold text-slate-100">Adventure</h1>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} onClick={onOpenStudio}>Character Studio</button>
            <button type="button" className={button} onClick={onOpenEquipage}>Equipage</button>
            <button type="button" className={button} onClick={onSyncCharacter}>Backup / share</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-arc-border bg-arc-card p-4">
          <div className="shrink-0 [&_.w-28]:!w-16 [&_.h-36]:!h-20">
            <CharacterPortrait characterId={sheet.id} editable={false} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="break-words font-serif text-xl font-semibold text-slate-100">{sheet.name}</h2>
            <p className="mt-1 text-sm text-slate-400">{sheet.race} · {sheet.classes.map((entry) => entry.name + ' ' + entry.level).join(' / ')}</p>
          </div>
          <div className="rounded-lg border border-arc-border bg-arc-bg p-3">
            <p className="text-xs text-slate-400">Hero Points</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-arc-gold">{sheet.heroPoints} / {maxHero}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={primary} disabled={sheet.heroPoints <= 0}
                onClick={() => mutate((state) => state.useHeroPoint())}>Spend 1</button>
              <button type="button" className={button}
                onClick={() => {
                  if (window.confirm('Reset daily Hero Points to their level-based maximum?')) mutate((state) => state.resetHeroPoints());
                }}>Reset daily</button>
            </div>
          </div>
        </div>
      </header>

      <section aria-label="Combat resources" className="space-y-3">
        <div className="grid gap-3 xl:grid-cols-2">
          <ResourceBar kind="hp" current={sheet.currentHp} max={maxHp} onChange={(delta) => mutate((state) => state.updateHp(delta))} />
          <ResourceBar kind="mp" current={sheet.currentMp} max={maxMp} onChange={(delta) => mutate((state) => state.updateMp(delta))} />
        </div>
        {(sheet.tempHp > 0 || sheet.tempMp > 0) && (
          <p className="text-xs text-slate-300">Temporary resources: {sheet.tempHp} HP · {sheet.tempMp} MP</p>
        )}
        <BreakGaugeTracker step={sheet.breakStep} onChange={(step) => mutate((state) => state.setBreakStep(step))} />
        {error && <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      </section>

      <nav aria-label="Adventure sections" className="grid grid-cols-3 gap-2">
        {VIEWS.map(({ id, icon: Icon, label }) => (
          <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}
            className={(view === id ? primary : button) + ' min-w-0 flex-col sm:flex-row'}>
            <Icon size={17} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>

      <label className="hidden 2xl:flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={split} onChange={(event) => setSplit(event.target.checked)} /> Two-page mode (Combat + Skills)</label>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] xl:items-start">
        <div className={split && view !== "notes" ? "grid min-w-0 gap-4 2xl:grid-cols-2 2xl:items-start" : "min-w-0 space-y-4"}>
          {(view === 'combat' || (split && view === 'skills')) && (
            <div className="min-w-0 space-y-4">
              <InitiativePanel sheet={sheet} lastRoll={lastInitiativeRoll} override={initiativeOverride} onOverride={setInitiativeOverride} onRoll={onRoll} />
              <DefenseSummary sheet={sheet} />
              <GearManager combatOnly onPublishRoll={onPublishRoll} onCombatResult={onCombatResult} />
            </div>
          )}
          {(view === 'skills' || (split && view === 'combat')) && <fieldset disabled={!canAct} className="min-w-0 disabled:opacity-60"><SkillTable onRoll={onRoll} /></fieldset>}
          {view === 'notes' && <NotesTab />}
        </div>

        {/* Keep the single dice panel available while switching sections. */}
        <section className="sticky bottom-16 z-20 min-w-0 space-y-3 rounded-xl border border-arc-border bg-arc-card p-3 max-h-[60dvh] overflow-y-auto xl:top-20 xl:bottom-auto xl:max-h-[calc(100dvh-6rem)]" aria-label="Session dice">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" aria-expanded={diceOpen} onClick={() => setDiceOpen(!diceOpen)} className="font-serif text-lg font-semibold text-slate-100">Session dice {diceOpen ? "▾" : "▴"}</button>
            <button type="button" aria-label="Clear dice history" disabled={history.length === 0}
              onClick={() => {
                if (window.confirm('Clear the recent dice history for this session?')) onClearHistory();
              }}
              className={button}>
              <Trash2 size={15} aria-hidden="true" /> Clear history
            </button>
          </header>
          {diceOpen && <DiceRoller onRoll={onRoll} history={history} />}
          <p className="text-xs text-slate-400">Recent rolls are session-only. Character changes and notes are saved separately.</p>
        </section>
      </div>
    </div>
  );
}
