export const PANEL_IDS = ['combat', 'skills', 'dice', 'character', 'inventory', 'abilities', 'notes'] as const;
export type PanelId = typeof PANEL_IDS[number];
export type PanelCount = 'auto' | 1 | 2 | 3;
export type Capacity = 1 | 2 | 3;
export type Ratios = [number, number] | [number, number, number];
export const PANEL_LABELS: Record<PanelId, string> = {
  combat: 'Combat', skills: 'Skills', dice: 'Session dice', character: 'Character statistics',
  inventory: 'Inventory', abilities: 'Talents & Technicks', notes: 'Notes',
};
export const WORKSPACE_PRESETS = {
  combat: ['combat', 'skills', 'dice'],
  exploration: ['skills', 'character', 'notes'],
  inventory: ['inventory', 'character', 'abilities'],
  vtt: ['combat', 'dice', 'skills'],
} as const satisfies Record<string, readonly [PanelId, PanelId, PanelId]>;
export type Preset = keyof typeof WORKSPACE_PRESETS;
export interface WorkspacePreferences {
  panels: [PanelId, PanelId, PanelId];
  count: PanelCount;
  two: [number, number];
  three: [number, number, number];
}
export const WORKSPACE_KEY = 'last-arc-adventure-workspace-v1';
export const MIN_PANEL_WIDTH = 300;
export const DIVIDER_WIDTH = 12;
export const DEFAULT_PREFS: WorkspacePreferences = {
  panels: [...WORKSPACE_PRESETS.combat], count: 'auto', two: [0.59, 0.41], three: [0.40, 0.34, 0.26],
};

function validPanel(value: unknown): value is PanelId {
  return typeof value === 'string' && PANEL_IDS.some((id) => id === value);
}
function validRatios(value: unknown, length: number): value is Ratios {
  return Array.isArray(value) && value.length === length && value.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 1)
    && Math.abs(value.reduce((sum, n) => sum + n, 0) - 1) < 0.001;
}
export function parseWorkspacePreferences(raw: string | null): WorkspacePreferences {
  try {
    const prefs: unknown = JSON.parse(raw ?? 'null');
    if (!prefs || typeof prefs !== 'object') return DEFAULT_PREFS;
    const p = prefs as Partial<WorkspacePreferences>;
    return {
      panels: Array.isArray(p.panels) && p.panels.length === 3 && p.panels.every(validPanel) && new Set(p.panels).size === 3
        ? p.panels : DEFAULT_PREFS.panels,
      count: p.count === 'auto' || p.count === 1 || p.count === 2 || p.count === 3 ? p.count : 'auto',
      two: validRatios(p.two, 2) ? p.two : DEFAULT_PREFS.two,
      three: validRatios(p.three, 3) ? p.three : DEFAULT_PREFS.three,
    };
  } catch { return DEFAULT_PREFS; }
}

export function workspaceCapacity(width: number, sideBySideSegments = false): Capacity {
  // A fold/hinge can separate two panes even when total width is under 680px.
  if (sideBySideSegments) return 2;
  return width >= 1400 ? 3 : width >= 680 ? 2 : 1;
}

export function getVisiblePanels(
  prefs: WorkspacePreferences, active: PanelId, capacity: Capacity,
): PanelId[] {
  const count = Math.min(capacity, prefs.count === 'auto' ? capacity : prefs.count);
  const panels = prefs.panels.includes(active) ? [...prefs.panels] : [active, ...prefs.panels.slice(1)];
  if (count === 1) return [active];
  if (count === 3) return panels;
  // Keep dice at hand for the default combat workspace; other arrangements
  // follow the configured panel order. An unconfigured active view is temporary.
  const defaultCombat = prefs.panels.every((panel, index) => panel === WORKSPACE_PRESETS.combat[index]);
  const companion = defaultCombat && active !== 'dice' && panels.includes('dice') ? 'dice' : panels.find((id) => id !== active);
  return panels.filter((id) => id === active || id === companion);
}

export function replaceWorkspacePanel(prefs: WorkspacePreferences, slot: number, panel: PanelId): WorkspacePreferences {
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) return prefs;
  const panels = [...prefs.panels] as WorkspacePreferences['panels'];
  const previous = panels[slot];
  const other = panels.indexOf(panel);
  if (other >= 0) panels[other] = previous;
  panels[slot] = panel;
  return { ...prefs, panels };
}

/** Normalize to minimum usable pane widths without mutating saved preferences. */
export function fitRatios(ratios: readonly number[], width: number): number[] {
  const available = width - (ratios.length - 1) * DIVIDER_WIDTH;
  const min = Math.min(1 / ratios.length, MIN_PANEL_WIDTH / Math.max(1, available));
  let result = [...ratios];
  const fixed = new Set<number>();
  // Allocate remaining space proportionally; freeze those below the minimum.
  while (fixed.size < result.length) {
    const remaining = 1 - fixed.size * min;
    const sum = ratios.reduce((acc, ratio, i) => acc + (fixed.has(i) ? 0 : ratio), 0);
    result = ratios.map((ratio, i) => fixed.has(i) ? min : remaining * ratio / sum);
    const undersized = result.findIndex((ratio, i) => !fixed.has(i) && ratio < min - 1e-8);
    if (undersized < 0) break;
    fixed.add(undersized);
  }
  return result;
}
export function resizeDivider(ratios: readonly number[], index: number, deltaPixels: number, width: number): number[] {
  const fitted = fitRatios(ratios, width);
  if (index < 0 || index >= fitted.length - 1 || !Number.isFinite(deltaPixels)) return fitted;
  const available = width - (fitted.length - 1) * DIVIDER_WIDTH;
  if (available <= 0) return fitted;
  const min = Math.min(1 / fitted.length, MIN_PANEL_WIDTH / available);
  const delta = Math.min(fitted[index + 1] - min, Math.max(min - fitted[index], deltaPixels / available));
  fitted[index] += delta;
  fitted[index + 1] -= delta;
  return fitted;
}
