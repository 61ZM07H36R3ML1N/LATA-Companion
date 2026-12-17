import { useState, useMemo, useCallback, useSyncExternalStore } from 'react';
import { 
  Dice5, 
  RefreshCw, 
  BookOpen, 
  Share2, 
  UserRound,
  Sword,
  Wind,
  ShieldCheck,
  Eye,
  MessageCircle
} from 'lucide-react';
import { useCharacterStore, getMaxHeroPoints } from './store/useCharacterStore';
import {
  getModifier,
  getTotalLevel,
  calculateDefensesWithBreak,
} from './engine/formulas';
import { ZODIAC_SIGNS } from './data/zodiac';
import CharacterEditorModal from './components/character/CharacterEditorModal';
import CharacterPortrait from './components/character/CharacterPortrait';
import CharacterAdvancementControl from './components/character/CharacterAdvancementControl';
import JsonSyncModal from './components/character/JsonSyncModal';
import VersionModal from './components/shared/VersionModal';
import StorageRecoveryPage, { RosterBackupPanel } from './components/shared/StorageRecoveryPage';
import { getStorageHealth, subscribeStorageHealth } from './store/storageHealth';
import DiceRoller from './components/combat/DiceRoller';
import ResourceBar from './components/combat/ResourceBar';
import BreakGaugeTracker from './components/combat/BreakGaugeTracker';
import CharacterHistoryTab from './components/character/CharacterHistoryTab';
import NotesTab from './components/notes/NotesTab';
import type { AttributeKey } from './types/index';
import type { RollResult } from './engine/combat';
import { resolveRoll, type RollEvent } from '@lata/dice';
import CodexPage from './pages/CodexPage';
import EquipagePage from './pages/EquipagePage';
import StudioPage from './pages/StudioPage';
import AdventurePage from './pages/AdventurePage';
import { CLASSES } from '@lata/game-data';
import { appendSessionRoll, getClassInitiativeDie, isInitiativeRoll } from './engine/adventureSession';
import CompanionLayout from './layouts/CompanionLayout';
import HomePage from './pages/HomePage';
import CharactersPage from './pages/CharactersPage';
import type { CompanionView } from './app/navigation';

type EditorRequest =
  | { mode: 'create' }
  | { mode: 'edit'; characterId: string };

export default function App() {
  const { sheet, hasCharacter } = useCharacterStore();
  const storageHealth = useSyncExternalStore(subscribeStorageHealth, getStorageHealth, getStorageHealth);
  const [activeView, setActiveView] = useState<CompanionView>('home');
  const [openedSheetId, setOpenedSheetId] = useState<string | null>(null);
  const [editorRequest, setEditorRequest] = useState<EditorRequest | null>(null);
  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const [isVersionOpen, setIsVersionOpen] = useState(false);

  const navigateTo = (view: CompanionView) => {
    // Characters navigation always opens the roster, not the last detail page.
    setOpenedSheetId(null);
    setEditorRequest(null);
    setActiveView(view);
  };

  const openCharacterSheet = (characterId: string) => {
    // CharactersPage selects the roster entry before invoking this callback.
    setEditorRequest(null);
    setActiveView('characters');
    setOpenedSheetId(characterId);
  };

  const showCharacterSheet =
    activeView === 'characters' && hasCharacter && openedSheetId === sheet.id;
  const characterRequired = ['adventure', 'equipage'].includes(activeView);

  const openCreateEditor = () => setEditorRequest({ mode: 'create' });
  const openEditEditor = (characterId: string) =>
    setEditorRequest({ mode: 'edit', characterId });

  // An editor opened for one character cannot silently turn into an editor
  // for another character if selection changes underneath it.
  const isEditorOpen =
    editorRequest?.mode === 'create' ||
    (editorRequest?.mode === 'edit' &&
      hasCharacter && editorRequest.characterId === sheet.id);

  if (storageHealth.kind !== 'ready') {
    return <StorageRecoveryPage health={storageHealth} />;
  }

  return (
    <CompanionLayout activeView={activeView} onNavigate={navigateTo}>
      {activeView === 'home' && (
        <HomePage
          character={hasCharacter ? sheet : null}
          onNavigate={navigateTo}
          onOpenCharacter={openCharacterSheet}
        />
      )}

      {activeView === 'characters' && !showCharacterSheet && (
        <CharactersPage
          onCreateCharacter={openCreateEditor}
          onImportCharacter={() => setIsSyncOpen(true)}
          onOpenCharacter={openCharacterSheet}
          onEditCharacter={openEditEditor}
        />
      )}

      {activeView === 'studio' && (
        <StudioPage
          onCreateCharacter={openCreateEditor}
          onImportCharacter={() => setIsSyncOpen(true)}
          onEditCharacter={openEditEditor}
          onOpenRoster={() => navigateTo('characters')}
        />
      )}

      {!hasCharacter && characterRequired && (
        <section className="rounded-xl border border-arc-border bg-arc-card p-6 space-y-4">
          <h2 className="text-xl font-semibold">Create or import a character</h2>
          <p className="text-sm text-slate-300">
            Your roster is empty. Add a character before using this workspace.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-lg border border-arc-gold px-4 py-3 text-arc-gold" onClick={openCreateEditor}>
              Create character
            </button>
            <button type="button" className="rounded-lg border border-arc-border px-4 py-3" onClick={() => setIsSyncOpen(true)}>
              Import character
            </button>
            <button type="button" className="rounded-lg border border-arc-border px-4 py-3" onClick={() => navigateTo('characters')}>
              Go to characters
            </button>
          </div>
        </section>
      )}

      {/* This remains mounted for the active ID while moving between views.
          Selecting another character creates an entirely new gameplay session. */}
      {hasCharacter && (
        <CharacterWorkspace
          key={sheet.id}
          activeView={activeView}
          showCharacterSheet={showCharacterSheet}
          onBackToCharacters={() => setOpenedSheetId(null)}
          onEditCharacter={() => openEditEditor(sheet.id)}
          onSyncCharacter={() => setIsSyncOpen(true)}
          onNavigate={navigateTo}
        />
      )}

      {activeView === 'codex' && <CodexPage />}

      {activeView === 'settings' && (
        <section className="rounded-xl border border-arc-border bg-arc-card p-6 space-y-4">
          <h2 className="text-xl font-semibold">Companion settings</h2>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="rounded-lg border border-arc-border px-4 py-3" onClick={() => setIsVersionOpen(true)}>Version &amp; release notes</button>
            <button type="button" className="rounded-lg border border-arc-border px-4 py-3" onClick={() => setIsSyncOpen(true)}>Character import / export</button>
          </div>
          <RosterBackupPanel />
        </section>
      )}

      <CharacterEditorModal
        isOpen={isEditorOpen}
        mode={editorRequest?.mode ?? 'edit'}
        onClose={() => setEditorRequest(null)}
      />
      {/* The sync modal must be available even when the roster is empty. */}
      <JsonSyncModal isOpen={isSyncOpen} onClose={() => setIsSyncOpen(false)} />
      <VersionModal isOpen={isVersionOpen} onClose={() => setIsVersionOpen(false)} />
    </CompanionLayout>
  );
}

interface CharacterWorkspaceProps {
  activeView: CompanionView;
  showCharacterSheet: boolean;
  onBackToCharacters: () => void;
  onEditCharacter: () => void;
  onSyncCharacter: () => void;
  onNavigate: (view: CompanionView) => void;
}

function CharacterWorkspace({
  activeView,
  showCharacterSheet,
  onBackToCharacters,
  onEditCharacter,
  onSyncCharacter,
  onNavigate,
}: CharacterWorkspaceProps) {
  const {
    sheet,
    updateHp,
    updateMp,
    setBreakStep,
    useHeroPoint,
    resetHeroPoints,
  } = useCharacterStore();

  // Transient dice history belongs to this active character's session only.
  const [diceLog, setDiceLog] = useState<RollEvent[]>([]);
  const [lastInitiativeRoll, setLastInitiativeRoll] = useState<RollEvent | null>(null);
  const totalLevel = useMemo(() => getTotalLevel(sheet), [sheet]);
  const defenses = useMemo(() => calculateDefensesWithBreak(sheet), [sheet]);
  const classInitiativeDie = getClassInitiativeDie(sheet.classes, CLASSES.flat());
  const vitMod = useMemo(() => getModifier(sheet.baseAttributes.vit), [sheet.baseAttributes.vit]);
  const mndMod = useMemo(() => getModifier(sheet.baseAttributes.mnd), [sheet.baseAttributes.mnd]);
  const { maxHp, maxMp } = useMemo(() => {
    let hp = 0;
    let mp = 0;
    sheet.classes.forEach((c, idx) => {
      const isBase = idx === 0;
      if (['Warrior', 'Ranger', 'Condottiere'].includes(c.name)) {
        hp += (isBase ? 30 : 6) + vitMod + (c.level - 1) * (6 + vitMod);
        mp += (isBase ? 6 : 2) + mndMod + (c.level - 1) * (2 + mndMod);
      } else if (['Bard', 'Rogue', 'Aeronaut', 'Magnate', 'Mstovari'].includes(c.name)) {
        hp += (isBase ? 24 : 5) + vitMod + (c.level - 1) * (5 + vitMod);
        mp += (isBase ? 6 : 2) + mndMod + (c.level - 1) * (2 + mndMod);
      } else {
        // Mage, Initiate, Astrologian, Scholar
        hp += (isBase ? 18 : 4) + vitMod + (c.level - 1) * (4 + vitMod);
        mp += (isBase ? 12 : 3) + mndMod + (c.level - 1) * (3 + mndMod);
      }
    });
    return { maxHp: Math.max(1, hp), maxMp: Math.max(0, mp) };
  }, [sheet.classes, vitMod, mndMod]);
  const publishRoll = useCallback((event: RollEvent) => {
    setDiceLog((previous) => appendSessionRoll(previous, event));
    if (isInitiativeRoll(event)) setLastInitiativeRoll(event);
  }, []);

  const handleRoll = useCallback((sides: number, label: string, explodes = false): RollEvent => {
    const event = resolveRoll({
      sides,
      label: explodes ? `${label} (Exploding)` : label,
      category: 'standard',
      explodes,
    });
    publishRoll(event);
    return event;
  }, [publishRoll]);

  const handleCombatResult = useCallback((label: string, result: RollResult) => {
    publishRoll({
      label,
      category: 'standard',
      rolls: result.rolls,
      modifier: result.modifier,
      total: result.total,
      exploded: result.breakdown.some((part) => part.includes('(exploded)')),
      breakdown: result.breakdown,
    });
  }, [publishRoll]);
  const attributeIcons = {
    str: Sword,
    agi: Wind,
    vit: ShieldCheck,
    int: BookOpen,
    mnd: Eye,
    chr: MessageCircle,
  } as const;
  const attributeLabels = {
    str: 'Strength',
    agi: 'Agility',
    vit: 'Vitality',
    int: 'Intelligence',
    mnd: 'Mind',
    chr: 'Charisma',
  } as const;
  const currentZodiac = sheet.zodiacSign ? ZODIAC_SIGNS[sheet.zodiacSign] : null;

  const characterHeader = (
    <header className="p-3 sm:p-4 lg:p-5 bg-[linear-gradient(135deg,#10223a,#091523)] border-b border-arc-border shadow-md">
      <div className="flex items-start gap-3 sm:gap-4">
        <div className="shrink-0 [&_.w-28]:!w-20 [&_.h-36]:!h-24 sm:[&_.w-28]:!w-28 sm:[&_.h-36]:!h-36">
          <CharacterPortrait characterId={sheet.id} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl sm:text-2xl font-bold tracking-wide text-slate-50">{sheet.name}</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-300 break-words">
            {sheet.race} · {sheet.classes.map(c => `${c.name} ${c.level}`).join(' / ')}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-200 border border-amber-500/50">{sheet.ethos}</span>
            {currentZodiac && (
              <span className="text-xs px-2 py-1 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-400/50" title={`Zodiac: ${currentZodiac.sign} (${currentZodiac.domain})`}>
                {currentZodiac.symbol} {currentZodiac.sign}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:max-w-lg lg:max-w-xl" aria-label="Character actions">
        <button type="button" onClick={onEditCharacter}
          className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-cyan-500/60 bg-[#07243a] px-1.5 py-2 text-xs font-semibold text-cyan-100 shadow-[inset_0_0_14px_rgba(6,182,212,.1)] transition-colors hover:bg-arc-cardHover sm:flex-row sm:gap-2 sm:text-sm">
          <UserRound size={18} aria-hidden="true" /><span>Character</span>
        </button>
        <CharacterAdvancementControl />
        <button type="button" onClick={onSyncCharacter}
          className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-cyan-500/60 bg-[#07243a] px-1.5 py-2 text-xs font-semibold text-cyan-100 shadow-[inset_0_0_14px_rgba(6,182,212,.1)] transition-colors hover:bg-arc-cardHover sm:flex-row sm:gap-2 sm:text-sm">
          <Share2 size={18} aria-hidden="true" /><span>Share</span>
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-lg lg:max-w-xl">
        <div className="flex min-w-0 items-center justify-center gap-3 rounded-lg border border-arc-border bg-arc-bg px-3 py-2">
          <Dice5 size={20} className="shrink-0 text-cyan-300" aria-hidden="true" />
          <div><div className="text-xs font-semibold uppercase tracking-wide text-slate-200">Class init die</div>
            <div className="text-lg font-bold tabular-nums text-emerald-300">{classInitiativeDie === null ? '—' : 'd' + classInitiativeDie}</div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center rounded-lg border border-arc-border bg-arc-bg px-2 py-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-200">Hero Pts</span>
            <button type="button" onClick={resetHeroPoints} title="Reset Hero Points" aria-label="Reset Hero Points"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-arc-border text-slate-200 hover:border-cyan-400">
              <RefreshCw size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="mt-1 flex w-full items-center gap-1" aria-label={`Hero Points: ${sheet.heroPoints} of ${getMaxHeroPoints(totalLevel)} available`}>
            {[...Array(getMaxHeroPoints(totalLevel))].map((_, i) => (
              <button type="button" key={i} onClick={useHeroPoint} disabled={sheet.heroPoints === 0}
                aria-label={`Spend Hero Point (${sheet.heroPoints} remaining)`}
                title="Spend one Hero Point"
                className="flex h-11 min-w-0 flex-1 items-center justify-center rounded-md border border-transparent hover:border-amber-300 disabled:opacity-60">
                <span aria-hidden="true" className={`h-5 w-5 rounded-full border border-amber-300 ${i < sheet.heroPoints ? 'bg-arc-gold shadow-[0_0_8px_rgba(251,191,36,.45)]' : 'bg-slate-700'}`} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );

  const resourceTrackers = (
    <>
      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <ResourceBar kind="hp" current={sheet.currentHp} max={maxHp} onChange={updateHp} />
        <ResourceBar kind="mp" current={sheet.currentMp} max={maxMp} onChange={updateMp} />
      </section>
      <BreakGaugeTracker step={sheet.breakStep} onChange={setBreakStep} />
    </>
  );

  return (
    <>
      {showCharacterSheet && (
        <div className="space-y-5">
          <button type="button" onClick={onBackToCharacters}
            className="rounded-lg border border-arc-border bg-arc-card px-3 py-2 text-sm font-semibold text-arc-accent hover:bg-arc-cardHover">
            ← Characters
          </button>
          {characterHeader}
          {resourceTrackers}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            <section className="rounded-xl border border-arc-border bg-arc-card p-3.5 sm:p-4 shadow-lg" aria-labelledby="defenses-heading">
              <h2 id="defenses-heading" className="mb-3 font-serif text-base font-semibold tracking-wide text-slate-100">Defenses</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
                {[
                  { label: 'Reflex', value: defenses.reflex, detail: 'AGI Defense', icon: Wind },
                  { label: 'Fortitude', value: defenses.fortitude, detail: 'VIT Defense', icon: ShieldCheck },
                  { label: 'Will', value: defenses.will, detail: 'MND Defense', icon: Eye },
                  { label: 'Threshold', value: defenses.breakThreshold, detail: 'Break tolerance', icon: ShieldCheck },
                ].map(({ label, value, detail, icon: Icon }) => (
                  <div key={label} className="min-w-0 rounded-lg border border-arc-border/80 bg-[#0a1729] px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"><Icon size={14} aria-hidden="true" />{label}</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</div>
                    <div className="mt-0.5 text-[11px] text-slate-300">{detail}</div>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-xl border border-arc-border bg-arc-card p-3.5 sm:p-4 shadow-lg" aria-labelledby="attributes-heading">
              <h2 id="attributes-heading" className="mb-3 font-serif text-base font-semibold tracking-wide text-slate-100">Attributes</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
                {(Object.keys(sheet.baseAttributes) as AttributeKey[]).map((attr) => {
                  const val = sheet.baseAttributes[attr];
                  const mod = getModifier(val);
                  const AttributeIcon = attributeIcons[attr];
                  return (
                    <div key={attr} className="min-w-0 rounded-lg border border-arc-border/80 bg-[#0a1729] p-2.5"
                      aria-label={`${attributeLabels[attr]} ${val}, modifier ${mod >= 0 ? '+' : ''}${mod}`}>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-cyan-500/50 bg-cyan-950/50 text-cyan-200">
                          <AttributeIcon size={15} aria-hidden="true" />
                        </span>
                        <span className="uppercase">{attr}</span>
                      </div>
                      <div className="mt-1 flex items-end justify-between gap-2">
                        <span className="text-xl font-bold tabular-nums text-white">{val}</span>
                        <span className="rounded border border-slate-500/60 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-slate-100">{mod >= 0 ? `+${mod}` : mod}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300">{attributeLabels[attr]}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <CharacterHistoryTab />
          <NotesTab />
        </div>
      )}

      {activeView === 'adventure' && (
        <AdventurePage
          maxHp={maxHp}
          maxMp={maxMp}
          history={diceLog}
          lastInitiativeRoll={lastInitiativeRoll}
          onRoll={handleRoll}
          onPublishRoll={publishRoll}
          onCombatResult={handleCombatResult}
          onClearHistory={() => { setDiceLog([]); setLastInitiativeRoll(null); }}
          onOpenStudio={() => onNavigate('studio')}
          onOpenEquipage={() => onNavigate('equipage')}
          onSyncCharacter={onSyncCharacter}
        />
      )}

      {activeView === 'equipage' && (
        <div className="space-y-5">
          <EquipagePage />
          <DiceRoller onRoll={handleRoll} history={diceLog} />
        </div>
      )}
    </>
  );
}
