const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context, CalcSyntax } = require('./helpers');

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

function wait(ms = 30) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

test('◀Blk (ALPHA+ln) cycles backward through calculation blocks and multi-statements', () => {
    calc.handleButton('alpha');
    calc.handleButton('ln');
    assert.match(displayExpr(), /◀Blk: no previous block/);

    evaluateExpression('2+3');
    evaluateExpression('10*4');
    assert.equal(calc.state.history.length, 2);

    calc.handleButton('alpha');
    calc.handleButton('ln');
    assert.equal(calc.state.expression, '10*4');
    assert.match(displayResult(), /Blk 2\/2/);
    assert.match(displayResult(), /40/);

    calc.handleButton('alpha');
    calc.handleButton('ln');
    assert.equal(calc.state.expression, '2+3');
    assert.match(displayResult(), /Blk 1\/2/);
    assert.match(displayResult(), /5/);

    // Multi-statement expression steps backward through ':' blocks first.
    calc.resetWorkState();
    calc.state.expression = '1+2:3*4';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('alpha');
    calc.handleButton('ln');
    assert.equal(displayExpr(), '3*4');
    assert.match(displayResult(), /Blk 2\/2.*= 12/);

    calc.handleButton('alpha');
    calc.handleButton('ln');
    assert.equal(displayExpr(), '1+2');
    assert.match(displayResult(), /Blk 1\/2.*= 3/);
});

test('VCTR Angle( computes angle between vectors across DEG/RAD/GRA and rejects invalid inputs', async () => {
    calc.state.vectors.A = [1, 0, 0];
    calc.state.vectors.B = [0, 1, 0];
    calc.state.vectors.C = [1, 0];
    calc.state.vectors.D = [0, 0, 0];

    calc.state.angle = 'DEG';
    const deg = await calc.evaluateVectorExpression('Angle(VctA,VctB)');
    assert.equal(deg.kind, 'scalar');
    closeTo(deg.value, 90);

    calc.state.angle = 'RAD';
    const rad = await calc.evaluateVectorExpression('Angle(VctA,VctB)');
    closeTo(rad.value, Math.PI / 2);

    calc.state.angle = 'GRA';
    const gra = await calc.evaluateVectorExpression('Angle(VctA,VctB)');
    closeTo(gra.value, 100);

    // Menu includes Angle( and Unit( on page 2.
    calc.openVectorMenu();
    const labels = calc.state.menu.pages.flat().map((item) => item.label);
    assert.ok(labels.includes('Angle('));
    assert.ok(labels.includes('Unit('));

    // Dimension mismatch and zero vector errors via keypad evaluation.
    calc.state.menu = null;
    calc.state.mode = 'VCTR';
    calc.state.expression = 'Angle(VctA,VctC)';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await wait();
    assert.match(displayResult(), /^Dimension ERROR/);

    calc.state.expression = 'Angle(VctA,VctD)';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await wait();
    assert.match(displayResult(), /^Math ERROR: zero vector/);

    await assert.rejects(() => calc.evaluateVectorExpression('Angle(VctA)'), /syntax/i);
});

test('VCTR Unit( normalizes vectors, supports chaining, and rejects zero vectors', async () => {
    calc.state.vectors.A = [3, 4];
    calc.state.vectors.B = [1, 2, 2];
    calc.state.vectors.D = [0, 0];

    const u2 = await calc.evaluateVectorExpression('Unit(VctA)');
    assert.equal(u2.kind, 'vector');
    closeTo(u2.value[0], 0.6);
    closeTo(u2.value[1], 0.8);

    const mag = await calc.evaluateVectorExpression('Abs(Unit(VctB))');
    closeTo(mag.value, 1);

    const angleUnit = await calc.evaluateVectorExpression('Angle(Unit(VctA),VctA)');
    closeTo(angleUnit.value, 0, 1e-6);

    calc.state.mode = 'VCTR';
    calc.state.expression = 'Unit(VctA)';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await wait();
    closeTo(calc.state.vectorAns[0], 0.6);
    closeTo(calc.state.vectorAns[1], 0.8);

    calc.state.expression = 'Unit(VctD)';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await wait();
    assert.match(displayResult(), /^Math ERROR: zero vector/);
});

test('RATIO solver uses an exact 1x3 dynamic grid and handles divide-by-zero', () => {
    calc.openAppsMenu();
    calc.handleButton('replay-down');
    calc.handleButton('replay-down');
    const page3 = calc.state.menu.pages[calc.state.menu.page];
    assert.equal(page3.map((item) => item.label).join('|'), 'Ratio|PreAns|Verify');

    // A:B = X:D -> 2:4 = X:10 => X=5
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.menu.title, 'RATIO');
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.gridEditor.rows, 1);
    assert.equal(calc.state.gridEditor.cols, 3);
    assert.deepEqual(calc.state.gridEditor.columns, ['A', 'B', 'D']);
    typeValue(2);
    typeValue(4);
    typeValue(10);
    assert.equal(calc.state.answer, 5);
    assert.equal(calc.state.lastResultText, 'X=5');

    // A:B = C:X -> 3:6 = 5:X => X=10
    calc.openRatioEditor('C_X');
    assert.equal(calc.state.gridEditor.rows, 1);
    assert.equal(calc.state.gridEditor.cols, 3);
    assert.deepEqual(calc.state.gridEditor.columns, ['A', 'B', 'C']);
    typeValue(3);
    typeValue(6);
    typeValue(5);
    assert.equal(calc.state.answer, 10);
    assert.equal(calc.state.lastResultText, 'X=10');

    // Divide by zero error.
    calc.openRatioEditor('X_D');
    typeValue(2);
    typeValue(0);
    typeValue(10);
    assert.equal(calc.state.lastResultText, 'Error');
    assert.match(displayResult(), /Math ERROR: divide by zero/);
});

test('PreAns tracks previous answer, works in expressions/LaTeX/persistence, and avoids Ans collision', async () => {
    evaluateExpression('10');
    assert.equal(calc.state.answer, 10);

    evaluateExpression('25');
    assert.equal(calc.state.answer, 25);
    assert.equal(calc.state.preAnswer, 10);

    evaluateExpression('PreAns+Ans');
    assert.equal(calc.state.answer, 35);
    assert.equal(calc.state.preAnswer, 25);

    assert.match(CalcSyntax.convert('PreAns+Ans', 'latex'), /\\mathrm\{PreAns\}\+\\mathrm\{Ans\}/);

    // Ensure complex Ans does not corrupt PreAns token.
    calc.state.preAnswer = 35;
    calc.state.preAnswerText = null;
    calc.state.answer = 3;
    calc.state.answerText = '3+4i';
    const captured = [];
    const origMathEval = calc.MathEngine.evaluate;
    calc.MathEngine.evaluate = (src, opts) => {
        captured.push({ src, opts });
        return origMathEval(src, opts);
    };
    try {
        evaluateExpression('PreAns+Ans');
        await wait(20);
    } finally {
        calc.MathEngine.evaluate = origMathEval;
    }
    assert.equal(captured[0].src, 'PreAns+(3+4i)');
    assert.equal(captured[0].opts.scope.preans, 35);

    // Persistence round-trip.
    calc.saveWorkState();
    calc.state.preAnswer = 0;
    calc.loadWorkState();
    assert.equal(calc.state.preAnswer, 35);
});
