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
    const paired = isStatPaired();
    const xs = [], ys = [];
    for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const x = row.x;
        if (typeof x !== 'number' || !Number.isFinite(x)) continue;
        const y = row.y;
        if (paired && (typeof y !== 'number' || !Number.isFinite(y))) continue;
        const f = state.statFreq && typeof row.f === 'number' && Number.isFinite(row.f) && row.f > 0 ? row.f : 1;
        const n = Math.max(1, Math.round(f));
        for (let i = 0; i < n; i++) {
            xs.push(x);
            ys.push(typeof y === 'number' && Number.isFinite(y) ? y : 0);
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

function statEmptyRow() {
    return { x: null, y: null, f: null };
}

function statEnsureRow(index) {
    while (state.statData.length <= index) {
        state.statData.push(statEmptyRow());
    }
}

function statPromptHtml(cols) {
    const col = cols[state.statCol] || 'x';
    const row = state.statData[state.statRow];
    let value = '';
    if (state.statEditing) value = state.statTail;
    else if (row && typeof row[col] === 'number' && Number.isFinite(row[col])) value = String(row[col]);
    return `<span class="prompt-var">${escapeDisplayText(col)}<sub>${state.statRow + 1}</sub></span> = ${escapeDisplayText(value)}`;
}

function renderStatEditor() {
    const cols = statColumns();
    const maxRows = 5;
    const total = Math.max(maxRows, state.statData.length);
    const start = Math.max(0, Math.min(state.statRow - 2, total - maxRows));
    const rows = [];
    for (let i = start; i < start + maxRows; i++) {
        const data = state.statData[i];
        const cells = cols.map((key, c) => {
            const selected = state.statRow === i && state.statCol === c;
            let text = '';
            if (selected && state.statEditing) text = state.statTail;
            else if (data && typeof data[key] === 'number' && Number.isFinite(data[key])) text = String(data[key]);
            return { text, selected };
        });
        rows.push({ number: i + 1, cells });
    }
    renderDataScreen({
        columns: cols,
        rows,
        rowNumbers: true,
        tabs: [
            { label: '1-VAR', type: '1-VAR', active: state.statType === '1-VAR' },
            { label: '2-VAR', type: 'A+BX', active: state.statType !== '1-VAR' },
        ],
        title: 'Stat',
        badge: 'S',
        prompt: statPromptHtml(cols),
    });
}

function renderTableResult(expression, grid) {
    const columns = Array.isArray(grid) && grid.length ? grid[0] : ['X', 'f(X)'];
    const rows = (Array.isArray(grid) ? grid.slice(1) : []).map((row, i) => ({
        number: i + 1,
        cells: row.map((text) => ({ text: String(text ?? '') })),
    }));
    renderDataScreen({
        columns,
        rows,
        rowNumbers: false,
        tabs: [],
        title: 'Table',
        prompt: `<span class="data-prompt-expr">${escapeDisplayText('f(x) = ' + expression)}</span>`,
    });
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

function statCommitEdit() {
    if (!state.statEditing) return;
    const cols = statColumns();
    const key = cols[state.statCol];
    if (key) {
        statEnsureRow(state.statRow);
        const val = Number(state.statTail);
        if (state.statTail !== '' && state.statTail !== '-' && Number.isFinite(val)) {
            state.statData[state.statRow][key] = val;
        }
    }
    state.statEditing = false;
    state.statTail = '';
}

function closeStatEditor() {
    statCommitEdit();
    state.statEditor = false;
    saveWorkState();
    updateDisplay();
}

function statEditorConfirm() {
    pushUndo();
    statCommitEdit();
    const cols = statColumns();
    state.statCol++;
    if (state.statCol >= cols.length) {
        state.statCol = 0;
        state.statRow++;
    }
    statEnsureRow(state.statRow);
    saveWorkState();
    renderStatEditor();
}

function statEditorMove(dr, dc) {
    statCommitEdit();
    const cols = statColumns();
    if (dr > 0 && state.statRow >= state.statData.length - 1) {
        pushUndo();
        state.statData.push(statEmptyRow());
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
            state.statData[0] = statEmptyRow();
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
    if (action === 'sub' || action === 'negate' || (value !== undefined && value === '-')) {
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
        { label: 'Ins', run: () => { pushUndo(); state.statData.splice(state.statRow || 0, 0, statEmptyRow()); saveWorkState(); showSetting('Inserted row'); } },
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


function statRegressionCoefficients() {
    if (!isStatPaired()) return null;
    const s = statNumbers();
    if (s.n === 0) return null;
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
    if (!ok || !Number.isFinite(A) || !Number.isFinite(B)) return null;
    return { type, s, A, B, C };
}

function statPredictY() {
    const reg = statRegressionCoefficients();
    if (!reg) { showSetting('Math ERROR'); return; }
    const input = getActiveNumericTarget();
    if (!Number.isFinite(input)) { showSetting('ŷ: enter x'); return; }
    const { type, A, B, C } = reg;
    let y;
    try {
        switch (type) {
            case 'A+BX':
                y = A + B * input;
                break;
            case '_+CX²':
                y = A + B * input + C * input * input;
                break;
            case 'ln X':
                if (input <= 0) throw new Error('Math');
                y = A + B * Math.log(input);
                break;
            case 'e^X':
                y = A * Math.exp(B * input);
                break;
            case 'A·B^X':
                y = A * Math.pow(B, input);
                break;
            case 'A·X^B':
                if (input <= 0 && !Number.isInteger(B)) throw new Error('Math');
                y = A * Math.pow(input, B);
                break;
            case '1/X':
                if (input === 0) throw new Error('Math');
                y = A + B / input;
                break;
            default:
                throw new Error('Math');
        }
    } catch (_) {
        showSetting('Math ERROR');
        return;
    }
    if (!Number.isFinite(y)) { showSetting('Math ERROR'); return; }
    const text = formatResult(y);
    state.expression = text;
    state.lastResultText = text;
    state.answer = y;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(input)}\n= ${text}`);
}

function statPredictX() {
    const reg = statRegressionCoefficients();
    if (!reg) { showSetting('Math ERROR'); return; }
    const input = getActiveNumericTarget();
    if (!Number.isFinite(input)) { showSetting('x̂: enter y'); return; }
    const { type, A, B, C } = reg;
    const roots = [];
    try {
        switch (type) {
            case 'A+BX':
                if (Math.abs(B) < 1e-12) throw new Error('Math');
                roots.push((input - A) / B);
                break;
            case '_+CX²':
                if (Math.abs(C) < 1e-12) {
                    if (Math.abs(B) < 1e-12) throw new Error('Math');
                    roots.push((input - A) / B);
                } else {
                    const disc = B * B - 4 * C * (A - input);
                    if (disc < 0) throw new Error('Math');
                    const sqrt = Math.sqrt(disc);
                    roots.push((-B + sqrt) / (2 * C));
                    roots.push((-B - sqrt) / (2 * C));
                }
                break;
            case 'ln X':
                if (Math.abs(B) < 1e-12) throw new Error('Math');
                roots.push(Math.exp((input - A) / B));
                break;
            case 'e^X':
                if (A === 0 || Math.abs(B) < 1e-12) throw new Error('Math');
                if (input / A <= 0) throw new Error('Math');
                roots.push(Math.log(input / A) / B);
                break;
            case 'A·B^X':
                if (A === 0 || B <= 0 || Math.abs(B - 1) < 1e-12) throw new Error('Math');
                if (input / A <= 0) throw new Error('Math');
                roots.push(Math.log(input / A) / Math.log(B));
                break;
            case 'A·X^B':
                if (A === 0 || Math.abs(B) < 1e-12) throw new Error('Math');
                if (input / A < 0) throw new Error('Math');
                roots.push(Math.pow(Math.abs(input / A), 1 / B) * (input / A < 0 ? -1 : 1));
                break;
            case '1/X':
                if (Math.abs(input - A) < 1e-12) throw new Error('Math');
                roots.push(B / (input - A));
                break;
            default:
                throw new Error('Math');
        }
    } catch (_) {
        showSetting('Math ERROR');
        return;
    }

    const unique = [];
    for (const root of roots) {
        if (!Number.isFinite(root)) continue;
        if (unique.some((value) => Math.abs(value - root) <= 1e-9 * Math.max(1, Math.abs(root)))) continue;
        unique.push(root);
    }
    if (!unique.length) { showSetting('Math ERROR'); return; }

    const text = unique.length === 1
        ? formatResult(unique[0])
        : unique.map((value, index) => `X${index + 1}=${formatResult(value)}`).join(', ');
    state.expression = text;
    state.lastResultText = text;
    state.answer = unique[0];
    state.answerText = unique.length > 1 ? text : null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(input)}\n= ${text}`);
}

function openStatDistrMenu() {
    const insert = (text) => () => insertText(text, true);
    openPagedMenu('DISTR', [
        { label: 'P(', run: insert('P(') },
        { label: 'Q(', run: insert('Q(') },
        { label: 'R(', run: insert('R(') },
        { label: 't(', run: insert('t(') },
    ]);
}

function openStatRegMenu() {
    if (!isStatPaired()) { showSetting('Reg: paired only'); return; }
    const reg = statRegressionCoefficients();
    if (!reg) { showSetting('Math ERROR'); return; }
    const { type, A, B, C } = reg;
    const s = reg.s;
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
        { label: 'x̂', run: () => statPredictX() },
        { label: 'ŷ', run: () => statPredictY() }
    );
    openPagedMenu('REG', items);
}

function modeDisplayName(name) {
    return modeDisplayNames[name] || name;
}

function modePromptGrid() {
    const cells = modeNames.map((name, i) => ({
        num: String(i + 1),
        label: modeDisplayName(name),
        active: state.mode === name,
    }));
    const rows = [];
    for (let i = 0; i < cells.length; i += 3) rows.push(cells.slice(i, i + 3));
    return rows;
}

function modePromptPages() {
    return ['MODE  1-9 ?'];
}

function openModeMenu() {
    clearPendingInput();
    const titles = modePromptPages();
    state.menu = {
        title: titles[0],
        onDigit: (digit) => {
            if (digit < 1 || digit > modeNames.length) return;
            state.mode = modeNames[digit - 1];
            clearPendingInput();
            saveWorkState();
            updateIndicators();
            if (state.mode === 'STAT') {
                openStatTypeMenu();
            } else if (state.mode === 'EQN') {
                openEqnMenu();
            } else if (state.mode === 'MATX') {
                openMatrixMenu();
            } else if (state.mode === 'VCTR') {
                openVectorMenu();
            } else if (state.mode === 'DIST') {
                openDistMenu();
            } else {
                showSetting(`Mode: ${modeDisplayName(state.mode)}`);
            }
        },
        pages: null,
        digitPages: titles,
        page: 0,
        grid: modePromptGrid(),
    };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    renderMenu();
}

function openStatTypeMenu() {
    const items = statTypeNames.map((name) => ({
        label: name,
        active: state.statType === name,
        run: () => {
            pushUndo();
            state.statType = name;
            saveWorkState();
            openStatDataPrompt();
        },
    }));
    openPagedMenu('STAT TYPE', items);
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

function toggleDisplayExchange() {
    const target = (state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression).trim();
    if (!target) return;

    if (/[π√]/.test(target) || target.includes('/')) {
        let value = getActiveNumericTarget();
        if (!Number.isFinite(value) && Number.isFinite(state.answer)) value = state.answer;
        if (!Number.isFinite(value)) return;
        const text = formatResult(value);
        state.expression = text;
        state.lastResultText = text;
        state.answer = value;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = text.length;
        state.engExponent = null;
        updateDisplay(text);
        return;
    }

    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) return;
    const frac = decimalToFraction(value);
    if (frac && frac.den > 1) {
        const text = `${frac.num}/${frac.den}`;
        state.expression = text;
        state.lastResultText = text;
        state.answer = value;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = text.length;
        updateDisplay(text);
        return;
    }
    const exact = exactDisplayText(value);
    if (!exact) return;
    state.expression = exact;
    state.lastResultText = exact;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = exact.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(value)}\n= ${exact}`);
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

function setFractionText(text, value) {
    state.expression = text;
    state.lastResultText = text;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${formatResult(value)}\n= ${text}`);
}

function toggleMixedFraction() {
    const current = (state.justEvaluated && state.lastResultText
        ? state.lastResultText
        : state.expression).trim();

    const mixed = current.match(/^([+-]?)(\d+)\s+(\d+)\/(\d+)$/);
    if (mixed) {
        const sign = mixed[1] === '-' ? -1 : 1;
        const num = sign * (Number(mixed[2]) * Number(mixed[4]) + Number(mixed[3]));
        setFractionText(`${num}/${mixed[4]}`, num / Number(mixed[4]));
        return;
    }

    const improper = current.match(/^([+-]?\d+)\/(\d+)$/);
    if (improper) {
        const num = Number(improper[1]);
        const den = Number(improper[2]);
        const sign = num < 0 ? '-' : '';
        const abs = Math.abs(num);
        const whole = Math.floor(abs / den);
        const rem = abs % den;
        const text = rem === 0 ? `${sign}${whole}` : `${sign}${whole} ${rem}/${den}`;
        setFractionText(text, num / den);
        return;
    }

    mixedFraction();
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
    integral: 'L',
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
    state.answerComplex = null;
    state.answerMatrix = null;
    state.lastResultText = '';
    state.justEvaluated = false;
    state.selectionAnchor = null;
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

