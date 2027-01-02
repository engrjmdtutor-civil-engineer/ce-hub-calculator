// ============================================================================
// Civil Tools shared helpers used by every standalone solver HTML page.
// Input validation, step building, and number formatting.
//   validateCivilInputs, getCivilSteps, civilValue, formatCivilResult, formatCivilNumber
// Solver formulas, steps, and diagram functions live inside each solver HTML file.
// ============================================================================

// ============================================================================
// INPUT VALIDATION, STEPS AND FORMATTING
// ============================================================================
// Each standalone solver HTML file under `solvers/<course-slug>/<solver-id>.html` embeds its own `window.CIVIL_SOLVER` definition.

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
    const selected = typeof courseName === 'string' ? courseName.trim() : '';
    if (!selected) {
        return [];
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

function formatCivilNumber(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
    return String(Number(value.toPrecision(6)));
}

function validateCivilInputs(tool, values) {
    const errors = [];
    const fieldErrors = {};
    if (!tool || !Array.isArray(tool.fields)) {
        return { valid: false, nums: null, message: 'Tool configuration is unavailable.', fieldErrors };
    }
    if (!values || typeof values !== 'object') {
        return { valid: false, nums: null, message: 'Enter valid numbers for all fields.', fieldErrors };
    }
    const nums = {};
    for (const field of tool.fields) {
        if (!field || typeof field.key !== 'string') {
            return { valid: false, nums: null, message: 'Invalid field configuration.', fieldErrors };
        }
        const label = field.label || field.key;
        const raw = values[field.key];
        if (raw === '' || raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
            const msg = `Enter a value for ${label}.`;
            errors.push(msg);
            fieldErrors[field.key] = msg;
            continue;
        }
        const num = Number(raw);
        if (!Number.isFinite(num)) {
            const msg = `Enter a valid number for ${label}.`;
            errors.push(msg);
            fieldErrors[field.key] = msg;
            continue;
        }
        nums[field.key] = num;
    }
    if (errors.length > 0) {
        return { valid: false, nums: null, message: errors[0], fieldErrors };
    }
    if (typeof tool.validate === 'function') {
        const custom = tool.validate(nums);
        if (custom) {
            if (typeof custom === 'string') {
                return { valid: false, nums, message: custom, fieldErrors };
            }
            if (typeof custom === 'object' && custom.message) {
                if (custom.field) fieldErrors[custom.field] = custom.message;
                return { valid: false, nums, message: custom.message, fieldErrors };
            }
        }
    }
    return { valid: true, nums, message: '', fieldErrors };
}

function getCivilSteps(tool, nums, resultText) {
    if (!tool || !nums) return [];
    if (typeof tool.steps === 'function') {
        try {
            const list = tool.steps(nums, resultText, formatCivilNumber);
            if (Array.isArray(list) && list.length > 0) return list;
        } catch (_) {}
    }
    const substituted = (Array.isArray(tool.fields) ? tool.fields : [])
        .map((f) => `${f.label || f.key} = ${formatCivilNumber(nums[f.key])}`)
        .join(', ');
    const lines = [tool.formula || tool.name];
    if (substituted) lines.push(`Given: ${substituted}`);
    if (resultText) lines.push(`= ${resultText}${tool.unit ? ' ' + tool.unit : ''}`);
    return lines;
}
