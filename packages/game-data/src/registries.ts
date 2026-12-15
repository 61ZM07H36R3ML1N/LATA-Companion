import racesData from './registries/races.json';
import classesData from './registries/baseClasses.json';
import skillsData from './registries/skills.json';
import equipmentData from './registries/equipment.json';

import type {
  RaceItem,
  ClassItem,
  SkillItem,
  WeaponItem,
  ArmorItem,
  ShieldItem,
  MaskItem,
  TomeItem,
  InstrumentItem,
} from './types';

export const RACES = racesData as unknown as RaceItem[];
export const CLASSES = classesData as ClassItem[];
export const SKILLS = skillsData as SkillItem[];

export const WEAPONS = (equipmentData.weapons || []) as WeaponItem[];
export const ARMORS = (equipmentData.armors || []) as ArmorItem[];
export const SHIELDS = (equipmentData.shields || []) as ShieldItem[];
export const MASKS = (equipmentData.masks || []) as MaskItem[];
export const TOMES = (equipmentData.tomes || []) as TomeItem[];
export const INSTRUMENTS = (equipmentData.instruments || []) as InstrumentItem[];
