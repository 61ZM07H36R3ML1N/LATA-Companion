import { resolveEquippedWeaponSkills } from './equipmentWeaponSkills';
import { getSizeRank } from './characterSize';
import type { CharacterSheet, Equipment } from '../types';

export const EQUIPPED_SLOTS = [
  'mainHand', 'offHand', 'armor', 'mask', 'tome', 'instrument',
  'accessory1', 'accessory2',
] as const satisfies readonly (keyof CharacterSheet['equipped'])[];

export type EquippedSlot = (typeof EQUIPPED_SLOTS)[number];

export const SLOT_LABELS: Record<EquippedSlot, string> = {
  mainHand: 'Main hand',
  offHand: 'Off hand',
  armor: 'Armour',
  mask: 'Mask',
  tome: 'Tome',
  instrument: 'Instrument',
  accessory1: 'Accessory 1',
  accessory2: 'Accessory 2',
};

export interface EquipmentListing {
  readonly key: string;
  readonly kind: 'weapon' | 'shield' | 'armor' | 'mask' | 'tome' | 'instrument';
  readonly item: Readonly<Equipment>;
  readonly cost: number;
  readonly availability: string;
  readonly summary: string;
}

export type AcquisitionMode = 'purchase' | 'loot';

/** Corebook v0.4, Chapter 7: chance of stock in an appropriate shop. */
export function shopStockChance(availability: string): number | null {
  switch (availability?.trim().toLowerCase()) {
    case 'common': return 100;
    case 'uncommon': return 75;
    case 'rare': return 50;
    case 'exotic': return 25;
    case 'epic':
    case 'legendary': return 0;
    default: return null;
  }
}

export function purchaseBlockReason(
  sheet: CharacterSheet,
  listing: EquipmentListing,
  stockConfirmed: boolean,
): string | null {
  const chance = shopStockChance(listing.availability);
  if (chance === 0) return 'Not sold in shops. Record it as loot or a crafted reward.';
  if (chance === null) return 'Shop availability is not recorded.';
  if (!Number.isFinite(listing.cost) || listing.cost < 0) return 'Invalid catalogue price.';
  if (!Number.isFinite(sheet.gold) || sheet.gold < 0) return 'Invalid character gold balance.';
  if (sheet.gold < listing.cost) return 'Not enough gold.';
  if (chance < 100 && !stockConfirmed) return 'Confirm shop stock with the GM first.';
  return null;
}

/**
 * A catalogue ID identifies the item model, not an individual owned copy.
 * Every acquisition adds one separate record, preserving the existing save format.
 */
export function acquireEquipment(
  sheet: CharacterSheet,
  listing: EquipmentListing,
  mode: AcquisitionMode,
  stockConfirmed = false,
): CharacterSheet {
  if (!Number.isFinite(listing.item.bulk) || listing.item.bulk < 0) {
    throw new Error('Invalid catalogue bulk.');
  }
  if (mode === 'purchase') {
    const reason = purchaseBlockReason(sheet, listing, stockConfirmed);
    if (reason !== null) throw new Error(reason);
  }
  return {
    ...sheet,
    gold: mode === 'purchase' ? sheet.gold - listing.cost : sheet.gold,
    inventory: [...(sheet.inventory ?? []), { ...listing.item }],
  };
}

export function compatibleSlots(item: Equipment, sheet?: CharacterSheet): readonly EquippedSlot[] {
  if (item.damageDice && (item.slot === 'mainHand' || item.slot === 'offHand')) {
    if (!sheet) return ['mainHand', 'offHand'];
    const resolution = resolveEquippedWeaponSkills(sheet, item);
    return resolution.canWield && (resolution.skills.includes('1-Handed') || resolution.skills.includes('Light Weapon')
      || (resolution.category === 'crossbows' && getSizeRank(resolution.weaponSize) <= getSizeRank(resolution.characterSize)))
      ? ['mainHand', 'offHand'] : ['mainHand'];
  }
  if (item.slot === 'accessory') return ['accessory1', 'accessory2'];
  return EQUIPPED_SLOTS.filter((slot) =>
    slot !== 'accessory1' && slot !== 'accessory2' && slot === item.slot);
}

function itemForSlot(item: Equipment, slot: EquippedSlot): Equipment {
  const itemSlot = item.damageDice && (slot === 'mainHand' || slot === 'offHand') ? 'mainHand' : slot === 'accessory1' || slot === 'accessory2' ? 'accessory' : slot;
  return { ...item, slot: itemSlot };
}

/** An inventory item can change position or be removed after a UI render. */
export function equipmentSnapshot(sheet: CharacterSheet): string {
  return JSON.stringify([
    sheet.inventory ?? [],
    EQUIPPED_SLOTS.map((slot) => sheet.equipped?.[slot] ?? null),
  ]);
}

function assertSnapshot(sheet: CharacterSheet, expected: string): void {
  if (equipmentSnapshot(sheet) !== expected) {
    throw new Error('Equipment changed. Review the current inventory and try again.');
  }
}

function inventoryItem(sheet: CharacterSheet, index: number): Equipment {
  if (!Number.isSafeInteger(index) || index < 0 || !sheet.inventory?.[index]) {
    throw new Error('Inventory item no longer exists.');
  }
  return sheet.inventory[index];
}

export function equipInventoryItem(
  sheet: CharacterSheet,
  index: number,
  slot: EquippedSlot,
  expected: string,
): CharacterSheet {
  assertSnapshot(sheet, expected);
  const item = inventoryItem(sheet, index);
  if (!compatibleSlots(item).includes(slot)) throw new Error('Incompatible equipment slot.');
  const inventory = [...sheet.inventory];
  inventory.splice(index, 1);
  const equipped = { ...sheet.equipped };
  const displaced = equipped[slot];
  if (displaced) inventory.push(itemForSlot(displaced, slot));
  equipped[slot] = itemForSlot(item, slot);
  if ((slot === 'mainHand' || slot === 'offHand') && equipped.offHand) {
    const oneHanded = (weapon: Equipment) => {
      const resolution = resolveEquippedWeaponSkills(sheet, weapon);
      return resolution.canWield && (resolution.skills.includes('1-Handed') || resolution.skills.includes('Light Weapon')
        || (resolution.category === 'crossbows' && getSizeRank(resolution.weaponSize) <= getSizeRank(resolution.characterSize)));
    };
    if (equipped.offHand.damageDice && !oneHanded(equipped.offHand)) throw new Error('Off-hand weapons must be usable in one hand.');
    if (equipped.mainHand?.damageDice && !oneHanded(equipped.mainHand)) throw new Error('Unequip the off hand before readying a two-handed or unsupported weapon.');
  }
  return { ...sheet, inventory, equipped };
}

export function unequipItem(
  sheet: CharacterSheet,
  slot: EquippedSlot,
  expected: string,
): CharacterSheet {
  assertSnapshot(sheet, expected);
  const item = sheet.equipped?.[slot];
  if (!item) throw new Error('Equipment slot is already empty.');
  const equipped = { ...sheet.equipped };
  delete equipped[slot];
  return {
    ...sheet,
    equipped,
    inventory: [...(sheet.inventory ?? []), itemForSlot(item, slot)],
  };
}

export function discardInventoryItem(
  sheet: CharacterSheet,
  index: number,
  expected: string,
): CharacterSheet {
  assertSnapshot(sheet, expected);
  inventoryItem(sheet, index);
  const inventory = [...sheet.inventory];
  inventory.splice(index, 1);
  return { ...sheet, inventory };
}

/** Compatibility for the old manual setup dropdown. It does not spend gold. */
export function selectManualEquipment(
  sheet: CharacterSheet,
  slot: EquippedSlot,
  item?: Equipment,
): CharacterSheet {
  const current = sheet.equipped?.[slot];
  const snapshot = equipmentSnapshot(sheet);
  if (!item) return current ? unequipItem(sheet, slot, snapshot) : sheet;
  if (current?.id === item.id) return sheet;
  if (!compatibleSlots(item).includes(slot)) throw new Error('Incompatible equipment slot.');
  const index = (sheet.inventory ?? []).findIndex(
    (owned) => owned.id === item.id && compatibleSlots(owned).includes(slot),
  );
  if (index >= 0) return equipInventoryItem(sheet, index, slot, snapshot);
  // Legacy direct setup is equivalent to receiving a new item, then equipping it.
  const inventory = [...(sheet.inventory ?? []), { ...item }];
  const next = { ...sheet, inventory };
  return equipInventoryItem(next, inventory.length - 1, slot, equipmentSnapshot(next));
}

interface RaceAttributes {
  id: string;
  name: string;
  attributeAdjustments: Record<string, number>;
}

/** Match the editor's raw-score + race + progression calculation. */
export function getCarryingStrength(
  sheet: CharacterSheet,
  races: readonly RaceAttributes[],
): number {
  const raceName = sheet.race.trim().toLowerCase();
  const race = races.find((entry) =>
    entry.id.toLowerCase() === raceName || entry.name.toLowerCase() === raceName);
  const adjustments = race?.attributeAdjustments ?? {};
  return sheet.baseAttributes.str
    + (adjustments.str ?? 0)
    + ((sheet.racialAttributeChoice ?? 'str') === 'str' ? (adjustments.any ?? 0) : 0)
    + (sheet.attributeIncreases?.str ?? 0);
}

/** Corebook v0.4, pp. 168–169: report bulk-derived encumbrance only. */
export function getBulkSummary(sheet: CharacterSheet, strength: number) {
  const items = [
    ...(sheet.inventory ?? []),
    ...EQUIPPED_SLOTS.flatMap((slot) => {
      const item = sheet.equipped?.[slot];
      return item ? [item] : [];
    }),
  ];
  let unknownBulk = 0;
  const total = Math.round(items.reduce((sum, item) => {
    if (!Number.isFinite(item.bulk) || item.bulk < 0) {
      unknownBulk += 1;
      return sum;
    }
    return sum + item.bulk;
  }, 0) * 1_000_000) / 1_000_000;
  const comfortable = strength + 5;
  const overencumberedAt = strength + 10;
  const status = total > overencumberedAt ? 'overencumbered'
    : total > comfortable ? 'encumbered' : 'normal';
  return { total, comfortable, overencumberedAt, status, unknownBulk } as const;
}
