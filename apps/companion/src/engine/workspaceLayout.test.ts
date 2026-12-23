import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, DIVIDER_WIDTH, MIN_PANEL_WIDTH, WORKSPACE_PRESETS, fitRatios, getVisiblePanels, parseWorkspacePreferences, replaceWorkspacePanel, resizeDivider, workspaceCapacity } from './workspaceLayout';

describe('adaptive Adventure workspace', () => {
  it('uses measured workspace widths for desktop, half-screen, foldable and cover display', () => {
    expect([320, 480, 679, 680, 720, 960, 1280, 1399, 1400, 2300].map(width => workspaceCapacity(width)))
      .toEqual([1, 1, 1, 2, 2, 2, 2, 2, 3, 3]);
  });
  it('uses a two-pane capacity when browser reports a side-by-side hinge', () => {
    expect(workspaceCapacity(620, true)).toBe(2);
    expect(workspaceCapacity(1800, true)).toBe(2);
    expect(getVisiblePanels(DEFAULT_PREFS, 'combat', workspaceCapacity(620, true))).toEqual(['combat', 'dice']);
  });
  it('shows three default panes, downgrades while folded and restores without losing configuration', () => {
    expect(getVisiblePanels(DEFAULT_PREFS, 'combat', 3)).toEqual(['combat', 'skills', 'dice']);
    expect(getVisiblePanels(DEFAULT_PREFS, 'combat', 2)).toEqual(['combat', 'dice']);
    expect(getVisiblePanels(DEFAULT_PREFS, 'combat', 1)).toEqual(['combat']);
    expect(getVisiblePanels(DEFAULT_PREFS, 'combat', 3)).toEqual(['combat', 'skills', 'dice']);
  });
  it('respects preferred count and never hides an explicitly selected view', () => {
    const prefs = { ...DEFAULT_PREFS, panels: [...WORKSPACE_PRESETS.exploration] } as typeof DEFAULT_PREFS;
    expect(getVisiblePanels(prefs, 'skills', 2)).toEqual(['skills', 'character']);
    expect(getVisiblePanels(prefs, 'notes', 1)).toEqual(['notes']);
    expect(getVisiblePanels({ ...prefs, count: 1 }, 'skills', 3)).toEqual(['skills']);
    expect(getVisiblePanels(prefs, 'combat', 3)).toEqual(['combat', 'character', 'notes']);
  });
  it('swaps duplicate panel selections and persists valid preferences without corruption', () => {
    const next = replaceWorkspacePanel(DEFAULT_PREFS, 0, 'dice');
    expect(next.panels).toEqual(['dice', 'skills', 'combat']);
    expect(parseWorkspacePreferences(JSON.stringify(next))).toEqual(next);
    expect(parseWorkspacePreferences('{busted')).toEqual(DEFAULT_PREFS);
    expect(parseWorkspacePreferences(JSON.stringify({ panels: ['dice', 'dice', 'dice'], count: 9, two: [0, 1] }))).toEqual(DEFAULT_PREFS);
  });
  it('clamps divider widths and restores larger preferred ratios when space returns', () => {
    for (const [width, ratios] of [[680, DEFAULT_PREFS.two], [1400, DEFAULT_PREFS.three]] as const) {
      const pixels = width - (ratios.length - 1) * DIVIDER_WIDTH;
      const fitted = fitRatios(ratios, width);
      expect(fitted.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1);
      for (const value of fitted) expect(value * pixels).toBeGreaterThanOrEqual(MIN_PANEL_WIDTH - 0.01);
      for (const delta of [-5000, 5000]) {
        const resized = resizeDivider(fitted, 0, delta, width);
        expect(resized.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1);
        for (const value of resized) expect(value * pixels).toBeGreaterThanOrEqual(MIN_PANEL_WIDTH - 0.01);
      }
    }
    expect(fitRatios(DEFAULT_PREFS.two, 1000)).toEqual(DEFAULT_PREFS.two);
  });
});
