import { useState } from 'react';
import { Dice5 } from 'lucide-react';
import type { RollEvent } from '@lata/dice';

interface DiceRollerProps {
  onRoll: (sides: number, label: string, explodes?: boolean, count?: number) => void;
  history: readonly RollEvent[];
}

const DICE = [4, 6, 8, 10, 12, 20] as const;

export default function DiceRoller({ onRoll, history }: DiceRollerProps) {
  const latest = history[0];
  const [count, setCount] = useState(1);
  const [explodes, setExplodes] = useState(false);
  return (
    <section className="bg-arc-card p-3 rounded-lg border border-arc-border" aria-label="Dice roller">
      <div className="flex items-center justify-between mb-2 gap-2">
        <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 uppercase">
          <Dice5 size={14} className="text-arc-accent" aria-hidden="true" /> Dice Roller &amp; Explosions
        </span>
        
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">Dice count
          <input type="number" min={1} max={100} value={count} onChange={(event) => setCount(Number(event.target.value))}
            className="w-16 rounded border border-arc-border bg-arc-bg p-2" />
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={explodes} onChange={(event) => setExplodes(event.target.checked)} /> Exploding dice</label>
      </div>
      <div className="flex flex-wrap gap-2">
        {DICE.map((sides) => (
          <button key={sides} type="button" disabled={!Number.isSafeInteger(count) || count < 1 || count > 100} onClick={() => onRoll(sides, `${count}d${sides}`, explodes, count)}
            className="flex-1 min-w-[55px] min-h-11 bg-arc-bg hover:bg-arc-cardHover border border-arc-border rounded text-xs font-semibold hover:border-arc-accent transition-colors">
            d{sides}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {latest && (
          <div className="mt-2.5 space-y-2">
            <div className="p-2 bg-slate-950 rounded border border-arc-border flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-slate-400">{latest.label}:</span>
                <span className="text-slate-200 break-all">[{latest.rolls.join(', ')}]</span>
                {latest.exploded && <span className="text-amber-300">EXPLODED!</span>}
              </div>
              <div className="font-bold text-arc-accent text-sm">Total: {latest.total}</div>
            </div>
            {!!latest.breakdown?.length && (
              <div className="p-2 bg-slate-950 rounded border border-arc-border text-[11px] font-mono text-slate-400 space-y-1">
                {latest.breakdown.map((line, index) => <div key={index}>{line}</div>)}
              </div>
            )}
          </div>
        )}
      </div>
      {history.length > 1 && (
        <details className="mt-3 text-xs text-slate-300">
          <summary className="cursor-pointer">Previous rolls ({history.length - 1})</summary>
          <ol className="mt-2 space-y-1">
            {history.slice(1).map((event, index) => (
              <li key={index} className="flex justify-between gap-2 border-b border-arc-border py-1">
                <span className="break-words min-w-0">{event.label}</span>
                <span className="font-mono shrink-0">{event.total}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
