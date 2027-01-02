// ========== CE HUB - Cess-01 CALCULATOR ENGINE ==========

const el = (id) => document.getElementById(id);

const displayExpr = el('display-expr');
const displayResult = el('display-result');
const casioText = el('casiotext');
const dataScreenEl = el('data-screen');
const themeToggle = el('theme-toggle');

// The shift and alpha keys change on almost every key press. Keep their
// elements once instead of searching the keypad on every indicator update.
const modifierButtons = Array.from(document.querySelectorAll('.button3'));
const shiftButton = modifierButtons.find((btn) => btn.dataset.action === 'shift') || null;
const alphaButton = modifierButtons.find((btn) => btn.dataset.action === 'alpha') || null;
const DEDICATED_MODE_INDICATORS = new Set(['CPLX', 'STAT', 'BASE', 'EQN', 'TABLE', 'MATX', 'VCTR', 'DIST']);

const indicators = {
    shift: el('shift-indicator'),
    alpha: el('alpha-indicator'),
    hyp: el('hyp-indicator'),
    deg: el('deg-indicator'),
    rad: el('rad-indicator'),
    gra: el('gra-indicator'),
    mem: el('m-indicator'),
    mode: el('mode-indicator'),
    cmplx: el('cmplx-indicator'),
    stat: el('stat-indicator'),
    base: el('base-indicator'),
    eqn: el('eqn-indicator'),
    table: el('table-indicator'),
    matx: el('matx-indicator'),
    vctr: el('vctr-indicator'),
    dist: el('dist-indicator'),
};

const state = {
    expression: '',
    lastResultText: '',
    justEvaluated: false,
    undoStack: [],
    redoStack: [],
    answer: 0,
    // Text of a complex or matrix answer. Null when the answer is a real number.
    answerText: null,
    answerComplex: null,
    answerMatrix: null,
    preAnswer: 0,
    preAnswerText: null,
    blockIndex: null,
    blockStmtIndex: null,
    memory: 0,
    shift: false,
    alpha: false,
    hyp: false,
    angle: 'DEG',
    numberFormat: 'NORM',
    normMode: 2,
    fixDigits: 3,
    sciDigits: 4,
    engSymbol: false,
    pinnedItems: ['convt', 'cvalue', 'ineq', 'verify'],
    history: [],
    historyIndex: -1,
    cursor: 0,
    selectionAnchor: null,
    menu: null,
    engExponent: null,
    storePending: false,
    recallPending: false,
    calcPending: null,
    calcInput: '',
    variables: { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0, '9': 0, A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, L: 0, X: 0, Y: 0 },
    insertMode: true,
    off: false,
    mathRequest: 0,
    mode: 'COMP',
    base: 'DEC',
    complexFormat: 'rect',
    statType: '1-VAR',
    statFreq: false,
    statData: [],
    statRow: 0,
    statCol: 0,
    statEditing: false,
    statTail: '',
    statEditor: false,
    matrices: { A: null, B: null, C: null, D: null },
    matrixAns: null,
    vectors: { A: null, B: null, C: null, D: null },
    vectorAns: null,
    gridEditor: null,
    distPending: null,
    tableEditor: null,
};

function commitPreAnswer() {
    if (state.justEvaluated || state.lastResultText !== '' || state.answer !== 0 || state.answerText !== null) {
        state.preAnswer = Number.isFinite(state.answer) ? state.answer : 0;
        state.preAnswerText = state.answerText || null;
    }
    state.blockIndex = null;
    state.blockStmtIndex = null;
}

// === THEME ===
function setTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    try { localStorage.setItem('calculator-theme', themeName); } catch (_) {}
}

function initTheme() {
    let saved = 'midnight';
    try { saved = localStorage.getItem('calculator-theme') || 'midnight'; } catch (_) {}
    setTheme(saved);
}

themeToggle?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    setTheme(current === 'midnight' ? 'classic' : 'midnight');
});

initTheme();

if (casioText) {
    setTimeout(() => {
        casioText.classList.add('hidden');
        const dataVisible = dataScreenEl && !dataScreenEl.hidden;
        if (!state.statEditor && !state.gridEditor && !dataVisible) updateDisplay();
    }, 2500);
}

function updateIndicators() {
    indicators.shift?.classList.toggle('active', state.shift);
    indicators.alpha?.classList.toggle('active', state.alpha);
    indicators.hyp?.classList.toggle('active', state.hyp);
    indicators.deg?.classList.toggle('active', state.angle === 'DEG');
    indicators.rad?.classList.toggle('active', state.angle === 'RAD');
    indicators.gra?.classList.toggle('active', state.angle === 'GRA');
    indicators.mem?.classList.toggle('active', state.memory !== 0);
    if (indicators.mode) {
        const dedicated = DEDICATED_MODE_INDICATORS.has(state.mode);
        indicators.mode.hidden = dedicated;
        indicators.mode.textContent = dedicated ? '' : state.mode;
    }
    indicators.cmplx?.classList.toggle('active', state.mode === 'CPLX');
    indicators.stat?.classList.toggle('active', state.mode === 'STAT');
    indicators.eqn?.classList.toggle('active', state.mode === 'EQN');
    indicators.table?.classList.toggle('active', state.mode === 'TABLE');
    indicators.matx?.classList.toggle('active', state.mode === 'MATX');
    indicators.vctr?.classList.toggle('active', state.mode === 'VCTR');
    indicators.dist?.classList.toggle('active', state.mode === 'DIST');
    if (indicators.base) {
        indicators.base.textContent = state.base || 'DEC';
        indicators.base.hidden = state.mode !== 'BASE';
        indicators.base.classList.toggle('active', state.mode === 'BASE');
    }

    if (shiftButton) {
        shiftButton.classList.toggle('active-shift', state.shift);
        shiftButton.setAttribute('aria-pressed', String(state.shift));
    }
    if (alphaButton) {
        alphaButton.classList.toggle('active-alpha', state.alpha);
        alphaButton.setAttribute('aria-pressed', String(state.alpha));
    }
}

function resetModifiers(keepIndicators = false) {
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    if (!keepIndicators) updateIndicators();
}

// === DISPLAY (KaTeX) ===
// The expression sits on the upper line, an answer or result on the lower one.
