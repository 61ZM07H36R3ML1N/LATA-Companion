import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import {
  CODEX_CATEGORIES,
  CODEX_EQUIPMENT_KINDS,
  SOURCEBOOKS,
  findCodexEntry,
  getCodexIndex,
  getEnabledSourcebooks,
  searchCodex,
  type CodexCategory,
  type CodexEquipmentKind,
  type CodexEntry,
  type CodexSearchOptions,
  type SourcebookId,
} from '@lata/game-data';
import CodexEntryDetail from '../components/codex/CodexEntryDetail';
import {
  CATEGORY_LABELS,
  EQUIPMENT_LABELS,
  entryCategoryLabel,
  entrySourceLabel,
} from '../components/codex/codexLabels';
import { useCharacterStore } from '../store/useCharacterStore';

const PAGE_SIZE = 24;
type CategoryFilter = CodexCategory | 'all';
type EquipmentFilter = CodexEquipmentKind | 'all';
type SourceFilter = SourcebookId | 'all' | 'enabled' | 'unclassified';

function loadIndex(): { index: readonly CodexEntry[]; error: string | null } {
  try {
    return { index: getCodexIndex(), error: null };
  } catch (error: unknown) {
    return {
      index: [],
      error: error instanceof Error ? error.message : 'Could not load the rules catalog.',
    };
  }
}

function preview(entry: CodexEntry): string {
  if (entry.category === 'equipment') {
    const data = entry.data;
    return [data.cost + ' gold', 'Bulk ' + data.bulk, data.availability].join(' · ');
  }
  if (entry.category === 'zodiac') return entry.data.title + ' · ' + entry.data.domain;
  if (entry.category === 'class') return (entry.data.type ?? 'base') + ' class · Initiative ' + entry.data.initiativeDie;
  if (entry.category === 'sourcebook') return entry.data.version;
  if (entry.category === 'skill') return entry.description ?? entry.data.attribute.toUpperCase();
  return entry.description ?? '';
}

const selectClass = 'min-h-11 w-full rounded-lg border border-arc-border bg-arc-bg px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-arc-accent';

export default function CodexPage() {
  const atlasEnabled = useCharacterStore((state) => state.atlasEnabled);
  const enabledSourcebooks = useMemo(() => getEnabledSourcebooks(atlasEnabled), [atlasEnabled]);
  const [{ index, error }] = useState(loadIndex);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [equipmentKind, setEquipmentKind] = useState<EquipmentFilter>('all');
  const [source, setSource] = useState<SourceFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const hasOpenedEntry = useRef(false);
  const selectedEntry = selectedId === null ? undefined : findCodexEntry(index, selectedId);
  const selected = selectedEntry && (selectedEntry.category === 'sourcebook' || selectedEntry.sourcebookId === null || enabledSourcebooks.has(selectedEntry.sourcebookId))
    ? selectedEntry : undefined;

  const results = useMemo(() => {
    const options: CodexSearchOptions = {
      query,
      ...(category !== 'all' ? { categories: [category] } : {}),
      ...(category === 'equipment' && equipmentKind !== 'all'
        ? { equipmentKinds: [equipmentKind] } : {}),
      ...(source === 'enabled' ? { sourcebookIds: enabledSourcebooks } :
        source === 'unclassified' ? { sourcebookIds: new Set<string>(), includeUnclassified: true } :
        source !== 'all' ? { sourcebookIds: new Set<string>([source]) } : {}),
    };
    return searchCodex(index, options).filter((entry) =>
      entry.category === 'sourcebook' || entry.sourcebookId === null || enabledSourcebooks.has(entry.sourcebookId));
  }, [index, query, category, equipmentKind, source, enabledSourcebooks]);

  // Move focus to the detail heading, or back to the browse heading.
  useEffect(() => {
    if (selectedId !== null || hasOpenedEntry.current) {
      heading.current?.focus();
    }
  }, [selectedId]);

  function resetFilters() {
    setQuery('');
    setCategory('all');
    setEquipmentKind('all');
    setSource('all');
    setVisibleCount(PAGE_SIZE);
  }

  function browseSourcebook(id: SourcebookId) {
    resetFilters();
    setSource(enabledSourcebooks.has(id) ? id : 'all');
    setSelectedId(null);
  }

  if (error !== null) {
    return (
      <section className="rounded-xl border border-arc-border bg-arc-card p-6">
        <h1 className="font-serif text-2xl text-slate-100">Val’Daera Codex</h1>
        <p role="alert" className="mt-3 text-sm text-rose-300">Unable to load the Codex: {error}</p>
      </section>
    );
  }

  if (selected) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 ref={heading} tabIndex={-1} className="font-serif text-2xl font-bold text-slate-100">Val’Daera Codex</h1>
        <button type="button" onClick={() => setSelectedId(null)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-arc-gold hover:bg-arc-card">
          <ArrowLeft size={16} aria-hidden="true" /> Back to results
        </button>
        <CodexEntryDetail entry={selected} enabledSourcebooks={enabledSourcebooks} onBrowseSourcebook={browseSourcebook} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="space-y-1">
        <h1 ref={heading} tabIndex={-1} className="scroll-mt-20 font-serif text-3xl font-bold text-slate-100">Val’Daera Codex</h1>
        <p className="text-sm text-slate-400">Browse the rules, abilities, equipment and lore of Last Arc.</p>
      </header>

      <section aria-label="Codex filters" className="space-y-4 rounded-xl border border-arc-border bg-arc-card p-4">
        <div className="space-y-1.5">
          <label htmlFor="codex-search" className="block text-sm font-semibold text-slate-200">Search the Codex</label>
          <div className="relative">
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-slate-400" />
            <input
              id="codex-search"
              type="search"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setVisibleCount(PAGE_SIZE); }}
              placeholder="Search names, keywords or rules..."
              className="min-h-11 w-full rounded-lg border border-arc-border bg-arc-bg py-2 pl-10 pr-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-arc-accent"
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Category</span>
            <select value={category} onChange={(event) => {
              setCategory(event.target.value as CategoryFilter);
              setEquipmentKind('all');
              setVisibleCount(PAGE_SIZE);
            }} className={selectClass}>
              <option value="all">All categories</option>
              {CODEX_CATEGORIES.map((key) => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Sourcebook filter</span>
            <select value={source} onChange={(event) => {
              setSource(event.target.value as SourceFilter);
              setVisibleCount(PAGE_SIZE);
            }} className={selectClass}>
              <option value="all">All records</option>
              <option value="enabled">Enabled sourcebooks</option>
              {SOURCEBOOKS.filter((book) => enabledSourcebooks.has(book.id)).map((book) => <option key={book.id} value={book.id}>{book.name}</option>)}
              <option value="unclassified">Source not recorded</option>
            </select>
          </label>
          {category === 'equipment' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-300">Equipment type</span>
              <select value={equipmentKind} onChange={(event) => {
                setEquipmentKind(event.target.value as EquipmentFilter);
                setVisibleCount(PAGE_SIZE);
              }} className={selectClass}>
                <option value="all">All equipment</option>
                {CODEX_EQUIPMENT_KINDS.map((key) => <option key={key} value={key}>{EQUIPMENT_LABELS[key]}</option>)}
              </select>
            </label>
          )}
        </div>
        {source === 'enabled' && (
          <p className="text-xs text-slate-400">Only records with a known, enabled sourcebook are shown. Untagged entries remain available under All records.</p>
        )}
      </section>

      <div className="flex items-center justify-between gap-2">
        <p role="status" aria-live="polite" className="text-sm text-slate-300">
          {results.length} {results.length === 1 ? 'entry' : 'entries'} found
        </p>
        <button type="button" onClick={resetFilters} className="min-h-11 px-2 text-sm font-semibold text-arc-gold hover:underline">
          Clear filters
        </button>
      </div>

      {results.length ? (
        <ul aria-label="Codex results" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.slice(0, visibleCount).map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                aria-label={'View ' + entry.name}
                onClick={() => {
                  hasOpenedEntry.current = true;
                  setSelectedId(entry.id);
                }}
                className="group flex h-full min-h-28 w-full items-start justify-between gap-3 rounded-xl border border-arc-border bg-arc-card p-4 text-left hover:border-arc-gold hover:bg-arc-cardHover focus-visible:outline-2 focus-visible:outline-arc-accent"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-arc-gold">{entryCategoryLabel(entry)}</p>
                  <p className="break-words text-base font-semibold text-slate-100">{entry.name}</p>
                  <p className="text-xs text-slate-400">{entrySourceLabel(entry)}</p>
                  {preview(entry) && <p className="line-clamp-2 text-xs leading-relaxed text-slate-300">{preview(entry)}</p>}
                </div>
                <ChevronRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-arc-gold" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <section className="rounded-xl border border-dashed border-arc-border bg-arc-card p-8 text-center">
          <h2 className="font-semibold text-slate-100">No matching entries</h2>
          <p className="mt-2 text-sm text-slate-400">Try a different search or clear the filters.</p>
        </section>
      )}

      <button type="button" onClick={() => { heading.current?.scrollIntoView({ block: 'start' }); heading.current?.focus({ preventScroll: true }); }}
        className="sticky bottom-20 lg:bottom-4 ml-auto block rounded-lg border border-arc-gold bg-arc-card px-4 py-3 text-sm font-semibold text-arc-gold shadow-lg">Return to top ↑</button>
      {results.length > visibleCount && (
        <div className="text-center">
          <button type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="min-h-11 rounded-lg border border-arc-border bg-arc-card px-5 text-sm font-semibold text-arc-gold hover:border-arc-gold">
            Show more
          </button>
        </div>
      )}
    </div>
  );
}
