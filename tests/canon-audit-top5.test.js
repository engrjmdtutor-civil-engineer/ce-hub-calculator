const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context } = require('./helpers');

beforeEach(() => calc.resetWorkState());

function displayExpr() {
    return context.document.getElementById('display-expr').textContent;
}

function displayResult() {
    return context.document.getElementById('display-result').textContent;
}

function evaluateExpression(expression) {
    calc.state.expression = expression;
    calc.state.cursor = expression.length;
    calc.state.justEvaluated = false;
    calc.handleButton('equals');
}

function typeValue(value) {
    if (value < 0) calc.handleButton('sub');
    for (const ch of String(Math.abs(value))) calc.handleButton(undefined, ch);
    calc.handleButton('equals');
}

function closeTo(actual, expected, tolerance = 1e-9) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

function assertMatrixClose(actual, expected, tolerance = 1e-9) {
    assert.equal(actual.length, expected.length, 'row count mismatch');
    for (let r = 0; r < expected.length; r++) {
        assert.equal(actual[r].length, expected[r].length, `col count mismatch at row ${r}`);
        for (let c = 0; c < expected[r].length; c++) {
            closeTo(actual[r][c], expected[r][c], tolerance);
        }
    }
}

function wait(ms = 30) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

test('MATX Ref( and Rref( compute echelon forms for square, singular, and rectangular matrices', async () => {
    // 2x3 augmented system: x + y = 3, 2x + 3y = 8 => x=1, y=2
    calc.state.matrices.A = [
        [1, 1, 3],
        [2, 3, 8],
    ];
    // 3x3 singular matrix
    calc.state.matrices.B = [
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9],
    ];
    // 2x2 invertible matrix requiring row swap (leading zero)
    calc.state.matrices.C = [
        [0, 2],
        [1, 3],
    ];

    calc.openMatrixMenu();
    const labels = calc.state.menu.pages.flat().map((item) => item.label);
    assert.ok(labels.includes('Ref('), 'MATX menu should include Ref(');
    assert.ok(labels.includes('Rref('), 'MATX menu should include Rref(');
    assert.equal(labels.length, 16, 'MATX menu should fill two 8-item pages cleanly');
    calc.state.menu = null;

    const refA = await calc.evaluateMatrixExpression('Ref(MatA)');
    assert.equal(refA.kind, 'matrix');
    assertMatrixClose(refA.value, [
        [1, 1.5, 4],
        [0, 1, 2],
    ]);

    const rrefA = await calc.evaluateMatrixExpression('Rref(MatA)');
    assert.equal(rrefA.kind, 'matrix');
    assertMatrixClose(rrefA.value, [
        [1, 0, 1],
        [0, 1, 2],
    ]);

    const rrefB = await calc.evaluateMatrixExpression('Rref(MatB)');
    assertMatrixClose(rrefB.value, [
        [1, 0, -1],
        [0, 1, 2],
        [0, 0, 0],
    ]);

    const rrefC = await calc.evaluateMatrixExpression('Rref(MatC)');
    assertMatrixClose(rrefC.value, [
        [1, 0],
        [0, 1],
    ]);

    // End-to-end keypad evaluation stores result in MatAns.
    calc.state.mode = 'MATX';
    calc.state.expression = 'Rref(MatA)';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await wait();
    assertMatrixClose(calc.state.matrixAns, [
        [1, 0, 1],
        [0, 1, 2],
    ]);

    // Error states: missing matrix, empty argument, and scalar (non-matrix) input.
    await assert.rejects(() => calc.evaluateMatrixExpression('Rref(MatD)'), /not set|dimension|undefined|empty/i);
    await assert.rejects(() => calc.evaluateMatrixExpression('Ref()'), /dimension|syntax|undefined/i);
    await assert.rejects(() => calc.evaluateMatrixExpression('Ref(5)'), /dimension/i);
    // Unclosed parenthesis directly in resolveMatrixCalls throws syntax error.
    assert.throws(() => context.resolveMatrixCalls('Ref([[1,2]]', context.math), /parenthesis/i);
});

test('INEQ solver uses exact 1x3/1x4 dynamic grids and solves quadratic & cubic inequalities', () => {
    // Reach INEQ through EQN menu (may be on page 2 due to label width pagination).
    calc.openEqnMenu();
    const eqnItems = calc.state.menu.pages.flat();
    const ineqItem = eqnItems.find((item) => item.label === 'INEQ');
    assert.ok(ineqItem, 'EQN menu should include INEQ');
    ineqItem.run();
    assert.equal(calc.state.menu.title, 'INEQ');
    assert.equal(
        calc.state.menu.pages.flat().map((item) => item.label).join('|'),
        'Quadratic|Cubic'
    );

    // Quadratic: x² - 1 ≤ 0 -> exact 1x3 grid, result -1≤X≤1
    calc.handleButton(undefined, '1'); // Quadratic
    calc.handleButton(undefined, '4'); // aX²+bX+c≤0
    assert.equal(calc.state.gridEditor.rows, 1);
    assert.equal(calc.state.gridEditor.cols, 3);
    assert.deepEqual(calc.state.gridEditor.columns, ['a', 'b', 'c']);
    typeValue(1);
    typeValue(0);
    typeValue(-1);
    assert.equal(calc.state.lastResultText, '-1≤X≤1');
    assert.equal(calc.state.answerText, '-1≤X≤1');

    // Double root inclusive: x² - 2x + 1 ≤ 0 -> X=1 (no duplicate intervals)
    context.openIneqEditor('quad', '≤');
    typeValue(1);
    typeValue(-2);
    typeValue(1);
    assert.equal(calc.state.lastResultText, 'X=1');

    // Double root strict: x² - 2x + 1 > 0 -> X<1, X>1
    context.openIneqEditor('quad', '>');
    typeValue(1);
    typeValue(-2);
    typeValue(1);
    assert.equal(calc.state.lastResultText, 'X<1, X>1');

    // Always true & no solution: x² + 1 > 0 / < 0
    context.openIneqEditor('quad', '>');
    typeValue(1);
    typeValue(0);
    typeValue(1);
    assert.equal(calc.state.lastResultText, 'All Real Numbers');

    context.openIneqEditor('quad', '<');
    typeValue(1);
    typeValue(0);
    typeValue(1);
    assert.equal(calc.state.lastResultText, 'No Solution');

    // Cubic: (x-1)(x-2)(x-3) = x³ - 6x² + 11x - 6 < 0 -> exact 1x4 grid
    context.openIneqMenu();
    calc.handleButton(undefined, '2'); // Cubic
    calc.handleButton(undefined, '3'); // <0
    assert.equal(calc.state.gridEditor.rows, 1);
    assert.equal(calc.state.gridEditor.cols, 4);
    assert.deepEqual(calc.state.gridEditor.columns, ['a', 'b', 'c', 'd']);
    typeValue(1);
    typeValue(-6);
    typeValue(11);
    typeValue(-6);
    assert.equal(calc.state.lastResultText, 'X<1, 2<X<3');

    // Constant-only nonzero inequality: 0x² + 0x + 5 > 0 -> All Real Numbers
    context.openIneqEditor('quad', '>');
    typeValue(0);
    typeValue(0);
    typeValue(5);
    assert.equal(calc.state.lastResultText, 'All Real Numbers');

    // All-zero coefficients -> Math ERROR
    context.openIneqEditor('quad', '>');
    typeValue(0);
    typeValue(0);
    typeValue(0);
    assert.equal(calc.state.lastResultText, 'Error');
    assert.match(displayResult(), /Math ERROR: all coefficients are zero/);
});

test('Verify menu and evaluation handle all 6 comparators and error states', () => {
    calc.openAppsMenu();
    const verifyItem = calc.state.menu.pages.flat().find((item) => item.label === 'Verify');
    assert.ok(verifyItem, 'COMP Apps menu should include Verify');
    verifyItem.run();
    assert.equal(calc.state.menu.title, 'VERIFY');
    assert.equal(
        calc.state.menu.pages.flat().map((item) => item.label).join('|'),
        '=|≠|>|<|≥|≤'
    );
    calc.state.menu = null;

    evaluateExpression('2+3=5');
    assert.equal(calc.state.lastResultText, 'TRUE');
    assert.equal(calc.state.answer, 1);
    assert.equal(calc.state.answerText, 'TRUE');
    assert.match(displayResult(), /= TRUE/);

    evaluateExpression('2+3=6');
    assert.equal(calc.state.lastResultText, 'FALSE');
    assert.equal(calc.state.answer, 0);
    assert.equal(calc.state.answerText, 'FALSE');

    evaluateExpression('3≤3');
    assert.equal(calc.state.lastResultText, 'TRUE');

    evaluateExpression('3<3');
    assert.equal(calc.state.lastResultText, 'FALSE');

    evaluateExpression('4≠5');
    assert.equal(calc.state.lastResultText, 'TRUE');

    evaluateExpression('5≥5');
    assert.equal(calc.state.lastResultText, 'TRUE');

    evaluateExpression('4>5');
    assert.equal(calc.state.lastResultText, 'FALSE');

    // ASCII fallbacks.
    evaluateExpression('2<=2');
    assert.equal(calc.state.lastResultText, 'TRUE');
    evaluateExpression('3!=3');
    assert.equal(calc.state.lastResultText, 'FALSE');
    evaluateExpression('7>=4');
    assert.equal(calc.state.lastResultText, 'TRUE');

    // Error states.
    evaluateExpression('1/0=0');
    assert.match(displayResult(), /^Math ERROR/);

    evaluateExpression('2+=3');
    assert.match(displayResult(), /^Syntax ERROR/);

    evaluateExpression('1<2<3');
    assert.match(displayResult(), /^Syntax ERROR/);
});

test('ENG Sym formats SI prefixes, supports ENG/SHIFT+ENG shifting, persists, and resets in CLR Setup', () => {
    calc.openSetupMenu();
    const engItem = calc.state.menu.pages[2].find((item) => item.label === 'ENG Sym');
    assert.ok(engItem, 'SET-UP page 3 should include ENG Sym');
    engItem.run();
    assert.equal(calc.state.menu.title, 'ENG SYMBOL');
    calc.handleButton(undefined, '1'); // ON
    assert.equal(calc.state.engSymbol, true);

    evaluateExpression('450000');
    assert.equal(calc.state.lastResultText, '450k');

    evaluateExpression('0.0025');
    assert.equal(calc.state.lastResultText, '2.5m');

    evaluateExpression('1500000');
    assert.equal(calc.state.lastResultText, '1.5M');

    // Values within [1, 1000) stay plain unless shifted.
    evaluateExpression('42');
    assert.equal(calc.state.lastResultText, '42');

    // ENG starts at exp=0 ('42'), next ENG shifts exp up by +3 ('0.042k').
    calc.handleButton('eng');
    assert.equal(calc.state.lastResultText, '42');
    assert.equal(displayResult(), '42');
    calc.handleButton('eng');
    assert.equal(calc.state.lastResultText, '0.042k');
    assert.equal(displayResult(), '0.042k');

    // SHIFT+ENG shifts exponent back down by -3 ('0.042k' -> '42').
    calc.handleButton('shift');
    calc.handleButton('eng');
    assert.equal(calc.state.lastResultText, '42');
    assert.equal(displayResult(), '42');

    // Persistence round-trip.
    calc.saveWorkState();
    calc.state.engSymbol = false;
    calc.loadWorkState();
    assert.equal(calc.state.engSymbol, true);

    // CLR Setup resets engSymbol back to false.
    calc.openClrMenu();
    calc.handleButton(undefined, '1'); // Setup
    assert.equal(calc.state.engSymbol, false);

    // Out-of-range values clamp to Exa (10^18); non-multiple-of-3 exponents fall back to engineeringNotation.
    const huge = context.engineeringSymbolNotation(1e24);
    assert.equal(huge.text, '1000000E');
    const oddExp = context.engineeringSymbolNotation(1000, 1);
    assert.equal(oddExp.text, '100×10^(1)');
});
