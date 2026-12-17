import type { CharacterRoster } from '../types/roster';
import { CHARACTER_STORAGE_VERSION } from '../store/storageHealth';

/** Use the existing persistence envelope so development recovery tools can
 * read the exact current roster shape. Portraits are stored separately.
 */
export function serializeRosterRecovery(roster: CharacterRoster, atlasEnabled: boolean): string {
  return JSON.stringify({ state: { roster, atlasEnabled }, version: CHARACTER_STORAGE_VERSION }, null, 2);
}

export function downloadRecoveryFile(contents: string, suffix: 'saved' | 'current'): void {
  const blob = new Blob([contents], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'last-arc-' + suffix + '-roster-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
