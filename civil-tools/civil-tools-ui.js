// ============================================================================
// Civil Tools page controllers. Loaded by the hub page and every solver page.
// SECTION 1: SHARED STORAGE HELPERS
//   Saved/recent solver keys in localStorage, used by the hub and solver pages.
// SECTION 2: HUB DIRECTORY CONTROLLER
//   Course filter, solver cards, saved/recent quick access strip (hub only).
// SECTION 3: SOLVER PAGE CONTROLLER
//   Renders one standalone solver page, navigation, steps, diagram, pager.
//   The HTML header, nav, result bar and mount live in each solver HTML file.
// ============================================================================

// ============================================================================
// SECTION 1: SHARED STORAGE HELPERS
// ============================================================================

const CIVIL_FAVORITES_KEY = 'ce-hub-civil-favorites';
const CIVIL_RECENT_KEY = 'ce-hub-civil-recent';

function readStoredList(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function writeStoredList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (_) {}
}

// ============================================================================
// SECTION 1B: SHARED SOLVER HELPERS
// Used by the hub and by every standalone solver page.
// ============================================================================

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
// SECTION 2: HUB DIRECTORY CONTROLLER (formerly panel.js)
// ============================================================================

// Civil Tools hub directory UI.
// Filters by course and links directly to each solver's standalone HTML file.

let activeCivilCourseSlug = '';

function getHubCourses() {
    if (typeof CIVIL_SOLVERS_INDEX !== 'undefined' && Array.isArray(CIVIL_SOLVERS_INDEX)) {
        return CIVIL_SOLVERS_INDEX;
    }
    return [];
}

function getInitialCourseSlug(courses) {
    if (!courses.length) return '';
    try {
        if (typeof window !== 'undefined' && window.location && typeof URLSearchParams === 'function') {
            const params = new URLSearchParams(window.location.search || '');
            const requested = params.get('course');
            if (requested) {
                const match = courses.find(
                    (c) => c.slug === requested || c.name.toLowerCase() === requested.toLowerCase()
                );
                if (match) return match.slug;
            }
        }
    } catch (_) {}
    return courses[0].slug;
}

function renderCourseFilter(courses) {
    const container = document.getElementById('civil-course-filter');
    if (!container || typeof container.appendChild !== 'function') return;

    if (!courses.some((c) => c.slug === activeCivilCourseSlug)) {
        activeCivilCourseSlug = getInitialCourseSlug(courses);
    }

    const existing = container.children ? Array.from(container.children) : [];
    const matches = existing.length === courses.length &&
        courses.every((course, i) => existing[i].dataset && existing[i].dataset.course === course.slug);

    if (matches) {
        existing.forEach((button) => {
            const isActive = button.dataset.course === activeCivilCourseSlug;
            button.classList.toggle('is-active', isActive);
            button.setAttribute('aria-pressed', String(isActive));
        });
        return;
    }

    container.textContent = '';
    courses.forEach((course) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'course-filter-btn';
        const isActive = course.slug === activeCivilCourseSlug;
        if (isActive) button.classList.add('is-active');
        button.textContent = course.name;
        button.setAttribute('aria-pressed', String(isActive));
        button.dataset.course = course.slug;
        button.addEventListener('click', () => {
            if (activeCivilCourseSlug === course.slug) return;
            activeCivilCourseSlug = course.slug;
            try {
                if (typeof window !== 'undefined' && window.history && window.location) {
                    const url = new URL(window.location.href);
                    url.searchParams.set('course', course.slug);
                    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
                }
            } catch (_) {}
            renderCivilDirectory();
        });
        container.appendChild(button);
    });
}

function renderCivilDirectory() {
    const courses = getHubCourses();
    renderCourseFilter(courses);

    const list = document.getElementById('civil-list');
    if (!list || typeof list.appendChild !== 'function') return;
    list.textContent = '';

    const activeCourse = courses.find((c) => c.slug === activeCivilCourseSlug);
    if (!activeCourse || !Array.isArray(activeCourse.solvers) || activeCourse.solvers.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'civil-empty';
        empty.textContent = activeCourse
            ? `No solvers registered under ${activeCourse.name} yet.`
            : 'No civil solvers are available yet.';
        list.appendChild(empty);
        return;
    }

    const section = document.createElement('section');
    section.className = 'civil-group';

    const heading = document.createElement('h3');
    heading.textContent = activeCourse.name;
    section.appendChild(heading);

    const cardsWrap = document.createElement('div');
    cardsWrap.className = 'civil-cards';

    activeCourse.solvers.forEach((solver) => {
        const card = document.createElement('a');
        card.className = 'civil-card solver-card-link';
        card.href = solver.file;

        const head = document.createElement('div');
        head.className = 'civil-card-head';
        const name = document.createElement('span');
        name.className = 'civil-name';
        name.textContent = solver.name;
        const formula = document.createElement('span');
        formula.className = 'civil-formula';
        formula.textContent = solver.formula;
        head.appendChild(name);
        head.appendChild(formula);
        card.appendChild(head);

        const foot = document.createElement('div');
        foot.className = 'civil-foot solver-card-foot';
        const unit = document.createElement('span');
        unit.className = 'solver-card-unit';
        unit.textContent = solver.unit ? `Output: ${solver.unit}` : 'Standalone solver';
        const open = document.createElement('span');
        open.className = 'solver-card-cta';
        open.textContent = 'Open →';
        foot.appendChild(unit);
        foot.appendChild(open);
        card.appendChild(foot);

        cardsWrap.appendChild(card);
    });

    section.appendChild(cardsWrap);
    list.appendChild(section);
    renderQuickAccessStrip(courses);
}

function buildSolverLookup(courses) {
    const map = new Map();
    for (const course of courses) {
        for (const solver of course.solvers || []) {
            map.set(`${course.slug}/${solver.id}`, { ...solver, courseName: course.name });
        }
    }
    return map;
}

function renderQuickAccessStrip(courses) {
    const main = document.querySelector('main.civil-page');
    const filter = document.getElementById('civil-course-filter');
    if (!main || !filter) return;

    let strip = document.getElementById('civil-quick-access');
    const lookup = buildSolverLookup(courses);
    const favItems = readStoredList(CIVIL_FAVORITES_KEY).map((k) => lookup.get(k)).filter(Boolean);
    const recentItems = readStoredList(CIVIL_RECENT_KEY).map((k) => lookup.get(k)).filter(Boolean);

    if (!favItems.length && !recentItems.length) {
        if (strip) strip.remove();
        return;
    }

    if (!strip) {
        strip = document.createElement('section');
        strip.id = 'civil-quick-access';
        strip.className = 'civil-quick-access';
        strip.setAttribute('aria-label', 'Saved and recent solvers');
        main.insertBefore(strip, filter);
    }

    strip.textContent = '';

    const appendRow = (titleText, items) => {
        if (!items.length) return;
        const row = document.createElement('div');
        row.className = 'civil-quick-row';
        const label = document.createElement('span');
        label.className = 'civil-quick-label';
        label.textContent = titleText;
        row.appendChild(label);
        items.forEach((item) => {
            const a = document.createElement('a');
            a.className = 'solver-pill-link';
            a.href = item.file;
            a.textContent = item.name;
            a.title = `${item.name} (${item.courseName})`;
            row.appendChild(a);
        });
        strip.appendChild(row);
    };

    appendRow('★ Saved', favItems);
    appendRow('Recent', recentItems);
}

function registerCivilToolsServiceWorker() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (typeof window === 'undefined' || !window.location || !/^https?:/.test(window.location.protocol)) return;
    navigator.serviceWorker.register('../sw.js').catch(() => {});
}

function initCivilToolsHub() {
    renderCivilDirectory();
    registerCivilToolsServiceWorker();
}

// Hub page only: this file is also loaded by solver pages, which have no #civil-list.
function startCivilToolsHub() {
    if (typeof document === 'undefined' || !document.getElementById('civil-list')) return;
    initCivilToolsHub();
}

if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startCivilToolsHub);
} else {
    startCivilToolsHub();
}

// ============================================================================

// SECTION 3: SOLVER PAGE CONTROLLER (formerly solver-page.js)

// ============================================================================


// Standalone single-solver page renderer and cross-solver navigation.
// Each solver HTML file under solvers/<course-slug>/<solver-id>.html loads only
// its own course module plus shared CSS/helpers, keeping pages lightweight and standalone.

(function () {
    let copyTimer = null;
    let activeNumericValue = '';

    function getBodyAttr(name, fallback) {
        if (typeof document === 'undefined' || !document.body) return fallback;
        return document.body.getAttribute(name) || fallback;
    }

    function getAllCourses() {
        if (typeof CIVIL_SOLVERS_INDEX !== 'undefined' && Array.isArray(CIVIL_SOLVERS_INDEX)) {
            return CIVIL_SOLVERS_INDEX;
        }
        return [];
    }

    function getFlatSolvers() {
        const list = [];
        for (const course of getAllCourses()) {
            for (const solver of course.solvers || []) {
                list.push({
                    courseName: course.name,
                    courseSlug: course.slug,
                    id: solver.id,
                    name: solver.name,
                    formula: solver.formula,
                    unit: solver.unit,
                    file: solver.file,
                });
            }
        }
        return list;
    }

    function solverHref(fromDepth, targetFile) {
        return fromDepth + targetFile;
    }

    function syncActionButtons() {
        const output = document.getElementById('civil-output');
        const copyBtn = document.getElementById('civil-copy');
        const sendBtn = document.getElementById('civil-send');
        const hasOutput = !!(output && output.value.trim());
        if (copyBtn) copyBtn.disabled = !hasOutput;
        if (sendBtn) sendBtn.disabled = !activeNumericValue;
    }

    function useResult(text, unit) {
        if (!text) return;
        activeNumericValue = text;
        const output = document.getElementById('civil-output');
        if (output) output.value = unit ? `${text} ${unit}` : text;
        syncActionButtons();
    }

    function sendResultToCalculator() {
        if (!activeNumericValue) return;
        const calcUrl = getBodyAttr('data-calc-url', '../../../index.html');
        const target = `${calcUrl}?ans=${encodeURIComponent(activeNumericValue)}`;
        if (typeof window !== 'undefined' && window.location) {
            window.location.href = target;
        }
    }

    function flashCopyLabel(label) {
        const copyBtn = document.getElementById('civil-copy');
        if (!copyBtn) return;
        copyBtn.textContent = label;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
            copyBtn.textContent = 'Copy';
            copyTimer = null;
        }, 1500);
    }

    function copyResult() {
        const output = document.getElementById('civil-output');
        const text = output ? output.value.trim() : '';
        if (!text) return;
        const fallbackCopy = () => {
            try {
                output.focus();
                output.select();
                const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
                flashCopyLabel(ok ? 'Copied' : 'Select text');
            } catch (_) {
                flashCopyLabel('Select text');
            }
        };
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(
                () => flashCopyLabel('Copied'),
                fallbackCopy
            );
        } else {
            fallbackCopy();
        }
    }

    function renderNavigation(courseSlug, solverId, courseName, toolName) {
        const nav = document.getElementById('solver-nav');
        if (!nav) return;
        const rootPrefix = getBodyAttr('data-root-prefix', '../../');
        const hubUrl = getBodyAttr('data-hub-url', '../../index.html');
        const courses = getAllCourses();
        const flat = getFlatSolvers();
        const currentIndex = flat.findIndex((item) => item.courseSlug === courseSlug && item.id === solverId);
        const currentFile = currentIndex >= 0 ? flat[currentIndex].file : '';

        nav.textContent = '';

        // Top row: breadcrumb + quick-jump solver switcher
        const topRow = document.createElement('div');
        topRow.className = 'solver-nav-top';

        const crumb = document.createElement('div');
        crumb.className = 'solver-breadcrumb';
        crumb.setAttribute('aria-label', 'Breadcrumb');

        const hubLink = document.createElement('a');
        hubLink.href = hubUrl;
        hubLink.textContent = 'Civil Tools';
        crumb.appendChild(hubLink);

        const sep1 = document.createElement('span');
        sep1.className = 'solver-crumb-sep';
        sep1.setAttribute('aria-hidden', 'true');
        sep1.textContent = '/';
        crumb.appendChild(sep1);

        const courseLink = document.createElement('a');
        courseLink.href = `${hubUrl}?course=${encodeURIComponent(courseSlug)}`;
        courseLink.textContent = courseName;
        crumb.appendChild(courseLink);

        const sep2 = document.createElement('span');
        sep2.className = 'solver-crumb-sep';
        sep2.setAttribute('aria-hidden', 'true');
        sep2.textContent = '/';
        crumb.appendChild(sep2);

        const currentCrumb = document.createElement('span');
        currentCrumb.className = 'solver-crumb-current';
        currentCrumb.setAttribute('aria-current', 'page');
        currentCrumb.textContent = toolName;
        crumb.appendChild(currentCrumb);

        topRow.appendChild(crumb);

        // Quick jump dropdown grouped by course
        if (courses.length > 0) {
            const jumpWrap = document.createElement('label');
            jumpWrap.className = 'solver-jump';
            const jumpLabel = document.createElement('span');
            jumpLabel.className = 'solver-jump-label';
            jumpLabel.textContent = 'Jump to';
            const select = document.createElement('select');
            select.id = 'solver-switcher';
            select.className = 'solver-switcher';
            select.setAttribute('aria-label', 'Switch to another solver');

            courses.forEach((course) => {
                const group = document.createElement('optgroup');
                group.label = course.name;
                (course.solvers || []).forEach((solver) => {
                    const opt = document.createElement('option');
                    opt.value = solverHref(rootPrefix, solver.file);
                    opt.textContent = solver.name;
                    if (course.slug === courseSlug && solver.id === solverId) {
                        opt.selected = true;
                    }
                    group.appendChild(opt);
                });
                select.appendChild(group);
            });

            select.addEventListener('change', () => {
                if (select.value && typeof window !== 'undefined' && window.location) {
                    window.location.href = select.value;
                }
            });

            jumpWrap.appendChild(jumpLabel);
            jumpWrap.appendChild(select);
            topRow.appendChild(jumpWrap);
        }

        nav.appendChild(topRow);

        // Current course quick tabs
        const currentCourse = courses.find((c) => c.slug === courseSlug);
        if (currentCourse && Array.isArray(currentCourse.solvers) && currentCourse.solvers.length > 1) {
            const strip = document.createElement('div');
            strip.className = 'solver-course-strip';
            strip.setAttribute('role', 'group');
            strip.setAttribute('aria-label', `${courseName} solvers`);

            currentCourse.solvers.forEach((solver) => {
                const a = document.createElement('a');
                a.href = solverHref(rootPrefix, solver.file);
                a.className = 'solver-pill-link';
                const isActive = solver.id === solverId;
                if (isActive) {
                    a.classList.add('is-active');
                    a.setAttribute('aria-current', 'page');
                }
                a.textContent = solver.name;
                strip.appendChild(a);
            });
            nav.appendChild(strip);
        }

        // Prev / Next pager
        const pager = document.getElementById('solver-pager');
        if (pager && flat.length > 1 && currentIndex >= 0) {
            pager.textContent = '';
            const prevItem = currentIndex > 0 ? flat[currentIndex - 1] : null;
            const nextItem = currentIndex < flat.length - 1 ? flat[currentIndex + 1] : null;

            const makeLink = (item, rel, dirLabel) => {
                if (!item || item.file === currentFile) {
                    const spacer = document.createElement('span');
                    spacer.className = 'solver-pager-spacer';
                    return spacer;
                }
                const a = document.createElement('a');
                a.href = solverHref(rootPrefix, item.file);
                a.rel = rel;
                a.className = `solver-pager-link solver-pager-${rel}`;
                const meta = document.createElement('span');
                meta.className = 'solver-pager-dir';
                meta.textContent = `${dirLabel} · ${item.courseName}`;
                const title = document.createElement('span');
                title.className = 'solver-pager-name';
                title.textContent = item.name;
                a.appendChild(meta);
                a.appendChild(title);
                return a;
            };

            pager.appendChild(makeLink(prevItem, 'prev', '← Previous'));
            pager.appendChild(makeLink(nextItem, 'next', 'Next →'));
        }
    }

    function renderSolverCard(tool) {
        const container = document.getElementById('solver-mount');
        if (!container) return;
        container.textContent = '';

        if (!tool) {
            const empty = document.createElement('p');
            empty.className = 'civil-empty';
            empty.textContent = 'Solver definition was not found.';
            container.appendChild(empty);
            return;
        }

        const card = document.createElement('div');
        card.className = 'civil-card';

        const head = document.createElement('div');
        head.className = 'civil-card-head';
        const name = document.createElement('span');
        name.className = 'civil-name';
        name.textContent = tool.name;
        const formula = document.createElement('span');
        formula.className = 'civil-formula';
        formula.textContent = tool.formula;
        head.appendChild(name);
        head.appendChild(formula);
        card.appendChild(head);

        const fields = document.createElement('div');
        fields.className = 'civil-fields';
        const values = Object.create(null);
        const inputs = [];
        const toolFields = Array.isArray(tool.fields) ? tool.fields : [];

        toolFields.forEach((field) => {
            values[field.key] = String(field.value);
            const label = document.createElement('label');
            label.className = 'civil-field';
            label.textContent = field.label;
            const input = document.createElement('input');
            input.type = 'number';
            input.step = 'any';
            input.inputMode = 'decimal';
            input.value = values[field.key];
            input.setAttribute('aria-label', tool.name + ': ' + field.label);
            label.appendChild(input);
            fields.appendChild(label);
            inputs.push({ field, input });
        });
        card.appendChild(fields);

        const errorHint = document.createElement('p');
        errorHint.className = 'civil-error';
        errorHint.setAttribute('role', 'alert');
        errorHint.hidden = true;
        card.appendChild(errorHint);

        const foot = document.createElement('div');
        foot.className = 'civil-foot';
        const resultLine = document.createElement('span');
        resultLine.className = 'civil-result';
        const use = document.createElement('button');
        use.type = 'button';
        use.className = 'civil-use';
        use.textContent = 'Use';
        use.setAttribute('aria-label', 'Use result of ' + tool.name);
        foot.appendChild(resultLine);
        foot.appendChild(use);
        card.appendChild(foot);

        const extras = document.createElement('div');
        extras.className = 'civil-extras';

        const stepsDetails = document.createElement('details');
        stepsDetails.className = 'civil-steps';
        const stepsSummary = document.createElement('summary');
        stepsSummary.textContent = 'Steps';
        const stepsBody = document.createElement('div');
        stepsBody.className = 'civil-steps-body';
        stepsDetails.appendChild(stepsSummary);
        stepsDetails.appendChild(stepsBody);
        extras.appendChild(stepsDetails);

        const diagramDetails = document.createElement('details');
        diagramDetails.className = 'civil-diagram';
        const diagramSummary = document.createElement('summary');
        diagramSummary.textContent = 'Diagram';
        const diagramBody = document.createElement('div');
        diagramBody.className = 'civil-diagram-body';
        diagramDetails.appendChild(diagramSummary);
        diagramDetails.appendChild(diagramBody);
        diagramDetails.hidden = true;
        extras.appendChild(diagramDetails);

        card.appendChild(extras);

        let currentText = '';

        function refresh() {
            const validation = typeof validateCivilInputs === 'function'
                ? validateCivilInputs(tool, values)
                : { valid: true, nums: null, message: '', fieldErrors: {} };

            inputs.forEach(({ field, input }) => {
                const hasFieldErr = !!(validation.fieldErrors && validation.fieldErrors[field.key]);
                input.setAttribute('aria-invalid', String(hasFieldErr));
            });

            const canCompute = typeof civilValue === 'function' && typeof formatCivilResult === 'function';
            const result = validation.valid && canCompute ? civilValue(tool, values) : null;

            if (!validation.valid || result === null) {
                currentText = '';
                resultLine.textContent = 'Result: —';
                use.disabled = true;
                errorHint.textContent = validation.message || 'Check inputs — result is undefined.';
                errorHint.hidden = false;
                stepsBody.textContent = '';
                stepsDetails.hidden = true;
                diagramBody.innerHTML = '';
                diagramDetails.hidden = true;
                return;
            }

            errorHint.textContent = '';
            errorHint.hidden = true;
            currentText = formatCivilResult(result);
            const fullText = tool.unit ? currentText + ' ' + tool.unit : currentText;
            resultLine.textContent = 'Result: ' + fullText;
            use.disabled = false;

            stepsBody.textContent = '';
            const stepLines = typeof getCivilSteps === 'function'
                ? getCivilSteps(tool, validation.nums, currentText)
                : [];
            if (stepLines.length > 0) {
                stepLines.forEach((lineText) => {
                    const line = document.createElement('p');
                    line.textContent = lineText;
                    stepsBody.appendChild(line);
                });
                stepsDetails.hidden = false;
            } else {
                stepsDetails.hidden = true;
            }

            // Each solver embeds its own optional diagram function in window.CIVIL_SOLVER.
            let svg = '';
            if (typeof tool.diagram === 'function') {
                try {
                    svg = tool.diagram(validation.nums, fullText) || '';
                } catch (_) {
                    svg = '';
                }
            }
            if (svg) {
                diagramBody.innerHTML = svg;
                diagramDetails.hidden = false;
            } else {
                diagramBody.innerHTML = '';
                diagramDetails.hidden = true;
            }
        }

        inputs.forEach(({ field, input }) => {
            input.addEventListener('input', () => {
                values[field.key] = input.value;
                refresh();
            });
        });

        use.addEventListener('click', () => useResult(currentText, tool.unit));

        refresh();
        container.appendChild(card);
        syncActionButtons();
    }

    function bindActions() {
        const copyBtn = document.getElementById('civil-copy');
        if (copyBtn && !copyBtn.dataset.bound) {
            copyBtn.dataset.bound = 'true';
            copyBtn.addEventListener('click', copyResult);
        }
        const sendBtn = document.getElementById('civil-send');
        if (sendBtn && !sendBtn.dataset.bound) {
            sendBtn.dataset.bound = 'true';
            sendBtn.addEventListener('click', sendResultToCalculator);
        }
        syncActionButtons();
    }

    const MAX_RECENT = 6;

    function solverKey(courseSlug, solverId) {
        return `${courseSlug}/${solverId}`;
    }

    function recordRecentSolver(courseSlug, solverId) {
        if (!courseSlug || !solverId) return;
        const key = solverKey(courseSlug, solverId);
        const list = readStoredList(CIVIL_RECENT_KEY).filter((item) => item !== key);
        list.unshift(key);
        writeStoredList(CIVIL_RECENT_KEY, list.slice(0, MAX_RECENT));
    }

    function bindFavoriteButton(courseSlug, solverId) {
        const actions = document.querySelector('.header-actions');
        if (!actions || !courseSlug || !solverId || document.getElementById('civil-fav-toggle')) return;
        const key = solverKey(courseSlug, solverId);
        const btn = document.createElement('button');
        btn.id = 'civil-fav-toggle';
        btn.type = 'button';
        btn.className = 'back-link civil-fav-btn';

        const sync = () => {
            const saved = readStoredList(CIVIL_FAVORITES_KEY).includes(key);
            btn.textContent = saved ? '★ Saved' : '☆ Save';
            btn.setAttribute('aria-pressed', String(saved));
            btn.setAttribute('aria-label', saved ? 'Remove solver from favorites' : 'Save solver to favorites');
        };

        btn.addEventListener('click', () => {
            const current = readStoredList(CIVIL_FAVORITES_KEY);
            const next = current.includes(key) ? current.filter((item) => item !== key) : [key, ...current];
            writeStoredList(CIVIL_FAVORITES_KEY, next);
            sync();
        });

        sync();
        actions.insertBefore(btn, actions.firstChild);
    }

    function registerOfflineWorker() {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
        if (typeof window === 'undefined' || !window.location || !/^https?:/.test(window.location.protocol)) return;
        const calcUrl = getBodyAttr('data-calc-url', '../../../index.html');
        const swUrl = calcUrl.replace(/index\.html$/, 'sw.js');
        navigator.serviceWorker.register(swUrl).catch(() => {});
    }

    function initSolverPage() {
        bindActions();
        const courseSlug = getBodyAttr('data-course', '');
        const solverId = getBodyAttr('data-solver', '');
        const foundTool = (typeof window !== 'undefined' && window.CIVIL_SOLVER && typeof window.CIVIL_SOLVER === 'object')
            ? window.CIVIL_SOLVER
            : null;
        const courseName = getBodyAttr('data-course-name', courseSlug);

        if (foundTool) {
            recordRecentSolver(courseSlug, solverId);
            bindFavoriteButton(courseSlug, solverId);
        }

        renderNavigation(courseSlug, solverId, courseName, foundTool ? foundTool.name : solverId);
        renderSolverCard(foundTool);
        registerOfflineWorker();
    }

    // Solver pages only: the hub page has no #solver-mount.
    function startSolverPage() {
        if (typeof document === 'undefined' || !document.getElementById('solver-mount')) return;
        initSolverPage();
    }

    if (typeof document !== 'undefined' && document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startSolverPage);
    } else {
        startSolverPage();
    }
})();
