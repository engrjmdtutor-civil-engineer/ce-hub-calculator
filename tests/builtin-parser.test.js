const { test } = require('node:test');
const assert = require('node:assert/strict');

const { calc, MathEngine, context } = require('./helpers');

function resetDisplay() {
    context.document.getElementById('display-expr').textContent = '';
    context.document.getElementById('display-result').textContent = '';
}

function setAngle(angle) {
    calc.state.angle = angle;
}

test('arithmetic and precedence', () => {
    assert.equal(calc.evaluateSafe('2+3*4'), 14);
    assert.equal(calc.evaluateSafe('(2+3)*4'), 20);
    assert.equal(calc.evaluateSafe('2^3^2'), 512);
    assert.equal(calc.evaluateSafe('10/4'), 2.5);
    assert.equal(calc.evaluateSafe('-2^2'), -4);
});

test('implicit multiplication', () => {
    assert.equal(calc.evaluateSafe('2(3+4)'), 14);
    assert.ok(Math.abs(calc.evaluateSafe('2π') - 2 * Math.PI) < 1e-12);
    assert.equal(calc.evaluateSafe('9√(9)'), 27);
});

test('trig in degrees', () => {
    setAngle('DEG');
    assert.ok(Math.abs(calc.evaluateSafe('sin(30)') - 0.5) < 1e-12);
    assert.ok(Math.abs(calc.evaluateSafe('cos(60)') - 0.5) < 1e-12);
    assert.ok(Math.abs(calc.evaluateSafe('tan(45)') - 1) < 1e-12);
    assert.equal(calc.evaluateSafe('asin(1)'), 90);
    assert.equal(calc.evaluateSafe('atan(1)'), 45);
});

test('trig in radians', () => {
    setAngle('RAD');
    assert.equal(calc.evaluateSafe('sin(pi/2)'), 1);
    assert.equal(calc.evaluateSafe('cos(pi)'), -1);
    assert.ok(Math.abs(calc.evaluateSafe('atan(1)') - Math.PI / 4) < 1e-12);
});

test('trig in gradians', () => {
    setAngle('GRA');
    assert.ok(Math.abs(calc.evaluateSafe('sin(100)') - 1) < 1e-12);
    assert.ok(Math.abs(calc.evaluateSafe('cos(200)') + 1) < 1e-12);
});

test('evaluateWithAngle keeps the active angle unit', () => {
    setAngle('DEG');
    const before = calc.state.angle;
    calc.evaluateWithAngle('sin(pi/2)', 'RAD');
    assert.equal(calc.state.angle, before);
    assert.equal(calc.state.angle, 'DEG');
});

test('roots, fractions, and factorials', () => {
    setAngle('DEG');
    assert.equal(calc.evaluateSafe('√(9)'), 3);
    assert.equal(calc.evaluateSafe('∛(27)'), 3);
    assert.equal(calc.evaluateSafe('1⁄2'), 0.5);
    assert.equal(calc.evaluateSafe('3⁄1⁄2'), 3.5);
    assert.equal(calc.evaluateSafe('5!'), 120);
    assert.equal(calc.evaluateSafe('0!'), 1);
    assert.ok(Number.isNaN(calc.evaluateSafe('(-1)!')));
});

test('division by zero and domain errors', () => {
    assert.equal(calc.evaluateSafe('1/0'), Infinity);
    assert.equal(calc.evaluateSafe('-1/0'), -Infinity);
    assert.equal(calc.evaluateSafe('ln(0)'), -Infinity);
    for (const expr of ['0/0', 'asin(2)', 'acos(2)', 'sqrt(-1)', 'ln(-1)']) {
        assert.ok(Number.isNaN(calc.evaluateSafe(expr)), expr);
    }
});

test('log base and i-Rand functions', () => {
    assert.ok(Math.abs(calc.evaluateSafe('logb(2,8)') - 3) < 1e-12);
    assert.equal(calc.evaluateSafe('iRand(1,1)'), 1);
    assert.ok(calc.evaluateSafe('iRand(5,1)') >= 1);
    assert.ok(calc.evaluateSafe('iRand(5,1)') <= 5);
});

test('log base and i-Rand reject bad arguments', () => {
    for (const expr of ['logb(1,8)', 'logb(2,0)', 'logb(-2,8)', 'logb(2)', 'logb()']) {
        assert.ok(Number.isNaN(calc.evaluateSafe(expr)), expr);
    }
    for (const expr of ['iRand(1)', 'iRand(1,2,3)', 'iRand(0.2,0.8)']) {
        assert.ok(Number.isNaN(calc.evaluateSafe(expr)), expr);
    }
});

test('degrees-minutes-seconds', () => {
    setAngle('DEG');
    assert.ok(Math.abs(calc.evaluateSafe('12°34′56″') - 12.582222222222223) < 1e-9);
});

test('Ans token uses the stored answer', () => {
    calc.state.answer = 5;
    calc.state.answerText = null;
    assert.equal(calc.evaluateSafe('Ans+1'), 6);
    calc.state.answer = 0;
});

test('complex numbers route to math.js and evaluate', async () => {
    assert.equal(calc.MathEngine.needsMathJs('1+2i'), true);
    assert.equal(calc.MathEngine.needsMathJs('sin(30)'), false);
    assert.throws(() => calc.evaluateSafe('1+2i'), /Syntax/);

    const r = await MathEngine.evaluate('1+2i');
    assert.match(r.text, /1 \+ 2i/);

    const r2 = await MathEngine.evaluate('(1+2i)*(3-1i)');
    assert.match(r2.text, /5 \+ 5i/);

    const r3 = await MathEngine.evaluate('Conj(1+2i)');
    assert.equal(r3.text, '1 - 2i');

    const r4 = await MathEngine.evaluate('ReP(1+2i)');
    assert.equal(r4.text, '1');

    const r5 = await MathEngine.evaluate('ImP(1+2i)');
    assert.equal(r5.text, '2');

    const r6 = await MathEngine.evaluate('arg(1+1i)', { angle: 'DEG' });
    assert.equal(r6.text, '45');
});

test('matrices route to math.js and evaluate', async () => {
    assert.equal(calc.MathEngine.needsMathJs('[[1,2],[3,4]]'), true);
    assert.throws(() => calc.evaluateSafe('[[1,2],[3,4]]'), /Syntax/);

    const r = await MathEngine.evaluate('det([[1,2],[3,4]])');
    assert.equal(r.text, '-2');

    const r2 = await MathEngine.evaluate('transpose([[1,2],[3,4]])');
    assert.deepEqual(r2.grid, [['1', '3'], ['2', '4']]);

    const r3 = await MathEngine.evaluate('inv([[1,0],[0,2]])');
    assert.deepEqual(r3.grid, [['1', '0'], ['0', '0.5']]);
});

test('built-in parser and math.js agree on real expressions', async () => {
    const expressions = [
        'sin(30)', 'cos(60)', 'tan(45)', 'asin(0.5)', 'acos(0.5)', 'atan(1)',
        'sqrt(9)', 'cbrt(27)', '5!', 'log(100)', 'ln(1)', 'abs(-3)',
        '1⁄2', '3⁄1⁄2', 'P(5,2)', 'C(5,2)', 'gcd(12,18)', 'lcm(4,6)',
    ];

    for (const angle of ['DEG', 'RAD', 'GRA']) {
        for (const expr of expressions) {
            const result = await MathEngine.compare(expr, { angle });
            assert.equal(result.same, true, `${expr} at ${angle}: built-in=${result.builtIn.value}, math.js=${result.mathjs && result.mathjs.value}`);
        }
    }
});

test('base-n overflow is a Math ERROR', () => {
    calc.state.mode = 'BASE';
    calc.state.base = 'DEC';
    calc.state.expression = '2147483648';
    resetDisplay();
    calc.handleBaseEvaluate();
    assert.equal(context.document.getElementById('display-expr').textContent, '2147483648');
    assert.match(context.document.getElementById('display-result').textContent, /^Math ERROR/);
});

test('base-n underflow is a Math ERROR', () => {
    calc.state.mode = 'BASE';
    calc.state.base = 'DEC';
    calc.state.expression = '-2147483649';
    resetDisplay();
    calc.handleBaseEvaluate();
    assert.equal(context.document.getElementById('display-expr').textContent, '-2147483649');
    assert.match(context.document.getElementById('display-result').textContent, /^Math ERROR/);
});

test('base-n invalid prefix digits are a Syntax ERROR', () => {
    calc.state.mode = 'BASE';
    calc.state.base = 'DEC';
    for (const expr of ['b102', 'h1G', 'o89', 'd12A']) {
        calc.state.expression = expr;
        resetDisplay();
        calc.handleBaseEvaluate();
        assert.equal(context.document.getElementById('display-expr').textContent, expr);
        assert.match(context.document.getElementById('display-result').textContent, /^Syntax ERROR/, expr);
    }
});

test('base-n valid prefixes convert and evaluate', () => {
    calc.state.mode = 'BASE';
    calc.state.base = 'DEC';
    calc.state.expression = 'b101';
    resetDisplay();
    calc.handleBaseEvaluate();
    assert.equal(context.document.getElementById('display-result').textContent, '= 5');

    calc.state.expression = 'h1A';
    resetDisplay();
    calc.handleBaseEvaluate();
    assert.equal(context.document.getElementById('display-result').textContent, '= 26');
});

test('base-n hex literals are not treated as prefixes', () => {
    calc.state.mode = 'BASE';
    calc.state.base = 'HEX';
    calc.state.expression = 'BEEF';
    resetDisplay();
    calc.handleBaseEvaluate();
    assert.equal(context.document.getElementById('display-result').textContent, '= BEEF');
});
