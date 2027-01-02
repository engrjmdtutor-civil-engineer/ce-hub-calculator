# Civil Tools — Standalone Solver Architecture

Each Civil Tools solver lives in its own self-contained HTML file under `solvers/<course-slug>/<solver-id>.html`. The file holds its `window.CIVIL_SOLVER` definition (`id`, `name`, `formula`, `unit`, `courses`, `fields`, optional `validate`, `compute`, optional `steps`, optional `diagram`) and its own copy of the result helpers (`civilValue`, `formatCivilResult`, `formatCivilNumber`, `validateCivilInputs`, `getCivilSteps`). There is no `courses/` folder and no shared formula/helper script.

## Structure

- `index.html` — Hub directory page with per-course filter linking directly to every standalone solver HTML file.
- `solvers/<course-slug>/<solver-id>.html` — One standalone page per solver. It holds its own formula, validation, steps, diagram, result helpers, and page shell (breadcrumb, course solver strip, quick-jump switcher, prev/next links, Copy, and Send to Calculator).
- `solvers/_template.html` — Starter template for adding new standalone solvers. It includes the result helpers and an optional diagram example.
- `solvers-index.js` — Auto-generated directory metadata used by the hub and cross-solver navigation.
- `civil-tools.css` — One shared stylesheet loaded by the hub and every solver page. Theme tokens and responsive styles stay in this file, so design stays uniform.
- `civil-tools-ui.js` — Shared page controllers, in three sections:
  - `SECTION 1: SHARED STORAGE HELPERS` — saved/recent solver keys in localStorage.
  - `SECTION 2: HUB DIRECTORY CONTROLLER` — course filter, solver cards, saved/recent strip. Runs on the hub page (`#civil-list`).
  - `SECTION 3: SOLVER PAGE CONTROLLER` — navigation, steps, diagram, pager, favorites. Runs on solver pages (`#solver-mount`).
- `generate-solvers.js` — Scans `solvers/<course-slug>/<solver-id>.html` to rebuild `solvers-index.js` and sync `sw.js`.

## Where to Edit

- Change one formula, input, validation rule, step, diagram, or result helper for a solver: edit that solver's HTML file under `solvers/<course-slug>/`.
- Change hub cards, filters, navigation, or solver page behaviour: edit the matching section of `civil-tools-ui.js`.
- Change colors, spacing, or layout for every page: edit `civil-tools.css`.

## Add a New Solver

1. Copy `solvers/_template.html` to `solvers/<course-slug>/<solver-id>.html` and update the `data-*` attributes, title/heading, and inline `window.CIVIL_SOLVER` block. Delete the optional `diagram` function if the solver does not need a diagram.
2. Run `node civil-tools/generate-solvers.js`.

Its directory card, quick-jump dropdown entry, course strip link, prev/next navigation, and offline service worker cache update automatically.

## Add a New Course

1. Make a new folder under `solvers/`, for example `solvers/foundation/`.
2. Add one solver file in that folder using the steps above. Set `data-course`, `data-course-name`, and `courses` to the new course name.
3. Optional: add the folder name to `COURSE_ORDER` in `generate-solvers.js` to set its position. Otherwise it is added at the end.
4. Run `node civil-tools/generate-solvers.js`.

Diagrams and result helpers reuse CSS variables from `civil-tools.css`, so no new CSS is needed.
