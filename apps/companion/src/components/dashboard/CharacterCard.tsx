import {
  ChevronRight,
  UserRound,
  Shield,
} from 'lucide-react';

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
    <button
      type="button"
      onClick={onSelect}
      className="
        group flex w-full items-center gap-4
        rounded-xl border border-arc-border
        bg-arc-card p-4 text-left
        transition-colors
        hover:border-arc-gold
        hover:bg-arc-cardHover
        focus-visible:outline-2
        focus-visible:outline-arc-accent
      "
    >
      <div
        className="
          flex h-20 w-16 shrink-0
          items-center justify-center
          rounded-lg border border-arc-border
          bg-arc-bg text-arc-gold
        "
      >
        <UserRound size={32} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="truncate text-lg font-semibold text-slate-100">
          {character.name}
        </h3>

        <p className="text-xs text-slate-400">
          {character.race} · Level {totalLevel}
        </p>

        <p className="text-xs text-slate-300">
          {classSummary}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <span className="text-xs text-rose-300">
            HP {character.currentHp}
          </span>

          <span className="text-xs text-sky-300">
            MP {character.currentMp}
          </span>

          <span className="flex items-center gap-1 text-xs text-amber-300">
            <Shield size={12} aria-hidden="true" />
            Break {character.breakStep}
          </span>
        </div>
      </div>

      <ChevronRight
        size={20}
        aria-hidden="true"
        className="shrink-0 text-arc-gold"
      />
    </button>
  );
}