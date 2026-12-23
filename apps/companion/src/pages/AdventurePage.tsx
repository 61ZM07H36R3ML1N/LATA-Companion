import { Fragment, useRef, useState } from 'react';
import { BookOpen, Dice5, NotebookPen, Shield, Swords, Trash2, Backpack, UserRound, Zap } from 'lucide-react';
import { CLASSES, RACES } from '@lata/game-data';
import type { RollEvent } from '@lata/dice';
import CharacterPortrait from '../components/character/CharacterPortrait';
import BreakGaugeTracker from '../components/combat/BreakGaugeTracker';
import DiceRoller from '../components/combat/DiceRoller';
import ResourceBar from '../components/combat/ResourceBar';
import GearManager from '../components/equipment/GearManager';
import NotesTab from '../components/notes/NotesTab';
import SkillTable from '../components/skills/SkillTable';
import { calculateDefensesWithBreak, getModifier } from '../engine/formulas';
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
import { getStudioAttributes } from '../engine/studioSummary';
import { PANEL_LABELS, getVisiblePanels, workspaceCapacity, fitRatios, resizeDivider, type PanelId, type WorkspacePreferences } from '../engine/workspaceLayout';
import { useWorkspacePreferences, useWorkspaceWidth } from '../components/workspace/useWorkspace';
import WorkspaceControls from '../components/workspace/WorkspaceControls';
import WorkspaceDivider from '../components/workspace/WorkspaceDivider';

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

const VIEWS = [
  { id: 'combat', label: 'Combat', icon: Swords },
  { id: 'skills', label: 'Skills', icon: BookOpen },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'character', label: 'Statistics', icon: UserRound },
  { id: 'inventory', label: 'Inventory', icon: Backpack },
  { id: 'abilities', label: 'Abilities', icon: Zap },
  { id: 'dice', label: 'Dice', icon: Dice5 },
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
      <div className="workspace-initiative grid gap-3">
        <label className="min-w-0 space-y-1">
          <span className="block text-xs font-semibold text-slate-400">Initiative die</span>
          <select className="min-h-11 min-w-0 w-full rounded-lg border border-arc-border bg-arc-bg px-3 text-sm text-slate-100"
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
      <dl className="workspace-defenses grid grid-cols-2 gap-2">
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
  const [preferences, setPreferences] = useWorkspacePreferences();
  const [view, setView] = useState<PanelId>(() => preferences.panels[0]);
  const { ref, width, segmented } = useWorkspaceWidth();
  const visible = getVisiblePanels(preferences, view, workspaceCapacity(width, segmented));
  const dockedDice = !visible.includes('dice');
  const [diceExpanded, setDiceExpanded] = useState<boolean | null>(null);
  const diceOpen = diceExpanded ?? !dockedDice;
  const ratios = visible.length === 1 ? [1] : fitRatios(visible.length === 3 ? preferences.three : preferences.two, width);
  const dragStart = useRef<number[]>([]);
  const columns = ratios.map((ratio) => `minmax(0, ${ratio}fr)`).join(' 12px ');
  const rendered: PanelId[] = dockedDice ? [...visible, 'dice'] : visible;

  function changeDivider(index: number, delta: number, start: boolean) {
    if (start) dragStart.current = ratios;
    const updated = resizeDivider(dragStart.current, index, delta, width);
    setPreferences((previous) => visible.length === 3
      ? { ...previous, three: updated as WorkspacePreferences['three'] }
      : { ...previous, two: updated as WorkspacePreferences['two'] });
  }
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
    <div ref={ref} className="adventure-workspace min-w-0 space-y-3" data-panel-count={visible.length}>
      <div className="adventure-overview">
      <header className="adventure-identity min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-bold text-slate-100">Adventure</h1>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} onClick={onOpenStudio}>Character Studio</button>
            <button type="button" className={button} onClick={onOpenEquipage}>Equipage</button>
            <button type="button" className={button} onClick={onSyncCharacter}>Backup / share</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-arc-border bg-arc-card p-3">
          <div className="shrink-0 [&_.w-28]:!w-16 [&_.h-36]:!h-20">
            <CharacterPortrait characterId={sheet.id} editable={false} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="break-words font-serif text-xl font-semibold text-slate-100">{sheet.name}</h2>
            <p className="mt-1 text-sm text-slate-400">{sheet.race} · {sheet.classes.map((entry) => entry.name + ' ' + entry.level).join(' / ')}</p>
          </div>
          <div className="min-w-0 rounded-lg border border-arc-border bg-arc-bg p-2">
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

      <section id="adventure-resources" aria-label="Combat resources" className="adventure-resource-cards min-w-0 space-y-2 scroll-mt-36">
        <div className="workspace-resource-pair grid gap-2">
          <ResourceBar kind="hp" current={sheet.currentHp} max={maxHp} onChange={(delta) => mutate((state) => state.updateHp(delta))} />
          <ResourceBar kind="mp" current={sheet.currentMp} max={maxMp} onChange={(delta) => mutate((state) => state.updateMp(delta))} />
        </div>
        {(sheet.tempHp > 0 || sheet.tempMp > 0) && (
          <p className="text-xs text-slate-300">Temporary resources: {sheet.tempHp} HP · {sheet.tempMp} MP</p>
        )}
        <BreakGaugeTracker step={sheet.breakStep} onChange={(step) => mutate((state) => state.setBreakStep(step))} />
        {error && <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      </section>
      </div>

      <div className="workspace-status sticky z-20 rounded-lg border border-arc-border bg-arc-bg/95 p-2 backdrop-blur" aria-label="Quick character resources">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-semibold">
          <span className="text-rose-300">HP {sheet.currentHp}/{maxHp}</span>
          <span className="text-cyan-300">MP {sheet.currentMp}/{maxMp}</span>
          <span className={canAct ? 'text-slate-200' : 'text-rose-300'}>Break: {sheet.breakStep === 5 ? 'Broken' : sheet.breakStep === 0 ? 'Normal' : 'Step ' + sheet.breakStep}</span>
          <a href="#adventure-resources" className="inline-flex min-h-11 items-center rounded-md px-2 text-xs text-arc-gold">Manage resources ↑</a>
        </div>
      </div>

      <div className="workspace-toolbar space-y-3">
        <nav aria-label="Adventure sections" className="flex flex-wrap gap-2">
          {VIEWS.map(({ id, icon: Icon, label }) => (
            <button type="button" key={id} aria-pressed={view === id} onClick={() => {
              setView(id);
              if (id === 'dice') setDiceExpanded(true);
            }} className={(view === id ? primary : button) + ' min-w-0 grow' + (['combat', 'skills', 'notes'].includes(id) ? '' : ' workspace-secondary-view')}>
              <Icon size={17} className="shrink-0" aria-hidden="true" /> {label}
            </button>
          ))}
          <label className="workspace-more-views min-w-0 grow">
            <span className="sr-only">Other Adventure panel</span>
            <select className="min-h-11 w-full min-w-0 rounded-lg border border-arc-border bg-arc-card px-2 text-sm text-slate-200"
              value={['combat', 'skills', 'notes'].includes(view) ? '' : view}
              onChange={(event) => {
                if (!event.target.value) return;
                const panel = event.target.value as PanelId;
                setView(panel);
                if (panel === 'dice') setDiceExpanded(true);
              }}>
              <option value="">More views</option>
              {VIEWS.filter(({ id }) => !['combat', 'skills', 'notes'].includes(id)).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </nav>
        <WorkspaceControls preferences={preferences} onChange={setPreferences} activeCount={visible.length} onFocus={setView} segmented={segmented} />
      </div>

      <div className="workspace-grid" data-count={visible.length} style={{ gridTemplateColumns: columns }}>
        {rendered.map((panel, index) => {
          const dock = panel === 'dice' && dockedDice;
          return <Fragment key={panel}>
            {index > 0 && !dock && !segmented && <WorkspaceDivider
              label={`Resize ${PANEL_LABELS[visible[index - 1]]} and ${PANEL_LABELS[panel]} panels`}
              value={ratios[index - 1]} onResize={(delta, start) => changeDivider(index - 1, delta, start)} />}
            <div className={'workspace-pane min-w-0 space-y-3' + (dock ? ' workspace-dice-dock' : '')} data-panel={panel}>
              {panel !== 'dice' && <h2 className="font-serif text-xl font-semibold text-arc-gold">{PANEL_LABELS[panel]}</h2>}
              {panel === 'combat' && <>
                <InitiativePanel sheet={sheet} lastRoll={lastInitiativeRoll} override={initiativeOverride} onOverride={setInitiativeOverride} onRoll={onRoll} />
                <DefenseSummary sheet={sheet} />
                <GearManager combatOnly onPublishRoll={onPublishRoll} onCombatResult={onCombatResult} />
              </>}
              {panel === 'skills' && <fieldset disabled={!canAct} className="min-w-0 disabled:opacity-60"><SkillTable onRoll={onRoll} /></fieldset>}
              {panel === 'notes' && <NotesTab />}
              {panel === 'character' && <CharacterStatsPanel sheet={sheet} onOpenStudio={onOpenStudio} />}
              {panel === 'inventory' && <InventorySummaryPanel sheet={sheet} onOpenEquipage={onOpenEquipage} />}
              {panel === 'abilities' && <AbilitiesSummaryPanel sheet={sheet} onOpenStudio={onOpenStudio} />}
              {panel === 'dice' && (
                <section className="workspace-dice-card min-w-0 space-y-2 rounded-xl border border-arc-border bg-arc-card p-3" aria-label="Session dice">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" aria-expanded={diceOpen} onClick={() => setDiceExpanded(!diceOpen)} className="inline-flex min-h-11 items-center gap-2 font-serif text-lg font-semibold text-slate-100">
                      <Dice5 size={19} className="text-arc-gold" aria-hidden="true" /> Session dice {diceOpen ? "▾" : "▴"}
                    </button>
                    {!diceOpen && history[0] && <span className="font-mono font-semibold text-arc-accent">Last: {history[0].total}</span>}
                    {diceOpen && <button type="button" aria-label="Clear dice history" disabled={history.length === 0}
                      onClick={() => {
                        if (window.confirm('Clear the recent dice history for this session?')) onClearHistory();
                      }} className={button}>
                      <Trash2 size={15} aria-hidden="true" /> Clear history
                    </button>}
                  </header>
                  {/* Keep dice settings mounted across opening, docking and resizing. */}
                  <div style={{ display: diceOpen ? undefined : 'none' }}>
                    <DiceRoller onRoll={onRoll} history={history} />
                    <p className="mt-2 text-xs text-slate-400">Recent rolls are session-only. Character changes and notes are saved separately.</p>
                  </div>
                </section>
              )}
            </div>
          </Fragment>;
        })}
      </div>
      {dockedDice && <div className="h-20" aria-hidden="true" />}
    </div>
  );
}

function CharacterStatsPanel({ sheet, onOpenStudio }: { sheet: CharacterSheet; onOpenStudio: () => void }) {
  return <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-3">
    <dl className="workspace-defenses grid grid-cols-2 gap-2">
      {getStudioAttributes(sheet, RACES).map((attribute) => <div key={attribute.key} className="min-w-0 rounded-lg border border-arc-border bg-arc-bg p-2">
        <dt className="break-words text-xs text-slate-400">{attribute.label}</dt>
        <dd className="text-xl font-semibold tabular-nums">{attribute.score ?? attribute.base}
          {attribute.score !== null && <span className="ml-2 text-sm text-arc-gold">{getModifier(attribute.score) >= 0 ? '+' : ''}{getModifier(attribute.score)}</span>}
        </dd>
      </div>)}
    </dl>
    <DefenseSummary sheet={sheet} />
    <button type="button" className={button + ' w-full'} onClick={onOpenStudio}>Manage character</button>
  </section>;
}
function InventorySummaryPanel({ sheet, onOpenEquipage }: { sheet: CharacterSheet; onOpenEquipage: () => void }) {
  return <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-3">
    <p className="text-lg font-semibold text-arc-gold">{sheet.gold.toLocaleString()} GP</p>
    <h3 className="text-sm font-semibold">Equipped items</h3>
    <ul className="space-y-1 text-sm">{Object.values(sheet.equipped ?? {}).filter(Boolean).map((item, index) =>
      <li className="break-words rounded-lg border border-arc-border bg-arc-bg p-2" key={index}>{item?.name}</li>)}</ul>
    <h3 className="text-sm font-semibold">Inventory ({(sheet.inventory ?? []).length})</h3>
    {(sheet.inventory ?? []).length ? <ul className="space-y-1 text-sm">{(sheet.inventory ?? []).map((item, index) =>
      <li className="break-words rounded-lg border border-arc-border bg-arc-bg p-2" key={index}>{item.name} · Bulk {item.bulk}</li>)}</ul> : <p className="text-sm text-slate-400">No carried items.</p>}
    <button type="button" className={button + ' w-full'} onClick={onOpenEquipage}>Manage equipment</button>
  </section>;
}
function AbilitiesSummaryPanel({ sheet, onOpenStudio }: { sheet: CharacterSheet; onOpenStudio: () => void }) {
  return <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-3">
    {(['talents', 'technicks'] as const).map((kind) => <div key={kind} className="space-y-2">
      <h3 className="text-sm font-semibold capitalize">{kind} ({sheet[kind].length})</h3>
      {sheet[kind].length ? <ul className="space-y-1 text-sm">{sheet[kind].map((name, index) =>
        <li className="break-words rounded-lg border border-arc-border bg-arc-bg p-2" key={index}>{name}</li>)}</ul> : <p className="text-sm text-slate-400">None recorded.</p>}
    </div>)}
    <button type="button" className={button + ' w-full'} onClick={onOpenStudio}>Manage abilities</button>
  </section>;
}
