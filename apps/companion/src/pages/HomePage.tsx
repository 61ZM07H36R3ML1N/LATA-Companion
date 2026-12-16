import { ArrowRight, UserRoundPlus } from 'lucide-react';

import CharacterCard from '../components/dashboard/CharacterCard';

import {
  COMPANION_NAVIGATION,
  type CompanionView,
} from '../app/navigation';

import type { CharacterSheet } from '../types';

interface HomePageProps {
  character: CharacterSheet | null;
  onNavigate: (view: CompanionView) => void;
}

export default function HomePage({
  character,
  onNavigate,
}: HomePageProps) {
  const shortcuts = COMPANION_NAVIGATION.filter(
    (item) =>
      item.id === 'characters' ||
      item.id === 'adventure' ||
      item.id === 'equipage' ||
      item.id === 'codex',
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">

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
            Create your character, prepare for battle,
            and continue your journey through Val’Daera.
          </p>

          <button
            type="button"
            onClick={() =>
              onNavigate(character ? 'adventure' : 'studio')
            }
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-arc-gold bg-arc-gold/10 px-4 py-2 text-sm font-semibold text-arc-gold hover:bg-arc-gold/20"
          >
            {character
              ? 'Continue Adventure'
              : 'Begin Your Journey'}

            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Active character */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-slate-100">
          Your Adventurer
        </h2>

        {character ? (
          <CharacterCard
            character={character}
            onSelect={() => onNavigate('characters')}
          />
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="flex min-h-32 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-arc-border bg-arc-card p-6 text-arc-gold hover:border-arc-gold"
          >
            <UserRoundPlus size={28} aria-hidden="true" />

            <span className="text-sm font-semibold">
              Create Your First Character
            </span>
          </button>
        )}
      </section>

      {/* Companion shortcuts */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-slate-100">
          Your Companion
        </h2>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {shortcuts.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="flex flex-col items-start gap-3 rounded-xl border border-arc-border bg-arc-card p-4 text-left transition-colors hover:border-arc-gold hover:bg-arc-cardHover"
              >
                <Icon
                  size={26}
                  className="text-arc-gold"
                  aria-hidden="true"
                />

                <span className="font-semibold text-slate-100">
                  {item.label}
                </span>

                <span className="text-xs leading-relaxed text-slate-400">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}