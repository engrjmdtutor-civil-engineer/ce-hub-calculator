const { test } = require('node:test');
const assert = require('node:assert/strict');

const { MathEngine } = require('./helpers');

async function evalText(expr, opts = {}) {
  const result = await MathEngine.evaluate(expr, { angle: opts.angle || 'DEG', ...opts });
  return result;
}

test('matrix literal parses to a grid', async () => {
  const r = await evalText('[[1,2],[3,4]]');
  assert.deepEqual(r.grid, [['1', '2'], ['3', '4']]);
});

test('matrix determinant', async () => {
  const r = await evalText('det([[1,2],[3,4]])');
  assert.equal(r.text, '-2');
});

test('matrix transpose', async () => {
  const r = await evalText('transpose([[1,2],[3,4]])');
  assert.deepEqual(r.grid, [['1', '3'], ['2', '4']]);
});

test('matrix inverse', async () => {
  const r = await evalText('inv([[1,0],[0,2]])');
  assert.deepEqual(r.grid, [['1', '0'], ['0', '0.5']]);
});

test('complex addition', async () => {
  const r = await evalText('1+2i');
  assert.match(r.text, /1 \+ 2i/);
});

test('complex multiplication', async () => {
  const r = await evalText('(1+2i)*(3-1i)');
  assert.match(r.text, /5 \+ 5i/);
});

test('trig in degrees', async () => {
  const r = await evalText('sin(30)');
  assert.equal(r.text, '0.5');
});

test('trig in radians', async () => {
  const r = await evalText('sin(pi/2)', { angle: 'RAD' });
  assert.equal(r.text, '1');
});

test('trig in gradians', async () => {
  const r = await evalText('sin(100)', { angle: 'GRA' });
  // sin(100 grad) = sin(90 deg) = 1
  assert.ok(Math.abs(Number(r.text) - 1) < 1e-9);
});

test('square root', async () => {
  const r = await evalText('sqrt(9)');
  assert.equal(r.text, '3');
});

test('factorials', async () => {
  assert.equal((await evalText('5!')).text, '120');
  assert.equal((await evalText('0!')).text, '1');
  assert.equal((await evalText('3!')).text, '6');
  assert.equal((await evalText('171!')).value, Infinity);
  await assert.rejects(evalText('(-1)!'), /non-negative/);
});

test('division by zero follows math.js rules', async () => {
  assert.equal((await evalText('1/0')).value, Infinity);
  assert.equal((await evalText('-1/0')).value, -Infinity);
  const zeroOverZero = await evalText('0/0');
  assert.ok(Number.isNaN(zeroOverZero.value));
  assert.equal(zeroOverZero.text, 'NaN');
});

test('domain errors return NaN', async () => {
  for (const expr of ['asin(2)', 'acos(2)', 'atanh(2)']) {
    const r = await evalText(expr);
    assert.ok(Number.isNaN(r.value), expr);
    assert.equal(r.text, 'NaN', expr);
  }
});

test('square root of a negative number is complex', async () => {
  assert.equal((await evalText('sqrt(-1)')).text, 'i');
});
