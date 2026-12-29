const CARET_MARK = '\u0001';

// Keypad text -> KaTeX. The rules live in calc-syntax.js and are shared with
// math-engine.js, so the display and math.js cannot drift apart.
// Run the built-in parser at another angle unit, then put the old one back.
// math-engine.js uses this so compare() checks both engines at the same unit.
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

    // OFF blanks the screen until ON is pressed.
    if (state.off) {
        renderLine(displayExpr, '', false);
        renderLine(displayResult, '', false);
        return;
    }

    let top = '';
    let bottom = '';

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

    renderLine(displayExpr, top, plain);

    // A matrix result is drawn as a grid, not as one long line.
    displayResult.classList.toggle('matrix', !!latexBottom);
    displayResult.classList.toggle('tall', !!latexBottom && matrixRows > 3);
    if (latexBottom) {
        displayResult.classList.remove('plain');
        renderLatex(displayResult, latexBottom);
    } else {
        renderLine(displayResult, bottom, plain);
    }
}

// === MATH HELPERS ===
