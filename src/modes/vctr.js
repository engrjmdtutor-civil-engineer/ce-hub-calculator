// VCTR mode: vector editing, menus, and evaluation.

const VECTOR_NAMES = ['A', 'B', 'C', 'D'];

function isVectorData(value) {
    return Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === 'number');
}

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
