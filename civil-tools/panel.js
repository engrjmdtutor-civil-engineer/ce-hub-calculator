// Standalone civil tools UI. Formula definitions live in courses/<slug>/tools.js via tools.js.

let activeCivilCourse = 'All';
const civilToolValues = new Map();

function useCivilResult(text, unit) {
    if (!text) return;
    const output = document.getElementById('civil-output');
    if (output) output.value = unit ? `${text} ${unit}` : text;
}

function getAvailableCivilCourses() {
    if (typeof civilCourses !== 'undefined' && Array.isArray(civilCourses) && civilCourses.length > 0) {
        return ['All', ...civilCourses];
    }
    const seen = new Set();
    const names = [];
    const groups = typeof civilGroups !== 'undefined' && Array.isArray(civilGroups) ? civilGroups : [];
    for (const group of groups) {
        const groupCourses = Array.isArray(group.courses) ? group.courses : [group.name];
        for (const name of groupCourses) {
            if (name && !seen.has(name)) {
                seen.add(name);
                names.push(name);
            }
        }
        for (const tool of group.tools || []) {
            for (const name of tool.courses || []) {
                if (name && !seen.has(name)) {
                    seen.add(name);
                    names.push(name);
                }
            }
        }
    }
    return ['All', ...names];
}

function renderCourseFilter() {
    const container = document.getElementById('civil-course-filter');
    if (!container || typeof container.appendChild !== 'function') return;
    container.textContent = '';

    const courses = getAvailableCivilCourses();
    if (!courses.includes(activeCivilCourse)) {
        activeCivilCourse = 'All';
    }

    courses.forEach((courseName) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'course-filter-btn';
        const isActive = courseName === activeCivilCourse;
        if (isActive) button.classList.add('is-active');
        button.textContent = courseName;
        button.setAttribute('aria-pressed', String(isActive));
        button.dataset.course = courseName;
        button.addEventListener('click', () => {
            if (activeCivilCourse === courseName) return;
            activeCivilCourse = courseName;
            renderCivilPanel();
        });
        container.appendChild(button);
    });
}

function getVisibleCivilGroups() {
    if (typeof getFilteredCivilGroups === 'function') {
        return getFilteredCivilGroups(activeCivilCourse);
    }
    const groups = typeof civilGroups !== 'undefined' && Array.isArray(civilGroups) ? civilGroups : [];
    if (activeCivilCourse === 'All') {
        return groups.filter((group) => Array.isArray(group.tools) && group.tools.length > 0);
    }
    return groups
        .map((group) => ({
            ...group,
            tools: (Array.isArray(group.tools) ? group.tools : []).filter((tool) => {
                const courses = Array.isArray(tool.courses) ? tool.courses : [group.name];
                return courses.includes(activeCivilCourse);
            }),
        }))
        .filter((group) => group.tools.length > 0);
}

function renderCivilPanel() {
    renderCourseFilter();

    const list = document.getElementById('civil-list');
    if (!list || typeof list.appendChild !== 'function') return;
    list.textContent = '';

    const visibleGroups = getVisibleCivilGroups();
    if (!visibleGroups.length) {
        const empty = document.createElement('p');
        empty.className = 'civil-empty';
        empty.textContent = activeCivilCourse === 'All'
            ? 'No civil tools are available yet.'
            : `No tools registered under ${activeCivilCourse} yet.`;
        list.appendChild(empty);
        return;
    }

    visibleGroups.forEach((group) => {
        const section = document.createElement('section');
        section.className = 'civil-group';

        const heading = document.createElement('h3');
        heading.textContent = group.name;
        section.appendChild(heading);

        group.tools.forEach((tool, toolIndex) => {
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

            if (Array.isArray(tool.courses) && tool.courses.length > 1) {
                const meta = document.createElement('p');
                meta.className = 'civil-course-meta';
                meta.textContent = tool.courses.join(' · ');
                card.appendChild(meta);
            }

            const fields = document.createElement('div');
            fields.className = 'civil-fields';
            const toolCacheKey = `${group.name}::${tool.id || tool.name || toolIndex}`;
            let values = civilToolValues.get(toolCacheKey);
            if (!values) {
                values = Object.create(null);
                civilToolValues.set(toolCacheKey, values);
            }
            const inputs = [];
            const toolFields = Array.isArray(tool.fields) ? tool.fields : [];

            toolFields.forEach((field) => {
                if (values[field.key] === undefined) {
                    values[field.key] = String(field.value);
                }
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

            let currentText = '';

            function refresh() {
                const canCompute = typeof civilValue === 'function' && typeof formatCivilResult === 'function';
                const result = canCompute ? civilValue(tool, values) : null;
                if (result === null) {
                    currentText = '';
                    resultLine.textContent = 'Result: —';
                    use.disabled = true;
                    return;
                }
                currentText = formatCivilResult(result);
                resultLine.textContent = tool.unit
                    ? 'Result: ' + currentText + ' ' + tool.unit
                    : 'Result: ' + currentText;
                use.disabled = false;
            }

            inputs.forEach(({ field, input }) => {
                input.addEventListener('input', () => {
                    values[field.key] = input.value;
                    refresh();
                });
            });

            use.addEventListener('click', () => useCivilResult(currentText, tool.unit));

            refresh();
            section.appendChild(card);
        });

        list.appendChild(section);
    });
}

if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderCivilPanel);
} else {
    renderCivilPanel();
}
