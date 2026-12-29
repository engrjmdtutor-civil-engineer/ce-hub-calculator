# Agent Context

## Project
CE Hub (Cess-01) is a browser-based scientific calculator. It has no build step. The app runs directly from `index.html`.

## Files
- `index.html`: markup for the display, keypad, buttons, history/help panels, and script imports.
- `style.css`: layout, button styles, responsive styles, panels, and theme variables.
- `js/`: calculator logic (state, actions, display, parser, menus, statistics, advanced EQN/matrix/vector/distribution modes, history, persistence, and main entry).
- `manifest.json`, `sw.js`: offline install support and service worker cache.
- `tests/layout.test.js`: browser layout checks for clipped or overlapping keys.
- `calc-syntax.js`, `math-engine.js`: expression syntax and math engine helpers.
- `assets/`: fonts, KaTeX, math.js, and background image.
- `tests/`: Node tests for calculator behavior, advanced modes, and UI labels.

## Commands
- Install dependencies: `npm install`
- Run all tests: `npm test` (uses `node --test tests/*.test.js`)
- Preview locally: serve the project directory with any static HTTP server.

## Conventions and Constraints
- Keep the app static. Do not add a framework or build step unless asked.
- Buttons use `data-action` or `data-value`. Do not change them unless the task requires it.
- Themes are controlled by `data-theme` and CSS variables in `style.css`. Do not edit themes unless asked.
- Changes to button labels or structure may require updates in `tests/browser.test.js`.
- Keep `index.html`, `style.css`, and `js/` behavior consistent. Preserve calculator functionality.
- After UI changes, check for clipped or overlapping labels and run `npm test`.
