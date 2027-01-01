// Advanced Canon F-789SGA modes: equations, matrices, vectors, distributions,
// the grid editor, and the CLR reset menu. Loaded after src/modes/stat.js.

const MATRIX_NAMES = ['A', 'B', 'C', 'D'];
const VECTOR_NAMES = ['A', 'B', 'C', 'D'];

function copyData(value) {
    return JSON.parse(JSON.stringify(value));
}

function isMatrixData(value) {
    return Array.isArray(value) && value.length > 0 &&
        value.every((row) => Array.isArray(row) && row.length > 0);
}

function isVectorData(value) {
    return Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === 'number');
}

function showModeError(title, detail) {
    state.lastResultText = 'Error';
    state.justEvaluated = false;
    state.selectionAnchor = null;
    updateDisplay(`${title}\n${detail}`, true);
}

function modeErrorDetail(error, kind) {
    const message = String((error && error.message) || error || '');
    if (/dimension|mismatch|size|shape/i.test(message)) {
        return `Dimension ERROR: check ${kind === 'vector' ? 'vector' : 'matrix'} size`;
    }
    if (/invert|singular|determinant/i.test(message)) return 'Math ERROR: singular matrix';
    if (/undefined|not defined|not set|empty/i.test(message)) return 'Math ERROR: matrix or vector not set';
    if (/syntax|unexpected|parenthesis|end of expression/i.test(message)) {
        return 'Syntax ERROR: check expression';
    }
    return 'Math ERROR: check input';
}

// === EQUATIONS (EQN): 2-4 unknown linear systems, quadratic, cubic ===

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

// === SHARED GRID EDITOR (matrix, vector, equations) ===

function gridNumberText(value) {
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

function renderGridEditor() {
    const g = state.gridEditor;
    if (!g) return;
    const maxRows = 5;
    const total = Math.max(maxRows, g.rows);
    const start = Math.max(0, Math.min(g.row - 2, total - maxRows));
    const rows = [];
    for (let i = start; i < start + maxRows; i++) {
        const cells = g.columns.map((_, c) => {
            const selected = g.row === i && g.col === c;
            let text = '';
            if (selected && g.editing) text = g.tail;
            else if (i < g.rows && g.data[i]) text = gridNumberText(g.data[i][c]);
            return { text, selected };
        });
        rows.push({ number: i + 1, cells });
    }
    const label = (g.columns[g.col] || String(g.col + 1)) + (g.row + 1);
    let value = '';
    if (g.editing) value = g.tail;
    else if (g.data[g.row]) value = gridNumberText(g.data[g.row][g.col]);
    renderDataScreen({
        columns: g.columns,
        rows,
        rowNumbers: true,
        tabs: [],
        title: g.title,
        badge: g.badge || '',
        prompt: `<span class="prompt-var">${escapeDisplayText(label)}</span> = ${escapeDisplayText(value)}`,
    });
}

function openGridEditor(config) {
    const data = Array.from({ length: config.rows }, (_, r) =>
        Array.from({ length: config.cols }, (_, c) => {
            const value = config.data && config.data[r] ? config.data[r][c] : null;
            return config.data && typeof value === 'number' && Number.isFinite(value) ? value : null;
        })
    );
    state.gridEditor = {
        kind: config.kind,
        eqnKind: config.eqnKind || null,
        name: config.name || '',
        rows: config.rows,
        cols: config.cols,
        columns: config.columns || Array.from({ length: config.cols }, (_, i) => String(i + 1)),
        data,
        row: 0,
        col: 0,
        editing: false,
        tail: '',
        title: config.title || 'Edit',
        badge: config.badge || '',
    };
    state.menu = null;
    state.statEditor = false;
    state.distPending = null;
    renderGridEditor();
}

function gridCommit() {
    const g = state.gridEditor;
    if (!g || !g.editing) return;
    const value = Number(g.tail);
    if (g.tail !== '' && g.tail !== '-' && Number.isFinite(value)) {
        g.data[g.row][g.col] = value;
    }
    g.editing = false;
    g.tail = '';
}

function gridValues(grid) {
    return grid.data.map((row) => row.map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)));
}

function saveGridTarget(grid) {
    if (grid.kind === 'matrix') {
        state.matrices[grid.name] = gridValues(grid);
        saveWorkState();
    } else if (grid.kind === 'vector') {
        state.vectors[grid.name] = gridValues(grid)[0];
        saveWorkState();
    }
}

function closeGridEditor(save = true) {
    const g = state.gridEditor;
    if (!g) return;
    gridCommit();
    if (save && (g.kind === 'matrix' || g.kind === 'vector')) saveGridTarget(g);
    state.gridEditor = null;
    hideDataScreen();
    state.justEvaluated = false;
    updateDisplay();
}

function finishGridEditor() {
    const g = state.gridEditor;
    if (!g) return;
    gridCommit();
    if (g.kind === 'matrix') {
        saveGridTarget(g);
        state.gridEditor = null;
        hideDataScreen();
        state.expression = `Mat${g.name}`;
        state.cursor = state.expression.length;
        state.lastResultText = `Mat${g.name}`;
        state.justEvaluated = true;
        saveWorkState();
        updateDisplay(`Mat${g.name} saved`);
        return;
    }
    if (g.kind === 'vector') {
        saveGridTarget(g);
        state.gridEditor = null;
        hideDataScreen();
        state.expression = `Vct${g.name}`;
        state.cursor = state.expression.length;
        state.lastResultText = `Vct${g.name}`;
        state.justEvaluated = true;
        saveWorkState();
        updateDisplay(`Vct${g.name} saved`);
        return;
    }
    if (g.kind === 'eqn') {
        const result = solveEqnGrid(g);
        state.gridEditor = null;
        hideDataScreen();
        if (result.error) {
            state.expression = '';
            state.cursor = 0;
            showModeError(g.title, result.error);
            return;
        }
        state.expression = result.summary;
        state.cursor = result.summary.length;
        state.answer = result.answer;
        state.answerText = null;
        state.answerComplex = null;
        state.answerMatrix = null;
        state.lastResultText = result.text;
        state.justEvaluated = true;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${result.summary}\n= ${result.text}`, false, null, 0);
    }
}

function handleGridEditorButton(action, value) {
    const g = state.gridEditor;
    if (!g) return;
    if (action === 'ac') {
        closeGridEditor(true);
        return;
    }
    if (action === 'mode') {
        closeGridEditor(true);
        if (state.shift) openSetupMenu(); else openModeMenu();
        return;
    }
    if (action === 'apps') {
        closeGridEditor(true);
        openAppsMenu();
        return;
    }
    if (action === 'replay-up') { gridCommit(); g.row = Math.max(0, g.row - 1); renderGridEditor(); return; }
    if (action === 'replay-down') { gridCommit(); g.row = Math.min(g.rows - 1, g.row + 1); renderGridEditor(); return; }
    if (action === 'replay-left') { gridCommit(); g.col = Math.max(0, g.col - 1); renderGridEditor(); return; }
    if (action === 'replay-right') { gridCommit(); g.col = Math.min(g.cols - 1, g.col + 1); renderGridEditor(); return; }
    if (action === 'equals') {
        gridCommit();
        if (g.row === g.rows - 1 && g.col === g.cols - 1) {
            finishGridEditor();
            return;
        }
        g.col++;
        if (g.col >= g.cols) { g.col = 0; g.row++; }
        renderGridEditor();
        return;
    }
    if (action === 'del') {
        if (g.editing) {
            g.tail = g.tail.slice(0, -1);
            renderGridEditor();
        } else {
            g.data[g.row][g.col] = null;
            renderGridEditor();
        }
        return;
    }
    if (action === 'sub' || action === 'negate') {
        if (!g.editing) { g.editing = true; g.tail = ''; }
        g.tail = g.tail.startsWith('-') ? g.tail.slice(1) : '-' + g.tail;
        renderGridEditor();
        return;
    }
    if (value !== undefined && /^[0-9.]$/.test(value)) {
        if (!g.editing) { g.editing = true; g.tail = ''; }
        if (value === '.' && g.tail.includes('.')) return;
        g.tail += value;
        renderGridEditor();
    }
}

// === MATRIX MODE (MATX) ===

function getMatrix(name) {
    const value = name === 'Ans' ? state.matrixAns : state.matrices[name];
    return isMatrixData(value) ? value : null;
}

function openMatrixColMenu(name, rows) {
    const items = [1, 2, 3, 4].map((cols) => ({
        label: `${rows}×${cols}`,
        run: () => startMatrixEditor(name, rows, cols),
    }));
    openPagedMenu(`Mat${name} cols`, items);
}

function openMatrixDimMenu(name) {
    const items = [1, 2, 3, 4].map((rows) => ({
        label: `${rows} rows`,
        run: () => openMatrixColMenu(name, rows),
    }));
    openPagedMenu(`Mat${name} rows`, items);
}

function startMatrixEditor(name, rows, cols) {
    const existing = getMatrix(name);
    const data = existing && existing.length === rows && existing[0].length === cols ? existing : null;
    openGridEditor({
        kind: 'matrix',
        name,
        rows,
        cols,
        columns: Array.from({ length: cols }, (_, i) => String(i + 1)),
        data,
        title: `Mat${name}`,
        badge: 'M',
    });
}

function openMatrixMenu() {
    openPagedMenu('MATX', [
        { label: 'Edit MatA', run: () => openMatrixDimMenu('A') },
        { label: 'Edit MatB', run: () => openMatrixDimMenu('B') },
        { label: 'Edit MatC', run: () => openMatrixDimMenu('C') },
        { label: 'Edit MatD', run: () => openMatrixDimMenu('D') },
        { label: 'MatA', run: () => insertText('MatA', true) },
        { label: 'MatB', run: () => insertText('MatB', true) },
        { label: 'MatC', run: () => insertText('MatC', true) },
        { label: 'MatD', run: () => insertText('MatD', true) },
        { label: 'MatAns', run: () => insertText('MatAns', true) },
        { label: 'Det(', run: () => insertText('Det(', true) },
        { label: 'Trn(', run: () => insertText('Trn(', true) },
        { label: 'Ide(', run: () => insertText('Ide(', true) },
        { label: 'Adj(', run: () => insertText('Adj(', true) },
        { label: 'Inv(', run: () => insertText('Inv(', true) },
    ]);
}

function rewriteMatrixExpression(source) {
    return CalcSyntax.balanceParens(String(source || '').trim())
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/⁻¹/g, '^(-1)')
        .replace(/Det\(/g, 'det(')
        .replace(/Trn\(/g, 'transpose(')
        .replace(/Inv\(/g, 'inv(')
        .replace(/Mod\(/g, 'mod(');
}

function substituteMatrixNames(source) {
    const values = {};
    MATRIX_NAMES.forEach((name) => {
        const matrix = getMatrix(name);
        if (matrix) values['Mat' + name] = JSON.stringify(matrix);
    });
    if (getMatrix('Ans')) values.MatAns = JSON.stringify(state.matrixAns);
    return source.replace(/\bMat(A|B|C|D|Ans)\b/g, (match) => {
        if (!values[match]) throw new Error('Matrix not set');
        return values[match];
    });
}

function plainMatrix(value) {
    const data = value && typeof value.toArray === 'function' ? value.toArray() : value;
    if (!isMatrixData(data) || !data.every((row) => row.length === data[0].length)) {
        throw new Error('Dimension mismatch');
    }
    return data;
}

function identityMatrix(size, math) {
    if (!Number.isInteger(size) || size < 1 || size > 4) throw new Error('Dimension mismatch');
    return math.identity(size).toArray();
}

function adjugateMatrix(value, math) {
    const data = plainMatrix(value);
    const n = data.length;
    if (data[0].length !== n) throw new Error('Dimension mismatch');
    if (n === 1) return [[1]];
    const result = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            const minor = data
                .filter((_, r) => r !== i)
                .map((row) => row.filter((_, c) => c !== j));
            result[j][i] = ((i + j) % 2 ? -1 : 1) * Number(math.det(minor));
        }
    }
    return result;
}

function matrixValueFromText(text, math) {
    const expression = substituteMatrixNames(rewriteMatrixExpression(text));
    return math.evaluate(resolveMatrixCalls(expression, math));
}

// Adj( and Ide( are computed here and put back as matrix literals.
function resolveMatrixCalls(source, math) {
    let text = String(source);
    const names = ['Adj(', 'Ide('];
    for (;;) {
        let found = null;
        for (const name of names) {
            const idx = text.indexOf(name);
            if (idx !== -1 && (!found || idx < found.idx)) found = { idx, name };
        }
        if (!found) return text;
        const start = found.idx + found.name.length;
        let depth = 1;
        let i = start;
        for (; i < text.length && depth > 0; i++) {
            if (text[i] === '(') depth++;
            else if (text[i] === ')') depth--;
        }
        if (depth !== 0) return text;
        const inner = text.slice(start, i - 1);
        let replacement;
        if (found.name === 'Adj(') {
            replacement = JSON.stringify(adjugateMatrix(matrixValueFromText(inner, math), math));
        } else {
            const size = inner.trim() === '' ? NaN : Number(matrixValueFromText(inner, math));
            replacement = JSON.stringify(identityMatrix(size, math));
        }
        text = text.slice(0, found.idx) + replacement + text.slice(i);
    }
}

function evaluateMatrixExpression(source) {
    return MathEngine.ensureMathJs().then((math) => {
        const expression = substituteMatrixNames(rewriteMatrixExpression(source));
        let value = math.evaluate(resolveMatrixCalls(expression, math));
        if (value && typeof value.toArray === 'function') value = value.toArray();
        if (Array.isArray(value)) {
            if (!isMatrixData(value)) throw new Error('Dimension mismatch');
            return { kind: 'matrix', value };
        }
        if (typeof value === 'number' && Number.isFinite(value)) return { kind: 'scalar', value };
        throw new Error('Math');
    });
}

function formatGridCells(grid) {
    return grid.map((row) => row.map((cell) => (typeof cell === 'number' ? formatResult(cell) : String(cell))));
}

function finishMatrixVectorResult(source, result, kind) {
    if (result.kind === 'matrix') {
        const grid = result.value;
        const formatted = formatGridCells(grid);
        const text = formatted.map((row) => `[${row.join(', ')}]`).join(' ');
        state.matrixAns = copyData(grid);
        state.answer = typeof grid[0][0] === 'number' ? grid[0][0] : state.answer;
        state.answerText = JSON.stringify(grid);
        state.answerMatrix = grid;
        state.answerComplex = null;
        state.lastResultText = text;
        state.justEvaluated = true;
        state.cursor = source.length;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${source}\n= ${text}`, false, gridToLatex(formatted), formatted.length);
        return;
    }
    if (result.kind === 'vector') {
        const vector = result.value;
        state.vectorAns = vector.slice();
        const text = `[${vector.map((value) => formatResult(value)).join(', ')}]`;
        state.answer = vector[0];
        state.answerText = text;
        state.answerMatrix = null;
        state.answerComplex = null;
        state.lastResultText = text;
        state.justEvaluated = true;
        state.cursor = source.length;
        state.engExponent = null;
        saveWorkState();
        updateDisplay(`${source}\n= ${text}`);
        return;
    }
    const value = result.value;
    const text = formatResult(value);
    state.answer = value;
    state.answerText = null;
    state.answerMatrix = null;
    state.answerComplex = null;
    state.lastResultText = text;
    state.justEvaluated = true;
    state.cursor = source.length;
    state.engExponent = null;
    saveWorkState();
    updateDisplay(`${source}\n= ${text}`);
}

function handleMatrixEvaluate() {
    const source = state.expression.trim();
    if (!source) return;
    const request = ++state.mathRequest;
    evaluateMatrixExpression(source)
        .then((result) => {
            if (request !== state.mathRequest) return;
            finishMatrixVectorResult(source, result, 'matrix');
        })
        .catch((error) => {
            if (request !== state.mathRequest) return;
            showModeError(source, modeErrorDetail(error, 'matrix'));
        });
}

// === VECTOR MODE (VCTR) ===

function getVector(name) {
    const value = name === 'Ans' ? state.vectorAns : state.vectors[name];
    return isVectorData(value) ? value : null;
}

function startVectorEditor(name, dimension) {
    const existing = getVector(name);
    const data = existing && existing.length === dimension ? [existing] : null;
    openGridEditor({
        kind: 'vector',
        name,
        rows: 1,
        cols: dimension,
        columns: ['x', 'y', 'z'].slice(0, dimension),
        data,
        title: `Vct${name}`,
        badge: 'V',
    });
}

function openVectorDimMenu(name) {
    openPagedMenu(`Vct${name}`, [
        { label: '2D (x,y)', run: () => startVectorEditor(name, 2) },
        { label: '3D (x,y,z)', run: () => startVectorEditor(name, 3) },
    ]);
}

function openVectorMenu() {
    openPagedMenu('VCTR', [
        { label: 'Edit VctA', run: () => openVectorDimMenu('A') },
        { label: 'Edit VctB', run: () => openVectorDimMenu('B') },
        { label: 'Edit VctC', run: () => openVectorDimMenu('C') },
        { label: 'Edit VctD', run: () => openVectorDimMenu('D') },
        { label: 'VctA', run: () => insertText('VctA', true) },
        { label: 'VctB', run: () => insertText('VctB', true) },
        { label: 'VctC', run: () => insertText('VctC', true) },
        { label: 'VctD', run: () => insertText('VctD', true) },
        { label: 'VctAns', run: () => insertText('VctAns', true) },
        { label: 'Dot(', run: () => insertText('Dot(', true) },
        { label: 'Abs(', run: () => insertText('Abs(', true) },
    ]);
}

function rewriteVectorExpression(source) {
    let text = CalcSyntax.balanceParens(String(source || '').trim());
    text = text
        .replace(/Abs\(/g, 'norm(')
        .replace(/abs\(/g, 'norm(')
        .replace(/Dot\(/g, 'dot(')
        .replace(/⁻¹/g, '^(-1)');
    const atom = 'Vct(?:A|B|C|D|Ans)';
    const crossPattern = new RegExp(`(${atom})\\s*×\\s*(${atom})`, 'g');
    let previous;
    do {
        previous = text;
        text = text.replace(crossPattern, 'cross($1,$2)');
    } while (text !== previous);
    return text
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/Mod\(/g, 'mod(');
}

function substituteVectorNames(source) {
    const values = {};
    VECTOR_NAMES.forEach((name) => {
        const vector = getVector(name);
        if (vector) values['Vct' + name] = JSON.stringify(vector);
    });
    if (getVector('Ans')) values.VctAns = JSON.stringify(state.vectorAns);
    return source.replace(/\bVct(A|B|C|D|Ans)\b/g, (match) => {
        if (!values[match]) throw new Error('Vector not set');
        return values[match];
    });
}

function evaluateVectorExpression(source) {
    return MathEngine.ensureMathJs().then((math) => {
        const expression = substituteVectorNames(rewriteVectorExpression(source));
        let value = math.evaluate(expression);
        if (value && typeof value.toArray === 'function') value = value.toArray();
        if (Array.isArray(value)) {
            if (!isVectorData(value)) throw new Error('Dimension mismatch');
            return { kind: 'vector', value };
        }
        if (typeof value === 'number' && Number.isFinite(value)) return { kind: 'scalar', value };
        throw new Error('Math');
    });
}

function handleVectorEvaluate() {
    const source = state.expression.trim();
    if (!source) return;
    const request = ++state.mathRequest;
    evaluateVectorExpression(source)
        .then((result) => {
            if (request !== state.mathRequest) return;
            finishMatrixVectorResult(source, result, 'vector');
        })
        .catch((error) => {
            if (request !== state.mathRequest) return;
            showModeError(source, modeErrorDetail(error, 'vector'));
        });
}

// === DISTRIBUTION MODE (DIST) ===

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

// === CLR RESET MENU (SHIFT + 9) ===

function clearSetupState() {
    state.angle = 'DEG';
    state.numberFormat = 'NORM';
    state.normMode = 1;
    state.fixDigits = 2;
    state.sciDigits = 2;
    state.insertMode = false;
    state.complexFormat = 'rect';
    saveWorkState();
    updateIndicators();
    showSetting('CLR Setup');
}

function openClrMenu() {
    openPagedMenu('CLR', [
        { label: 'Setup', run: clearSetupState },
        { label: 'Memory', run: () => { clearAll(); } },
        { label: 'All', run: () => { resetWorkState(); } },
    ]);
}
