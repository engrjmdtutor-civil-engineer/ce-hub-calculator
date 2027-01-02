const CARET_MARK = '\u0001';

// Data screen elements are reused by the STAT, TABLE, matrix, and vector editors.
const dataAngleEl = el('data-angle');
const dataBadgeEl = el('data-badge');
const dataTitleEl = el('data-title');
const dataTabsEl = el('data-tabs');
const dataTableWrapEl = el('data-table-wrap');
const dataPromptEl = el('data-prompt');

// Keypad text -> KaTeX. The rules live in src/core/calc-syntax.js and are
// shared with src/core/math-engine.js, so the display and math.js cannot drift apart.
// Run the built-in parser at another angle unit, then put the old one back.
// src/core/math-engine.js uses this so compare() checks both engines at the same unit.
function evaluateWithAngle(source, angle) {
    const saved = state.angle;
    state.angle = angle || saved;
    try {
        return evaluateSafe(String(source));
    } finally {
        state.angle = saved;
    }
}

function toLatex(src) {
    return CalcSyntax.convert(src, 'latex', { balance: true });
}

function escapeDisplayText(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderSelection(node, text, range) {
    if (!node) return;
    node.classList.add('plain');
    node.innerHTML = escapeDisplayText(text.slice(0, range[0]))
        + '<span class="expr-selection">' + escapeDisplayText(text.slice(range[0], range[1])) + '</span>'
        + escapeDisplayText(text.slice(range[1]));
}

function renderLine(node, text, plain) {
    if (!node) return;
    node.classList.toggle('plain', plain);

    if (!text) {
        node.textContent = '';
        return;
    }

    if (plain || !window.katex) {
        node.textContent = text;
        return;
    }

    try {
        node.innerHTML = window.katex.renderToString(toLatex(text), {
            throwOnError: true,
            displayMode: false,
            strict: 'ignore',
        });
    } catch (_) {
        node.textContent = text;
    }
}

// KaTeX straight from LaTeX: used for matrix and vector results, which
// cannot go through the keypad converter.
function renderLatex(node, latex) {
    if (!node) return;

    if (!window.katex) {
        node.textContent = latex;
        return;
    }

    try {
        node.innerHTML = window.katex.renderToString(latex, {
            throwOnError: true,
            displayMode: false,
            strict: 'ignore',
        });
    } catch (_) {
        node.textContent = latex;
    }
}

// A grid of cells becomes a bracketed LaTeX matrix.
function gridToLatex(grid) {
    if (!Array.isArray(grid) || !grid.length) return null;

    const rows = grid.map((row) => row.map((cell) => {
        const text = String(cell).trim();
        return /^[+-]?\d+(\.\d+)?$/.test(text) ? text : text.replace(/\*/g, '\\cdot ');
    }).join(' & '));

    return `\\begin{bmatrix}${rows.join(' \\\\ ')}\\end{bmatrix}`;
}

function withCaret(text) {
    if (state.justEvaluated || !state.expression) return text;
    const at = Math.max(0, Math.min(state.cursor, state.expression.length));
    return state.expression.slice(0, at) + CARET_MARK + state.expression.slice(at);
}

function updateDisplay(overrideText = null, plain = false, latexBottom = null, matrixRows = 0) {
    if (!displayExpr || !displayResult) return;
    if (!state.statEditor && !state.gridEditor && typeof hideDataScreen === 'function') hideDataScreen();
    displayExpr.classList.remove('menu-head');
    delete displayExpr.dataset.page;
    displayResult.classList.remove('menu-block', 'hint');

    // OFF blanks the screen until ON is pressed.
    if (state.off) {
        renderLine(displayExpr, '', false);
        renderLine(displayResult, '', false);
        return;
    }

    let top = '';
    let bottom = '';
    let hint = false;

    if (overrideText === null) {
        top = withCaret(state.expression || '0');
    } else {
        const lines = String(overrideText).split('\n');
        if (lines.length > 1) {
            top = lines[0];
            bottom = lines.slice(1).join(' ');
        } else if (plain) {
            top = lines[0];
        } else {
            bottom = lines[0];
        }
    }

    // Show the expected shape of an integral or derivative while it is edited.
    if (overrideText === null && bottom === '' && state.expression) {
        const hintText = calculusHint(state.expression);
        if (hintText) { bottom = hintText; hint = true; }
    }

    if (overrideText !== null && bottom && typeof addHistoryEntry === 'function') {
        const match = /^=\s*(.+)$/.exec(bottom);
        if (match && top && top !== 'Error') addHistoryEntry(top, match[1]);
    }

    const selectionRange = overrideText === null && typeof getSelectionRange === 'function'
        ? getSelectionRange()
        : null;
    if (selectionRange) {
        renderSelection(displayExpr, state.expression, selectionRange);
    } else {
        renderLine(displayExpr, top, plain);
    }

    // A matrix result is drawn as a grid, not as one long line.
    displayResult.classList.toggle('matrix', !!latexBottom);
    displayResult.classList.toggle('tall', !!latexBottom && matrixRows > 3);
    if (latexBottom) {
        displayResult.classList.remove('plain', 'hint');
        renderLatex(displayResult, latexBottom);
    } else if (hint) {
        displayResult.classList.add('hint');
        renderLine(displayResult, bottom, true);
    } else {
        renderLine(displayResult, bottom, plain);
    }
}

function calculusHint(expression) {
    if (expression.includes('∫')) return '∫(f(X),a,b)';
    if (/d\/dx/.test(expression)) return 'd/dx(f(X),a)';
    return '';
}

// Canon-style menu screen: a heading with a page marker, then numbered rows
// of options. The current choice gets an active highlight.
function renderMenuScreen({ title, rows, pageInfo, columns }) {
    if (!displayExpr || !displayResult) return;
    if (!state.statEditor && !state.gridEditor && typeof hideDataScreen === 'function') hideDataScreen();

    if (state.off) {
        displayExpr.classList.remove('menu-head');
        delete displayExpr.dataset.page;
        displayResult.classList.remove('menu-block');
        renderLine(displayExpr, '', false);
        renderLine(displayResult, '', false);
        return;
    }

    displayExpr.classList.remove('plain');
    displayExpr.classList.add('menu-head');
    if (pageInfo) displayExpr.dataset.page = pageInfo;
    else delete displayExpr.dataset.page;
    displayExpr.textContent = title;

    displayResult.classList.remove('matrix', 'tall', 'hint');
    displayResult.classList.add('plain', 'menu-block');
    const cols = Math.max(1, columns || 1);
    let html = '<div class="menu-grid cols-' + cols + '">';
    for (const row of rows || []) {
        html += '<div class="menu-row">';
        for (const cell of row || []) {
            if (!cell) continue;
            html += '<span class="menu-item' + (cell.active ? ' active' : '') + '">'
                + '<span class="menu-num">' + escapeDisplayText(cell.num) + '</span>'
                + '<span class="menu-label">' + escapeDisplayText(cell.label) + '</span>'
                + '</span>';
        }
        html += '</div>';
    }
    html += '</div>';
    displayResult.innerHTML = html;
    casioText?.classList.add('hidden');
}

function hideDataScreen() {
    if (dataScreenEl && !dataScreenEl.hidden) dataScreenEl.hidden = true;
}

function renderDataScreen(options) {
    if (!dataScreenEl) return false;

    if (dataAngleEl) dataAngleEl.textContent = state.angle || 'DEG';
    if (dataBadgeEl) {
        dataBadgeEl.textContent = options.badge || '';
        dataBadgeEl.hidden = !options.badge;
    }
    if (dataTitleEl) dataTitleEl.textContent = options.title || 'Stat';

    if (dataTabsEl) {
        const items = Array.isArray(options.tabs) ? options.tabs : [];
        dataTabsEl.hidden = items.length === 0;
        dataTabsEl.innerHTML = items.map((tab) =>
            `<button type="button" class="data-tab${tab.active ? ' active' : ''}" data-stat-tab="${escapeDisplayText(tab.type)}" aria-pressed="${tab.active ? 'true' : 'false'}">${escapeDisplayText(tab.label)}</button>`
        ).join('');
    }

    if (dataTableWrapEl) {
        const columns = Array.isArray(options.columns) ? options.columns : [];
        const rowNumbers = options.rowNumbers !== false;
        const colgroup = (rowNumbers ? '<col class="data-col-row">' : '') + columns.map(() => '<col>').join('');
        let html = `<table class="data-table"><colgroup>${colgroup}</colgroup><thead><tr>`;
        if (rowNumbers) html += '<th class="data-row-head"></th>';
        html += columns.map((column) => `<th>${escapeDisplayText(column)}</th>`).join('');
        html += '</tr></thead><tbody>';
        for (const row of options.rows || []) {
            html += '<tr>';
            if (rowNumbers) html += `<th class="data-row-head" scope="row">${escapeDisplayText(String(row.number ?? ''))}</th>`;
            const rowCells = Array.isArray(row.cells) ? row.cells : [];
            for (let c = 0; c < columns.length; c++) {
                const cell = rowCells[c] || {};
                html += `<td class="data-cell${cell.selected ? ' selected' : ''}">${escapeDisplayText(cell.text || '')}</td>`;
            }
            html += '</tr>';
        }
        html += '</tbody></table>';
        dataTableWrapEl.innerHTML = html;
        dataTableWrapEl.querySelector?.('td.selected')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }

    if (dataPromptEl) dataPromptEl.innerHTML = options.prompt || '';
    dataScreenEl.hidden = false;
    return true;
}

function errorDetail(kind, expression) {
    const expr = String(expression || '').trim();
    if (kind === 'Syntax') {
        const open = (expr.match(/\(/g) || []).length;
        const close = (expr.match(/\)/g) || []).length;
        if (open !== close) return 'Syntax ERROR: check parentheses';
        return 'Syntax ERROR: check syntax';
    }
    if (/\/\s*0(?:\D|$)/.test(expr) || /÷\s*0(?:\D|$)/.test(expr)) return 'Math ERROR: divide by zero';
    if (/!/.test(expr) || /\b(log|ln)\(/.test(expr)) return 'Math ERROR: value out of range';
    return 'Math ERROR: check input';
}

function showError(kind, expression) {
    state.lastResultText = 'Error';
    state.justEvaluated = false;
    state.selectionAnchor = null;
    const expr = expression === undefined ? state.expression : expression;
    const detail = errorDetail(kind, expr);
    const text = String(expr || '').trim() ? `${expr}\n${detail}` : detail;
    updateDisplay(text, true);
}

// === SETTINGS MESSAGE ===
// Show a short status message with the current expression.
function showSetting(text) {
    updateDisplay(state.expression ? `${state.expression}\n${text}` : text, true);
}
