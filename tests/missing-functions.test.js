const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context, CalcSyntax, MathEngine } = require('./helpers');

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

async function expectMathError(expression, setup) {
    calc.resetWorkState();
    if (setup) setup();
    evaluateExpression(expression);
    await wait(50);
    assert.match(displayResult(), /^Math ERROR/, expression);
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

test('STAT distribution P, Q, R and t evaluate and open from the STAT Distr menu', () => {
    const data = [{ x: 20 }, { x: 43 }, { x: 26 }, { x: 46 }, { x: 20 }, { x: 43 }];
    const cases = [
        { expression: 'P(0.5)', expected: 0.6914624627239938 },
        { expression: 'Q(0.5)', expected: 0.1914624627239938 },
        { expression: 'R(0.5)', expected: 0.3085375372760062 },
        { expression: 't(26)', expected: -0.6236095644623235, data },
        { expression: 'P(t(26))', expected: 0.266441958222643, data },
    ];
    for (const item of cases) {
        calc.resetWorkState();
        if (item.data) calc.state.statData = item.data;
        evaluateExpression(item.expression);
        closeTo(calc.state.answer, item.expected, 1e-12);
    }

    const menuLabels = ['P(', 'Q(', 'R(', 't('];
    for (let i = 0; i < menuLabels.length; i++) {
        calc.resetWorkState();
        calc.state.mode = 'STAT';
        calc.openAppsMenu();
        const statPage = calc.state.menu.pages[calc.state.menu.page];
        assert.equal(statPage.map((item) => item.label).join('|'), 'Type|Data|Edit|Sum|Var|MinMax|Distr|Reg');

        calc.handleButton(undefined, '7');
        assert.equal(calc.state.menu.title, 'DISTR');
        assert.equal(calc.state.menu.pages.flat().map((item) => item.label).join('|'), 'P(|Q(|R(|t(');

        calc.handleButton(undefined, String(i + 1));
        assert.equal(calc.state.expression, menuLabels[i]);
    }
});

test('STAT distribution functions show Math ERROR for invalid input', async () => {
    await expectMathError('P()');
    await expectMathError('P(5,2,3)');
    await expectMathError('Q()');
    await expectMathError('Q(1,2)');
    await expectMathError('R()');
    await expectMathError('R(1,2)');
    await expectMathError('t()');
    await expectMathError('t(26)');
    await expectMathError('t(26)', () => { calc.state.statData = [{ x: 5 }, { x: 5 }, { x: 5 }]; });
});

test('Pol and Rec store X and Y coordinates and reject invalid input', async () => {
    calc.state.angle = 'DEG';
    closeTo(calc.evaluateSafe('Pol(3,4)'), 5, 1e-12);
    closeTo(calc.state.variables.X, 5, 1e-12);
    closeTo(calc.state.variables.Y, 53.13010235415598, 1e-9);

    calc.state.angle = 'DEG';
    const x = calc.evaluateSafe('Rec(2,90)');
    closeTo(x, 0, 1e-12);
    closeTo(calc.state.variables.X, x, 1e-12);
    closeTo(calc.state.variables.Y, 2, 1e-12);

    await expectMathError('Pol(3)');
    await expectMathError('Pol(3,4,5)');
    await expectMathError('Rec(2)');
    await expectMathError('Rec(2,90,1)');
});

test('LCM and GCD accept two or three positive integers and reject invalid input', async () => {
    assert.equal(calc.evaluateSafe('lcm(4,6)'), 12);
    assert.equal(calc.evaluateSafe('lcm(15,27,39)'), 1755);
    assert.equal(calc.evaluateSafe('gcd(12,24,60)'), 12);
    assert.equal(calc.evaluateSafe('gcd(77,121)'), 11);

    evaluateExpression('lcm(15,27,39)');
    assert.equal(calc.state.answer, 1755);
    assert.equal(displayResult(), '= 1755');

    for (const bad of [
        'lcm(4)', 'lcm(4,6,8,10)', 'lcm(-4,6)', 'lcm(4.5,6)', 'lcm(0,6)',
        'gcd()', 'gcd(2,3,4,5)', 'gcd(-4,6)', 'gcd(0,5)',
    ]) {
        await expectMathError(bad);
    }
});

test('ROUND rounds expressions to a chosen number of digits and rejects invalid input', async () => {
    assert.equal(calc.evaluateSafe('ROUND(12.3456,2)'), 12.35);
    assert.equal(calc.evaluateSafe('round(2.5,0)'), 3);
    closeTo(calc.evaluateSafe('ROUND(1/3)'), 0.333333333333, 1e-12);

    calc.state.numberFormat = 'FIX';
    calc.state.fixDigits = 2;
    assert.equal(calc.evaluateSafe('ROUND(12.3456)'), 12.35);
    calc.state.numberFormat = 'NORM';

    evaluateExpression('ROUND(12.3456,2)');
    closeTo(calc.state.answer, 12.35, 1e-12);

    for (const bad of ['ROUND()', 'ROUND(1,10)', 'ROUND(1,-1)', 'ROUND(1,1.5)', 'ROUND(1,2,3)']) {
        await expectMathError(bad);
    }
});

test('Shift+Ans opens the DRG conversion menu and converts the displayed value', () => {
    calc.state.expression = '180';
    calc.state.cursor = 3;
    calc.state.justEvaluated = false;
    calc.handleButton('shift');
    calc.handleButton('ans');
    assert.equal(calc.state.menu.title, 'DRG►');
    assert.equal(calc.state.menu.pages[0].map((item) => item.label).join('|'), 'DEG|RAD|GRA');
    assert.equal(calc.state.menu.pages[0].filter((item) => item.active).map((item) => item.label).join(','), 'DEG');

    calc.handleButton(undefined, '2');
    assert.equal(calc.state.angle, 'RAD');
    closeTo(calc.state.answer, Math.PI, 1e-12);
    assert.equal(calc.state.expression, '3.14159265359');
    assert.equal(calc.state.lastResultText, '3.14159265359');
    assert.equal(displayResult(), '= 3.14159265359');

    calc.resetWorkState();
    calc.state.angle = 'RAD';
    calc.state.expression = 'pi';
    calc.state.cursor = 2;
    calc.state.justEvaluated = false;
    calc.handleButton('shift');
    calc.handleButton('ans');
    assert.equal(calc.state.menu.title, 'DRG►');
    assert.equal(calc.state.menu.pages[0].filter((item) => item.active).map((item) => item.label).join(','), 'RAD');
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.angle, 'DEG');
    closeTo(calc.state.answer, 180, 1e-12);
    assert.equal(calc.state.expression, '180');

    calc.resetWorkState();
    calc.state.expression = '180';
    calc.state.cursor = 3;
    calc.state.justEvaluated = false;
    calc.handleButton('shift');
    calc.handleButton('ans');
    calc.handleButton(undefined, '3');
    assert.equal(calc.state.angle, 'GRA');
    closeTo(calc.state.answer, 200, 1e-12);
    assert.equal(calc.state.expression, '200');

    calc.resetWorkState();
    calc.handleButton('shift');
    calc.handleButton('ans');
    assert.equal(calc.state.menu, null);
    assert.equal(calc.state.angle, 'RAD');
});

test('percentage postfix binds to the value before it and works from the keypad', () => {
    assert.equal(calc.evaluateSafe('820*25%'), 205);
    closeTo(calc.evaluateSafe('750/1250%'), 60, 1e-12);
    assert.equal(calc.evaluateSafe('25%'), 0.25);
    closeTo(calc.evaluateSafe('(10+20)%'), 0.3, 1e-12);
    assert.equal(calc.evaluateSafe('9√(9)'), 27);
    closeTo(calc.evaluateSafe('√2'), Math.SQRT2, 1e-12);

    evaluateExpression('820*25%');
    assert.equal(calc.state.answer, 205);
    assert.equal(displayResult(), '= 205');

    calc.resetWorkState();
    for (const key of ['7', '5', '0']) calc.handleButton(undefined, key);
    calc.handleButton('div');
    for (const key of ['1', '2', '5', '0']) calc.handleButton(undefined, key);
    calc.handleButton('shift');
    calc.handleButton('lparen');
    assert.equal(calc.state.expression, '750÷1250%');
    calc.handleButton('equals');
    closeTo(calc.state.answer, 60, 1e-12);

    calc.resetWorkState();
    calc.handleButton('shift');
    calc.handleButton('lparen');
    assert.equal(calc.state.expression, '/100');

    calc.resetWorkState();
    evaluateExpression('%');
    assert.match(displayResult(), /^Syntax ERROR/);
});

test('Q...r function returns quotient and remainder and stores C and D', async () => {
    evaluateExpression('Q...r(35,10)');
    assert.equal(calc.state.answer, 3);
    assert.equal(calc.state.lastResultText, 'Q=3, r=5');
    assert.equal(displayResult(), '= Q=3, r=5');
    assert.equal(calc.state.variables.C, 3);
    assert.equal(calc.state.variables.D, 5);

    calc.resetWorkState();
    assert.equal(calc.evaluateSafe('1+Q…r(35,10)'), 4);
    assert.equal(calc.state.variables.C, 3);
    assert.equal(calc.state.variables.D, 5);

    calc.resetWorkState();
    evaluateExpression('35÷R10');
    assert.equal(calc.state.lastResultText, 'Q=3, r=5');
    assert.equal(calc.state.variables.C, 3);
    assert.equal(calc.state.variables.D, 5);

    calc.resetWorkState();
    calc.openAppsMenu();
    const page = calc.state.menu.pages.flat();
    assert.ok(page.some((item) => item.label === 'Q...r'));
    calc.handleButton(undefined, '8');
    assert.equal(calc.state.expression, 'Q...r(');

    await expectMathError('Q...r(35,0)');
    await expectMathError('Q...r(35.5,10)');

    calc.resetWorkState();
    evaluateExpression('Q...r(35)');
    assert.match(displayResult(), /^Syntax ERROR/);
    calc.resetWorkState();
    evaluateExpression('Q...r(35,10,2)');
    assert.match(displayResult(), /^Syntax ERROR/);
});

test('Canon complex function names work in the math engine', async () => {
    const conj = await MathEngine.evaluate('Conjg(3+4i)');
    assert.equal(conj.text, '3 - 4i');
    const real = await MathEngine.evaluate('Real(3+4i)');
    assert.equal(real.text, '3');
    const imag = await MathEngine.evaluate('Imag(3+4i)');
    assert.equal(imag.text, '4');
    const arg = await MathEngine.evaluate('Arg(1+1i)', { angle: 'DEG' });
    assert.equal(arg.text, '45');
    const abs = await MathEngine.evaluate('Abs(3+4i)');
    assert.equal(abs.text, '5');

    assert.equal(calc.evaluateSafe('Abs(-3)'), 3);
    assert.equal(calc.evaluateSafe('Arg(-1)'), 180);
    assert.equal(calc.evaluateSafe('Real(7)'), 7);
    assert.equal(calc.evaluateSafe('Imag(7)'), 0);
    assert.equal(calc.evaluateSafe('Conjg(7)'), 7);

    const oldConj = await MathEngine.evaluate('Conj(3+4i)');
    assert.equal(oldConj.text, '3 - 4i');
});

test('C-VALUE menu contains the full 79 Canon constants', () => {
    calc.handleButton('shift');
    calc.handleButton('convt');
    const menu = calc.state.menu;
    assert.equal(menu.title, 'C-VALUE');
    const items = menu.pages.flat();
    assert.equal(items.length, 79);
    const labels = items.map((item) => item.label);
    assert.ok(labels.some((label) => label.startsWith('mp=')));
    assert.ok(labels.some((label) => label.startsWith('μ0=')));
    assert.ok(labels.some((label) => label.startsWith('eV=')));
    assert.ok(labels.some((label) => label.startsWith('mτ=')));

    calc.handleButton(undefined, '1');
    assert.equal(calc.state.expression, '1.672621777e-27');
});

test('F↔D exchanges decimals with exact fraction, pi and square root forms', () => {
    evaluateExpression('√(2)');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '√2');
    assert.equal(calc.state.lastResultText, '√2');
    calc.handleButton('sd');
    assert.match(calc.state.expression, /^1\.4142135623/);
    evaluateExpression('√2');
    closeTo(calc.state.answer, Math.SQRT2, 1e-12);

    calc.resetWorkState();
    evaluateExpression('pi/2');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, 'π/2');
    calc.handleButton('equals');
    closeTo(calc.state.answer, Math.PI / 2, 1e-12);

    calc.resetWorkState();
    evaluateExpression('√(3)/2');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '√3/2');

    calc.resetWorkState();
    evaluateExpression('2*√(3)');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '2√3');

    calc.resetWorkState();
    evaluateExpression('0.5');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '1/2');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '0.5');
});
