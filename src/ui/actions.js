const actionHandlers = {
    on: () => {
        state.off = false;
        state.mathRequest++;
        state.expression = '';
        state.selectionAnchor = null;
        state.lastResultText = '';
        state.justEvaluated = false;
        state.answer = 0;
        state.answerText = null;
        state.preAnswer = 0;
        state.preAnswerText = null;
        state.blockIndex = null;
        state.blockStmtIndex = null;
        state.memory = 0;
        saveWorkState();
        state.cursor = 0;
        state.menu = null;
        state.engExponent = null;
        state.storePending = false;
        updateDisplay();
    },
    ac: () => {
        state.mathRequest++;
        state.expression = '';
        state.selectionAnchor = null;
        state.lastResultText = '';
        state.justEvaluated = false;
        state.blockIndex = null;
        state.blockStmtIndex = null;
        state.cursor = 0;
        state.menu = null;
        state.engExponent = null;
        state.storePending = false;
        updateDisplay();
    },
    del: () => {
        if (deleteSelection()) return;
        pushUndo();
        state.selectionAnchor = null;
        if (state.justEvaluated) {
            state.expression = state.expression.slice(0, -1);
            state.cursor = state.expression.length;
        } else if (state.cursor > 0) {
            const at = Math.min(state.cursor, state.expression.length);
            state.expression = state.expression.slice(0, at - 1) + state.expression.slice(at);
            state.cursor = at - 1;
        }
        state.justEvaluated = false;
        state.engExponent = null;
        updateDisplay();
    },
    'replay-up': () => {
        if (!state.history.length) return;
        state.historyIndex = Math.max(0, state.historyIndex - 1);
        state.expression = historyExpression(state.history[state.historyIndex]);
        state.cursor = state.expression.length;
        state.selectionAnchor = null;
        state.engExponent = null;
        state.justEvaluated = false;
        updateDisplay();
    },
    'replay-down': () => {
        if (!state.history.length) return;
        state.historyIndex = Math.min(state.history.length - 1, state.historyIndex + 1);
        state.expression = historyExpression(state.history[state.historyIndex]);
        state.cursor = state.expression.length;
        state.selectionAnchor = null;
        state.engExponent = null;
        state.justEvaluated = false;
        updateDisplay();
    },
    'replay-left': () => nudgeCaret(-1),
    'replay-right': () => nudgeCaret(1),
    equals: evaluate,
    calc: startCalc,
    add: () => insertText('+', true),
    sub: () => insertText('−', true),
    mul: () => insertText(state.shift ? 'P(' : '×', !state.shift),
    div: () => insertText(state.shift ? 'C(' : '÷', !state.shift),
    ans: () => {
        if (state.shift) {
            const value = getActiveNumericTarget();
            if (Number.isFinite(value) && (state.mode === 'COMP' || state.mode === 'CPLX')) {
                openDrgMenu(value);
                return;
            }
            const next = angleNames[(angleNames.indexOf(state.angle) + 1) % angleNames.length];
            setAngle(next);
        } else if (state.answerText) {
            // Complex and matrix answers cannot use the Ans token, so paste
            // the text in brackets.
            insertText(`(${state.answerText})`);
        } else {
            insertText('Ans');
        }
    },
    exp: () => {
        const text = state.alpha ? 'e' : state.shift ? 'π' : '×10^(';
        insertText(text, !state.alpha && !state.shift);
    },
    negate: () => {
        if (state.shift && state.mode === 'CPLX') {
            insertText('∠', true);
            return;
        }
        insertText('(-');
    },
    lparen: () => {
        if (!state.shift) { insertText('(', false); return; }
        const current = state.justEvaluated && state.lastResultText ? state.lastResultText : state.expression;
        const before = state.justEvaluated ? current.trim() : current.slice(0, state.cursor).trim();
        insertText(before ? '%' : '/100', true);
    },
    rparen: () => insertText(state.alpha ? 'X' : state.shift ? ',' : ')'),
    square: () => insertText(state.shift ? '³' : '²', true),
    power: () => insertText(state.shift ? '^(1/4)' : '^(', true),
    sqrt: () => insertText(state.shift ? '∛(' : '√('),
    abs: () => insertText('abs('),
    reciprocal: () => insertText(state.alpha ? ':' : state.shift ? '!' : '^(-1)', state.shift || !state.alpha),
    integral: () => insertText(state.alpha ? 'L' : state.shift ? 'd/dx(' : '∫('),
    fraction: () => insertText('\u2044'),
    log: () => insertText(state.shift ? '10^(' : 'log('),
    ln: () => insertText(state.shift ? 'e^(' : 'ln('),
    sin: () => insertText(trigAction('sin')),
    cos: () => insertText(trigAction('cos')),
    tan: () => insertText(trigAction('tan')),
    sd: () => toggleDisplayExchange(),
    mplus: () => {
        const value = getActiveNumericTarget();
        if (Number.isFinite(value)) {
            state.memory += state.shift ? -value : value;
            saveWorkState();
        }
        updateIndicators();
    },
    rcl: () => {
        if (state.shift) {
            // STO: wait for a memory variable (0-9 or an Alpha letter).
            state.storePending = true;
            state.recallPending = false;
            showSetting('STO 0-9 A-F X Y M');
        } else {
            state.recallPending = true;
            state.storePending = false;
            showSetting('RCL 0-9 A-F X Y M');
        }
    },
    eng: () => {
        if (state.alpha) {
            insertText('i');
            return;
        }

        const num = getActiveNumericTarget();
        if (!Number.isFinite(num) || num === 0) return;

        const startExp = state.engExponent !== null
            ? state.engExponent + (state.shift ? -3 : 3)
            : Math.floor(Math.log10(Math.abs(num)) / 3) * 3;
        const { text, exp } = (state.engSymbol && typeof engineeringSymbolNotation === 'function')
            ? engineeringSymbolNotation(num, startExp)
            : engineeringNotation(num, startExp);

        state.engExponent = exp;
        state.expression = text;
        state.lastResultText = text;
        state.answer = num;
        state.answerText = null;
        state.justEvaluated = true;
        state.cursor = text.length;
        updateDisplay(text);
    },
    mode: openModeMenu,
    dms: () => {
        if (state.shift) {
            primeFactorize();
            return;
        }

        const value = getActiveNumericTarget();
        if (!Number.isFinite(value)) return;

        const current = (state.justEvaluated && state.lastResultText
            ? state.lastResultText
            : state.expression).trim();

        if (/[°′″]/.test(current)) {
            const text = formatResult(value);
            state.expression = text;
            state.lastResultText = text;
            state.answer = value;
            state.answerText = null;
            state.justEvaluated = true;
            state.cursor = text.length;
            updateDisplay(`${current}\n= ${text}`);
        } else {
            const text = decimalToDms(value);
            state.lastResultText = text;
            state.answer = value;
            state.answerText = null;
            state.justEvaluated = true;
            state.cursor = state.expression.length;
            updateDisplay(`${current}\n= ${text}`);
        }
        state.engExponent = null;
    },
    apps: openAppsMenu,
    convt: startConversion,
};

function handleButton(action, value) {
    // OFF: the keypad sleeps until ON is pressed.
    if (state.off) {
        if (action === 'on') actionHandlers.on();
        return;
    }

    if (action === 'reset') {
        if (state.shift) {
            openClrMenu();
            resetModifiers();
            return;
        }
        resetWorkState();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'on') {
        powerOff();
        resetModifiers();
        return;
    }

    if (action === 'help') {
        if (typeof openHelpPanel === 'function') openHelpPanel();
        else showSetting('Help: MODE opens modes, Apps opens tools, Shift+MODE setup, Alpha+AC reset, Ctrl+Z undo');
        resetModifiers();
        return;
    }

    if (state.calcPending) {
        handleCalcInput(action, value);
        resetModifiers();
        return;
    }

    if (state.gridEditor && typeof handleGridEditorButton === 'function') {
        handleGridEditorButton(action, value);
        resetModifiers();
        return;
    }

    if (state.distPending && typeof handleDistInputButton === 'function') {
        handleDistInputButton(action, value);
        resetModifiers();
        return;
    }

    if (state.statEditor) {
        handleStatEditorButton(action, value);
        resetModifiers();
        return;
    }

    if (state.tableEditor && typeof handleTableEditorButton === 'function') {
        handleTableEditorButton(action, value);
        if (action !== 'shift' && action !== 'alpha') resetModifiers();
        return;
    }

    if (state.menu) {
        const menu = state.menu;

        if (value !== undefined && /^[0-9]$/.test(value)) {
            if (menu.onDigit) {
                state.menu = null;
                menu.onDigit(Number(value));
            } else {
                const page = menu.pages[menu.page] || [];
                const item = page[Number(value) - 1];
                if (item) {
                    state.menu = null;
                    item.run();
                }
            }
        } else if (action === 'replay-up' || action === 'replay-down' || action === 'replay-left' || action === 'replay-right') {
            const step = (action === 'replay-down' || action === 'replay-right') ? 1 : -1;
            if (menu.onDigit && Array.isArray(menu.digitPages) && menu.digitPages.length > 1) {
                menu.page = Math.max(0, Math.min(menu.digitPages.length - 1, (menu.page || 0) + step));
                renderMenu();
            } else if (menu.pages && menu.pages.length > 1) {
                menu.page = Math.max(0, Math.min(menu.pages.length - 1, menu.page + step));
                renderMenu();
            }
        } else if (action === 'ac' || action === 'del' || action === 'apps') {
            state.menu = null;
            state.justEvaluated = false;
            updateDisplay();
        } else if (action === 'mode') {
            state.menu = null;
            state.justEvaluated = false;
            updateDisplay();
            if (state.shift) openSetupMenu();
            else openModeMenu();
        }
        resetModifiers();
        return;
    }

    if (action === 'shift') {
        if (state.recallPending) state.recallPending = false;
        state.shift = !state.shift;
        state.alpha = false;
        updateIndicators();
        return;
    }

    if (action === 'alpha') {
        if (state.recallPending) state.recallPending = false;
        state.alpha = !state.alpha;
        state.shift = false;
        updateIndicators();
        return;
    }

    if (state.alpha && alphaLetters[action]) {
        if (state.recallPending) state.recallPending = false;
        handleAlphaLetter(alphaLetters[action]);
        resetModifiers();
        return;
    }

    // STO with a digit memory variable.
    if (state.storePending && value !== undefined && /^[0-9]$/.test(value)) {
        state.storePending = false;
        const storedValue = getActiveNumericTarget();
        if (!Number.isFinite(storedValue)) {
            showSetting('STO: no value');
            resetModifiers();
            return;
        }
        pushUndo();
        setVariable(value, storedValue);
        showSetting(`STO ${value} = ${formatResult(storedValue)}`);
        resetModifiers();
        return;
    }

    // RCL with a digit or Alpha memory variable.
    if (state.recallPending) {
        if (value !== undefined && /^[0-9]$/.test(value)) {
            state.recallPending = false;
            insertText(value);
            resetModifiers();
            return;
        }
        if (state.alpha && alphaLetters[action]) {
            state.recallPending = false;
            handleAlphaLetter(alphaLetters[action]);
            resetModifiers();
            return;
        }
        if (action === 'mplus' && !state.alpha) {
            state.recallPending = false;
            insertText('M');
            resetModifiers();
            return;
        }
        state.recallPending = false;
    }

    if (state.storePending && action !== 'alpha' && action !== 'shift') {
        state.storePending = false;
    }

    if (state.shift && action === 'apps') {
        openConstantMenu();
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'apps') {
        if (typeof openPinnedMenu === 'function') openPinnedMenu();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'abs') {
        insertText('norm(');
        resetModifiers();
        return;
    }

    // Shift + DEL = Insert / overwrite, Shift + CA = OFF
    if (state.shift && action === 'del') {
        toggleInsertMode();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'ac') {
        powerOff();
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'ac') {
        resetWorkState();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'calc') {
        handleSolve();
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'calc') {
        evaluate();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'convt') {
        openConstantMenu();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'add') {
        insertText('Pol(', true);
        resetModifiers();
        return;
    }

    if (state.shift && action === 'sub') {
        insertText('Rec(', true);
        resetModifiers();
        return;
    }

    if (state.shift && action === 'fraction') {
        mixedFraction();
        resetModifiers();
        return;
    }

    if (state.shift && action === 'sd') {
        // Shift + F↔D toggles between mixed and improper fractions.
        toggleMixedFraction();
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'log') {
        insertText('logb(', true);
        resetModifiers();
        return;
    }

    if (state.alpha && action === 'ln') {
        scrollPreviousBlock();
        resetModifiers();
        return;
    }

    // Shift + digits: quick access to matrix, vector, equation, and distribution tools.
    if (state.shift && value === '1') { insertText('Trn(', true); resetModifiers(); return; }
    if (state.shift && value === '2') { insertText('Inv(', true); resetModifiers(); return; }
    if (state.shift && value === '3') { insertText('mod(', true); resetModifiers(); return; }
    if (state.shift && value === '4') { openVectorMenu(); resetModifiers(); return; }
    if (state.shift && value === '5') { openDistMenu(); resetModifiers(); return; }
    if (state.shift && value === '6') { insertText('Det(', true); resetModifiers(); return; }
    if (state.shift && value === '7') { openEqnMenu(); resetModifiers(); return; }
    if (state.shift && value === '8') { openMatrixMenu(); resetModifiers(); return; }

    // In BASE mode the base labels switch the active base.
    if (state.mode === 'BASE' && (action === 'sqrt' || action === 'power' || action === 'square' || action === 'fraction')) {
        if (action === 'sqrt') { state.base = 'HEX'; convertBase(16); }
        else if (action === 'power') { state.base = 'BIN'; convertBase(2); }
        else if (action === 'square') { state.base = 'OCT'; convertBase(8); }
        else if (action === 'fraction') { state.base = 'DEC'; convertBase(10); }
        saveWorkState();
        resetModifiers();
        return;
    }

    // BASE mode: hex digits A-F on the alpha-labelled keys.
    if (state.mode === 'BASE' && state.base === 'HEX') {
        const hexMap = { negate: 'A', dms: 'B', hyp: 'C', sin: 'D', cos: 'E', tan: 'F' };
        if (hexMap[action]) {
            insertText(hexMap[action], true);
            resetModifiers();
            return;
        }
    }

    // BASE mode: disable floating-point functions.
    if (state.mode === 'BASE' && (action === 'log' || action === 'ln' || action === 'exp')) {
        resetModifiers();
        return;
    }

    // BASE mode: digit validation.
    if (state.mode === 'BASE' && value !== undefined && /^[0-9]$/.test(value)) {
        const digit = Number(value);
        const ok = state.base === 'BIN' ? digit <= 1
            : state.base === 'OCT' ? digit <= 7
            : state.base === 'DEC' ? true
            : true;
        if (!ok) { resetModifiers(); return; }
    }

    if (state.shift && action === 'mode') {
        openSetupMenu();
        resetModifiers();
        return;
    }

    if (action === 'hyp') {
        openHypMenu();
        resetModifiers();
        return;
    }

    if (value !== undefined) {
        // Shift + 9 = CLR menu, Shift + 0 = ROUND
        if (state.shift && value === '9') { openClrMenu(); resetModifiers(); return; }
        if (state.shift && value === '0') { roundValue(); resetModifiers(); return; }

        if (state.alpha && value === '.') insertText('iRand(');
        else if (state.shift && value === '.') insertRandom();
        else if (!state.alpha) insertText(value);
        resetModifiers();
        return;
    }

    if (state.shift && action === 'equals') {
        insertText('MatAns', true);
        resetModifiers();
        return;
    }

    actionHandlers[action]?.();
    resetModifiers();
}

// Canon F-789SGA ◀Blk (ALPHA + ln): step backward through multi-statement ':'
// blocks inside the current expression, or recall prior calculation blocks from history.
function scrollPreviousBlock() {
    const activeExpr = String(state.expression || '').trim();
    const statements = typeof splitTopLevelStatements === 'function'
        ? splitTopLevelStatements(activeExpr).filter(Boolean)
        : [];

    if (statements.length > 1 && state.blockIndex === null) {
        const nextStmt = state.blockStmtIndex === null
            ? statements.length - 1
            : state.blockStmtIndex - 1;
        if (nextStmt >= 0) {
            state.blockStmtIndex = nextStmt;
            const stmt = statements[nextStmt];
            let label = `Blk ${nextStmt + 1}/${statements.length}`;
            try {
                const value = evaluateSafe(stmt);
                if (Number.isFinite(value)) label += `  = ${formatResult(value)}`;
            } catch (_) {}
            updateDisplay(`${stmt}\n${label}`, true);
            return;
        }
        state.blockStmtIndex = null;
    }

    const history = Array.isArray(state.history) ? state.history : [];
    if (!history.length) {
        showSetting('◀Blk: no previous block');
        return;
    }

    state.blockStmtIndex = null;
    if (state.blockIndex === null) {
        state.blockIndex = history.length - 1;
    } else if (state.blockIndex > 0) {
        state.blockIndex--;
    } else {
        state.blockIndex = history.length - 1;
    }

    const entry = history[state.blockIndex];
    const expr = historyExpression(entry);
    const result = entry && typeof entry === 'object' ? String(entry.result || '').trim() : '';
    state.expression = expr;
    state.cursor = expr.length;
    state.selectionAnchor = null;
    state.engExponent = null;
    state.justEvaluated = true;
    const status = `Blk ${state.blockIndex + 1}/${history.length}` + (result ? `  = ${result}` : '');
    updateDisplay(`${expr}\n${status}`, true);
}


