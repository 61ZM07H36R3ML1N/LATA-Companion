import { useState, useMemo } from 'react';
import { Search, ShieldAlert, Award, Star } from 'lucide-react';
import { SKILLS } from '../../data';
import { useCharacterStore } from '../../store/useCharacterStore';
import { calculateSkill } from '../../engine/skills';
import { getBreakState } from '../../engine/breakGauge';

interface SkillTableProps {
  onRoll: (sides: number, label: string, explodes?: boolean, count?: number, modifier?: number) => void;
}

export default function SkillTable({ onRoll }: SkillTableProps) {
  const { sheet } = useCharacterStore();
  const [search, setSearch] = useState('');
  const [filterAttr, setFilterAttr] = useState<string>('all');

  const filteredSkills = useMemo(() => {
    return SKILLS.filter((s) => {
      const matchesSearch = (s.name ?? '').toLowerCase().includes(search.toLowerCase());
      const matchesAttr = filterAttr === 'all' || s.attribute === filterAttr;
      return matchesSearch && matchesAttr;
    });
  }, [search, filterAttr]);

  return (
    <div className="workspace-skill-list space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-arc-card p-2.5 rounded-lg border border-arc-border">
        <div className="relative flex-1 min-w-35">
          <Search size={14} className="absolute left-2.5 top-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search skills..."
            className="min-h-11 w-full bg-arc-bg border border-arc-border rounded pl-8 pr-2 py-1 text-slate-200 focus:outline-none focus:border-arc-accent text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {['all', 'str', 'vit', 'agi', 'int', 'mnd', 'chr'].map((attr) => (
            <button
              key={attr}
              onClick={() => setFilterAttr(attr)}
              className={`min-h-9 px-2 py-1 rounded uppercase font-semibold text-[10px] transition-all ${
                filterAttr === attr
                  ? 'bg-arc-accent text-slate-950 font-bold'
                  : 'bg-arc-bg text-slate-400 hover:text-slate-200 border border-arc-border'
              }`}
            >
              {attr}
            </button>
          ))}
        </div>
      </div>

      <div className="workspace-skill-grid grid grid-cols-1 gap-2">
        {filteredSkills.map((skill) => {
          const calculation = calculateSkill(sheet, skill.name);
          const isTrained = calculation.trainingBonus > 0;
          const isFocused = calculation.focusBonus > 0;
          const penalty = calculation.armorPenalty;
          const totalMod = calculation.total + getBreakState(sheet.breakStep).penalty;

          return (
            <div
              key={skill.name}
              className={`p-2.5 rounded-lg border transition-all flex items-center justify-between ${
                isTrained
                  ? 'bg-arc-card border-slate-700 hover:border-arc-accent'
                  : 'bg-arc-bg border-arc-border opacity-85 hover:border-slate-600'
              }`}
            >
              <div className="flex flex-col min-w-0 pr-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-200 break-words">{skill.name}</span>
                  <span className="text-[10px] font-mono uppercase text-slate-400">
                    ({skill.attribute})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  {isTrained && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold flex items-center gap-0.5">
                      <Award size={10} /> Trained (+5)
                    </span>
                  )}
                  {isFocused && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold flex items-center gap-0.5">
                      <Star size={10} /> Focused (+5)
                    </span>
                  )}
                  {skill.armorPenalty && penalty < 0 && (
                    <span
                      title={`Armor Check Penalty: ${penalty}`}
                      className="text-[9px] px-1 py-0.2 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-0.5"
                    >
                      <ShieldAlert size={10} /> {penalty}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button" disabled={!calculation.canRoll}
                onClick={() =>
                  onRoll(
                    20,
                    `${skill.name} Check (${totalMod >= 0 ? `+${totalMod}` : totalMod})`,
                    false, 1, totalMod
                  )
                }
                className="min-h-11 min-w-11 shrink-0 px-2.5 py-1 bg-arc-bg hover:bg-arc-cardHover border border-arc-border hover:border-arc-accent rounded font-mono font-bold text-arc-accent transition-all text-xs shadow-sm disabled:opacity-40"
              >
                {totalMod >= 0 ? `+${totalMod}` : totalMod}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
