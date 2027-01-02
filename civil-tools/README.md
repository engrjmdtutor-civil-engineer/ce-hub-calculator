# Civil Tools — Modular Course Structure

Civil Tools organizes formula calculators by explicit course names using per-course folders under `courses/`.

## Structure

- `courses/manifest.js` — Canonical course list (`CIVIL_COURSE_MANIFEST`) and `registerCivilCourse()` helper.
- `courses/<slug>/tools.js` — Course-specific group and tool definitions. Each tool belongs to a single course (`courses: ['Course Name']`).
- `tools.js` — Aggregates registered course modules into `civilGroups`, normalizes `courses` arrays, builds `civilCourses`, and provides `civilValue()` and `formatCivilResult()`.
- `panel.js` — Renders `#civil-course-filter` dynamically from registered courses (plus `"All"`) and renders matching tools into `#civil-list`.
- `civil-tools.css` — Theme tokens and responsive styles.

## Add a New Course (2 Steps)

1. **Create a course module:** Add `courses/<slug>/tools.js` and call `registerCivilCourse({ name: 'Course Name', courses: ['Course Name'], tools: [...] })`. Each tool uses `{ id, name, formula, unit, courses, fields, compute }`.
2. **Register it in the manifest:** Add `{ name: 'Course Name', slug: '<slug>', script: 'courses/<slug>/tools.js' }` to `CIVIL_COURSE_MANIFEST` in `courses/manifest.js`, and include `<script src="courses/<slug>/tools.js"></script>` in `index.html` before `tools.js`.

No edits to `panel.js` or `civil-tools.css` are needed—the new course appears automatically in the filter UI.
