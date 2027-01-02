// Shared menu pagination helpers.

const MENU_ROWS = 4;
const MENU_TWO_COL_LABEL_CHARS = 11;

// Pages keep a Canon-style grid: 4 rows. Short labels sit in two columns
// (8 items per page); longer labels use one column (4 items per page) so no
// label is cut off.
function menuColumnsFor(items) {
    return items.every((item) => String(item.label || '').length <= MENU_TWO_COL_LABEL_CHARS) ? 2 : 1;
}

function paginate(items) {
    if (!Array.isArray(items) || !items.length) return [[]];
    const columns = menuColumnsFor(items);
    const perPage = MENU_ROWS * columns;
    const pages = [];
    for (let i = 0; i < items.length; i += perPage) {
        pages.push(items.slice(i, i + perPage));
    }
    return pages;
}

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
    if (!Number.isFinite(value)) { showSetting('CONVT: enter a value'); return; }

    const from = category.units[fromIndex][0];
    const to = category.units[toIndex][0];
    const result = convertUnit(category, fromIndex, toIndex, value);
    if (!Number.isFinite(result)) { showError('Math'); return; }
    const text = formatResult(result);

    if (typeof commitPreAnswer === 'function') commitPreAnswer();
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

function openStandardConversionMenu() {
    const items = conversionCategories.map((category) => ({
        label: category.name,
        run: () => openFromUnitMenu(category),
    }));
    openPagedMenu('STANDARD', items);
}

function openCivilConversionMenu() {
    const categories = typeof civilConversionCategories !== 'undefined' ? civilConversionCategories : [];
    const items = categories.map((category) => ({
        label: category.name,
        run: () => openFromUnitMenu(category),
    }));
    openPagedMenu('CIVIL ENG', items);
}

function startConversion() {
    openPagedMenu('CONVT', [
        { label: 'Standard', run: openStandardConversionMenu },
        { label: 'Civil Eng', run: openCivilConversionMenu },
    ]);
}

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
            openPagedMenuPages('COMP', [
                items.slice(0, 8),
                items.slice(8),
                [
                    { label: 'Ratio', run: () => openRatioMenu() },
                    { label: 'PreAns', run: insert('PreAns') },
                    { label: 'Verify', run: () => openVerifyMenu() },
                ],
            ]);
            return;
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
        {
            label: 'ENG Sym',
            active: state.engSymbol,
            run: () => openPagedMenu('ENG SYMBOL', [
                { label: 'ON', active: state.engSymbol, run: () => { state.engSymbol = true; saveWorkState(); showSetting('ENG Sym: ON'); } },
                { label: 'OFF', active: !state.engSymbol, run: () => { state.engSymbol = false; saveWorkState(); showSetting('ENG Sym: OFF'); } },
            ]),
        },
    ];

    // Group related setup choices on their own page so rows never mix
    // number format with angle unit.
    openPagedMenuPages(title, [items.slice(0, 3), items.slice(3, 6), items.slice(6)]);
}

function openVerifyMenu() {
    const insert = (op) => () => insertText(op, true);
    openPagedMenu('VERIFY', [
        { label: '=', run: insert('=') },
        { label: '≠', run: insert('≠') },
        { label: '>', run: insert('>') },
        { label: '<', run: insert('<') },
        { label: '≥', run: insert('≥') },
        { label: '≤', run: insert('≤') },
    ]);
}

// === CLR RESET MENU (SHIFT + 9) ===

function clearSetupState() {
    state.angle = 'DEG';
    state.numberFormat = 'NORM';
    state.normMode = 1;
    state.fixDigits = 2;
    state.sciDigits = 2;
    state.engSymbol = false;
    state.insertMode = false;
    state.complexFormat = 'rect';
    saveWorkState();
    updateIndicators();
    showSetting('CLR Setup');
}

function openClrMenu() {
    openPagedMenu('CLR', [
        { label: 'Setup', run: clearSetupState },
        { label: 'Memory', run: () => { clearAll(); } },
        { label: 'All', run: () => { resetWorkState(); } },
    ]);
}

// === PINNED QUICK-ACCESS MENU (ALPHA + Apps, or keyboard P) ===

const DEFAULT_PINNED_ITEMS = ['convt', 'cvalue', 'ineq', 'verify'];

const PINNABLE_ACTIONS = [
    { id: 'convt', label: 'CONVT', run: () => startConversion() },
    { id: 'convtCivil', label: 'Civil Unit', run: () => openCivilConversionMenu() },
    { id: 'cvalue', label: 'C-VALUE', run: () => openConstantMenu() },
    { id: 'ineq', label: 'INEQ', run: () => openIneqMenu() },
    { id: 'ratio', label: 'Ratio', run: () => openRatioMenu() },
    { id: 'verify', label: 'Verify', run: () => openVerifyMenu() },
    {
        id: 'engSym',
        label: 'ENG Sym',
        run: () => {
            state.engSymbol = !state.engSymbol;
            saveWorkState();
            showSetting(`ENG Sym: ${state.engSymbol ? 'ON' : 'OFF'}`);
        },
    },
    { id: 'setup', label: 'SET-UP', run: () => openSetupMenu() },
    { id: 'ref', label: 'Ref(', run: () => insertText('Ref(', true) },
    { id: 'rref', label: 'Rref(', run: () => insertText('Rref(', true) },
    { id: 'angle', label: 'Angle(', run: () => insertText('Angle(', true) },
    { id: 'unit', label: 'Unit(', run: () => insertText('Unit(', true) },
    { id: 'preAns', label: 'PreAns', run: () => insertText('PreAns') },
    {
        id: 'copyRes',
        label: 'Copy Ans',
        run: () => {
            if (typeof copyCurrentResult === 'function') copyCurrentResult();
        },
    },
    {
        id: 'civilTools',
        label: 'Civil Tool',
        run: () => {
            if (typeof sendToCivilTools === 'function') sendToCivilTools();
        },
    },
    {
        id: 'help',
        label: 'CheatSheet',
        run: () => {
            if (typeof openHelpPanel === 'function') openHelpPanel();
        },
    },
];

function getPinnedIds() {
    const raw = Array.isArray(state.pinnedItems) ? state.pinnedItems : DEFAULT_PINNED_ITEMS;
    const valid = new Set(PINNABLE_ACTIONS.map((item) => item.id));
    return raw.filter((id) => valid.has(id));
}

function togglePinnedItem(id) {
    const valid = new Set(PINNABLE_ACTIONS.map((item) => item.id));
    if (!valid.has(id)) return false;
    const current = getPinnedIds();
    const exists = current.includes(id);
    state.pinnedItems = exists ? current.filter((item) => item !== id) : current.concat(id);
    saveWorkState();
    return !exists;
}

function openPinManagerMenu(page = 0) {
    const pinned = new Set(getPinnedIds());
    const items = PINNABLE_ACTIONS.map((entry) => ({
        label: entry.label,
        active: pinned.has(entry.id),
        run: () => {
            togglePinnedItem(entry.id);
            openPinManagerMenu(state.menu ? state.menu.page : page);
        },
    }));
    openPagedMenu('PIN EDIT', items, page);
}

function openPinnedMenu() {
    const pinnedIds = getPinnedIds();
    const items = pinnedIds
        .map((id) => PINNABLE_ACTIONS.find((entry) => entry.id === id))
        .filter(Boolean)
        .map((entry) => ({
            label: entry.label,
            active: entry.id === 'engSym' ? state.engSymbol : false,
            run: entry.run,
        }));
    items.push({ label: 'Manage', run: () => openPinManagerMenu(0) });
    openPagedMenu('PINS', items);
}

