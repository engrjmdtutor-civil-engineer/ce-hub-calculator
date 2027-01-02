// Panel elements stay mounted for the whole session. Cache them so keyboard and
// panel checks do not search the document on every key press.
const historyPanelEl = el('history-panel');
const historyListEl = el('history-list');
const historyToggleEl = el('history-toggle');
const helpPanelEl = el('help-panel');

function snapshotState() {
    return {
        expression: state.expression,
        cursor: state.cursor,
        selectionAnchor: state.selectionAnchor,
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
    state.selectionAnchor = s.selectionAnchor ?? null;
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

function getSelectionRange() {
    if (state.selectionAnchor === null || state.selectionAnchor === state.cursor) return null;
    const a = Math.max(0, Math.min(state.selectionAnchor, state.expression.length));
    const b = Math.max(0, Math.min(state.cursor, state.expression.length));
    return a === b ? null : [Math.min(a, b), Math.max(a, b)];
}

function selectedText() {
    const range = getSelectionRange();
    return range ? state.expression.slice(range[0], range[1]) : '';
}

function selectAllExpression() {
    if (!state.expression) return;
    state.justEvaluated = false;
    state.selectionAnchor = 0;
    state.cursor = state.expression.length;
    updateDisplay();
}

function deleteSelection() {
    const range = getSelectionRange();
    if (!range) return false;
    pushUndo();
    state.expression = state.expression.slice(0, range[0]) + state.expression.slice(range[1]);
    state.cursor = range[0];
    state.selectionAnchor = null;
    state.justEvaluated = false;
    state.menu = null;
    updateDisplay();
    return true;
}

function insertText(text, isOperator = false) {
    if (state.tableEditor) {
        const field = state.tableEditor.fields[state.tableEditor.index];
        if (field.numeric && !/^[0-9.\-+*/^() ]*$/.test(String(text))) return;
        field.input += String(text);
        if (typeof renderTableEditor === 'function') renderTableEditor();
        return;
    }
    pushUndo();
    state.menu = null;
    state.engExponent = null;
    state.mathRequest++;

    const range = getSelectionRange();
    if (range) {
        state.expression = state.expression.slice(0, range[0]) + text + state.expression.slice(range[1]);
        state.cursor = range[0] + text.length;
        state.selectionAnchor = null;
        state.justEvaluated = false;
        updateDisplay();
        return;
    }

    if (state.justEvaluated) {
        const hasValidLastResult =
            state.lastResultText && state.lastResultText !== 'Error';

        state.expression = isOperator && hasValidLastResult
            ? `${state.lastResultText}${text}`
            : text;
        state.justEvaluated = false;
        state.cursor = state.expression.length;
        state.selectionAnchor = null;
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

function setCaret(position, extend = false) {
    const base = state.justEvaluated ? state.expression.length : state.cursor;
    const next = Math.max(0, Math.min(state.expression.length, position));
    if (extend) {
        if (state.selectionAnchor === null) state.selectionAnchor = base;
        state.cursor = next;
        if (state.selectionAnchor === state.cursor) state.selectionAnchor = null;
    } else {
        state.cursor = next;
        state.selectionAnchor = null;
    }
    state.justEvaluated = false;
    updateDisplay();
}

function nudgeCaret(delta, extend = false) {
    const range = getSelectionRange();
    if (!extend && range) {
        state.selectionAnchor = null;
        state.cursor = delta < 0 ? range[0] : range[1];
        state.justEvaluated = false;
        updateDisplay();
        return;
    }
    const base = state.justEvaluated ? state.expression.length : state.cursor;
    setCaret(base + delta, extend);
}

function historyExpression(entry) {
    return typeof entry === 'string' ? entry : (entry && entry.expression) || '';
}

function historyResultText(entry) {
    return entry && typeof entry === 'object' ? (entry.result || '') : '';
}

function addHistoryEntry(expression, result = '') {
    const expr = String(expression || '').trim();
    if (!expr) return;
    const text = String(result || '').trim();
    const last = state.history[state.history.length - 1];
    if (last && historyExpression(last) === expr && historyResultText(last) === text) {
        state.historyIndex = state.history.length;
        return;
    }
    if (last && historyExpression(last) === expr) {
        if (typeof last === 'string') state.history[state.history.length - 1] = { expression: expr, result: text };
        else last.result = text;
    } else {
        state.history.push({ expression: expr, result: text });
        if (state.history.length > 50) state.history.shift();
    }
    state.historyIndex = state.history.length;
    renderHistoryPanel();
    if (typeof saveWorkState === 'function') saveWorkState();
}

function writeClipboard(text) {
    if (!text) return false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(() => {});
        return true;
    }
    const area = document.createElement('textarea');
    if (!area || !area.style || !document.body || typeof document.body.appendChild !== 'function') return false;
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    if (typeof area.select === 'function') area.select();
    let ok = false;
    try { ok = typeof document.execCommand === 'function' && document.execCommand('copy'); } catch (_) { ok = false; }
    if (typeof area.remove === 'function') area.remove();
    return ok;
}

let historyHintTimer = null;
function flashHistoryHint(text) {
    const hint = historyPanelEl && typeof historyPanelEl.querySelector === 'function'
        ? historyPanelEl.querySelector('.panel-hint')
        : null;
    if (!hint) return;
    if (!hint.dataset.original) hint.dataset.original = hint.textContent;
    hint.textContent = text;
    if (historyHintTimer) clearTimeout(historyHintTimer);
    historyHintTimer = setTimeout(() => {
        hint.textContent = hint.dataset.original;
    }, 1400);
}

function renderHistoryPanel() {
    const list = historyListEl;
    if (!list || typeof list.appendChild !== 'function') return;
    list.textContent = '';

    if (!state.history.length) {
        const empty = document.createElement('p');
        empty.className = 'history-empty';
        empty.textContent = 'No calculations yet.';
        list.appendChild(empty);
        return;
    }

    state.history.slice().reverse().forEach((entry) => {
        const expr = historyExpression(entry);
        const result = historyResultText(entry);
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'history-item';
        item.setAttribute('aria-label', 'Use ' + expr + (result ? ' equals ' + result : ''));

        const exprLine = document.createElement('span');
        exprLine.className = 'history-expr';
        exprLine.textContent = expr;
        item.appendChild(exprLine);

        if (result) {
            const resultLine = document.createElement('span');
            resultLine.className = 'history-result';
            resultLine.textContent = '= ' + result;
            item.appendChild(resultLine);
        }

        item.addEventListener('click', () => {
            state.expression = expr;
            state.cursor = expr.length;
            state.selectionAnchor = null;
            state.engExponent = null;
            state.justEvaluated = false;
            state.menu = null;
            updateDisplay();
            closeHistoryPanel();
        });

        const row = document.createElement('div');
        row.className = 'history-row';
        row.appendChild(item);

        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'history-copy';
        copy.textContent = 'Copy';
        copy.setAttribute('aria-label', 'Copy ' + (result || expr));
        copy.addEventListener('click', () => {
            if (writeClipboard(result || expr)) flashHistoryHint('Copied to clipboard.');
        });
        row.appendChild(copy);
        list.appendChild(row);
    });
}

function openHistoryPanel() {
    if (!historyPanelEl) return;
    closeHelpPanel();
    renderHistoryPanel();
    historyPanelEl.hidden = false;
    historyToggleEl?.setAttribute('aria-expanded', 'true');
}

function closeHistoryPanel() {
    if (!historyPanelEl) return;
    historyPanelEl.hidden = true;
    historyToggleEl?.setAttribute('aria-expanded', 'false');
}

function toggleHistoryPanel() {
    if (!historyPanelEl) return;
    if (historyPanelEl.hidden === false) closeHistoryPanel();
    else openHistoryPanel();
}

function openHelpPanel() {
    if (!helpPanelEl) return;
    closeHistoryPanel();
    helpPanelEl.hidden = false;
}

function closeHelpPanel() {
    if (helpPanelEl) helpPanelEl.hidden = true;
}

function toggleHelpPanel() {
    if (!helpPanelEl) return;
    if (helpPanelEl.hidden === false) closeHelpPanel();
    else openHelpPanel();
}

function closeOpenPanel() {
    let closed = false;
    if (historyPanelEl && historyPanelEl.hidden === false) { closeHistoryPanel(); closed = true; }
    if (helpPanelEl && helpPanelEl.hidden === false) { closeHelpPanel(); closed = true; }
    return closed;
}

function isPanelOpen() {
    return !!((historyPanelEl && historyPanelEl.hidden === false) ||
        (helpPanelEl && helpPanelEl.hidden === false));
}

function clearHistory() {
    state.history = [];
    state.historyIndex = -1;
    renderHistoryPanel();
    if (typeof saveWorkState === 'function') saveWorkState();
}

function copyCurrentResult() {
    const raw = (state.justEvaluated && state.lastResultText && state.lastResultText !== 'Error' ? state.lastResultText : '')
        || (typeof currentResultText === 'function' ? currentResultText() : '')
        || state.expression.trim();
    const shown = String(raw || '').replace(/^=\s*/, '').trim();
    if (!shown) {
        if (historyPanelEl && historyPanelEl.hidden === false) flashHistoryHint('Nothing to copy.');
        else if (typeof showSetting === 'function') showSetting('Nothing to copy');
        return false;
    }
    const ok = writeClipboard(shown);
    if (historyPanelEl && historyPanelEl.hidden === false) {
        flashHistoryHint(ok ? `Copied ${shown}` : 'Copy failed.');
    } else if (typeof showSetting === 'function') {
        showSetting(ok ? `Copied ${shown}` : 'Copy failed');
    }
    return ok;
}

function getCivilToolsUrl(overrideValue) {
    let raw = overrideValue;
    if (raw === undefined) {
        if (Number.isFinite(state.answer) && state.lastResultText !== 'Error' && (state.justEvaluated || state.lastResultText)) {
            raw = state.answer;
        } else if (typeof getActiveNumericTarget === 'function') {
            const target = getActiveNumericTarget();
            if (Number.isFinite(target)) raw = target;
        }
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
        return `civil-tools/index.html?val=${encodeURIComponent(String(Number(raw.toPrecision(12))))}`;
    }
    return 'civil-tools/index.html';
}

function sendToCivilTools(overrideValue) {
    const url = getCivilToolsUrl(overrideValue);
    if (typeof window !== 'undefined' && window.location && typeof window.location.assign === 'function') {
        window.location.assign(url);
    } else if (typeof window !== 'undefined' && window.location) {
        window.location.href = url;
    }
    return url;
}

// === MENUS (SET-UP style prompts drawn on the display) ===
// The display shows 2 lines of 33 monospace characters at the default scale.
// One line is the heading, so every menu page keeps its option line at 32 chars
// or less. Longer lists continue on further pages (dpad left / right).
