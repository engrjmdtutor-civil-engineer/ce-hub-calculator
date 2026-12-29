const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context } = require('./helpers');

beforeEach(() => calc.resetWorkState());

function typeValue(value) {
    if (value < 0) calc.handleButton('sub');
    for (const ch of String(Math.abs(value))) calc.handleButton(undefined, ch);
    calc.handleButton('equals');
}

function typeGrid(values) {
    for (const value of values) typeValue(value);
}

function closeTo(actual, expected, tolerance = 1e-6) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

test('EQN solves 2, 3, and 4 unknown linear systems', () => {
    calc.openEqnEditor('2');
    typeGrid([1, 1, 3, 1, -1, 1]);
    assert.equal(calc.state.lastResultText, 'X=2, Y=1');

    calc.openEqnEditor('3');
    typeGrid([1, 1, 1, 6, 0, 1, 1, 5, 0, 0, 1, 3]);
    assert.equal(calc.state.lastResultText, 'X=1, Y=2, Z=3');

    calc.openEqnEditor('4');
    typeGrid([1, 0, 0, 0, 1, 1, 1, 0, 0, 3, 1, 1, 1, 0, 6, 1, 1, 1, 1, 10]);
    assert.equal(calc.state.lastResultText, 'X=1, Y=2, Z=3, T=4');

    calc.openEqnEditor('2');
    typeGrid([1, 1, 1, 1, 1, 2]);
    assert.match(context.document.getElementById('display-result').textContent, /no unique solution/);
});

test('EQN solves quadratic and cubic equations, including complex roots', () => {
    calc.openEqnEditor('quad');
    typeGrid([1, -5, 6]);
    assert.match(calc.state.lastResultText, /X1=3/);
    assert.match(calc.state.lastResultText, /X2=2/);

    calc.openEqnEditor('quad');
    typeGrid([1, 0, 1]);
    assert.match(calc.state.lastResultText, /i/);

    const cubicRoots = calc.polynomialRoots([1, -6, 11, -6])
        .map((root) => Math.round(root.re))
        .sort((a, b) => a - b);
    assert.deepEqual(cubicRoots, [1, 2, 3]);

    calc.openEqnEditor('cubic');
    typeGrid([1, -6, 11, -6]);
    assert.match(calc.state.lastResultText, /X1=/);
    assert.match(calc.state.lastResultText, /X3=/);
});

test('EQN solves quartic equations, including complex roots', () => {
    calc.openEqnEditor('quartic');
    typeGrid([1, -10, 35, -50, 24]);
    const roots = calc.polynomialRoots([1, -10, 35, -50, 24])
        .map((root) => Math.round(root.re))
        .sort((a, b) => a - b);
    assert.deepEqual(roots, [1, 2, 3, 4]);
    assert.match(calc.state.lastResultText, /X1=/);
    assert.match(calc.state.lastResultText, /X4=/);

    calc.openEqnEditor('quartic');
    typeGrid([1, 0, 0, 0, 1]);
    assert.match(calc.state.lastResultText, /i/);
});

test('TABLE includes optional g(x) column', () => {
    calc.state.mode = 'TABLE';
    calc.state.expression = 'X';
    calc.state.cursor = 1;
    calc.openTableEditor();
    calc.state.tableEditor.fields[1].input = '2';
    calc.state.tableEditor.fields[2].input = '1';
    calc.state.tableEditor.fields[3].input = 'X+1';
    calc.state.tableEditor.index = 3;
    calc.handleTableEditorButton('equals');
    const html = context.document.getElementById('data-table-wrap').innerHTML;
    assert.match(html, /g\(X\)/);
    assert.match(html, /f\(X\)/);
    assert.match(html, />3</);
});

test('MATX editor stores matrices and supports det, trn, inv, and arithmetic', async () => {
    calc.startMatrixEditor('A', 2, 2);
    typeGrid([1, 2, 3, 4]);
    assert.deepEqual(calc.state.matrices.A, [[1, 2], [3, 4]]);

    const det = await calc.evaluateMatrixExpression('Det(MatA)');
    assert.equal(det.kind, 'scalar');
    assert.equal(det.value, -2);

    const trn = await calc.evaluateMatrixExpression('Trn(MatA)');
    assert.deepEqual(trn.value, [[1, 3], [2, 4]]);

    const inv = await calc.evaluateMatrixExpression('MatA^-1');
    assert.deepEqual(inv.value, [[-2, 1], [1.5, -0.5]]);

    const product = await calc.evaluateMatrixExpression('MatA*MatA');
    assert.deepEqual(product.value, [[7, 10], [15, 22]]);

    const sum = await calc.evaluateMatrixExpression('MatA+MatA');
    assert.deepEqual(sum.value, [[2, 4], [6, 8]]);

    await assert.rejects(() => calc.evaluateMatrixExpression('MatA+[[1,2,3]]'), /dimension/i);
});

test('VCTR editor stores vectors and supports dot, cross, and magnitude', async () => {
    calc.startVectorEditor('A', 3);
    typeGrid([1, 2, 3]);
    calc.startVectorEditor('B', 3);
    typeGrid([4, 5, 6]);
    assert.deepEqual(calc.state.vectors.A, [1, 2, 3]);
    assert.deepEqual(calc.state.vectors.B, [4, 5, 6]);

    const dot = await calc.evaluateVectorExpression('Dot(VctA,VctB)');
    assert.equal(dot.value, 32);

    const cross = await calc.evaluateVectorExpression('VctA×VctB');
    assert.deepEqual(cross.value, [-3, 6, -3]);

    const magnitude = await calc.evaluateVectorExpression('Abs(VctA)');
    closeTo(magnitude.value, Math.sqrt(14));

    calc.startVectorEditor('C', 2);
    typeGrid([1, 2]);
    await assert.rejects(() => calc.evaluateVectorExpression('VctA×VctC'), /length|size|dimension/i);
});

test('MATX and VCTR modes evaluate from the keypad and store Ans', async () => {
    calc.startMatrixEditor('A', 2, 2);
    typeGrid([1, 2, 3, 4]);
    calc.startMatrixEditor('B', 2, 3);
    typeGrid([1, 2, 3, 4, 5, 6]);

    calc.state.mode = 'MATX';
    calc.state.expression = 'MatA*MatA';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(calc.state.matrixAns, [[7, 10], [15, 22]]);

    calc.state.expression = 'MatA+MatB';
    calc.state.cursor = calc.state.expression.length;
    calc.handleButton('equals');
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match(context.document.getElementById('display-result').textContent, /Dimension ERROR/);

    calc.state.mode = 'VCTR';
    calc.state.expression = 'VctA';
    calc.state.cursor = 4;
    calc.state.justEvaluated = false;
    calc.handleVectorEvaluate();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match(context.document.getElementById('display-result').textContent, /not set/i);
});

test('distribution functions return correct values and reject bad inputs', () => {
    closeTo(calc.computeDistribution('normalPd', [0, 0, 1]), 0.3989422804);
    closeTo(calc.computeDistribution('normalCd', [-1, 1, 0, 1]), 0.682689492, 1e-5);
    closeTo(calc.computeDistribution('normalCd', [-10, 1.96, 0, 1]), 0.975, 1e-4);
    closeTo(calc.computeDistribution('inverseNormal', [0.975, 0, 1]), 1.96, 1e-4);
    closeTo(calc.computeDistribution('binomialPd', [2, 4, 0.5]), 0.375);
    closeTo(calc.computeDistribution('binomialCd', [2, 4, 0.5]), 0.6875);
    closeTo(calc.computeDistribution('poissonPd', [0, 2]), Math.exp(-2));
    closeTo(calc.computeDistribution('poissonCd', [1, 2]), 3 * Math.exp(-2));

    assert.ok(Number.isNaN(calc.computeDistribution('normalPd', [0, 0, 0])));
    assert.ok(Number.isNaN(calc.computeDistribution('binomialPd', [5, 4, 0.5])));
    assert.ok(Number.isNaN(calc.computeDistribution('poissonPd', [1, 0])));
    assert.ok(Number.isNaN(calc.computeDistribution('inverseNormal', [1.2, 0, 1])));
});

test('distribution input flow computes a result from keypad keys', () => {
    calc.startDistInput('binomialPd');
    calc.handleButton(undefined, '2');
    calc.handleButton('equals');
    calc.handleButton(undefined, '4');
    calc.handleButton('equals');
    calc.handleButton(undefined, '0');
    calc.handleButton(undefined, '.');
    calc.handleButton(undefined, '5');
    calc.handleButton('equals');
    closeTo(Number(calc.state.lastResultText), 0.375);
});

test('Mod works in COMP and CLR menu resets setup, memory, or all', () => {
    calc.state.expression = 'mod(7,3)';
    calc.handleButton('equals');
    assert.equal(calc.state.answer, 1);

    calc.state.memory = 5;
    calc.state.variables.A = 3;
    calc.handleButton('shift');
    calc.handleButton(undefined, '9');
    assert.equal(calc.state.menu.title, 'CLR');
    calc.handleButton(undefined, '2');
    assert.equal(calc.state.memory, 0);
    assert.equal(calc.state.variables.A, 0);

    calc.state.angle = 'RAD';
    calc.state.numberFormat = 'FIX';
    calc.handleButton('shift');
    calc.handleButton(undefined, '9');
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.angle, 'DEG');
    assert.equal(calc.state.numberFormat, 'NORM');

    calc.state.mode = 'MATX';
    calc.handleButton('shift');
    calc.handleButton(undefined, '9');
    calc.handleButton(undefined, '3');
    assert.equal(calc.state.mode, 'COMP');
});
