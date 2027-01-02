const spokenNames = {
    '×': 'Multiply', '÷': 'Divide', '−': 'Minus', '+': 'Plus', '=': 'Equals',
    '(': 'Open parenthesis', ')': 'Close parenthesis', '□/□': 'Fraction',
    '√□': 'Square root', '° ′ ″': 'Degrees minutes seconds',
};

function labelText(node) {
    return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
}

function initializeAccessibility() {
    document.querySelectorAll('.btn').forEach((btn) => {
        if (btn.hasAttribute('aria-label')) return;
        const main = labelText(btn.querySelector('.main-label'));
        if (!main) return;
        const parts = [spokenNames[main] || main];
        const shift = labelText(btn.querySelector('.shift-label'));
        const alpha = labelText(btn.querySelector('.alpha-label'));
        if (shift) parts.push('Shift: ' + shift);
        if (alpha) parts.push('Alpha: ' + alpha);
        btn.setAttribute('aria-label', parts.join(', '));
    });
}

initializeAccessibility();

// Use one delegated listener instead of binding every keypad key on startup.
// Clicks on labels inside a button still resolve to that button.
document.addEventListener('click', (event) => {
    const target = event.target;
    const button = target && typeof target.closest === 'function'
        ? target.closest('.btn, .dpad-btn')
        : null;
    if (button) handleButton(button.dataset.action, button.dataset.value);
});

document.getElementById('history-toggle')?.addEventListener('click', toggleHistoryPanel);
document.getElementById('history-close')?.addEventListener('click', closeHistoryPanel);
document.getElementById('history-clear')?.addEventListener('click', clearHistory);
document.getElementById('history-copy-current')?.addEventListener('click', copyCurrentResult);
document.getElementById('history-civil')?.addEventListener('click', () => sendToCivilTools());
document.getElementById('help-close')?.addEventListener('click', closeHelpPanel);
document.getElementById('help-pins')?.addEventListener('click', () => {
    closeHelpPanel();
    if (typeof openPinnedMenu === 'function') openPinnedMenu();
});
document.getElementById('help-civil')?.addEventListener('click', () => sendToCivilTools());
document.getElementById('data-back')?.addEventListener('click', () => {
    if (state.statEditor) closeStatEditor();
    else if (state.gridEditor && typeof closeGridEditor === 'function') closeGridEditor(true);
    else if (state.tableEditor && typeof closeTableEditor === 'function') closeTableEditor();
    else updateDisplay();
});
document.getElementById('data-tabs')?.addEventListener('click', (e) => {
    const tab = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('[data-stat-tab]')
        : null;
    if (!tab || !state.statEditor) return;
    statCommitEdit();
    state.statType = tab.dataset.statTab;
    state.statCol = Math.min(state.statCol, statColumns().length - 1);
    saveWorkState();
    updateIndicators();
    renderStatEditor();
});
document.getElementById('data-table-wrap')?.addEventListener('click', (e) => {
    const target = e.target;
    const cell = target && typeof target.closest === 'function' ? target.closest('td.data-cell') : null;
    if (!cell || typeof cell.closest !== 'function') return;
    const row = cell.closest('tr');
    const tbody = row && typeof row.closest === 'function' ? row.closest('tbody') : null;
    if (!row || !tbody) return;
    const rowIndex = Array.prototype.indexOf.call(tbody.children, row);
    if (rowIndex < 0) return;
    const rawCol = typeof cell.cellIndex === 'number'
        ? cell.cellIndex
        : Array.prototype.indexOf.call(row.children, cell);
    const hasRowHead = !!(row.querySelector && row.querySelector('th.data-row-head'));
    const colIndex = hasRowHead ? rawCol - 1 : rawCol;
    if (colIndex < 0) return;

    if (state.gridEditor) {
        const g = state.gridEditor;
        gridCommit();
        g.row = Math.max(0, Math.min(g.rows - 1, rowIndex));
        g.col = Math.max(0, Math.min(g.cols - 1, colIndex));
        renderGridEditor();
    } else if (state.statEditor) {
        statCommitEdit();
        const cols = statColumns();
        state.statRow = Math.max(0, Math.min(Math.max(0, state.statData.length - 1), rowIndex));
        state.statCol = Math.max(0, Math.min(cols.length - 1, colIndex));
        statEnsureRow(state.statRow);
        renderStatEditor();
    } else if (state.tableEditor) {
        const te = state.tableEditor;
        te.index = Math.max(0, Math.min(te.fields.length - 1, rowIndex));
        renderTableEditor();
    }
});

const keyMap = {
    '+': 'add', '-': 'sub', '*': 'mul', '/': 'div',
    Enter: 'equals', '=': 'equals', Escape: 'ac', Backspace: 'del',
    '(': 'lparen', ')': 'rparen', '^': 'power',
};

const letterKeyMap = {
    q: 'shift', a: 'alpha',
    r: 'sqrt', l: 'log', n: 'ln',
    s: 'sin', c: 'cos', t: 'tan',
    e: 'exp', f: 'fraction', d: 'dms', h: 'hyp',
};

const GRID_ARROW_ACTIONS = {
    ArrowUp: 'replay-up', ArrowDown: 'replay-down',
    ArrowLeft: 'replay-left', ArrowRight: 'replay-right',
};
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, [contenteditable="true"]';
const EDITABLE_SELECTOR = 'input, textarea, [contenteditable="true"]';

document.addEventListener('keydown', (e) => {
    const { key } = e;
    const target = e.target;
    const interactive = target && typeof target.closest === 'function'
        ? target.closest(INTERACTIVE_SELECTOR)
        : null;
    // Let the browser handle Enter and Space on focused controls.
    if (interactive && (key === 'Enter' || key === ' ')) return;
    if (key === 'Escape' && closeOpenPanel()) {
        e.preventDefault();
        return;
    }
    if (key === 'Escape' && getSelectionRange()) {
        e.preventDefault();
        state.selectionAnchor = null;
        updateDisplay();
        return;
    }
    if ((key === '?' || key === 'F1') && !e.ctrlKey && !e.metaKey && !isEditableTarget(target)) {
        e.preventDefault();
        toggleHelpPanel();
        return;
    }
    if (isPanelOpen()) return;
    // Keep Page Up and Page Down from scrolling the calculator page.
    if (key === 'PageUp' || key === 'PageDown') {
        if (!isEditableTarget(target)) e.preventDefault();
        return;
    }
    if (state.gridEditor || state.distPending) {
        if (e.ctrlKey || e.metaKey) return;
        if (key in GRID_ARROW_ACTIONS) {
            e.preventDefault();
            handleButton(GRID_ARROW_ACTIONS[key]);
            return;
        }
        if (key === 'Home' || key === 'End') {
            e.preventDefault();
            return;
        }
    }
    if (e.ctrlKey || e.metaKey) {
        const lower = key.toLowerCase();
        if (lower === 'a' && !e.shiftKey) { e.preventDefault(); selectAllExpression(); return; }
        if (lower === 'c' && e.shiftKey) { e.preventDefault(); copyCurrentResult(); return; }
        if (lower === 'z' && !e.shiftKey) { e.preventDefault(); undoExpression(); return; }
        if ((lower === 'z' && e.shiftKey) || lower === 'y') { e.preventDefault(); redoExpression(); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = key.toLowerCase();
    const inEditor = !!(state.gridEditor || state.statEditor || state.tableEditor || state.distPending);
    if (state.mode !== 'BASE' && !state.menu && letterKeyMap[letter]) {
        handleButton(letterKeyMap[letter]);
        return;
    }
    if (state.mode !== 'BASE' && !state.menu && !inEditor && !state.alpha) {
        if (letter === 'p') { e.preventDefault(); if (typeof openPinnedMenu === 'function') openPinnedMenu(); return; }
        if (letter === 'm') {
            e.preventDefault();
            if (e.shiftKey) openSetupMenu();
            else openModeMenu();
            return;
        }
        if (letter === 'u') { e.preventDefault(); startConversion(); return; }
        if (letter === 'k') { e.preventDefault(); openConstantMenu(); return; }
        if (letter === 'g') {
            e.preventDefault();
            if (e.shiftKey) { state.shift = true; handleButton('eng'); }
            else handleButton('eng');
            return;
        }
        if (letter === 'v' && state.mode === 'COMP') { e.preventDefault(); if (typeof openVerifyMenu === 'function') openVerifyMenu(); return; }
        if (letter === 'i') {
            e.preventDefault();
            if (state.mode === 'CPLX') insertText('i');
            else if (typeof openIneqMenu === 'function') openIneqMenu();
            return;
        }
        if (letter === 'b') { e.preventDefault(); if (typeof scrollPreviousBlock === 'function') scrollPreviousBlock(); return; }
        if (letter === 'x') { e.preventDefault(); insertText('X'); return; }
        if (letter === 'y') { e.preventDefault(); insertText('Y'); return; }
    }
    if ((key >= '0' && key <= '9') || key === '.') return handleButton(undefined, key);
    if (key === '[' || key === ']' || key === ',' || key === '%' || key === '!' || key === ':') return insertText(key);
    if (key === 'ArrowUp') { e.preventDefault(); handleButton('replay-up'); return; }
    if (key === 'ArrowDown') { e.preventDefault(); handleButton('replay-down'); return; }
    if (key === 'ArrowLeft') { e.preventDefault(); nudgeCaret(-1, e.shiftKey); return; }
    if (key === 'ArrowRight') { e.preventDefault(); nudgeCaret(1, e.shiftKey); return; }
    if (key === 'Home') { e.preventDefault(); setCaret(0, e.shiftKey); return; }
    if (key === 'End') { e.preventDefault(); setCaret(state.expression.length, e.shiftKey); return; }
    if (key in keyMap) {
        if (key === '/' || key === 'Enter' || key === '=') e.preventDefault();
        handleButton(keyMap[key]);
    }
});

function isEditableTarget(target) {
    return !!(target && typeof target.closest === 'function' && target.closest(EDITABLE_SELECTOR));
}

function currentResultText() {
    const shown = displayResult ? displayResult.textContent.trim() : '';
    if (shown && !/ERROR/i.test(shown)) return shown;
    if (state.justEvaluated && state.lastResultText && state.lastResultText !== 'Error') return state.lastResultText;
    return '';
}

document.addEventListener('copy', (e) => {
    if (isEditableTarget(e.target) || isPanelOpen()) return;
    const selected = selectedText();
    const text = selected || currentResultText();
    if (!text) return;
    e.preventDefault();
    if (e.clipboardData) e.clipboardData.setData('text/plain', text);
    else if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
});

document.addEventListener('cut', (e) => {
    if (isEditableTarget(e.target) || isPanelOpen()) return;
    const text = selectedText();
    if (!text) return;
    e.preventDefault();
    if (e.clipboardData) e.clipboardData.setData('text/plain', text);
    deleteSelection();
});

document.addEventListener('paste', (e) => {
    if (isEditableTarget(e.target) || isPanelOpen()) return;
    const raw = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
    const text = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim();
    if (!text) return;
    e.preventDefault();
    insertText(text);
});

let pendingWorker = null;
function showUpdateToast(registration) {
    const toast = document.getElementById('update-toast');
    if (!toast) return;
    pendingWorker = registration.waiting || registration.installing || null;
    if (!pendingWorker) return;
    toast.hidden = false;
}

document.getElementById('update-reload')?.addEventListener('click', () => {
    if (!pendingWorker) return;
    pendingWorker.postMessage({ type: 'SKIP_WAITING' });
});

if ('serviceWorker' in navigator && window.location && /^https?:/.test(window.location.protocol)) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').then((registration) => {
            if (registration.waiting) showUpdateToast(registration);
            registration.addEventListener('updatefound', () => {
                const worker = registration.installing;
                if (!worker) return;
                worker.addEventListener('statechange', () => {
                    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                        showUpdateToast(registration);
                    }
                });
            });
        }).catch(() => {});
        let reloading = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (reloading) return;
            reloading = true;
            window.location.reload();
        });
    });
}

// === FIT VIEW ===
// On phone screens, scale the calculator so the whole keypad stays on screen.
const FIT_KEY = 'calculator-fit-view';
const FIT_MIN_SCALE = 0.6;
const FIT_MARGIN = 16;
const fitMain = typeof document.querySelector === 'function' ? document.querySelector('main') : null;
const fitToggle = document.getElementById('fit-toggle');

function fitViewEnabled() {
    try { return localStorage.getItem(FIT_KEY) !== 'off'; } catch (_) { return true; }
}

function updateFitView() {
    const root = document.documentElement;
    const body = document.body;
    const main = fitMain;
    const toggle = fitToggle;
    if (!main || !body || typeof main.getBoundingClientRect !== 'function') return;
    const enabled = fitViewEnabled();
    if (toggle) {
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.title = enabled ? 'Fit view on' : 'Fit view off';
    }
    root.classList.remove('fit-view');
    body.classList.remove('fit-view');
    main.style.removeProperty('--fit-scale');

    const phone = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches;
    if (!phone || !enabled) return;

    const rect = main.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scale = Math.min(1, (window.innerHeight - FIT_MARGIN) / rect.height, (window.innerWidth - FIT_MARGIN) / rect.width);
    if (scale < FIT_MIN_SCALE) return;

    main.style.setProperty('--fit-scale', String(scale));
    root.classList.add('fit-view');
    body.classList.add('fit-view');
}

fitToggle?.addEventListener('click', () => {
    try { localStorage.setItem(FIT_KEY, fitViewEnabled() ? 'off' : 'on'); } catch (_) {}
    updateFitView();
});
if (typeof window.addEventListener === 'function') {
    window.addEventListener('resize', updateFitView);
    window.addEventListener('orientationchange', updateFitView);
}

function importCivilToolAnswer() {
    if (typeof window === 'undefined' || !window.location || typeof URLSearchParams !== 'function') return;
    const params = new URLSearchParams(window.location.search || '');
    const raw = params.get('ans');
    if (raw === null || raw.trim() === '') return;
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    const formatted = String(Number(num.toPrecision(12)));
    if (typeof commitPreAnswer === 'function') commitPreAnswer();
    state.answer = num;
    state.answerText = null;
    state.answerComplex = null;
    state.answerMatrix = null;
    state.expression = formatted;
    state.lastResultText = formatted;
    state.cursor = formatted.length;
    state.selectionAnchor = null;
    state.justEvaluated = true;
    state.menu = null;
    state.statEditor = false;
    state.gridEditor = null;
    state.tableEditor = null;
    if (typeof saveWorkState === 'function') saveWorkState();
    try {
        params.delete('ans');
        const query = params.toString();
        const nextUrl = window.location.pathname + (query ? `?${query}` : '') + (window.location.hash || '');
        window.history?.replaceState?.(null, '', nextUrl);
    } catch (_) {}
}

loadWorkState();
importCivilToolAnswer();
updateIndicators();
updateDisplay();
renderHistoryPanel();
updateFitView();
