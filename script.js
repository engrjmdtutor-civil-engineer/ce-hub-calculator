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
    mode: el('mode-indicator'),
    cmplx: el('cmplx-indicator'),
    stat: el('stat-indicator'),
    base: el('base-indicator'),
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
    if (indicators.mode) indicators.mode.textContent = state.mode;
    indicators.cmplx?.classList.toggle('active', state.mode === 'CPLX');
    indicators.stat?.classList.toggle('active', state.mode === 'STAT');
    if (indicators.base) {
        indicators.base.textContent = state.base || 'DEC';
        indicators.base.classList.toggle('active', state.mode === 'BASE');
    }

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

const Pol = (x, y) => Math.hypot(x, y);

const Rec = (r, theta) => {
    const degrees = state.angle === 'GRA' ? 9 / 10 : 1;
    const rad = state.angle === 'RAD' ? theta : (theta * degrees * Math.PI) / 180;
    return r * Math.cos(rad);
};

const gcd = (a, b) => {
    a = Math.abs(Math.trunc(a)); b = Math.abs(Math.trunc(b));
    while (b) { const t = b; b = a % b; a = t; }
    return a;
};

const lcm = (a, b) => {
    const g = gcd(a, b);
    if (!g) return 0;
    return Math.abs(Math.trunc(a) * Math.trunc(b)) / g;
};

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

function complexAngleToUnit(radians) {
    if (state.angle === 'RAD') return radians;
    if (state.angle === 'GRA') return (radians * 200) / Math.PI;
    return (radians * 180) / Math.PI;
}

function formatComplexRect(value) {
    const a = Number(value.re.toPrecision(12));
    const b = Number(value.im.toPrecision(12));
    if (b === 0) return String(a);
    if (a === 0) {
        if (b === 1) return 'i';
        if (b === -1) return '-i';
        return `${b}i`;
    }
    if (b === 1) return `${a}+i`;
    if (b === -1) return `${a}-i`;
    const sign = b > 0 ? '+' : '';
    return `${a}${sign}${b}i`;
}

function formatComplexPolar(value) {
    const r = Number(Math.hypot(value.re, value.im).toPrecision(12));
    const theta = Number(complexAngleToUnit(Math.atan2(value.im, value.re)).toPrecision(12));
    return `${r}∠${theta}`;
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
    'Pol', 'Rec', 'lcm', 'gcd',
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
                Pol: () => Pol(a, b),
                Rec: () => Rec(a, b),
                lcm: () => lcm(a, b),
                gcd: () => gcd(a, b),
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

function splitTopLevelCommas(text) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (ch === ',' && depth === 0) {
            parts.push(text.slice(start, i));
            start = i + 1;
        }
    }
    if (start < text.length) parts.push(text.slice(start));
    return parts.map((s) => s.trim()).filter(Boolean);
}

function evalWithX(expr, xValue) {
    const saved = state.variables.X;
    state.variables.X = xValue;
    let value = NaN;
    try { value = evaluateSafe(expr); } catch (_) { value = NaN; }
    state.variables.X = saved;
    return value;
}

function handleBaseEvaluate() {
    if (!state.expression.trim()) return;
    let expr = state.expression;

    const base = { HEX: 16, BIN: 2, OCT: 8 }[state.base] || 10;
    const prefixInfo = {
        d: { base: 10, valid: /^[0-9]+$/ },
        h: { base: 16, valid: /^[0-9A-Fa-f]+$/ },
        b: { base: 2, valid: /^[01]+$/ },
        o: { base: 8, valid: /^[0-7]+$/ },
    };

    // A base prefix must use only digits valid for that base.
    for (const match of expr.matchAll(/\b([dhbo])([0-9A-Za-z]+)\b/g)) {
        const info = prefixInfo[match[1]];
        if (!info || !info.valid.test(match[2])) {
            updateDisplay('Syntax ERROR', true);
            state.justEvaluated = true;
            return;
        }
    }

    const baseDigits = base === 16 ? '0-9A-F' : base === 8 ? '0-7' : base === 2 ? '01' : '0-9';

    // Convert current-base literals to decimal first.
    expr = expr.replace(new RegExp('\\b[' + baseDigits + ']+\\b', 'gi'), (m) => {
        const val = parseInt(m, base);
        return Number.isFinite(val) ? String(val) : '0';
    });

    // Base prefixes override the current base for a single literal.
    expr = expr.replace(/\b([dhbo])([0-9A-Za-z]+)\b/g, (m, prefix, digits) => {
        const info = prefixInfo[prefix];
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
        result = Function('neg', 'xnor', 'Not', 'Neg', '"use strict"; return (' + expr + ');')(neg, xnor, Not, Neg);
    } catch (_) {
        result = NaN;
    }

    if (!Number.isFinite(result)) {
        updateDisplay('Math ERROR', true);
        state.justEvaluated = true;
        return;
    }

    // An integer result must fit in the signed 32-bit range.
    if (result < -2147483648 || result > 2147483647) {
        updateDisplay('Math ERROR', true);
        state.justEvaluated = true;
        return;
    }

    result = result | 0;

    const text = formatBaseResult(result);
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
    state.answer = roots[0];
    state.answerText = text;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${raw}\n= ${text}`);
}

function handleTableEvaluate() {
    const raw = state.expression.trim();
    if (!raw) return;
    const ask = (msg, def) => {
        try {
            if (typeof prompt !== 'function') return def;
            const r = prompt(msg, def);
            return r === null ? null : (r === undefined ? def : r);
        } catch (e) {
            return def;
        }
    };
    const startStr = ask('Start:', '0');
    if (startStr === null) return;
    const endStr = ask('End:', '10');
    if (endStr === null) return;
    const stepStr = ask('Step:', '1');
    if (stepStr === null) return;
    const start = Number(startStr);
    const end = Number(endStr);
    const step = Number(stepStr);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step === 0) {
        updateDisplay('Syntax ERROR', true);
        state.justEvaluated = true;
        return;
    }
    const grid = [['X', 'f(X)']];
    const dir = step > 0 ? 1 : -1;
    for (let x = start; dir > 0 ? x <= end + 1e-9 : x >= end - 1e-9; x += step) {
        const y = evalWithX(raw, x);
        grid.push([formatResult(x), Number.isFinite(y) ? formatResult(y) : 'Math ERROR']);
        if (grid.length > 51) { grid.push(['...', '...']); break; }
    }
    if (grid.length === 1) grid.push([0, 0]);
    state.answerText = raw;
    state.lastResultText = raw;
    state.justEvaluated = true;
    state.cursor = state.expression.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${raw}`, false, gridToLatex(grid), grid.length);
}

function handleIntegral() {
    const match = state.expression.match(/^∫\((.*)\)$/);
    if (!match) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const args = splitTopLevelCommas(match[1]);
    if (args.length !== 3) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const f = args[0];
    const a = evaluateSafe(args[1]);
    const b = evaluateSafe(args[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) { updateDisplay('Math ERROR', true); state.justEvaluated = true; return; }
    const n = 200;
    const h = (b - a) / n;
    let sum = evalWithX(f, a) + evalWithX(f, b);
    for (let i = 1; i < n; i++) {
        const x = a + i * h;
        const y = evalWithX(f, x);
        sum += (i % 2 === 0 ? 2 : 4) * y;
    }
    const result = (h / 3) * sum;
    const text = formatResult(result);
    state.answer = result; state.answerText = null; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function handleDerivative() {
    const match = state.expression.match(/^d\/dx\((.*)\)$/);
    if (!match) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const args = splitTopLevelCommas(match[1]);
    if (args.length !== 2) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const f = args[0];
    const a = evaluateSafe(args[1]);
    if (!Number.isFinite(a)) { updateDisplay('Math ERROR', true); state.justEvaluated = true; return; }
    const h = 1e-5;
    const result = (evalWithX(f, a + h) - evalWithX(f, a - h)) / (2 * h);
    const text = formatResult(result);
    state.answer = result; state.answerText = null; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function handleSummation() {
    const match = state.expression.match(/^Σ\((.*)\)$/);
    if (!match) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const args = splitTopLevelCommas(match[1]);
    if (args.length !== 3) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const f = args[0];
    const start = Math.trunc(evaluateSafe(args[1]));
    const end = Math.trunc(evaluateSafe(args[2]));
    if (!Number.isFinite(start) || !Number.isFinite(end)) { updateDisplay('Math ERROR', true); state.justEvaluated = true; return; }
    let sum = 0;
    for (let i = start; i <= end; i++) sum += evalWithX(f, i);
    const text = formatResult(sum);
    state.answer = sum; state.answerText = null; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function handleProduct() {
    const match = state.expression.match(/^∏\((.*)\)$/);
    if (!match) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const args = splitTopLevelCommas(match[1]);
    if (args.length !== 3) { updateDisplay('Syntax ERROR', true); state.justEvaluated = true; return; }
    const f = args[0];
    const start = Math.trunc(evaluateSafe(args[1]));
    const end = Math.trunc(evaluateSafe(args[2]));
    if (!Number.isFinite(start) || !Number.isFinite(end)) { updateDisplay('Math ERROR', true); state.justEvaluated = true; return; }
    let prod = 1;
    for (let i = start; i <= end; i++) prod *= evalWithX(f, i);
    const text = formatResult(prod);
    state.answer = prod; state.answerText = null; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
}

function handleQuotRem() {
    if (!state.expression.includes('÷R')) { return false; }
    const parts = state.expression.split('÷R');
    if (parts.length !== 2) return false;
    const a = evaluateSafe(parts[0]);
    const b = evaluateSafe(parts[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) { updateDisplay('Math ERROR', true); state.justEvaluated = true; return true; }
    const q = Math.trunc(a / b);
    const r = a - q * b;
    const text = `Q=${q}, r=${formatResult(r)}`;
    state.answer = q; state.answerText = text; state.lastResultText = text;
    state.justEvaluated = true; state.cursor = state.expression.length; state.engExponent = null;
    saveWorkState();
    updateDisplay(`${state.expression}\n= ${text}`);
    return true;
}

function evaluate() {
    if (!state.expression.trim()) return;

    if (state.mode === 'BASE') { handleBaseEvaluate(); return; }
    if (state.mode === 'EQN') { handleEqnEvaluate(); return; }
    if (state.mode === 'TABLE') { handleTableEvaluate(); return; }

    if (/∫/.test(state.expression)) { handleIntegral(); return; }
    if (/d\/dx/.test(state.expression)) { handleDerivative(); return; }
    if (/Σ/.test(state.expression)) { handleSummation(); return; }
    if (/∏/.test(state.expression)) { handleProduct(); return; }
    if (state.expression.includes('÷R')) { if (handleQuotRem()) return; }

    state.complexOutputOverride = /▶r∠θ/.test(state.expression)
        ? 'polar'
        : (/▶a\+bi/.test(state.expression) ? 'rect' : null);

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
        state.answerComplex = null;
        state.answerMatrix = null;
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

            // Complex results get a clean rectangular or polar format.
            const isComplex = value && typeof value === 'object' &&
                Object.prototype.hasOwnProperty.call(value, 're') &&
                Object.prototype.hasOwnProperty.call(value, 'im');

            if (isComplex) {
                if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
                    state.lastResultText = 'Error';
                    state.justEvaluated = true;
                    updateDisplay('Math ERROR', true);
                    return;
                }

                // Unsupported complex functions: sin, cos, tan, log, ln on complex.
                if (/\b(sin|cos|tan|asin|acos|atan|log|ln|sqrt|cbrt)\s*\(/.test(source) &&
                    (value.im !== 0)) {
                    // Allow sqrt of a negative real (returns pure imaginary) but reject others.
                    const onlySqrtOfNegativeReal = /^\s*sqrt\s*\(\s*-/.test(source) && value.re === 0;
                    if (!onlySqrtOfNegativeReal && !/^\s*sqrt\s*\(/.test(source)) {
                        state.lastResultText = 'Error';
                        state.justEvaluated = true;
                        updateDisplay('Math ERROR', true);
                        return;
                    }
                }

                const format = state.complexOutputOverride || state.complexFormat;
                const text = format === 'polar'
                    ? formatComplexPolar(value)
                    : formatComplexRect(value);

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
                state.answer = value;
                state.answerText = null;
                state.answerComplex = null;
                state.answerMatrix = null;
                state.lastResultText = formatResult(value);
            } else {
                // Matrix: keep its text, so Ans can give it back.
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
            state.lastResultText = 'Error';
            state.justEvaluated = true;
            updateDisplay('Math ERROR', true);
        });
}

function snapshotState() {
    return {
        expression: state.expression,
        cursor: state.cursor,
        justEvaluated: state.justEvaluated,
        variables: JSON.parse(JSON.stringify(state.variables)),
        memory: state.memory,
        answer: state.answer,
        answerText: state.answerText,
        answerComplex: state.answerComplex ? { re: state.answerComplex.re, im: state.answerComplex.im } : null,
        answerMatrix: state.answerMatrix ? state.answerMatrix.map((r) => r.slice()) : null,
        statType: state.statType,
        statFreq: state.statFreq,
        statData: JSON.parse(JSON.stringify(state.statData)),
        statRow: state.statRow,
        statCol: state.statCol,
        statEditing: state.statEditing,
        statTail: state.statTail,
    };
}

function applySnapshot(s) {
    if (!s) return;
    state.expression = s.expression;
    state.cursor = s.cursor;
    state.justEvaluated = s.justEvaluated;
    state.variables = JSON.parse(JSON.stringify(s.variables));
    state.memory = s.memory;
    state.answer = s.answer;
    state.answerText = s.answerText;
    state.answerComplex = s.answerComplex ? { re: s.answerComplex.re, im: s.answerComplex.im } : null;
    state.answerMatrix = s.answerMatrix ? s.answerMatrix.map((r) => r.slice()) : null;
    state.statType = s.statType;
    state.statFreq = s.statFreq;
    state.statData = JSON.parse(JSON.stringify(s.statData));
    state.statRow = s.statRow;
    state.statCol = s.statCol;
    state.statEditing = s.statEditing;
    state.statTail = s.statTail;
    updateIndicators();
    if (state.statEditor) renderStatEditor();
    else updateDisplay();
}

function pushUndo() {
    const stack = state.undoStack;
    const snap = snapshotState();
    const last = stack.length ? stack[stack.length - 1] : null;
    if (!last || JSON.stringify(last) !== JSON.stringify(snap)) {
        stack.push(snap);
    }
    state.redoStack = [];
}

function undoExpression() {
    if (!state.undoStack.length) return;
    state.redoStack.push(snapshotState());
    applySnapshot(state.undoStack.pop());
}

function redoExpression() {
    if (!state.redoStack.length) return;
    state.undoStack.push(snapshotState());
    applySnapshot(state.redoStack.pop());
}

function insertText(text, isOperator = false) {
    pushUndo();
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
        }));
    } catch (_) {}
}

function resetWorkState() {
    try { localStorage.removeItem(WORK_KEY); } catch (_) {}
    state.variables = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0 };
    state.memory = 0;
    state.answer = 0;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.lastResultText = '';
    state.expression = '';
    state.cursor = 0;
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

function openAppsMenu() {
    const insert = (text) => () => insertText(text, true);
    const evaluateItem = { label: 'Solve', run: () => evaluate() };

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

const modeNames = ['COMP', 'CPLX', 'STAT', 'BASE', 'EQN', 'TABLE', 'MATX', 'VCTR'];

const statTypeNames = ['1-VAR', 'A+BX', '_+CX²', 'ln X', 'e^X', 'A·B^X', 'A·X^B', '1/X'];

function isStatPaired() {
    return state.statType !== '1-VAR';
}

function correlation(s) {
    if (s.n < 2) return NaN;
    const meanX = s.sx / s.n;
    const meanY = s.sy / s.n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < s.xs.length; i++) {
        sxx += (s.xs[i] - meanX) ** 2;
        syy += (s.ys[i] - meanY) ** 2;
        sxy += (s.xs[i] - meanX) * (s.ys[i] - meanY);
    }
    const denom = Math.sqrt(sxx * syy);
    return denom ? sxy / denom : NaN;
}

function statExpanded() {
    const rows = state.statData || [];
    const xs = [], ys = [], fs = [];
    for (const row of rows) {
        const f = state.statFreq && Number.isFinite(row.f) && row.f > 0 ? row.f : 1;
        const n = Math.max(1, Math.round(f));
        for (let i = 0; i < n; i++) {
            xs.push(row.x);
            ys.push(row.y);
        }
    }
    return { xs, ys };
}

function statNumbers() {
    const { xs, ys } = statExpanded();
    const n = xs.length;
    let sx = 0, sx2 = 0, sx3 = 0, sx4 = 0;
    for (const x of xs) { sx += x; sx2 += x * x; sx3 += x * x * x; sx4 += x * x * x * x; }
    let sy = 0, sy2 = 0, sxy = 0, sx2y = 0;
    for (let i = 0; i < xs.length; i++) {
        const x = xs[i], y = ys[i];
        sy += y; sy2 += y * y; sxy += x * y; sx2y += x * x * y;
    }
    return { xs, ys, n, sx, sx2, sx3, sx4, sy, sy2, sxy, sx2y };
}

function statColumns() {
    const cols = [];
    cols.push('x');
    if (isStatPaired()) cols.push('y');
    if (state.statFreq) cols.push('f');
    return cols;
}

function statEnsureRow(index) {
    while (state.statData.length <= index) {
        state.statData.push({ x: 0, y: 0, f: 1 });
    }
}

function statCellText(row, col) {
    const cols = statColumns();
    const key = cols[col];
    if (key === undefined) return '';
    let text;
    if (state.statEditing && state.statRow === row && state.statCol === col) {
        text = state.statTail === '' ? '0' : state.statTail;
    } else {
        const r = state.statData[row];
        if (!r) text = '0';
        else {
            const v = r[key];
            text = Number.isFinite(v) ? String(v) : '0';
        }
    }
    // Visual cue: brackets mark the cell that is selected / being edited.
    if (state.statRow === row && state.statCol === col) {
        return `[${text}]`;
    }
    return text;
}

function renderStatEditor() {
    const cols = statColumns();
    const n = Math.max(1, state.statData.length);
    // Build a grid of visible rows (all rows, capped).
    const maxRows = 6;
    const start = Math.max(0, Math.min(state.statRow - Math.floor(maxRows / 2), Math.max(0, state.statData.length - maxRows)));
    const end = Math.min(state.statData.length, start + maxRows);
    const grid = [];
    for (let i = start; i < end; i++) {
        statEnsureRow(i);
        const row = [];
        row.push(String(i + 1));
        for (let c = 0; c < cols.length; c++) {
            row.push(statCellText(i, c));
        }
        grid.push(row);
    }
    if (grid.length === 0) {
        statEnsureRow(0);
        const row = ['1'];
        for (let c = 0; c < cols.length; c++) row.push(statCellText(0, c));
        grid.push(row);
    }
    const header = ['No', ...cols.map((c) => c.toUpperCase())];
    grid.unshift(header);
    const colName = (cols[state.statCol] || 'x').toUpperCase();
    const title = `STAT DATA ${state.statRow + 1}/${Math.max(1, state.statData.length)}  ${colName}`;
    updateDisplay(title, true, gridToLatex(grid), grid.length);
}

function openStatDataPrompt() {
    state.statEditor = true;
    state.statRow = Math.max(0, Math.min(state.statRow || 0, Math.max(0, state.statData.length - 1)));
    if (state.statData.length === 0) { state.statData = []; statEnsureRow(0); state.statRow = 0; }
    state.statCol = 0;
    state.statEditing = false;
    state.statTail = '';
    state.menu = null;
    state.shift = false; state.alpha = false; state.hyp = false;
    updateIndicators();
    renderStatEditor();
}

function openStatDataEditor() { openStatDataPrompt(); }

function closeStatEditor() {
    // Confirm any pending edit first.
    if (state.statEditing) {
        const cols = statColumns();
        const key = cols[state.statCol];
        statEnsureRow(state.statRow);
        const val = Number(state.statTail);
        if (Number.isFinite(val)) state.statData[state.statRow][key] = val;
        state.statEditing = false;
        state.statTail = '';
    }
    state.statEditor = false;
    saveWorkState();
    updateDisplay();
}

function statEditorConfirm() {
    pushUndo();
    const cols = statColumns();
    if (state.statEditing) {
        const key = cols[state.statCol];
        statEnsureRow(state.statRow);
        const val = Number(state.statTail);
        if (Number.isFinite(val)) state.statData[state.statRow][key] = val;
        state.statEditing = false;
        state.statTail = '';
    }
    // advance
    state.statCol++;
    if (state.statCol >= cols.length) {
        state.statCol = 0;
        state.statRow++;
        if (state.statRow >= state.statData.length) {
            state.statData.push({ x: 0, y: 0, f: 1 });
        }
    }
    statEnsureRow(state.statRow);
    saveWorkState();
    renderStatEditor();
}

function statEditorMove(dr, dc) {
    if (state.statEditing) statEditorConfirm();
    const cols = statColumns();
    if (dr > 0 && state.statRow >= state.statData.length - 1) {
        pushUndo();
        state.statData.push({ x: 0, y: 0, f: 1 });
    }
    const maxRow = Math.max(0, state.statData.length - 1);
    state.statRow = Math.max(0, Math.min(maxRow, state.statRow + dr));
    state.statCol = Math.max(0, Math.min(cols.length - 1, state.statCol + dc));
    statEnsureRow(state.statRow);
    renderStatEditor();
}

function handleStatEditorButton(action, value) {
    if (action === 'ac') {
        // AC exits editor (real calculator shows calculations).
        closeStatEditor();
        return;
    }
    if (action === 'mode') {
        closeStatEditor();
        if (state.shift) openSetupMenu(); else openModeMenu();
        return;
    }
    if (action === 'apps') {
        closeStatEditor();
        openAppsMenu();
        return;
    }
    if (action === 'replay-up') { statEditorMove(-1, 0); return; }
    if (action === 'replay-down') { statEditorMove(1, 0); return; }
    if (action === 'replay-left') { statEditorMove(0, -1); return; }
    if (action === 'replay-right') { statEditorMove(0, 1); return; }
    if (action === 'equals') { statEditorConfirm(); return; }
    if (action === 'del') {
        if (state.statEditing) {
            state.statTail = state.statTail.slice(0, -1);
            renderStatEditor();
            return;
        }
        // delete current row
        pushUndo();
        if (state.statData.length > 1) {
            state.statData.splice(state.statRow, 1);
            if (state.statRow >= state.statData.length) state.statRow = state.statData.length - 1;
        } else {
            state.statData[0] = { x: 0, y: 0, f: 1 };
        }
        statEnsureRow(state.statRow);
        saveWorkState();
        renderStatEditor();
        return;
    }
    if (value !== undefined && /^[0-9.]$/.test(value)) {
        if (!state.statEditing) { pushUndo(); state.statEditing = true; state.statTail = ''; }
        if (value === '.' && state.statTail.includes('.')) return;
        state.statTail += value;
        renderStatEditor();
        return;
    }
    if (value !== undefined && value === '-') {
        if (!state.statEditing) { pushUndo(); state.statEditing = true; state.statTail = ''; }
        if (state.statTail === '') state.statTail = '-';
        else if (state.statTail.startsWith('-')) state.statTail = state.statTail.slice(1);
        else state.statTail = '-' + state.statTail;
        renderStatEditor();
        return;
    }
    // ignore other actions
}

function openStatEditMenu() {
    openPagedMenu('EDIT', [
        { label: 'Ins', run: () => { pushUndo(); state.statData.splice(state.statRow || 0, 0, { x: 0, y: 0, f: 1 }); saveWorkState(); showSetting('Inserted row'); } },
        { label: 'Del-A', run: () => { state.statData = []; saveWorkState(); showSetting('All data cleared'); } },
    ]);
}

function openStatSumMenu() {
    const s = statNumbers();
    const paired = isStatPaired();
    const items = [
        { label: `Σx²=${formatResult(s.sx2)}`, run: () => showSetting(`Σx²=${formatResult(s.sx2)}`) },
        { label: `Σx=${formatResult(s.sx)}`, run: () => showSetting(`Σx=${formatResult(s.sx)}`) },
    ];
    if (paired) {
        items.push(
            { label: `Σy²=${formatResult(s.sy2)}`, run: () => showSetting(`Σy²=${formatResult(s.sy2)}`) },
            { label: `Σy=${formatResult(s.sy)}`, run: () => showSetting(`Σy=${formatResult(s.sy)}`) },
            { label: `Σxy=${formatResult(s.sxy)}`, run: () => showSetting(`Σxy=${formatResult(s.sxy)}`) },
            { label: `Σx³=${formatResult(s.sx3)}`, run: () => showSetting(`Σx³=${formatResult(s.sx3)}`) },
            { label: `Σx²y=${formatResult(s.sx2y)}`, run: () => showSetting(`Σx²y=${formatResult(s.sx2y)}`) },
            { label: `Σx⁴=${formatResult(s.sx4)}`, run: () => showSetting(`Σx⁴=${formatResult(s.sx4)}`) }
        );
    }
    openPagedMenu('SUM', items);
}

function openStatVarMenu() {
    const s = statNumbers();
    if (s.n === 0) { showSetting('Math ERROR'); return; }
    const meanX = s.sx / s.n;
    let ssx = 0;
    for (const x of s.xs) ssx += (x - meanX) ** 2;
    const popX = Math.sqrt(ssx / s.n);
    const sampX = s.n > 1 ? Math.sqrt(ssx / (s.n - 1)) : NaN;
    const items = [
        { label: `n=${s.n}`, run: () => showSetting(`n=${s.n}`) },
        { label: `x̄=${formatResult(meanX)}`, run: () => showSetting(`x̄=${formatResult(meanX)}`) },
        { label: `σx=${formatResult(popX)}`, run: () => showSetting(`σx=${formatResult(popX)}`) },
        { label: `sx=${Number.isFinite(sampX) ? formatResult(sampX) : 'Math ERROR'}`, run: () => showSetting(`sx=${Number.isFinite(sampX) ? formatResult(sampX) : 'Math ERROR'}`) },
    ];
    if (isStatPaired()) {
        const meanY = s.sy / s.n;
        let ssy = 0;
        for (const y of s.ys) ssy += (y - meanY) ** 2;
        const popY = Math.sqrt(ssy / s.n);
        const sampY = s.n > 1 ? Math.sqrt(ssy / (s.n - 1)) : NaN;
        items.push(
            { label: `ȳ=${formatResult(meanY)}`, run: () => showSetting(`ȳ=${formatResult(meanY)}`) },
            { label: `σy=${formatResult(popY)}`, run: () => showSetting(`σy=${formatResult(popY)}`) },
            { label: `sy=${Number.isFinite(sampY) ? formatResult(sampY) : 'Math ERROR'}`, run: () => showSetting(`sy=${Number.isFinite(sampY) ? formatResult(sampY) : 'Math ERROR'}`) }
        );
    }
    openPagedMenu('VAR', items);
}

function openStatMinMaxMenu() {
    const s = statNumbers();
    if (s.n === 0) { showSetting('Math ERROR'); return; }
    const sortedX = [...s.xs].sort((a, b) => a - b);
    const items = [
        { label: `minX=${formatResult(sortedX[0])}`, run: () => showSetting(`minX=${formatResult(sortedX[0])}`) },
        { label: `maxX=${formatResult(sortedX[sortedX.length - 1])}`, run: () => showSetting(`maxX=${formatResult(sortedX[sortedX.length - 1])}`) },
    ];
    if (!isStatPaired()) {
        const q1 = sortedX[Math.floor((sortedX.length - 1) / 4)];
        const med = sortedX[Math.floor((sortedX.length - 1) / 2)];
        const q3 = sortedX[Math.floor((3 * (sortedX.length - 1)) / 4)];
        items.push(
            { label: `Q1=${formatResult(q1)}`, run: () => showSetting(`Q1=${formatResult(q1)}`) },
            { label: `Med=${formatResult(med)}`, run: () => showSetting(`Med=${formatResult(med)}`) },
            { label: `Q3=${formatResult(q3)}`, run: () => showSetting(`Q3=${formatResult(q3)}`) }
        );
    } else {
        const sortedY = [...s.ys].sort((a, b) => a - b);
        items.push(
            { label: `minY=${formatResult(sortedY[0])}`, run: () => showSetting(`minY=${formatResult(sortedY[0])}`) },
            { label: `maxY=${formatResult(sortedY[sortedY.length - 1])}`, run: () => showSetting(`maxY=${formatResult(sortedY[sortedY.length - 1])}`) }
        );
    }
    openPagedMenu('MINMAX', items);
}

function solveLinear3(A, B) {
    const M = A.map((row, i) => [...row, B[i]]);
    const n = 3;
    for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
        if (Math.abs(M[pivot][col]) < 1e-12) return null;
        [M[col], M[pivot]] = [M[pivot], M[col]];
        const pv = M[col][col];
        for (let j = col; j <= n; j++) M[col][j] /= pv;
        for (let r = 0; r < n; r++) {
            if (r === col) continue;
            const factor = M[r][col];
            for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
        }
    }
    return [M[0][n], M[1][n], M[2][n]];
}

function openStatRegMenu() {
    if (!isStatPaired()) { showSetting('Reg: paired only'); return; }
    const s = statNumbers();
    if (s.n === 0) { showSetting('Math ERROR'); return; }
    const type = state.statType;
    let A = 0, B = 0, C = 0;
    let ok = true;
    if (type === 'A+BX' || type === '1/X') {
        let xs = s.xs;
        if (type === '1/X') xs = s.xs.map((x) => 1 / x);
        let sx = 0, sx2 = 0, sxy = 0;
        for (let i = 0; i < xs.length; i++) { sx += xs[i]; sx2 += xs[i] * xs[i]; sxy += xs[i] * s.ys[i]; }
        const denom = s.n * sx2 - sx * sx;
        if (Math.abs(denom) < 1e-12) ok = false;
        else { B = (s.n * sxy - sx * s.sy) / denom; A = (s.sy - B * sx) / s.n; }
    } else if (type === 'ln X') {
        const xs = s.xs.map((x) => Math.log(x));
        let sx = 0, sx2 = 0, sxy = 0;
        for (let i = 0; i < xs.length; i++) { sx += xs[i]; sx2 += xs[i] * xs[i]; sxy += xs[i] * s.ys[i]; }
        const denom = s.n * sx2 - sx * sx;
        if (Math.abs(denom) < 1e-12) ok = false;
        else { B = (s.n * sxy - sx * s.sy) / denom; A = (s.sy - B * sx) / s.n; }
    } else if (type === 'e^X') {
        const ys = s.ys.map((y) => Math.log(y));
        const sy = ys.reduce((a, b) => a + b, 0);
        const sxy = s.xs.reduce((acc, x, i) => acc + x * ys[i], 0);
        const sx2 = s.sx2;
        const denom = s.n * sx2 - s.sx * s.sx;
        if (Math.abs(denom) < 1e-12) ok = false;
        else { B = (s.n * sxy - s.sx * sy) / denom; A = Math.exp((sy - B * s.sx) / s.n); }
    } else if (type === 'A·B^X') {
        const ys = s.ys.map((y) => Math.log(y));
        const sy = ys.reduce((a, b) => a + b, 0);
        const sxy = s.xs.reduce((acc, x, i) => acc + x * ys[i], 0);
        const sx2 = s.sx2;
        const denom = s.n * sx2 - s.sx * s.sx;
        if (Math.abs(denom) < 1e-12) ok = false;
        else { B = (s.n * sxy - s.sx * sy) / denom; A = Math.exp((sy - B * s.sx) / s.n); B = Math.exp(B); }
    } else if (type === 'A·X^B') {
        const xs = s.xs.map((x) => Math.log(x));
        const ys = s.ys.map((y) => Math.log(y));
        const sx = xs.reduce((a, b) => a + b, 0);
        const sy = ys.reduce((a, b) => a + b, 0);
        const sxy = xs.reduce((acc, x, i) => acc + x * ys[i], 0);
        const sx2 = xs.reduce((acc, x) => acc + x * x, 0);
        const denom = s.n * sx2 - sx * sx;
        if (Math.abs(denom) < 1e-12) ok = false;
        else { B = (s.n * sxy - sx * sy) / denom; A = Math.exp((sy - B * sx) / s.n); }
    } else if (type === '_+CX²') {
        const A3 = solveLinear3(
            [[s.n, s.sx, s.sx2], [s.sx, s.sx2, s.sx3], [s.sx2, s.sx3, s.sx4]],
            [s.sy, s.sxy, s.sx2y]
        );
        if (!A3) ok = false; else { A = A3[0]; B = A3[1]; C = A3[2]; }
    } else {
        ok = false;
    }
    if (!ok || !Number.isFinite(A) || !Number.isFinite(B)) { showSetting('Math ERROR'); return; }
    const items = [
        { label: `A=${formatResult(A)}`, run: () => showSetting(`A=${formatResult(A)}`) },
        { label: `B=${formatResult(B)}`, run: () => showSetting(`B=${formatResult(B)}`) },
    ];
    if (type === '_+CX²') items.push({ label: `C=${formatResult(C)}`, run: () => showSetting(`C=${formatResult(C)}`) });
    else {
        const r = correlation(s);
        if (Number.isFinite(r)) items.push({ label: `r=${formatResult(r)}`, run: () => showSetting(`r=${formatResult(r)}`) });
    }
    items.push(
        { label: 'x̂', run: () => showSetting('x̂: enter x then Apps→Reg→x̂') },
        { label: 'ŷ', run: () => showSetting('ŷ: enter x then Apps→Reg→ŷ') }
    );
    openPagedMenu('REG', items);
}


function modePromptPages() {
    const items = modeNames.map((name, i) => `${i + 1}:${name}`);
    const pages = [];
    let page = [];
    for (const item of items) {
        const test = page.concat([item]);
        const width = test.join('  ').length;
        if (width > MENU_LINE_CHARS && page.length) {
            pages.push(page);
            page = [item];
        } else {
            page = test;
        }
    }
    if (page.length) pages.push(page);
    return pages.map((p) => `MODE  1-8 ?\n${p.join('  ')}`);
}

function openModeMenu() {
    openDigitPrompt(modePromptPages(), (digit) => {
        if (digit < 1 || digit > modeNames.length) return;
        state.mode = modeNames[digit - 1];
        saveWorkState();
        updateIndicators();
        if (state.mode === 'STAT') {
            openStatTypeMenu();
        } else {
            showSetting(`Mode: ${state.mode}`);
        }
    });
}

function openStatTypeMenu() {
    const items = statTypeNames.map((name, i) => ({
        label: `${i + 1}: ${name}`,
        run: () => {
            pushUndo();
            state.statType = name;
            saveWorkState();
            openStatDataPrompt();
        },
    }));
    // Single page so digits 1-8 select directly.
    state.menu = { title: 'STAT TYPE', pages: [items], page: 0 };
    state.shift = false; state.alpha = false; state.hyp = false;
    updateIndicators();
    renderMenu();
}

function getActiveNumericTarget() {
    const raw = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
    if (!raw) return NaN;
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) return Number(raw);
    try { return evaluateSafe(raw); } catch (_) { return NaN; }
}

function convertBase(base) {
    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) return;
    const text = Math.trunc(value).toString(base).toUpperCase();
    state.expression = text;
    state.lastResultText = text;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    updateDisplay(`${formatResult(value)}\n= ${text}`);
    showSetting(`Base ${base}`);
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
        pushUndo();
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
        pushUndo();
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
    negate: () => {
        if (state.shift && state.mode === 'CPLX') {
            insertText('∠', true);
            return;
        }
        insertText(state.shift ? '^(-1)' : '(-', state.shift);
    },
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
    mode: openModeMenu,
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
    apps: openAppsMenu,
    convt: startConversion,
};

function handleButton(action, value) {
    // OFF: the keypad sleeps until ON is pressed.
    if (state.off) {
        if (action === 'on') actionHandlers.on();
        return;
    }

    if (action === 'reset') {
        resetWorkState();
        resetModifiers();
        return;
    }

    if (action === 'help') {
        showSetting('Help: MODE opens modes, Apps opens tools, Shift+MODE setup, Alpha+AC reset, Ctrl+Z undo');
        resetModifiers();
        return;
    }

    if (state.statEditor) {
        handleStatEditorButton(action, value);
        resetModifiers();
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
        } else if (action === 'replay-up' || action === 'replay-down' || action === 'replay-left' || action === 'replay-right') {
            const step = (action === 'replay-down' || action === 'replay-right') ? 1 : -1;
            if (menu.onDigit && Array.isArray(menu.digitPages) && menu.digitPages.length > 1) {
                menu.page = Math.max(0, Math.min(menu.digitPages.length - 1, (menu.page || 0) + step));
                renderMenu();
            } else if (menu.pages && menu.pages.length > 1) {
                menu.page = Math.max(0, Math.min(menu.pages.length - 1, menu.page + step));
                renderMenu();
            }
        } else if (action === 'ac' || action === 'del' || action === 'apps') {
            state.menu = null;
            state.justEvaluated = false;
            updateDisplay();
        } else if (action === 'mode') {
            state.menu = null;
            state.justEvaluated = false;
            updateDisplay();
            if (state.shift) openSetupMenu();
            else openModeMenu();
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

    if (state.alpha && action === 'ac') {
        resetWorkState();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'calc') {
        evaluate();
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'calc') {
        evaluate();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'add') {
        insertText('Pol(', true);
        resetModifiers();
        return;
    }

    if (state.shift && action === 'sub') {
        insertText('Rec(', true);
        resetModifiers();
        return;
    }

    if (state.shift && action === 'fraction') {
        mixedFraction();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'sd') {
        // d/c is the same conversion as F↔D.
        actionHandlers.sd();
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'log') {
        insertText('log(', true);
        resetModifiers();
        return;
    }

    // In BASE mode the base labels switch the active base.
    if (state.mode === 'BASE' && (action === 'sqrt' || action === 'power' || action === 'square' || action === 'fraction')) {
        if (action === 'sqrt') { state.base = 'HEX'; convertBase(16); }
        else if (action === 'power') { state.base = 'BIN'; convertBase(2); }
        else if (action === 'square') { state.base = 'OCT'; convertBase(8); }
        else if (action === 'fraction') { state.base = 'DEC'; convertBase(10); }
        saveWorkState();
        resetModifiers();
        return;
    }

    // BASE mode: hex digits A-F on the alpha-labelled keys.
    if (state.mode === 'BASE' && state.base === 'HEX') {
        const hexMap = { negate: 'A', dms: 'B', hyp: 'C', sin: 'D', cos: 'E', tan: 'F' };
        if (hexMap[action]) {
            insertText(hexMap[action], true);
            resetModifiers();
            return;
        }
    }

    // BASE mode: disable floating-point functions.
    if (state.mode === 'BASE' && (action === 'log' || action === 'ln' || action === 'exp')) {
        resetModifiers();
        return;
    }

    // BASE mode: digit validation.
    if (state.mode === 'BASE' && value !== undefined && /^[0-9]$/.test(value)) {
        const digit = Number(value);
        const ok = state.base === 'BIN' ? digit <= 1
            : state.base === 'OCT' ? digit <= 7
            : state.base === 'DEC' ? true
            : true;
        if (!ok) { resetModifiers(); return; }
    }

    if (state.shift && action === 'mode') {
        openSetupMenu();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'apps') {
        insertText('[');
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'apps') {
        insertText(']');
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
    if (e.ctrlKey || e.metaKey) {
        if (key === 'z' && !e.shiftKey) { e.preventDefault(); undoExpression(); return; }
        if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redoExpression(); return; }
    }
    if ((key >= '0' && key <= '9') || key === '.') return handleButton(undefined, key);
    if (key === '[' || key === ']' || key === ',') return insertText(key);
    if (key === 'ArrowUp') { handleButton('replay-up'); return; }
    if (key === 'ArrowDown') { handleButton('replay-down'); return; }
    if (key === 'ArrowLeft') { handleButton('replay-left'); return; }
    if (key === 'ArrowRight') { handleButton('replay-right'); return; }
    if (key in keyMap) {
        if (key === '/' || key === 'Enter' || key === '=') e.preventDefault();
        handleButton(keyMap[key]);
    }
});

loadWorkState();
updateIndicators();
updateDisplay();
