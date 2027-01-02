// COMP and CPLX shared keypad operations: display exchange, fractions,
// variables, and secondary key functions.

function toggleDisplayExchange() {
    const target = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
    if (!target) return;

    if (/[π√]/.test(target) || target.includes('/')) {
        let value = getActiveNumericTarget();
        if (!Number.isFinite(value) && Number.isFinite(state.answer)) value = state.answer;
        if (!Number.isFinite(value)) return;
        const text = formatResult(value);
        state.expression = text;
        state.lastResultText = text;
        state.answer = value;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = text.length;
        state.engExponent = null;
        updateDisplay(text);
        return;
    }

    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) return;
    const frac = decimalToFraction(value);
    if (frac && frac.den > 1) {
        const text = `${frac.num}/${frac.den}`;
        state.expression = text;
        state.lastResultText = text;
        state.answer = value;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = text.length;
        updateDisplay(text);
        return;
    }
    const exact = exactDisplayText(value);
    if (!exact) return;
    state.expression = exact;
    state.lastResultText = exact;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = exact.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(value)}\n= ${exact}`);
}

function mixedFraction() {
    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) return;
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    const whole = Math.floor(abs);
    const frac = abs - whole;
    if (frac === 0) {
        state.expression = String(value);
        state.lastResultText = String(value);
        state.answer = value;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = state.expression.length;
        updateDisplay();
        return;
    }
    const f = decimalToFraction(frac);
    if (!f) return;
    const text = sign + (whole > 0 ? `${whole} ${f.num}/${f.den}` : `${f.num}/${f.den}`);
    state.expression = text;
    state.lastResultText = text;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    updateDisplay(`${formatResult(value)}\n= ${text}`);
}

function setFractionText(text, value) {
    state.expression = text;
    state.lastResultText = text;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(value)}\n= ${text}`);
}

function toggleMixedFraction() {
    const current = (state.justEvaluated && state.lastResultText
        ? state.lastResultText
        : state.expression).trim();

    const mixed = current.match(/^([+-]?)(\d+)\s+(\d+)\/(\d+)$/);
    if (mixed) {
        const sign = mixed[1] === '-' ? -1 : 1;
        const num = sign * (Number(mixed[2]) * Number(mixed[4]) + Number(mixed[3]));
        setFractionText(`${num}/${mixed[4]}`, num / Number(mixed[4]));
        return;
    }

    const improper = current.match(/^([+-]?\d+)\/(\d+)$/);
    if (improper) {
        const num = Number(improper[1]);
        const den = Number(improper[2]);
        const sign = num < 0 ? '-' : '';
        const abs = Math.abs(num);
        const whole = Math.floor(abs / den);
        const rem = abs % den;
        const text = rem === 0 ? `${sign}${whole}` : `${sign}${whole} ${rem}/${den}`;
        setFractionText(text, num / den);
        return;
    }

    mixedFraction();
}

const trigAction = (base) =>
    state.shift ? `a${base}(` : state.hyp ? `${base}h(` : `${base}(`;

// === VARIABLES (Alpha + letter) ===
// A, B, C, D, E, F, X and Y read the variable store; M reads the M memory.
// Alpha + letter inserts the variable, and after STO it stores into it.
const alphaLetters = {
    negate: 'A',
    dms: 'B',
    hyp: 'C',
    sin: 'D',
    cos: 'E',
    tan: 'F',
    rparen: 'X',
    sd: 'Y',
    mplus: 'M',
    integral: 'L',
};

function setVariable(letter, value) {
    if (letter === 'M') {
        state.memory = value;
        saveWorkState();
        updateIndicators();
        return;
    }
    state.variables[letter] = value;
    saveWorkState();
}

// === SECONDARY (Shift) KEY FUNCTIONS ===
function clearAll() {
    Object.keys(state.variables).forEach((key) => { state.variables[key] = 0; });
    state.memory = 0;
    state.answer = 0;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.preAnswer = 0;
    state.preAnswerText = null;
    state.blockIndex = null;
    state.blockStmtIndex = null;
    state.lastResultText = '';
    state.justEvaluated = false;
    state.selectionAnchor = null;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateIndicators();
    showSetting('CLR: M and A-Y = 0');
}

function toggleInsertMode() {
    state.insertMode = !state.insertMode;
    saveWorkState();
    showSetting(state.insertMode ? 'Insert ON' : 'Overwrite ON');
}

function powerOff() {
    state.off = true;
    state.menu = null;
    state.storePending = false;
    state.expression = '';
    state.lastResultText = '';
    state.justEvaluated = false;
    state.cursor = 0;
    state.engExponent = null;
    updateDisplay();
}

function insertRandom() {
    insertText((Math.floor(Math.random() * 1000) / 1000).toFixed(3));
}

function roundValue() {
    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) return;

    const digits = Math.max(0, Math.min(9, state.fixDigits));
    const rounded = Number(value.toFixed(digits));
    const text = formatResult(rounded);

    state.expression = text;
    state.lastResultText = text;
    state.answer = rounded;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(value)}\n= ${text}`);
}

function primeFactors(value) {
    let n = Math.abs(value);
    if (!Number.isInteger(n) || n < 2 || n > 1e12) return null;

    const groups = [];
    const add = (prime, count) => groups.push([prime, count]);

    let count = 0;
    while (n % 2 === 0) { n /= 2; count++; }
    if (count) add(2, count);

    for (let p = 3; p * p <= n; p += 2) {
        count = 0;
        while (n % p === 0) { n /= p; count++; }
        if (count) add(p, count);
    }

    if (n > 1) add(n, 1);
    return groups;
}

function primeFactorize() {
    const value = getActiveNumericTarget();
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
        showSetting('PFact: integer only');
        return;
    }

    const groups = primeFactors(value);
    if (!groups) {
        showSetting('PFact: 2 to 1e12 only');
        return;
    }

    const text = (value < 0 ? '-1×' : '')
        + groups.map(([prime, count]) => (count > 1 ? `${prime}^${count}` : `${prime}`)).join('×');

    state.expression = text;
    state.lastResultText = text;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${value}\n= ${text}`);
}

function handleAlphaLetter(letter) {
    if (state.storePending) {
        state.storePending = false;
        const value = getActiveNumericTarget();
        if (!Number.isFinite(value)) {
            showSetting('STO: no value');
            return;
        }
        pushUndo();
        setVariable(letter, value);
        showSetting(`STO ${letter} = ${formatResult(value)}`);
        return;
    }

    insertText(letter);
}
