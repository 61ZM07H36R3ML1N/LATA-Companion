import type {
  ArmorItem,
  ClassItem,
  InstrumentItem,
  MaskItem,
  RaceItem,
  ShieldItem,
  SkillItem,
  TomeItem,
  WeaponItem,
} from '../types';
import type {
  TALENTS_REGISTRY,
  TECHNICKS_REGISTRY,
} from '../abilities';
import type { SourcebookDefinition, SourcebookId } from '../sourcebooks';
import type { ZODIAC_SIGNS } from '../zodiac';

export const CODEX_CATEGORIES = [
  'race',
  'class',
  'skill',
  'technick',
  'talent',
  'equipment',
  'zodiac',
  'sourcebook',
] as const;

export type CodexCategory = (typeof CODEX_CATEGORIES)[number];

export const CODEX_EQUIPMENT_KINDS = [
  'weapon',
  'armor',
  'shield',
  'mask',
  'tome',
  'instrument',
] as const;

export type CodexEquipmentKind = (typeof CODEX_EQUIPMENT_KINDS)[number];

export interface CodexEntryBase {
  readonly id: string;
  readonly name: string;
  /** Null means provenance has not been recorded, not Corebook. */
  readonly sourcebookId: SourcebookId | null;
  readonly description: string | null;
  readonly keywords: readonly string[];
}

type Entry<C extends CodexCategory, D> = CodexEntryBase & {
  readonly category: C;
  /** Reference to canonical game data. Do not mutate from Codex consumers. */
  readonly data: Readonly<D>;
};

export type CodexRaceEntry = Entry<'race', RaceItem>;
export type CodexClassEntry = Entry<'class', ClassItem>;
export type CodexSkillEntry = Entry<'skill', SkillItem>;
export type CodexTechnickEntry = Entry<'technick', (typeof TECHNICKS_REGISTRY)[number]>;
export type CodexTalentEntry = Entry<'talent', (typeof TALENTS_REGISTRY)[number]>;
export type CodexZodiacEntry = Entry<'zodiac', (typeof ZODIAC_SIGNS)[keyof typeof ZODIAC_SIGNS]>;
export type CodexSourcebookEntry = Entry<'sourcebook', SourcebookDefinition>;

export type CodexEquipmentData = {
  weapon: WeaponItem;
  armor: ArmorItem;
  shield: ShieldItem;
  mask: MaskItem;
  tome: TomeItem;
  instrument: InstrumentItem;
};

export type CodexEquipmentEntryOf<K extends CodexEquipmentKind> =
  Entry<'equipment', CodexEquipmentData[K]> & {
    readonly equipmentKind: K;
  };

export type CodexEquipmentEntry = {
  [K in CodexEquipmentKind]: CodexEquipmentEntryOf<K>;
}[CodexEquipmentKind];

export type CodexEntry =
  | CodexRaceEntry
  | CodexClassEntry
  | CodexSkillEntry
  | CodexTechnickEntry
  | CodexTalentEntry
  | CodexEquipmentEntry
  | CodexZodiacEntry
  | CodexSourcebookEntry;

export interface CodexSearchOptions {
  readonly query?: string;
  /** Omit to search every category. An empty array matches none. */
  readonly categories?: readonly CodexCategory[];
  /** Omit to search without a sourcebook restriction. */
  readonly sourcebookIds?: ReadonlySet<string>;
  /**
   * By default, unclassified records are included when no sourcebook
   * filter is supplied and excluded when one is supplied. Set explicitly
   * to override that behavior.
   */
  readonly includeUnclassified?: boolean;
  /** If supplied, restrict results to these equipment kinds. */
  readonly equipmentKinds?: readonly CodexEquipmentKind[];
}
