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

Open the Civil tools panel with the ruler button in the header. Enter the values for a formula, then press **Use** to put the result on the display.

- **Concrete:** rectangular volume, cylinder volume, concrete weight (24 kN/m³).
- **Steel:** rebar weight per metre (d² ÷ 162), rebar total weight, steel plate weight (7850 kg/m³).
- **Survey:** slope in percent, reduced level (BM + BS − FS).
- **Hydraulics:** flow rate (Q = A × V).
- **Soil:** moisture content.

## Run and test

Open `index.html` in a browser, or serve the folder with any static web server.

```bash
npm install
npm test
```

The layout tests need Chromium. If it is missing, run `npx playwright install --with-deps chromium`.

## Project files

- `index.html`: markup for the display, keypad, header buttons, and panels.
- `style.css`: layout, key styles, themes, panels, and phone fit view.
- `js/`: calculator logic (state, display, parser, evaluators, menus, statistics, advanced modes, history, civil tools, persistence, main).
- `calc-syntax.js`, `math-engine.js`: expression syntax and math helpers.
- `sw.js`, `manifest.json`: offline cache and install support.
- `tests/`: Node tests for calculator behavior, UI labels, and layout.
