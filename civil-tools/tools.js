// Civil engineering formula tools — aggregator and compatibility layer.
// Course definitions live in `courses/<slug>/tools.js` and are listed in `courses/manifest.js`.
// To add a new course, see `README.md` or the top comment in `courses/manifest.js`.

function normalizeCourseList(courses, fallback) {
    const raw = Array.isArray(courses) ? courses : fallback;
    const seen = new Set();
    const result = [];
    for (const item of raw || []) {
        if (typeof item !== 'string') continue;
        const name = item.trim();
        if (!name || seen.has(name)) continue;
        seen.add(name);
        result.push(name);
    }
    return result;
}

function buildCivilGroups(registry) {
    const source = Array.isArray(registry) ? registry : [];
    return source
        .filter((group) => group && typeof group === 'object' && group.name)
        .map((group) => {
            const groupCourses = normalizeCourseList(group.courses, [group.name]);
            const primaryGroupCourse = groupCourses.length ? [groupCourses[0]] : [];
            const tools = Array.isArray(group.tools)
                ? group.tools.map((tool) => {
                    const toolCourses = normalizeCourseList(tool.courses, primaryGroupCourse);
                    return {
                        ...tool,
                        courses: toolCourses.length ? [toolCourses[0]] : primaryGroupCourse,
                    };
                })
                : [];
            return {
                ...group,
                courses: groupCourses,
                tools,
            };
        });
}

function buildCivilCourseList(manifest, groups) {
    const names = [];
    if (Array.isArray(manifest)) {
        for (const entry of manifest) {
            if (typeof entry === 'string') {
                names.push(entry);
            } else if (entry && typeof entry.name === 'string') {
                names.push(entry.name);
            }
        }
    }
    for (const group of groups) {
        names.push(...(group.courses || []));
        for (const tool of group.tools || []) {
            names.push(...(tool.courses || []));
        }
    }
    return normalizeCourseList(names, []);
}

const civilGlobal = typeof globalThis !== 'undefined'
    ? globalThis
    : (typeof window !== 'undefined' ? window : {});
const civilGroups = buildCivilGroups(civilGlobal.CIVIL_COURSE_REGISTRY);
const civilCourses = buildCivilCourseList(civilGlobal.CIVIL_COURSE_MANIFEST, civilGroups);

function getFilteredCivilGroups(courseName) {
    const selected = typeof courseName === 'string' && courseName.trim() ? courseName.trim() : 'All';
    if (selected === 'All') {
        return civilGroups.filter((group) => group.tools.length > 0);
    }
    return civilGroups
        .map((group) => ({
            ...group,
            tools: group.tools.filter((tool) => Array.isArray(tool.courses) && tool.courses.includes(selected)),
        }))
        .filter((group) => group.tools.length > 0);
}

function civilValue(tool, values) {
    if (!tool || !Array.isArray(tool.fields) || typeof tool.compute !== 'function') return null;
    if (!values || typeof values !== 'object') return null;
    const nums = {};
    for (const field of tool.fields) {
        if (!field || typeof field.key !== 'string') return null;
        const raw = values[field.key];
        if (raw === '' || raw === null || raw === undefined) return null;
        if (typeof raw === 'string' && raw.trim() === '') return null;
        const num = Number(raw);
        if (!Number.isFinite(num)) return null;
        nums[field.key] = num;
    }
    try {
        const result = tool.compute(nums);
        return typeof result === 'number' && Number.isFinite(result) ? result : null;
    } catch (_) {
        return null;
    }
}

function formatCivilResult(value) {
    return String(Number(value.toPrecision(12)));
}
