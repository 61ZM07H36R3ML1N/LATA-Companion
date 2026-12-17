/** Non-persisted health state, separate from Zustand's persist middleware.
 * Reporting a storage failure must never cause another storage write.
 */
export const CHARACTER_STORAGE_KEY = 'last-arc-character-storage';
export const CHARACTER_STORAGE_VERSION = 0;

export type StorageHealth =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'read-error'; message: string }
  | { kind: 'write-error'; message: string };

let health: StorageHealth = { kind: 'loading' };
const listeners = new Set<() => void>();

export function getStorageHealth(): StorageHealth {
  return health;
}

export function subscribeStorageHealth(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publish(next: StorageHealth): void {
  health = next;
  listeners.forEach((listener) => listener());
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function beginStorageHydration(): void {
  publish({ kind: 'loading' });
}

export function finishStorageHydration(error?: unknown): void {
  if (error !== undefined && error !== null) {
    publish({ kind: 'read-error', message: errorMessage(error, 'Saved character data could not be loaded.') });
  } else {
    publish({ kind: 'ready' });
  }
}

export function reportStorageWriteFailure(error: unknown): void {
  publish({
    kind: 'write-error',
    message: errorMessage(error, 'Character changes could not be saved.'),
  });
}

/**
 * Detect corrupt or unsupported Zustand envelopes before persist can mistake
 * them for an absent save. Do not alter the original string.
 */
export function validateStorageEnvelope(raw: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved character data contains malformed JSON.');
  }

  const object = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

  if (!object(parsed) || !object(parsed.state)) {
    throw new Error('Saved character data has an invalid storage envelope.');
  }
  // The existing Zustand storage version is 0; roster schemaVersion is a
  // separate field. Missing envelope versions are accepted as older saves.
  if (parsed.version !== undefined && parsed.version !== CHARACTER_STORAGE_VERSION) {
    throw new Error('Saved character data uses an unsupported storage version.');
  }
}

/**
 * Always supply a storage adapter so access errors (e.g. blocked browser
 * storage) reach the hydration callback instead of silently disabling persist.
 */
export function createCharacterStorage(
  accessStorage?: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
) {
  // Non-browser rules/tests have no durable browser storage. Never silently
  // fall back in a browser: blocked localStorage is a recoverable failure.
  const memory = new Map<string, string>();
  const storage = accessStorage ?? (() => typeof window === 'undefined'
    ? {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => { memory.set(key, value); },
        removeItem: (key: string) => { memory.delete(key); },
      }
    : window.localStorage);
  return {
    getItem(name: string): string | null {
      const raw = storage().getItem(name);
      if (raw !== null) validateStorageEnvelope(raw);
      return raw;
    },
    setItem(name: string, value: string): void {
      try {
        storage().setItem(name, value);
      } catch (error: unknown) {
        reportStorageWriteFailure(error);
        throw error;
      }
    },
    removeItem(name: string): void {
      storage().removeItem(name);
    },
  };
}
