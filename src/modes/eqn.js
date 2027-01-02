// EQN mode: linear systems, quadratic, cubic, and quartic equations.

function complexAdd(a, b) { return { re: a.re + b.re, im: a.im + b.im }; }
function complexSub(a, b) { return { re: a.re - b.re, im: a.im - b.im }; }
function complexMul(a, b) {
    return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
function complexDiv(a, b) {
    const denom = b.re * b.re + b.im * b.im;
    if (!denom) return { re: NaN, im: NaN };
    return { re: (a.re * b.re + a.im * b.im) / denom, im: (a.im * b.re - a.re * b.im) / denom };
}
function complexAbs(a) { return Math.hypot(a.re, a.im); }

function polynomialRoots(coeffs) {
    const a = coeffs.map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0));
    while (a.length > 1 && Math.abs(a[0]) < 1e-12) a.shift();
    if (a.length < 2) return [];
    const degree = a.length - 1;
    const normalized = a.map((value) => value / a[0]);
    if (degree === 1) return [{ re: -normalized[1], im: 0 }];
    if (degree === 2) {
        const [_, b, c] = normalized;
        const disc = b * b - 4 * c;
        if (disc >= 0) {
            const root = Math.sqrt(disc);
            return [
                { re: (-b + root) / 2, im: 0 },
                { re: (-b - root) / 2, im: 0 },
            ];
        }
        const imag = Math.sqrt(-disc) / 2;
        return [
            { re: -b / 2, im: imag },
            { re: -b / 2, im: -imag },
        ];
    }

    let radius = 1 + Math.max(...normalized.slice(1).map((value) => Math.abs(value)));
    if (!Number.isFinite(radius) || radius <= 0) radius = 1;
    let roots = Array.from({ length: degree }, (_, k) => {
        const angle = (2 * Math.PI * k) / degree + 0.4;
        return { re: radius * Math.cos(angle), im: radius * Math.sin(angle) };
    });
    const evaluate = (z) => {
        let p = { re: 1, im: 0 };
        for (let i = 1; i < normalized.length; i++) {
            p = complexAdd(complexMul(p, z), { re: normalized[i], im: 0 });
        }
        return p;
    };
    for (let iter = 0; iter < 500; iter++) {
        let maxDelta = 0;
        const next = roots.map((z, k) => {
            let denom = { re: 1, im: 0 };
            for (let j = 0; j < roots.length; j++) {
                if (j !== k) denom = complexMul(denom, complexSub(z, roots[j]));
            }
            if (complexAbs(denom) < 1e-14) return z;
            const delta = complexDiv(evaluate(z), denom);
            maxDelta = Math.max(maxDelta, complexAbs(delta));
            return complexSub(z, delta);
        });
        roots = next;
        if (maxDelta < 1e-12) break;
    }
    return roots;
}

function formatComplexRoot(root) {
    const re = Math.abs(root.re) < 1e-8 ? 0 : Number(root.re.toPrecision(12));
    const im = Math.abs(root.im) < 1e-8 ? 0 : Number(root.im.toPrecision(12));
    if (im === 0) return formatResult(re);
    const sign = im < 0 ? '-' : '+';
    const absIm = Math.abs(im);
    const imText = (Math.abs(absIm - 1) < 1e-10 ? '' : formatResult(absIm)) + 'i';
    if (re === 0) return (im < 0 ? '-' : '') + imText;
    return formatResult(re) + sign + imText;
}

function solveEqnGrid(grid) {
    const data = grid.data.map((row) => row.map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)));
    if (grid.eqnKind === 'quad' || grid.eqnKind === 'cubic' || grid.eqnKind === 'quartic') {
        const coeffs = data[0];
        if (!coeffs.some((value) => Math.abs(value) > 1e-12)) {
            return { error: 'Math ERROR: all coefficients are zero' };
        }
        const roots = polynomialRoots(coeffs);
        if (!roots.length || roots.some((root) => !Number.isFinite(root.re) || !Number.isFinite(root.im))) {
            return { error: 'Math ERROR: could not solve equation' };
        }
        const title = grid.eqnKind === 'quad' ? 'Quadratic' : grid.eqnKind === 'cubic' ? 'Cubic' : 'Quartic';
        const summary = `${title}: ${coeffs.map((value, i) => `a${i}=${formatResult(value)}`).join(', ')}`;
        const text = roots.map((root, i) => `X${i + 1}=${formatComplexRoot(root)}`).join(', ');
        return { summary, text, answer: roots[0].re, answerText: text };
    }
    const n = data.length;
    const solution = solveLinearSystem(data);
    if (!solution) return { error: 'Math ERROR: no unique solution' };
    const names = ['X', 'Y', 'Z', 'T'];
    const summary = `${n} unknowns: ${data.map((row) => row.map((v) => formatResult(v)).join(',')).join('; ')}`;
    const text = solution.map((value, i) => `${names[i]}=${formatResult(Number(value.toPrecision(12)))}`).join(', ');
    return { summary, text, answer: solution[0], answerText: text };
}

function openEqnEditor(kind) {
    const configs = {
        '2': { rows: 2, cols: 3, columns: ['a', 'b', 'c'], title: '2 unknowns', badge: 'E' },
        '3': { rows: 3, cols: 4, columns: ['a', 'b', 'c', 'd'], title: '3 unknowns', badge: 'E' },
        '4': { rows: 4, cols: 5, columns: ['a', 'b', 'c', 'd', 'e'], title: '4 unknowns', badge: 'E' },
        quad: { rows: 1, cols: 3, columns: ['a', 'b', 'c'], title: 'aX²+bX+c=0', badge: 'E' },
        cubic: { rows: 1, cols: 4, columns: ['a', 'b', 'c', 'd'], title: 'aX³+bX²+cX+d=0', badge: 'E' },
        quartic: { rows: 1, cols: 5, columns: ['a', 'b', 'c', 'd', 'e'], title: 'aX⁴+bX³+cX²+dX+e=0', badge: 'E' },
    };
    const config = configs[kind];
    if (!config) return;
    openGridEditor({
        kind: 'eqn',
        eqnKind: kind,
        rows: config.rows,
        cols: config.cols,
        columns: config.columns,
        title: config.title,
        badge: config.badge,
    });
}

function openEqnMenu() {
    openPagedMenu('EQN', [
        { label: '2 unknowns', run: () => openEqnEditor('2') },
        { label: '3 unknowns', run: () => openEqnEditor('3') },
        { label: '4 unknowns', run: () => openEqnEditor('4') },
        { label: 'Quadratic', run: () => openEqnEditor('quad') },
        { label: 'Cubic', run: () => openEqnEditor('cubic') },
        { label: 'Quartic', run: () => openEqnEditor('quartic') },
        {
            label: 'Solve f(X)=0',
            run: () => {
                state.menu = null;
                if (!state.expression.trim()) {
                    updateDisplay();
                    showSetting('Solve: enter an equation');
                    return;
                }
                handleEqnEvaluate();
            },
        },
    ]);
}

// === RATIO SOLVER (Canon F-789SGA: A:B=X:D and A:B=C:X) ===

function solveRatioGrid(grid) {
    const values = grid.data[0].map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0));
    const [a, b, third] = values;
    if (grid.ratioKind === 'X_D') {
        if (b === 0) return { error: 'Math ERROR: divide by zero' };
        const x = (a * third) / b;
        if (!Number.isFinite(x)) return { error: 'Math ERROR: check input' };
        const summary = `${formatResult(a)}:${formatResult(b)}=X:${formatResult(third)}`;
        const text = `X=${formatResult(x)}`;
        return { summary, text, answer: x, answerText: null };
    }
    if (a === 0) return { error: 'Math ERROR: divide by zero' };
    const x = (b * third) / a;
    if (!Number.isFinite(x)) return { error: 'Math ERROR: check input' };
    const summary = `${formatResult(a)}:${formatResult(b)}=${formatResult(third)}:X`;
    const text = `X=${formatResult(x)}`;
    return { summary, text, answer: x, answerText: null };
}

function openRatioEditor(kind) {
    const isXD = kind === 'X_D';
    openGridEditor({
        kind: 'ratio',
        ratioKind: isXD ? 'X_D' : 'C_X',
        rows: 1,
        cols: 3,
        columns: isXD ? ['A', 'B', 'D'] : ['A', 'B', 'C'],
        title: isXD ? 'A:B=X:D' : 'A:B=C:X',
        badge: 'R',
    });
}

function openRatioMenu() {
    openPagedMenu('RATIO', [
        { label: 'A:B=X:D', run: () => openRatioEditor('X_D') },
        { label: 'A:B=C:X', run: () => openRatioEditor('C_X') },
    ]);
}
