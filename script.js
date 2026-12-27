// ========== CE HUB - Cess-01 CALCULATOR ENGINE ==========

const el = (id) => document.getElementById(id);

const display = el('display');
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

function updateDisplay(overrideText = null) {
    display.value = overrideText !== null ? overrideText : (state.expression || '0');

    if (overrideText === null) {
        const pos = Math.max(0, Math.min(state.cursor, state.expression.length));
        try { display.setSelectionRange(pos, pos); } catch (_) {}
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

function normalizeExpression(expr) {
    return expr
        .replace(/(\d+(?:\.\d+)?)°(?:(\d+(?:\.\d+)?)′)?(?:(\d+(?:\.\d+)?)″)?/g,
            (_, deg, min, sec) => `(${deg}+${min || 0}/60+${sec || 0}/3600)`)
        .replace(/(\d+(?:\.\d+)?)\u2044(\d+(?:\.\d+)?)\u2044(\d+(?:\.\d+)?)/g, '($1+$2/$3)')
        .replace(/(\d+(?:\.\d+)?)\u2044(\d+(?:\.\d+)?)/g, '($1/$2)')
        .replace(/×10\^\(/g, '*10^(')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/\^\(-1\)/g, '^(-1)')
        .replace(/²/g, '^2')
        .replace(/³/g, '^3')
        .replace(/π/g, 'pi')
        .replace(/Ans/g, 'ans')
        .replace(/M/g, 'mem');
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
            while (i < str.length && /[a-zA-Z0-9_]/.test(str[i])) ident += str[i++];
            tokens.push({ type: 'ident', value: ident });
        } else if ('+-*/^(),!'.includes(ch)) {
            tokens.push({ type: 'op', value: ch });
            i++;
        } else {
            throw new Error('Syntax');
        }
    }

    return tokens;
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
            const constants = { pi: Math.PI, e: Math.E, ans: state.answer, mem: state.memory };
            if (name in constants) return constants[name];

            if (peek()?.type !== 'op' || peek().value !== '(') throw new Error('Syntax');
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

    try {
        const result = evaluateSafe(state.expression);
        const formatted = formatResult(result);

        if (formatted === 'Error') {
            state.lastResultText = 'Error';
            updateDisplay('Math ERROR');
            state.justEvaluated = true;
            return;
        }

        state.answer = result;
        state.lastResultText = formatted;
        state.justEvaluated = true;
        state.cursor = state.expression.length;
        state.engExponent = null;
        updateDisplay(`${state.expression}\n= ${formatted}`);
    } catch (_) {
        state.lastResultText = 'Error';
        updateDisplay('Syntax ERROR');
        state.justEvaluated = true;
    }
}

function insertText(text, isOperator = false) {
    state.menu = null;
    state.engExponent = null;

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
        state.expression = state.expression.slice(0, at) + text + state.expression.slice(at);
        state.cursor = at + text.length;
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
const unitConversions = [
    { label: 'in→cm', factor: 2.54 },
    { label: 'ft→m', factor: 0.3048 },
    { label: 'yd→m', factor: 0.9144 },
    { label: 'mile→km', factor: 1.609344 },
    { label: 'n mile→m', factor: 1852 },
    { label: 'acre→m²', factor: 4046.8564224 },
    { label: 'gal(US)→L', factor: 3.785411784 },
    { label: 'gal(UK)→L', factor: 4.54609 },
    { label: 'oz→g', factor: 28.349523125 },
    { label: 'lb→kg', factor: 0.45359237 },
];

function showSetting(text) {
    updateDisplay(state.expression ? `${state.expression}\n${text}` : text);
}

function openMenu(title, labels, onSelect, options = {}) {
    const base = options.base ?? 0;
    state.menu = { labels, onSelect, base };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();

    const lines = [];
    for (let i = 0; i < labels.length; i += 5) {
        lines.push(labels.slice(i, i + 5).map((label, j) => `${i + j + base}:${label}`).join('  '));
    }
    updateDisplay(`${title}\n${lines.join('\n')}`);
}

function openDigitPrompt(title, onDigit) {
    state.menu = { labels: [], onSelect: null, base: 0, onDigit };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    updateDisplay(title);
}

// === SET-UP (MODE key) ===
const angleNames = ['DEG', 'RAD', 'GRA'];

function setAngle(unit) {
    state.angle = unit;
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
    const labels = ['FIX', 'SCI', 'NORM', 'DEG', 'RAD', 'GRA'];

    const handlers = [
        () => openDigitPrompt('FIX  0-9 ?', (digit) => {
            state.numberFormat = 'FIX';
            state.fixDigits = digit;
            showSetting(`Fix ${digit}`);
        }),
        () => openDigitPrompt('SCI  0-9 ?', (digit) => {
            state.numberFormat = 'SCI';
            state.sciDigits = digit;
            showSetting(`Sci ${digit}`);
        }),
        () => openMenu('NORM', ['Norm1', 'Norm2'], (index) => {
            state.numberFormat = 'NORM';
            state.normMode = index + 1;
            showSetting(`Norm ${index + 1}`);
        }, { base: 1 }),
        () => setAngle('DEG'),
        () => setAngle('RAD'),
        () => setAngle('GRA'),
    ];

    openMenu(title, labels, (index) => handlers[index](), { base: 1 });
}

function applyConversion(index) {
    const conv = unitConversions[index];
    const value = getActiveNumericTarget();
    if (!conv || !Number.isFinite(value)) { updateDisplay(); return; }

    const result = value * conv.factor;
    const text = formatResult(result);
    state.expression = text;
    state.lastResultText = text;
    state.answer = result;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    updateDisplay(`${conv.label}  ${formatResult(value)}\n= ${text}`);
}

function getActiveNumericTarget() {
    const raw = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
    if (!raw) return NaN;
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) return Number(raw);
    try { return evaluateSafe(raw); } catch (_) { return NaN; }
}

const trigAction = (base) =>
    state.shift ? `a${base}(` : state.hyp ? `${base}h(` : `${base}(`;

const actionHandlers = {
    on: () => {
        state.expression = '';
        state.lastResultText = '';
        state.justEvaluated = false;
        state.answer = 0;
        state.memory = 0;
        state.cursor = 0;
        state.menu = null;
        state.engExponent = null;
        updateDisplay();
    },
    ac: () => {
        state.expression = '';
        state.lastResultText = '';
        state.justEvaluated = false;
        state.cursor = 0;
        state.menu = null;
        state.engExponent = null;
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
        }
        updateIndicators();
    },
    rcl: () => {
        if (state.shift) {
            const value = getActiveNumericTarget();
            if (Number.isFinite(value)) state.memory = value;
            updateIndicators();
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
        state.justEvaluated = true;
        state.cursor = text.length;
        updateDisplay(text);
    },
    mode: openSetupMenu,
    dms: () => {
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
            state.justEvaluated = true;
            state.cursor = text.length;
            updateDisplay(`${current}\n= ${text}`);
        } else {
            const text = decimalToDms(value);
            state.lastResultText = text;
            state.answer = value;
            state.justEvaluated = true;
            state.cursor = state.expression.length;
            updateDisplay(`${current}\n= ${text}`);
        }
        state.engExponent = null;
    },
    apps: () => {},
    convt: () => openMenu('CONVT', unitConversions.map((conv) => conv.label), applyConversion),
};

function handleButton(action, value) {
    if (state.menu) {
        const menu = state.menu;
        if (value !== undefined && /^[0-9]$/.test(value)) {
            const digit = Number(value);
            state.menu = null;
            if (menu.onDigit) {
                menu.onDigit(digit);
            } else {
                const index = digit - (menu.base || 0);
                if (menu.labels[index] !== undefined) menu.onSelect(index);
                else updateDisplay();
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

    if (action === 'hyp') {
        state.hyp = !state.hyp;
        updateIndicators();
        return;
    }

    if (value !== undefined) {
        if (state.alpha && value === '.') insertText('i');
        else if (state.shift && value === '.') insertText(String(Math.random()));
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
    if (key in keyMap) {
        if (key === '/' || key === 'Enter' || key === '=') e.preventDefault();
        handleButton(keyMap[key]);
    }
});

updateIndicators();
updateDisplay();
