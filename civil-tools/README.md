# Civil Tools — Standalone Solver Architecture

Each Civil Tools solver lives in its own standalone HTML file under `solvers/<course-slug>/<solver-id>.html` and loads only its own course module plus shared assets.

## Structure

- `index.html` — Hub directory page with per-course filter linking directly to every standalone solver HTML file.
- `solvers/<course-slug>/<solver-id>.html` — Standalone page for each solver with breadcrumb, course solver strip, quick-jump switcher, prev/next links, live calculator card, validation hints, step-by-step substitution, SVG diagram, Copy, and Send to Calculator.
- `solvers/_template.html` — Clean HTML template for reference.
- `courses/manifest.js` — Canonical course list (`CIVIL_COURSE_MANIFEST`) and `registerCivilCourse()` helper.
- `courses/solvers-index.js` — Auto-generated directory metadata used by the hub and cross-solver navigation.
- `courses/<slug>/tools.js` — Course-specific formulas, validation, and step substitution definitions.
- `tools.js` — Aggregator, validation (`validateCivilInputs`), step builder (`getCivilSteps`), and formatting helpers.
- `diagrams.js` — Live SVG schematic diagram generator (`getCivilDiagramSvg`).
- `solver-page.js` — Shared controller for standalone solver HTML pages.
- `panel.js` — Per-course directory controller for `index.html`.
- `generate-solvers.js` — Builds/syncs all `solvers/<course-slug>/<solver-id>.html` files and `courses/solvers-index.js`.
- `civil-tools.css` — Theme tokens and responsive styles.

## Add a New Solver

1. Add the tool definition (`id`, `name`, `formula`, `unit`, `courses`, `fields`, optional `validate`, `compute`, optional `steps`) inside `courses/<slug>/tools.js`.
2. Run `node civil-tools/generate-solvers.js`.

Its standalone HTML page, directory card, quick-jump dropdown entry, course strip link, and prev/next navigation update automatically.

## Add a New Course

1. Create `courses/<slug>/tools.js` calling `registerCivilCourse({ name, courses, tools })`.
2. Add `{ name, slug, script: 'courses/<slug>/tools.js' }` to `CIVIL_COURSE_MANIFEST` in `courses/manifest.js`.
3. Run `node civil-tools/generate-solvers.js`.
