// DIST mode: distributions, prompts, and input handling.

function logGamma(z) {
    const cof = [
        76.18009172947146, -86.50532032941677, 24.01409824083091,
        -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
    ];
    let x = z;
    let y = z;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) ser += cof[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
}

function binomialPd(x, n, p) {
    if (!Number.isInteger(n) || n < 1 || !Number.isInteger(x) || x < 0 || x > n || !(p >= 0 && p <= 1)) return NaN;
    if (p === 0) return x === 0 ? 1 : 0;
    if (p === 1) return x === n ? 1 : 0;
    const logC = logGamma(n + 1) - logGamma(x + 1) - logGamma(n - x + 1);
    return Math.exp(logC + x * Math.log(p) + (n - x) * Math.log(1 - p));
}

function binomialCd(x, n, p) {
    if (!Number.isInteger(n) || n < 1 || !Number.isInteger(x) || x < 0 || x > n || !(p >= 0 && p <= 1)) return NaN;
    let total = 0;
    for (let k = 0; k <= x; k++) total += binomialPd(k, n, p);
    return total;
}

function poissonPd(x, lambda) {
    if (!Number.isInteger(x) || x < 0 || !(lambda > 0)) return NaN;
    return Math.exp(-lambda + x * Math.log(lambda) - logGamma(x + 1));
}

function poissonCd(x, lambda) {
    if (!Number.isInteger(x) || x < 0 || !(lambda > 0)) return NaN;
    let total = 0;
    for (let k = 0; k <= x; k++) total += poissonPd(k, lambda);
    return total;
}

function inverseNormal(area, mean, sd) {
    if (!(area > 0 && area < 1) || !(sd > 0)) return NaN;
    let lo = -12;
    let hi = 12;
    for (let i = 0; i < 120; i++) {
        const mid = (lo + hi) / 2;
        if (normalCdf(mid, 0, 1) < area) lo = mid; else hi = mid;
    }
    return mean + sd * (lo + hi) / 2;
}

function distributionConfig(kind) {
    const configs = {
        normalPd: { title: 'Normal PD', labels: ['x', 'μ', 'σ'], summary: 'Normal PD', run: (v) => (v[2] > 0 ? Math.exp(-((v[0] - v[1]) ** 2) / (2 * v[2] ** 2)) / (v[2] * Math.sqrt(2 * Math.PI)) : NaN) },
        normalCd: { title: 'Normal CD', labels: ['lower', 'upper', 'μ', 'σ'], summary: 'Normal CD', run: (v) => (v[3] > 0 && v[0] <= v[1] ? normalCdf(v[1], v[2], v[3]) - normalCdf(v[0], v[2], v[3]) : NaN) },
        inverseNormal: { title: 'Inv Normal', labels: ['area', 'μ', 'σ'], summary: 'Inv Normal', run: (v) => inverseNormal(v[0], v[1], v[2]) },
        binomialPd: { title: 'Binomial PD', labels: ['x', 'n', 'p'], summary: 'Binomial PD', run: (v) => binomialPd(v[0], v[1], v[2]) },
        binomialCd: { title: 'Binomial CD', labels: ['x', 'n', 'p'], summary: 'Binomial CD', run: (v) => binomialCd(v[0], v[1], v[2]) },
        poissonPd: { title: 'Poisson PD', labels: ['x', 'λ'], summary: 'Poisson PD', run: (v) => poissonPd(v[0], v[1]) },
        poissonCd: { title: 'Poisson CD', labels: ['x', 'λ'], summary: 'Poisson CD', run: (v) => poissonCd(v[0], v[1]) },
    };
    return configs[kind] || null;
}

function computeDistribution(kind, values) {
    const config = distributionConfig(kind);
    if (!config) return NaN;
    return config.run(values);
}

function showDistPrompt() {
    const pending = state.distPending;
    if (!pending) return;
    const label = pending.labels[pending.index];
    updateDisplay(`${pending.title}  ${label}?  ${pending.input}`, true);
}

function startDistInput(kind) {
    const config = distributionConfig(kind);
    if (!config) return;
    state.gridEditor = null;
    state.statEditor = false;
    state.menu = null;
    state.distPending = {
        kind,
        title: config.title,
        labels: config.labels.slice(),
        values: [],
        index: 0,
        input: '',
    };
    showDistPrompt();
}

function finishDistInput(pending) {
    const config = distributionConfig(pending.kind);
    const result = config.run(pending.values);
    const summary = `${config.summary} (${pending.labels.map((label, i) => `${label}=${formatResult(pending.values[i])}`).join(', ')})`;
    if (typeof result !== 'number' || !Number.isFinite(result)) {
        state.expression = '';
        state.cursor = 0;
        showModeError(summary, 'Math ERROR: check input');
        return;
    }
    const text = formatResult(result);
    commitPreAnswer();
    state.expression = summary;
    state.cursor = summary.length;
    state.answer = result;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${summary}\n= ${text}`);
}

function handleDistInputButton(action, value) {
    const pending = state.distPending;
    if (!pending) return;
    if (action === 'ac') {
        state.distPending = null;
        updateDisplay();
        return;
    }
    if (action === 'mode') {
        state.distPending = null;
        if (state.shift) openSetupMenu(); else openModeMenu();
        return;
    }
    if (action === 'apps') {
        state.distPending = null;
        openAppsMenu();
        return;
    }
    if (action === 'del') {
        pending.input = pending.input.slice(0, -1);
        showDistPrompt();
        return;
    }
    if (action === 'sub' || action === 'negate') {
        pending.input = pending.input.startsWith('-') ? pending.input.slice(1) : '-' + pending.input;
        showDistPrompt();
        return;
    }
    if (value !== undefined && /^[0-9.]$/.test(value)) {
        if (value === '.' && pending.input.includes('.')) return;
        pending.input += value;
        showDistPrompt();
        return;
    }
    if (action !== 'equals') return;
    const number = Number(pending.input);
    if (pending.input === '' || !Number.isFinite(number)) {
        updateDisplay(`${pending.title}  ${pending.labels[pending.index]}?  value?`, true);
        return;
    }
    pending.values.push(number);
    pending.index++;
    pending.input = '';
    if (pending.index < pending.labels.length) {
        showDistPrompt();
        return;
    }
    state.distPending = null;
    finishDistInput(pending);
}

function openDistMenu() {
    openPagedMenu('DIST', [
        { label: 'Normal PD', run: () => startDistInput('normalPd') },
        { label: 'Normal CD', run: () => startDistInput('normalCd') },
        { label: 'Inv Normal', run: () => startDistInput('inverseNormal') },
        { label: 'Binomial PD', run: () => startDistInput('binomialPd') },
        { label: 'Binomial CD', run: () => startDistInput('binomialCd') },
        { label: 'Poisson PD', run: () => startDistInput('poissonPd') },
        { label: 'Poisson CD', run: () => startDistInput('poissonCd') },
    ]);
}
