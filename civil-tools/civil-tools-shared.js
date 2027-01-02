// ============================================================================
// Civil Tools shared helpers used by every standalone solver HTML page.
// SECTION 1: INPUT VALIDATION, STEPS AND FORMATTING
//   validateCivilInputs, getCivilSteps, civilValue, formatCivilResult, formatCivilNumber
// SECTION 2: LIVE SVG DIAGRAMS
//   getCivilDiagramSvg and the diagram builders
// ============================================================================

// ============================================================================
// SECTION 1: INPUT VALIDATION, STEPS AND FORMATTING (formerly tools.js)
// ============================================================================


// Civil engineering formula tools — shared validation, step substitution, and formatting helpers.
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


// ============================================================================

// SECTION 2: LIVE SVG DIAGRAMS (formerly diagrams.js)

// ============================================================================


// Live schematic SVG diagrams for key Civil Tools solvers.
// Uses only existing CSS custom properties from civil-tools.css so colors stay unified.

(function (global) {
    const fmt = (n) => (typeof n === 'number' && Number.isFinite(n) ? String(Number(n.toPrecision(4))) : '—');
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    function svgWrap(ariaLabel, body) {
        return `<svg class="civil-diagram-svg" viewBox="0 0 260 118" role="img" aria-label="${esc(ariaLabel)}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
    }

    function label(x, y, text, opts = {}) {
        const anchor = opts.anchor || 'middle';
        const fill = opts.fill || 'var(--color-primary)';
        const weight = opts.weight || '700';
        const size = opts.size || '10';
        return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="Segoe UI, Roboto, Arial, sans-serif">${esc(text)}</text>`;
    }

    const BUILDERS = {
        prism: (title, v, labels) => svgWrap(title, `
            <polygon points="52,42 152,42 186,24 86,24" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="1.6" stroke-linejoin="round"/>
            <polygon points="52,42 152,42 152,86 52,86" fill="var(--color-surface)" stroke="var(--color-primary)" stroke-width="1.6" stroke-linejoin="round"/>
            <polygon points="152,42 186,24 186,68 152,86" fill="color-mix(in srgb, var(--color-primary) 10%, var(--color-surface))" stroke="var(--color-primary)" stroke-width="1.6" stroke-linejoin="round"/>
            <line x1="52" y1="98" x2="152" y2="98" stroke="var(--color-accent)" stroke-width="2.2"/>
            ${label(102, 111, `${labels.l}: ${fmt(v[labels.lk])}`)}
            <line x1="40" y1="42" x2="40" y2="86" stroke="var(--color-accent)" stroke-width="2.2"/>
            ${label(34, 67, `${labels.h}: ${fmt(v[labels.hk])}`, { anchor: 'end' })}
            ${label(178, 22, `${labels.w}: ${fmt(v[labels.wk])}`, { anchor: 'start' })}
        `),

        cylinder: (v) => svgWrap('Cylinder cross-section diagram', `
            <rect x="92" y="28" width="76" height="62" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="1.6"/>
            <ellipse cx="130" cy="90" rx="38" ry="11" fill="color-mix(in srgb, var(--color-primary) 10%, var(--color-surface))" stroke="var(--color-primary)" stroke-width="1.6"/>
            <ellipse cx="130" cy="28" rx="38" ry="11" fill="var(--color-surface)" stroke="var(--color-primary)" stroke-width="1.6"/>
            <line x1="92" y1="28" x2="168" y2="28" stroke="var(--color-accent)" stroke-width="2.2"/>
            ${label(130, 14, `D: ${fmt(v.D)} m`)}
            <line x1="184" y1="28" x2="184" y2="90" stroke="var(--color-accent)" stroke-width="2.2"/>
            ${label(190, 62, `H: ${fmt(v.H)} m`, { anchor: 'start' })}
        `),

        rebar: (v, resultText) => svgWrap('Rebar cross-section diagram', `
            <circle cx="96" cy="59" r="32" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="2.4"/>
            <line x1="64" y1="59" x2="128" y2="59" stroke="var(--color-accent)" stroke-width="2.2"/>
            <circle cx="64" cy="59" r="2.6" fill="var(--color-primary)"/>
            <circle cx="128" cy="59" r="2.6" fill="var(--color-primary)"/>
            ${label(96, 20, `d = ${fmt(v.d)} mm`)}
            ${label(144, 54, 'Bar cross-section', { anchor: 'start', size: '9.5' })}
            ${label(144, 70, `Out: ${resultText || '—'}`, { anchor: 'start', fill: 'var(--color-text)' })}
        `),

        buckling: (v, resultText) => svgWrap('Euler column buckling diagram', `
            <line x1="66" y1="98" x2="126" y2="98" stroke="var(--color-primary)" stroke-width="2"/>
            <line x1="96" y1="22" x2="96" y2="98" stroke="var(--color-border)" stroke-width="1.5" stroke-dasharray="4 3"/>
            <path d="M96,22 Q128,60 96,98" fill="none" stroke="var(--color-primary)" stroke-width="2.5"/>
            <line x1="96" y1="6" x2="96" y2="20" stroke="var(--color-accent)" stroke-width="2.4"/>
            <polygon points="96,24 91,15 101,15" fill="var(--color-accent)"/>
            ${label(136, 20, 'Pcr', { anchor: 'start' })}
            ${label(136, 56, `K·L = ${fmt(v.K * v.L)} m`, { anchor: 'start', fill: 'var(--color-text)' })}
            ${label(136, 72, `Load: ${resultText || '—'}`, { anchor: 'start' })}
        `),

        pipe: (v, resultText) => svgWrap('Circular pipe flow diagram', `
            <circle cx="62" cy="59" r="30" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="2.2"/>
            <line x1="32" y1="59" x2="92" y2="59" stroke="var(--color-accent)" stroke-width="2"/>
            ${label(62, 20, `D = ${fmt(v.D)} m`)}
            <rect x="118" y="40" width="110" height="38" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="1.8"/>
            <line x1="132" y1="59" x2="208" y2="59" stroke="var(--color-accent)" stroke-width="2.6"/>
            <polygon points="216,59 204,52 204,66" fill="var(--color-accent)"/>
            ${label(173, 33, v.V !== undefined ? `V = ${fmt(v.V)} m/s` : `Q = ${fmt(v.Q)} m³/s`)}
            ${label(173, 94, v.L !== undefined ? `L = ${fmt(v.L)} m` : (resultText || '—'), { fill: 'var(--color-text)' })}
        `),

        channel: (v) => svgWrap('Open-channel flow cross-section', `
            <polyline points="42,26 68,86 192,86 218,26" fill="none" stroke="var(--color-primary)" stroke-width="2.4" stroke-linejoin="round"/>
            <polygon points="52,48 208,48 192,86 68,86" fill="color-mix(in srgb, var(--color-primary) 12%, var(--color-surface))" stroke="var(--color-accent)" stroke-width="1.8"/>
            ${label(130, 71, `A = ${fmt(v.A)} m²`)}
            ${label(130, 102, `R = ${fmt(v.R)} m · S = ${fmt(v.S)} m/m`, { fill: 'var(--color-text)', size: '9.5' })}
            ${label(130, 38, `n = ${fmt(v.n)}`, { size: '9.5' })}
        `),

        footing: (v, resultText) => svgWrap('Terzaghi strip footing diagram', `
            <line x1="20" y1="42" x2="240" y2="42" stroke="var(--color-border)" stroke-width="1.6" stroke-dasharray="5 3"/>
            <rect x="116" y="18" width="28" height="58" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="1.8"/>
            <rect x="74" y="74" width="112" height="16" fill="var(--color-primary-mid)" stroke="var(--color-primary)" stroke-width="1.8"/>
            <line x1="74" y1="100" x2="186" y2="100" stroke="var(--color-accent)" stroke-width="2.2"/>
            ${label(130, 113, `B = ${fmt(v.B)} m`)}
            <line x1="54" y1="42" x2="54" y2="90" stroke="var(--color-accent)" stroke-width="2"/>
            ${label(48, 69, `Df=${fmt(v.Df)}m`, { anchor: 'end', size: '9.5' })}
            ${label(196, 84, `qu: ${resultText || '—'}`, { anchor: 'start', size: '9.5' })}
        `),

        soilPhase: (v, resultText) => svgWrap('Soil phase block diagram', `
            <rect x="44" y="20" width="76" height="24" fill="var(--color-surface)" stroke="var(--color-primary)" stroke-width="1.6"/>
            <rect x="44" y="44" width="76" height="28" fill="color-mix(in srgb, var(--color-primary) 12%, var(--color-surface))" stroke="var(--color-primary)" stroke-width="1.6"/>
            <rect x="44" y="72" width="76" height="30" fill="color-mix(in srgb, var(--color-accent) 28%, var(--color-surface))" stroke="var(--color-primary)" stroke-width="1.6"/>
            ${label(82, 35, 'Air', { size: '9' })}
            ${label(82, 61, 'Water', { size: '9' })}
            ${label(82, 90, 'Solids', { size: '9' })}
            ${label(136, 46, 'Soil phase model', { anchor: 'start', size: '9.5' })}
            ${label(136, 65, resultText || '—', { anchor: 'start' })}
            ${label(136, 82, v.Gs !== undefined ? `Gs = ${fmt(v.Gs)}` : `Wd = ${fmt(v.Wd)} g`, { anchor: 'start', fill: 'var(--color-text)', size: '9.5' })}
        `),

        slope: (v, resultText) => svgWrap('Slope right-triangle diagram', `
            <polygon points="44,92 198,92 198,32" fill="color-mix(in srgb, var(--color-primary) 8%, var(--color-surface))" stroke="var(--color-primary)" stroke-width="2" stroke-linejoin="round"/>
            <polyline points="186,92 186,80 198,80" fill="none" stroke="var(--color-primary)" stroke-width="1.4"/>
            <line x1="44" y1="92" x2="198" y2="32" stroke="var(--color-accent)" stroke-width="2.6"/>
            ${label(121, 108, `Run = ${fmt(v.run)} m`)}
            ${label(205, 65, `Rise = ${fmt(v.rise)} m`, { anchor: 'start', size: '9.5' })}
            ${label(108, 52, resultText || '—', { size: '10' })}
        `),

        leveling: (v, resultText) => svgWrap('Differential leveling line of sight', `
            <line x1="20" y1="94" x2="240" y2="94" stroke="var(--color-border)" stroke-width="1.6"/>
            <line x1="56" y1="94" x2="56" y2="28" stroke="var(--color-primary)" stroke-width="2.4"/>
            <line x1="130" y1="94" x2="130" y2="48" stroke="var(--color-primary)" stroke-width="2"/>
            <line x1="204" y1="94" x2="204" y2="28" stroke="var(--color-primary)" stroke-width="2.4"/>
            <line x1="56" y1="36" x2="204" y2="36" stroke="var(--color-accent)" stroke-width="2.2" stroke-dasharray="5 3"/>
            <circle cx="130" cy="36" r="4" fill="var(--color-accent)" stroke="var(--color-primary)" stroke-width="1.5"/>
            ${label(56, 20, `BS=${fmt(v.BS)}m`, { size: '9.5' })}
            ${label(130, 22, 'Instrument', { size: '9', fill: 'var(--color-text)' })}
            ${label(204, 20, v.FS !== undefined ? `FS=${fmt(v.FS)}m` : (resultText || '—'), { size: '9.5' })}
            ${label(56, 108, `BM=${fmt(v.BM)}m`, { size: '9', fill: 'var(--color-text)' })}
            ${label(204, 108, v.FS !== undefined ? (resultText || 'RL') : 'HI', { size: '9.5' })}
        `),

        traverse: (v, resultText) => {
            const rad = ((Number(v.theta) || 0) * Math.PI) / 180;
            const cx = 110;
            const cy = 62;
            const r = 40;
            const ex = cx + Math.sin(rad) * r;
            const ey = cy - Math.cos(rad) * r;
            return svgWrap('Traverse bearing vector diagram', `
                <line x1="${cx}" y1="14" x2="${cx}" y2="108" stroke="var(--color-border)" stroke-width="1.4" stroke-dasharray="3 3"/>
                <line x1="62" y1="${cy}" x2="158" y2="${cy}" stroke="var(--color-border)" stroke-width="1.4" stroke-dasharray="3 3"/>
                <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--color-border)" stroke-width="1.2"/>
                <line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="var(--color-accent)" stroke-width="2.6"/>
                <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.5" fill="var(--color-primary)"/>
                ${label(cx, 12, 'N', { size: '9' })}
                ${label(168, 46, `D = ${fmt(v.D)} m`, { anchor: 'start', size: '9.5' })}
                ${label(168, 62, `θ = ${fmt(v.theta)}°`, { anchor: 'start', fill: 'var(--color-text)', size: '9.5' })}
                ${label(168, 78, resultText || '—', { anchor: 'start', size: '9.5' })}
            `);
        },

        curve: (v, resultText) => svgWrap('Simple horizontal curve diagram', `
            <path d="M40,92 Q130,16 220,92" fill="none" stroke="var(--color-primary)" stroke-width="2.4"/>
            <polyline points="40,92 130,26 220,92" fill="none" stroke="var(--color-accent)" stroke-width="1.8" stroke-dasharray="5 3"/>
            <circle cx="40" cy="92" r="3" fill="var(--color-primary)"/>
            <circle cx="130" cy="26" r="3" fill="var(--color-accent)" stroke="var(--color-primary)" stroke-width="1.2"/>
            <circle cx="220" cy="92" r="3" fill="var(--color-primary)"/>
            ${label(130, 16, 'PI', { size: '9' })}
            ${label(34, 106, 'PC', { size: '9' })}
            ${label(226, 106, 'PT', { size: '9' })}
            ${label(130, 74, `R = ${fmt(v.R)} m · I = ${fmt(v.I)}°`, { size: '9.5', fill: 'var(--color-text)' })}
            ${label(130, 92, resultText || '—', { size: '10' })}
        `),

        wallGrid: (v, resultText) => svgWrap('Wall or tile layout grid diagram', `
            <rect x="44" y="20" width="96" height="72" fill="var(--color-bg)" stroke="var(--color-primary)" stroke-width="2"/>
            <line x1="76" y1="20" x2="76" y2="92" stroke="var(--color-border)" stroke-width="1.2"/>
            <line x1="108" y1="20" x2="108" y2="92" stroke="var(--color-border)" stroke-width="1.2"/>
            <line x1="44" y1="44" x2="140" y2="44" stroke="var(--color-border)" stroke-width="1.2"/>
            <line x1="44" y1="68" x2="140" y2="68" stroke="var(--color-border)" stroke-width="1.2"/>
            <line x1="44" y1="104" x2="140" y2="104" stroke="var(--color-accent)" stroke-width="2.2"/>
            ${label(92, 115, `Area = ${fmt(v.A)} m²`, { size: '9.5' })}
            ${label(156, 48, `Waste: ${fmt(v.waste)}%`, { anchor: 'start', fill: 'var(--color-text)', size: '9.5' })}
            ${label(156, 66, resultText || '—', { anchor: 'start', size: '10' })}
        `),
    };

    function getCivilDiagramSvg(tool, nums, resultText) {
        if (!tool || !nums) return '';
        const id = tool.diagram || tool.id;
        switch (id) {
            case 'rect-volume':
                return BUILDERS.prism('Rectangular concrete prism diagram', nums, { l: 'L', lk: 'L', w: 'W', wk: 'W', h: 'H', hk: 'H' });
            case 'slab-volume':
                return BUILDERS.prism('Concrete slab prism diagram', nums, { l: 'L', lk: 'L', w: 'W', wk: 'W', h: 't', hk: 't' });
            case 'beam-volume':
                return BUILDERS.prism('Concrete beam prism diagram', nums, { l: 'L', lk: 'L', w: 'b', wk: 'b', h: 'h', hk: 'h' });
            case 'plate-weight':
                return BUILDERS.prism('Steel plate prism diagram', nums, { l: 'L', lk: 'L', w: 'W', wk: 'W', h: 't', hk: 't' });
            case 'excavation-volume':
                return BUILDERS.prism('Excavation pit diagram', nums, { l: 'L', lk: 'L', w: 'W', wk: 'W', h: 'D', hk: 'D' });
            case 'cyl-volume':
                return BUILDERS.cylinder(nums);
            case 'rebar-unit-weight':
            case 'rebar-area':
                return BUILDERS.rebar(nums, resultText);
            case 'euler-buckling':
                return BUILDERS.buckling(nums, resultText);
            case 'pipe-flow-rate':
            case 'pipe-velocity':
            case 'darcy-weisbach':
                return BUILDERS.pipe(nums, resultText);
            case 'manning-flow':
                return BUILDERS.channel(nums);
            case 'terzaghi-bearing':
                return BUILDERS.footing(nums, resultText);
            case 'moisture-content':
            case 'void-ratio':
                return BUILDERS.soilPhase(nums, resultText);
            case 'slope-percent':
            case 'slope-distance':
                return BUILDERS.slope(nums, resultText);
            case 'reduced-level':
            case 'height-instrument':
                return BUILDERS.leveling(nums, resultText);
            case 'traverse-latitude':
            case 'traverse-departure':
                return BUILDERS.traverse(nums, resultText);
            case 'simple-curve-tangent':
            case 'simple-curve-length':
                return BUILDERS.curve(nums, resultText);
            case 'chb-quantity':
            case 'tile-quantity':
                return BUILDERS.wallGrid(nums, resultText);
            default:
                return '';
        }
    }

    global.getCivilDiagramSvg = getCivilDiagramSvg;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
