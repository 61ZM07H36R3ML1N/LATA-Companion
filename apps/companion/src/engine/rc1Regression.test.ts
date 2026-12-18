import { describe, it, expect } from 'vitest';
import { resolveRoll } from '@lata/dice';
import { createCharacter } from './characterLifecycle';
import { getCharacterResources } from './characterResources';
import { advanceCharacter } from './characterProgression';
import { generateAbilitySlots } from './abilityProgression';
import { availableAbilities } from './abilityEligibility';
import { getAbilityEligibilityContext } from './abilityContext';
import { attackTechnickEffects, dualWieldPenalty } from './attackTechnicks';
import { EQUIPMENT_CATALOG } from '../data/equipmentCatalog';
import { equipInventoryItem, equipmentSnapshot, unequipItem } from './equipmentInventory';
import { calculateSkill } from './skills';
import { rollWeaponDamage, toCombatWeapon } from './combat';

const create = () => createCharacter({ id: 'ping-gawro', name: 'Ping', race: 'Gawro', classId: 'warrior',
  level: 1, ethos: 'Neutral', zodiacSign: 'Aries',
  baseAttributes: { str: 14, vit: 12, agi: 15, int: 10, mnd: 10, chr: 10 } });

describe('OnePing RC1 regressions', () => {
  it('starts a Gawro Warrior at 32/32 HP, using effective VIT consistently', () => {
    const sheet = create();
    expect(sheet.currentHp).toBe(32);
    expect(getCharacterResources(sheet)).toMatchObject({ maxHp: 32, maxMp: 6 });
    const next = advanceCharacter(sheet, { classId: 'rogue' }).character;
    expect(next.currentHp).toBe(39);
    expect(getCharacterResources(next).maxHp).toBe(39);
  });
  it('offers a class talent and a starting Technick for the new multiclass', () => {
    const sheet = advanceCharacter(create(), { classId: 'rogue' }).character;
    const history = sheet.abilityProgression!.levelHistory;
    const acquisitions = sheet.abilityProgression!.acquisitions;
    const slots = generateAbilitySlots(history).filter(slot => slot.characterLevel === 2);
    const talent = slots.find(slot => slot.kind === 'talent')!;
    const starting = slots.find(slot => slot.source === 'class-starting-technick')!;
    expect(availableAbilities(getAbilityEligibilityContext(talent, acquisitions, false, history))
      .some(choice => choice.rule.name === 'Backstab' && choice.eligible)).toBe(true);
    expect(availableAbilities(getAbilityEligibilityContext(starting, acquisitions, false, history))
      .some(choice => choice.rule.name === 'Weapon Finesse' && choice.eligible)).toBe(true);
  });
  it('rolls independent explosions and does not treat plain dice pools as exploded', () => {
    const values = [0.99, 0, 0.99, 0.2];
    const roll = resolveRoll({ sides: 6, count: 2, label: '2d6', explodes: true }, () => values.shift()!);
    expect(roll).toMatchObject({ rolls: [6, 1, 6, 2], total: 15, exploded: true });
    expect(resolveRoll({ sides: 6, count: 2, label: '2d6' }, () => 0.99))
      .toMatchObject({ rolls: [6, 6], total: 12, exploded: false });
  });
  it('permits two owned one-handed weapons and preserves ownership on unequip', () => {
    const hatchet = { ...EQUIPMENT_CATALOG.find(entry => entry.key === 'weapon:stone_hatchet')!.item };
    const before = { ...create(), inventory: [hatchet, hatchet] };
    const main = equipInventoryItem(before, 0, 'mainHand', equipmentSnapshot(before));
    const both = equipInventoryItem(main, 0, 'offHand', equipmentSnapshot(main));
    expect(both.inventory).toHaveLength(0);
    expect(both.equipped.offHand?.id).toBe(hatchet.id);
    expect(unequipItem(both, 'offHand', equipmentSnapshot(both)).inventory).toEqual([hatchet]);
  });
  it('applies selected Technicks and refuses action rolls while Broken', () => {
    const sheet = { ...create(), technicks: ['Rapid Strike', 'Power Attack', 'Dual Wield II'] };
    expect(attackTechnickEffects(sheet, '1-Handed', 'Rapid Strike')).toEqual({ attack: -2, damage: 0, extraDice: 1 });
    expect(attackTechnickEffects(sheet, '1-Handed', 'Power Attack').extraDice).toBe(1);
    expect(dualWieldPenalty(sheet)).toBe(-2);
    const broken = { ...sheet, breakStep: 5 };
    expect(calculateSkill(broken, '1-Handed').canRoll).toBe(false);
    const weapon = toCombatWeapon(EQUIPMENT_CATALOG.find(entry => entry.key === 'weapon:stone_hatchet')!.item);
    expect(() => rollWeaponDamage(broken, weapon, { attribute: 'none' })).toThrow(/Broken/);
  });
});
