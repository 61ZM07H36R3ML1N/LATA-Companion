export type RollCategory =
  | 'standard'
  | 'skill'
  | 'attack'
  | 'damage'
  | 'ability'
  | 'resource';

export interface RollEvent {
  label: string;
  category: RollCategory;
  sides?: number;
  rolls: number[];
  modifier: number;
  total: number;
  exploded: boolean;
  breakdown?: string[];
  success?: boolean;
}