# Agent Context

## Project
CE Hub (Cess-01) is a browser-based scientific calculator. It has no build step. The app runs directly from `index.html`. Civil tools run on their own from `civil-tools.html`.

## Files
- `index.html`: calculator markup, keypad, history/help panels, and ordered style/script imports. `civil-tools.html` is the standalone civil tools page.
- `src/styles/`: `themes.css`, `layout.css`, and `responsive.css`.
- `src/core/`: state, syntax, math engine, parser, evaluators, math helpers, and persistence.
- `src/modes/`: `comp.js` (COMP/CPLX shared operations), `stat.js` (STAT), `base-n.js` (BASE-N), `mode-menu.js` (MODE menu), `eqn.js` (EQN), `table.js` (TABLE), `matx.js` (MATX), `vctr.js` (VCTR), `dist.js` (DIST), `grid-editor.js` (shared grid editor), and `advanced-shared.js` (shared result helpers).
- `src/ui/`: display, menus, history/panels, and key actions.
- `src/civil/`: standalone civil page styles in `civil-tools.css`, formulas in `tools.js`, and page UI in `panel.js`.
- `src/data/`: `mode-config.js` (mode order, names, and STAT types), `units.js` (unit conversion table), and `constants.js` (scientific constants).
- `src/main.js`: startup, keyboard, accessibility, fit view, and service worker updates.
- `manifest.json`, `sw.js`: offline install support and service worker cache.
- `tests/layout.test.js`: browser layout checks for clipped or overlapping keys.
- `assets/`: fonts, KaTeX, math.js, and background image.
- `tests/`: Node tests for calculator behavior, advanced modes, and UI labels.

## Commands
- Install dependencies: `npm install`
- Run all tests: `npm test` (uses `node --test tests/*.test.js`)
- Preview locally: serve the project directory with any static HTTP server.

## Conventions and Constraints
- Keep the app static. Do not add a framework or build step unless asked.
- Buttons use `data-action` or `data-value`. Do not change them unless the task requires it.
- Themes are controlled by `data-theme` and CSS variables in `src/styles/themes.css`. Do not edit themes unless asked.
- Changes to button labels or structure may require updates in `tests/browser.test.js`.
- Keep `index.html`, `src/styles/`, and `src/` behavior consistent. Preserve calculator functionality. Load scripts in the order shown in `index.html`.
- After UI changes, check for clipped or overlapping labels and run `npm test`.
