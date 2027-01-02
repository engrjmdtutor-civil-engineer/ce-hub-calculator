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

const CIVIL_FAVORITES_KEY = 'ce-hub-civil-favorites';
const CIVIL_RECENT_KEY = 'ce-hub-civil-recent';

function readStoredSolverKeys(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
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
    const favItems = readStoredSolverKeys(CIVIL_FAVORITES_KEY).map((k) => lookup.get(k)).filter(Boolean);
    const recentItems = readStoredSolverKeys(CIVIL_RECENT_KEY).map((k) => lookup.get(k)).filter(Boolean);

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

if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCivilToolsHub);
} else {
    initCivilToolsHub();
}
