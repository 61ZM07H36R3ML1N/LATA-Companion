import { useState } from 'react';
import { DEFAULT_PREFS, PANEL_IDS, PANEL_LABELS, WORKSPACE_PRESETS, replaceWorkspacePanel, type PanelCount, type PanelId, type Preset, type WorkspacePreferences } from '../../engine/workspaceLayout';

const presets: { id: Preset; label: string }[] = [
  { id: 'combat', label: 'Combat' }, { id: 'exploration', label: 'Exploration' },
  { id: 'inventory', label: 'Inventory' }, { id: 'vtt', label: 'VTT companion' },
];

export default function WorkspaceControls({ preferences, onChange, activeCount, onFocus, segmented }: {
  preferences: WorkspacePreferences;
  onChange: (next: WorkspacePreferences) => void;
  activeCount: number;
  onFocus: (id: PanelId) => void;
  segmented: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const selectClass = 'min-h-11 min-w-0 w-full rounded-lg border border-arc-border bg-arc-bg px-2 text-sm text-slate-100';
  return <section className="space-y-2 rounded-lg border border-arc-border bg-arc-card p-2" aria-label="Workspace layout">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-slate-300">{activeCount} {activeCount === 1 ? 'panel' : 'panels'}{segmented ? ' · Hinge-safe' : ''}</span>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        className="min-h-11 rounded border border-arc-border px-3 text-sm font-semibold text-arc-gold">Customize layout</button>
    </div>
    {expanded && <div className="space-y-3 border-t border-arc-border pt-3">
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => <button type="button" key={preset.id}
          onClick={() => {
            onChange({ ...DEFAULT_PREFS, panels: [...WORKSPACE_PRESETS[preset.id]], count: preset.id === 'vtt' ? 2 : 'auto' });
            onFocus(WORKSPACE_PRESETS[preset.id][0]);
          }}
          className="min-h-11 rounded border border-arc-border px-3 text-sm hover:border-arc-gold">{preset.label} preset</button>)}
      </div>
      <label className="block space-y-1 text-xs text-slate-300">Preferred panel count
        <select className={selectClass} value={String(preferences.count)} onChange={(event) => {
          const count = event.target.value === 'auto' ? 'auto' : Number(event.target.value) as PanelCount;
          onChange({ ...preferences, count });
        }}>
          <option value="auto">Automatic</option><option value="1">One</option><option value="2">Two</option><option value="3">Three</option>
        </select>
      </label>
      <div className="workspace-slot-editor grid gap-2">
        {preferences.panels.map((id, index) => <label key={index} className="block min-w-0 space-y-1 text-xs text-slate-300">Panel {index + 1}
          <select className={selectClass} value={id} onChange={(event) => {
            const panel = event.target.value as PanelId;
            onChange(replaceWorkspacePanel(preferences, index, panel));
            if (index === 0) onFocus(panel);
          }}>{PANEL_IDS.map((option) => <option key={option} value={option}>{PANEL_LABELS[option]}</option>)}</select>
        </label>)}
      </div>
      <p className="text-xs text-slate-400">Choose the number and order of panes. Selecting a panel already in another slot swaps them. Smaller windows automatically show fewer panels without losing your preferences.</p>
      <button type="button" className="min-h-11 rounded-lg border border-arc-border px-3 text-sm text-slate-200"
        onClick={() => { onChange(DEFAULT_PREFS); onFocus('combat'); }}>Reset layout</button>
    </div>}
  </section>;
}
