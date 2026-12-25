// ========== CE HUB - Cess 01 CALCULATOR ENGINE ==========
// Removed public API: setTheme / initTheme and #theme-toggle listener (no longer present in UI).

const display = document.getElementById('display');
const displayKatex = document.getElementById('display-katex');
const casioText = document.getElementById('casiotext');
const shiftIndicator = document.getElementById('shift-indicator');
const alphaIndicator = document.getElementById('alpha-indicator');
const hypIndicator = document.getElementById('hyp-indicator');
const degIndicator = document.getElementById('deg-indicator');
const radIndicator = document.getElementById('rad-indicator');
const mIndicator = document.getElementById('m-indicator');

const REFERENCE_EXPR = '\\int_{0}^{\\frac{\\pi}{4}} \\cos(x)^{-2}\\,dx';
const REFERENCE_RESULT = '1';

let expression = '';
let lastResultText = '';
let justEvaluated = false;
let showReferenceDemo = true;
let answer = 0;
let memory = 0;
let shiftMode = false;
let alphaMode = false;
let degMode = false;
let hypMode = false;
let history = [];
let historyIndex = -1;

if (casioText) {
    setTimeout(() => {
        casioText.classList.add('hidden');
        updateDisplay();
    }, 2500);
}

function updateIndicators() {
    shiftIndicator.classList.toggle('active', shiftMode);
    alphaIndicator.classList.toggle('active', alphaMode);
    hypIndicator.classList.toggle('active', hypMode);
    degIndicator.classList.toggle('active', degMode);
    radIndicator.classList.toggle('active', !degMode);
    mIndicator.classList.toggle('active', memory !== 0);

    document.querySelectorAll('.button3').forEach(btn => {
        btn.classList.toggle('active-shift', shiftMode && btn.dataset.action === 'shift');
        btn.classList.toggle('active-alpha', alphaMode && btn.dataset.action === 'alpha');
    });
}

function resetModifiers() {
    shiftMode = false;
    alphaMode = false;
    hypMode = false;
    updateIndicators();
}

function expressionToLatex(expr) {
    return expr
        .replace(/×10\^\(/g, '\\times 10^{')
        .replace(/×/g, '\\times ')
        .replace(/÷/g, '\\div ')
        .replace(/−/g, '-')
        .replace(/π/g, '\\pi')
        .replace(/√\(/g, '\\sqrt{')
        .replace(/∛\(/g, '\\sqrt[3]{')
        .replace(/sin\(/g, '\\sin(')
        .replace(/cos\(/g, '\\cos(')
        .replace(/tan\(/g, '\\tan(')
        .replace(/log\(/g, '\\log(')
        .replace(/ln\(/g, '\\ln(')
        .replace(/²/g, '^{2}')
        .replace(/³/g, '^{3}');
}

function renderKatexDisplay(exprLatex, resultLatex = '') {
    if (!displayKatex) return;

    if (typeof window.katex === 'undefined') {
        displayKatex.innerHTML = `<div class="katex-plain">${resultLatex ? `${exprLatex}\n= ${resultLatex}` : exprLatex}</div>`;
        return;
    }

    const exprHtml = `<div class="katex-expr" id="katex-expr-node"></div>`;
    const resultHtml = resultLatex ? `<div class="katex-result" id="katex-result-node"></div>` : '';
    displayKatex.innerHTML = exprHtml + resultHtml;

    try {
        window.katex.render(exprLatex, document.getElementById('katex-expr-node'), {
            throwOnError: false,
            displayMode: true
        });
        if (resultLatex) {
            window.katex.render(resultLatex, document.getElementById('katex-result-node'), {
                throwOnError: false,
                displayMode: false
            });
        }
    } catch (_) {
        displayKatex.innerHTML = `<div class="katex-plain">${resultLatex ? `${exprLatex}\n= ${resultLatex}` : exprLatex}</div>`;
    }
}

function updateDisplay(overrideText = null) {
    if (overrideText !== null) {
        display.value = overrideText;
        if (overrideText === 'Math ERROR' || overrideText === 'Syntax ERROR') {
            renderKatexDisplay(`\\text{${overrideText}}`);
        } else if (overrideText.includes('\n= ')) {
            const [exprPart, resPart] = overrideText.split('\n= ');
            renderKatexDisplay(expressionToLatex(exprPart), expressionToLatex(resPart));
        } else {
            renderKatexDisplay(expressionToLatex(overrideText));
        }
        return;
    }

    if (expression === '' && showReferenceDemo) {
        display.value = '0';
        renderKatexDisplay(REFERENCE_EXPR, REFERENCE_RESULT);
        return;
    }

    const current = expression === '' ? '0' : expression;
    display.value = current;
    renderKatexDisplay(expressionToLatex(current));
}

function toRadians(deg) {
    return (deg * Math.PI) / 180;
}

function toDegrees(rad) {
    return (rad * 180) / Math.PI;
}

function factorial(n) {
    if (!Number.isFinite(n) || n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
}

function permutations(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) return NaN;
    return factorial(n) / factorial(n - r);
}

function combinations(n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) return NaN;
    return permutations(n, r) / factorial(r);
}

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
        if (Math.abs(x - whole) < tolerance) {
            return { num: sign * num, den };
        }
        x = 1 / (x - whole);
        a = c; b = d; c = num; d = den;
    }
    return null;
}

function formatResult(value) {
    if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
        return 'Error';
    }
    if (Math.abs(value) > 1e10 || (Math.abs(value) < 1e-6 && value !== 0)) {
        return value.toExponential(6);
    }
    const rounded = Number(value.toPrecision(12));
    return String(rounded);
}

// === SAFE TOKENIZER & RECURSIVE-DESCENT PARSER ===
function normalizeExpression(expr) {
    return expr
        .replace(/×10\^\(/g, '*10^(')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/²/g, '^2')
        .replace(/³/g, '^3')
        .replace(/π/g, 'pi')
        .replace(/Ans/g, 'ans')
        .replace(/M/g, 'mem');
}

function tokenize(input) {
    const tokens = [];
    let i = 0;
    const str = input.replace(/\s+/g, '');

    while (i < str.length) {
        const ch = str[i];

        if ((ch >= '0' && ch <= '9') || ch === '.') {
            let num = ch;
            i++;
            while (i < str.length && ((str[i] >= '0' && str[i] <= '9') || str[i] === '.')) {
                num += str[i++];
            }
            if ((num.match(/\./g) || []).length > 1) throw new Error('Syntax');
            tokens.push({ type: 'num', value: Number(num) });
            continue;
        }

        if (/[a-zA-Z√∛]/.test(ch)) {
            let ident = ch;
            i++;
            while (i < str.length && /[a-zA-Z0-9_]/.test(str[i])) {
                ident += str[i++];
            }
            tokens.push({ type: 'ident', value: ident });
            continue;
        }

        if ('+-*/^(),!'.includes(ch)) {
            tokens.push({ type: 'op', value: ch });
            i++;
            continue;
        }

        throw new Error('Syntax');
    }

    return tokens;
}

function evaluateSafe(rawExpr) {
    const tokens = tokenize(normalizeExpression(rawExpr));
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr() {
        let value = parseTerm();
        while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            const right = parseTerm();
            value = op === '+' ? value + right : value - right;
        }
        return value;
    }

    function parseTerm() {
        let value = parsePower();
        while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
            const op = consume().value;
            const right = parsePower();
            value = op === '*' ? value * right : value / right;
        }
        return value;
    }

    function parsePower() {
        let value = parseUnary();
        if (peek() && peek().type === 'op' && peek().value === '^') {
            consume();
            const exp = parsePower();
            value = Math.pow(value, exp);
        }
        return value;
    }

    function parseUnary() {
        if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            const val = parseUnary();
            return op === '-' ? -val : val;
        }
        return parsePostfix();
    }

    function parsePostfix() {
        let value = parsePrimary();
        while (peek() && peek().type === 'op' && peek().value === '!') {
            consume();
            value = factorial(value);
        }
        return value;
    }

    function parsePrimary() {
        const tok = peek();
        if (!tok) throw new Error('Syntax');

        if (tok.type === 'num') {
            consume();
            return tok.value;
        }

        if (tok.type === 'op' && tok.value === '(') {
            consume();
            const val = parseExpr();
            if (!peek() || peek().type !== 'op' || peek().value !== ')') {
                throw new Error('Syntax');
            }
            consume();
            return val;
        }

        if (tok.type === 'ident') {
            consume();
            const name = tok.value;

            if (name === 'pi') return Math.PI;
            if (name === 'e') return Math.E;
            if (name === 'ans') return answer;
            if (name === 'mem') return memory;

            if (!peek() || peek().type !== 'op' || peek().value !== '(') {
                throw new Error('Syntax');
            }
            consume();
            const args = [];
            if (!(peek() && peek().type === 'op' && peek().value === ')')) {
                args.push(parseExpr());
                while (peek() && peek().type === 'op' && peek().value === ',') {
                    consume();
                    args.push(parseExpr());
                }
            }
            if (!peek() || peek().type !== 'op' || peek().value !== ')') {
                throw new Error('Syntax');
            }
            consume();

            const a = args[0];
            const b = args[1];

            switch (name) {
                case '√': return Math.sqrt(a);
                case '∛': return Math.cbrt(a);
                case 'abs': return Math.abs(a);
                case 'log': return Math.log10(a);
                case 'ln': return Math.log(a);
                case 'sin': return Math.sin(degMode ? toRadians(a) : a);
                case 'cos': return Math.cos(degMode ? toRadians(a) : a);
                case 'tan': return Math.tan(degMode ? toRadians(a) : a);
                case 'asin': return degMode ? toDegrees(Math.asin(a)) : Math.asin(a);
                case 'acos': return degMode ? toDegrees(Math.acos(a)) : Math.acos(a);
                case 'atan': return degMode ? toDegrees(Math.atan(a)) : Math.atan(a);
                case 'sinh': return Math.sinh(a);
                case 'cosh': return Math.cosh(a);
                case 'tanh': return Math.tanh(a);
                case 'P': return permutations(a, b);
                case 'C': return combinations(a, b);
                default: throw new Error('Syntax');
            }
        }

        throw new Error('Syntax');
    }

    const result = parseExpr();
    if (pos !== tokens.length) throw new Error('Syntax');
    return result;
}

function evaluate() {
    if (!expression.trim()) return;

    showReferenceDemo = false;
    history.push(expression);
    historyIndex = history.length;

    try {
        const result = evaluateSafe(expression);
        const formatted = formatResult(result);
        if (formatted === 'Error') {
            updateDisplay('Math ERROR');
            justEvaluated = true;
            return;
        }
        answer = result;
        lastResultText = formatted;
        justEvaluated = true;
        updateDisplay(`${expression}\n= ${formatted}`);
    } catch (_) {
        updateDisplay('Syntax ERROR');
        justEvaluated = true;
    }
}

function insertText(text, isOperator = false) {
    showReferenceDemo = false;
    if (justEvaluated) {
        expression = isOperator && lastResultText && lastResultText !== 'Error'
            ? `${lastResultText}${text}`
            : text;
        justEvaluated = false;
    } else {
        expression += text;
    }
    updateDisplay();
}

function nudgeCaret(delta) {
    display.focus();
    const start = display.selectionStart ?? display.value.length;
    const next = Math.max(0, Math.min(display.value.length, start + delta));
    display.setSelectionRange(next, next);
}

function getActiveNumericTarget() {
    const raw = (justEvaluated && lastResultText ? lastResultText : expression).trim();
    if (!raw) return NaN;
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) return Number(raw);
    try {
        return evaluateSafe(raw);
    } catch (_) {
        return NaN;
    }
}

function handleButton(action, value) {
    if (action === 'shift') {
        shiftMode = !shiftMode;
        alphaMode = false;
        updateIndicators();
        return;
    }

    if (action === 'alpha') {
        alphaMode = !alphaMode;
        shiftMode = false;
        updateIndicators();
        return;
    }

    if (action === 'hyp') {
        hypMode = !hypMode;
        updateIndicators();
        return;
    }

    if (value !== undefined) {
        if (alphaMode) {
            if (value === '.') insertText('i');
            resetModifiers();
            return;
        }

        if (shiftMode && value === '.') {
            insertText(String(Math.random()));
            resetModifiers();
            return;
        }

        insertText(value);
        resetModifiers();
        return;
    }

    switch (action) {
        case 'on':
            expression = '';
            lastResultText = '';
            justEvaluated = false;
            showReferenceDemo = true;
            answer = 0;
            memory = 0;
            resetModifiers();
            updateDisplay();
            break;

        case 'ac':
        case 'ca':
            expression = '';
            lastResultText = '';
            justEvaluated = false;
            showReferenceDemo = false;
            resetModifiers();
            updateDisplay();
            break;

        case 'del':
            showReferenceDemo = false;
            justEvaluated = false;
            expression = expression.slice(0, -1);
            resetModifiers();
            updateDisplay();
            break;

        case 'replay':
        case 'replay-up':
            if (history.length > 0) {
                showReferenceDemo = false;
                historyIndex = Math.max(0, historyIndex - 1);
                expression = history[historyIndex];
                justEvaluated = false;
                updateDisplay();
            }
            resetModifiers();
            break;

        case 'replay-down':
            if (history.length > 0) {
                showReferenceDemo = false;
                historyIndex = Math.min(history.length - 1, historyIndex + 1);
                expression = history[historyIndex];
                justEvaluated = false;
                updateDisplay();
            }
            resetModifiers();
            break;

        case 'replay-left':
            nudgeCaret(-1);
            resetModifiers();
            break;

        case 'replay-right':
            nudgeCaret(1);
            resetModifiers();
            break;

        case 'equals':
        case 'calc':
            evaluate();
            resetModifiers();
            break;

        case 'add':
            insertText('+', true);
            resetModifiers();
            break;

        case 'sub':
            insertText('−', true);
            resetModifiers();
            break;

        case 'mul':
            insertText(shiftMode ? 'P(' : '×', !shiftMode);
            resetModifiers();
            break;

        case 'div':
            insertText(shiftMode ? 'C(' : '÷', !shiftMode);
            resetModifiers();
            break;

        case 'ans':
            if (shiftMode) {
                degMode = !degMode;
                updateIndicators();
            } else {
                insertText('Ans');
            }
            resetModifiers();
            break;

        case 'exp':
            insertText(alphaMode ? 'e' : shiftMode ? 'π' : '×10^(');
            resetModifiers();
            break;

        case 'negate':
            insertText(shiftMode ? '^(-1)' : '(-');
            resetModifiers();
            break;

        case 'lparen':
            insertText('(');
            resetModifiers();
            break;

        case 'rparen':
            insertText(')');
            resetModifiers();
            break;

        case 'square':
            insertText(shiftMode ? '³' : '²', true);
            resetModifiers();
            break;

        case 'power':
            insertText(shiftMode ? '!' : '^(', true);
            resetModifiers();
            break;

        case 'sqrt':
            insertText(shiftMode ? '∛(' : '√(');
            resetModifiers();
            break;

        case 'abs':
            insertText('abs(');
            resetModifiers();
            break;

        case 'fraction':
            insertText('/');
            resetModifiers();
            break;

        case 'apps':
        case 'convt':
            resetModifiers();
            break;

        case 'log':
            insertText(shiftMode ? '10^(' : 'log(');
            resetModifiers();
            break;

        case 'ln':
            insertText(shiftMode ? 'e^(' : 'ln(');
            resetModifiers();
            break;

        case 'sin':
            insertText(shiftMode ? 'asin(' : hypMode ? 'sinh(' : 'sin(');
            resetModifiers();
            break;

        case 'cos':
            insertText(shiftMode ? 'acos(' : hypMode ? 'cosh(' : 'cos(');
            resetModifiers();
            break;

        case 'tan':
            insertText(shiftMode ? 'atan(' : hypMode ? 'tanh(' : 'tan(');
            resetModifiers();
            break;

        case 'sd': {
            const target = (justEvaluated && lastResultText ? lastResultText : expression).trim();
            if (!target) break;

            if (target.includes('/')) {
                try {
                    const val = evaluateSafe(target);
                    expression = formatResult(val);
                    lastResultText = expression;
                    updateDisplay(expression);
                } catch (_) {}
            } else {
                const num = getActiveNumericTarget();
                if (Number.isFinite(num)) {
                    const frac = decimalToFraction(num);
                    if (frac && frac.den > 1) {
                        const fracText = `${frac.num}/${frac.den}`;
                        expression = fracText;
                        lastResultText = fracText;
                        updateDisplay(fracText);
                    }
                }
            }
            resetModifiers();
            break;
        }

        case 'mplus':
            memory += shiftMode ? -answer : answer;
            updateIndicators();
            resetModifiers();
            break;

        case 'rcl':
            if (shiftMode) {
                memory = answer;
                updateIndicators();
            } else {
                insertText('M');
            }
            resetModifiers();
            break;

        case 'eng': {
            const num = getActiveNumericTarget();
            if (Number.isFinite(num)) {
                const engText = num.toExponential(3);
                expression = engText;
                lastResultText = engText;
                updateDisplay(engText);
            }
            resetModifiers();
            break;
        }

        case 'mode':
        case 'dms':
            degMode = !degMode;
            updateIndicators();
            resetModifiers();
            break;
    }
}

document.querySelectorAll('.btn, .dpad-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        handleButton(btn.dataset.action, btn.dataset.value);
    });
});

document.addEventListener('keydown', (e) => {
    const key = e.key;
    if (key >= '0' && key <= '9') handleButton(undefined, key);
    else if (key === '.') handleButton(undefined, '.');
    else if (key === '+') handleButton('add');
    else if (key === '-') handleButton('sub');
    else if (key === '*') handleButton('mul');
    else if (key === '/') { e.preventDefault(); handleButton('div'); }
    else if (key === 'Enter' || key === '=') { e.preventDefault(); handleButton('equals'); }
    else if (key === 'Escape') handleButton('ac');
    else if (key === 'Backspace') handleButton('del');
    else if (key === '(') handleButton('lparen');
    else if (key === ')') handleButton('rparen');
    else if (key === '^') handleButton('power');
});

updateIndicators();
updateDisplay();
