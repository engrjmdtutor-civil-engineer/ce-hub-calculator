// Civil engineering formula tools. Each tool takes simple inputs and
// computes a result. The Use button puts the result on the calculator display.
const civilGroups = [
    {
        name: 'Concrete',
        tools: [
            {
                id: 'rect-volume',
                name: 'Rectangular volume',
                formula: 'V = L × W × H',
                unit: 'm³',
                fields: [{ key: 'L', label: 'L (m)', value: 3 }, { key: 'W', label: 'W (m)', value: 0.3 }, { key: 'H', label: 'H (m)', value: 0.5 }],
                compute: (v) => v.L * v.W * v.H,
            },
            {
                id: 'cyl-volume',
                name: 'Cylinder volume',
                formula: 'V = π × D² ÷ 4 × H',
                unit: 'm³',
                fields: [{ key: 'D', label: 'D (m)', value: 0.6 }, { key: 'H', label: 'H (m)', value: 6 }],
                compute: (v) => (Math.PI * v.D * v.D * v.H) / 4,
            },
            {
                id: 'concrete-weight',
                name: 'Concrete weight',
                formula: 'W = V × 24',
                unit: 'kN',
                fields: [{ key: 'V', label: 'V (m³)', value: 1 }],
                compute: (v) => v.V * 24,
            },
        ],
    },
    {
        name: 'Steel',
        tools: [
            {
                id: 'rebar-unit-weight',
                name: 'Rebar weight per metre',
                formula: 'w = d² ÷ 162',
                unit: 'kg/m',
                fields: [{ key: 'd', label: 'd (mm)', value: 16 }],
                compute: (v) => (v.d * v.d) / 162,
            },
            {
                id: 'rebar-weight',
                name: 'Rebar total weight',
                formula: 'W = d² ÷ 162 × L × n',
                unit: 'kg',
                fields: [{ key: 'd', label: 'd (mm)', value: 16 }, { key: 'L', label: 'L (m)', value: 6 }, { key: 'n', label: 'n', value: 10 }],
                compute: (v) => ((v.d * v.d) / 162) * v.L * v.n,
            },
            {
                id: 'plate-weight',
                name: 'Steel plate weight',
                formula: 'W = L × W × t × 7850',
                unit: 'kg',
                fields: [{ key: 'L', label: 'L (m)', value: 1 }, { key: 'W', label: 'W (m)', value: 1 }, { key: 't', label: 't (m)', value: 0.01 }],
                compute: (v) => v.L * v.W * v.t * 7850,
            },
        ],
    },
    {
        name: 'Survey',
        tools: [
            {
                id: 'slope-percent',
                name: 'Slope',
                formula: 'S = rise ÷ run × 100',
                unit: '%',
                fields: [{ key: 'rise', label: 'Rise (m)', value: 1 }, { key: 'run', label: 'Run (m)', value: 20 }],
                compute: (v) => (v.rise / v.run) * 100,
            },
            {
                id: 'reduced-level',
                name: 'Reduced level',
                formula: 'RL = BM + BS − FS',
                unit: 'm',
                fields: [{ key: 'BM', label: 'BM (m)', value: 100 }, { key: 'BS', label: 'BS (m)', value: 1.5 }, { key: 'FS', label: 'FS (m)', value: 2.1 }],
                compute: (v) => v.BM + v.BS - v.FS,
            },
        ],
    },
    {
        name: 'Hydraulics',
        tools: [
            {
                id: 'flow-rate',
                name: 'Flow rate',
                formula: 'Q = A × V',
                unit: 'm³/s',
                fields: [{ key: 'A', label: 'A (m²)', value: 0.5 }, { key: 'V', label: 'V (m/s)', value: 1.2 }],
                compute: (v) => v.A * v.V,
            },
        ],
    },
    {
        name: 'Soil',
        tools: [
            {
                id: 'moisture-content',
                name: 'Moisture content',
                formula: 'w = (Ww − Wd) ÷ Wd × 100',
                unit: '%',
                fields: [{ key: 'Ww', label: 'Ww (g)', value: 150 }, { key: 'Wd', label: 'Wd (g)', value: 120 }],
                compute: (v) => ((v.Ww - v.Wd) / v.Wd) * 100,
            },
        ],
    },
];

function civilValue(tool, values) {
    const nums = {};
    for (const field of tool.fields) {
        const raw = values[field.key];
        if (raw === '' || raw === null || raw === undefined) return null;
        const num = Number(raw);
        if (!Number.isFinite(num)) return null;
        nums[field.key] = num;
    }
    try {
        const result = tool.compute(nums);
        return Number.isFinite(result) ? result : null;
    } catch (_) {
        return null;
    }
}

function formatCivilResult(value) {
    return String(Number(value.toPrecision(12)));
}

function useCivilResult(text) {
    if (!text) return;
    pushUndo();
    state.menu = null;
    state.engExponent = null;
    state.justEvaluated = false;
    state.selectionAnchor = null;
    state.expression = text;
    state.cursor = text.length;
    closeCivilPanel();
    updateDisplay();
}

function renderCivilPanel() {
    const list = document.getElementById('civil-list');
    if (!list || typeof list.appendChild !== 'function') return;
    list.textContent = '';

    civilGroups.forEach((group) => {
        const section = document.createElement('section');
        section.className = 'civil-group';

        const heading = document.createElement('h3');
        heading.textContent = group.name;
        section.appendChild(heading);

        group.tools.forEach((tool) => {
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
            const values = {};
            const inputs = [];

            tool.fields.forEach((field) => {
                values[field.key] = String(field.value);
                const label = document.createElement('label');
                label.className = 'civil-field';
                label.textContent = field.label;
                const input = document.createElement('input');
                input.type = 'number';
                input.step = 'any';
                input.inputMode = 'decimal';
                input.value = String(field.value);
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
                const result = civilValue(tool, values);
                if (result === null) {
                    currentText = '';
                    resultLine.textContent = 'Result: —';
                    use.disabled = true;
                    return;
                }
                currentText = formatCivilResult(result);
                resultLine.textContent = 'Result: ' + currentText + ' ' + tool.unit;
                use.disabled = false;
            }

            inputs.forEach(({ field, input }) => {
                input.addEventListener('input', () => {
                    values[field.key] = input.value;
                    refresh();
                });
            });

            use.addEventListener('click', () => useCivilResult(currentText));

            refresh();
            section.appendChild(card);
        });

        list.appendChild(section);
    });
}

function openCivilPanel() {
    const panel = document.getElementById('civil-panel');
    if (!panel) return;
    if (typeof closeHistoryPanel === 'function') closeHistoryPanel();
    if (typeof closeHelpPanel === 'function') closeHelpPanel();
    if (!panel.dataset.rendered) {
        renderCivilPanel();
        panel.dataset.rendered = 'true';
    }
    panel.hidden = false;
    document.getElementById('civil-toggle')?.setAttribute('aria-expanded', 'true');
}

function closeCivilPanel() {
    const panel = document.getElementById('civil-panel');
    if (!panel) return;
    panel.hidden = true;
    document.getElementById('civil-toggle')?.setAttribute('aria-expanded', 'false');
}

function toggleCivilPanel() {
    const panel = document.getElementById('civil-panel');
    if (!panel) return;
    if (panel.hidden === false) closeCivilPanel();
    else openCivilPanel();
}

document.getElementById('civil-toggle')?.addEventListener('click', toggleCivilPanel);
document.getElementById('civil-close')?.addEventListener('click', closeCivilPanel);
