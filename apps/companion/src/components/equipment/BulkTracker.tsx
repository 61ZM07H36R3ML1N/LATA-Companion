import { Package, ShieldAlert } from 'lucide-react';
import { RACES } from '@lata/game-data';
import type { CharacterSheet } from '../../types';
import { getBulkSummary, getCarryingStrength } from '../../engine/equipmentInventory';

export default function BulkTracker({ sheet }: { sheet: CharacterSheet }) {
  const bulk = getBulkSummary(sheet, getCarryingStrength(sheet, RACES));
  const colour = bulk.status === 'normal' ? 'text-emerald-300'
    : bulk.status === 'encumbered' ? 'text-amber-300' : 'text-rose-300';

  return (
    <section aria-label="Carrying capacity" className="space-y-2 rounded-xl border border-arc-border bg-arc-card p-4">
      <p className="flex items-center gap-2 text-xs font-semibold text-slate-400">
        <Package size={15} aria-hidden="true" /> Carrying bulk
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-serif text-xl font-semibold text-slate-100">{bulk.total} / {bulk.comfortable}</p>
        <p className={'flex items-center gap-1 text-xs font-semibold ' + colour}>
          {bulk.status !== 'normal' && <ShieldAlert size={14} aria-hidden="true" />}
          {bulk.status === 'normal' ? 'Within normal bulk' : bulk.status === 'encumbered' ? 'Encumbered by bulk' : 'Overencumbered by bulk'}
        </p>
      </div>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-arc-bg">
        <div className={'h-full rounded-full ' + (bulk.status === 'normal' ? 'bg-emerald-500' : bulk.status === 'encumbered' ? 'bg-amber-500' : 'bg-rose-500')}
          style={{ width: Math.max(0, Math.min(100, bulk.total / Math.max(1, bulk.comfortable) * 100)) + '%' }} />
      </div>
      <p className="text-xs text-slate-400">Normal limit: STR + 5. Overencumbered above {bulk.overencumberedAt}.</p>
      {bulk.status === 'encumbered' && <p className="text-xs text-amber-300">Speed is reduced to three quarters of normal; flight and hover are unavailable.</p>}
      {bulk.status === 'overencumbered' && <p className="text-xs text-rose-300">Speed is 0 and the character is flat-footed.</p>}
      {bulk.unknownBulk > 0 && <p className="text-xs text-amber-300">{bulk.unknownBulk} item(s) have invalid or missing bulk and are not counted.</p>}
    </section>
  );
}
