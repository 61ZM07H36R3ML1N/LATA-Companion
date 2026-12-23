import { useEffect, useState } from 'react';
import { MoreHorizontal, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import {
  COMPANION_NAVIGATION,
  type CompanionView,
} from '../../app/navigation';

interface CompanionNavigationProps {
  activeView: CompanionView;
  onNavigate: (view: CompanionView) => void;
}

export default function CompanionNavigation({
  activeView,
  onNavigate,
}: CompanionNavigationProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [navigationSize, setNavigationSize] = useState<'auto' | 'rail' | 'expanded'>(() => {
    try {
      const stored = localStorage.getItem('last-arc-navigation-size');
      return stored === 'rail' || stored === 'expanded' ? stored : 'auto';
    } catch { return 'auto'; }
  });
  useEffect(() => {
    try { localStorage.setItem('last-arc-navigation-size', navigationSize); } catch { /* Optional preference. */ }
  }, [navigationSize]);
  const primaryItems = COMPANION_NAVIGATION.filter((item) => ['home', 'characters', 'adventure'].includes(item.id));
  const moreItems = COMPANION_NAVIGATION.filter((item) => !primaryItems.some((primary) => primary.id === item.id));
  return (
    <>
      {/* Desktop sidebar */}
      <aside data-size={navigationSize} className="companion-sidebar hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col border-r border-arc-border bg-arc-card">
        <div className="flex justify-center p-2">
          <button type="button" className="navigation-expand min-h-11 min-w-11 rounded-lg border border-arc-border text-arc-gold" aria-label="Expand navigation" title="Expand navigation" onClick={() => setNavigationSize('expanded')}><PanelLeftOpen size={20} className="mx-auto" aria-hidden="true" /></button>
          <button type="button" className="navigation-collapse min-h-11 min-w-11 rounded-lg border border-arc-border text-arc-gold" aria-label="Collapse navigation" title="Collapse navigation" onClick={() => setNavigationSize('rail')}><PanelLeftClose size={20} className="mx-auto" aria-hidden="true" /></button>
        </div>

        {/* Branding */}
        <div className="navigation-detail border-b border-arc-border px-6 py-6">
          <p className="text-center text-xs tracking-[0.4em] text-arc-gold">
            ✦
          </p>

          <h1 className="mt-2 text-center font-serif text-2xl font-bold tracking-[0.15em] text-slate-100">
            LAST ARC
          </h1>

          <p className="mt-1 text-center text-[10px] uppercase tracking-[0.25em] text-slate-400">
            Tactics Analogue
          </p>

          <p className="mt-3 text-center text-[10px] uppercase tracking-[0.3em] text-arc-gold">
            Companion
          </p>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Desktop navigation"
          className="navigation-items flex-1 space-y-2 overflow-y-auto p-2"
        >
          {COMPANION_NAVIGATION.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;

            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                onClick={() => onNavigate(item.id)}
                className={`
                  navigation-item flex min-h-12 w-full items-center gap-3
                  rounded-lg border px-4 py-3 text-left
                  text-sm font-medium transition-colors
                  focus-visible:outline-2
                  focus-visible:outline-arc-accent
                  ${
                    active
                      ? 'border-arc-gold/50 bg-arc-gold/10 text-arc-gold'
                      : 'border-transparent text-slate-400 hover:bg-arc-cardHover hover:text-slate-100'
                  }
                `}
              >
                <Icon size={19} className="shrink-0" aria-hidden="true" />

                <span className="navigation-detail">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Development version */}
        <div className="navigation-detail border-t border-arc-border p-5">
          <p className="text-xs font-semibold text-arc-gold">
            Project Rebirth
          </p>

          <p className="mt-1 text-[10px] text-slate-500">
            LATA Companion 2.0
          </p>
        </div>
      </aside>

      {/* Mobile navigation */}
      <nav
        aria-label="Mobile navigation"
        className="
          companion-mobile-nav fixed inset-x-0 bottom-0 z-50
          border-t border-arc-border
          bg-arc-bg/95 backdrop-blur-xl
          pb-[env(safe-area-inset-bottom)]
          lg:hidden
        "
      >
        {moreOpen && <div className="navigation-more absolute bottom-full right-2 mb-2 w-52 rounded-xl border border-arc-border bg-arc-card p-2 shadow-xl" aria-label="More navigation">
          {moreItems.map((item) => <button key={item.id} type="button" aria-current={activeView === item.id ? 'page' : undefined}
            onClick={() => { onNavigate(item.id); setMoreOpen(false); }}
            className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-arc-cardHover"><item.icon size={18} aria-hidden="true" />{item.label}</button>)}
        </div>}
        <div className="navigation-compact grid grid-cols-4 min-[520px]:hidden">
          {primaryItems.map((item) => <button key={item.id} type="button"
            aria-current={activeView === item.id ? 'page' : undefined} onClick={() => { setMoreOpen(false); onNavigate(item.id); }}
            className={'flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 text-[10px] ' + (activeView === item.id ? 'text-arc-gold' : 'text-slate-400')}>
            <item.icon size={21} aria-hidden="true" />{item.label}</button>)}
          <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}
            className={'flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] ' + (moreItems.some(item => item.id === activeView) ? 'text-arc-gold' : 'text-slate-400')}><MoreHorizontal size={21} aria-hidden="true" />More</button>
        </div>
        <div className="navigation-full hidden min-[520px]:flex">
          {COMPANION_NAVIGATION.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;

            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={`
                  flex min-h-16 min-w-0 flex-1
                  flex-col items-center justify-center
                  gap-1 px-2 py-2 text-[10px]
                  font-medium transition-colors
                  focus-visible:outline-2
                  focus-visible:outline-arc-accent
                  ${
                    active
                      ? 'text-arc-gold'
                      : 'text-slate-400'
                  }
                `}
              >
                <Icon size={21} aria-hidden="true" />

                <span className="whitespace-nowrap">
                  {item.id === 'studio'
                    ? 'Studio'
                    : item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
