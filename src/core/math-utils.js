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

// Canon coordinate conversion: Pol stores X=r, Y=theta; Rec stores X=x, Y=y.
const Pol = (x, y) => {
    const r = Math.hypot(x, y);
    const theta = toDegrees(Math.atan2(y, x));
    state.variables.X = r;
    state.variables.Y = theta;
    return r;
};

const Rec = (r, theta) => {
    const rad = toRadians(theta);
    const x = r * Math.cos(rad);
    const y = r * Math.sin(rad);
    state.variables.X = x;
    state.variables.Y = y;
    return x;
};

const gcdPair = (a, b) => {
    while (b) { const t = b; b = a % b; a = t; }
    return a;
};

// Canon LCM/GCD accept two or three positive integers.
const gcd = (...values) => {
    if (values.length < 2 || values.length > 3) return NaN;
    if (!values.every((v) => Number.isInteger(v) && v > 0)) return NaN;
    return values.reduce((a, b) => gcdPair(a, b));
};

const lcm = (...values) => {
    if (values.length < 2 || values.length > 3) return NaN;
    if (!values.every((v) => Number.isInteger(v) && v > 0)) return NaN;
    return values.reduce((a, b) => (a / gcdPair(a, b)) * b);
};

// ROUND(x) uses the display precision; ROUND(x, n) uses n decimal places.
function roundFunction(args) {
    if (!Array.isArray(args) || args.length < 1 || args.length > 2) return NaN;
    const [value, digits] = args;
    if (!Number.isFinite(value)) return NaN;
    if (digits === undefined) {
        if (state.numberFormat === 'FIX') return Number(value.toFixed(Math.max(0, Math.min(9, state.fixDigits))));
        if (state.numberFormat === 'SCI') return Number(value.toPrecision(Math.max(1, Math.min(10, state.sciDigits + 1))));
        return Number(value.toPrecision(12));
    }
    if (!Number.isInteger(digits) || digits < 0 || digits > 9) return NaN;
    return Number(value.toFixed(digits));
}

// STAT distribution helpers: population standard deviation from the data editor.
function standardNormalCdf(z) {
    if (!Number.isFinite(z)) return NaN;
    return normalCdf(z, 0, 1);
}

function normalizedVariate(x) {
    if (!Number.isFinite(x)) return NaN;
    const s = statNumbers();
    if (!s || !s.n) return NaN;
    const mean = s.sx / s.n;
    const variance = s.sx2 / s.n - mean * mean;
    if (!(variance > 0)) return NaN;
    return (x - mean) / Math.sqrt(variance);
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
        if (Math.abs(x - whole) < tolerance) return { num: sign * num, den };
        x = 1 / (x - whole);
        [a, b, c, d] = [c, d, num, den];
    }
    return null;
}

function exactPiText(value) {
    if (!Number.isFinite(value) || value === 0) return null;
    const frac = decimalToFraction(value / Math.PI, 1e-10);
    if (!frac || Math.abs(frac.den) > 100 || Math.abs(frac.num) > 100) return null;
    if (Math.abs(value - (frac.num * Math.PI) / frac.den) > 1e-9 * Math.max(1, Math.abs(value))) return null;
    const sign = frac.num < 0 ? '-' : '';
    const num = Math.abs(frac.num);
    const den = frac.den;
    if (num === 1 && den === 1) return sign + 'π';
    if (num === 1) return `${sign}π/${den}`;
    if (den === 1) return `${sign}${num}π`;
    return `${sign}${num}π/${den}`;
}

function exactSqrtText(value) {
    if (!Number.isFinite(value) || value === 0) return null;
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    const sq = decimalToFraction(abs * abs, 1e-9);
    if (!sq) return null;
    let p = Math.abs(sq.num);
    let q = sq.den;
    if (p <= 0 || q <= 0 || p > 10000 || q > 10000) return null;
    let rad = p * q;
    let den = q;
    let outside = 1;
    for (let f = 2; f * f <= rad; f++) {
        while (rad % (f * f) === 0) { rad /= f * f; outside *= f; }
    }
    if (rad === 1) return null;
    const g = gcdPair(outside, den);
    outside /= g;
    den /= g;
    if (Math.abs(abs - (outside * Math.sqrt(rad)) / den) > 1e-9 * Math.max(1, abs)) return null;
    const radText = `√${rad}`;
    const numText = outside === 1 ? radText : `${outside}${radText}`;
    const text = den === 1 ? numText : `${numText}/${den}`;
    return sign + text;
}

function exactDisplayText(value) {
    return exactPiText(value) || exactSqrtText(value);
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

// Canon F-789SGA SI engineering symbols (10^-15 through 10^18).
const ENG_SYMBOL_MAP = {
    '-15': 'f',
    '-12': 'p',
    '-9': 'n',
    '-6': 'µ',
    '-3': 'm',
    '0': '',
    '3': 'k',
    '6': 'M',
    '9': 'G',
    '12': 'T',
    '15': 'P',
    '18': 'E',
};

function engineeringSymbolNotation(value, exponent) {
    if (!Number.isFinite(value)) return { text: 'Error', exp: 0, symbol: '' };
    if (value === 0) return { text: '0', exp: 0, symbol: '' };
    const rawExp = Number.isInteger(exponent)
        ? exponent
        : Math.floor(Math.log10(Math.abs(value)) / 3) * 3;
    const exp = Math.max(-15, Math.min(18, rawExp));
    const symbol = Object.prototype.hasOwnProperty.call(ENG_SYMBOL_MAP, String(exp))
        ? ENG_SYMBOL_MAP[String(exp)]
        : null;
    if (symbol === null) return engineeringNotation(value, rawExp);
    const mantissa = value / Math.pow(10, exp);
    const mantissaText = String(Number(mantissa.toPrecision(10)));
    return { text: `${mantissaText}${symbol}`, exp, symbol };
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

// Read the active number from the display or expression.
function getActiveNumericTarget() {
    const raw = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
    if (!raw) return NaN;
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) return Number(raw);
    const engMatch = raw.match(/^([+-]?\d+(?:\.\d+)?)(f|p|n|µ|m|k|M|G|T|P|E)$/);
    if (state.engSymbol && state.justEvaluated && engMatch) {
        const expEntry = Object.entries(ENG_SYMBOL_MAP).find(([, sym]) => sym === engMatch[2]);
        if (expEntry) return Number(engMatch[1]) * Math.pow(10, Number(expEntry[0]));
    }
    try { return evaluateSafe(raw); } catch (_) { return NaN; }
}

// Solve a linear system from augmented rows.
function solveLinearSystem(rows) {
    const n = rows.length;
    const M = rows.map((row) => row.map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)));
    for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let r = col + 1; r < n; r++) {
            if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
        }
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
    return M.map((row) => row[n]);
}

// Normal distribution CDF helpers used by statistics and DIST mode.
function erfApprox(x) {
    const sign = x < 0 ? -1 : 1;
    const z = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * z);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return sign * y;
}

function normalCdf(x, mean, sd) {
    return 0.5 * (1 + erfApprox((x - mean) / (sd * Math.SQRT2)));
}
