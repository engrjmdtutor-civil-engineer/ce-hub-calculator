const MENU_LINE_CHARS = 32;

// Canon F-789SGA metric conversion list: 8 category pages, 36 unit symbols.
// Each unit carries its factor to the category base unit (temp is special).
const conversionCategories = [
    {
        name: 'DIST',
        units: [['in', 0.0254], ['ft', 0.3048], ['yd', 0.9144], ['mile', 1609.344], ['cm', 0.01],
            ['m', 1], ['km', 1000], ['mm', 0.001], ['mil', 0.0000254]],
    },
    {
        name: 'AREA',
        units: [['ft²', 0.09290304], ['yd²', 0.83612736], ['m²', 1], ['mile²', 2589988.110336],
            ['km²', 1000000], ['ha', 10000], ['acre', 4046.8564224]],
    },
    { name: 'TEMP', units: [['°F'], ['°C']] },
    {
        name: 'CAP',
        units: [['gal', 4.54609], ['L', 1], ['B.gal', 3.785411784], ['pint', 0.473176473],
            ['fl.oz', 0.0295735295625]],
    },
    {
        name: 'WT',
        units: [['Tr.oz', 0.0311034768], ['oz', 0.028349523125], ['lb', 0.45359237],
            ['kg', 1], ['g', 0.001]],
    },
    { name: 'ENRG', units: [['J', 1], ['cal.f', 4.1868]] },
    {
        name: 'PRES',
        units: [['atm', 101325], ['kPa', 1000], ['mmHg', 133.322387415], ['cmH2O', 98.0665]],
    },
    { name: 'SPD', units: [['m/s', 1], ['km/h', 1 / 3.6]] },
];

// === SAVED WORK ===
// Variables, Ans, M, angle unit, number format and insert mode survive a reload.
const WORK_KEY = 'calculator-work';

function saveWorkState() {
    try {
        localStorage.setItem(WORK_KEY, JSON.stringify({
            variables: state.variables,
            memory: state.memory,
            answer: state.answer,
            answerText: state.answerText,
            answerComplex: state.answerComplex,
            answerMatrix: state.answerMatrix,
            lastResultText: state.lastResultText,
            expression: state.expression,
            cursor: state.cursor,
            angle: state.angle,
            numberFormat: state.numberFormat,
            normMode: state.normMode,
            fixDigits: state.fixDigits,
            sciDigits: state.sciDigits,
            insertMode: state.insertMode,
            mode: state.mode,
            base: state.base,
            complexFormat: state.complexFormat,
            statType: state.statType,
            statFreq: state.statFreq,
            statData: state.statData,
            statRow: state.statRow,
            statCol: state.statCol,
            matrices: state.matrices,
            matrixAns: state.matrixAns,
            vectors: state.vectors,
            vectorAns: state.vectorAns,
            history: state.history.slice(-50),
        }));
    } catch (_) {}
}

function resetWorkState() {
    try { localStorage.removeItem(WORK_KEY); } catch (_) {}
    state.variables = { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0, '9': 0, A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, L: 0, X: 0, Y: 0 };
    state.storePending = false;
    state.recallPending = false;
    state.memory = 0;
    state.answer = 0;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.lastResultText = '';
    state.expression = '';
    state.cursor = 0;
    state.selectionAnchor = null;
    state.angle = 'DEG';
    state.numberFormat = 'NORM';
    state.normMode = 1;
    state.fixDigits = 2;
    state.sciDigits = 2;
    state.insertMode = false;
    state.mode = 'COMP';
    state.base = 'DEC';
    state.complexFormat = 'rect';
    state.statType = '1-VAR';
    state.statFreq = false;
    state.statData = [];
    state.statRow = 0;
    state.statCol = 0;
    state.statEditor = false;
    state.statEditing = false;
    state.statTail = '';
    state.matrices = { A: null, B: null, C: null, D: null };
    state.matrixAns = null;
    state.vectors = { A: null, B: null, C: null, D: null };
    state.vectorAns = null;
    state.gridEditor = null;
    state.distPending = null;
    state.tableEditor = null;
    state.calcPending = null;
    state.calcInput = '';
    state.complexOutputOverride = null;
    state.off = false;
    state.menu = null;
    state.undoStack = [];
    state.redoStack = [];
    state.history = [];
    state.historyIndex = -1;
    updateIndicators();
    updateDisplay();
    showSetting('All cleared');
}

function loadWorkState() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(WORK_KEY) || 'null'); } catch (_) { saved = null; }
    if (!saved || typeof saved !== 'object') return;

    if (saved.variables && typeof saved.variables === 'object') {
        Object.keys(state.variables).forEach((key) => {
            const value = Number(saved.variables[key]);
            if (Number.isFinite(value)) state.variables[key] = value;
        });
    }

    const memory = Number(saved.memory);
    if (Number.isFinite(memory)) state.memory = memory;

    const answer = Number(saved.answer);
    if (Number.isFinite(answer)) state.answer = answer;
    if (typeof saved.answerText === 'string' && saved.answerText.trim()) state.answerText = saved.answerText;
    if (saved.answerComplex && typeof saved.answerComplex === 'object') {
        const re = Number(saved.answerComplex.re);
        const im = Number(saved.answerComplex.im);
        if (Number.isFinite(re) && Number.isFinite(im)) state.answerComplex = { re, im };
    }
    if (Array.isArray(saved.answerMatrix)) state.answerMatrix = saved.answerMatrix;

    if (angleNames.includes(saved.angle)) state.angle = saved.angle;
    if (['FIX', 'SCI', 'NORM'].includes(saved.numberFormat)) state.numberFormat = saved.numberFormat;
    if (saved.normMode === 1 || saved.normMode === 2) state.normMode = saved.normMode;
    if (Number.isInteger(saved.fixDigits) && saved.fixDigits >= 0 && saved.fixDigits <= 9) state.fixDigits = saved.fixDigits;
    if (Number.isInteger(saved.sciDigits) && saved.sciDigits >= 0 && saved.sciDigits <= 9) state.sciDigits = saved.sciDigits;
    if (typeof saved.insertMode === 'boolean') state.insertMode = saved.insertMode;
    if (modeNames.includes(saved.mode)) state.mode = saved.mode;
    if (['DEC', 'HEX', 'BIN', 'OCT'].includes(saved.base)) state.base = saved.base;
    if (saved.complexFormat === 'polar' || saved.complexFormat === 'rect') state.complexFormat = saved.complexFormat;
    if (typeof saved.statType === 'string') state.statType = saved.statType;
    if (typeof saved.statFreq === 'boolean') state.statFreq = saved.statFreq;
    if (Array.isArray(saved.statData)) state.statData = saved.statData;
    if (typeof saved.lastResultText === 'string') state.lastResultText = saved.lastResultText;
    if (typeof saved.expression === 'string') state.expression = saved.expression;
    if (Number.isInteger(saved.cursor) && saved.cursor >= 0) state.cursor = Math.min(saved.cursor, state.expression.length);
    if (Number.isInteger(saved.statRow) && saved.statRow >= 0) state.statRow = saved.statRow;
    if (Number.isInteger(saved.statCol) && saved.statCol >= 0) state.statCol = saved.statCol;
    if (saved.matrices && typeof saved.matrices === 'object') {
        ['A', 'B', 'C', 'D'].forEach((name) => {
            const value = saved.matrices[name];
            if (Array.isArray(value) && value.length && value.every((row) => Array.isArray(row) && row.length)) {
                state.matrices[name] = value;
            }
        });
    }
    if (Array.isArray(saved.matrixAns) && saved.matrixAns.length && saved.matrixAns.every((row) => Array.isArray(row) && row.length)) {
        state.matrixAns = saved.matrixAns;
    }
    if (saved.vectors && typeof saved.vectors === 'object') {
        ['A', 'B', 'C', 'D'].forEach((name) => {
            const value = saved.vectors[name];
            if (Array.isArray(value) && value.length && value.every((v) => typeof v === 'number')) {
                state.vectors[name] = value;
            }
        });
    }
    if (Array.isArray(saved.vectorAns) && saved.vectorAns.length && saved.vectorAns.every((v) => typeof v === 'number')) {
        state.vectorAns = saved.vectorAns;
    }

    if (Array.isArray(saved.history)) {
        state.history = saved.history
            .map((entry) => {
                if (typeof entry === 'string') return { expression: entry, result: '' };
                if (!entry || typeof entry !== 'object') return null;
                const expression = String(entry.expression || '').trim();
                if (!expression) return null;
                return { expression, result: String(entry.result || '').trim() };
            })
            .filter(Boolean)
            .slice(-50);
        state.historyIndex = state.history.length;
    }
}

function showSetting(text) {
    updateDisplay(state.expression ? `${state.expression}\n${text}` : text, true);
}

const MENU_ROWS = 4;
const MENU_TWO_COL_LABEL_CHARS = 11;

// Pages keep a Canon-style grid: 4 rows. Short labels sit in two columns
// (8 items per page); longer labels use one column (4 items per page) so no
// label is cut off.
function menuColumnsFor(items) {
    return items.every((item) => String(item.label || '').length <= MENU_TWO_COL_LABEL_CHARS) ? 2 : 1;
}

function paginate(items, max = MENU_LINE_CHARS) {
    if (!Array.isArray(items) || !items.length) return [[]];
    const columns = menuColumnsFor(items);
    const perPage = MENU_ROWS * columns;
    const pages = [];
    for (let i = 0; i < items.length; i += perPage) {
        pages.push(items.slice(i, i + perPage));
    }
    return pages;
}

