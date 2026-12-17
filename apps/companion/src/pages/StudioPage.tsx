import { useState } from 'react';
import { BookOpen, ChevronRight, History, Pencil, Plus, UserRound, Users } from 'lucide-react';
import { CLASSES, RACES, SOURCEBOOKS, SOURCEBOOK_IDS, getEnabledSourcebooks } from '@lata/game-data';
import CharacterPortrait from '../components/character/CharacterPortrait';
import CharacterAdvancementControl from '../components/character/CharacterAdvancementControl';
import CharacterHistoryTab from '../components/character/CharacterHistoryTab';
import TalentsTab from '../components/talents/TalentsTab';
import { getModifier } from '../engine/formulas';
import { getStudioAttributes, getStudioProgression, type StudioProgressionSummary } from '../engine/studioSummary';
import { useCharacterStore } from '../store/useCharacterStore';
import type { CharacterSheet } from '../types';

interface StudioPageProps {
  onCreateCharacter: () => void;
  onImportCharacter: () => void;
  onEditCharacter: (characterId: string) => void;
  onOpenRoster: () => void;
}

type StudioView = 'profile' | 'abilities' | 'progression';
const STUDIO_VIEWS = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'abilities', label: 'Abilities', icon: BookOpen },
  { id: 'progression', label: 'Progression', icon: History },
] as const;

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-arc-border bg-arc-bg px-3 py-2 text-sm font-semibold text-slate-200 hover:border-arc-gold hover:bg-arc-cardHover focus-visible:outline-2 focus-visible:outline-arc-accent';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-arc-gold bg-arc-gold/10 px-4 py-2 text-sm font-semibold text-arc-gold hover:bg-arc-gold/20 focus-visible:outline-2 focus-visible:outline-arc-accent';

export default function StudioPage(props: StudioPageProps) {
  const { sheet, hasCharacter } = useCharacterStore();
  if (!hasCharacter) {
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <h1 className="font-serif text-3xl font-bold text-slate-100">Character Studio</h1>
        <section className="space-y-4 rounded-xl border border-dashed border-arc-border bg-arc-card p-6 sm:p-8">
          <UserRound size={36} className="text-arc-gold" aria-hidden="true" />
          <h2 className="font-serif text-xl font-semibold text-slate-100">Create or import a character</h2>
          <p className="max-w-lg text-sm text-slate-400">Choose a race and class, set attributes, and build your character. Existing characters can be imported from a backup.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={props.onCreateCharacter}><Plus size={17} aria-hidden="true" /> Create character</button>
            <button type="button" className={button} onClick={props.onImportCharacter}>Import character</button>
            <button type="button" className={button} onClick={props.onOpenRoster}>Go to characters</button>
          </div>
        </section>
        <SourcebookSettings />
      </div>
    );
  }
  return <ActiveStudio key={sheet.id} sheet={sheet} {...props} />;
}

function ProgressionStatus({
  summary, onReview,
}: {
  summary: StudioProgressionSummary;
  onReview?: () => void;
}) {
  if (summary.status === 'review') {
    return (
      <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
        <p className="font-semibold text-amber-200">Progression history needs review</p>
        <p className="text-xs leading-relaxed text-slate-300">{summary.reason}</p>
        {onReview && <button type="button" onClick={onReview} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-amber-200 hover:underline">Review abilities <ChevronRight size={15} aria-hidden="true" /></button>}
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
      <p className="font-semibold text-emerald-300">Recorded progression</p>
      <p className="mt-1 text-xs text-slate-300">{summary.unspentSlots} of {summary.totalSlots} recorded ability slots unspent. Requirements still apply to individual choices.</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0 rounded-lg border border-arc-border bg-arc-bg p-3">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-xl font-semibold tabular-nums text-slate-100">{value}</dd>
    </div>
  );
}

function SourcebookSettings() {
  const atlasEnabled = useCharacterStore((state) => state.atlasEnabled);
  const setAtlasEnabled = useCharacterStore((state) => state.setAtlasEnabled);
  const [error, setError] = useState<string | null>(null);
  const enabled = getEnabledSourcebooks(atlasEnabled);

  function changeAtlas(checked: boolean) {
    setError(null);
    try {
      setAtlasEnabled(checked);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Unable to save sourcebook settings.');
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
      <h2 className="font-serif text-xl font-semibold text-slate-100">Sourcebooks</h2>
      <p className="text-xs text-slate-400">These settings apply to the entire companion roster. Disabling Atlas restricts new Atlas ability choices without deleting existing acquisitions.</p>
      {SOURCEBOOKS.map((book) => (
        <div key={book.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-arc-border bg-arc-bg p-3">
          <div>
            <p className="text-sm font-semibold text-slate-100">{book.name}</p>
            <p className="text-xs text-slate-400">{book.version}</p>
          </div>
          {book.id === SOURCEBOOK_IDS.ATLAS_DTR ? (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" checked={atlasEnabled} aria-label={'Enable ' + book.name}
                onChange={(event) => changeAtlas(event.target.checked)} className="h-4 w-4 accent-amber-400" />
              {atlasEnabled ? 'Enabled' : 'Disabled'}
            </label>
          ) : <span className="text-xs font-semibold text-emerald-300">{enabled.has(book.id) ? 'Enabled' : 'Disabled'}</span>}
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    </section>
  );
}

function SkillsList({ title, skills }: { title: string; skills: readonly string[] }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      {skills.length ? (
        <ul className="flex flex-wrap gap-2">
          {Array.from(new Set(skills)).sort((a, b) => a.localeCompare(b)).map((skill) => (
            <li key={skill} className="rounded-md border border-arc-border bg-arc-bg px-2.5 py-1.5 text-xs text-slate-200">{skill}</li>
          ))}
        </ul>
      ) : <p className="text-sm text-slate-400">None recorded.</p>}
    </div>
  );
}

function Profile({ sheet, summary, onNavigate }: {
  sheet: CharacterSheet;
  summary: StudioProgressionSummary;
  onNavigate: (view: StudioView) => void;
}) {
  const attributes = getStudioAttributes(sheet, RACES);
  const signed = (value: number) => value >= 0 ? '+' + value : String(value);
  return (
    <div className="space-y-5">
      <ProgressionStatus summary={summary} onReview={() => onNavigate('abilities')} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Class levels" className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
          <h2 className="font-serif text-xl font-semibold text-slate-100">Class levels</h2>
          <ul className="space-y-2">
            {sheet.classes.map((entry, index) => (
              <li key={entry.name + ':' + index} className="flex items-center justify-between gap-3 rounded-lg border border-arc-border bg-arc-bg p-3">
                <span className="font-semibold text-slate-100">{entry.name}</span>
                <span className="text-sm font-semibold text-arc-gold">Level {entry.level}</span>
              </li>
            ))}
          </ul>
          <button type="button" className={button + ' w-full'} onClick={() => onNavigate('progression')}>Manage advancement <ChevronRight size={16} aria-hidden="true" /></button>
        </section>
        <section aria-label="Ability summary" className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
          <h2 className="font-serif text-xl font-semibold text-slate-100">Abilities</h2>
          <dl className="grid grid-cols-2 gap-2">
            <Metric label="Known Technicks" value={new Set(sheet.technicks).size} />
            <Metric label="Known talents" value={new Set(sheet.talents).size} />
            <Metric label="Unspent recorded slots" value={summary.unspentSlots ?? 'Review'} />
            <Metric label="Ledger entries" value={summary.ledgerEntries} />
          </dl>
          <button type="button" className={button + ' w-full'} onClick={() => onNavigate('abilities')}>Manage abilities <ChevronRight size={16} aria-hidden="true" /></button>
        </section>
      </div>

      <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
        <h2 className="font-serif text-xl font-semibold text-slate-100">Attribute preview</h2>
        <p className="text-xs text-slate-400">Base scores plus racial adjustments and earned increases, as shown in the character editor.</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {attributes.map((attribute) => (
            <div key={attribute.key} className="space-y-2 rounded-lg border border-arc-border bg-arc-bg p-3">
              <dt className="text-xs font-semibold text-slate-400">{attribute.label}</dt>
              <dd className="flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-slate-100">{attribute.score ?? attribute.base}</span>
                {attribute.score !== null && <span className="text-sm font-semibold text-arc-gold">{signed(getModifier(attribute.score))}</span>}
              </dd>
              <dd className="space-y-1 text-[11px] text-slate-400">
                <p>Base {attribute.base}</p>
                <p>Race {attribute.racial === null ? 'not resolved' : signed(attribute.racial)}</p>
                <p>Earned {signed(attribute.earned)}</p>
                {attribute.cap !== null && <p>Cap {attribute.cap}</p>}
                {attribute.overCap && <p className="text-amber-300">Over racial cap</p>}
              </dd>
            </div>
          ))}
        </dl>
        {attributes.some((attribute) => attribute.score === null) && <p className="text-xs text-amber-300">Race not found in the catalogue. Base scores are shown instead of calculated totals.</p>}
      </section>

      <section className="space-y-4 rounded-xl border border-arc-border bg-arc-card p-4">
        <h2 className="font-serif text-xl font-semibold text-slate-100">Skill training</h2>
        <SkillsList title="Trained skills" skills={sheet.trainedSkills} />
        <SkillsList title="Focused skills" skills={sheet.focusedSkills} />
      </section>

      <SourcebookSettings />
    </div>
  );
}

function ActiveStudio({ sheet, onCreateCharacter, onImportCharacter, onEditCharacter, onOpenRoster }: StudioPageProps & { sheet: CharacterSheet }) {
  const [view, setView] = useState<StudioView>('profile');
  const summary = getStudioProgression(sheet, CLASSES.flat());

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl font-bold text-slate-100">Character Studio</h1>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} onClick={onOpenRoster}><Users size={16} aria-hidden="true" /> Characters</button>
            <button type="button" className={button} onClick={onImportCharacter}>Import character</button>
            <button type="button" className={primary} onClick={onCreateCharacter}><Plus size={16} aria-hidden="true" /> New character</button>
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-4 rounded-xl border border-arc-border bg-arc-card p-4 sm:p-5">
          <div className="shrink-0 [&_.w-28]:!w-20 [&_.h-36]:!h-24 sm:[&_.w-28]:!w-28 sm:[&_.h-36]:!h-36">
            <CharacterPortrait characterId={sheet.id} editable={false} />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-semibold text-arc-gold">Level {summary.totalLevel}</p>
            <h2 className="break-words font-serif text-2xl font-semibold text-slate-100">{sheet.name}</h2>
            <p className="text-sm text-slate-300">{sheet.race} · {sheet.classes.map((entry) => entry.name + ' ' + entry.level).join(' / ')}</p>
            <p className="text-xs text-slate-400">{sheet.ethos} · {sheet.zodiacSign}</p>
            <button type="button" onClick={() => onEditCharacter(sheet.id)} className={button}><Pencil size={15} aria-hidden="true" /> Edit character</button>
          </div>
        </div>
      </header>

      <nav aria-label="Studio sections" className="grid grid-cols-3 gap-2">
        {STUDIO_VIEWS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
            className={(view === id ? primary : button) + ' min-w-0 flex-col px-2 sm:flex-row'}>
            <Icon size={17} aria-hidden="true" />{label}
          </button>
        ))}
      </nav>

      {view === 'profile' && <Profile sheet={sheet} summary={summary} onNavigate={setView} />}
      {view === 'abilities' && (
        <div className="space-y-4">
          <ProgressionStatus summary={summary} />
          <TalentsTab />
        </div>
      )}
      {view === 'progression' && (
        <div className="space-y-4">
          <section className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
            <h2 className="font-serif text-xl font-semibold text-slate-100">Character advancement</h2>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Metric label="Current level" value={summary.totalLevel} />
              <Metric label="Recorded levels" value={summary.recordedLevels + ' / ' + summary.totalLevel} />
              <Metric label="Unspent recorded slots" value={summary.unspentSlots ?? 'Review'} />
            </dl>
            <ProgressionStatus summary={summary} onReview={() => setView('abilities')} />
            <div className="max-w-xs"><CharacterAdvancementControl /></div>
          </section>
          <CharacterHistoryTab />
        </div>
      )}
    </div>
  );
}
