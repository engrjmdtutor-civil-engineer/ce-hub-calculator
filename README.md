# CE Hub — Cess-01

A static browser scientific calculator for civil engineers. It runs from `index.html` with no build step and works offline as an installed web app.

## Features

- Scientific keypad in the Canon F-789SGA style, with Shift and Alpha second functions.
- Display modes: COMP, CPLX, STAT, BASE, EQN, TABLE, MATX, VCTR, and DIST.
- Fraction and decimal toggle, degree/minute/second input, engineering notation, memory, and variables.
- Calculation history with per-item Copy and Clear. History is saved in the browser.
- Clear transparent casing in two themes, Midnight and Classic. Change the theme with the gear button in the header.
- Fit view on phone screens: the **FIT** button in the header scales the calculator to stay on one screen. Press it again to turn fit view off.
- Offline support with a service worker. When a new version is ready, a toast shows a **Reload** button.
- Quick help panel: press `?`.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `0`–`9`, `.` | Enter numbers |
| `+` `-` `*` `/` `^` `(` `)` `=` | Operators and brackets |
| `Enter` | Equals |
| `Backspace` | Delete |
| Arrow keys | Move the cursor / replay |
| `Shift` + Arrow keys | Select text |
| `Ctrl+C` / `X` / `V` | Copy / cut / paste. With no selection, `Ctrl+C` copies the shown result. |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Esc` | Close a panel or clear a selection |
| `?` | Open or close help |

Science keys:

| Key | Key | Key | Key |
| --- | --- | --- | --- |
| `Q` Shift | `A` Alpha | `R` √ | `L` log |
| `N` ln | `S` sin | `C` cos | `T` tan |
| `E` EXP | `F` fraction | `D` ° ′ ″ | `H` hyp |

Letter shortcuts are off in BASE mode and when a panel or menu is open.

## Civil tools

Open `civil-tools/index.html` directly, or press the ruler button in the calculator header. Enter the values for a formula, then press **Use** to put the result in the page result bar. The civil page has its own HTML, CSS, and JS files in `civil-tools/`.

- **Concrete:** rectangular volume, cylinder volume, concrete weight (24 kN/m³).
- **Steel:** rebar weight per metre (d² ÷ 162), rebar total weight, steel plate weight (7850 kg/m³).
- **Survey:** slope in percent, reduced level (BM + BS − FS).
- **Hydraulics:** flow rate (Q = A × V).
- **Soil:** moisture content.

## Run and test

Open `index.html` or `civil-tools/index.html` in a browser, or serve the folder with any static web server.

To add a mode, add its name in `src/data/mode-config.js` and put its logic in `src/modes/`. To add or edit a civil formula, edit its standalone HTML file under `civil-tools/solvers/<course>/`.

```bash
npm install
npm test
```

The layout tests need Chromium. If it is missing, run `npx playwright install --with-deps chromium`.

## Project files

- `index.html`: the calculator entry point. It loads the styles and scripts in order.
- `civil-tools/`: `index.html` (hub page), `civil-tools.css` (shared styles for the hub and every solver), `civil-tools-ui.js` (hub and solver page UI), and self-contained standalone solver HTML files in `solvers/<course>/` (each holds its own formula, validation, steps, diagram, and result helpers).
- `src/styles/`: `themes.css` (color and theme variables), `layout.css` (layout, display, keypad, panels), and `responsive.css` (phone and reduced-motion rules).
- `src/core/`: `calc-syntax.js`, `math-engine.js`, `state.js`, `math-utils.js`, `parser.js`, `evaluators.js`, and `persistence.js` (calculation logic and saved work).
- `src/modes/`: `comp.js` (COMP/CPLX shared operations), `stat.js` (STAT), `base-n.js` (BASE-N), `mode-menu.js` (MODE menu), `eqn.js` (EQN), `table.js` (TABLE), `matx.js` (MATX), `vctr.js` (VCTR), `dist.js` (DIST), `grid-editor.js` (shared grid editor), and `advanced-shared.js` (shared result helpers).
- `src/ui/`: `display.js`, `menus.js`, `history.js`, and `actions.js` (rendering, menus, panels, and key actions).
- `src/data/`: `mode-config.js` (mode order, mode names, and STAT types), `units.js` (unit conversion table), and `constants.js` (79 scientific constants).
- `src/main.js`: startup, keyboard, accessibility, fit view, and service worker updates.
- `assets/`: fonts, KaTeX, math.js, background, and app icons.
- `sw.js`, `manifest.json`: offline cache and install support.
- `tests/`: Node tests for calculator behavior, UI labels, and layout.
