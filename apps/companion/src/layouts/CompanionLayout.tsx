import type { ReactNode } from 'react';

import {
  Settings,
  Shield,
} from 'lucide-react';

import CompanionNavigation from '../components/navigation/CompanionNavigation';

import {
  COMPANION_NAVIGATION,
  type CompanionView,
} from '../app/navigation';

declare const __APP_VERSION__: string;

interface CompanionLayoutProps {
  activeView: CompanionView;
  onNavigate: (view: CompanionView) => void;
  children: ReactNode;
}

export default function CompanionLayout({
  activeView,
  onNavigate,
  children,
}: CompanionLayoutProps) {
  const currentPage = COMPANION_NAVIGATION.find(
    (item) => item.id === activeView,
  );

  return (
    <div className={'companion-shell min-h-dvh bg-arc-bg text-slate-100' + (activeView === 'adventure' ? ' companion-shell--adventure' : '')}>

      <div className="flex min-h-dvh">

        <CompanionNavigation
          activeView={activeView}
          onNavigate={onNavigate}
        />

        <div className="flex min-w-0 flex-1 flex-col">

          {/* Application header */}
          <header
            className="
              companion-header sticky top-0 z-30
              flex min-h-16 items-center justify-between
              gap-4 border-b border-arc-border
              bg-arc-bg/95 px-4 backdrop-blur-xl
              sm:px-6 lg:px-8
            "
          >
            <div className="flex min-w-0 items-center gap-3">

              <Shield
                size={23}
                className="shrink-0 text-arc-gold lg:hidden"
                aria-hidden="true"
              />

              <div className="min-w-0">
                <p className="truncate text-xs uppercase tracking-widest text-slate-500">
                  LATA Companion
                </p>

                <h2 className="truncate text-lg font-semibold text-slate-100">
                  {currentPage?.label ?? 'Companion'}
                </h2>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <span className="hidden rounded-md border border-arc-border px-2 py-1 text-[10px] text-slate-400 sm:inline">
                {__APP_VERSION__}
              </span>

              <button
                type="button"
                aria-label="Open settings"
                onClick={() => onNavigate('settings')}
                className="
                  flex h-11 w-11 items-center justify-center
                  rounded-lg border border-arc-border
                  text-slate-400 transition-colors
                  hover:border-arc-gold hover:text-arc-gold
                  focus-visible:outline-2
                  focus-visible:outline-arc-accent
                "
              >
                <Settings size={19} aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Page content */}
          <main
            id="companion-content"
            className={'companion-main mx-auto w-full min-w-0 flex-1 p-3 sm:p-4 lg:p-6' + (activeView === 'adventure' ? ' companion-main--adventure' : ' max-w-[1440px]')}
          >
            {children}
          </main>

          {/* Application footer */}
          <footer className="companion-footer border-t border-arc-border bg-arc-card/40 px-6 py-8 text-center">
            <div className="mx-auto max-w-xl space-y-3">

              <p className="font-serif text-sm tracking-widest text-arc-gold">
                LAST ARC
              </p>

              <p className="text-xs text-slate-400">
                Designed, Engineered &amp; Maintained by{' '}
                <span className="font-semibold text-arc-gold">
                  Brian T Jamiel (6R3M)
                </span>
              </p>

              <div className="mx-auto h-px w-16 bg-arc-border" />

              <p className="text-xs text-slate-400">
                Last Arc: Tactics Analogue created
                &amp; developed by{' '}
                <span className="font-semibold text-arc-gold">
                  GobZoblin
                </span>
              </p>

              <p className="text-[10px] leading-relaxed text-slate-500">
                This is an independent, unofficial,
                fan-made companion application for
                Last Arc: Tactics Analogue.
                It is not officially affiliated with,
                endorsed by, or sponsored by the game's
                creators or publishers. All rights to
                the original tabletop game and its
                intellectual property remain with
                their respective owners.
              </p>

              <p className="text-[10px] text-slate-500">
                Project Rebirth · {__APP_VERSION__}
              </p>

            </div>
          </footer>

          {/* Reserve space for mobile navigation */}
          <div
            className="companion-nav-spacer h-[calc(4rem+env(safe-area-inset-bottom))] lg:hidden"
            aria-hidden="true"
          />

        </div>
      </div>
    </div>
  );
}
