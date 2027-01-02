// Rebuilds civil-tools/solvers-index.js and syncs sw.js directly from the
// self-contained standalone HTML files under civil-tools/solvers/<course-slug>/<solver-id>.html.
// Each solver HTML file embeds its own `window.CIVIL_SOLVER` definition — no courses/ folder is needed.
//
// Usage: node civil-tools/generate-solvers.js

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CIVIL_ROOT = __dirname;
const SOLVERS_ROOT = path.join(CIVIL_ROOT, 'solvers');
const INDEX_PATH = path.join(CIVIL_ROOT, 'solvers-index.js');

const COURSE_ORDER = [
    'concrete',
    'steel',
    'hydraulics',
    'soil-mechanics',
    'construction-estimates',
    'surveying',
    'integral',
];

const FAVICON_DATA_URI = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230F172A'/%3E%3Cpath d='M13 51V13L51 51H13Z' fill='%231E293B' stroke='%23FACC15' stroke-width='3' stroke-linejoin='round'/%3E%3Cpath d='M21 43V31L33 43H21Z' fill='%230F172A' stroke='%23FFFFFF' stroke-width='2' stroke-linejoin='round'/%3E%3Cline x1='13' y1='25' x2='18' y2='25' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='13' y1='35' x2='18' y2='35' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='13' y1='45' x2='18' y2='45' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='26' y1='51' x2='26' y2='46' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='36' y1='51' x2='36' y2='46' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E";

function escHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function serializeFn(fn) {
    const src = fn.toString().trim();
    if (/^(async\s+)?function\b/.test(src) || /^(async\s+)?\([^)]*\)\s*=>/.test(src) || /^(async\s+)?[A-Za-z_$][\w$]*\s*=>/.test(src)) {
        return src;
    }
    // Convert object method shorthand (e.g. `compute(v) { ... }`) to a function expression.
    return src.replace(/^(async\s+)?[A-Za-z_$][\w$]*\s*\(/, '$1function (');
}

function serializeTool(tool) {
    const lines = [
        `    id: ${JSON.stringify(tool.id)},`,
        `    name: ${JSON.stringify(tool.name)},`,
        `    formula: ${JSON.stringify(tool.formula)},`,
        `    unit: ${JSON.stringify(tool.unit || '')},`,
        `    courses: ${JSON.stringify(tool.courses || [])},`,
        `    fields: ${JSON.stringify(tool.fields || [], null, 8).replace(/\n/g, '\n    ')},`,
    ];
    if (typeof tool.validate === 'function') {
        lines.push(`    validate: ${serializeFn(tool.validate)},`);
    }
    if (typeof tool.compute === 'function') {
        lines.push(`    compute: ${serializeFn(tool.compute)},`);
    }
    if (typeof tool.steps === 'function') {
        lines.push(`    steps: ${serializeFn(tool.steps)},`);
    }
    if (typeof tool.diagram === 'function') {
        lines.push(`    diagram: ${serializeFn(tool.diagram)},`);
    }
    return `{\n${lines.join('\n')}\n}`.replace(/<\/script/gi, '<\\/script');
}

function buildSolverHtml(course, tool) {
    const title = `${tool.name} — ${course.name} | CE Hub`;
    const solverBlock = serializeTool(tool);
    return `<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escHtml(title)}</title>
    <meta name="theme-color" content="#0e1011">
    <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">
    <link rel="stylesheet" href="../../civil-tools.css">
</head>

<body data-course="${escHtml(course.slug)}" data-course-name="${escHtml(course.name)}" data-solver="${escHtml(tool.id)}" data-root-prefix="../../" data-hub-url="../../index.html" data-calc-url="../../../index.html">
    <header class="site-header">
        <div>
            <p class="eyebrow">CE Hub · ${escHtml(course.name)}</p>
            <h1>${escHtml(tool.name)}</h1>
        </div>
        <div class="header-actions">
            <a class="back-link" href="../../index.html?course=${encodeURIComponent(course.slug)}">All Solvers</a>
            <a class="back-link" href="../../../index.html">Calculator</a>
        </div>
    </header>

    <main class="civil-page solver-page">
        <nav id="solver-nav" class="solver-nav" aria-label="Solver navigation"></nav>

        <section class="result-bar" aria-label="Current result">
            <label class="result-bar-label" for="civil-output">Current result</label>
            <div class="result-bar-controls">
                <input id="civil-output" class="result-bar-value" type="text" readonly placeholder="Press Use on a tool">
                <button id="civil-copy" class="civil-copy" type="button" disabled aria-label="Copy current result">Copy</button>
                <button id="civil-send" class="civil-copy civil-send" type="button" disabled aria-label="Send current result to calculator">Send to Calculator</button>
            </div>
        </section>

        <section id="solver-mount" class="solver-mount" aria-label="${escHtml(tool.name)} calculator"></section>

        <nav id="solver-pager" class="solver-pager" aria-label="Previous and next solver"></nav>
    </main>

    <script src="../../solvers-index.js"></script>
    <script>
window.CIVIL_SOLVER = ${solverBlock};
    </script>
    <script src="../../civil-tools-shared.js"></script>
    
    <script src="../../civil-tools-ui.js"></script>
</body>

</html>
`;
}

function loadFromCoursesFolder() {
    const manifestPath = path.join(CIVIL_ROOT, 'courses', 'manifest.js');
    if (!fs.existsSync(manifestPath)) return null;

    const context = { console, Math, Number, Array, Object, String, Set, Map };
    context.globalThis = context;
    context.window = context;
    vm.createContext(context);

    vm.runInContext(fs.readFileSync(manifestPath, 'utf8'), context, { filename: 'courses/manifest.js' });
    const manifest = context.CIVIL_COURSE_MANIFEST || [];
    for (const entry of manifest) {
        const scriptPath = path.join(CIVIL_ROOT, entry.script);
        vm.runInContext(fs.readFileSync(scriptPath, 'utf8'), context, { filename: entry.script });
    }

    const registry = context.CIVIL_COURSE_REGISTRY || [];
    return manifest.map((entry) => {
        const group = registry.find((g) => g && g.name === entry.name) || { tools: [] };
        return {
            name: entry.name,
            slug: entry.slug,
            tools: (group.tools || []).map((t) => ({ ...t })),
        };
    });
}

function titleFromSlug(slug) {
    return slug
        .split('-')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function loadFromStandaloneSolvers() {
    const existingOrder = [];
    const existingBySlug = new Map();
    if (fs.existsSync(INDEX_PATH)) {
        const ctx = {};
        ctx.globalThis = ctx;
        ctx.window = ctx;
        vm.createContext(ctx);
        vm.runInContext(fs.readFileSync(INDEX_PATH, 'utf8'), ctx, { filename: 'solvers-index.js' });
        for (const c of ctx.CIVIL_SOLVERS_INDEX || []) {
            existingOrder.push(c.slug);
            existingBySlug.set(c.slug, c);
        }
    }

    const dirs = fs.readdirSync(SOLVERS_ROOT, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

    const order = [...new Set([...COURSE_ORDER, ...existingOrder, ...dirs])].filter((s) => dirs.includes(s));

    return order.map((slug) => {
        const dirPath = path.join(SOLVERS_ROOT, slug);
        const existingCourse = existingBySlug.get(slug);
        const knownOrder = (existingCourse && existingCourse.solvers || []).map((s) => s.id);
        const htmlFiles = fs.readdirSync(dirPath)
            .filter((f) => f.endsWith('.html'))
            .map((f) => f.replace(/\.html$/, ''));
        const orderedIds = [...new Set([...knownOrder, ...htmlFiles])].filter((id) => htmlFiles.includes(id));

        let courseName = (existingCourse && existingCourse.name) || titleFromSlug(slug);
        const tools = [];

        for (const id of orderedIds) {
            const filePath = path.join(dirPath, `${id}.html`);
            const html = fs.readFileSync(filePath, 'utf8');
            const nameMatch = html.match(/data-course-name="([^"]+)"/);
            if (nameMatch) courseName = nameMatch[1];

            const scriptMatch = html.match(/<script>\s*(window\.CIVIL_SOLVER\s*=\s*[\s\S]*?)\s*<\/script>/);
            if (!scriptMatch) {
                throw new Error(`Missing inline window.CIVIL_SOLVER definition in ${filePath}`);
            }

            const ctx = { console, Math, Number, Array, Object, String, Set, Map };
            ctx.globalThis = ctx;
            ctx.window = ctx;
            vm.createContext(ctx);
            vm.runInContext(scriptMatch[1], ctx, { filename: filePath });
            if (!ctx.window.CIVIL_SOLVER) {
                throw new Error(`Failed to evaluate window.CIVIL_SOLVER in ${filePath}`);
            }
            tools.push(ctx.window.CIVIL_SOLVER);
        }

        return { name: courseName, slug, tools };
    });
}

function writeIndexAndSw(courses) {
    const index = courses.map((course) => ({
        name: course.name,
        slug: course.slug,
        solvers: course.tools.map((tool) => ({
            id: tool.id,
            name: tool.name,
            formula: tool.formula,
            unit: tool.unit || '',
            file: `solvers/${course.slug}/${tool.id}.html`,
        })),
    }));

    const indexSource = `// Auto-generated by civil-tools/generate-solvers.js — do not edit by hand.
// Lists every course and its standalone solver HTML page for fast directory navigation.

(function (global) {
    global.CIVIL_SOLVERS_INDEX = ${JSON.stringify(index, null, 4)};
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
`;
    fs.writeFileSync(INDEX_PATH, indexSource, 'utf8');

    const swPath = path.join(CIVIL_ROOT, '..', 'sw.js');
    if (fs.existsSync(swPath)) {
        const swSource = fs.readFileSync(swPath, 'utf8');
        const beginMarker = '    // BEGIN_GENERATED_SOLVERS';
        const endMarker = '    // END_GENERATED_SOLVERS';
        const startIdx = swSource.indexOf(beginMarker);
        const endIdx = swSource.indexOf(endMarker);
        if (startIdx >= 0 && endIdx > startIdx) {
            const lines = [];
            for (const course of index) {
                for (const solver of course.solvers) {
                    lines.push(`    'civil-tools/${solver.file}',`);
                }
            }
            const nextBlock = `${beginMarker}\n${lines.join('\n')}\n${endMarker}`;
            fs.writeFileSync(swPath, swSource.slice(0, startIdx) + nextBlock + swSource.slice(endIdx + endMarker.length), 'utf8');
        }
    }

    return index;
}

function main() {
    const fromCourses = loadFromCoursesFolder();
    if (fromCourses) {
        fs.mkdirSync(SOLVERS_ROOT, { recursive: true });
        let count = 0;
        for (const course of fromCourses) {
            const courseDir = path.join(SOLVERS_ROOT, course.slug);
            fs.mkdirSync(courseDir, { recursive: true });
            for (const tool of course.tools) {
                fs.writeFileSync(path.join(courseDir, `${tool.id}.html`), buildSolverHtml(course, tool), 'utf8');
                count += 1;
            }
        }
        writeIndexAndSw(fromCourses);

        const templateTool = {
            id: 'solver-id',
            name: 'Solver Name',
            formula: 'y = a × b',
            unit: 'm',
            courses: ['Course Name'],
            fields: [
                { key: 'a', label: 'Value a', value: 1 },
                { key: 'b', label: 'Value b', value: 2 },
            ],
            validate: (v) => (v.a <= 0 ? { field: 'a', message: 'Value a must be greater than 0.' } : ''),
            compute: (v) => v.a * v.b,
            steps: (v, r, f) => ['y = a × b', `y = ${f(v.a)} × ${f(v.b)}`, `y = ${r} m`],
        };
        fs.writeFileSync(
            path.join(SOLVERS_ROOT, '_template.html'),
            buildSolverHtml({ name: 'Course Name', slug: 'course-slug' }, templateTool),
            'utf8'
        );
        console.log(`Inlined ${count} standalone solver HTML files, wrote solvers-index.js, and synced sw.js.`);
        return;
    }

    const courses = loadFromStandaloneSolvers();
    const index = writeIndexAndSw(courses);
    const total = index.reduce((sum, c) => sum + c.solvers.length, 0);
    console.log(`Indexed ${total} standalone solver HTML files into solvers-index.js and synced sw.js.`);
}

main();
