import { useMemo, useState } from 'react';
import { ChevronRight, Coins, Package, Search, Shield, ShoppingBag } from 'lucide-react';
import { EQUIPMENT_CATALOG } from '../data/equipmentCatalog';
import BulkTracker from '../components/equipment/BulkTracker';
import {
  EQUIPPED_SLOTS,
  SLOT_LABELS,
  acquireEquipment,
  compatibleSlots,
  discardInventoryItem,
  equipInventoryItem,
  equipmentSnapshot,
  purchaseBlockReason,
  shopStockChance,
  unequipItem,
  type AcquisitionMode,
  type EquipmentListing,
} from '../engine/equipmentInventory';
import { useCharacterStore } from '../store/useCharacterStore';
import type { CharacterSheet, Equipment } from '../types';

type EquipageView = 'inventory' | 'merchant';
type Category = EquipmentListing['kind'] | 'all';

const CATEGORY_LABELS: Record<EquipmentListing['kind'], string> = {
  weapon: 'Weapons',
  armor: 'Armour',
  shield: 'Shields',
  mask: 'Masks',
  tome: 'Tomes',
  instrument: 'Instruments',
};

const primaryButton = 'min-h-11 rounded-lg border border-arc-gold bg-arc-gold/10 px-4 py-2 text-sm font-semibold text-arc-gold hover:bg-arc-gold/20 disabled:cursor-not-allowed disabled:opacity-40';
const secondaryButton = 'min-h-11 rounded-lg border border-arc-border bg-arc-bg px-3 py-2 text-sm font-semibold text-slate-200 hover:border-arc-gold';
const inputClass = 'min-h-11 w-full rounded-lg border border-arc-border bg-arc-bg px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-arc-accent';

export default function EquipagePage() {
  const { sheet, hasCharacter } = useCharacterStore();
  if (!hasCharacter) {
    return (
      <section className="rounded-xl border border-arc-border bg-arc-card p-6">
        <h1 className="font-serif text-2xl font-semibold text-slate-100">Equipage</h1>
        <p className="mt-2 text-sm text-slate-400">Select or create a character before managing equipment.</p>
      </section>
    );
  }
  return <ActiveEquipage key={sheet.id} sheet={sheet} />;
}

function ItemStats({ item }: { item: Readonly<Equipment> }) {
  const stats = [
    item.damageDice ? 'Damage: ' + item.damageDice + (item.damageType ? ' ' + item.damageType : '') : null,
    item.atkBonus !== undefined ? 'Attack / block bonus: ' + item.atkBonus : null,
    item.reflexBonus !== undefined ? 'Reflex bonus: ' + item.reflexBonus : null,
    item.dr !== undefined ? 'DR: ' + item.dr : null,
    item.maxAgiBonus !== undefined ? 'Max AGI bonus: ' + item.maxAgiBonus : null,
    item.checkPenalty !== undefined ? 'Check penalty: ' + item.checkPenalty : null,
    item.performanceBonus !== undefined ? 'Performance bonus: ' + item.performanceBonus : null,
  ].filter((stat): stat is string => stat !== null);
  return (
    <div className="space-y-2 text-xs text-slate-300">
      {stats.length > 0 && <p>{stats.join(' · ')}</p>}
      {item.specialText && <details><summary className="cursor-pointer text-arc-gold">Special properties</summary><p className="mt-2 whitespace-pre-wrap leading-relaxed">{item.specialText}</p></details>}
    </div>
  );
}

function ActiveEquipage({ sheet }: { sheet: CharacterSheet }) {
  const [view, setView] = useState<EquipageView>('inventory');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const snapshot = equipmentSnapshot(sheet);
  const inventory = sheet.inventory ?? [];
  const gold = sheet.gold;

  // Read the current character for every transaction; HP, notes, gold and
  // other updates made since the render are never replaced by stale data.
  function transact(change: (current: CharacterSheet) => CharacterSheet, success: string): boolean {
    setError(null);
    setMessage(null);
    try {
      const current = useCharacterStore.getState();
      if (!current.hasCharacter || current.sheet.id !== sheet.id) {
        throw new Error('Character changed. Select the character again before managing equipment.');
      }
      current.updateCharacter(change(current.sheet));
      setMessage(success);
      return true;
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Unable to update equipment.');
      return false;
    }
  }

  function acquire(listing: EquipmentListing, mode: AcquisitionMode, stockConfirmed: boolean): boolean {
    if (mode === 'loot' && !window.confirm('Record one ' + listing.item.name + ' as awarded loot or crafted equipment? No gold will be spent.')) {
      return false;
    }
    return transact(
      (current) => acquireEquipment(current, listing, mode, stockConfirmed),
      mode === 'purchase' ? 'Purchased ' + listing.item.name + ' for ' + listing.cost + ' GP.'
        : 'Recorded ' + listing.item.name + ' in inventory.',
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className={"flex flex-wrap items-end justify-between gap-3" + (view === "merchant" ? " sticky top-16 z-20 bg-arc-bg py-2" : "")}>
        <div>
          <h1 className="font-serif text-3xl font-bold text-slate-100">Equipage</h1>
          <p className="mt-1 text-sm text-slate-400">{sheet.name} · Equipment and inventory</p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-arc-gold/30 bg-arc-card px-4 py-3">
          <Coins size={23} className="text-arc-gold" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-400">Available gold</p>
            <p className="text-xl font-semibold text-arc-gold tabular-nums">{Number.isFinite(gold) ? gold.toLocaleString() : 'Invalid'} GP</p>
          </div>
        </div>
        {view === 'merchant' && message && <div role="status" className="basis-full flex items-center justify-between gap-2 text-sm text-emerald-300">{message}
          <button type="button" aria-label="Dismiss notification" className="p-2" onClick={() => setMessage(null)}>✕</button>
        </div>}
      </header>

      <BulkTracker sheet={sheet} />

      <nav aria-label="Equipage views" className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={view === 'inventory'} onClick={() => setView('inventory')}
          className={view === 'inventory' ? primaryButton : secondaryButton}>
          <span className="flex items-center justify-center gap-2"><Package size={17} aria-hidden="true" /> Inventory &amp; loadout</span>
        </button>
        <button type="button" aria-pressed={view === 'merchant'} onClick={() => setView('merchant')}
          className={view === 'merchant' ? primaryButton : secondaryButton}>
          <span className="flex items-center justify-center gap-2"><ShoppingBag size={17} aria-hidden="true" /> Merchant</span>
        </button>
      </nav>

      {error && <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      {view !== "merchant" && message && <div role="status" className="sticky top-40 z-20 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-arc-card p-3 text-sm text-emerald-300">{message}<button type="button" onClick={() => setMessage(null)} aria-label="Dismiss notification" className="p-2">✕</button></div>}

      {view === 'inventory' ? (
        <div className="space-y-5">
          <section className="space-y-3" aria-label="Equipped items">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-slate-100"><Shield size={20} className="text-arc-gold" aria-hidden="true" /> Loadout</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {EQUIPPED_SLOTS.map((slot) => {
                const item = sheet.equipped?.[slot];
                return (
                  <div key={slot} className="flex flex-col gap-2 rounded-xl border border-arc-border bg-arc-card p-4">
                    <p className="text-xs font-semibold text-arc-gold">{SLOT_LABELS[slot]}</p>
                    {item ? (
                      <>
                        <p className="break-words font-semibold text-slate-100">{item.name}</p>
                        <p className="text-xs text-slate-400">Bulk {item.bulk}</p>
                        <ItemStats item={item} />
                        <button type="button" aria-label={'Unequip ' + SLOT_LABELS[slot]}
                          onClick={() => transact(
                            (current) => unequipItem(current, slot, snapshot),
                            item.name + ' returned to inventory.',
                          )} className={secondaryButton + ' mt-auto'}>Unequip</button>
                      </>
                    ) : <p className="text-sm text-slate-400">Empty</p>}
                  </div>
                );
              })}
            </div>
          </section>
          <section className="space-y-3" aria-label="Carried items">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold text-slate-100">Inventory</h2>
              <p className="text-xs text-slate-400">{inventory.length} unequipped {inventory.length === 1 ? 'item' : 'items'}</p>
            </div>
            {inventory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-arc-border bg-arc-card p-6 text-center">
                <p className="text-sm text-slate-300">Your inventory is empty.</p>
                <button className={primaryButton + ' mt-3'} type="button" onClick={() => setView('merchant')}>Browse merchant</button>
              </div>
            ) : (
              <ul className="space-y-2">
                {inventory.map((item, index) => {
                  const slots = compatibleSlots(item, sheet);
                  return (
                    <li key={item.id + ':' + index} className="space-y-3 rounded-xl border border-arc-border bg-arc-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words font-semibold text-slate-100">{item.name}</p>
                          <p className="text-xs text-slate-400">{item.slot} · Bulk {item.bulk}</p>
                        </div>
                        <button type="button" aria-label={'Discard ' + item.name}
                          onClick={() => {
                            if (!window.confirm('Discard one ' + item.name + ' permanently? This does not refund gold.')) return;
                            transact((current) => discardInventoryItem(current, index, snapshot), 'Discarded ' + item.name + '.');
                          }} className="min-h-11 rounded-lg px-3 text-xs text-rose-300 hover:bg-rose-500/10">
                          Discard
                        </button>
                      </div>
                      <ItemStats item={item} />
                      <div className="flex flex-wrap gap-2">
                        {slots.map((slot) => (
                          <button key={slot} type="button" aria-label={'Equip ' + item.name + ' in ' + SLOT_LABELS[slot]}
                            onClick={() => transact(
                              (current) => equipInventoryItem(current, index, slot, snapshot),
                              'Equipped ' + item.name + ' in ' + SLOT_LABELS[slot] + '.',
                            )} className={secondaryButton}>
                            {sheet.equipped?.[slot] ? 'Replace ' : 'Equip in '}{SLOT_LABELS[slot]}
                          </button>
                        ))}
                        {slots.length === 0 && <p className="text-xs text-slate-400">No compatible slot is recorded.</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <Merchant sheet={sheet} onAcquire={acquire} />
      )}
    </div>
  );
}

function Merchant({
  sheet,
  onAcquire,
}: {
  sheet: CharacterSheet;
  onAcquire: (listing: EquipmentListing, mode: AcquisitionMode, stockConfirmed: boolean) => boolean;
}) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Category>('all');
  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [sort, setSort] = useState("type");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [stockConfirmed, setStockConfirmed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  const results = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return EQUIPMENT_CATALOG.filter((listing) => {
      if (kind !== 'all' && listing.kind !== kind) return false;
      if (onlyAffordable && (!Number.isFinite(listing.cost) || !Number.isFinite(sheet.gold) || listing.cost < 0 || listing.cost > sheet.gold)) return false;
      const searchable = [listing.item.name, listing.kind, listing.summary, listing.availability, listing.item.specialText].join(' ').toLowerCase();
      return tokens.every((token) => searchable.includes(token));
    }).sort((a, b) => sort === 'name' ? a.item.name.localeCompare(b.item.name)
      : sort === 'price' ? a.cost - b.cost || a.item.name.localeCompare(b.item.name)
      : a.kind.localeCompare(b.kind) || a.cost - b.cost || a.item.name.localeCompare(b.item.name));
  }, [query, kind, onlyAffordable, sheet.gold, sort]);

  function changeFilters() {
    setVisibleCount(24);
    setSelectedKey(null);
    setStockConfirmed(false);
  }

  return (
    <section className="space-y-4" aria-label="Merchant catalogue">
      <div className="space-y-4 rounded-xl border border-arc-border bg-arc-card p-4">
        <h2 className="font-serif text-xl font-semibold text-slate-100">Merchant catalogue</h2>
        <p className="text-sm text-slate-400">Browse listed market prices. Confirm stock for non-common items with your GM before buying; legendary and epic equipment must be acquired outside shops.</p>
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="equipage-search" className="mb-1 block text-xs font-semibold text-slate-300">Search equipment</label>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-slate-400" aria-hidden="true" />
              <input type="search" id="equipage-search" value={query}
                onChange={(event) => { setQuery(event.target.value); changeFilters(); }}
                placeholder="Find weapons, armour, tomes..."
                className={inputClass + ' pl-10'} />
            </div>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">Equipment type</span>
            <select className={inputClass} value={kind}
              onChange={(event) => { setKind(event.target.value as Category); changeFilters(); }}>
              <option value="all">All equipment</option>
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-300">Sort equipment</span>
          <select value={sort} className={inputClass} onChange={(event) => { setSort(event.target.value); changeFilters(); }}>
            <option value="type">Type, then value</option>
            <option value="price">Value (low to high)</option>
            <option value="name">Name</option>
          </select>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={onlyAffordable}
            onChange={(event) => { setOnlyAffordable(event.target.checked); changeFilters(); }}
            className="h-4 w-4 accent-amber-400" />
          Within my budget
        </label>
      </div>
      <p className="text-xs text-slate-400" aria-live="polite">{results.length} catalogue {results.length === 1 ? 'item' : 'items'}</p>
      {results.length === 0 && <p className="rounded-xl border border-dashed border-arc-border bg-arc-card p-6 text-center text-sm text-slate-400">No matching equipment.</p>}
      <ul className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {results.slice(0, visibleCount).map((listing) => {
          const expanded = selectedKey === listing.key;
          const chance = shopStockChance(listing.availability);
          const reason = purchaseBlockReason(sheet, listing, expanded && stockConfirmed);
          return (
            <li key={listing.key} className="rounded-xl border border-arc-border bg-arc-card p-4">
              <button type="button" aria-label={'View ' + listing.item.name} aria-expanded={expanded}
                onClick={() => { setSelectedKey(expanded ? null : listing.key); setStockConfirmed(false); }}
                className="flex min-h-11 w-full items-start justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-arc-accent">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-slate-400">{CATEGORY_LABELS[listing.kind]}</p>
                  <p className="break-words text-base font-semibold text-slate-100">{listing.item.name}</p>
                  <p className="text-sm font-semibold text-arc-gold">{Number.isFinite(listing.cost) && listing.cost >= 0 ? listing.cost.toLocaleString() + ' GP' : 'Price not recorded'}</p>
                  <p className="text-xs text-slate-300">{listing.availability || 'Availability not recorded'} · Bulk {listing.item.bulk}</p>
                  <p className="text-xs leading-relaxed text-slate-400">{listing.summary}</p>
                </div>
                <ChevronRight size={18} className={'mt-1 shrink-0 text-arc-gold ' + (expanded ? 'rotate-90' : '')} aria-hidden="true" />
              </button>
              {expanded && (
                <div className="mt-3 space-y-3 border-t border-arc-border pt-3">
                  <ItemStats item={listing.item} />
                  <p className="text-xs text-slate-300">
                    {chance === null ? 'Shop stock chance not recorded.' : chance === 0 ? 'Not available in shops.' : 'Shop stock chance: ' + chance + '%. '}
                    {chance !== null && chance > 0 && chance < 100 && 'Roll d% in play and confirm the result.'}
                  </p>
                  {chance !== null && chance > 0 && chance < 100 && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-slate-300">
                      <input type="checkbox" checked={stockConfirmed} onChange={(event) => setStockConfirmed(event.target.checked)} className="h-4 w-4 accent-amber-400" />
                      GM confirmed this item is in stock
                    </label>
                  )}
                  {reason && <p className="text-xs text-amber-300">{reason}</p>}
                  <button type="button" disabled={reason !== null}
                    aria-label={'Buy ' + listing.item.name}
                    onClick={() => {
                      if (onAcquire(listing, 'purchase', stockConfirmed)) setStockConfirmed(false);
                    }} className={primaryButton + ' w-full'}>
                    Buy for {listing.cost} GP
                  </button>
                  <button type="button" aria-label={'Record loot ' + listing.item.name}
                    onClick={() => onAcquire(listing, 'loot', false)}
                    className={secondaryButton + ' w-full'}>Record awarded item</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {results.length > visibleCount && (
        <div className="text-center">
          <button className={secondaryButton} type="button" onClick={() => setVisibleCount((count) => count + 24)}>Show more equipment</button>
        </div>
      )}
    </section>
  );
}
