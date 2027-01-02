// Shared helpers and result formatting for advanced modes.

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
    if (/zero vector/i.test(message)) return 'Math ERROR: zero vector';
    if (/undefined|not defined|not set|empty/i.test(message)) return 'Math ERROR: matrix or vector not set';
    if (/syntax|unexpected|parenthesis|end of expression/i.test(message)) {
        return 'Syntax ERROR: check expression';
    }
    return 'Math ERROR: check input';
}

function finishMatrixVectorResult(source, result, kind) {
    if (result.kind === 'matrix') {
        const grid = result.value;
        const formatted = grid.map((row) => row.map((cell) => (typeof cell === 'number' ? formatResult(cell) : String(cell))));
        const text = formatted.map((row) => `[${row.join(', ')}]`).join(' ');
        commitPreAnswer();
        state.matrixAns = JSON.parse(JSON.stringify(grid));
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
        commitPreAnswer();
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
    commitPreAnswer();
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
