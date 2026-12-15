export const GAME_DATA_SCHEMA_VERSION = 1;

export const RULESET_VERSIONS = {
  corebook: '0.4',
  atlas: '0.3',
} as const;

export type RulesetSource =
  keyof typeof RULESET_VERSIONS;

export type RulesetVersion =
  (typeof RULESET_VERSIONS)[RulesetSource];

export const RULESET_METADATA = {
  corebook: {
    id: 'corebook',
    name: 'Last Arc: Tactics Analogue — Rules Cyclopedia',
    version: RULESET_VERSIONS.corebook,
  },
  atlas: {
    id: 'atlas',
    name: 'Last Arc: Tactics Analogue — Atlas DTR',
    version: RULESET_VERSIONS.atlas,
  },
} as const;

export function getRulesetVersion(
  source: RulesetSource,
): RulesetVersion {
  return RULESET_VERSIONS[source];
}