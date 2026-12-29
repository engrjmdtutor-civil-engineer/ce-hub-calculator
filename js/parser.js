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
    'Pol', 'Rec', 'lcm', 'gcd', 'iRand', 'logb', 'mod',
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
                pi: Math.PI, e: Math.E, ans: state.answer, mem: state.memory, M: state.memory, ...state.variables,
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
                logb: () => {
                    if (args.length !== 2 || !(a > 0) || a === 1 || !(b > 0)) return NaN;
                    return Math.log(b) / Math.log(a);
                },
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
                iRand: () => {
                    if (args.length !== 2 || !Number.isFinite(a) || !Number.isFinite(b)) return NaN;
                    const lo = Math.ceil(Math.min(a, b));
                    const hi = Math.floor(Math.max(a, b));
                    if (lo > hi) return NaN;
                    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
                },
                gcd: () => gcd(a, b),
                mod: () => {
                    if (args.length !== 2 || !Number.isFinite(a) || !Number.isFinite(b) || b === 0) return NaN;
                    return a - b * Math.floor(a / b);
                },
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

