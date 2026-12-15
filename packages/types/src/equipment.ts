import type { DamageType } from './damage';

export type EquipmentSlot =
  | 'mainHand'
  | 'offHand'
  | 'armor'
  | 'accessory'
  | 'mask'
  | 'tome'
  | 'instrument';

export interface Equipment {
  id: string;
  name: string;
  slot: EquipmentSlot;
  bulk: number;

  damageDice?: string;
  damageType?: DamageType;
  atkBonus?: number;

  reflexBonus?: number;
  dr?: number;
  maxAgiBonus?: number;
  checkPenalty?: number;

  performanceBonus?: number;
  specialText?: string;
  availability?: string;
}

export interface EquippedItems {
  mainHand?: Equipment;
  offHand?: Equipment;
  armor?: Equipment;
  mask?: Equipment;
  tome?: Equipment;
  instrument?: Equipment;
  accessory1?: Equipment;
  accessory2?: Equipment;
}