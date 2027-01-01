function clearPendingInput() {
    state.storePending = false;
    state.recallPending = false;
    state.calcPending = null;
    state.calcInput = '';
    state.distPending = null;
}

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
        if (Array.isArray(menu.grid) && menu.grid.length) {
            renderMenuScreen({
                title: menu.title,
                rows: menu.grid,
                pageInfo: pages.length > 1 ? `${page + 1}/${pages.length}` : '',
                columns: menu.grid[0] ? menu.grid[0].length : 1,
            });
        } else {
            updateDisplay(menu.title, true);
        }
        return;
    }

    const pages = Array.isArray(menu.pages) && menu.pages.length ? menu.pages : [[]];
    const pageIndex = Math.max(0, Math.min(pages.length - 1, menu.page || 0));
    menu.page = pageIndex;
    const items = pages[pageIndex] || [];
    const columns = menuColumnsFor(items);
    const rows = [];
    for (let i = 0; i < items.length; i += columns) {
        const row = [];
        for (let c = 0; c < columns; c++) {
            const index = i + c;
            if (index >= items.length) {
                row.push(null);
                continue;
            }
            const item = items[index];
            row.push({ num: String(index + 1), label: String(item.label ?? ''), active: !!item.active });
        }
        rows.push(row);
    }
    renderMenuScreen({
        title: menu.title,
        rows,
        pageInfo: pages.length > 1 ? `${pageIndex + 1}/${pages.length}` : '',
        columns,
    });
}

function openPagedMenu(title, items, page = 0) {
    clearPendingInput();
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

function openPagedMenuPages(title, pages) {
    clearPendingInput();
    const safePages = Array.isArray(pages) && pages.length ? pages : [[]];
    state.menu = { title, pages: safePages, page: 0 };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    renderMenu();
}

function openDigitPrompt(title, onDigit) {
    clearPendingInput();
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

// Canon F-789SGA constant table (79 built-in constants, CODATA 2010).
const constantValues = [
    { label: 'mp', value: 1.672621777e-27 },
    { label: 'mn', value: 1.674927351e-27 },
    { label: 'me', value: 9.10938291e-31 },
    { label: 'mμ', value: 1.883531475e-28 },
    { label: 'a0', value: 0.52917721092e-10 },
    { label: 'h', value: 6.62606957e-34 },
    { label: 'μN', value: 5.05078353e-27 },
    { label: 'μB', value: 927.400968e-26 },
    { label: 'ℏ', value: 1.054571726e-34 },
    { label: 'α', value: 7.2973525698e-3 },
    { label: 're', value: 2.8179403267e-15 },
    { label: 'λc', value: 2.4263102389e-12 },
    { label: 'γp', value: 2.675222005e8 },
    { label: 'λcp', value: 1.32140985623e-15 },
    { label: 'λcn', value: 1.3195909068e-15 },
    { label: 'R∞', value: 10973731.568539 },
    { label: 'u', value: 1.660538921e-27 },
    { label: 'μp', value: 1.410606743e-26 },
    { label: 'μe', value: -928.476430e-26 },
    { label: 'μn', value: -0.96623647e-26 },
    { label: 'μμ', value: -4.49044807e-26 },
    { label: 'F', value: 96485.3365 },
    { label: 'e', value: 1.602176565e-19 },
    { label: 'NA', value: 6.02214129e23 },
    { label: 'k', value: 1.3806488e-23 },
    { label: 'Vm', value: 22.413968e-3 },
    { label: 'R', value: 8.3144621 },
    { label: 'c0', value: 299792458 },
    { label: 'c1', value: 3.74177153e-16 },
    { label: 'c2', value: 1.4387770e-2 },
    { label: 'σ', value: 5.670373e-8 },
    { label: 'ε0', value: 8.854187817e-12 },
    { label: 'μ0', value: 12.566370614e-7 },
    { label: 'Φ0', value: 2.067833758e-15 },
    { label: 'g', value: 9.80665 },
    { label: 'G0', value: 7.7480917346e-5 },
    { label: 'Z0', value: 376.730313461 },
    { label: 't', value: 273.15 },
    { label: 'G', value: 6.67384e-11 },
    { label: 'atm', value: 101325 },
    { label: 'gp', value: 5.585694713 },
    { label: 'ƛcn', value: 0.21001941568e-15 },
    { label: 'lP', value: 1.616199e-35 },
    { label: 'tP', value: 5.39106e-44 },
    { label: 'mP', value: 2.17651e-8 },
    { label: 'mu', value: 1.660538921e-27 },
    { label: 'eV', value: 1.602176565e-19 },
    { label: 'NAh', value: 3.9903127176e-10 },
    { label: 'b', value: 2.8977721e-3 },
    { label: 'a', value: 543.1020504e-12 },
    { label: 'Eh', value: 4.35974434e-18 },
    { label: 'n0', value: 2.6867805e25 },
    { label: 'G0⁻¹', value: 12906.4037217 },
    { label: 'KJ', value: 483597.870e9 },
    { label: 'RK', value: 25812.8074434 },
    { label: 'ƛc', value: 386.15926800e-15 },
    { label: 'σe', value: 0.6652458734e-28 },
    { label: 'ae', value: 1.15965218076e-3 },
    { label: 'ge', value: -2.00231930436153 },
    { label: 'γe', value: 1.760859708e11 },
    { label: 'aμ', value: 1.16592091e-3 },
    { label: 'gμ', value: -2.0023318418 },
    { label: 'λcμ', value: 11.73444103e-15 },
    { label: 'ƛcμ', value: 1.867594294e-15 },
    { label: 'λcτ', value: 0.697787e-15 },
    { label: 'ƛcτ', value: 0.111056e-15 },
    { label: 'mτ', value: 3.16747e-27 },
    { label: 'ƛcp', value: 0.21030891047e-15 },
    { label: "μ'p", value: 1.410570499e-26 },
    { label: 'gn', value: -3.82608545 },
    { label: 'γn', value: 1.83247179e8 },
    { label: 'md', value: 3.34358348e-27 },
    { label: 'μd', value: 0.433073489e-26 },
    { label: 'mh', value: 5.00641234e-27 },
    { label: "μ'h", value: -1.074553044e-26 },
    { label: "γ'h", value: 2.037894659e8 },
    { label: 'mα', value: 6.64465675e-27 },
    { label: "γ'p", value: 2.675153268e8 },
    { label: "σ'p", value: 25.694e-6 },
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

// Canon DRG conversion: convert the displayed angle to DEG, RAD or GRA.
function convertAngleValue(value, from, to) {
    if (from === to) return value;
    const degrees = from === 'DEG' ? value : from === 'RAD' ? (value * 180) / Math.PI : value * 0.9;
    if (to === 'DEG') return degrees;
    if (to === 'RAD') return (degrees * Math.PI) / 180;
    return degrees / 0.9;
}

function openDrgMenu(value) {
    const from = state.angle;
    const items = angleNames.map((unit) => ({
        label: unit,
        active: unit === from,
        run: () => {
            const result = convertAngleValue(value, from, unit);
            state.angle = unit;
            const text = formatResult(result);
            state.expression = text;
            state.lastResultText = text;
            state.answer = result;
            state.answerText = null;
            state.answerComplex = null;
            state.answerMatrix = null;
            state.justEvaluated = true;
            state.cursor = text.length;
            state.engExponent = null;
            saveWorkState();
            updateIndicators();
            updateDisplay(`${from}→${unit}  ${formatResult(value)}\n= ${text}`);
        },
    }));
    openPagedMenu('DRG►', items);
}

function openHypMenu() {
    const insert = (text) => () => insertText(text, true);
    openPagedMenu('HYP', [
        { label: 'sinh(', run: insert('sinh(') },
        { label: 'cosh(', run: insert('cosh(') },
        { label: 'tanh(', run: insert('tanh(') },
        { label: 'sinh⁻¹(', run: insert('asinh(') },
        { label: 'cosh⁻¹(', run: insert('acosh(') },
        { label: 'tanh⁻¹(', run: insert('atanh(') },
    ]);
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
                { label: 'Distr', run: () => openStatDistrMenu() },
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
            openEqnMenu();
            return;
        case 'TABLE':
            items = [evaluateItem];
            break;
        case 'MATX':
            openMatrixMenu();
            return;
        case 'VCTR':
            openVectorMenu();
            return;
        case 'DIST':
            openDistMenu();
            return;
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
            clearPendingInput();
            state.menu = { title: 'BASE', pages: paginate(items).concat(paginate(prefixItems)), page: 0 };
            state.shift = false; state.alpha = false; state.hyp = false;
            updateIndicators();
            renderMenu();
            return;
        case 'COMP':
            items = [
                { label: 'Solve', run: () => handleSolve() },
                { label: '∫dx', run: insert('∫(') },
                { label: 'd/dx', run: insert('d/dx(') },
                { label: 'Σ(', run: insert('Σ(') },
                { label: '∏(', run: insert('∏(') },
                { label: 'LCM(', run: insert('lcm(') },
                { label: 'GCD(', run: insert('gcd(') },
                { label: 'Q...r', run: insert('Q...r(') },
                { label: 'Mod(', run: insert('mod(') },
                { label: 'Max(', run: insert('Max(') },
                { label: 'Min(', run: insert('Min(') },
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
    const title = 'SET-UP';
    const fmt = state.numberFormat;

    const items = [
        {
            label: 'FIX',
            active: fmt === 'FIX',
            run: () => openDigitPrompt('FIX  0-9 ?', (digit) => {
                state.numberFormat = 'FIX';
                state.fixDigits = digit;
                saveWorkState();
                showSetting(`Fix ${digit}`);
            }),
        },
        {
            label: 'SCI',
            active: fmt === 'SCI',
            run: () => openDigitPrompt('SCI  0-9 ?', (digit) => {
                state.numberFormat = 'SCI';
                state.sciDigits = digit;
                saveWorkState();
                showSetting(`Sci ${digit}`);
            }),
        },
        {
            label: 'NORM',
            active: fmt === 'NORM',
            run: () => openPagedMenu('NORM', [
                {
                    label: 'Norm1',
                    active: fmt === 'NORM' && state.normMode === 1,
                    run: () => {
                        state.numberFormat = 'NORM';
                        state.normMode = 1;
                        saveWorkState();
                        showSetting('Norm 1');
                    },
                },
                {
                    label: 'Norm2',
                    active: fmt === 'NORM' && state.normMode === 2,
                    run: () => {
                        state.numberFormat = 'NORM';
                        state.normMode = 2;
                        saveWorkState();
                        showSetting('Norm 2');
                    },
                },
            ]),
        },
        { label: 'DEG', active: state.angle === 'DEG', run: () => setAngle('DEG') },
        { label: 'RAD', active: state.angle === 'RAD', run: () => setAngle('RAD') },
        { label: 'GRA', active: state.angle === 'GRA', run: () => setAngle('GRA') },
        {
            label: 'STAT',
            run: () => openPagedMenu('STAT FREQ', [
                { label: 'ON', active: state.statFreq, run: () => { state.statFreq = true; saveWorkState(); showSetting('STAT FREQ: ON'); } },
                { label: 'OFF', active: !state.statFreq, run: () => { state.statFreq = false; saveWorkState(); showSetting('STAT FREQ: OFF'); } },
            ]),
        },
        {
            label: 'CPLX',
            run: () => openPagedMenu('CPLX FORMAT', [
                {
                    label: 'a+bi',
                    active: state.complexFormat === 'rect',
                    run: () => {
                        state.complexFormat = 'rect';
                        saveWorkState();
                        showSetting('CPLX: a+bi');
                    },
                },
                {
                    label: 'r∠θ',
                    active: state.complexFormat === 'polar',
                    run: () => {
                        state.complexFormat = 'polar';
                        saveWorkState();
                        showSetting('CPLX: r∠θ');
                    },
                },
            ]),
        },
    ];

    // Group related setup choices on their own page so rows never mix
    // number format with angle unit.
    openPagedMenuPages(title, [items.slice(0, 3), items.slice(3, 6), items.slice(6)]);
}

