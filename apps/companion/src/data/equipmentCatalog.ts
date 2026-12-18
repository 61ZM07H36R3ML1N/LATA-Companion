import { ARMORS, INSTRUMENTS, MASKS, SHIELDS, TOMES, WEAPONS } from '@lata/game-data';
import type { EquipmentListing } from '../engine/equipmentInventory';

/** Convert canonical equipment data into the existing CharacterSheet shape. */
export const EQUIPMENT_CATALOG: readonly EquipmentListing[] = [
  ...WEAPONS.map((item): EquipmentListing => ({
    key: 'weapon:' + item.id, kind: 'weapon',
    cost: item.cost, availability: item.availability,
    summary: [item.category, item.size, item.damage + ' ' + item.damageType, item.capacity === undefined ? null : 'Capacity ' + item.capacity].filter(Boolean).join(' · '),
    item: {
      id: item.id, name: item.name, slot: 'mainHand', bulk: item.bulk,
      damageDice: item.damage, damageType: item.damageType, atkBonus: item.atkBonus,
      specialText: item.special, availability: item.availability,
    },
  })),
  ...ARMORS.map((item): EquipmentListing => ({
    key: 'armor:' + item.id, kind: 'armor',
    cost: item.cost, availability: item.availability,
    summary: item.type + ' · DR ' + item.dr + ' · Reflex bonus ' + item.reflexBonus + ' · Max AGI ' + item.maxAgiBonus + ' · Check penalty ' + item.checkPenalty,
    item: {
      id: item.id, name: item.name, slot: 'armor', bulk: item.bulk,
      reflexBonus: item.reflexBonus, dr: item.dr, maxAgiBonus: item.maxAgiBonus,
      checkPenalty: item.checkPenalty, specialText: item.special, availability: item.availability,
    },
  })),
  ...SHIELDS.map((item): EquipmentListing => ({
    key: 'shield:' + item.id, kind: 'shield',
    cost: item.cost, availability: item.availability,
    summary: item.size + ' · Block bonus ' + item.atkBonus,
    item: {
      id: item.id, name: item.name, slot: 'offHand', bulk: item.bulk,
      atkBonus: item.atkBonus, specialText: item.special, availability: item.availability,
    },
  })),
  ...MASKS.map((item): EquipmentListing => ({
    key: 'mask:' + item.id, kind: 'mask',
    cost: item.cost, availability: item.availability, summary: 'Disguise mask',
    item: {
      id: item.id, name: item.name, slot: 'mask', bulk: item.bulk,
      specialText: item.special, availability: item.availability,
    },
  })),
  ...TOMES.map((item): EquipmentListing => ({
    key: 'tome:' + item.id, kind: 'tome',
    cost: item.cost, availability: item.availability, summary: item.field,
    item: {
      id: item.id, name: item.name, slot: 'tome', bulk: item.bulk,
      specialText: item.special, availability: item.availability,
    },
  })),
  ...INSTRUMENTS.map((item): EquipmentListing => ({
    key: 'instrument:' + item.id, kind: 'instrument',
    cost: item.cost, availability: item.availability, summary: 'Performance bonus ' + item.performanceBonus,
    item: {
      id: item.id, name: item.name, slot: 'instrument', bulk: item.bulk,
      performanceBonus: item.performanceBonus, specialText: item.special, availability: item.availability,
    },
  })),
].sort((a, b) => a.item.name.localeCompare(b.item.name) || a.key.localeCompare(b.key));
