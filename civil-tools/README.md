# Civil Tools — Standalone Solver Architecture

Each Civil Tools solver lives in its own HTML file under `solvers/<course-slug>/<solver-id>.html`. You write the full standalone HTML file yourself. There is no starter template and no generator. The file holds its `window.CIVIL_SOLVER` definition (`id`, `name`, `formula`, `unit`, `fields`, optional `validate`, `compute`, optional `steps`, optional `diagram`). Shared result helpers (`civilValue`, `formatCivilResult`, `formatCivilNumber`, `validateCivilInputs`, `getCivilSteps`) live once in `civil-tools-ui.js`.

## Structure

- `index.html` — Hub directory page with per-course filter linking directly to every standalone solver HTML file.
- `solvers/<course-slug>/<solver-id>.html` — One standalone page per solver. It holds the full page markup, its own formula, validation, steps, diagram, and the page shell (breadcrumb, course solver strip, quick-jump switcher, prev/next links, Copy, and Send to Calculator).
- `solvers/solver.css` — Shared stylesheet for every standalone solver page.
- `registry.js` — The single solver registry. Edit it by hand to add a course or to add a solver entry that points to its HTML file. No build command is needed.
- `civil-tools.css` — Stylesheet for the main Civil Tools hub interface only.
- `civil-tools-ui.js` — Shared page controllers and helpers:
  - `SECTION 1: SHARED STORAGE HELPERS` — saved/recent solver keys in localStorage.
  - `SECTION 1B: SHARED SOLVER HELPERS` — validation, computation, formatting, and steps helpers.
  - `SECTION 2: HUB DIRECTORY CONTROLLER` — course filter, solver cards, saved/recent strip. Runs on the hub page (`#civil-list`).
  - `SECTION 3: SOLVER PAGE CONTROLLER` — navigation, steps, diagram, pager, favorites. Runs on solver pages (`#solver-mount`).

## Standalone Solver HTML File

Write the HTML file yourself in `solvers/<course-slug>/<solver-id>.html`. Any existing solver page is a working reference. The file must contain:

- A `<head>` with the shared stylesheet: `<link rel="stylesheet" href="../solver.css">`.
- A `<body>` with `data-course`, `data-course-name`, `data-solver`, `data-root-prefix="../../"`, `data-hub-url="../../index.html"`, and `data-calc-url="../../../index.html"`.
- A `<header>` with the title and links back to the hub and the calculator.
- The page shell inside `<main class="civil-page solver-page">`: `<nav id="solver-nav">`, the result bar (`#civil-output`, `#civil-copy`, `#civil-send`), `<section id="solver-mount">`, and `<nav id="solver-pager">`.
- `<script src="../../registry.js"></script>` before the inline `window.CIVIL_SOLVER` definition.
- An inline `<script>` that sets `window.CIVIL_SOLVER` with `id`, `name`, `formula`, `unit`, `fields`, and `compute`. Add `validate`, `steps`, and `diagram` only when the solver needs them.
- `<script src="../../civil-tools-ui.js"></script>` at the end of the body.

The `id` and `data-solver` value must match the registry entry. The `data-course` value must match the course `slug` in `registry.js`.

## Add a New Solver

1. Create `solvers/<course-slug>/<solver-id>.html` as your own standalone HTML file with the parts listed above, then set the title, heading, `data-*` attributes, and inline `window.CIVIL_SOLVER` definition.
2. Open `registry.js` and add one entry under the matching course's `solvers` list:
   ```js
   { id: 'solver-id', name: 'Solver Name', formula: 'y = a × b', unit: 'm', file: 'solvers/course-slug/solver-id.html' },
   ```
3. Add the new HTML file path to `ASSETS` in `sw.js` so the offline cache includes it.

The directory card, quick-jump entry, course strip link, and prev/next links use the registry entry directly.

## Add a New Course

1. Make a new folder under `solvers/`, for example `solvers/foundation/`.
2. Put your standalone solver HTML files in that folder. Set `data-course` in each file to the new course slug, and set `data-course-name` to the course name.
3. Open `registry.js` and add one course block with the same `slug` as the folder:
   ```js
   {
       slug: 'foundation',
       name: 'Foundation',
       solvers: [
           { id: 'bearing-capacity', name: 'Bearing capacity', formula: 'qa = qu ÷ FS', unit: 'kPa', file: 'solvers/foundation/bearing-capacity.html' },
       ],
   },
   ```

## Where to Edit

- Change one formula, input, validation rule, step, or diagram for a solver: edit that solver's HTML file under `solvers/<course-slug>/`.
- Change hub cards, filters, navigation, solver page behaviour, or shared result helpers: edit the matching section of `civil-tools-ui.js`.
- Change colors, spacing, or layout for the hub: edit `civil-tools.css`.
- Change colors, spacing, or layout for solver pages: edit `solvers/solver.css`.
