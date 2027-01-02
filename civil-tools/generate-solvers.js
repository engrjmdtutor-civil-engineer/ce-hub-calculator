// Generates standalone HTML files for every Civil Tools solver under
// civil-tools/solvers/<course-slug>/<solver-id>.html and updates
// civil-tools/courses/solvers-index.js for fast directory & cross-solver navigation.
//
// Usage: node civil-tools/generate-solvers.js

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CIVIL_ROOT = __dirname;
const SOLVERS_ROOT = path.join(CIVIL_ROOT, 'solvers');
const INDEX_PATH = path.join(CIVIL_ROOT, 'courses', 'solvers-index.js');

const FAVICON_DATA_URI = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230F172A'/%3E%3Cpath d='M13 51V13L51 51H13Z' fill='%231E293B' stroke='%23FACC15' stroke-width='3' stroke-linejoin='round'/%3E%3Cpath d='M21 43V31L33 43H21Z' fill='%230F172A' stroke='%23FFFFFF' stroke-width='2' stroke-linejoin='round'/%3E%3Cline x1='13' y1='25' x2='18' y2='25' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='13' y1='35' x2='18' y2='35' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='13' y1='45' x2='18' y2='45' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='26' y1='51' x2='26' y2='46' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='36' y1='51' x2='36' y2='46' stroke='%23FFFFFF' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E";

function escHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function loadCourses() {
    const context = {
        console,
        Math,
        Number,
        Array,
        Object,
        String,
        Set,
        Map,
    };
    context.globalThis = context;
    context.window = context;
    vm.createContext(context);

    const manifestCode = fs.readFileSync(path.join(CIVIL_ROOT, 'courses', 'manifest.js'), 'utf8');
    vm.runInContext(manifestCode, context, { filename: 'courses/manifest.js' });

    const manifest = context.CIVIL_COURSE_MANIFEST || [];
    for (const entry of manifest) {
        const scriptPath = path.join(CIVIL_ROOT, entry.script);
        const code = fs.readFileSync(scriptPath, 'utf8');
        vm.runInContext(code, context, { filename: entry.script });
    }

    const registry = context.CIVIL_COURSE_REGISTRY || [];
    return manifest.map((entry) => {
        const group = registry.find((g) => g && g.name === entry.name) || { tools: [] };
        return {
            name: entry.name,
            slug: entry.slug,
            script: entry.script,
            solvers: (group.tools || []).map((tool) => ({
                id: tool.id,
                name: tool.name,
                formula: tool.formula,
                unit: tool.unit || '',
                file: `solvers/${entry.slug}/${tool.id}.html`,
            })),
        };
    });
}

function buildSolverHtml(course, solver) {
    const title = `${solver.name} — ${course.name} | CE Hub`;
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

<body data-course="${escHtml(course.slug)}" data-course-name="${escHtml(course.name)}" data-solver="${escHtml(solver.id)}" data-root-prefix="../../" data-hub-url="../../index.html" data-calc-url="../../../index.html">
    <header class="site-header">
        <div>
            <p class="eyebrow">CE Hub · ${escHtml(course.name)}</p>
            <h1>${escHtml(solver.name)}</h1>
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

        <section id="solver-mount" class="solver-mount" aria-label="${escHtml(solver.name)} calculator"></section>

        <nav id="solver-pager" class="solver-pager" aria-label="Previous and next solver"></nav>
    </main>

    <script src="../../courses/manifest.js"></script>
    <script src="../../courses/solvers-index.js"></script>
    <script src="../../${escHtml(course.script)}"></script>
    <script src="../../tools.js"></script>
    <script src="../../diagrams.js"></script>
    <script src="../../solver-page.js"></script>
</body>

</html>
`;
}

function main() {
    const index = loadCourses();

    // Write generated solver index for hub & quick navigation
    const indexSource = `// Auto-generated by civil-tools/generate-solvers.js — do not edit by hand.
// Lists every course and its standalone solver HTML page for fast directory navigation.

(function (global) {
    global.CIVIL_SOLVERS_INDEX = ${JSON.stringify(index, null, 4)};
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
`;
    fs.writeFileSync(INDEX_PATH, indexSource, 'utf8');

    fs.mkdirSync(SOLVERS_ROOT, { recursive: true });
    let count = 0;

    for (const course of index) {
        const courseDir = path.join(SOLVERS_ROOT, course.slug);
        fs.mkdirSync(courseDir, { recursive: true });
        for (const solver of course.solvers) {
            const outPath = path.join(courseDir, `${solver.id}.html`);
            fs.writeFileSync(outPath, buildSolverHtml(course, solver), 'utf8');
            count += 1;
        }
    }

    // Write a clean reference template for manually creating new solvers later
    const templatePath = path.join(SOLVERS_ROOT, '_template.html');
    const templateHtml = buildSolverHtml(
        { name: 'Course Name', slug: 'course-slug', script: 'courses/course-slug/tools.js' },
        { id: 'solver-id', name: 'Solver Name' }
    );
    fs.writeFileSync(templatePath, templateHtml, 'utf8');

    // Sync standalone solver HTML paths into root sw.js for offline PWA caching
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
            const updatedSw = swSource.slice(0, startIdx) + nextBlock + swSource.slice(endIdx + endMarker.length);
            fs.writeFileSync(swPath, updatedSw, 'utf8');
        }
    }

    console.log(`Generated ${count} standalone solver HTML files, courses/solvers-index.js, and synced sw.js.`);
}

main();
