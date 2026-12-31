const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context, CalcSyntax } = require('./helpers');

beforeEach(() => calc.resetWorkState());

function displayResult() {
    return context.document.getElementById('display-result').textContent;
}

function evaluateExpression(expression) {
    calc.state.expression = expression;
    calc.state.cursor = expression.length;
    calc.state.justEvaluated = false;
    calc.handleButton('equals');
}

function wait(ms = 30) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function closeTo(actual, expected, tolerance = 1e-9) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

test('Max and Min evaluate two or more values and work with memory', () => {
    assert.equal(calc.evaluateSafe('Max(2,7)'), 7);
    assert.equal(calc.evaluateSafe('Min(2,7)'), 2);
    assert.equal(calc.evaluateSafe('Max(1,5,3)'), 5);
    assert.equal(calc.evaluateSafe('Min(-3,-7)'), -7);
    assert.equal(calc.evaluateSafe('Max(Min(5,2),4)'), 4);
    assert.ok(Number.isNaN(calc.evaluateSafe('Max(1)')));
    assert.ok(Number.isNaN(calc.evaluateSafe('Max()')));

    calc.state.memory = 10;
    assert.equal(calc.evaluateSafe('Max(M,5)+Min(M,5)'), 15);

    evaluateExpression('Max(2,7)');
    assert.equal(displayResult(), '= 7');
    evaluateExpression('Min(-3,-7)');
    assert.equal(displayResult(), '= -7');
});

test('Max and Min are in the COMP Apps menu and reject malformed input', async () => {
    calc.openAppsMenu();
    calc.handleButton('replay-down');
    const page = calc.state.menu.pages[calc.state.menu.page];
    assert.equal(page.map((item) => item.label).join('|'), 'Mod(|Max(|Min(');

    calc.handleButton(undefined, '2');
    assert.equal(calc.state.expression, 'Max(');

    evaluateExpression('Max(1,');
    assert.match(displayResult(), /^Syntax ERROR/);

    evaluateExpression('Max(1)');
    await wait();
    assert.match(displayResult(), /^Math ERROR/);
});

test('the HYP menu inserts hyperbolic and inverse hyperbolic functions', () => {
    calc.handleButton('hyp');
    assert.equal(calc.state.menu.title, 'HYP');
    assert.equal(
        calc.state.menu.pages[0].map((item) => item.label).join('|'),
        'sinh(|cosh(|tanh(|sinh⁻¹(|cosh⁻¹(|tanh⁻¹('
    );

    calc.handleButton(undefined, '4');
    assert.equal(calc.state.expression, 'asinh(');
    calc.handleButton(undefined, '1');
    calc.handleButton('rparen');
    calc.handleButton('equals');
    closeTo(calc.state.answer, Math.asinh(1));

    calc.resetWorkState();
    calc.handleButton('hyp');
    calc.handleButton(undefined, '1');
    calc.handleButton(undefined, '1');
    calc.handleButton('rparen');
    calc.handleButton('equals');
    closeTo(calc.state.answer, Math.sinh(1));

    calc.resetWorkState();
    evaluateExpression('acosh(2)');
    closeTo(calc.state.answer, Math.acosh(2));
    evaluateExpression('atanh(0.5)');
    closeTo(calc.state.answer, Math.atanh(0.5));

    assert.match(CalcSyntax.convert('asinh(1)', 'latex', { balance: true }), /\\sinh\^\{-1\}/);
    assert.match(CalcSyntax.convert('atanh(0.5)', 'latex', { balance: true }), /\\tanh\^\{-1\}/);
});

test('Ide builds identity matrices from 1x1 to 4x4 and rejects bad sizes', async () => {
    const identity2 = await calc.evaluateMatrixExpression('Ide(2)');
    assert.equal(identity2.kind, 'matrix');
    assert.equal(JSON.stringify(identity2.value), '[[1,0],[0,1]]');

    const identity3 = await calc.evaluateMatrixExpression('Ide(1+1)');
    assert.equal(JSON.stringify(identity3.value), '[[1,0],[0,1]]');

    for (const bad of ['Ide(0)', 'Ide(5)', 'Ide(2.5)', 'Ide()']) {
        await assert.rejects(() => calc.evaluateMatrixExpression(bad), /dimension/i, bad);
    }

    calc.resetWorkState();
    calc.state.mode = 'MATX';
    calc.state.expression = 'Ide(2)';
    calc.state.cursor = 6;
    calc.handleButton('equals');
    await wait();
    assert.equal(JSON.stringify(calc.state.matrixAns), '[[1,0],[0,1]]');
    assert.equal(calc.state.lastResultText, '[1, 0] [0, 1]');
});

test('Adj returns the adjugate, including singular matrices, and rejects non-square input', async () => {
    calc.state.matrices.A = [[2, 3], [4, 5]];
    const adjA = await calc.evaluateMatrixExpression('Adj(MatA)');
    assert.equal(JSON.stringify(adjA.value), '[[5,-3],[-4,2]]');

    const twice = await calc.evaluateMatrixExpression('Adj(Adj(MatA))');
    assert.equal(JSON.stringify(twice.value), '[[2,3],[4,5]]');

    const nested = await calc.evaluateMatrixExpression('Adj(Ide(2))');
    assert.equal(JSON.stringify(nested.value), '[[1,0],[0,1]]');

    calc.state.matrices.C = [[1, 2], [2, 4]];
    const singular = await calc.evaluateMatrixExpression('Adj(MatC)');
    assert.equal(JSON.stringify(singular.value), '[[4,-2],[-2,1]]');

    calc.state.matrices.B = [[1, 2, 3], [4, 5, 6]];
    await assert.rejects(() => calc.evaluateMatrixExpression('Adj(MatB)'), /dimension/i);

    calc.resetWorkState();
    calc.state.mode = 'MATX';
    calc.state.matrices.A = [[2, 3], [4, 5]];
    calc.state.expression = 'Adj(MatA)';
    calc.state.cursor = 9;
    calc.handleButton('equals');
    await wait();
    assert.equal(JSON.stringify(calc.state.matrixAns), '[[5,-3],[-4,2]]');
    assert.equal(calc.state.lastResultText, '[5, -3] [-4, 2]');
});

test('MATX Apps lists Ide and Adj, and bad dimensions show Dimension ERROR', async () => {
    calc.openMatrixMenu();
    const labels = calc.state.menu.pages.flat().map((item) => item.label);
    assert.ok(labels.includes('Ide('));
    assert.ok(labels.includes('Adj('));

    calc.handleButton('replay-down');
    const page = calc.state.menu.pages[calc.state.menu.page];
    assert.equal(page[3].label, 'Ide(');
    assert.equal(page[4].label, 'Adj(');
    calc.handleButton(undefined, '4');
    assert.equal(calc.state.expression, 'Ide(');

    calc.resetWorkState();
    calc.state.mode = 'MATX';
    calc.state.expression = 'Ide(5)';
    calc.state.cursor = 6;
    calc.handleButton('equals');
    await wait();
    assert.equal(calc.state.lastResultText, 'Error');
    assert.match(displayResult(), /^Dimension ERROR/);
});
