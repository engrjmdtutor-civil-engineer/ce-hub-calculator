// Standalone civil tools UI. Formula definitions live in tools.js.

function useCivilResult(text, unit) {
    if (!text) return;
    const output = document.getElementById('civil-output');
    if (output) output.value = unit ? `${text} ${unit}` : text;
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

            use.addEventListener('click', () => useCivilResult(currentText, tool.unit));

            refresh();
            section.appendChild(card);
        });

        list.appendChild(section);
    });
}

renderCivilPanel();
