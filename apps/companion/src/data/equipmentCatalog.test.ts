import { describe, expect, it } from 'vitest';
import { ARMORS, INSTRUMENTS, MASKS, SHIELDS, TOMES, WEAPONS } from '@lata/game-data';
import { EQUIPMENT_CATALOG } from './equipmentCatalog';

describe('Canonical equipment catalogue', () => {
  it('includes every item from all six equipment registries exactly once', () => {
    const expected = WEAPONS.length + ARMORS.length + SHIELDS.length + MASKS.length + TOMES.length + INSTRUMENTS.length;
    expect(EQUIPMENT_CATALOG).toHaveLength(expected);
    expect(new Set(EQUIPMENT_CATALOG.map((entry) => entry.key)).size).toBe(expected);
  });

  it('preserves combat-facing registry IDs, weapon statistics and prices', () => {
    const original = WEAPONS.find((entry) => entry.id === 'stone_hatchet')!;
    const listing = EQUIPMENT_CATALOG.find((entry) => entry.key === 'weapon:stone_hatchet');
    expect(listing).toMatchObject({
      item: { id: original.id, damageDice: original.damage, damageType: original.damageType, atkBonus: original.atkBonus, slot: 'mainHand' },
      cost: original.cost, availability: original.availability,
    });
  });
});
