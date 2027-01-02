// Shared grid editor used by equation, matrix, and vector modes.

function gridNumberText(value) {
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

function renderGridEditor() {
    const g = state.gridEditor;
    if (!g) return;
    const rows = [];
    for (let i = 0; i < g.rows; i++) {
        const cells = Array.from({ length: g.cols }, (_, c) => {
            const selected = g.row === i && g.col === c;
            let text = '';
            if (selected && g.editing) text = g.tail;
            else if (g.data[i]) text = gridNumberText(g.data[i][c]);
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
    const rows = Math.max(1, Number(config.rows) || 1);
    const cols = Math.max(1, Number(config.cols) || 1);
    const columns = Array.from({ length: cols }, (_, i) =>
        Array.isArray(config.columns) && config.columns[i] !== undefined
            ? config.columns[i]
            : String(i + 1)
    );
    const data = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
            const value = config.data && config.data[r] ? config.data[r][c] : null;
            return config.data && typeof value === 'number' && Number.isFinite(value) ? value : null;
        })
    );
    state.gridEditor = {
        kind: config.kind,
        eqnKind: config.eqnKind || null,
        ratioKind: config.ratioKind || null,
        ineqKind: config.ineqKind || null,
        ineqOp: config.ineqOp || null,
        name: config.name || '',
        rows,
        cols,
        columns,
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
    if (g.kind === 'eqn' || g.kind === 'ratio' || g.kind === 'ineq') {
        const result = g.kind === 'ratio'
            ? solveRatioGrid(g)
            : g.kind === 'ineq'
                ? solveIneqGrid(g)
                : solveEqnGrid(g);
        state.gridEditor = null;
        hideDataScreen();
        if (result.error) {
            state.expression = '';
            state.cursor = 0;
            showModeError(g.title, result.error);
            return;
        }
        commitPreAnswer();
        state.expression = result.summary;
        state.cursor = result.summary.length;
        state.answer = result.answer;
        state.answerText = result.answerText || null;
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
