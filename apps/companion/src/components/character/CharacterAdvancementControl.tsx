import { useState } from 'react';
import { useCharacterStore } from '../../store/useCharacterStore';
import CharacterAdvancementModal from './CharacterAdvancementModal';
import { ArrowUpCircle } from 'lucide-react';

/**
 * Place next to the character level display.
 * Requires CharacterAdvancementModal.onConfirm(characterId, expectedLevel, choices).
 */
export function CharacterAdvancementControl() {
  const [isOpen, setIsOpen] = useState(false);
  const sheet = useCharacterStore((state) => state.sheet);
  const saveAdvancement = useCharacterStore((state) => state.saveAdvancement);

  const characterLevel = sheet.classes.reduce(
    (total, characterClass) => total + characterClass.level,
    0,
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={characterLevel >= 20}
        title={characterLevel >= 20 ? 'Maximum character level reached' : 'Advance Character'}
        aria-label="Advance Character"
        className="flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-lg border border-cyan-500/60 bg-[#07243a] px-1.5 py-2 text-xs font-semibold text-cyan-100 shadow-[inset_0_0_14px_rgba(6,182,212,.1)] transition-colors hover:bg-arc-cardHover focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-row sm:gap-2 sm:text-sm"
      >
        <ArrowUpCircle size={18} aria-hidden="true" />
        <span>Level Up</span>
      </button>

      <CharacterAdvancementModal
        open={isOpen}
        sheet={sheet}
        onClose={() => setIsOpen(false)}
        onConfirm={(characterId, expectedLevel, choices) => {
          saveAdvancement(characterId, expectedLevel, choices);
        }}
      />
    </>
  );
}

export default CharacterAdvancementControl;
