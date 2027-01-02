# Civil Tools — Standalone Solver Architecture

Each Civil Tools solver lives in its own HTML file under `solvers/<course-slug>/<solver-id>.html`. The file holds its `window.CIVIL_SOLVER` definition (`id`, `name`, `formula`, `unit`, `courses`, `fields`, optional `validate`, `compute`, optional `steps`, optional `diagram`). Shared result helpers (`civilValue`, `formatCivilResult`, `formatCivilNumber`, `validateCivilInputs`, `getCivilSteps`) live once in `civil-tools-ui.js`.

## Structure

- `index.html` — Hub directory page with per-course filter linking directly to every standalone solver HTML file.
- `solvers/<course-slug>/<solver-id>.html` — One standalone page per solver. It holds its own formula, validation, steps, diagram, and page shell (breadcrumb, course solver strip, quick-jump switcher, prev/next links, Copy, and Send to Calculator).
- `solvers/_template.html` — Starter template for adding new standalone solvers. It includes an optional diagram example.
- `solvers/solver.css` — Reference stylesheet for every standalone solver page.
- `registry.js` — The single solver registry. In the browser it exposes `window.CIVIL_SOLVERS_INDEX` (courses and solver files). In Node it scans `solvers/<course-slug>/*.html`, rebuilds its own data block, and syncs `sw.js`.
- `civil-tools.css` — Stylesheet for the main Civil Tools hub interface only.
- `civil-tools-ui.js` — Shared page controllers and helpers:
  - `SECTION 1: SHARED STORAGE HELPERS` — saved/recent solver keys in localStorage.
  - `SECTION 1B: SHARED SOLVER HELPERS` — validation, computation, formatting, and steps helpers.
  - `SECTION 2: HUB DIRECTORY CONTROLLER` — course filter, solver cards, saved/recent strip. Runs on the hub page (`#civil-list`).
  - `SECTION 3: SOLVER PAGE CONTROLLER` — navigation, steps, diagram, pager, favorites. Runs on solver pages (`#solver-mount`).

## Add a New Solver

1. Copy `solvers/_template.html` to `solvers/<course-slug>/<solver-id>.html` and update the `data-*` attributes, title/heading, and inline `window.CIVIL_SOLVER` block. Delete the optional `diagram` function if the solver does not need a diagram.
2. Run `node civil-tools/registry.js`.

Its directory card, quick-jump dropdown entry, course strip link, prev/next navigation, and offline service worker cache update automatically.

## Add a New Course

1. Make a new folder under `solvers/`, for example `solvers/foundation/`.
2. Add one solver file in that folder using the steps above. Set `data-course`, `data-course-name`, and `courses` to the new course name.
3. Optional: add the folder name to `COURSE_ORDER` in `registry.js` to set its position. Otherwise it is added at the end.
4. Run `node civil-tools/registry.js`.

## Where to Edit

- Change one formula, input, validation rule, step, or diagram for a solver: edit that solver's HTML file under `solvers/<course-slug>/`.
- Change hub cards, filters, navigation, solver page behaviour, or shared result helpers: edit the matching section of `civil-tools-ui.js`.
- Change colors, spacing, or layout for the hub: edit `civil-tools.css`.
- Change colors, spacing, or layout for solver pages: edit `solvers/solver.css`.
