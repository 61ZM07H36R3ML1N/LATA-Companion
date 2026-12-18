import { getCharacterResources } from '../engine/characterResources';
import { MAX_BREAK_STEP } from '../engine/breakGauge';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CharacterSheet } from '../types';
import { assertCharacterSheet } from '../engine/characterSaveValidation';
import {
  CHARACTER_STORAGE_KEY, CHARACTER_STORAGE_VERSION, beginStorageHydration, finishStorageHydration,
  createCharacterStorage, getStorageHealth,
} from './storageHealth';
import {
  CHARACTER_ROSTER_SCHEMA_VERSION,
  createEmptyRoster,
  summarizeCharacter,
  type CharacterRecord,
  type CharacterRoster,
  type CharacterSummary,
} from '../types/roster';
import type { ZodiacSign } from '../data/zodiac';
import type { AbilityProgressionState } from '../types/abilities';

import { CLASSES } from '../data';
import { getAbilityEligibilityContext } from '../engine/abilityContext';
import { reconcileCharacter, type ReconciliationDraft } from '../engine/characterReconciliation';

import {
  abilityRegistry,
} from '../engine/abilityEligibility';

import {
  acquireAbility as validateAbilityAcquisition,
} from '../engine/abilitySelection';

import {
  generateAbilitySlots,
  importLegacyAbilities,
  validateLevelHistory,
  validateAcquisitionSlots,
} from '../engine/abilityProgression';

import {
  advanceCharacter,
  type AdvancementChoices,
} from '../engine/characterProgression';

// ============================================================
// Constants
// ============================================================

const DEFAULT_CLASS_ID = 'warrior';

const MAX_CHARACTER_LEVEL = 20;
const MAX_HERO_POINTS = 4;


// ============================================================
// Helpers
// ============================================================

function getDefaultClass() {
  const found = CLASSES.flat().find(
    (entry) => entry.id === DEFAULT_CLASS_ID,
  );

  if (!found) {
    throw new Error(
      `Default character class not found: ${DEFAULT_CLASS_ID}`,
    );
  }

  return found;
}

/**
 * Calculate total character level across all classes.
 */
export function getCharacterLevel(
  sheet: CharacterSheet,
): number {
  return sheet.classes.reduce(
    (total, entry) => total + entry.level,
    0,
  );
}

/**
 * Calculate daily Hero Points based on character level.
 *
 * Levels  1-5:  1 Hero Point
 * Levels  6-10: 2 Hero Points
 * Levels 11-15: 3 Hero Points
 * Levels 16-20: 4 Hero Points
 */
export function getMaxHeroPoints(
  level: number,
): number {
  if (!Number.isFinite(level)) {
    throw new Error('Invalid character level.');
  }

  const safeLevel = Math.max(
    1,
    Math.min(MAX_CHARACTER_LEVEL, Math.floor(level)),
  );

  return Math.min(
    MAX_HERO_POINTS,
    1 + Math.floor((safeLevel - 1) / 5),
  );
}

/**
 * Preserve historical abilities without inventing when
 * or how they were acquired.
 */
function ensureAbilityProgression(
  sheet: CharacterSheet,
): AbilityProgressionState {
  return (
    sheet.abilityProgression ??
    importLegacyAbilities(
      sheet.technicks,
      sheet.talents,
    )
  );
}

/**
 * Ensure imported characters have progression metadata.
 *
 * Existing level histories are preserved unchanged.
 */
function normalizeCharacter(
  sheet: CharacterSheet,
): CharacterSheet {
  return {
    ...sheet,
    abilityProgression: ensureAbilityProgression(sheet),
  };
}

/**
 * Verify that recorded history describes the character's
 * current class levels.
 *
 * This does not reconstruct missing multiclass history.
 */
function validateCharacterHistory(
  sheet: CharacterSheet,
  progression: AbilityProgressionState,
): void {
  if (progression.needsReconciliation) {
    throw new Error('Reconcile legacy ability history before selecting abilities.');
  }

  const history = progression.levelHistory;
  const characterLevel = getCharacterLevel(sheet);

  if (history.length !== characterLevel) {
    throw new Error(
      'Complete level history is required before ' +
      'selecting abilities.',
    );
  }

  const issues = validateLevelHistory(history);

  if (issues.length > 0) {
    throw new Error(issues.join('; '));
  }

  const recordedLevels = new Map<string, number>();

  for (const event of history) {
    recordedLevels.set(
      event.classId,
      event.classLevel,
    );
  }

  const currentLevels = new Map<string, number>();

  for (const entry of sheet.classes) {
    const definition = CLASSES.flat().find(
      (candidate) =>
        candidate.name.toLowerCase() ===
        entry.name.toLowerCase(),
    );

    if (!definition) {
      throw new Error(
        `Unknown character class: ${entry.name}`,
      );
    }

    currentLevels.set(
      definition.id,
      (currentLevels.get(definition.id) ?? 0) +
        entry.level,
    );
  }

  for (const [classId, level] of currentLevels) {
    if (recordedLevels.get(classId) !== level) {
      throw new Error(
        `Level history does not match ${classId} ` +
        `class level ${level}.`,
      );
    }
  }

  for (const classId of recordedLevels.keys()) {
    if (!currentLevels.has(classId)) {
      throw new Error(
        `Level history contains an unexpected class: ${classId}`,
      );
    }
  }
}

// ============================================================
// Default Character
// ============================================================

const defaultClass = getDefaultClass();

export function getDefaultCharacter(): CharacterSheet {
  const technicks = Array.from(
    new Set([
      ...defaultClass.startingTechnicks,
      'Power Attack',
    ]),
  );

  const talents = ['Provoke'];

  return {
    id: 'char-1',
    name: 'Kress',
    race: 'Human',
    zodiacSign: 'Aries',
    ethos: 'Pure Good',

    classes: [
      {
        name: defaultClass.name,
        level: 1,
      },
    ],

    baseAttributes: {
      str: 16,
      vit: 14,
      agi: 12,
      int: 10,
      mnd: 10,
      chr: 8,
    },

    currentHp: 32,
    tempHp: 0,

    currentMp: 6,
    tempMp: 0,

    breakStep: 0,
    heroPoints: 1,

    gold: 1000,

    notes:
      'Campaign notes, quest logs, and NPC interactions...',

    trainedSkills: [
      'Athletics',
      '1-Handed',
      '2-Handed',
    ],

    focusedSkills: [],

    technicks,
    talents,

    abilityProgression: importLegacyAbilities(
      technicks,
      talents,
    ),

    equipped: {},
    inventory: [],
  };
}

// ============================================================
// Store Interface
// ============================================================

export interface CharacterStore {
  roster: CharacterRoster;
  createCharacter: (sheet: CharacterSheet) => string;
  selectCharacter: (id: string) => void;
  updateCharacter: (sheet: CharacterSheet) => void;
  duplicateCharacter: (id: string, name?: string) => string;
  deleteCharacter: (id: string) => void;
  importCharacter: (sheet: CharacterSheet) => string;
  getCharacterSummaries: () => CharacterSummary[];
  getCharacterCount: () => number;
  sheet: CharacterSheet;
  hasCharacter: boolean;
  advancementUndo: CharacterSheet | null;
  advancementAfter: CharacterSheet | null;
  resetCharacter: (expectedId: string) => void;
  backstepCharacter: (expectedId: string, expectedLevel: number) => void;
  atlasEnabled: boolean;
  setAtlasEnabled: (enabled: boolean) => void;

  // Combat resources
  updateHp: (delta: number) => void;
  updateMp: (delta: number) => void;
  setBreakStep: (step: number) => void;

  // Hero Points
  useHeroPoint: () => void;
  resetHeroPoints: () => void;

  // Character information
  updateNotes: (notes: string) => void;
  setZodiacSign: (sign: ZodiacSign) => void;

  // Legacy upsert by ID. Do not use for external imports.
  importSheet: (sheet: CharacterSheet) => void;

  reconcileHistory: (expectedCharacterId: string, expectedProgression: AbilityProgressionState, draft: ReconciliationDraft) => void;

  // Ability acquisition
  acquireAbility: (
    slotId: string,
    abilityId: string,
  ) => void;


  
  // Character advancement
  saveAdvancement: (
    expectedCharacterId: string,
    expectedLevel: number,
    choices: AdvancementChoices,
  ) => void;
}

// ============================================================
// Roster transitions and persistence helpers
// ============================================================

type ActiveCharacter = Pick<
  CharacterStore,
  'sheet' | 'hasCharacter' | 'advancementUndo' | 'advancementAfter'
>;

type StorePatch = Partial<CharacterStore>;
type StoreUpdate = StorePatch | ((state: CharacterStore) => StorePatch);

type PersistedCharacterState = Partial<ActiveCharacter> & {
  roster?: CharacterRoster;
  atlasEnabled?: boolean;
};

// Prevent actions from overwriting storage after a failed hydration.
let hydrationError: unknown = null;

function findRecord(roster: CharacterRoster, id: string): CharacterRecord | undefined {
  return Object.prototype.hasOwnProperty.call(roster.characters, id)
    ? roster.characters[id]
    : undefined;
}

function requireRecord(roster: CharacterRoster, id: string): CharacterRecord {
  const record = findRecord(roster, id);
  if (!record) throw new Error(`Unknown character: ${id}`);
  return record;
}

function uniqueId(roster: CharacterRoster, preferred?: string): string {
  if (typeof preferred === 'string' && preferred.trim() && !findRecord(roster, preferred)) {
    return preferred;
  }
  let id: string;
  do {
    id = globalThis.crypto.randomUUID();
  } while (findRecord(roster, id));
  return id;
}

function cloneSheet(sheet: CharacterSheet): CharacterSheet {
  // Character sheets contain serializable game data only.
  return normalizeCharacter(structuredClone(sheet));
}

function makeRecord(sheet: CharacterSheet, timestamp: string): CharacterRecord {
  return {
    id: sheet.id,
    sheet,
    advancementUndo: null,
    advancementAfter: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    lastPlayedAt: null,
  };
}

function withRecord(roster: CharacterRoster, record: CharacterRecord): CharacterRoster {
  return {
    ...roster,
    characters: { ...roster.characters, [record.id]: record },
  };
}

/** Atomically expose the selected record through the original store API. */
function projectRoster(roster: CharacterRoster): Pick<CharacterStore, 'roster'> & ActiveCharacter {
  const current = roster.activeCharacterId === null
    ? undefined
    : requireRecord(roster, roster.activeCharacterId);

  return {
    roster,
    sheet: current?.sheet ?? getDefaultCharacter(),
    hasCharacter: current !== undefined,
    advancementUndo: current?.advancementUndo ?? null,
    advancementAfter: current?.advancementAfter ?? null,
  };
}

function activateRecord(roster: CharacterRoster, id: string, timestamp: string) {
  const record = requireRecord(roster, id);
  return projectRoster({
    ...withRecord(roster, { ...record, lastPlayedAt: timestamp }),
    activeCharacterId: id,
  });
}

function deleteRecord(roster: CharacterRoster, id: string) {
  requireRecord(roster, id);
  const characters = Object.fromEntries(
    Object.entries(roster.characters).filter(([key]) => key !== id),
  );
  const activeCharacterId = roster.activeCharacterId === id
    ? Object.keys(characters)[0] ?? null
    : roster.activeCharacterId;
  const next = { ...roster, characters, activeCharacterId };
  return activeCharacterId !== null && roster.activeCharacterId === id
    ? activateRecord(next, activeCharacterId, new Date().toISOString())
    : projectRoster(next);
}

/**
 * All existing gameplay actions use this single update path. The active sheet
 * and its saved record are updated within the same Zustand set operation.
 */
function synchronizePatch(state: CharacterStore, patch: StorePatch): StorePatch {
  if (patch.roster !== undefined) return patch; // Explicit roster transition.
  const id = state.roster.activeCharacterId;
  if (id === null) return patch;
  if (
    patch.sheet === undefined &&
    patch.advancementUndo === undefined &&
    patch.advancementAfter === undefined
  ) return patch;

  const current = requireRecord(state.roster, id);
  const sheet = patch.sheet ?? state.sheet;
  if (sheet.id !== id) throw new Error('Active character ID cannot change in a gameplay update.');
  const record: CharacterRecord = {
    ...current,
    sheet,
    advancementUndo: patch.advancementUndo === undefined ? state.advancementUndo : patch.advancementUndo,
    advancementAfter: patch.advancementAfter === undefined ? state.advancementAfter : patch.advancementAfter,
    updatedAt: new Date().toISOString(),
  };
  return { ...patch, roster: withRecord(state.roster, record) };
}

function restoreSnapshots(
  raw: CharacterSheet,
  normalized: CharacterSheet,
  undo: CharacterSheet | null | undefined,
  after: CharacterSheet | null | undefined,
): Pick<CharacterRecord, 'advancementUndo' | 'advancementAfter'> {
  try {
    if (undo && after) {
      assertCharacterSheet(undo);
      assertCharacterSheet(after);
      if (undo.id === raw.id && after.id === raw.id &&
          getCharacterLevel(undo) === getCharacterLevel(raw) - 1 &&
          JSON.stringify(raw) === JSON.stringify(after)) {
        return { advancementUndo: normalizeCharacter(undo), advancementAfter: normalized };
      }
    }
  } catch {
    // Invalid optional undo state must not prevent restoring a valid sheet.
  }
  return { advancementUndo: null, advancementAfter: null };
}

function restoreRoster(persisted: PersistedCharacterState): CharacterRoster {
  if (persisted.roster !== undefined) {
    const saved = persisted.roster;
    if (!saved || saved.schemaVersion !== CHARACTER_ROSTER_SCHEMA_VERSION ||
        !saved.characters || typeof saved.characters !== 'object' || Array.isArray(saved.characters) ||
        (saved.activeCharacterId !== null && typeof saved.activeCharacterId !== 'string')) {
      throw new Error('Unsupported or invalid saved roster. Restore a backup before continuing.');
    }
    const characters = Object.fromEntries(Object.entries(saved.characters).map(([id, record]) => {
      if (!record || record.id !== id || record.sheet?.id !== id) {
        throw new Error(`Invalid saved character record: ${id}`);
      }
      assertCharacterSheet(record.sheet);
      if (typeof record.createdAt !== 'string' || typeof record.updatedAt !== 'string' ||
          (record.lastPlayedAt !== null && typeof record.lastPlayedAt !== 'string')) {
        throw new Error('Invalid saved character timestamps: ' + id);
      }
      const sheet = normalizeCharacter(record.sheet);
      return [id, {
        ...record,
        sheet,
        ...restoreSnapshots(record.sheet, sheet, record.advancementUndo, record.advancementAfter),
      }];
    }));
    const restored = { ...saved, characters };
    if (restored.activeCharacterId !== null) requireRecord(restored, restored.activeCharacterId);
    if (restored.activeCharacterId === null && Object.keys(characters).length) {
      throw new Error('Saved roster has characters but no active character.');
    }
    return restored;
  }

  // Upgrade a single-character save written by 0.x without changing its ID.
  const sheet = persisted.sheet;
  // Only an explicit false flag proves a legacy fixture was not playable.
  // Ambiguous pre-flag saves are preserved, even if they resemble Kress.
  if (persisted.hasCharacter === false) return createEmptyRoster();
  if (!sheet) throw new Error('No recognizable character or roster was found in the saved data.');
  assertCharacterSheet(sheet);

  const normalized = normalizeCharacter(sheet);
  const timestamp = new Date().toISOString();
  const record: CharacterRecord = {
    ...makeRecord(normalized, timestamp),
    ...restoreSnapshots(sheet, normalized, persisted.advancementUndo, persisted.advancementAfter),
  };
  return {
    ...withRecord(createEmptyRoster(), record),
    activeCharacterId: record.id,
  };
}

// ============================================================
// Zustand Character Store
// ============================================================

export const useCharacterStore = create<CharacterStore>()(
  persist(
    (setState, get) => {
      const set = (update: StoreUpdate): void => {
        const health = getStorageHealth();
        if (hydrationError !== null || health.kind === 'read-error') {
          throw new Error('Saved character data could not be loaded. Back up and recover it before making changes.');
        }
        if (health.kind === 'write-error') {
          throw new Error('Character storage could not be written. Download a recovery file before continuing.');
        }
        if (health.kind === 'loading') {
          throw new Error('Saved character data is still loading.');
        }
        setState((state) => {
          const patch = typeof update === 'function' ? update(state) : update;
          return synchronizePatch(state, patch);
        });
      };

      const addCharacter = (incoming: CharacterSheet): string => {
        let id = '';
        set((state) => {
          id = uniqueId(state.roster, incoming.id);
          const timestamp = new Date().toISOString();
          const sheet = cloneSheet({ ...incoming, id });
          return activateRecord(withRecord(state.roster, makeRecord(sheet, timestamp)), id, timestamp);
        });
        return id;
      };

      return {
        roster: createEmptyRoster(),
        createCharacter: addCharacter,
        importCharacter: addCharacter,
        selectCharacter: (id) => set((state) => activateRecord(state.roster, id, new Date().toISOString())),
        updateCharacter: (incoming) => set((state) => {
          if (!state.hasCharacter || state.roster.activeCharacterId !== incoming.id) {
            throw new Error('Character changed. Reopen the editor before saving.');
          }
          return { sheet: cloneSheet(incoming), advancementUndo: null, advancementAfter: null };
        }),
        duplicateCharacter: (id, name) => {
          return addCharacter({
            ...requireRecord(get().roster, id).sheet,
            id: '', // Always generate a fresh identity for a duplicate.
            name: name?.trim() || `${requireRecord(get().roster, id).sheet.name} (Copy)`,
          });
        },
        deleteCharacter: (id) => set((state) => deleteRecord(state.roster, id)),
        getCharacterSummaries: () => Object.values(get().roster.characters).map(summarizeCharacter),
        getCharacterCount: () => Object.keys(get().roster.characters).length,

        // ------------------------------------------------------
        // Initial State
        // ------------------------------------------------------

        sheet: getDefaultCharacter(),
        // Internal compatibility fixture; never shown as a player's first character.
        hasCharacter: false,
        advancementUndo: null,
        advancementAfter: null,
        resetCharacter: (expectedId) => set((state) => {
          if (!state.hasCharacter || state.sheet.id !== expectedId) throw new Error('Character changed. Reopen reset confirmation.');
          return deleteRecord(state.roster, expectedId);
        }),
        backstepCharacter: (expectedId, expectedLevel) => set((state) => {
          const previous = state.advancementUndo;
          if (!previous || !state.advancementAfter || JSON.stringify(state.sheet) !== JSON.stringify(state.advancementAfter) || state.sheet.id !== expectedId || getCharacterLevel(state.sheet) !== expectedLevel || previous.id !== expectedId || getCharacterLevel(previous) !== expectedLevel - 1) {
            throw new Error('No matching advancement snapshot is available. Backstepping is blocked to protect character data.');
          }
          return { sheet: previous, advancementUndo: null, advancementAfter: null };
        }),
        atlasEnabled: false,
        setAtlasEnabled: (enabled) => set({ atlasEnabled: enabled }),

        // ------------------------------------------------------
        // HP Management
        // ------------------------------------------------------

        updateHp: (delta) =>
          set((state) => ({
            sheet: {
              ...state.sheet,
              currentHp: Math.max(
                0,
                Math.min(Math.max(state.sheet.currentHp, getCharacterResources(state.sheet).maxHp), state.sheet.currentHp + delta),
              ),
            },
          })),

        // ------------------------------------------------------
        // MP Management
        // ------------------------------------------------------

        updateMp: (delta) =>
          set((state) => ({
            sheet: {
              ...state.sheet,
              currentMp: Math.max(
                0,
                Math.min(Math.max(state.sheet.currentMp, getCharacterResources(state.sheet).maxMp), state.sheet.currentMp + delta),
              ),
            },
          })),

        // ------------------------------------------------------
        // Break Gauge
        // ------------------------------------------------------

        setBreakStep: (step) =>
          set((state) => ({
            sheet: {
              ...state.sheet,
              breakStep: Math.min(
                MAX_BREAK_STEP,
                Math.max(0, step),
              ),
            },
          })),

        // ------------------------------------------------------
        // Hero Point Management
        // ------------------------------------------------------

        useHeroPoint: () =>
          set((state) => ({
            sheet: {
              ...state.sheet,
              heroPoints: Math.max(
                0,
                state.sheet.heroPoints - 1,
              ),
            },
          })),

        resetHeroPoints: () =>
          set((state) => {
            const level = getCharacterLevel(state.sheet);

            return {
              sheet: {
                ...state.sheet,
                heroPoints: getMaxHeroPoints(level),
              },
            };
          }),

        // ------------------------------------------------------
        // Notes
        // ------------------------------------------------------

        updateNotes: (notes) =>
          set((state) => ({
            sheet: {
              ...state.sheet,
              notes,
            },
          })),

        // ------------------------------------------------------
        // Zodiac Sign
        // ------------------------------------------------------

        setZodiacSign: (sign) =>
          set((state) => ({
            sheet: {
              ...state.sheet,
              zodiacSign: sign,
            },
          })),

        // ------------------------------------------------------
        // Character Import
        // ------------------------------------------------------

        importSheet: (newSheet) =>
          set((state) => {
            // Existing editor/equipment consumers and historical tests expect an
            // upsert with the supplied ID. External imports must use importCharacter.
            const id = typeof newSheet.id === 'string' && newSheet.id.trim()
              ? newSheet.id
              : uniqueId(state.roster);
            const timestamp = new Date().toISOString();
            const sheet = cloneSheet({ ...newSheet, id });
            const previous = findRecord(state.roster, id);
            const record = {
              ...makeRecord(sheet, timestamp),
              createdAt: previous?.createdAt ?? timestamp,
            };
            return activateRecord(withRecord(state.roster, record), id, timestamp);
          }),

        // ------------------------------------------------------
        // Atomic Ability Acquisition
        // ------------------------------------------------------

        reconcileHistory: (expectedCharacterId, expectedProgression, draft) =>
          set((state) => {
            if (state.sheet.id !== expectedCharacterId || state.sheet.abilityProgression !== expectedProgression) {
              throw new Error('Character changed while reconciling. Reopen the wizard.');
            }
            return {
              advancementUndo: null,
              advancementAfter: null,
              sheet: {
                ...state.sheet,
                abilityProgression: reconcileCharacter(state.sheet, draft, state.atlasEnabled),
              },
            };
          }),

        acquireAbility: (slotId, abilityId) =>
          set((state) => {
            const current = state.sheet;

            // Read the latest progression state.
            const progression =
              ensureAbilityProgression(current);

            // Never invent multiclass advancement history.
            validateCharacterHistory(
              current,
              progression,
            );

            // Generate slots from authoritative history.
            const slots = generateAbilitySlots(
              progression.levelHistory,
            );

            const slot = slots.find(
              (entry) => entry.id === slotId,
            );

            if (!slot) {
              throw new Error(
                `Unknown progression slot: ${slotId}`,
              );
            }

            // Reject already-spent slots.
            if (
              progression.acquisitions.some(
                (entry) => entry.slotId === slotId,
              )
            ) {
              throw new Error(
                'This ability selection slot is already spent.',
              );
            }

            // Validate all previously recorded acquisitions.
            const existingIssues =
              validateAcquisitionSlots(
                slots,
                progression.acquisitions,
              );

            if (existingIssues.length > 0) {
              throw new Error(
                existingIssues.join('; '),
              );
            }

            // Resolve the ability from the registry.
            const rule = abilityRegistry.find(
              (entry) => entry.id === abilityId,
            );

            if (!rule) {
              throw new Error(
                `Unknown ability: ${abilityId}`,
              );
            }

            // Construct eligibility using recorded facts.
            //
            // Historical attributes, training, and ability
            // snapshots are intentionally omitted.
            //
            // Requirements that depend on unavailable
            // history must remain unresolved.
            const context = getAbilityEligibilityContext(slot, progression.acquisitions, state.atlasEnabled, progression.levelHistory);

            // Validate and create the acquisition.
            // This function must not mutate existing state.
            const acquisitions =
              validateAbilityAcquisition(
                slot,
                rule,
                context,
              );

            // Validate the complete resulting ledger.
            const acquisitionIssues =
              validateAcquisitionSlots(
                slots,
                acquisitions,
              );

            if (acquisitionIssues.length > 0) {
              throw new Error(
                acquisitionIssues.join('; '),
              );
            }

            // Maintain legacy name-based compatibility.
            //
            // Repeatable acquisitions remain distinct in
            // the authoritative progression ledger.
            const technicks =
              rule.kind === 'technick' &&
              !current.technicks.includes(rule.name)
                ? [
                    ...current.technicks,
                    rule.name,
                  ]
                : current.technicks;

            const talents =
              rule.kind === 'talent' &&
              !current.talents.includes(rule.name)
                ? [
                    ...current.talents,
                    rule.name,
                  ]
                : current.talents;

            // Single atomic state update.
            return {
              sheet: {
                ...current,

                abilityProgression: {
                  ...progression,
                  acquisitions,
                },

                technicks,
                talents,
              },
            };
          }),

        // ------------------------------------------------------
        // Character Advancement
        // ------------------------------------------------------

        saveAdvancement: (
          expectedCharacterId,
          expectedLevel,
          choices,
        ) =>
          set((state) => {
            const current = state.sheet;

            const currentLevel =
              getCharacterLevel(current);

            // Prevent stale advancement previews.
            if (
              current.id !== expectedCharacterId ||
              currentLevel !== expectedLevel
            ) {
              throw new Error(
                'Character changed since preview. ' +
                'Close advancement and try again.',
              );
            }

            // Enforce character level cap.
            if (
              currentLevel >= MAX_CHARACTER_LEVEL
            ) {
              throw new Error(
                'Character has reached the maximum level.',
              );
            }

            // Revalidate against latest character state.
            const result = advanceCharacter(
              current,
              choices,
            );

            // Preserve existing progression metadata
            // if advancement returns an older sheet shape.
            const progression =
              ensureAbilityProgression(current);

            const advanced = result.character;

            return {
              advancementUndo: current,
              advancementAfter: { ...advanced, abilityProgression: advanced.abilityProgression ?? progression },
              sheet: {
                ...advanced,
                abilityProgression:
                  advanced.abilityProgression ??
                  progression,
              },
            };
          }),
      };
    },

    // --------------------------------------------------------
    // Persistence Configuration
    // --------------------------------------------------------
    {
      name: CHARACTER_STORAGE_KEY,
      version: CHARACTER_STORAGE_VERSION,
      storage: createJSONStorage<PersistedCharacterState>(() => createCharacterStorage()),
      // Store just the authoritative roster and global preference. The active
      // projection is reconstructed, avoiding duplicate saved sheets.
      partialize: (state) => ({ roster: state.roster, atlasEnabled: state.atlasEnabled }),
      merge: (persistedState, currentState) => {
        if (persistedState === undefined) return currentState;
        if (persistedState === null || typeof persistedState !== 'object' || Array.isArray(persistedState)) {
          throw new Error('Invalid saved character state.');
        }
        const persisted = persistedState as PersistedCharacterState;
        return {
          ...currentState,
          ...projectRoster(restoreRoster(persisted)),
          atlasEnabled: persisted.atlasEnabled === true,
        };
      },
      onRehydrateStorage: () => {
        beginStorageHydration();
        return (_state, error) => {
          hydrationError = error ?? null;
          finishStorageHydration(error);
          if (error) console.error('LATA character hydration failed; writes are blocked.', error);
        };
      },
    },
  ),
);
