# Civil Tools — Standalone Solver Architecture

Each Civil Tools solver lives in its own HTML file under `solvers/<course-slug>/<solver-id>.html`. The file holds its `window.CIVIL_SOLVER` definition (`id`, `name`, `formula`, `unit`, `courses`, `fields`, optional `validate`, `compute`, optional `steps`, optional `diagram`). Shared result helpers (`civilValue`, `formatCivilResult`, `formatCivilNumber`, `validateCivilInputs`, `getCivilSteps`) live once in `civil-tools-ui.js`.

## Structure

- `index.html` — Hub directory page with per-course filter linking directly to every standalone solver HTML file.
- `solvers/<course-slug>/<solver-id>.html` — One standalone page per solver. It holds its own formula, validation, steps, diagram, and page shell (breadcrumb, course solver strip, quick-jump switcher, prev/next links, Copy, and Send to Calculator).
- `solvers/_template.html` — Starter template for adding new standalone solvers. It includes an optional diagram example.
- `solvers/solver.css` — Reference stylesheet for every standalone solver page.
- `registry.js` — The single solver registry. Edit it by hand to add a course or to add a solver entry that points to its HTML file. No build command is needed.
- `civil-tools.css` — Stylesheet for the main Civil Tools hub interface only.
- `civil-tools-ui.js` — Shared page controllers and helpers:
  - `SECTION 1: SHARED STORAGE HELPERS` — saved/recent solver keys in localStorage.
  - `SECTION 1B: SHARED SOLVER HELPERS` — validation, computation, formatting, and steps helpers.
  - `SECTION 2: HUB DIRECTORY CONTROLLER` — course filter, solver cards, saved/recent strip. Runs on the hub page (`#civil-list`).
  - `SECTION 3: SOLVER PAGE CONTROLLER` — navigation, steps, diagram, pager, favorites. Runs on solver pages (`#solver-mount`).

## Add a New Solver

1. Copy `solvers/_template.html` to `solvers/<course-slug>/<solver-id>.html` and update the `data-*` attributes, title/heading, and inline `window.CIVIL_SOLVER` block. Delete the optional `diagram` function if the solver does not need a diagram.
2. Open `registry.js` and add one entry under the matching course's `solvers` list:
   ```js
   { id: 'solver-id', name: 'Solver Name', formula: 'y = a × b', unit: 'm', file: 'solvers/course-slug/solver-id.html' },
   ```

The directory card, quick-jump entry, course strip link, and prev/next links use the registry entry directly.

## Add a New Course

1. Make a new folder under `solvers/`, for example `solvers/foundation/`.
2. Put solver HTML files in that folder using the solver steps above. Set `data-course`, `data-course-name`, and `courses` to the new course name.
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
