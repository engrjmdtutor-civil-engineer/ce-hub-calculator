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
