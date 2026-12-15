import { RULESET_VERSIONS } from './version';

export const SOURCEBOOK_IDS = {
  CORE: 'core-v04',
  ATLAS_DTR: 'atlas-dtr-v03',
} as const;

export type SourcebookId =
  (typeof SOURCEBOOK_IDS)[keyof typeof SOURCEBOOK_IDS];

export interface SourcebookDefinition {
  id: SourcebookId;
  name: string;
  version: string;
  enabledByDefault: boolean;
}

export const SOURCEBOOKS: readonly SourcebookDefinition[] = [
  {
    id: SOURCEBOOK_IDS.CORE,
    name: 'Last Arc Corebook',
    version: `v${RULESET_VERSIONS.corebook}`,
    enabledByDefault: true,
  },
  {
    id: SOURCEBOOK_IDS.ATLAS_DTR,
    name: 'Last Arc Atlas DTR',
    version: `v${RULESET_VERSIONS.atlas}`,
    enabledByDefault: false,
  },
];

export const DEFAULT_ENABLED_SOURCEBOOKS: ReadonlySet<string> =
  new Set(
    SOURCEBOOKS
      .filter((book) => book.enabledByDefault)
      .map((book) => book.id),
  );

/**
 * Returns the enabled sourcebooks for a character
 * or campaign configuration.
 */
export function getEnabledSourcebooks(
  atlasEnabled = false,
): ReadonlySet<string> {
  const enabled = new Set(DEFAULT_ENABLED_SOURCEBOOKS);

  if (atlasEnabled) {
    enabled.add(SOURCEBOOK_IDS.ATLAS_DTR);
  }

  return enabled;
}

/**
 * Determines whether a sourcebook identifier is recognized.
 */
export function isValidSourcebookId(
  value: unknown,
): value is SourcebookId {
  return (
    typeof value === 'string' &&
    SOURCEBOOKS.some((book) => book.id === value)
  );
}

/**
 * Retrieves a sourcebook definition by its identifier.
 */
export function getSourcebook(
  id: string,
): SourcebookDefinition | undefined {
  return SOURCEBOOKS.find((book) => book.id === id);
}

/**
 * Determines whether a sourcebook is enabled.
 */
export function isSourcebookEnabled(
  id: SourcebookId,
  enabledSourcebooks: ReadonlySet<string>,
): boolean {
  return enabledSourcebooks.has(id);
}