import {
  House,
  Users,
  UserRound,
  Swords,
  Backpack,
  BookOpen,
  Settings,
} from 'lucide-react';

export type CompanionView =
  | 'home'
  | 'characters'
  | 'studio'
  | 'adventure'
  | 'equipage'
  | 'codex'
  | 'settings';

export const COMPANION_NAVIGATION = [
  {
    id: 'home',
    label: 'Home',
    description: 'Your adventure begins here.',
    icon: House,
  },
  {
    id: 'characters',
    label: 'Characters',
    description: 'Manage your adventurers.',
    icon: Users,
  },
  {
    id: 'studio',
    label: 'Character Studio',
    description: 'Create and advance your character.',
    icon: UserRound,
  },
  {
    id: 'adventure',
    label: 'Adventure',
    description: 'Enter active gameplay.',
    icon: Swords,
  },
  {
    id: 'equipage',
    label: 'Equipage',
    description: 'Manage equipment and inventory.',
    icon: Backpack,
  },
  {
    id: 'codex',
    label: 'Codex',
    description: 'Explore the game rules.',
    icon: BookOpen,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Customize your companion.',
    icon: Settings,
  },
] as const satisfies readonly {
  id: CompanionView;
  label: string;
  description: string;
  icon: typeof House;
}[];

export const MOBILE_NAVIGATION = [
  'home',
  'characters',
  'adventure',
  'codex',
  'settings',
] as const satisfies readonly CompanionView[];