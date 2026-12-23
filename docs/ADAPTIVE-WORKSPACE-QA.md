# Adaptive Adventure workspace testing

## What changed

Adventure uses the actual available content width, measured by ResizeObserver (not physical screen resolution or user agent). Continuous unfolded screens behave like tablets. 680 CSS px of workspace fits two panels; 1400 CSS px fits three. A selected preferred count caps capacity. The default half-screen pair is Combat + Dice; full-screen defaults to Combat + Skills + Dice. Other presets, panel choices and divider sizes are locally persisted; temporarily narrowing does not overwrite those choices. Scroll history remains shared and character state still lives in the roster.

Viewport segment queries are a progressive enhancement rather than a requirement. When a browser reports two horizontal segments, align pane columns to the real segment widths and put no actions across the hinge; application navigation, toolbar and floating dice stay within the left segment. Vertical segments intentionally use the top segment as a scrollable fallback. Other screens retain the existing content-width cap. Browser pinch zoom is permitted and PWA safe-area insets are supported.

Character statistics, Inventory and Talents & Technicks panels are quick read-only reference views, linking to Studio/Equipage for full editing. Choose a lower preferred panel count to collapse the arrangement; extra modules are still accessible from the section buttons. Dice can be collapsed independently.

## Test matrix (browser CSS viewport, not physical pixels)

| Scenario | Example viewport | Expected |
|---|---|---|
| Cover display / quarter screen | 320×800, 390×844, 480×1080 | 1 panel; dock accessible; compact navigation |
| Unfolded continuous phone | 720×900, 760×900, 840×900 | 2 panels if measured workspace >= 680px |
| Desktop half-screen 8:9 | 960×1080, 1280×1440 | 2 panes, compact nav or bottom nav |
| Desktop 16:9 | 1920×1080, 2560×1440 | 3 panes by default |
| Split display with hinge | emulate a two-segment viewport, unequal segment widths too | 2 panes on separate segments, no controls on hinge |
| Tabletop posture | emulate 2 vertical segments | app scrolls in top segment |
| Short landscape/keyboard | 844×390; open notes keyboard | page content reachable, no clipped controls |
| Zoom | 200% browser zoom; device accessibility settings | reflow, not scaled-down illegible UI |

## Physical device checklist for February
- Test Samsung foldable cover, unfolded inner display, rotation and multi-window; browser and installed PWA.
- Test other folding devices as they become available, including any future Apple model; no device-specific assumptions.
- Switch fold state while editing notes, adjusting HP, changing the Break Gauge, rolling dice and using skills. Character data and session roll history must survive.
- Change presets and divider widths; resize repeatedly and reload. Preferred panel choices survive and auto-reflow does not override them.
- Test touch controls, tab navigation, keyboard arrows on splitters, screen-reader labels, collapse/expand navigation and dice.
- Verify no horizontal overflow or controls under a hinge, status bar, gesture navigation, software keyboard or PWA insets.
- Confirm browsing all other pages and dialogs in compact, split and full-screen mode.
- Test Chrome/Android, Samsung Internet, Safari/iOS and installed PWA; browsers without viewport segment support must remain usable with normal container responsiveness.
