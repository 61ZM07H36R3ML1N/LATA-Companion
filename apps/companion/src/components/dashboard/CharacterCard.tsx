import { ChevronRight, Shield } from 'lucide-react';

import CharacterPortrait from '../character/CharacterPortrait';
import type { CharacterSheet } from '../../types';

interface CharacterCardProps {
  character: CharacterSheet;
  onSelect: () => void;
}

export default function CharacterCard({
  character,
  onSelect,
}: CharacterCardProps) {
  const totalLevel = character.classes.reduce(
    (total, entry) => total + entry.level,
    0,
  );

  const classSummary = character.classes
    .map((entry) => `${entry.name} ${entry.level}`)
    .join(' / ');

  return (
    <article
      aria-label={`Active character: ${character.name}`}
      className="overflow-hidden rounded-xl border border-arc-border bg-arc-card"
    >
      <div className="flex items-start gap-3 p-4 sm:gap-4">
        {/* The real portrait stays outside the navigation button so that
            any portrait controls cannot become nested interactive elements. */}
        <div className="shrink-0 [&_.w-28]:!w-20 [&_.h-36]:!h-24 sm:[&_.w-28]:!w-24 sm:[&_.h-36]:!h-32">
          <CharacterPortrait
            key={character.id}
            characterId={character.id}
            editable={false}
          />
        </div>

        <div className="min-w-0 flex-1">
          <span className="inline-block rounded border border-arc-gold/40 bg-arc-gold/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-arc-gold">
            Level {totalLevel}
          </span>

          <h4 className="mt-2 break-words text-xl font-semibold leading-tight text-slate-100">
            {character.name}
          </h4>

          <p className="mt-1 break-words text-xs text-slate-400">
            {character.race}
          </p>

          <p className="mt-1 break-words text-sm text-slate-300">
            {classSummary || 'No class'}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2 border-t border-arc-border px-4 py-3 sm:grid-cols-4">
        <div className="min-w-0 rounded-lg bg-arc-bg px-3 py-2">
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Current HP
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-rose-300">
            {character.currentHp}
          </dd>
        </div>

        <div className="min-w-0 rounded-lg bg-arc-bg px-3 py-2">
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Current MP
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-sky-300">
            {character.currentMp}
          </dd>
        </div>

        <div className="min-w-0 rounded-lg bg-arc-bg px-3 py-2">
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Hero Points
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-arc-gold">
            {character.heroPoints}
          </dd>
        </div>

        <div className="min-w-0 rounded-lg bg-arc-bg px-3 py-2">
          <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            <Shield size={11} aria-hidden="true" /> Break Step
          </dt>
          <dd className="mt-1 text-xl font-bold tabular-nums text-amber-300">
            {character.breakStep}
          </dd>
        </div>
      </dl>

      <div className="border-t border-arc-border p-3">
        <button
          type="button"
          onClick={onSelect}
          aria-label={`Open sheet for ${character.name}`}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-arc-gold/60 bg-arc-gold/10 px-3 py-2 text-sm font-semibold text-arc-gold transition-colors hover:bg-arc-gold/20 focus-visible:outline-2 focus-visible:outline-arc-accent"
        >
          Open Sheet
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
