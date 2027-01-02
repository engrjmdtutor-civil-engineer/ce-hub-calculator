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
        { label: 'Angle(', run: () => insertText('Angle(', true) },
        { label: 'Unit(', run: () => insertText('Unit(', true) },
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

function vectorValueFromText(text, math) {
    const resolved = resolveVectorCalls(text, math);
    const expression = substituteVectorNames(rewriteVectorExpression(resolved));
    let value = math.evaluate(expression);
    if (value && typeof value.toArray === 'function') value = value.toArray();
    if (!isVectorData(value)) throw new Error('Dimension mismatch');
    return value;
}

function vectorAngleBetween(v1, v2) {
    if (!isVectorData(v1) || !isVectorData(v2) || v1.length !== v2.length) {
        throw new Error('Dimension mismatch');
    }
    const m1 = Math.hypot(...v1);
    const m2 = Math.hypot(...v2);
    if (m1 === 0 || m2 === 0) throw new Error('Zero vector');
    let dot = 0;
    for (let i = 0; i < v1.length; i++) dot += v1[i] * v2[i];
    const cosTheta = Math.max(-1, Math.min(1, dot / (m1 * m2)));
    return toDegrees(Math.acos(cosTheta));
}

function unitVector(v) {
    if (!isVectorData(v)) throw new Error('Dimension mismatch');
    const mag = Math.hypot(...v);
    if (mag === 0) throw new Error('Zero vector');
    return v.map((component) => component / mag);
}

// Angle( and Unit( are resolved before math.js evaluation so nested expressions
// such as Abs(Unit(VctA)) and Angle(Unit(VctA),VctB) work seamlessly.
function resolveVectorCalls(source, math) {
    let text = String(source);
    const names = ['Angle(', 'Unit('];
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
        if (found.name === 'Unit(') {
            if (!inner.trim() || splitTopLevelCommas(inner).length !== 1) {
                throw new Error('Syntax error: expected 1 vector');
            }
            replacement = JSON.stringify(unitVector(vectorValueFromText(inner, math)));
        } else {
            const args = splitTopLevelCommas(inner);
            if (args.length !== 2) throw new Error('Syntax error: expected 2 vectors');
            const v1 = vectorValueFromText(args[0], math);
            const v2 = vectorValueFromText(args[1], math);
            replacement = JSON.stringify(vectorAngleBetween(v1, v2));
        }
        text = text.slice(0, found.idx) + replacement + text.slice(i);
    }
}

function evaluateVectorExpression(source) {
    return MathEngine.ensureMathJs().then((math) => {
        const resolved = resolveVectorCalls(source, math);
        const expression = substituteVectorNames(rewriteVectorExpression(resolved));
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
