import { useEffect, useRef, useState } from 'react';
import { X, Copy, Check, Upload, AlertCircle, Box } from 'lucide-react';
import { getDefaultCharacter, useCharacterStore } from '../../store/useCharacterStore';
import { exportToFoundryActor, importFromFoundryActor } from '../../engine/foundryAdapter';
import type { CharacterSheet } from '../../types';
import {
  getPortrait,
  putPortrait,
  removePortrait,
  notifyPortraitUpdated,
} from '../../engine/portraitStorage';

interface JsonSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SyncMode = 'native' | 'foundry';
type PortraitState =
  | { characterId: string; status: 'ready'; dataUrl: string | null }
  | { characterId: string; status: 'unavailable' };

const ATTRIBUTE_KEYS = ['str', 'vit', 'agi', 'int', 'mnd', 'chr'] as const;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonemptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

function isEquipment(value: unknown): boolean {
  return isObject(value) &&
    isNonemptyString(value.id) &&
    isNonemptyString(value.name) &&
    isNonemptyString(value.slot) &&
    isFiniteNumber(value.bulk);
}

/**
 * Structural validation at the JSON boundary. Rules validation and legacy
 * ability-history reconciliation remain the responsibility of the engine.
 */
function assertCharacterSheet(value: unknown): asserts value is CharacterSheet {
  if (!isObject(value)) throw new Error('Expected a character sheet object.');

  for (const key of ['id', 'name', 'race', 'ethos', 'zodiacSign'] as const) {
    if (!isNonemptyString(value[key])) {
      throw new Error(`Invalid character sheet: missing or invalid ${key}.`);
    }
  }

  if (
    !Array.isArray(value.classes) ||
    value.classes.length === 0 ||
    !value.classes.every((entry: unknown) =>
      isObject(entry) &&
      isNonemptyString(entry.name) &&
      isFiniteNumber(entry.level) &&
      Number.isInteger(entry.level) &&
      entry.level >= 1,
    )
  ) {
    throw new Error('Invalid character sheet: classes must contain valid names and levels.');
  }

  const attributes = value.baseAttributes;
  if (!isObject(attributes) || !ATTRIBUTE_KEYS.every((key) => isFiniteNumber(attributes[key]))) {
    throw new Error('Invalid character sheet: all six base attributes are required.');
  }

  for (const key of ['currentHp', 'tempHp', 'currentMp', 'tempMp', 'breakStep', 'heroPoints', 'gold'] as const) {
    if (!isFiniteNumber(value[key])) {
      throw new Error(`Invalid character sheet: missing or invalid ${key}.`);
    }
  }

  for (const key of ['trainedSkills', 'focusedSkills', 'technicks', 'talents'] as const) {
    if (!isStringArray(value[key])) {
      throw new Error(`Invalid character sheet: ${key} must be an array of names.`);
    }
  }

  if (typeof value.notes !== 'string') {
    throw new Error('Invalid character sheet: notes must be text.');
  }

  if (!isObject(value.equipped) || !Object.values(value.equipped).every((item) => item === undefined || isEquipment(item))) {
    throw new Error('Invalid character sheet: equipped items are invalid.');
  }

  if (!Array.isArray(value.inventory) || !value.inventory.every(isEquipment)) {
    throw new Error('Invalid character sheet: inventory is invalid.');
  }

  if (value.racialAttributeChoice !== undefined &&
      !ATTRIBUTE_KEYS.some((key) => key === value.racialAttributeChoice)) {
    throw new Error('Invalid character sheet: racial attribute choice.');
  }

  if (value.attributeIncreases !== undefined &&
      (!isObject(value.attributeIncreases) ||
       !Object.values(value.attributeIncreases).every(isFiniteNumber))) {
    throw new Error('Invalid character sheet: attribute increases are invalid.');
  }

  const progression = value.abilityProgression;
  if (progression !== undefined &&
      (!isObject(progression) ||
       !Array.isArray(progression.levelHistory) ||
       !Array.isArray(progression.acquisitions))) {
    throw new Error('Invalid character sheet: ability progression is invalid.');
  }
}

function readNativeBackup(parsed: unknown): {
  character: CharacterSheet;
  portraitDataUrl: string | undefined;
} {
  if (!isObject(parsed)) throw new Error('Expected a native character backup object.');

  const { portraitDataUrl, ...character } = parsed;
  assertCharacterSheet(character);

  if (portraitDataUrl !== undefined &&
      (typeof portraitDataUrl !== 'string' ||
       !/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,/i.test(portraitDataUrl))) {
    throw new Error('Invalid portrait backup. Expected an embedded image data URL.');
  }

 return {
  character,
  portraitDataUrl:
    typeof portraitDataUrl === 'string'
      ? portraitDataUrl
      : undefined,
};
}

/**
 * Foundry's adapter accepts a fallback sheet. Never use another player's
 * active character here: unmapped fields could carry over private notes,
 * equipment or progression.
 */
function makeFoundryImportBase(name: string): CharacterSheet {
  const base = getDefaultCharacter();
  delete base.abilityProgression;
  delete base.racialAttributeChoice;
  delete base.attributeIncreases;

  return {
    ...base,
    id: crypto.randomUUID(),
    name,
    notes: '',
    gold: 0,
    tempHp: 0,
    tempMp: 0,
    breakStep: 0,
    trainedSkills: [],
    focusedSkills: [],
    technicks: [],
    talents: [],
    equipped: {},
    inventory: [],
  };
}

export default function JsonSyncModal({ isOpen, onClose }: JsonSyncModalProps) {
  // A fresh modal session cannot retain a previous import draft or status.
  return isOpen ? <JsonSyncSession onClose={onClose} /> : null;
}

function JsonSyncSession({ onClose }: Pick<JsonSyncModalProps, 'onClose'>) {
  const { sheet, hasCharacter, importCharacter } = useCharacterStore();
  const [syncMode, setSyncMode] = useState<SyncMode>('native');
  const [jsonText, setJsonText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portrait, setPortrait] = useState<PortraitState | null>(null);
  const [importing, setImporting] = useState(false);
  const [importWarning, setImportWarning] = useState<string | null>(null);
  const importLock = useRef(false);
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const characterId = hasCharacter ? sheet.id : null;

  useEffect(() => {
    if (!characterId) return;
    let active = true;

    // Tag each result with the originating ID to prevent a stale portrait
    // from appearing in a different character's export.
    getPortrait(characterId)
      .then((dataUrl) => {
        if (active) setPortrait({ characterId, status: 'ready', dataUrl });
      })
      .catch(() => {
        if (active) setPortrait({ characterId, status: 'unavailable' });
      });

    return () => { active = false; };
  }, [characterId]);

  useEffect(() => () => {
    if (copyTimeout.current !== null) clearTimeout(copyTimeout.current);
  }, []);

  const activePortrait = portrait?.characterId === characterId ? portrait : null;
  const portraitLoading = characterId !== null && activePortrait === null;
  const portraitDataUrl = activePortrait?.status === 'ready' ? activePortrait.dataUrl : null;
  const portraitUnavailable = activePortrait?.status === 'unavailable';

  const currentExportString = !hasCharacter
    ? ''
    : syncMode === 'native'
      ? JSON.stringify({ ...sheet, ...(portraitDataUrl ? { portraitDataUrl } : {}) }, null, 2)
      : JSON.stringify(exportToFoundryActor(sheet), null, 2);

  const completedWithWarning = importWarning !== null;
  const canCopy = hasCharacter && !importing && !completedWithWarning &&
    !(syncMode === 'native' && portraitLoading);

  const changeMode = (mode: SyncMode) => {
    setSyncMode(mode);
    setError(null);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!canCopy) return;

    try {
      await navigator.clipboard.writeText(currentExportString);
      setCopied(true);
      setError(null);
      if (copyTimeout.current !== null) clearTimeout(copyTimeout.current);
      copyTimeout.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Unable to copy JSON to your clipboard. Select and copy the export manually.');
    }
  };

  const handleImport = async () => {
    if (importLock.current || completedWithWarning || !jsonText.trim()) return;
    importLock.current = true;
    setImporting(true);
    setError(null);

    try {
      const parsed: unknown = JSON.parse(jsonText);
      let character: CharacterSheet;
      let importedPortrait: string | undefined = undefined;

      if (syncMode === 'native') {
        const backup = readNativeBackup(parsed);
        character = backup.character;
        importedPortrait = backup.portraitDataUrl;
      } else {
        if (!isObject(parsed) || !isNonemptyString(parsed.name) || !isObject(parsed.system)) {
          throw new Error('Invalid Foundry VTT Actor JSON. Missing name or system block.');
        }

        character = importFromFoundryActor(
          parsed as unknown as Parameters<typeof importFromFoundryActor>[0],
          makeFoundryImportBase(parsed.name),
        );
        assertCharacterSheet(character);
      }

      // Commit the sheet first. The returned ID is authoritative, especially
      // when the pasted character has an ID already used by the roster.
      const importedId = importCharacter(character);

      try {
        if (importedPortrait !== undefined) {
          await putPortrait(importedId, importedPortrait);
        } else {
          // Clear an orphaned portrait only for the newly assigned ID.
          // Never touch the original backup ID if the store remapped it.
          await removePortrait(importedId);
        }
        notifyPortraitUpdated(importedId);
      } catch {
        // Sheet import already succeeded. Do not encourage another import
        // or roll back the newly created character due to a portrait error.
        setImportWarning(
          `${character.name} was added to your roster, but portrait storage could not be updated. You can manage the new character's portrait in the editor.`,
        );
        return;
      }

      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to import character JSON.');
    } finally {
      importLock.current = false;
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm">
      <div className="bg-arc-card border border-arc-border w-full max-w-lg rounded-xl shadow-2xl overflow-y-auto max-h-[92vh] text-xs text-slate-200"
        role="dialog" aria-modal="true" aria-label="Backup and VTT Sync">
        <div className="p-3.5 border-b border-arc-border flex items-center justify-between bg-arc-bg/50">
          <span className="font-bold text-slate-100 uppercase tracking-wide">Backup &amp; VTT Sync</span>
          <button type="button" onClick={onClose} disabled={importing}
            aria-label="Close backup and sync" className="text-slate-400 hover:text-white disabled:opacity-40">
            <X size={16} />
          </button>
        </div>

        <div className="px-4 pt-3 flex gap-2">
          <button
            type="button"
            onClick={() => changeMode('native')}
            disabled={importing || completedWithWarning}
            className={`px-3 py-1 rounded text-xs font-semibold transition-all ${
              syncMode === 'native'
                ? 'bg-arc-accent text-slate-950 font-bold'
                : 'bg-arc-bg text-slate-400 border border-arc-border hover:text-white'
            }`}
          >
            Native Sheet JSON
          </button>
          <button
            type="button"
            onClick={() => changeMode('foundry')}
            disabled={importing || completedWithWarning}
            className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1 transition-all ${
              syncMode === 'foundry'
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'bg-arc-bg text-slate-400 border border-arc-border hover:text-white'
            }`}
          >
            <Box size={13} /> Foundry VTT Actor
          </button>
        </div>

        <div className="p-4 space-y-4">
          {hasCharacter ? (
            <div>
              <div className="flex justify-between items-center mb-1 gap-2">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {syncMode === 'native' ? 'Export Native Last Arc JSON' : 'Export Foundry Actor JSON'}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!canCopy}
                  className="text-arc-accent hover:underline flex items-center gap-1 font-semibold text-[11px] disabled:opacity-40"
                >
                  {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  {copied ? 'Copied to Clipboard!' : 'Copy JSON'}
                </button>
              </div>
              <p className="mb-2 text-[11px] text-slate-400">Exporting {sheet.name} only.</p>
              <textarea
                readOnly
                aria-label="Character export JSON"
                value={canCopy ? currentExportString : ''}
                placeholder={syncMode === 'native' && portraitLoading ? 'Loading portrait storage…' : undefined}
                rows={5}
                className="w-full bg-arc-bg border border-arc-border rounded p-2 font-mono text-[10px] text-slate-300 resize-none focus:outline-none"
              />
              {syncMode === 'native' && portraitUnavailable && (
                <p className="mt-1 text-[11px] text-amber-400" role="status">
                  Portrait storage is unavailable. Your JSON export will contain the sheet only.
                </p>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">
              No character selected. Import a backup below to add your first character.
            </p>
          )}

          <div className="border-t border-arc-border pt-3">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
              Import ({syncMode === 'native' ? 'Paste Last Arc JSON' : 'Paste Foundry Actor JSON'})
            </span>
            <p className="mb-2 text-[11px] text-slate-400">
              Imports add a new character to your roster. Existing characters are never replaced.
            </p>
            <textarea
              aria-label="Character import JSON"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              disabled={importing || completedWithWarning}
              placeholder={`Paste ${syncMode === 'native' ? 'Last Arc' : 'Foundry VTT'} JSON here...`}
              rows={4}
              className="w-full bg-arc-bg border border-arc-border rounded p-2 font-mono text-[10px] text-slate-200 resize-none focus:outline-none focus:border-arc-accent"
            />

            {error && (
              <div role="alert" className="mt-2 text-rose-400 flex items-center gap-1 text-[11px]">
                <AlertCircle size={12} /> {error}
              </div>
            )}

            {importWarning && (
              <div role="status" className="mt-2 text-amber-400 flex items-center gap-1 text-[11px]">
                <AlertCircle size={12} /> {importWarning}
              </div>
            )}
          </div>
        </div>

        <div className="p-3 border-t border-arc-border bg-arc-bg/80 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="px-3 py-1.5 rounded border border-arc-border text-slate-300 hover:bg-arc-card disabled:opacity-40"
          >
            {completedWithWarning ? 'Done' : 'Cancel'}
          </button>
          {!completedWithWarning && (
            <button
              type="button"
              onClick={handleImport}
              disabled={!jsonText.trim() || importing}
              className="px-3.5 py-1.5 rounded bg-arc-accent text-slate-950 font-bold hover:brightness-110 disabled:opacity-40 flex items-center gap-1.5 shadow-md"
            >
              <Upload size={14} /> {importing ? 'Importing…' : 'Import to Roster'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
