function snapshotState() {
    return {
        expression: state.expression,
        cursor: state.cursor,
        justEvaluated: state.justEvaluated,
        variables: JSON.parse(JSON.stringify(state.variables)),
        memory: state.memory,
        answer: state.answer,
        answerText: state.answerText,
        answerComplex: state.answerComplex ? { re: state.answerComplex.re, im: state.answerComplex.im } : null,
        answerMatrix: state.answerMatrix ? state.answerMatrix.map((r) => r.slice()) : null,
        statType: state.statType,
        statFreq: state.statFreq,
        statData: JSON.parse(JSON.stringify(state.statData)),
        statRow: state.statRow,
        statCol: state.statCol,
        statEditing: state.statEditing,
        statTail: state.statTail,
    };
}

function applySnapshot(s) {
    if (!s) return;
    state.expression = s.expression;
    state.cursor = s.cursor;
    state.justEvaluated = s.justEvaluated;
    state.variables = JSON.parse(JSON.stringify(s.variables));
    state.memory = s.memory;
    state.answer = s.answer;
    state.answerText = s.answerText;
    state.answerComplex = s.answerComplex ? { re: s.answerComplex.re, im: s.answerComplex.im } : null;
    state.answerMatrix = s.answerMatrix ? s.answerMatrix.map((r) => r.slice()) : null;
    state.statType = s.statType;
    state.statFreq = s.statFreq;
    state.statData = JSON.parse(JSON.stringify(s.statData));
    state.statRow = s.statRow;
    state.statCol = s.statCol;
    state.statEditing = s.statEditing;
    state.statTail = s.statTail;
    updateIndicators();
    if (state.statEditor) renderStatEditor();
    else updateDisplay();
}

function pushUndo() {
    const stack = state.undoStack;
    const snap = snapshotState();
    const last = stack.length ? stack[stack.length - 1] : null;
    if (!last || JSON.stringify(last) !== JSON.stringify(snap)) {
        stack.push(snap);
    }
    state.redoStack = [];
}

function undoExpression() {
    if (!state.undoStack.length) return;
    state.redoStack.push(snapshotState());
    applySnapshot(state.undoStack.pop());
}

function redoExpression() {
    if (!state.redoStack.length) return;
    state.undoStack.push(snapshotState());
    applySnapshot(state.redoStack.pop());
}

function insertText(text, isOperator = false) {
    pushUndo();
    state.menu = null;
    state.engExponent = null;
    state.mathRequest++;

    if (state.justEvaluated) {
        const hasValidLastResult =
            state.lastResultText && state.lastResultText !== 'Error';

        state.expression = isOperator && hasValidLastResult
            ? `${state.lastResultText}${text}`
            : text;
        state.justEvaluated = false;
        state.cursor = state.expression.length;
    } else {
        const at = Math.max(0, Math.min(state.cursor, state.expression.length));

        // Insert mode adds; overwrite mode swaps the single character at the caret.
        if (!state.insertMode && text.length === 1 && at < state.expression.length) {
            state.expression = state.expression.slice(0, at) + text + state.expression.slice(at + 1);
            state.cursor = at + 1;
        } else {
            state.expression = state.expression.slice(0, at) + text + state.expression.slice(at);
            state.cursor = at + text.length;
        }
    }

    updateDisplay();
}

function nudgeCaret(delta) {
    const base = state.justEvaluated ? state.expression.length : state.cursor;
    state.cursor = Math.max(0, Math.min(state.expression.length, base + delta));
    state.justEvaluated = false;
    updateDisplay();
}

// === MENUS (SET-UP style prompts drawn on the display) ===
// The display shows 2 lines of 33 monospace characters at the default scale.
// One line is the heading, so every menu page keeps its option line at 32 chars
// or less. Longer lists continue on further pages (dpad left / right).
