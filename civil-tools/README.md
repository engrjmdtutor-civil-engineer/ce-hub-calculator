# Civil Tools — Standalone Solver Architecture

Each Civil Tools solver lives in its own self-contained HTML file under `solvers/<course-slug>/<solver-id>.html` with its `window.CIVIL_SOLVER` definition (`id`, `name`, `formula`, `unit`, `courses`, `fields`, optional `validate`, `compute`, optional `steps`) embedded directly inside the file. There is no `courses/` folder.

## Structure

- `index.html` — Hub directory page with per-course filter linking directly to every standalone solver HTML file.
- `solvers/<course-slug>/<solver-id>.html` — Self-contained standalone page for each solver (inline `window.CIVIL_SOLVER` formulas/validation/steps, breadcrumb, course solver strip, quick-jump switcher, prev/next links, SVG diagram, Copy, and Send to Calculator).
- `solvers/_template.html` — Starter template for adding new standalone solvers.
- `solvers-index.js` — Auto-generated directory metadata used by the hub and cross-solver navigation.
- `tools.js` — Shared validation (`validateCivilInputs`), step builder (`getCivilSteps`), and formatting helpers.
- `diagrams.js` — Live SVG schematic diagram generator (`getCivilDiagramSvg`).
- `solver-page.js` — Shared controller for standalone solver HTML pages.
- `panel.js` — Per-course directory controller for `index.html`.
- `generate-solvers.js` — Scans `solvers/<course-slug>/<solver-id>.html` to rebuild `solvers-index.js` and sync `sw.js`.
- `civil-tools.css` — Theme tokens and responsive styles.

## Add a New Solver

1. Copy `solvers/_template.html` to `solvers/<course-slug>/<solver-id>.html` and update the `data-*` attributes, title/heading, and inline `window.CIVIL_SOLVER` block.
2. Run `node civil-tools/generate-solvers.js`.

Its directory card, quick-jump dropdown entry, course strip link, prev/next navigation, and offline service worker cache update automatically.
