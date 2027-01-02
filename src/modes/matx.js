// MATX mode: matrix editing, menus, and evaluation.

const MATRIX_NAMES = ['A', 'B', 'C', 'D'];

function isMatrixData(value) {
    return Array.isArray(value) && value.length > 0 &&
        value.every((row) => Array.isArray(row) && row.length > 0);
}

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
        { label: 'Ref(', run: () => insertText('Ref(', true) },
        { label: 'Rref(', run: () => insertText('Rref(', true) },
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

function rowEchelonForm(value, reduced) {
    const src = plainMatrix(value);
    const rows = src.length;
    const cols = src[0].length;
    const M = src.map((row) => row.map((cell) => {
        const num = Number(cell);
        if (!Number.isFinite(num)) throw new Error('Math');
        return num;
    }));

    let pivotRow = 0;
    for (let col = 0; col < cols && pivotRow < rows; col++) {
        let best = pivotRow;
        for (let r = pivotRow + 1; r < rows; r++) {
            if (Math.abs(M[r][col]) > Math.abs(M[best][col])) best = r;
        }
        if (Math.abs(M[best][col]) < 1e-12) continue;
        [M[pivotRow], M[best]] = [M[best], M[pivotRow]];

        const pv = M[pivotRow][col];
        for (let j = col; j < cols; j++) M[pivotRow][j] /= pv;

        const startRow = reduced ? 0 : pivotRow + 1;
        for (let r = startRow; r < rows; r++) {
            if (r === pivotRow) continue;
            const factor = M[r][col];
            if (Math.abs(factor) < 1e-12) continue;
            for (let j = col; j < cols; j++) {
                M[r][j] -= factor * M[pivotRow][j];
            }
        }
        pivotRow++;
    }

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (Math.abs(M[r][c]) < 1e-12) M[r][c] = 0;
            else M[r][c] = Number(M[r][c].toPrecision(12));
        }
    }
    return M;
}

function refMatrix(value) {
    return rowEchelonForm(value, false);
}

function rrefMatrix(value) {
    return rowEchelonForm(value, true);
}

function matrixValueFromText(text, math) {
    const expression = substituteMatrixNames(rewriteMatrixExpression(text));
    return math.evaluate(resolveMatrixCalls(expression, math));
}

// Adj(, Ide(, Ref(, and Rref( are computed here and put back as matrix literals.
function resolveMatrixCalls(source, math) {
    let text = String(source);
    const names = ['Rref(', 'Ref(', 'Adj(', 'Ide('];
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
        if (depth !== 0) throw new Error('Syntax error: missing parenthesis');
        const inner = text.slice(start, i - 1);
        let replacement;
        if (found.name === 'Adj(') {
            replacement = JSON.stringify(adjugateMatrix(matrixValueFromText(inner, math), math));
        } else if (found.name === 'Ref(') {
            replacement = JSON.stringify(refMatrix(matrixValueFromText(inner, math)));
        } else if (found.name === 'Rref(') {
            replacement = JSON.stringify(rrefMatrix(matrixValueFromText(inner, math)));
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
