import technicksRegistry from './registries/technicks.registry.json';
import talentsRegistry from './registries/talents.registry.json';
import talentTrees from './registries/talentTrees.json';
import legacyTalents from './registries/talents.json';

export const TECHNICKS_REGISTRY = technicksRegistry;
export const TALENTS_REGISTRY = talentsRegistry;
export const TALENT_TREES = talentTrees;

/**
 * Retained for legacy compatibility until all
 * talent consumers use the canonical registry.
 */
export const LEGACY_TALENTS = legacyTalents;