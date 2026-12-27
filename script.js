// ========== CE HUB - Cess-01 CALCULATOR ENGINE ==========

const el = (id) => document.getElementById(id);

const displayExpr = el('display-expr');
const displayResult = el('display-result');
const casioText = el('casiotext');
const themeToggle = el('theme-toggle');

const indicators = {
    shift: el('shift-indicator'),
    alpha: el('alpha-indicator'),
    hyp: el('hyp-indicator'),
    deg: el('deg-indicator'),
    rad: el('rad-indicator'),
    gra: el('gra-indicator'),
    mem: el('m-indicator'),
};

const state = {
    expression: '',
    lastResultText: '',
    justEvaluated: false,
    answer: 0,
    // Text of a complex or matrix answer. Null when the answer is a real number.
    answerText: null,
    memory: 0,
    shift: false,
    alpha: false,
    hyp: false,
    angle: 'DEG',
    numberFormat: 'NORM',
    normMode: 2,
    fixDigits: 3,
    sciDigits: 4,
    history: [],
    historyIndex: -1,
    cursor: 0,
    menu: null,
    engExponent: null,
    storePending: false,
    variables: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0 },
    insertMode: true,
    off: false,
    mathRequest: 0,
};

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
        updateDisplay();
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

    document.querySelectorAll('.button3').forEach((btn) => {
        btn.classList.toggle('active-shift', state.shift && btn.dataset.action === 'shift');
        btn.classList.toggle('active-alpha', state.alpha && btn.dataset.action === 'alpha');
    });
}

function resetModifiers(keepIndicators = false) {
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    if (!keepIndicators) updateIndicators();
}

// === DISPLAY (KaTeX) ===
// The expression sits on the upper line, an answer or result on the lower one.
const CARET_MARK = '\u0001';

// Keypad text -> KaTeX. The rules live in calc-syntax.js and are shared with
// math-engine.js, so the display and math.js cannot drift apart.
// Run the built-in parser at another angle unit, then put the old one back.
// math-engine.js uses this so compare() checks both engines at the same unit.
function evaluateWithAngle(source, angle) {
    const saved = state.angle;
    state.angle = angle || saved;
    try {
        return evaluateSafe(String(source));
    } finally {
        state.angle = saved;
    }
}

function toLatex(src) {
    return CalcSyntax.convert(src, 'latex', { balance: true });
}

function renderLine(node, text, plain) {
    if (!node) return;
    node.classList.toggle('plain', plain);

    if (!text) {
        node.textContent = '';
        return;
    }

    if (plain || !window.katex) {
        node.textContent = text;
        return;
    }

    try {
        node.innerHTML = window.katex.renderToString(toLatex(text), {
            throwOnError: true,
            displayMode: false,
            strict: 'ignore',
        });
    } catch (_) {
        node.textContent = text;
    }
}

// KaTeX straight from LaTeX: used for matrix and vector results, which
// cannot go through the keypad converter.
function renderLatex(node, latex) {
    if (!node) return;

    if (!window.katex) {
        node.textContent = latex;
        return;
    }

    try {
        node.innerHTML = window.katex.renderToString(latex, {
            throwOnError: true,
            displayMode: false,
            strict: 'ignore',
        });
    } catch (_) {
        node.textContent = latex;
    }
}

// A grid of cells becomes a bracketed LaTeX matrix.
function gridToLatex(grid) {
    if (!Array.isArray(grid) || !grid.length) return null;

    const rows = grid.map((row) => row.map((cell) => {
        const text = String(cell).trim();
        return /^[+-]?\d+(\.\d+)?$/.test(text) ? text : text.replace(/\*/g, '\\cdot ');
    }).join(' & '));

    return `\\begin{bmatrix}${rows.join(' \\\\ ')}\\end{bmatrix}`;
}

function withCaret(text) {
    if (state.justEvaluated || !state.expression) return text;
    const at = Math.max(0, Math.min(state.cursor, state.expression.length));
    return state.expression.slice(0, at) + CARET_MARK + state.expression.slice(at);
}

function updateDisplay(overrideText = null, plain = false, latexBottom = null, matrixRows = 0) {
    if (!displayExpr || !displayResult) return;

    // OFF blanks the screen until ON is pressed.
    if (state.off) {
        renderLine(displayExpr, '', false);
        renderLine(displayResult, '', false);
        return;
    }

    let top = '';
    let bottom = '';

    if (overrideText === null) {
        top = withCaret(state.expression || '0');
    } else {
        const lines = String(overrideText).split('\n');
        if (lines.length > 1) {
            top = lines[0];
            bottom = lines.slice(1).join(' ');
        } else if (plain) {
            top = lines[0];
        } else {
            bottom = lines[0];
        }
    }

    renderLine(displayExpr, top, plain);

    // A matrix result is drawn as a grid, not as one long line.
    displayResult.classList.toggle('matrix', !!latexBottom);
    displayResult.classList.toggle('tall', !!latexBottom && matrixRows > 3);
    if (latexBottom) {
        displayResult.classList.remove('plain');
        renderLatex(displayResult, latexBottom);
    } else {
        renderLine(displayResult, bottom, plain);
    }
}

// === MATH HELPERS ===
const angleScale = () => (state.angle === 'GRA' ? 200 : state.angle === 'DEG' ? 180 : Math.PI);
const toRadians = (value) => (state.angle === 'RAD' ? value : (value * Math.PI) / angleScale());
const toDegrees = (rad) => (state.angle === 'RAD' ? rad : (rad * angleScale()) / Math.PI);

function factorial(n) {
    if (!Number.isFinite(n) || n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
}

const permutations = (n, r) =>
    (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n)
        ? NaN
        : factorial(n) / factorial(n - r);

const combinations = (n, r) =>
    (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n)
        ? NaN
        : permutations(n, r) / factorial(r);

function decimalToFraction(decimal, tolerance = 1e-9) {
    if (!Number.isFinite(decimal)) return null;
    if (Math.abs(decimal - Math.round(decimal)) < tolerance) {
        return { num: Math.round(decimal), den: 1 };
    }
    const sign = decimal < 0 ? -1 : 1;
    let x = Math.abs(decimal);
    let a = 0, b = 1, c = 1, d = 0;

    while (d <= 10000) {
        const whole = Math.floor(x);
        const num = a + whole * c;
        const den = b + whole * d;
        if (Math.abs(x - whole) < tolerance) return { num: sign * num, den };
        x = 1 / (x - whole);
        [a, b, c, d] = [c, d, num, den];
    }
    return null;
}

function decimalToDms(value) {
    if (!Number.isFinite(value)) return 'Error';
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    let d = Math.floor(abs);
    let mFull = (abs - d) * 60;
    let m = Math.floor(mFull);
    let s = Math.round((mFull - m) * 60 * 1e6) / 1e6;
    if (s >= 60) { s -= 60; m += 1; }
    if (m >= 60) { m -= 60; d += 1; }
    return `${sign}${d}°${m}′${Number(s.toPrecision(10))}″`;
}

function engineeringNotation(value, exponent) {
    const exp = Number.isInteger(exponent)
        ? exponent
        : Math.floor(Math.log10(Math.abs(value)) / 3) * 3;
    const mantissa = value / Math.pow(10, exp);
    const text = `${Number(mantissa.toPrecision(10))}×10^(${exp})`;
    return { text, exp };
}

function expText(value, digits) {
    const [mantissa, exponent] = value.toExponential(digits).split('e');
    return `${Number(mantissa)}e${exponent}`;
}

function formatResult(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 'Error';
    const abs = Math.abs(value);

    if (state.numberFormat === 'FIX') return value.toFixed(state.fixDigits);
    if (state.numberFormat === 'SCI') return value === 0 ? '0' : expText(value, state.sciDigits);

    const normLow = state.normMode === 1 ? 1e-2 : 1e-9;
    if (abs >= 1e10 || (abs < normLow && value !== 0)) return expText(value, 9);
    return String(Number(value.toPrecision(12)));
}

// Keypad text -> text for the built-in parser. Shared with math-engine.js.
function normalizeExpression(expr) {
    return CalcSyntax.convert(expr, 'eval');
}

function tokenize(input) {
    const tokens = [];
    const str = input.replace(/\s+/g, '');
    let i = 0;

    while (i < str.length) {
        const ch = str[i];

        if ((ch >= '0' && ch <= '9') || ch === '.') {
            let num = ch;
            i++;

            while (i < str.length && ((str[i] >= '0' && str[i] <= '9') || str[i] === '.')) {
                num += str[i++];
            }

            if ((num.match(/\./g) || []).length > 1) throw new Error('Syntax');

            // Support scientific notation: 1e3, 1.2e+3, 1.2E-3
            if (i < str.length && (str[i] === 'e' || str[i] === 'E')) {
                let j = i + 1;
                if (j < str.length && (str[j] === '+' || str[j] === '-')) j++;
                if (j < str.length && str[j] >= '0' && str[j] <= '9') {
                    let expPart = str[i++];
                    if (i < str.length && (str[i] === '+' || str[i] === '-')) expPart += str[i++];
                    while (i < str.length && str[i] >= '0' && str[i] <= '9') expPart += str[i++];
                    num += expPart;
                }
            }

            const numericValue = Number(num);
            if (!Number.isFinite(numericValue)) throw new Error('Syntax');
            tokens.push({ type: 'num', value: numericValue });
        } else if (/[a-zA-Z√∛]/.test(ch)) {
            let ident = ch;
            i++;
            while (i < str.length && /[a-zA-Z_]/.test(str[i])) ident += str[i++];
            tokens.push({ type: 'ident', value: ident });
        } else if ('+-*/^(),!'.includes(ch)) {
            tokens.push({ type: 'op', value: ch });
            i++;
        } else {
            throw new Error('Syntax');
        }
    }

    return insertImplicitMultiplication(tokens);
}

// === IMPLICIT MULTIPLICATION ===
// A value followed by another value gets a × between them: 2π, 2(3+4), 9√(9), 5A.
// A name in front of "(" stays a function call: sin(30) is not sin × (30).
const functionNames = new Set([
    'sin', 'cos', 'tan', 'sinh', 'cosh', 'tanh', 'asin', 'acos', 'atan',
    'asinh', 'acosh', 'atanh',
    'ln', 'log', 'abs', 'sqrt', 'cbrt', '√', '∛', 'P', 'C',
]);

function isValueEnd(token) {
    if (!token) return false;
    if (token.type === 'num') return true;
    return token.type === 'op' && (token.value === ')' || token.value === '!');
}

function isValueStart(token) {
    if (!token) return false;
    if (token.type === 'num' || token.type === 'ident') return true;
    return token.type === 'op' && token.value === '(';
}

function insertImplicitMultiplication(tokens) {
    const out = [];
    const times = { type: 'op', value: '*' };
    const opensCall = (token) => token.type === 'op' && token.value === '(';

    for (const token of tokens) {
        const prev = out[out.length - 1];

        if (isValueEnd(prev) && isValueStart(token)) {
            // 2(3+4), 2π, (2)3, 3!2 ... a number or a closed group starts a product
            out.push(times);
        } else if (prev && prev.type === 'ident' && isValueStart(token)) {
            // a constant before "(" or a value multiplies; a function name does not
            if (!opensCall(token) || !functionNames.has(prev.value)) out.push(times);
        }

        out.push(token);
    }

    return out;
}

function evaluateSafe(rawExpr) {
    const tokens = tokenize(normalizeExpression(rawExpr));
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = () => {
        let val = parseTerm();
        while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            val = op === '+' ? val + parseTerm() : val - parseTerm();
        }
        return val;
    };

    const parseTerm = () => {
        let val = parseUnary();
        while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
            const op = consume().value;
            val = op === '*' ? val * parseUnary() : val / parseUnary();
        }
        return val;
    };

    const parseUnary = () => {
        if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            const val = parseUnary();
            return op === '-' ? -val : val;
        }
        return parsePower();
    };

    const parsePower = () => {
        let val = parsePostfix();
        if (peek()?.type === 'op' && peek().value === '^') {
            consume();
            val = Math.pow(val, parseUnary());
        }
        return val;
    };

    const parsePostfix = () => {
        let val = parsePrimary();
        while (peek()?.type === 'op' && peek().value === '!') {
            consume();
            val = factorial(val);
        }
        return val;
    };

    const parsePrimary = () => {
        const tok = peek();
        if (!tok) throw new Error('Syntax');

        if (tok.type === 'num') return consume().value;

        if (tok.type === 'op' && tok.value === '(') {
            consume();
            const val = parseExpr();
            if (peek()?.type !== 'op' || peek().value !== ')') throw new Error('Syntax');
            consume();
            return val;
        }

        if (tok.type === 'ident') {
            const name = consume().value;
            const isCall = peek()?.type === 'op' && peek().value === '(';
            const constants = {
                pi: Math.PI, e: Math.E, ans: state.answer, mem: state.memory, ...state.variables,
            };

            // A name with "(" after it is a function call, even when a variable
            // has the same letter (C(5,2) is combinations, not the variable C).
            if (!isCall) {
                if (name in constants) return constants[name];
                throw new Error('Syntax');
            }

            consume();

            const args = [];
            if (peek()?.type !== 'op' || peek().value !== ')') {
                args.push(parseExpr());
                while (peek()?.type === 'op' && peek().value === ',') {
                    consume();
                    args.push(parseExpr());
                }
            }

            if (peek()?.type !== 'op' || peek().value !== ')') throw new Error('Syntax');
            consume();

            const [a, b] = args;
            const trig = (fn, inv = false) =>
                inv ? toDegrees(fn(a)) : fn(toRadians(a));

            const fns = {
                sqrt: () => Math.sqrt(a),
                cbrt: () => Math.cbrt(a),
                '√': () => Math.sqrt(a),
                '∛': () => Math.cbrt(a),
                abs: () => Math.abs(a),
                log: () => Math.log10(a),
                ln: () => Math.log(a),
                sin: () => trig(Math.sin),
                cos: () => trig(Math.cos),
                tan: () => trig(Math.tan),
                asin: () => trig(Math.asin, true),
                acos: () => trig(Math.acos, true),
                atan: () => trig(Math.atan, true),
                sinh: () => Math.sinh(a),
                cosh: () => Math.cosh(a),
                tanh: () => Math.tanh(a),
                asinh: () => Math.asinh(a),
                acosh: () => Math.acosh(a),
                atanh: () => Math.atanh(a),
                P: () => permutations(a, b),
                C: () => combinations(a, b),
            };

            if (!(name in fns)) throw new Error('Syntax');
            return fns[name]();
        }

        throw new Error('Syntax');
    };

    const result = parseExpr();
    if (pos !== tokens.length) throw new Error('Syntax');
    return result;
}

function evaluate() {
    if (!state.expression.trim()) return;

    state.history.push(state.expression);
    state.historyIndex = state.history.length;
    state.mathRequest++;

    // A complex or matrix answer answers the Ans token too, so Ans never falls
    // back to the older real number. The text already contains "i", so the
    // expression goes to math.js.
    if (state.answerText && /Ans/.test(state.expression)) {
        evaluateWithMathJs(state.expression.replace(/Ans/g, `(${state.answerText})`));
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

        const formatted = formatResult(result);

        if (formatted === 'Error') {
            state.lastResultText = 'Error';
            updateDisplay('Math ERROR', true);
            state.justEvaluated = true;
            return;
        }

        state.answer = result;
        state.answerText = null;
        state.lastResultText = formatted;
        state.justEvaluated = true;
        state.cursor = state.expression.length;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${state.expression}\n= ${formatted}`);
    } catch (_) {
        state.lastResultText = 'Error';
        updateDisplay('Syntax ERROR', true);
        state.justEvaluated = true;
    }
}

// Hand one expression to math.js and put its text on the display.
// A newer key press cancels an older pending answer (state.mathRequest).
function evaluateWithMathJs(source) {
    const request = ++state.mathRequest;
    const angle = state.angle;
    const scope = Object.assign({}, state.variables, { ans: state.answer, mem: state.memory });

    MathEngine.evaluate(source, { angle, scope })
        .then((result) => {
            if (request !== state.mathRequest) return;

            const value = result.value;

            if (typeof value === 'number' && Number.isNaN(value)) {
                state.lastResultText = 'Error';
                state.justEvaluated = true;
                updateDisplay('Math ERROR', true);
                return;
            }

            const numeric = typeof value === 'number' && Number.isFinite(value);

            if (numeric) {
                state.answer = value;
                state.answerText = null;
                state.lastResultText = formatResult(value);
            } else {
                // Complex or matrix: keep its text, so Ans can give it back.
                state.answerText = result.text;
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
            state.lastResultText = 'Error';
            state.justEvaluated = true;
            updateDisplay('Math ERROR', true);
        });
}

function insertText(text, isOperator = false) {
    state.menu = null;
    state.engExponent = null;
    state.mathRequest++;

    if (state.justEvaluated) {
        const hasValidLastResult =
            state.lastResultText && state.lastResultText !== 'Error';

        state.expression = isOperator && hasValidLastResult
            ? `${state.lastResultText}${text}`
            : text;
        state.justEvaluated = false;
        state.cursor = state.expression.length;
    } else {
        const at = Math.max(0, Math.min(state.cursor, state.expression.length));

        // Insert mode adds; overwrite mode swaps the single character at the caret.
        if (!state.insertMode && text.length === 1 && at < state.expression.length) {
            state.expression = state.expression.slice(0, at) + text + state.expression.slice(at + 1);
            state.cursor = at + 1;
        } else {
            state.expression = state.expression.slice(0, at) + text + state.expression.slice(at);
            state.cursor = at + text.length;
        }
    }

    updateDisplay();
}

function nudgeCaret(delta) {
    const base = state.justEvaluated ? state.expression.length : state.cursor;
    state.cursor = Math.max(0, Math.min(state.expression.length, base + delta));
    state.justEvaluated = false;
    updateDisplay();
}

// === MENUS (SET-UP style prompts drawn on the display) ===
// The display shows 2 lines of 33 monospace characters at the default scale.
// One line is the heading, so every menu page keeps its option line at 32 chars
// or less. Longer lists continue on further pages (dpad left / right).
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
            angle: state.angle,
            numberFormat: state.numberFormat,
            normMode: state.normMode,
            fixDigits: state.fixDigits,
            sciDigits: state.sciDigits,
            insertMode: state.insertMode,
        }));
    } catch (_) {}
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

    if (angleNames.includes(saved.angle)) state.angle = saved.angle;
    if (['FIX', 'SCI', 'NORM'].includes(saved.numberFormat)) state.numberFormat = saved.numberFormat;
    if (saved.normMode === 1 || saved.normMode === 2) state.normMode = saved.normMode;
    if (Number.isInteger(saved.fixDigits) && saved.fixDigits >= 0 && saved.fixDigits <= 9) state.fixDigits = saved.fixDigits;
    if (Number.isInteger(saved.sciDigits) && saved.sciDigits >= 0 && saved.sciDigits <= 9) state.sciDigits = saved.sciDigits;
    if (typeof saved.insertMode === 'boolean') state.insertMode = saved.insertMode;
}

function showSetting(text) {
    updateDisplay(state.expression ? `${state.expression}\n${text}` : text, true);
}

function paginate(items, max = MENU_LINE_CHARS) {
    const pages = [];
    let page = [];

    for (const item of items) {
        const test = page.concat([item]);
        const width = test.map((entry, i) => `${i + 1}:${entry.label}`).join('  ').length;
        if (width > max && page.length) {
            pages.push(page);
            page = [item];
        } else {
            page = test;
        }
    }

    if (page.length) pages.push(page);
    return pages.length ? pages : [[]];
}

function renderMenu() {
    const menu = state.menu;
    if (!menu) return;

    if (menu.onDigit) {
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
    state.menu = { title, onDigit, pages: null };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    updateDisplay(title, true);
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
    ];

    openPagedMenu(title, items);
}

function getActiveNumericTarget() {
    const raw = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
    if (!raw) return NaN;
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) return Number(raw);
    try { return evaluateSafe(raw); } catch (_) { return NaN; }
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
    state.lastResultText = '';
    state.justEvaluated = false;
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
        setVariable(letter, value);
        showSetting(`STO ${letter} = ${formatResult(value)}`);
        return;
    }

    insertText(letter);
}

const actionHandlers = {
    on: () => {
        state.off = false;
        state.mathRequest++;
        state.expression = '';
        state.lastResultText = '';
        state.justEvaluated = false;
        state.answer = 0;
        state.answerText = null;
        state.memory = 0;
        saveWorkState();
        state.cursor = 0;
        state.menu = null;
        state.engExponent = null;
        state.storePending = false;
        updateDisplay();
    },
    ac: () => {
        state.mathRequest++;
        state.expression = '';
        state.lastResultText = '';
        state.justEvaluated = false;
        state.cursor = 0;
        state.menu = null;
        state.engExponent = null;
        state.storePending = false;
        updateDisplay();
    },
    del: () => {
        if (state.justEvaluated) {
            state.expression = state.expression.slice(0, -1);
            state.cursor = state.expression.length;
        } else if (state.cursor > 0) {
            const at = Math.min(state.cursor, state.expression.length);
            state.expression = state.expression.slice(0, at - 1) + state.expression.slice(at);
            state.cursor = at - 1;
        }
        state.justEvaluated = false;
        state.engExponent = null;
        updateDisplay();
    },
    'replay-up': () => {
        if (!state.history.length) return;
        state.historyIndex = Math.max(0, state.historyIndex - 1);
        state.expression = state.history[state.historyIndex];
        state.justEvaluated = false;
        updateDisplay();
    },
    'replay-down': () => {
        if (!state.history.length) return;
        state.historyIndex = Math.min(state.history.length - 1, state.historyIndex + 1);
        state.expression = state.history[state.historyIndex];
        state.justEvaluated = false;
        updateDisplay();
    },
    'replay-left': () => nudgeCaret(-1),
    'replay-right': () => nudgeCaret(1),
    equals: evaluate,
    calc: evaluate,
    add: () => insertText('+', true),
    sub: () => insertText('−', true),
    mul: () => insertText(state.shift ? 'P(' : '×', !state.shift),
    div: () => insertText(state.shift ? 'C(' : '÷', !state.shift),
    ans: () => {
        if (state.shift) {
            const next = angleNames[(angleNames.indexOf(state.angle) + 1) % angleNames.length];
            setAngle(next);
        } else if (state.answerText) {
            // Complex and matrix answers cannot use the Ans token, so paste
            // the text in brackets.
            insertText(`(${state.answerText})`);
        } else {
            insertText('Ans');
        }
    },
    exp: () => {
        const text = state.alpha ? 'e' : state.shift ? 'π' : '×10^(';
        insertText(text, !state.alpha && !state.shift);
    },
    negate: () => insertText(state.shift ? '^(-1)' : '(-', state.shift),
    lparen: () => insertText(state.shift ? '/100' : '(', state.shift),
    rparen: () => insertText(state.alpha ? 'X' : state.shift ? ',' : ')'),
    square: () => insertText(state.shift ? '³' : '²', true),
    power: () => insertText(state.shift ? '^(1/4)' : '^(', true),
    sqrt: () => insertText(state.shift ? '∛(' : '√('),
    abs: () => insertText('abs('),
    fraction: () => insertText('\u2044'),
    log: () => insertText(state.shift ? '10^(' : 'log('),
    ln: () => insertText(state.shift ? 'e^(' : 'ln('),
    sin: () => insertText(trigAction('sin')),
    cos: () => insertText(trigAction('cos')),
    tan: () => insertText(trigAction('tan')),
    sd: () => {
        const target = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
        if (!target) return;

        if (target.includes('/')) {
            try {
                const text = formatResult(evaluateSafe(target));
                state.expression = state.lastResultText = text;
                updateDisplay(text);
            } catch (_) {}
        } else {
            const frac = decimalToFraction(getActiveNumericTarget());
            if (frac && frac.den > 1) {
                const text = `${frac.num}/${frac.den}`;
                state.expression = state.lastResultText = text;
                updateDisplay(text);
            }
        }
    },
    mplus: () => {
        const value = getActiveNumericTarget();
        if (Number.isFinite(value)) {
            state.memory += state.shift ? -value : value;
            saveWorkState();
        }
        updateIndicators();
    },
    rcl: () => {
        if (state.shift) {
            // STO: wait for an Alpha letter to pick the variable.
            state.storePending = true;
            showSetting('STO A B C D E F X Y M');
        } else {
            insertText('M');
        }
    },
    eng: () => {
        if (state.alpha) {
            insertText('i');
            return;
        }

        const num = getActiveNumericTarget();
        if (!Number.isFinite(num) || num === 0) return;

        const startExp = state.engExponent !== null
            ? state.engExponent + (state.shift ? -3 : 3)
            : Math.floor(Math.log10(Math.abs(num)) / 3) * 3;
        const { text, exp } = engineeringNotation(num, startExp);

        state.engExponent = exp;
        state.expression = text;
        state.lastResultText = text;
        state.answer = num;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = text.length;
        updateDisplay(text);
    },
    mode: openSetupMenu,
    dms: () => {
        if (state.shift) {
            primeFactorize();
            return;
        }

        const value = getActiveNumericTarget();
        if (!Number.isFinite(value)) return;

        const current = (state.justEvaluated && state.lastResultText
            ? state.lastResultText
            : state.expression).trim();

        if (/[°′″]/.test(current)) {
            const text = formatResult(value);
            state.expression = text;
            state.lastResultText = text;
            state.answer = value;
            state.answerText = null;
            state.justEvaluated = true;
            state.cursor = text.length;
            updateDisplay(`${current}\n= ${text}`);
        } else {
            const text = decimalToDms(value);
            state.lastResultText = text;
            state.answer = value;
            state.answerText = null;
            state.justEvaluated = true;
            state.cursor = state.expression.length;
            updateDisplay(`${current}\n= ${text}`);
        }
        state.engExponent = null;
    },
    // The blank Apps plate carries the two square brackets, for matrices.
    apps: () => insertText(state.shift ? ']' : '['),
    convt: startConversion,
};

function handleButton(action, value) {
    // OFF: the keypad sleeps until ON is pressed.
    if (state.off) {
        if (action === 'on') actionHandlers.on();
        return;
    }

    if (state.menu) {
        const menu = state.menu;

        if (value !== undefined && /^[0-9]$/.test(value)) {
            if (menu.onDigit) {
                state.menu = null;
                menu.onDigit(Number(value));
            } else {
                const page = menu.pages[menu.page] || [];
                const item = page[Number(value) - 1];
                if (item) {
                    state.menu = null;
                    item.run();
                }
            }
        } else if (action === 'replay-left' || action === 'replay-right') {
            if (menu.pages && menu.pages.length > 1) {
                const step = action === 'replay-right' ? 1 : -1;
                menu.page = Math.max(0, Math.min(menu.pages.length - 1, menu.page + step));
                renderMenu();
            }
        } else if (action === 'ac' || action === 'del') {
            state.menu = null;
            state.justEvaluated = false;
            updateDisplay();
        }
        resetModifiers();
        return;
    }

    if (action === 'shift') {
        state.shift = !state.shift;
        state.alpha = false;
        updateIndicators();
        return;
    }

    if (action === 'alpha') {
        state.alpha = !state.alpha;
        state.shift = false;
        updateIndicators();
        return;
    }

    if (state.alpha && alphaLetters[action]) {
        handleAlphaLetter(alphaLetters[action]);
        resetModifiers();
        return;
    }

    if (state.storePending && action !== 'alpha' && action !== 'shift') {
        state.storePending = false;
    }

    // Shift + DEL = Insert / overwrite, Shift + CA = OFF
    if (state.shift && action === 'del') {
        toggleInsertMode();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'ac') {
        powerOff();
        resetModifiers();
        return;
    }

    if (action === 'hyp') {
        state.hyp = !state.hyp;
        updateIndicators();
        return;
    }

    if (value !== undefined) {
        // Shift + 9 = CLR, Shift + 0 = ROUND
        if (state.shift && value === '9') { clearAll(); resetModifiers(); return; }
        if (state.shift && value === '0') { roundValue(); resetModifiers(); return; }

        if (state.alpha && value === '.') insertText('i');
        else if (state.shift && value === '.') insertRandom();
        else if (!state.alpha) insertText(value);
        resetModifiers();
        return;
    }

    actionHandlers[action]?.();
    resetModifiers();
}

document.querySelectorAll('.btn, .dpad-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleButton(btn.dataset.action, btn.dataset.value));
});

const keyMap = {
    '+': 'add', '-': 'sub', '*': 'mul', '/': 'div',
    Enter: 'equals', '=': 'equals', Escape: 'ac', Backspace: 'del',
    '(': 'lparen', ')': 'rparen', '^': 'power',
};

document.addEventListener('keydown', (e) => {
    const { key } = e;
    if ((key >= '0' && key <= '9') || key === '.') return handleButton(undefined, key);
    if (key === '[' || key === ']' || key === ',') return insertText(key);
    if (key in keyMap) {
        if (key === '/' || key === 'Enter' || key === '=') e.preventDefault();
        handleButton(keyMap[key]);
    }
});

loadWorkState();
updateIndicators();
updateDisplay();
