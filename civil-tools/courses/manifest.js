// Course manifest and registration helper for Civil Tools.
//
// Add a New Course (2 steps):
// 1. Create `courses/<slug>/tools.js` calling `registerCivilCourse({ name, courses, tools })`.
// 2. Add the course entry to `CIVIL_COURSE_MANIFEST` below and include its `<script>` tag
//    in `index.html` before `tools.js`.
//
// Any course listed in `CIVIL_COURSE_MANIFEST` automatically appears in the filter UI
// without editing `panel.js` or `civil-tools.css`.

(function (global) {
    const CIVIL_COURSE_MANIFEST = [
        { name: 'Concrete', slug: 'concrete', script: 'courses/concrete/tools.js' },
        { name: 'Steel', slug: 'steel', script: 'courses/steel/tools.js' },
        { name: 'Hydraulics', slug: 'hydraulics', script: 'courses/hydraulics/tools.js' },
        { name: 'Soil Mechanics', slug: 'soil-mechanics', script: 'courses/soil-mechanics/tools.js' },
        { name: 'Construction Estimates', slug: 'construction-estimates', script: 'courses/construction-estimates/tools.js' },
        { name: 'Surveying', slug: 'surveying', script: 'courses/surveying/tools.js' },
    ];

    const CIVIL_COURSE_REGISTRY = Array.isArray(global.CIVIL_COURSE_REGISTRY)
        ? global.CIVIL_COURSE_REGISTRY
        : [];

    function registerCivilCourse(groupDef) {
        if (!groupDef || typeof groupDef !== 'object' || typeof groupDef.name !== 'string') return;
        const normalizedName = groupDef.name.trim();
        if (!normalizedName) return;
        const existingIndex = CIVIL_COURSE_REGISTRY.findIndex(
            (item) => item && typeof item.name === 'string' && item.name.trim() === normalizedName
        );
        if (existingIndex >= 0) {
            CIVIL_COURSE_REGISTRY[existingIndex] = groupDef;
        } else {
            CIVIL_COURSE_REGISTRY.push(groupDef);
        }
    }

    global.CIVIL_COURSE_MANIFEST = CIVIL_COURSE_MANIFEST;
    global.CIVIL_COURSE_REGISTRY = CIVIL_COURSE_REGISTRY;
    global.registerCivilCourse = registerCivilCourse;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
