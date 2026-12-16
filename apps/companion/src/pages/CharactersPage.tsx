import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import CharacterPortrait from '../components/character/CharacterPortrait';
import { useCharacterStore } from '../store/useCharacterStore';
import { summarizeCharacter, type CharacterRecord } from '../types/roster';

interface CharactersPageProps {
  onCreateCharacter: () => void;
  onImportCharacter: () => void;
  // The selected character has already been activated when these run.
  onOpenCharacter: (characterId: string) => void;
  onEditCharacter: (characterId: string) => void;
}

type SortMode = 'recent' | 'name' | 'level';

type PendingDelete = {
  id: string;
  createdAt: string;
};

const buttonBase =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-accent';
const primaryButton = `${buttonBase} bg-arc-accent text-slate-950 hover:brightness-110`;
const secondaryButton = `${buttonBase} border border-arc-border bg-arc-bg text-slate-200 hover:bg-arc-cardHover`;

function recentTimestamp(record: CharacterRecord): string {
  return record.lastPlayedAt ?? record.updatedAt;
}

function compareRecords(
  a: CharacterRecord,
  b: CharacterRecord,
  sortMode: SortMode,
  activeId: string | null,
): number {
  // Keep the currently selected character visible first.
  if (a.id === activeId && b.id !== activeId) return -1;
  if (b.id === activeId && a.id !== activeId) return 1;

  const byName = a.sheet.name.localeCompare(b.sheet.name);
  if (sortMode === 'name') return byName || a.id.localeCompare(b.id);

  if (sortMode === 'level') {
    const byLevel = summarizeCharacter(b).totalLevel - summarizeCharacter(a).totalLevel;
    return byLevel || byName || a.id.localeCompare(b.id);
  }

  return recentTimestamp(b).localeCompare(recentTimestamp(a)) ||
    byName || a.id.localeCompare(b.id);
}

function matchesSearch(record: CharacterRecord, query: string): boolean {
  const { sheet } = record;
  const searchable = [
    sheet.name,
    sheet.race,
    ...sheet.classes.map((entry) => entry.name),
  ].join(' ').toLocaleLowerCase();

  return searchable.includes(query.trim().toLocaleLowerCase());
}

export default function CharactersPage({
  onCreateCharacter,
  onImportCharacter,
  onOpenCharacter,
  onEditCharacter,
}: CharactersPageProps) {
  const { roster, selectCharacter, duplicateCharacter, deleteCharacter } = useCharacterStore();
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const total = Object.keys(roster.characters).length;
  const activeId = roster.activeCharacterId;

  const visibleRecords = useMemo(() =>
    Object.values(roster.characters)
      .filter((record) => matchesSearch(record, query))
      .sort((a, b) => compareRecords(a, b, sortMode, activeId)),
    [roster.characters, query, sortMode, activeId],
  );

  const clearFeedback = () => {
    setFeedback(null);
    setPendingDelete(null);
  };

  const reportError = (err: unknown, fallback: string) => {
    setFeedback({
      kind: 'error',
      message: err instanceof Error ? err.message : fallback,
    });
  };

  const activateAndOpen = (
    id: string,
    callback: (characterId: string) => void,
  ) => {
    clearFeedback();
    try {
      selectCharacter(id);
      callback(id);
    } catch (err) {
      reportError(err, 'Unable to select character.');
    }
  };

  const handleDuplicate = (record: CharacterRecord) => {
    clearFeedback();
    try {
      duplicateCharacter(record.id);
      // The store selects the new copy automatically.
      setQuery('');
      setFeedback({
        kind: 'success',
        message: `Created a copy of ${record.sheet.name}. The copy is now active.`,
      });
    } catch (err) {
      reportError(err, 'Unable to duplicate character.');
    }
  };

  const requestDelete = (record: CharacterRecord) => {
    setFeedback(null);
    setPendingDelete({ id: record.id, createdAt: record.createdAt });
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;

    try {
      // Verify the confirmed record still exists. An import with the same ID
      // must not accidentally be deleted using an old confirmation.
      const current = Object.values(useCharacterStore.getState().roster.characters)
        .find((record) => record.id === pendingDelete.id);
      if (!current || current.createdAt !== pendingDelete.createdAt) {
        throw new Error('The character has changed. Please reopen the deletion confirmation.');
      }

      deleteCharacter(current.id);
      setPendingDelete(null);
      setFeedback({
        kind: 'success',
        message: `${current.sheet.name} was removed from your roster.`,
      });
    } catch (err) {
      setPendingDelete(null);
      reportError(err, 'Unable to delete character.');
    }
  };

  const startCreate = () => {
    clearFeedback();
    onCreateCharacter();
  };

  const startImport = () => {
    clearFeedback();
    onImportCharacter();
  };

  return (
    <section aria-labelledby="characters-heading" className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="characters-heading" className="text-2xl font-bold tracking-tight text-slate-100">
            Characters
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {`${total} saved ${total === 1 ? 'character' : 'characters'}`}
          </p>
        </div>
        {total > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={startImport} className={secondaryButton}>
              <Upload size={15} aria-hidden="true" /> Import JSON
            </button>
            <button type="button" onClick={startCreate} className={primaryButton}>
              <Plus size={16} aria-hidden="true" /> New Character
            </button>
          </div>
        )}
      </header>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-lg border px-3 py-2 text-sm ${
            feedback.kind === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {total === 0 ? (
        <div className="rounded-xl border border-arc-border bg-arc-card px-5 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-arc-border bg-arc-bg">
            <Users size={26} className="text-arc-accent" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-slate-100">Your roster is empty</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-400">
            Build a new adventurer or bring an existing Last Arc or Foundry character into your companion.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={startCreate} className={primaryButton}>
              <Plus size={16} aria-hidden="true" /> Create Character
            </button>
            <button type="button" onClick={startImport} className={secondaryButton}>
              <Upload size={15} aria-hidden="true" /> Import Character
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                aria-label="Search characters"
                placeholder="Search by name, race, or class"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPendingDelete(null);
                }}
                className="w-full rounded-lg border border-arc-border bg-arc-card py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-arc-accent focus:outline-none"
              />
            </div>
            <select
              aria-label="Sort characters"
              value={sortMode}
              onChange={(event) => setSortMode(event.target.value as SortMode)}
              className="rounded-lg border border-arc-border bg-arc-card px-3 py-2 text-sm text-slate-200 focus:border-arc-accent focus:outline-none"
            >
              <option value="recent">Recently played</option>
              <option value="name">Name (A–Z)</option>
              <option value="level">Highest level</option>
            </select>
          </div>

          {visibleRecords.length === 0 ? (
            <div className="rounded-xl border border-arc-border bg-arc-card p-6 text-center">
              <p className="text-sm text-slate-300">No characters match your search.</p>
              <button type="button" className="mt-3 text-xs font-semibold text-arc-accent hover:underline" onClick={() => setQuery('')}>
                Clear search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleRecords.map((record) => (
                <RosterCharacterCard
                  key={record.id}
                  record={record}
                  active={record.id === activeId}
                  confirmingDelete={pendingDelete?.id === record.id &&
                    pendingDelete.createdAt === record.createdAt}
                  onOpen={() => activateAndOpen(record.id, onOpenCharacter)}
                  onEdit={() => activateAndOpen(record.id, onEditCharacter)}
                  onDuplicate={() => handleDuplicate(record)}
                  onRequestDelete={() => requestDelete(record)}
                  onConfirmDelete={confirmDelete}
                  onCancelDelete={() => setPendingDelete(null)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

interface RosterCharacterCardProps {
  record: CharacterRecord;
  active: boolean;
  confirmingDelete: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

function RosterCharacterCard({
  record,
  active,
  confirmingDelete,
  onOpen,
  onEdit,
  onDuplicate,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: RosterCharacterCardProps) {
  const character = summarizeCharacter(record);
  const classLabel = character.classes.map((entry) => `${entry.name} ${entry.level}`).join(' · ');

  return (
    <article
      aria-label={`Character: ${character.name}`}
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-arc-card ${
        active ? 'border-arc-accent' : 'border-arc-border'
      }`}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="shrink-0">
          <CharacterPortrait characterId={character.id} editable={false} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {active && (
              <span className="inline-flex items-center gap-1 rounded-full bg-arc-accent/10 px-2 py-0.5 text-[10px] font-bold uppercase text-arc-accent">
                <Check size={12} aria-hidden="true" /> Active
              </span>
            )}
            <span className="rounded bg-arc-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
              Level {character.totalLevel}
            </span>
          </div>
          <h2 className="mt-2 break-words text-lg font-bold leading-tight text-slate-100">
            {character.name}
          </h2>
          <p className="mt-1 text-sm text-slate-300">{character.race}</p>
          <p className="mt-1 break-words text-xs text-slate-400">{classLabel || 'No class'}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-arc-border px-4 py-3">
        <div className="rounded-lg bg-arc-bg px-3 py-2">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Current HP</span>
          <span className="text-base font-bold tabular-nums text-emerald-400">{character.currentHp}</span>
        </div>
        <div className="rounded-lg bg-arc-bg px-3 py-2">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">Current MP</span>
          <span className="text-base font-bold tabular-nums text-cyan-400">{character.currentMp}</span>
        </div>
      </div>

      <div className="mt-auto space-y-2 border-t border-arc-border p-3">
        <button type="button" onClick={onOpen} aria-label={`Open sheet for ${character.name}`} className={`${primaryButton} w-full`}>
          Open Sheet
        </button>
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" onClick={onEdit} aria-label={`Edit ${character.name}`} className={secondaryButton}>
            <Pencil size={13} aria-hidden="true" /> Edit
          </button>
          <button type="button" onClick={onDuplicate} aria-label={`Duplicate ${character.name}`} className={secondaryButton}>
            <Copy size={13} aria-hidden="true" /> Copy
          </button>
          <button
            type="button"
            onClick={onRequestDelete}
            aria-label={`Delete ${character.name}`}
            aria-expanded={confirmingDelete}
            className={`${buttonBase} border border-rose-500/30 text-rose-400 hover:bg-rose-500/10`}
          >
            <Trash2 size={13} aria-hidden="true" /> Delete
          </button>
        </div>

        {confirmingDelete && (
          <div role="group" aria-label={`Confirm deletion of ${character.name}`} className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3">
            <p className="text-xs font-semibold text-rose-200">Delete {character.name}?</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              This permanently removes the saved character from this roster. Export a backup first if you want to keep it.
            </p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={onCancelDelete} className={secondaryButton}>
                Cancel
              </button>
              <button
                type="button"
                aria-label={`Confirm delete ${character.name}`}
                onClick={onConfirmDelete}
                className={`${buttonBase} bg-rose-600 text-white hover:bg-rose-500`}
              >
                Delete Character
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
