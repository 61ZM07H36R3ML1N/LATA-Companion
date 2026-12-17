import type { CodexEntry, CodexSearchOptions } from './types';

/** Search text is case-insensitive, accent-insensitive and punctuation-tolerant. */
export function normalizeCodexText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function includesEveryToken(value: string, tokens: readonly string[]): boolean {
  return tokens.every((token) => value.includes(token));
}

function matchesFilters(entry: CodexEntry, options: CodexSearchOptions): boolean {
  if (options.categories && !options.categories.includes(entry.category)) return false;

  if (
    options.equipmentKinds &&
    (entry.category !== 'equipment' || !options.equipmentKinds.includes(entry.equipmentKind))
  ) return false;

  if (entry.sourcebookId === null) {
    return options.includeUnclassified ?? (options.sourcebookIds === undefined);
  }

  return options.sourcebookIds === undefined || options.sourcebookIds.has(entry.sourcebookId);
}

function relevance(entry: CodexEntry, query: string, tokens: readonly string[]): number | null {
  if (!query) return 0;

  const name = normalizeCodexText(entry.name);
  const keywords = normalizeCodexText([
    entry.id,
    entry.category,
    entry.sourcebookId ?? '',
    entry.category === 'equipment' ? entry.equipmentKind : '',
    ...entry.keywords,
  ].join(' '));
  const description = normalizeCodexText(entry.description ?? '');
  const searchable = `${name} ${keywords} ${description}`;

  if (!includesEveryToken(searchable, tokens)) return null;

  if (name === query) return 1000;
  if (name.startsWith(query)) return 750;
  if (name.includes(query)) return 500;
  if (includesEveryToken(name, tokens)) return 350;

  // Title matches outrank keywords; keywords outrank description-only matches.
  return tokens.reduce((score, token) =>
    score + (name.includes(token) ? 20 : keywords.includes(token) ? 5 : 1),
  0);
}

/**
 * Pure, non-mutating search. No React, browser storage, or character-engine
 * dependency. Every query token must match somewhere in the entry.
 */
export function searchCodex(
  index: readonly CodexEntry[],
  options: CodexSearchOptions = {},
): CodexEntry[] {
  const query = normalizeCodexText(options.query ?? '');
  const tokens = query ? query.split(' ') : [];

  const ranked: Array<{ entry: CodexEntry; score: number }> = [];

  for (const entry of index) {
    if (!matchesFilters(entry, options)) continue;

    const score = relevance(entry, query, tokens);
    if (score !== null) ranked.push({ entry, score });
  }

  return ranked
    .sort((a, b) =>
      b.score - a.score ||
      a.entry.name.localeCompare(b.entry.name) ||
      a.entry.category.localeCompare(b.entry.category) ||
      a.entry.id.localeCompare(b.entry.id),
    )
    .map(({ entry }) => entry);
}

export function findCodexEntry(
  index: readonly CodexEntry[],
  id: string,
): CodexEntry | undefined {
  return index.find((entry) => entry.id === id);
}
