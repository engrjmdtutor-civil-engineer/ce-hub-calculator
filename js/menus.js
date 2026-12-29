function renderMenu() {
    const menu = state.menu;
    if (!menu) return;

    if (menu.onDigit) {
        const pages = Array.isArray(menu.digitPages) && menu.digitPages.length
            ? menu.digitPages
            : [menu.title];
        const page = Math.max(0, Math.min(pages.length - 1, menu.page || 0));
        menu.page = page;
        menu.title = pages[page];
        updateDisplay(menu.title, true);
        return;
    }

    const page = menu.pages[menu.page] || [];
    const heading = menu.pages.length > 1
        ? `${menu.title} ${menu.page + 1}/${menu.pages.length}`
        : menu.title;
    const line = page.map((entry, i) => `${i + 1}:${entry.label}`).join('  ');

    updateDisplay(`${heading}\n${line}`, true);
}

function openPagedMenu(title, items, page = 0) {
    const pages = paginate(items);
    state.menu = {
        title,
        pages,
        page: Math.max(0, Math.min(page, pages.length - 1)),
    };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    renderMenu();
}

function openDigitPrompt(title, onDigit) {
    const titles = Array.isArray(title) ? title : [title];
    state.menu = { title: titles[0], onDigit, pages: null, digitPages: titles, page: 0 };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    updateDisplay(titles[0], true);
}

function convertUnit(category, fromIndex, toIndex, value) {
    const from = category.units[fromIndex][0];
    const to = category.units[toIndex][0];

    if (category.name === 'TEMP') {
        const celsius = from === '°F' ? (value - 32) * 5 / 9 : value;
        return to === '°F' ? celsius * 9 / 5 + 32 : celsius;
    }

    const fromFactor = category.units[fromIndex][1];
    const toFactor = category.units[toIndex][1];
    return (value * fromFactor) / toFactor;
}

function applyUnitConversion(category, fromIndex, toIndex) {
    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) { updateDisplay(); return; }

    const from = category.units[fromIndex][0];
    const to = category.units[toIndex][0];
    const result = convertUnit(category, fromIndex, toIndex, value);
    const text = formatResult(result);

    state.expression = text;
    state.lastResultText = text;
    state.answer = result;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${from}→${to}  ${formatResult(value)}\n= ${text}`);
}

function openToUnitMenu(category, fromIndex) {
    const items = category.units
        .map((unit, i) => ({ label: unit[0], run: () => applyUnitConversion(category, fromIndex, i) }))
        .filter((_, i) => i !== fromIndex);
    openPagedMenu(`TO ${category.name}`, items);
}

function openFromUnitMenu(category) {
    const items = category.units.map((unit, i) => ({
        label: unit[0],
        run: () => openToUnitMenu(category, i),
    }));
    openPagedMenu(`FROM ${category.name}`, items);
}

function startConversion() {
    const items = conversionCategories.map((category) => ({
        label: category.name,
        run: () => openFromUnitMenu(category),
    }));
    openPagedMenu('CONVT', items);
}

const constantValues = [
    { label: 'c', value: 299792458 },
    { label: 'g', value: 9.80665 },
    { label: 'h', value: 6.62607015e-34 },
    { label: 'NA', value: 6.02214076e23 },
    { label: 'e', value: 1.602176634e-19 },
    { label: 'me', value: 9.1093837015e-31 },
    { label: 'mp', value: 1.67262192369e-27 },
    { label: 'k', value: 1.380649e-23 },
    { label: 'R', value: 8.314462618 },
    { label: 'G', value: 6.6743e-11 },
    { label: 'atm', value: 101325 },
    { label: 'π', value: Math.PI },
];

function openConstantMenu() {
    const items = constantValues.map((entry) => ({
        label: `${entry.label}=${formatResult(entry.value)}`,
        run: () => {
            insertText(formatResult(entry.value), true);
            showSetting(`${entry.label} = ${formatResult(entry.value)}`);
        },
    }));
    openPagedMenu('C-VALUE', items);
}

function openAppsMenu() {
    const insert = (text) => () => insertText(text, true);
    const evaluateItem = { label: 'Solve', run: () => handleSolve() };

    let items = [];
    switch (state.mode) {
        case 'STAT':
            items = [
                { label: 'Type', run: () => openStatTypeMenu() },
                { label: 'Data', run: () => openStatDataPrompt() },
                { label: 'Edit', run: () => openStatEditMenu() },
                { label: 'Sum', run: () => openStatSumMenu() },
                { label: 'Var', run: () => openStatVarMenu() },
                { label: 'MinMax', run: () => openStatMinMaxMenu() },
                { label: 'Reg', run: () => openStatRegMenu() },
            ];
            openPagedMenu('STAT', items);
            return;
        case 'CPLX':
            items = [
                { label: 'arg(', run: insert('arg(') },
                { label: 'Conj(', run: insert('Conj(') },
                { label: '▶r∠θ', run: insert('▶r∠θ') },
                { label: '▶a+bi', run: insert('▶a+bi') },
                { label: 'ReP(', run: insert('ReP(') },
                { label: 'ImP(', run: insert('ImP(') },
            ];
            openPagedMenu('CPLX', items);
            return;

        case 'EQN':
            items = [evaluateItem];
            break;
        case 'TABLE':
            items = [evaluateItem];
            break;
        case 'MATX':
            items = [
                { label: 'det(', run: insert('det(') },
                { label: 'inv(', run: insert('inv(') },
                { label: 'tr(', run: insert('transpose(') },
            ];
            break;
        case 'VCTR':
            items = [
                { label: 'dot(', run: insert('dot(') },
                { label: 'cross(', run: insert('cross(') },
                { label: 'norm(', run: insert('norm(') },
            ];
            break;
        case 'BASE':
            items = [
                { label: 'and', run: insert(' and ', true) },
                { label: 'or', run: insert(' or ', true) },
                { label: 'xor', run: insert(' xor ', true) },
                { label: 'xnor(', run: insert('xnor(') },
                { label: 'Not(', run: insert('Not(') },
                { label: 'Neg(', run: insert('Neg(') },
            ];
            // Page 2: base prefixes
            const prefixItems = [
                { label: 'd', run: insert('d') },
                { label: 'h', run: insert('h') },
                { label: 'b', run: insert('b') },
                { label: 'o', run: insert('o') },
            ];
            state.menu = { title: 'BASE', pages: paginate(items).concat(paginate(prefixItems)), page: 0 };
            state.shift = false; state.alpha = false; state.hyp = false;
            updateIndicators();
            renderMenu();
            return;
        case 'COMP':
            items = [
                { label: '∫dx', run: insert('∫(') },
                { label: 'd/dx', run: insert('d/dx(') },
                { label: 'Σ(', run: insert('Σ(') },
                { label: '∏(', run: insert('∏(') },
                { label: 'LCM(', run: insert('lcm(') },
                { label: 'GCD(', run: insert('gcd(') },
                { label: 'Q...r', run: insert('÷R') },
            ];
            break;
        default:
            items = conversionCategories.map((category) => ({
                label: category.name,
                run: () => openFromUnitMenu(category),
            }));
    }
    openPagedMenu(state.mode, items);
}

// === SET-UP (MODE key) ===
const angleNames = ['DEG', 'RAD', 'GRA'];

function setAngle(unit) {
    state.angle = unit;
    saveWorkState();
    updateIndicators();
    showSetting(`Angle: ${unit}`);
}

function currentFormatLabel() {
    if (state.numberFormat === 'FIX') return `Fix${state.fixDigits}`;
    if (state.numberFormat === 'SCI') return `Sci${state.sciDigits}`;
    return `Norm${state.normMode}`;
}

function openSetupMenu() {
    const title = `SET-UP  ${state.angle}  ${currentFormatLabel()}`;

    const items = [
        {
            label: 'FIX',
            run: () => openDigitPrompt('FIX  0-9 ?', (digit) => {
                state.numberFormat = 'FIX';
                state.fixDigits = digit;
                saveWorkState();
                showSetting(`Fix ${digit}`);
            }),
        },
        {
            label: 'SCI',
            run: () => openDigitPrompt('SCI  0-9 ?', (digit) => {
                state.numberFormat = 'SCI';
                state.sciDigits = digit;
                saveWorkState();
                showSetting(`Sci ${digit}`);
            }),
        },
        {
            label: 'NORM',
            run: () => openPagedMenu('NORM', [
                {
                    label: 'Norm1',
                    run: () => {
                        state.numberFormat = 'NORM';
                        state.normMode = 1;
                        saveWorkState();
                        showSetting('Norm 1');
                    },
                },
                {
                    label: 'Norm2',
                    run: () => {
                        state.numberFormat = 'NORM';
                        state.normMode = 2;
                        saveWorkState();
                        showSetting('Norm 2');
                    },
                },
            ]),
        },
        { label: 'DEG', run: () => setAngle('DEG') },
        { label: 'RAD', run: () => setAngle('RAD') },
        { label: 'GRA', run: () => setAngle('GRA') },
        {
            label: 'STAT',
            run: () => openPagedMenu('STAT FREQ', [
                { label: 'ON', run: () => { state.statFreq = true; saveWorkState(); showSetting('STAT FREQ: ON'); } },
                { label: 'OFF', run: () => { state.statFreq = false; saveWorkState(); showSetting('STAT FREQ: OFF'); } },
            ]),
        },
        {
            label: 'CPLX',
            run: () => openPagedMenu('CPLX FORMAT', [
                {
                    label: 'a+bi',
                    run: () => {
                        state.complexFormat = 'rect';
                        saveWorkState();
                        showSetting('CPLX: a+bi');
                    },
                },
                {
                    label: 'r∠θ',
                    run: () => {
                        state.complexFormat = 'polar';
                        saveWorkState();
                        showSetting('CPLX: r∠θ');
                    },
                },
            ]),
        },
    ];

    openPagedMenu(title, items);
}

