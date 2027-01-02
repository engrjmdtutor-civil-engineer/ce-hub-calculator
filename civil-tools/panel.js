// Standalone civil tools UI. Formula definitions live in courses/<slug>/tools.js via tools.js.

let activeCivilCourse = '';
const civilToolValues = new Map();

let civilCopyTimer = null;
let activeCivilNumericValue = '';

function syncCivilActionButtons() {
    const output = document.getElementById('civil-output');
    const copyBtn = document.getElementById('civil-copy');
    const sendBtn = document.getElementById('civil-send');
    const hasOutput = !!(output && output.value.trim());
    if (copyBtn) copyBtn.disabled = !hasOutput;
    if (sendBtn) sendBtn.disabled = !activeCivilNumericValue;
}

function syncCivilCopyButton() {
    syncCivilActionButtons();
}

function useCivilResult(text, unit) {
    if (!text) return;
    activeCivilNumericValue = text;
    const output = document.getElementById('civil-output');
    if (output) output.value = unit ? `${text} ${unit}` : text;
    syncCivilActionButtons();
}

function sendCivilResultToCalculator() {
    if (!activeCivilNumericValue) return;
    const target = `../index.html?ans=${encodeURIComponent(activeCivilNumericValue)}`;
    if (typeof window !== 'undefined' && window.location) {
        window.location.href = target;
    }
}

function flashCivilCopyLabel(label) {
    const copyBtn = document.getElementById('civil-copy');
    if (!copyBtn) return;
    copyBtn.textContent = label;
    if (civilCopyTimer) clearTimeout(civilCopyTimer);
    civilCopyTimer = setTimeout(() => {
        copyBtn.textContent = 'Copy';
        civilCopyTimer = null;
    }, 1500);
}

function copyCivilResult() {
    const output = document.getElementById('civil-output');
    const text = output ? output.value.trim() : '';
    if (!text) return;
    const fallbackCopy = () => {
        try {
            output.focus();
            output.select();
            const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
            flashCivilCopyLabel(ok ? 'Copied' : 'Select text');
        } catch (_) {
            flashCivilCopyLabel('Select text');
        }
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(
            () => flashCivilCopyLabel('Copied'),
            fallbackCopy
        );
    } else {
        fallbackCopy();
    }
}

function getAvailableCivilCourses() {
    if (typeof civilCourses !== 'undefined' && Array.isArray(civilCourses) && civilCourses.length > 0) {
        return [...civilCourses];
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
    return names;
}

function renderCourseFilter() {
    const container = document.getElementById('civil-course-filter');
    if (!container || typeof container.appendChild !== 'function') return;

    const courses = getAvailableCivilCourses();
    if (!courses.includes(activeCivilCourse)) {
        activeCivilCourse = courses[0] || '';
    }

    const existing = container.children ? Array.from(container.children) : [];
    const matches = existing.length === courses.length &&
        courses.every((name, i) => existing[i].dataset && existing[i].dataset.course === name);

    if (matches) {
        existing.forEach((button) => {
            const isActive = button.dataset.course === activeCivilCourse;
            button.classList.toggle('is-active', isActive);
            button.setAttribute('aria-pressed', String(isActive));
        });
        return;
    }

    container.textContent = '';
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
    if (!activeCivilCourse) {
        return [];
    }
    if (typeof getFilteredCivilGroups === 'function') {
        return getFilteredCivilGroups(activeCivilCourse);
    }
    const groups = typeof civilGroups !== 'undefined' && Array.isArray(civilGroups) ? civilGroups : [];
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
        empty.textContent = activeCivilCourse
            ? `No tools registered under ${activeCivilCourse} yet.`
            : 'No civil tools are available yet.';
        list.appendChild(empty);
        return;
    }

    visibleGroups.forEach((group) => {
        const section = document.createElement('section');
        section.className = 'civil-group';

        const heading = document.createElement('h3');
        heading.textContent = group.name;
        section.appendChild(heading);

        const cardsWrap = document.createElement('div');
        cardsWrap.className = 'civil-cards';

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
                    const errMsg = validation.message || 'Check inputs — result is undefined.';
                    errorHint.textContent = errMsg;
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

                const svg = typeof getCivilDiagramSvg === 'function'
                    ? getCivilDiagramSvg(tool, validation.nums, fullText)
                    : '';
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

            use.addEventListener('click', () => useCivilResult(currentText, tool.unit));

            refresh();
            cardsWrap.appendChild(card);
        });

        section.appendChild(cardsWrap);
        list.appendChild(section);
    });

    syncCivilActionButtons();
}

function bindCivilCopyButton() {
    const copyBtn = document.getElementById('civil-copy');
    if (copyBtn && !copyBtn.dataset.bound) {
        copyBtn.dataset.bound = 'true';
        copyBtn.addEventListener('click', copyCivilResult);
    }
    const sendBtn = document.getElementById('civil-send');
    if (sendBtn && !sendBtn.dataset.bound) {
        sendBtn.dataset.bound = 'true';
        sendBtn.addEventListener('click', sendCivilResultToCalculator);
    }
    syncCivilActionButtons();
}

function initCivilToolsPage() {
    bindCivilCopyButton();
    renderCivilPanel();
}

if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCivilToolsPage);
} else {
    initCivilToolsPage();
}
