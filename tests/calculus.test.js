const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context } = require('./helpers');

beforeEach(() => calc.resetWorkState());

function displayResult() {
    return context.document.getElementById('display-result').textContent;
}

function evaluateExpression(expression, angle) {
    if (angle) calc.state.angle = angle;
    calc.state.expression = expression;
    calc.state.cursor = expression.length;
    calc.state.justEvaluated = false;
    calc.handleButton('equals');
}

function closeTo(actual, expected, tolerance = 1e-6) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

test('d/dx gives clean polynomial answers, including implicit multiplication', () => {
    evaluateExpression('d/dx(X^2,3)');
    assert.equal(displayResult(), '= 6');

    evaluateExpression('d/dx(3X^2+2X,2)');
    assert.equal(displayResult(), '= 14');

    evaluateExpression('d/dx(2X,3)');
    assert.equal(displayResult(), '= 2');
});

test('d/dx splits X from a following function name: Xsin(X)', () => {
    evaluateExpression('d/dx(Xsin(X),1)', 'RAD');
    closeTo(calc.state.answer, Math.sin(1) + Math.cos(1));

    evaluateExpression('d/dx(sin(X)X,1)', 'RAD');
    closeTo(calc.state.answer, Math.sin(1) + Math.cos(1));
});

test('the X split never breaks a function or constant name', () => {
    const names = [
        'sin', 'cos', 'tan', 'sinh', 'cosh', 'tanh', 'asin', 'acos', 'atan',
        'asinh', 'acosh', 'atanh', 'ln', 'log', 'abs', 'sqrt', 'cbrt', 'logb',
        'lcm', 'gcd', 'mod', 'P', 'C', 'Pol', 'Rec', 'iRand',
    ];
    for (const name of names) {
        const first = calc.tokenize(calc.normalizeExpression(name + '(1)'))[0];
        assert.equal(first.value, name, name);
    }
    for (const name of ['pi', 'e', 'ans', 'mem', 'X', 'Y']) {
        const first = calc.tokenize(calc.normalizeExpression(name))[0];
        assert.equal(first.value, name, name);
    }
    const values = calc.tokenize(calc.normalizeExpression('Xsin(X)+2cos(X)+Xpi+XY'))
        .filter((token) => token.type === 'ident')
        .map((token) => token.value);
    assert.equal(values.join('|'), 'X|sin|X|cos|X|X|pi|X|Y');
});

test('d/dx uses the active angle unit', () => {
    evaluateExpression('d/dx(sin(X),0)', 'RAD');
    assert.equal(displayResult(), '= 1');

    evaluateExpression('d/dx(sin(X),0)', 'DEG');
    closeTo(calc.state.answer, Math.PI / 180);
    assert.equal(displayResult(), '= 0.0174532925199');

    evaluateExpression('d/dx(sin(X),90)', 'DEG');
    assert.equal(displayResult(), '= 0');

    evaluateExpression('d/dx(sin(X),100)', 'GRA');
    assert.equal(displayResult(), '= 0');
});

test('∫dx gives clean polynomial and implicit product answers', () => {
    evaluateExpression('∫(X^2,0,1)');
    closeTo(calc.state.answer, 1 / 3);
    assert.equal(displayResult(), '= 0.333333333333');

    evaluateExpression('∫(2X+1,0,2)');
    assert.equal(displayResult(), '= 6');

    evaluateExpression('∫(2X,0,2)');
    assert.equal(displayResult(), '= 4');

    evaluateExpression('∫(Xsin(X),0,pi)', 'RAD');
    closeTo(calc.state.answer, Math.PI, 1e-9);
});

test('∫dx uses the active angle unit', () => {
    evaluateExpression('∫(sin(X),0,pi)', 'RAD');
    closeTo(calc.state.answer, 2);

    evaluateExpression('∫(sin(X),0,180)', 'DEG');
    closeTo(calc.state.answer, 360 / Math.PI);
});

test('∫dx and d/dx return Syntax ERROR for malformed arguments', () => {
    for (const expression of [
        '∫(X,0)',
        '∫(X,0,1,2)',
        '∫(X,,1)',
        '∫(X+a,0,1)',
        '∫(X,0,1))',
        '∫X,0,1',
        'd/dx(X)',
        'd/dx(X,)',
        'd/dx(X,,1)',
        'd/dx(X,0,1)',
        'd/dx(X,0))',
        'd/dx(X+1)',
    ]) {
        evaluateExpression(expression);
        assert.equal(calc.state.lastResultText, 'Error', expression);
        assert.match(displayResult(), /^Syntax ERROR/, expression);
    }
});

test('∫dx and d/dx return Math ERROR on discontinuities and bad bounds', () => {
    for (const expression of [
        '∫(1/X,0,1)',
        '∫(1/X,-1,1)',
        '∫(X,0,1/0)',
        '∫(sqrt(X),-1,1)',
        '∫(X^2,0,1e200)',
        'd/dx(sqrt(X),0)',
        'd/dx(ln(X),0)',
        'd/dx(X,1/0)',
    ]) {
        evaluateExpression(expression);
        assert.equal(calc.state.lastResultText, 'Error', expression);
        assert.match(displayResult(), /^Math ERROR/, expression);
    }
});

test('empty integral bounds are zero, and a new error clears on CA and replay', () => {
    evaluateExpression('∫(X,1,1)');
    assert.equal(displayResult(), '= 0');

    evaluateExpression('d/dx(X,)');
    assert.match(displayResult(), /^Syntax ERROR/);
    assert.equal(calc.state.expression, 'd/dx(X,)', 'expression stays for editing');

    calc.handleButton('replay-left');
    assert.match(displayResult(), /d\/dx\(f\(X\),a\)/, 'replay shows the hint again');
    assert.doesNotMatch(displayResult(), /ERROR/);

    evaluateExpression('d/dx(X,)');
    calc.handleButton('ac');
    assert.equal(calc.state.expression, '');
    assert.doesNotMatch(displayResult(), /ERROR/);
});

test('COMP Apps keeps Solve first, and ∫dx and d/dx insert a template with a hint', () => {
    calc.openAppsMenu();
    const page = calc.state.menu.pages[0];
    assert.equal(page[0].label, 'Solve');
    assert.equal(page[1].label, '∫dx');
    assert.equal(page[2].label, 'd/dx');

    calc.handleButton(undefined, '2');
    assert.equal(calc.state.expression, '∫(');
    assert.equal(displayResult(), '∫(f(X),a,b)');
    assert.equal(calc.state.cursor, 2);

    calc.handleButton('ac');
    calc.openAppsMenu();
    calc.handleButton(undefined, '3');
    assert.equal(calc.state.expression, 'd/dx(');
    assert.equal(displayResult(), 'd/dx(f(X),a)');
});

test('a solved integral can be re-edited with replay and recalculated', () => {
    evaluateExpression('∫(X^2,0,1)');
    calc.handleButton('replay-up');
    assert.equal(calc.state.expression, '∫(X^2,0,1)');
    calc.handleButton('replay-left');
    calc.handleButton('del');
    calc.handleButton(undefined, '2');
    calc.handleButton('rparen');
    calc.handleButton('equals');
    assert.equal(calc.state.expression, '∫(X^2,0,2)');
    closeTo(calc.state.answer, 8 / 3);
});
