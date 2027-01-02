const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

const BASE_VALUES = { HEX: 16, BIN: 2, OCT: 8, DEC: 10 };
const BASE_PREFIX_INFO = {
    d: { base: 10, valid: /^[0-9]+$/ },
    h: { base: 16, valid: /^[0-9A-Fa-f]+$/ },
    b: { base: 2, valid: /^[01]+$/ },
    o: { base: 8, valid: /^[0-7]+$/ },
};
const BASE_DIGIT_PATTERNS = {
    HEX: /\b[0-9A-F]+\b/gi,
    BIN: /\b[01]+\b/gi,
    OCT: /\b[0-7]+\b/gi,
    DEC: /\b[0-9]+\b/gi,
};

// Repeated base conversions compile the same small expression. Cache a limited
// set so history recalls and repeated keypad work do not rebuild the function.
const BASE_FUNCTION_CACHE = new Map();
const BASE_FUNCTION_CACHE_LIMIT = 50;

function compileBaseExpression(expr) {
    const cached = BASE_FUNCTION_CACHE.get(expr);
    if (cached) return cached;
    const compiled = Function('neg', 'xnor', 'Not', 'Neg', '"use strict"; return (' + expr + ');');
    if (BASE_FUNCTION_CACHE.size >= BASE_FUNCTION_CACHE_LIMIT) BASE_FUNCTION_CACHE.clear();
    BASE_FUNCTION_CACHE.set(expr, compiled);
    return compiled;
}

function handleBaseEvaluate() {
    if (!state.expression.trim()) return;
    let expr = state.expression;

    const base = BASE_VALUES[state.base] || 10;

    // A base prefix must use only digits valid for that base.
    for (const match of expr.matchAll(/\b([dhbo])([0-9A-Za-z]+)\b/g)) {
        const info = BASE_PREFIX_INFO[match[1]];
        if (!info || !info.valid.test(match[2])) {
            showError('Syntax');
            return;
        }
    }

    // Convert current-base literals to decimal first.
    const digitPattern = BASE_DIGIT_PATTERNS[state.base] || BASE_DIGIT_PATTERNS.DEC;
    digitPattern.lastIndex = 0;
    expr = expr.replace(digitPattern, (m) => {
        const val = parseInt(m, base);
        return Number.isFinite(val) ? String(val) : '0';
    });

    // Base prefixes override the current base for a single literal.
    expr = expr.replace(/\b([dhbo])([0-9A-Za-z]+)\b/g, (m, prefix, digits) => {
        const info = BASE_PREFIX_INFO[prefix];
        return String(parseInt(digits, info.base));
    });

    // Bitwise operators.
    expr = expr.replace(/\bxnor\(/gi, 'xnor(');
    expr = expr.replace(/\bnot\(/gi, 'Not(');
    expr = expr.replace(/\bneg\(/gi, 'Neg(');
    expr = expr.replace(/\band\b/gi, '&');
    expr = expr.replace(/\bor\b/gi, '|');
    expr = expr.replace(/\bxor\b/gi, '^');
    expr = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');

    const neg = (x) => (-(x >>> 0) | 0);
    const xnor = (a, b) => (~(a ^ b)) | 0;
    const Not = (x) => (~x) | 0;
    const Neg = (x) => (-(x >>> 0) | 0);

    let result;
    try {
        result = compileBaseExpression(expr)(neg, xnor, Not, Neg);
    } catch (_) {
        result = NaN;
    }

    if (!Number.isFinite(result)) {
        showError('Math');
        return;
    }

    // An integer result must fit in the signed 32-bit range.
    if (result < INT32_MIN || result > INT32_MAX) {
        showError('Math');
        return;
    }

    result = result | 0;

    const text = formatBaseResult(result);
    commitPreAnswer();
    state.answer = result;
    state.answerText = null;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function formatBaseResult(value) {
    const v = value | 0;
    const u = v >>> 0;
    if (state.base === 'HEX') return u.toString(16).toUpperCase();
    if (state.base === 'BIN') return u.toString(2);
    if (state.base === 'OCT') return u.toString(8);
    return String(v);
}

function handleEqnEvaluate() {
    const raw = state.expression.trim();
    if (!raw) return;
    let left = raw, right = '0';
    if (raw.includes('=')) {
        const parts = raw.split('=');
        left = parts[0]; right = parts.slice(1).join('=');
    }
    const f = (x) => {
        const a = evalWithX(left, x);
        const b = evalWithX(right, x);
        return a - b;
    };
    const roots = [];
    const seen = new Set();
    const addRoot = (r) => {
        if (!Number.isFinite(r)) return;
        const key = r.toFixed(6);
        if (seen.has(key)) return;
        seen.add(key);
        roots.push(r);
    };
    // Scan for sign changes.
    const step = 0.1;
    let prevX = -100;
    let prevY = f(prevX);
    for (let x = -100 + step; x <= 100; x += step) {
        const y = f(x);
        if (!Number.isFinite(y) || !Number.isFinite(prevY)) { prevX = x; prevY = y; continue; }
        if (y === 0) addRoot(x);
        if (prevY === 0) { /* handled */ }
        if (prevY * y < 0) {
            // Bisection.
            let lo = prevX, hi = x;
            for (let i = 0; i < 60; i++) {
                const mid = (lo + hi) / 2;
                const ym = f(mid);
                if (!Number.isFinite(ym)) break;
                if (prevY * ym <= 0) { hi = mid; }
                else { lo = mid; prevY = ym; }
            }
            addRoot((lo + hi) / 2);
        }
        prevX = x; prevY = y;
    }
    if (roots.length === 0) {
        updateDisplay('No solution found', true);
        state.justEvaluated = true;
        return;
    }
    const text = roots.map((r) => `x=${formatResult(r)}`).join(', ');
    commitPreAnswer();
    state.answer = roots[0];
    state.answerText = text;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${raw}\n= ${text}`);
}


function renderTableEditor() {
    const te = state.tableEditor;
    if (!te) return;
    const rows = te.fields.map((field, i) => ({
        cells: [
            { text: field.label },
            { text: field.input, selected: i === te.index },
        ],
    }));
    renderDataScreen({
        columns: ['Field', 'Value'],
        rows,
        rowNumbers: false,
        tabs: [],
        title: 'Table',
        badge: '',
        prompt: `<span class="prompt-var">${escapeDisplayText(te.fields[te.index].label)}</span> = ${escapeDisplayText(te.fields[te.index].input)}`,
    });
}

function openTableEditor() {
    const raw = state.expression.trim();
    if (!raw) {
        showSetting('TABLE: enter f(x)');
        return;
    }
    state.tableEditor = {
        expression: raw,
        fields: [
            { label: 'Start', input: '0', numeric: true },
            { label: 'End', input: '10', numeric: true },
            { label: 'Step', input: '1', numeric: true },
            { label: 'g(x)', input: '', numeric: false },
        ],
        index: 0,
    };
    state.menu = null;
    state.statEditor = false;
    state.gridEditor = null;
    state.distPending = null;
    state.shift = false;
    state.alpha = false;
    updateIndicators();
    renderTableEditor();
}

function closeTableEditor() {
    state.tableEditor = null;
    hideDataScreen();
    state.justEvaluated = false;
    updateDisplay();
}

function finishTableEditor() {
    const te = state.tableEditor;
    if (!te) return;
    const raw = te.expression;
    const startStr = te.fields[0].input.trim() || '0';
    const endStr = te.fields[1].input.trim() || '0';
    const stepStr = te.fields[2].input.trim() || '1';
    const gStr = te.fields[3].input.trim();
    const start = Number(startStr);
    const end = Number(endStr);
    const step = Number(stepStr);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step === 0) {
        showSetting('Math ERROR');
        state.tableEditor = null;
        hideDataScreen();
        updateDisplay();
        return;
    }
    const second = gStr;
    if (second) {
        try { evalWithX(second, start); } catch (_) { showSetting('Syntax ERROR'); return; }
    }
    const grid = [second ? ['X', 'f(X)', 'g(X)'] : ['X', 'f(X)']];
    const dir = step > 0 ? 1 : -1;
    for (let x = start; dir > 0 ? x <= end + 1e-9 : x >= end - 1e-9; x += step) {
        const y = evalWithX(raw, x);
        const row = [formatResult(x), Number.isFinite(y) ? formatResult(y) : 'Math ERROR'];
        if (second) {
            let y2 = NaN;
            try { y2 = evalWithX(second, x); } catch (_) { y2 = NaN; }
            row.push(Number.isFinite(y2) ? formatResult(y2) : 'Math ERROR');
        }
        grid.push(row);
        if (grid.length > 51) {
            grid.push(second ? ['...', '...', '...'] : ['...', '...']);
            break;
        }
    }
    if (grid.length === 1) grid.push(second ? [0, 0, 0] : [0, 0]);
    state.tableEditor = null;
    state.answerText = raw;
    state.lastResultText = raw;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    renderTableResult(raw, grid);
}

function handleTableEditorButton(action, value) {
    const te = state.tableEditor;
    if (!te) return;
    const field = te.fields[te.index];

    if (action === 'ac') {
        closeTableEditor();
        return;
    }
    if (action === 'mode') {
        closeTableEditor();
        if (state.shift) openSetupMenu(); else openModeMenu();
        return;
    }
    if (action === 'apps') {
        closeTableEditor();
        openAppsMenu();
        return;
    }
    if (action === 'shift') {
        state.shift = !state.shift;
        state.alpha = false;
        updateIndicators();
        renderTableEditor();
        return;
    }
    if (action === 'alpha') {
        state.alpha = !state.alpha;
        state.shift = false;
        updateIndicators();
        renderTableEditor();
        return;
    }
    if (action === 'replay-up') {
        te.index = Math.max(0, te.index - 1);
        renderTableEditor();
        return;
    }
    if (action === 'replay-down') {
        te.index = Math.min(te.fields.length - 1, te.index + 1);
        renderTableEditor();
        return;
    }
    if (action === 'del') {
        field.input = field.input.slice(0, -1);
        renderTableEditor();
        return;
    }
    if (action === 'sub' || action === 'negate') {
        if (field.numeric) {
            field.input = field.input.startsWith('-') ? field.input.slice(1) : '-' + field.input;
        } else {
            field.input += '-';
        }
        renderTableEditor();
        return;
    }
    if (value !== undefined && /^[0-9.]$/.test(value)) {
        if (field.numeric && value === '.' && field.input.includes('.')) return;
        field.input += value;
        renderTableEditor();
        return;
    }
    if (action === 'equals') {
        if (te.index < te.fields.length - 1) {
            te.index++;
            renderTableEditor();
            return;
        }
        finishTableEditor();
        return;
    }
    // Allow expression keys in the g(x) field.
    if (!field.numeric && actionHandlers[action]) {
        state.menu = null;
        actionHandlers[action]();
        renderTableEditor();
        return;
    }
}

function handleTableEvaluate() {
    openTableEditor();
}

// Split the text inside the outer brackets of ∫( ... ) or d/dx( ... ).
// An empty slot returns null here; a stray bracket fails later as a Syntax ERROR.
function wrappedCalculusArgs(expression, head) {
    if (!expression.startsWith(head + '(') || !expression.endsWith(')')) return null;
    const inner = expression.slice(head.length + 1, -1);
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (ch === ',' && depth === 0) {
            parts.push(inner.slice(start, i).trim());
            start = i + 1;
        }
    }
    parts.push(inner.slice(start).trim());
    return parts.every(Boolean) ? parts : null;
}

function saveCalculusAnswer(result) {
    const text = formatResult(result);
    commitPreAnswer();
    state.answer = result;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

// Composite Simpson rule with a fixed step count. 1000 steps keep the
// polynomial and trig answers clean to the 12 digits the display shows.
function integrateSimpson(f, a, b) {
    const n = 1000;
    const h = (b - a) / n;
    const fa = evalWithX(f, a);
    const fb = evalWithX(f, b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) return NaN;
    let sum = fa + fb;
    for (let i = 1; i < n; i++) {
        const y = evalWithX(f, a + i * h);
        if (!Number.isFinite(y)) return NaN;
        sum += (i % 2 === 0 ? 2 : 4) * y;
    }
    return (h / 3) * sum;
}

function handleIntegral() {
    const args = wrappedCalculusArgs(state.expression, '∫');
    if (!args || args.length !== 3) { showError('Syntax'); return; }
    const [f, lowerText, upperText] = args;
    if (!isValidWithX(f)) { showError('Syntax'); return; }
    let a, b;
    try {
        a = evaluateSafe(lowerText);
        b = evaluateSafe(upperText);
    } catch (_) {
        showError('Syntax');
        return;
    }
    if (!Number.isFinite(a) || !Number.isFinite(b)) { showError('Math'); return; }
    const result = integrateSimpson(f, a, b);
    if (!Number.isFinite(result)) { showError('Math'); return; }
    saveCalculusAnswer(result);
}

// Five-point central difference. The step grows with |a| to keep enough digits.
function derivativeAt(f, a) {
    const h = 1e-3 * Math.max(1, Math.abs(a));
    const m2 = evalWithX(f, a - 2 * h);
    const m1 = evalWithX(f, a - h);
    const p1 = evalWithX(f, a + h);
    const p2 = evalWithX(f, a + 2 * h);
    if (![m2, m1, p1, p2].every(Number.isFinite)) return NaN;
    return (-p2 + 8 * p1 - 8 * m1 + m2) / (12 * h);
}

function handleDerivative() {
    const args = wrappedCalculusArgs(state.expression, 'd/dx');
    if (!args || args.length !== 2) { showError('Syntax'); return; }
    const [f, pointText] = args;
    if (!isValidWithX(f)) { showError('Syntax'); return; }
    let a;
    try {
        a = evaluateSafe(pointText);
    } catch (_) {
        showError('Syntax');
        return;
    }
    if (!Number.isFinite(a)) { showError('Math'); return; }
    let result = derivativeAt(f, a);
    if (!Number.isFinite(result)) { showError('Math'); return; }
    // Drop round-off noise around zero (for example cos(90°) * π/180).
    if (Math.abs(result) <= 1e-12 * Math.max(1, Math.abs(a))) result = 0;
    saveCalculusAnswer(result);
}

function handleSummation() {
    const match = state.expression.match(/^Σ\((.*)\)$/);
    if (!match) { showError('Syntax'); return; }
    const args = splitTopLevelCommas(match[1]);
    if (args.length !== 3) { showError('Syntax'); return; }
    const f = args[0];
    const start = Math.trunc(evaluateSafe(args[1]));
    const end = Math.trunc(evaluateSafe(args[2]));
    if (!Number.isFinite(start) || !Number.isFinite(end)) { showError('Math'); return; }
    let sum = 0;
    for (let i = start; i <= end; i++) sum += evalWithX(f, i);
    const text = formatResult(sum);
    commitPreAnswer();
    state.answer = sum; state.answerText = null; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function handleProduct() {
    const match = state.expression.match(/^∏\((.*)\)$/);
    if (!match) { showError('Syntax'); return; }
    const args = splitTopLevelCommas(match[1]);
    if (args.length !== 3) { showError('Syntax'); return; }
    const f = args[0];
    const start = Math.trunc(evaluateSafe(args[1]));
    const end = Math.trunc(evaluateSafe(args[2]));
    if (!Number.isFinite(start) || !Number.isFinite(end)) { showError('Math'); return; }
    let prod = 1;
    for (let i = start; i <= end; i++) prod *= evalWithX(f, i);
    const text = formatResult(prod);
    commitPreAnswer();
    state.answer = prod; state.answerText = null; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function handleQuotRem() {
    const source = state.expression.trim();
    const canonical = source.match(/^Q(?:\.\.\.|…|\.\.)r\s*\(([\s\S]*)\)$/);
    if (!canonical && !state.expression.includes('÷R')) return false;

    let a, b;
    if (canonical) {
        const args = splitTopLevelCommas(canonical[1]);
        if (args.length !== 2) { showError('Syntax'); return true; }
        try {
            a = evaluateSafe(args[0]);
            b = evaluateSafe(args[1]);
        } catch (_) {
            showError('Syntax');
            return true;
        }
        if (!Number.isFinite(a) || !Number.isFinite(b)) { showError('Math'); return true; }
        if (!Number.isInteger(a) || !Number.isInteger(b) || b === 0) { showError('Math'); return true; }
    } else {
        const parts = state.expression.split('÷R');
        if (parts.length !== 2) return false;
        a = evaluateSafe(parts[0]);
        b = evaluateSafe(parts[1]);
        if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) { showError('Math'); return true; }
    }
    const q = Math.trunc(a / b);
    const r = a - q * b;
    state.variables.C = q;
    state.variables.D = r;
    const text = `Q=${q}, r=${formatResult(r)}`;
    commitPreAnswer();
    state.answer = q; state.answerText = text; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
    return true;
}

function handleSolve() {
    const raw = state.expression.trim();
    if (!raw) { showSetting('Solve: enter an equation'); return; }

    const parts = splitTopLevelCommas(raw);
    const equation = String(parts[0] || '').trim();
    if (!equation) { showSetting('Solve: enter an equation'); return; }

    const variableNames = Object.keys(state.variables).filter((name) => /^[A-Za-z]$/.test(name));
    const variablesInEquation = [];
    for (const ch of equation) {
        if (variableNames.includes(ch) && !variablesInEquation.includes(ch)) variablesInEquation.push(ch);
    }

    let solveVariable = null;
    let guessText = null;
    if (parts.length >= 2) {
        const second = String(parts[1] || '').trim();
        if (variableNames.includes(second)) {
            solveVariable = second;
            if (parts.length >= 3) guessText = String(parts[2] || '').trim();
        } else {
            guessText = second;
            if (parts.length >= 3 && variableNames.includes(String(parts[2] || '').trim())) {
                solveVariable = String(parts[2] || '').trim();
                guessText = parts.length >= 4 ? String(parts[3] || '').trim() : guessText;
            }
        }
    }

    if (!solveVariable) {
        if (variablesInEquation.includes('X')) solveVariable = 'X';
        else if (variablesInEquation.length) solveVariable = variablesInEquation[0];
    }
    if (!solveVariable) { showSetting('Solve: use a variable'); return; }
    if (!variablesInEquation.includes(solveVariable)) { showSetting('Solve: variable not in equation'); return; }

    const sides = equation.split('=');
    const expr = sides.length === 2 ? `(${sides[0]})-(${sides[1]})` : equation;

    let x = state.variables[solveVariable];
    if (!Number.isFinite(x) || x === 0) x = 1;
    if (guessText) {
        const guessValue = evaluateSafe(guessText);
        if (Number.isFinite(guessValue)) x = guessValue;
    }

    let done = false;
    for (let i = 0; i < 100; i++) {
        const f = evalWithVariable(expr, solveVariable, x);
        if (!Number.isFinite(f)) break;
        if (Math.abs(f) < 1e-12) { done = true; break; }
        const h = 1e-6 * Math.max(1, Math.abs(x));
        const d = (evalWithVariable(expr, solveVariable, x + h) - evalWithVariable(expr, solveVariable, x - h)) / (2 * h);
        if (!Number.isFinite(d) || Math.abs(d) < 1e-12) break;
        const next = x - f / d;
        if (!Number.isFinite(next)) break;
        if (Math.abs(next - x) < 1e-12) { x = next; done = true; break; }
        x = next;
    }

    const f = evalWithVariable(expr, solveVariable, x);
    if (!done || !Number.isFinite(f) || Math.abs(f) > 1e-6) {
        showSetting('Solve: no solution');
        return;
    }

    const text = formatResult(x);
    commitPreAnswer();
    state.expression = text;
    state.lastResultText = text;
    state.answer = x;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${raw}\n${solveVariable}= ${text}`);
}

function startCalc() {
    const expr = state.expression.trim();
    if (!expr) { showSetting('CALC: enter expression'); return; }

    const variables = [...new Set(expr.match(/[A-FLXY](?![\w(])/g) || [])];
    if (!variables.length) { evaluate(); return; }

    state.calcPending = { variables, index: 0, values: {} };
    state.calcInput = '';
    updateDisplay(`CALC ${variables[0]}?`, true);
}

function handleCalcInput(action, value) {
    const pending = state.calcPending;
    if (!pending) return;
    const name = pending.variables[pending.index];
    const show = () => updateDisplay(`CALC ${name}? ${state.calcInput}`, true);

    if (action === 'ac') {
        state.calcPending = null;
        state.calcInput = '';
        updateDisplay();
        return;
    }

    if (action === 'mode') {
        state.calcPending = null;
        state.calcInput = '';
        if (state.shift) openSetupMenu(); else openModeMenu();
        return;
    }

    if (action === 'apps') {
        state.calcPending = null;
        state.calcInput = '';
        openAppsMenu();
        return;
    }

    if (action === 'del') {
        state.calcInput = state.calcInput.slice(0, -1);
        show();
        return;
    }

    if (action === 'sub') {
        state.calcInput = state.calcInput.startsWith('-')
            ? state.calcInput.slice(1)
            : '-' + state.calcInput;
        show();
        return;
    }

    if (value !== undefined && /^[0-9.]$/.test(value)) {
        if (value === '.' && state.calcInput.includes('.')) return;
        state.calcInput += value;
        show();
        return;
    }

    if (action !== 'equals') return;

    const number = Number(state.calcInput);
    if (state.calcInput === '' || !Number.isFinite(number)) {
        updateDisplay(`CALC ${name}? value?`, true);
        return;
    }

    pending.values[name] = number;
    pending.index++;
    state.calcInput = '';

    if (pending.index < pending.variables.length) {
        updateDisplay(`CALC ${pending.variables[pending.index]}?`, true);
        return;
    }

    const expr = state.expression;
    state.calcPending = null;
    for (const [key, val] of Object.entries(pending.values)) state.variables[key] = val;
    saveWorkState();
    state.expression = expr;
    evaluate();
}

function evaluateStatements(statements) {
    const request = ++state.mathRequest;
    const angle = state.angle;
    const original = state.expression;
    let chain = Promise.resolve({ value: state.answer, text: '', grid: null });

    for (const part of statements) {
        chain = chain.then((previous) => {
            if (MathEngine.needsMathJs(part)) {
                const scope = Object.assign({}, state.variables, { ans: previous.value, preans: state.preAnswer, mem: state.memory });
                return MathEngine.evaluate(part, { angle, scope }).then((result) => ({
                    value: result.value,
                    text: result.text,
                    grid: result.grid,
                }));
            }
            const value = evaluateSafe(part);
            if (!Number.isFinite(value)) throw new Error('Math');
            return { value, text: formatResult(value), grid: null };
        });
    }

    chain.then((last) => {
        if (request !== state.mathRequest) return;
        const value = last.value;
        const isComplex = value && typeof value === 'object' &&
            Object.prototype.hasOwnProperty.call(value, 're') &&
            Object.prototype.hasOwnProperty.call(value, 'im');

        if (isComplex) {
            if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) throw new Error('Math');
            const format = state.complexOutputOverride || state.complexFormat;
            const text = format === 'polar' ? formatComplexPolar(value) : formatComplexRect(value);
            last.text = text;
            commitPreAnswer();
            state.answer = value.re;
            state.answerText = text;
            state.answerComplex = { re: value.re, im: value.im };
            state.answerMatrix = null;
            state.lastResultText = text;
        } else if (last.grid) {
            commitPreAnswer();
            state.answerText = last.text;
            state.answerMatrix = last.grid;
            state.answerComplex = null;
            state.lastResultText = last.text;
        } else if (typeof value === 'number' && Number.isFinite(value)) {
            commitPreAnswer();
            state.answer = value;
            state.answerText = null;
            state.answerComplex = null;
            state.answerMatrix = null;
            state.lastResultText = formatResult(value);
        } else {
            commitPreAnswer();
            state.answerText = last.text;
            state.answerComplex = null;
            state.answerMatrix = null;
            state.lastResultText = last.text;
        }

        state.justEvaluated = true;
        state.cursor = original.length;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${original}\n= ${last.text}`, false, gridToLatex(last.grid), last.grid ? last.grid.length : 0);
    }).catch((error) => {
        if (request !== state.mathRequest) return;
        showError(error && error.message === 'Syntax' ? 'Syntax' : 'Math');
    });
}

function evaluate() {
    if (!state.expression.trim()) return;
    state.selectionAnchor = null;

    const statements = splitTopLevelStatements(state.expression);
    if (statements.length > 1) {
        if (typeof MathEngine !== 'undefined' && statements.some((part) => MathEngine.needsMathJs(part))) {
            evaluateStatements(statements);
            return;
        }
        let value = NaN;
        try {
            for (const part of statements) {
                value = evaluateSafe(part);
                if (!Number.isFinite(value)) {
                    showError('Math');
                    return;
                }
            }
        } catch (_) {
            showError('Syntax');
            return;
        }
        const text = formatResult(value);
        commitPreAnswer();
        state.answer = value;
        state.answerText = null;
        state.lastResultText = text;
        state.justEvaluated = true;
        state.cursor = state.expression.length;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${state.expression}\n= ${text}`);
        return;
    }

    if (state.mode === 'MATX') { handleMatrixEvaluate(); return; }
    if (state.mode === 'VCTR') { handleVectorEvaluate(); return; }
    if (state.mode === 'BASE') { handleBaseEvaluate(); return; }
    if (state.mode === 'EQN') { handleEqnEvaluate(); return; }
    if (state.mode === 'TABLE') { openTableEditor(); return; }

    if (/∫/.test(state.expression)) { handleIntegral(); return; }
    if (/d\/dx/.test(state.expression)) { handleDerivative(); return; }
    if (/Σ/.test(state.expression)) { handleSummation(); return; }
    if (/∏/.test(state.expression)) { handleProduct(); return; }
    if (/Q(?:\.\.\.|…|\.\.)r\s*\(/.test(state.expression) || state.expression.includes('÷R')) {
        if (handleQuotRem()) return;
    }

    if (state.mode === 'COMP' && /(?:[=≠<>≤≥]|<=|>=|!=)/.test(state.expression)) {
        if (handleVerify()) return;
    }

    state.complexOutputOverride = /▶r∠θ/.test(state.expression)
        ? 'polar'
        : (/▶a\+bi/.test(state.expression) ? 'rect' : null);

    state.mathRequest++;

    // A complex or matrix answer answers the Ans token too, so Ans never falls
    // back to the older real number. The text already contains "i", so the
    // expression goes to math.js.
    const hasPreAnsText = state.preAnswerText && /PreAns/.test(state.expression);
    const hasAnsText = state.answerText && /\bAns\b/.test(state.expression.replace(/PreAns/g, ''));
    if (hasPreAnsText || hasAnsText) {
        let substituted = state.expression.replace(/PreAns/g, '\u0002');
        if (hasAnsText) substituted = substituted.replace(/Ans/g, `(${state.answerText})`);
        substituted = substituted.replace(/\u0002/g, hasPreAnsText ? `(${state.preAnswerText})` : 'PreAns');
        evaluateWithMathJs(substituted);
        return;
    }

    // Complex numbers, matrices and the math.js-only functions go to the
    // optional engine. Everything else stays on the built-in parser.
    if (typeof MathEngine !== 'undefined' && MathEngine.needsMathJs(state.expression)) {
        evaluateWithMathJs(state.expression);
        return;
    }

    try {
        const result = evaluateSafe(state.expression);

        // A real-only parser cannot answer √ of a negative number or asin(2).
        // math.js can, so it gets those instead of a Math ERROR.
        if (Number.isNaN(result)) {
            evaluateWithMathJs(state.expression);
            return;
        }

        const formatted = (state.engSymbol && typeof engineeringSymbolNotation === 'function' && result !== 0 && (Math.abs(result) >= 1000 || Math.abs(result) < 1))
            ? engineeringSymbolNotation(result).text
            : formatResult(result);

        if (formatted === 'Error') {
            showError('Math');
            return;
        }

        commitPreAnswer();
        state.answer = result;
        state.answerText = null;
        state.answerComplex = null;
        state.answerMatrix = null;
        state.lastResultText = formatted;
        state.justEvaluated = true;
        state.cursor = state.expression.length;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${state.expression}\n= ${formatted}`);
    } catch (_) {
        showError('Syntax');
    }
}

// Canon F-789SGA VERIFY: checks equality/inequality (=, ≠, <, >, ≤, ≥) -> TRUE / FALSE.
function handleVerify() {
    const raw = state.expression.trim();
    const match = raw.match(/^([\s\S]+?)\s*(<=|>=|!=|[=≠<>≤≥])\s*([\s\S]+)$/);
    if (!match) return false;
    const leftExpr = match[1].trim();
    const op = match[2] === '<=' ? '≤' : match[2] === '>=' ? '≥' : match[2] === '!=' ? '≠' : match[2];
    const rightExpr = match[3].trim();
    if (!leftExpr || !rightExpr || /(?:[=≠<>≤≥]|<=|>=|!=)/.test(rightExpr)) {
        showError('Syntax');
        return true;
    }

    let left, right;
    try {
        left = evaluateSafe(leftExpr);
        right = evaluateSafe(rightExpr);
    } catch (_) {
        showError('Syntax');
        return true;
    }
    if (!Number.isFinite(left) || !Number.isFinite(right)) {
        showError('Math');
        return true;
    }

    const tol = 1e-10 * Math.max(1, Math.abs(left), Math.abs(right));
    let ok = false;
    if (op === '=') ok = Math.abs(left - right) <= tol;
    else if (op === '≠') ok = Math.abs(left - right) > tol;
    else if (op === '<') ok = left < right - tol;
    else if (op === '>') ok = left > right + tol;
    else if (op === '≤') ok = left <= right + tol;
    else if (op === '≥') ok = left >= right - tol;

    const text = ok ? 'TRUE' : 'FALSE';
    commitPreAnswer();
    state.answer = ok ? 1 : 0;
    state.answerText = text;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${raw}\n= ${text}`);
    return true;
}

// Hand one expression to math.js and put its text on the display.
// A newer key press cancels an older pending answer (state.mathRequest).
function evaluateWithMathJs(source) {
    const request = ++state.mathRequest;
    const angle = state.angle;
    const scope = Object.assign({}, state.variables, { ans: state.answer, preans: state.preAnswer, mem: state.memory });

    MathEngine.evaluate(source, { angle, scope })
        .then((result) => {
            if (request !== state.mathRequest) return;

            const value = result.value;

            if (typeof value === 'number' && Number.isNaN(value)) {
                showError('Math', source);
                return;
            }

            // Complex results get a clean rectangular or polar format.
            const isComplex = value && typeof value === 'object' &&
                Object.prototype.hasOwnProperty.call(value, 're') &&
                Object.prototype.hasOwnProperty.call(value, 'im');

            if (isComplex) {
                if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
                    showError('Math', source);
                    return;
                }

                // Unsupported complex functions: sin, cos, tan, log, ln on complex.
                if (/\b(sin|cos|tan|asin|acos|atan|log|ln|sqrt|cbrt)\s*\(/.test(source) &&
                    (value.im !== 0)) {
                    // Allow sqrt of a negative real (returns pure imaginary) but reject others.
                    const onlySqrtOfNegativeReal = /^\s*sqrt\s*\(\s*-/.test(source) && value.re === 0;
                    if (!onlySqrtOfNegativeReal && !/^\s*sqrt\s*\(/.test(source)) {
                        showError('Math', source);
                        return;
                    }
                }

                const format = state.complexOutputOverride || state.complexFormat;
                const text = format === 'polar'
                    ? formatComplexPolar(value)
                    : formatComplexRect(value);

                commitPreAnswer();
                state.answer = value.re; // keep a real for Ans fallback
                state.answerText = text;
                state.answerComplex = { re: value.re, im: value.im };
                state.answerMatrix = null;
                state.lastResultText = text;
                state.complexOutputOverride = null;

                state.justEvaluated = true;
                state.cursor = state.expression.length;
                state.engExponent = null;
                saveWorkState();
                updateDisplay(`${source}\n= ${text}`);
                return;
            }

            const numeric = typeof value === 'number' && Number.isFinite(value);

            if (numeric) {
                commitPreAnswer();
                state.answer = value;
                state.answerText = null;
                state.answerComplex = null;
                state.answerMatrix = null;
                state.lastResultText = formatResult(value);
            } else {
                // Matrix: keep its text, so Ans can give it back.
                commitPreAnswer();
                state.answerText = result.text;
                state.answerMatrix = result.grid || null;
                state.answerComplex = null;
                state.lastResultText = result.text;
            }

            state.justEvaluated = true;
            state.cursor = state.expression.length;
            state.engExponent = null;
            saveWorkState();
            updateDisplay(`${source}\n= ${result.text}`, false, gridToLatex(result.grid), result.grid ? result.grid.length : 0);
        })
        .catch(() => {
            if (request !== state.mathRequest) return;
            showError('Math', source);
        });
}

