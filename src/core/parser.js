function normalizeExpression(expr) {
    return CalcSyntax.convert(expr, 'eval');
}

function isAsciiDigit(ch) {
    return ch >= '0' && ch <= '9';
}

function isIdentifierStart(ch) {
    return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '√' || ch === '∛';
}

function isIdentifierPart(ch) {
    return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function tokenize(input) {
    const tokens = [];
    const str = input.replace(/\s+/g, '');
    let i = 0;

    while (i < str.length) {
        const ch = str[i];

        if (isAsciiDigit(ch) || ch === '.') {
            let num = '';
            let dotCount = 0;
            while (i < str.length && (isAsciiDigit(str[i]) || str[i] === '.')) {
                if (str[i] === '.') {
                    dotCount++;
                    if (dotCount > 1) throw new Error('Syntax');
                }
                num += str[i++];
            }

            // Support scientific notation: 1e3, 1.2e+3, 1.2E-3
            if (i < str.length && (str[i] === 'e' || str[i] === 'E')) {
                let j = i + 1;
                if (j < str.length && (str[j] === '+' || str[j] === '-')) j++;
                if (j < str.length && isAsciiDigit(str[j])) {
                    let expPart = str[i++];
                    if (i < str.length && (str[i] === '+' || str[i] === '-')) expPart += str[i++];
                    while (i < str.length && isAsciiDigit(str[i])) expPart += str[i++];
                    num += expPart;
                }
            }

            const numericValue = Number(num);
            if (!Number.isFinite(numericValue)) throw new Error('Syntax');
            tokens.push({ type: 'num', value: numericValue });
        } else if (isIdentifierStart(ch)) {
            let ident = ch;
            i++;
            while (i < str.length && isIdentifierPart(str[i])) ident += str[i++];
            for (const part of splitJoinedName(ident)) tokens.push({ type: 'ident', value: part });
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
    'Pol', 'Rec', 'lcm', 'gcd', 'iRand', 'logb', 'mod', 'Max', 'Min',
    'Q', 'R', 't', 'ROUND', 'round', 'Qr', 'Abs', 'Arg', 'Conjg', 'Real', 'Imag',
]);

// "Xsin(X)" or "XY" is typed without a × key. Split a letter run into the
// variable letters and the name after them, so implicit multiplication works.
const constantNames = new Set(['pi', 'e', 'ans', 'preans', 'mem']);

function splitJoinedName(ident) {
    if (ident.length <= 1) return [ident];
    const known = (name) => functionNames.has(name) || constantNames.has(name);
    if (known(ident)) return [ident];
    const parts = [];
    let rest = ident;
    while (rest.length > 1) {
        if (known(rest)) { parts.push(rest); rest = ''; break; }
        const head = rest[0];
        const tail = rest.slice(1);
        if (/[A-Z]/.test(head) && (known(tail) || /^[A-Z]/.test(tail))) {
            parts.push(head);
            rest = tail;
            continue;
        }
        return [ident];
    }
    if (rest) parts.push(rest);
    return parts.length ? parts : [ident];
}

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

function normalizeSpecialNames(expr) {
    return String(expr).replace(/Q(?:\.\.\.|…|\.\.)r\s*\(/gi, 'Qr(');
}

// Read a constant or variable by name. Values are checked here so the parser
// does not build a lookup object for every identifier in an expression.
function resolveConstant(name) {
    if (name === 'pi') return Math.PI;
    if (name === 'e') return Math.E;
    if (name === 'ans') return state.answer;
    if (name === 'preans') return state.preAnswer;
    if (name === 'mem' || name === 'M') return state.memory;
    if (Object.prototype.hasOwnProperty.call(state.variables, name)) return state.variables[name];
    throw new Error('Syntax');
}

function trigValue(fn, value, inverse) {
    return inverse ? toDegrees(fn(value)) : fn(toRadians(value));
}

// One shared switch handles every built-in function call. This avoids building
// a closure table for each function while evaluating or differentiating.
function evaluateBuiltInFunction(name, args) {
    const [a, b] = args;

    switch (name) {
        case 'sqrt': return Math.sqrt(a);
        case 'cbrt': return Math.cbrt(a);
        case '√': return Math.sqrt(a);
        case '∛': return Math.cbrt(a);
        case 'abs': return Math.abs(a);
        case 'log': return Math.log10(a);
        case 'logb':
            if (args.length !== 2 || !(a > 0) || a === 1 || !(b > 0)) return NaN;
            return Math.log(b) / Math.log(a);
        case 'ln': return Math.log(a);
        case 'sin': return trigValue(Math.sin, a, false);
        case 'cos': return trigValue(Math.cos, a, false);
        case 'tan': return trigValue(Math.tan, a, false);
        case 'asin': return trigValue(Math.asin, a, true);
        case 'acos': return trigValue(Math.acos, a, true);
        case 'atan': return trigValue(Math.atan, a, true);
        case 'sinh': return Math.sinh(a);
        case 'cosh': return Math.cosh(a);
        case 'tanh': return Math.tanh(a);
        case 'asinh': return Math.asinh(a);
        case 'acosh': return Math.acosh(a);
        case 'atanh': return Math.atanh(a);
        case 'Abs': return Math.abs(a);
        case 'Arg':
            return args.length === 1 && Number.isFinite(a) && a !== 0
                ? toDegrees(a < 0 ? Math.PI : 0)
                : NaN;
        case 'Conjg': return args.length === 1 && Number.isFinite(a) ? a : NaN;
        case 'Real': return args.length === 1 && Number.isFinite(a) ? a : NaN;
        case 'Imag': return args.length === 1 && Number.isFinite(a) ? 0 : NaN;
        case 'Qr': {
            if (args.length !== 2 || !Number.isInteger(a) || !Number.isInteger(b) || b === 0) return NaN;
            const q = Math.trunc(a / b);
            const r = a - q * b;
            state.variables.C = q;
            state.variables.D = r;
            return q;
        }
        case 'P':
            return args.length === 1 ? standardNormalCdf(a) : args.length === 2 ? permutations(a, b) : NaN;
        case 'C': return combinations(a, b);
        case 'Q': return args.length === 1 && Number.isFinite(a) ? standardNormalCdf(a) - 0.5 : NaN;
        case 'R': return args.length === 1 && Number.isFinite(a) ? 1 - standardNormalCdf(a) : NaN;
        case 't': return args.length === 1 ? normalizedVariate(a) : NaN;
        case 'ROUND':
        case 'round':
            return roundFunction(args);
        case 'Pol': return args.length === 2 && Number.isFinite(a) && Number.isFinite(b) ? Pol(a, b) : NaN;
        case 'Rec': return args.length === 2 && Number.isFinite(a) && Number.isFinite(b) ? Rec(a, b) : NaN;
        case 'lcm': return lcm(...args);
        case 'iRand': {
            if (args.length !== 2 || !Number.isFinite(a) || !Number.isFinite(b)) return NaN;
            const lo = Math.ceil(Math.min(a, b));
            const hi = Math.floor(Math.max(a, b));
            if (lo > hi) return NaN;
            return Math.floor(Math.random() * (hi - lo + 1)) + lo;
        }
        case 'gcd': return gcd(...args);
        case 'mod':
            if (args.length !== 2 || !Number.isFinite(a) || !Number.isFinite(b) || b === 0) return NaN;
            return a - b * Math.floor(a / b);
        case 'Max': return args.length >= 2 && args.every(Number.isFinite) ? Math.max(...args) : NaN;
        case 'Min': return args.length >= 2 && args.every(Number.isFinite) ? Math.min(...args) : NaN;
        default: throw new Error('Syntax');
    }
}

function evaluateSafe(rawExpr) {
    const tokens = tokenize(normalizeSpecialNames(normalizeExpression(rawExpr)));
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

            // A name with "(" after it is a function call, even when a variable
            // has the same letter (C(5,2) is combinations, not the variable C).
            if (!isCall) return resolveConstant(name);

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

            return evaluateBuiltInFunction(name, args);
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

function splitTopLevelStatements(text) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (ch === ':' && depth === 0) {
            parts.push(text.slice(start, i));
            start = i + 1;
        }
    }
    if (start < text.length) parts.push(text.slice(start));
    return parts.map((s) => s.trim());
}

function evalWithVariable(expr, variable, value) {
    if (!Object.prototype.hasOwnProperty.call(state.variables, variable)) {
        state.variables[variable] = 0;
    }
    const saved = state.variables[variable];
    state.variables[variable] = value;
    let result = NaN;
    try { result = evaluateSafe(expr); } catch (_) { result = NaN; }
    state.variables[variable] = saved;
    return result;
}

function evalWithX(expr, xValue) {
    return evalWithVariable(expr, 'X', xValue);
}

// True when expr is valid syntax with X as a variable. A domain problem
// (sqrt(-1)) is not a syntax error, so it still counts as valid.
function isValidWithX(expr) {
    const had = Object.prototype.hasOwnProperty.call(state.variables, 'X');
    const saved = state.variables.X;
    if (!had) state.variables.X = 0;
    try {
        evaluateSafe(expr);
        return true;
    } catch (err) {
        return !(err && err.message === 'Syntax');
    } finally {
        if (had) state.variables.X = saved;
        else delete state.variables.X;
    }
}

