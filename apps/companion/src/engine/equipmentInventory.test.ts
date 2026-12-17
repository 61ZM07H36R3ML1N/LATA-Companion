import { describe, expect, it } from 'vitest';
import type { CharacterSheet, Equipment } from '../types';
import {
  acquireEquipment, compatibleSlots, discardInventoryItem, equipInventoryItem,
  equipmentSnapshot, getBulkSummary, getCarryingStrength, purchaseBlockReason,
  selectManualEquipment, shopStockChance, unequipItem, type EquipmentListing,
} from './equipmentInventory';

const weapon: Equipment = {
  id: 'stone_hatchet', name: 'Stone Hatchet', slot: 'mainHand', bulk: 0.1,
  damageDice: '2d6-1', damageType: 'slashing', atkBonus: 0,
};
const sword: Equipment = { ...weapon, id: 'sword', name: 'Sword', bulk: 1 };
const ring: Equipment = { id: 'ring', name: 'Ring', slot: 'accessory', bulk: 0.1 };
const listing: EquipmentListing = {
  key: 'weapon:stone_hatchet', kind: 'weapon', item: weapon,
  cost: 50, availability: 'Common', summary: 'axes',
};

function makeSheet(changes: Partial<CharacterSheet> = {}): CharacterSheet {
  return {
    id: 'hero', name: 'Kress', race: 'Human', ethos: 'Neutral', zodiacSign: 'Aries',
    classes: [{ name: 'Warrior', level: 1 }],
    baseAttributes: { str: 16, vit: 14, agi: 12, int: 10, mnd: 10, chr: 8 },
    currentHp: 32, tempHp: 0, currentMp: 6, tempMp: 0, breakStep: 0,
    heroPoints: 1, gold: 100, notes: 'Preserve this note',
    trainedSkills: [], focusedSkills: [], technicks: [], talents: [],
    inventory: [], equipped: {}, ...changes,
  };
}

describe('Equipage ownership and transactions', () => {
  it('purchases one copy, deducting its canonical price and preserving unrelated data', () => {
    const original = makeSheet();
    const result = acquireEquipment(original, listing, 'purchase');
    expect(result.gold).toBe(50);
    expect(result.inventory).toEqual([weapon]);
    expect(result.inventory[0]).not.toBe(weapon);
    expect(result.notes).toBe(original.notes);
    expect(result.currentHp).toBe(original.currentHp);
    expect(original.gold).toBe(100);
    expect(original.inventory).toEqual([]);
  });

  it('supports multiple copies using the same canonical item ID', () => {
    const twice = acquireEquipment(acquireEquipment(makeSheet(), listing, 'purchase'), listing, 'purchase');
    expect(twice.gold).toBe(0);
    expect(twice.inventory).toEqual([weapon, weapon]);
    expect(twice.inventory[0]).not.toBe(twice.inventory[1]);
  });

  it('rejects an unaffordable purchase without changing the original', () => {
    const original = makeSheet({ gold: 49 });
    expect(() => acquireEquipment(original, listing, 'purchase')).toThrow(/Not enough gold/);
    expect(original.gold).toBe(49);
    expect(original.inventory).toEqual([]);
  });

  it.each([NaN, Infinity, -1])('rejects an invalid catalogue price %s', (cost) => {
    expect(() => acquireEquipment(makeSheet(), { ...listing, cost }, 'purchase')).toThrow(/Invalid catalogue price/);
  });

  it.each([NaN, Infinity, -1])('rejects an invalid gold balance %s', (gold) => {
    expect(() => acquireEquipment(makeSheet({ gold }), listing, 'purchase')).toThrow(/Invalid character gold balance/);
  });

  it.each([
    ['Common', 100], ['Uncommon', 75], ['Rare', 50], ['Exotic', 25],
    ['Epic', 0], ['Legendary', 0], ['Unknown', null],
  ] as const)('maps %s to Corebook shop availability', (availability, chance) => {
    expect(shopStockChance(availability)).toBe(chance);
  });

  it('requires confirmed stock for uncommon, rare, and exotic purchases', () => {
    for (const availability of ['Uncommon', 'Rare', 'Exotic']) {
      const limited = { ...listing, availability };
      expect(() => acquireEquipment(makeSheet(), limited, 'purchase')).toThrow(/Confirm shop stock/);
      expect(acquireEquipment(makeSheet(), limited, 'purchase', true).gold).toBe(50);
    }
  });

  it.each(['Epic', 'Legendary'])('blocks %s shop sales even when stock is confirmed', (availability) => {
    const limited = { ...listing, availability };
    expect(purchaseBlockReason(makeSheet(), limited, true)).toMatch(/Not sold in shops/);
    expect(() => acquireEquipment(makeSheet(), limited, 'purchase', true)).toThrow(/Not sold in shops/);
    expect(acquireEquipment(makeSheet(), limited, 'loot').gold).toBe(100);
    expect(acquireEquipment(makeSheet(), limited, 'loot').inventory).toEqual([weapon]);
  });

  it('records awarded equipment without charging gold', () => {
    const result = acquireEquipment(makeSheet({ gold: 0 }), listing, 'loot');
    expect(result.gold).toBe(0);
    expect(result.inventory).toEqual([weapon]);
  });

  it('moves one owned copy to a slot without changing total ownership', () => {
    const before = makeSheet({ inventory: [weapon, weapon] });
    const after = equipInventoryItem(before, 0, 'mainHand', equipmentSnapshot(before));
    expect(after.inventory).toEqual([weapon]);
    expect(after.equipped.mainHand).toEqual(weapon);
    expect(after.gold).toBe(before.gold);
    expect(before.inventory).toHaveLength(2);
  });

  it('returns displaced equipment to inventory when equipping another item', () => {
    const before = makeSheet({ inventory: [weapon], equipped: { mainHand: sword } });
    const after = equipInventoryItem(before, 0, 'mainHand', equipmentSnapshot(before));
    expect(after.inventory).toEqual([sword]);
    expect(after.equipped.mainHand).toEqual(weapon);
    expect(getBulkSummary(after, 16).total).toBe(getBulkSummary(before, 16).total);
  });

  it('unequips into inventory instead of deleting equipment', () => {
    const before = makeSheet({ equipped: { mainHand: weapon } });
    const after = unequipItem(before, 'mainHand', equipmentSnapshot(before));
    expect(after.equipped).not.toHaveProperty('mainHand');
    expect(after.inventory).toEqual([weapon]);
  });

  it('handles separate accessory slots without losing an existing accessory', () => {
    const before = makeSheet({ inventory: [ring], equipped: { accessory1: ring } });
    expect(compatibleSlots(ring)).toEqual(['accessory1', 'accessory2']);
    const after = equipInventoryItem(before, 0, 'accessory2', equipmentSnapshot(before));
    expect(after.equipped.accessory1).toEqual(ring);
    expect(after.equipped.accessory2).toEqual(ring);
    expect(after.inventory).toEqual([]);
  });

  it('rejects an incompatible slot and an invalid inventory index', () => {
    const before = makeSheet({ inventory: [weapon] });
    expect(() => equipInventoryItem(before, 0, 'armor', equipmentSnapshot(before))).toThrow(/Incompatible/);
    expect(() => equipInventoryItem(before, 1, 'mainHand', equipmentSnapshot(before))).toThrow(/no longer exists/);
  });

  it('blocks stale inventory actions while allowing unrelated gameplay updates', () => {
    const before = makeSheet({ inventory: [weapon] });
    const snapshot = equipmentSnapshot(before);
    expect(() => discardInventoryItem({ ...before, inventory: [sword, weapon] }, 0, snapshot)).toThrow(/Equipment changed/);
    const after = equipInventoryItem({ ...before, currentHp: 12, gold: 75 }, 0, 'mainHand', snapshot);
    expect(after.currentHp).toBe(12);
    expect(after.gold).toBe(75);
  });

  it('discards exactly one copy without changing gold', () => {
    const before = makeSheet({ inventory: [weapon, sword, weapon] });
    const after = discardInventoryItem(before, 1, equipmentSnapshot(before));
    expect(after.inventory).toEqual([weapon, weapon]);
    expect(after.gold).toBe(before.gold);
  });

  it('preserves old manual setup without duplicating an inventory item', () => {
    const before = makeSheet({ inventory: [weapon], equipped: { mainHand: sword } });
    const after = selectManualEquipment(before, 'mainHand', weapon);
    expect(after.inventory).toEqual([sword]);
    expect(after.equipped.mainHand).toEqual(weapon);
    expect(after.gold).toBe(before.gold);
    expect(selectManualEquipment(after, 'mainHand', weapon)).toBe(after);
  });
});

describe('Corebook bulk calculation', () => {
  it('uses racial and earned attribute increases when finding carrying STR', () => {
    const sheet = makeSheet({ racialAttributeChoice: 'str', attributeIncreases: { str: 1 } });
    const races = [{ id: 'human', name: 'Human', attributeAdjustments: { any: 2 } }];
    expect(getCarryingStrength(sheet, races)).toBe(19);
    expect(getCarryingStrength({ ...sheet, racialAttributeChoice: 'vit' }, races)).toBe(17);
  });

  it('includes inventory, both accessories, and equipped weapons precisely', () => {
    const sheet = makeSheet({ inventory: [weapon], equipped: { mainHand: weapon, accessory1: ring, accessory2: ring } });
    expect(getBulkSummary(sheet, 16)).toEqual({
      total: 0.4, comfortable: 21, overencumberedAt: 26, status: 'normal', unknownBulk: 0,
    });
  });

  it.each([
    [21, 'normal'], [21.1, 'encumbered'], [26, 'encumbered'], [26.1, 'overencumbered'],
  ] as const)('classifies %s bulk at STR 16 as %s', (bulk, status) => {
    expect(getBulkSummary(makeSheet({ inventory: [{ ...weapon, bulk }] }), 16).status).toBe(status);
  });

  it('does not silently treat invalid bulk as a valid weight', () => {
    expect(getBulkSummary(makeSheet({ inventory: [{ ...weapon, bulk: NaN }, weapon] }), 16)).toMatchObject({ total: 0.1, unknownBulk: 1 });
  });
});
