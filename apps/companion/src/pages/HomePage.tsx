import { useMemo, useState } from 'react';
import { ArrowRight, UserRoundPlus, Users } from 'lucide-react';

import CharacterCard from '../components/dashboard/CharacterCard';

import {
  COMPANION_NAVIGATION,
  type CompanionView,
} from '../app/navigation';

import { useCharacterStore } from '../store/useCharacterStore';
import { summarizeCharacter } from '../types/roster';
import type { CharacterSheet } from '../types';

interface HomePageProps {
  character: CharacterSheet | null;
  onNavigate: (view: CompanionView) => void;
  // Optional for compatibility with the existing App shell.
  onOpenCharacter?: (characterId: string) => void;
}

const MAX_RECENT_CHARACTERS = 3;

const shortcuts = COMPANION_NAVIGATION.filter(
  (item) =>
    item.id === 'studio' ||
    item.id === 'adventure' ||
    item.id === 'equipage' ||
    item.id === 'codex',
);

export default function HomePage({
  character,
  onNavigate,
  onOpenCharacter,
}: HomePageProps) {
  const roster = useCharacterStore((state) => state.roster);
  const selectCharacter = useCharacterStore((state) => state.selectCharacter);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const count = Object.keys(roster.characters).length;

  const recentCharacters = useMemo(
    () => Object.values(roster.characters)
      .filter((record) => record.id !== roster.activeCharacterId)
      .sort((a, b) =>
        (b.lastPlayedAt ?? b.updatedAt).localeCompare(a.lastPlayedAt ?? a.updatedAt) ||
        a.sheet.name.localeCompare(b.sheet.name) ||
        a.id.localeCompare(b.id),
      )
      .slice(0, MAX_RECENT_CHARACTERS)
      .map(summarizeCharacter),
    [roster.characters, roster.activeCharacterId],
  );

  const handleOpenActiveCharacter = () => {
    if (!character) return;

    if (onOpenCharacter) {
      onOpenCharacter(character.id);
    } else {
      onNavigate('characters');
    }
  };

  const handleSwitchCharacter = (id: string, name: string) => {
    try {
      selectCharacter(id);
      setFeedback({ kind: 'success', message: `${name} is now your active character.` });
    } catch (error: unknown) {
      setFeedback({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Unable to switch characters.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-7">

      {/* Welcome */}
      <section className="relative overflow-hidden rounded-2xl border border-arc-border bg-arc-card">
        <img
          src="/branding/cover.webp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />

        <div className="relative bg-gradient-to-r from-slate-950/95 to-transparent p-6 sm:p-10">
          <p className="text-xs uppercase tracking-[0.25em] text-arc-gold">
            Welcome, Adventurer
          </p>

          <h1 className="mt-3 font-serif text-3xl font-bold text-white sm:text-4xl">
            Every legend begins somewhere.
          </h1>

          <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
            {character
              ? `Continue your journey through Val’Daera as ${character.name}.`
              : 'Create or import a character and begin your journey through Val’Daera.'}
          </p>

          <button
            type="button"
            onClick={() => onNavigate(character ? 'adventure' : 'characters')}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-arc-gold bg-arc-gold/10 px-4 py-2 text-sm font-semibold text-arc-gold hover:bg-arc-gold/20"
          >
            {character ? 'Continue Adventure' : 'Begin Your Journey'}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Active character and roster */}
      <section aria-labelledby="home-roster-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="home-roster-heading" className="font-serif text-xl font-semibold text-slate-100">
              Your Characters
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {count} saved {count === 1 ? 'character' : 'characters'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('characters')}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-arc-border bg-arc-card px-3 py-2 text-xs font-semibold text-arc-gold transition-colors hover:border-arc-gold"
          >
            <Users size={16} aria-hidden="true" />
            Manage Roster
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>

        {feedback && (
          <p
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-3 py-2 text-xs ${
              feedback.kind === 'error'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {feedback.message}
          </p>
        )}

        {character ? (
          <div className={`grid gap-3 ${recentCharacters.length ? 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]' : ''}`}>
            <div className="min-w-0 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-arc-gold">
                Active Character
              </h3>
              <CharacterCard
                key={character.id}
                character={character}
                onSelect={handleOpenActiveCharacter}
              />
            </div>

            {recentCharacters.length > 0 && (
              <div className="min-w-0 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Quick Switch
                </h3>

                <ul className="space-y-2">
                  {recentCharacters.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        aria-label={`Switch to ${entry.name}`}
                        onClick={() => handleSwitchCharacter(entry.id, entry.name)}
                        className="flex w-full items-center gap-3 rounded-xl border border-arc-border bg-arc-card p-3 text-left transition-colors hover:border-arc-gold hover:bg-arc-cardHover"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-slate-100">
                            {entry.name}
                          </p>
                          <p className="mt-1 break-words text-xs text-slate-400">
                            {entry.race} · {entry.classes.map((c) => `${c.name} ${c.level}`).join(' / ')}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-arc-gold">
                          Lv. {entry.totalLevel}
                        </span>
                        <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-slate-400" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-arc-border bg-arc-card p-6 text-center">
            <UserRoundPlus size={28} className="text-arc-gold" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-100">Your roster is empty</h3>
            <p className="max-w-sm text-xs leading-relaxed text-slate-400">
              Open your roster to create a character or import an existing Last Arc or Foundry backup.
            </p>
          </div>
        )}
      </section>

      {/* Companion shortcuts */}
      <section aria-labelledby="home-workspaces-heading" className="space-y-3">
        <h2 id="home-workspaces-heading" className="font-serif text-xl font-semibold text-slate-100">
          Your Companion
        </h2>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {shortcuts.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                aria-label={`Open ${item.label}`}
                onClick={() => onNavigate(item.id)}
                className="flex min-w-0 flex-col items-start gap-3 rounded-xl border border-arc-border bg-arc-card p-4 text-left transition-colors hover:border-arc-gold hover:bg-arc-cardHover"
              >
                <Icon size={26} className="text-arc-gold" aria-hidden="true" />
                <span className="font-semibold text-slate-100">{item.label}</span>
                <span className="text-xs leading-relaxed text-slate-400">{item.description}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
