const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let JSDOM = null;
try { JSDOM = require('jsdom').JSDOM; } catch (_) { JSDOM = null; }

let dom = null;
let window = null;
let document = null;
let skipAll = false;

before(async () => {
  if (!JSDOM) { skipAll = true; return; }
  const url = 'file://' + process.cwd() + '/index.html';
  try {
    dom = new JSDOM(fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8'), {
      url,
      resources: 'usable',
      runScripts: 'dangerously',
    });
    await new Promise((r) => setTimeout(r, 1000));
    window = dom.window;
    document = window.document;
  } catch (_) {
    skipAll = true;
  }
});

after(async () => {
  if (dom && dom.window) dom.window.close();
});

function skipIfNeeded(t) {
  if (skipAll) { t.skip('JSDOM browser unavailable'); return true; }
  return false;
}

function click(selector) {
  const el = document.querySelector(selector);
  if (el) el.click();
}

function labelsFor(button) {
  const labels = {};
  for (const name of ['main', 'shift', 'alpha', 'base']) {
    const node = button.querySelector('.' + name + '-label');
    if (node) labels[name] = node.textContent.replace(/\s+/g, ' ').trim();
  }
  return labels;
}

const expectedLabels = {
  'action:shift': { main: 'Shift' },
  'action:alpha': { main: 'Alpha' },
  'action:mode': { main: 'MODE', shift: 'SET-UP' },
  'action:on': { main: 'ON', shift: 'OFF' },
  'action:reset': { main: 'RESET', shift: 'CLR' },
  'action:apps': { main: 'Apps', shift: 'Const' },
  'action:calc': { main: 'CALC', shift: 'Solve', alpha: '=' },
  'action:reciprocal': { main: 'x-1', shift: 'x!', alpha: ':' },
  'action:integral': { main: '∫', shift: 'd/dx', alpha: 'L' },
  'action:convt': { main: 'CONVT', shift: 'C-VALUE' },
  'action:eng': { main: 'ENG', shift: '◀ENG', alpha: 'i' },
  'action:fraction': { main: '□/□', shift: 'a b/c', base: 'DEC' },
  'action:sqrt': { main: '√□', shift: '³√□', base: 'HEX' },
  'action:power': { main: 'x□', shift: '⁴√□', base: 'BIN' },
  'action:square': { main: 'x2', shift: 'x³', base: 'OCT' },
  'action:log': { main: 'log', shift: '10□', alpha: 'log□' },
  'action:ln': { main: 'ln', shift: 'e□', alpha: '◀Blk' },
  'action:negate': { main: '(-)', shift: '∠', alpha: 'A' },
  'action:dms': { main: '° ′ ″', shift: 'PFact', alpha: 'B' },
  'action:hyp': { main: 'hyp', alpha: 'C' },
  'action:sin': { main: 'sin', shift: 'sin-1', alpha: 'D' },
  'action:cos': { main: 'cos', shift: 'cos-1', alpha: 'E' },
  'action:tan': { main: 'tan', shift: 'tan-1', alpha: 'F' },
  'action:rcl': { main: 'RCL', shift: 'STO' },
  'action:abs': { main: 'Abs', shift: 'Norm' },
  'action:lparen': { main: '(', shift: '%' },
  'action:rparen': { main: ')', shift: ',', alpha: 'X' },
  'action:sd': { main: 'F↔D', shift: '↔ d/c', alpha: 'Y' },
  'action:mplus': { main: 'M+', shift: 'M-', alpha: 'M' },
  'value:7': { main: '7', shift: 'EQN' },
  'value:8': { main: '8', shift: 'MATX' },
  'value:9': { main: '9', shift: 'CLR' },
  'action:del': { main: 'DEL', shift: 'Insert' },
  'action:ac': { main: 'CA', shift: 'OFF', alpha: 'All' },
  'value:4': { main: '4', shift: 'VCTR' },
  'value:5': { main: '5', shift: 'DIST' },
  'value:6': { main: '6', shift: 'Det(' },
  'action:mul': { main: '×', shift: 'nPr' },
  'action:div': { main: '÷', shift: 'nCr' },
  'value:1': { main: '1', shift: 'Trn(' },
  'value:2': { main: '2', shift: 'Inv(' },
  'value:3': { main: '3', shift: 'Mod(' },
  'action:add': { main: '+', shift: 'Pol(' },
  'action:sub': { main: '−', shift: 'Rec(' },
  'value:0': { main: '0', shift: 'ROUND' },
  'value:.': { main: '.', shift: 'Rand', alpha: 'i-Rand' },
  'action:exp': { main: 'EXP', shift: 'π', alpha: 'e' },
  'action:ans': { main: 'Ans', shift: 'DRG▶' },
  'action:equals': { main: '=', shift: 'MatAns' },
};

test('visible key labels match the F-789SGA image', async (t) => {
  if (skipIfNeeded(t)) return;
  const buttons = [...document.querySelectorAll('.btn')];
  assert.equal(buttons.length, Object.keys(expectedLabels).length, 'unexpected button count');

  for (const button of buttons) {
    const key = button.dataset.action ? 'action:' + button.dataset.action : 'value:' + button.dataset.value;
    assert.ok(expectedLabels[key], 'unexpected button: ' + key);
    assert.deepEqual(labelsFor(button), expectedLabels[key], key);
  }
});

function pageState() {
  return window.eval(`({
    expression: state.expression,
    menu: state.menu && state.menu.title,
    angle: state.angle,
    memory: state.memory,
    off: state.off,
    insertMode: state.insertMode,
    storePending: state.storePending,
    answer: state.answer,
    display: document.getElementById('display-expr').textContent + '|' + document.getElementById('display-result').textContent,
  })`);
}

const shiftCases = [
  { selector: '[data-action="mode"]', label: 'SET-UP', expect: { menuPrefix: 'SET-UP' } },
  { selector: '[data-action="on"]', label: 'OFF', expect: { off: true } },
  { selector: '[data-action="reset"]', label: 'CLR', expect: { menu: 'CLR' } },
  { selector: '[data-action="apps"]', label: 'Const', expect: { menu: 'C-VALUE' } },
  { selector: '[data-action="abs"]', label: 'Norm', expect: { expression: 'norm(' } },
  { selector: '[data-action="negate"]', label: '∠', setup: "state.mode='CPLX';", expect: { expression: '∠' } },
  { selector: '[data-value="1"]', label: 'Trn(', expect: { expression: 'Trn(' } },
  { selector: '[data-value="2"]', label: 'Inv(', expect: { expression: 'Inv(' } },
  { selector: '[data-value="3"]', label: 'Mod(', expect: { expression: 'mod(' } },
  { selector: '[data-value="4"]', label: 'VCTR', expect: { menu: 'VCTR' } },
  { selector: '[data-value="5"]', label: 'DIST', expect: { menu: 'DIST' } },
  { selector: '[data-value="6"]', label: 'Det(', expect: { expression: 'Det(' } },
  { selector: '[data-value="7"]', label: 'EQN', expect: { menu: 'EQN' } },
  { selector: '[data-value="8"]', label: 'MATX', expect: { menu: 'MATX' } },
  { selector: '[data-action="equals"]', label: 'MatAns', expect: { expression: 'MatAns' } },
  { selector: '[data-action="calc"]', label: 'Solve', setup: "state.expression='X^2-4'; state.cursor=5;", expect: { expression: '2' } },
  { selector: '[data-action="convt"]', label: 'C-VALUE', expect: { menu: 'C-VALUE' } },
  { selector: '[data-action="eng"]', label: '◀ENG', setup: "state.expression='1234'; state.cursor=4; state.engExponent=6;", expect: { expression: '1.234×10^(3)' } },
  { selector: '[data-action="fraction"]', label: 'a b/c', setup: "state.expression='11/3'; state.cursor=4;", expect: { expression: '3 2/3' } },
  { selector: '[data-action="sqrt"]', label: '³√□', expect: { expression: '∛(' } },
  { selector: '[data-action="power"]', label: '⁴√□', expect: { expression: '^(1/4)' } },
  { selector: '[data-action="square"]', label: 'x³', expect: { expression: '³' } },
  { selector: '[data-action="log"]', label: '10□', expect: { expression: '10^(' } },
  { selector: '[data-action="ln"]', label: 'e□', expect: { expression: 'e^(' } },
  { selector: '[data-action="dms"]', label: 'PFact', setup: "state.expression='12'; state.cursor=2;", expect: { expression: '2^2×3' } },
  { selector: '[data-action="sin"]', label: 'sin-1', expect: { expression: 'asin(' } },
  { selector: '[data-action="cos"]', label: 'cos-1', expect: { expression: 'acos(' } },
  { selector: '[data-action="tan"]', label: 'tan-1', expect: { expression: 'atan(' } },
  { selector: '[data-action="reciprocal"]', label: 'x!', expect: { expression: '!' } },
  { selector: '[data-action="integral"]', label: 'd/dx', expect: { expression: 'd/dx(' } },
  { selector: '[data-action="rcl"]', label: 'STO', expect: { storePending: true, displayIncludes: 'STO' } },
  { selector: '[data-action="lparen"]', label: '%', expect: { expression: '/100' } },
  { selector: '[data-action="rparen"]', label: ',', expect: { expression: ',' } },
  { selector: '[data-action="sd"]', label: '↔ d/c', setup: "state.expression='11/3'; state.cursor=4;", expect: { expression: '3 2/3' } },
  { selector: '[data-action="mplus"]', label: 'M-', setup: "state.expression='5'; state.cursor=1;", expect: { memory: -5 } },
  { selector: '[data-action="del"]', label: 'Insert', setup: 'state.insertMode=true;', expect: { insertMode: false } },
  { selector: '[data-action="ac"]', label: 'OFF', expect: { off: true } },
  { selector: '[data-action="mul"]', label: 'nPr', expect: { expression: 'P(' } },
  { selector: '[data-action="div"]', label: 'nCr', expect: { expression: 'C(' } },
  { selector: '[data-action="add"]', label: 'Pol(', expect: { expression: 'Pol(' } },
  { selector: '[data-action="sub"]', label: 'Rec(', expect: { expression: 'Rec(' } },
  { selector: '[data-value="9"]', label: 'CLR', setup: 'state.memory=5; state.variables.A=3;', expect: { menu: 'CLR' } },
  { selector: '[data-value="0"]', label: 'ROUND', setup: "state.expression='12.3456'; state.cursor=7;", expect: { expressionMatch: /^12\.3/ } },
  { selector: '[data-value="."]', label: 'Rand', expect: { expressionMatch: /^\d\.\d{3}$/ } },
  { selector: '[data-action="exp"]', label: 'π', expect: { expression: 'π' } },
  { selector: '[data-action="ans"]', label: 'DRG▶', expect: { angle: 'RAD' } },
];

test('each Shift label produces its expected result', async (t) => {
  if (skipIfNeeded(t)) return;

  for (const item of shiftCases) {
    click('[data-action="on"]');
    click('[data-action="reset"]');
    if (item.setup) window.eval(item.setup);

    const key = document.querySelector(item.selector);
    assert.ok(key, 'missing key ' + item.selector);
    assert.equal(key.querySelector('.shift-label').textContent.replace(/\s+/g, ' ').trim(), item.label, item.selector);

    click('[data-action="shift"]');
    click(item.selector);
    const state = pageState();

    if (item.expect.expression !== undefined) assert.equal(state.expression, item.expect.expression, item.label);
    if (item.expect.expressionMatch) assert.match(state.expression, item.expect.expressionMatch, item.label);
    if (item.expect.menu !== undefined) assert.equal(state.menu, item.expect.menu, item.label);
    if (item.expect.menuPrefix) assert.match(state.menu || '', new RegExp('^' + item.expect.menuPrefix), item.label);
    if (item.expect.memory !== undefined) assert.equal(state.memory, item.expect.memory, item.label);
    if (item.expect.off !== undefined) assert.equal(state.off, item.expect.off, item.label);
    if (item.expect.insertMode !== undefined) assert.equal(state.insertMode, item.expect.insertMode, item.label);
    if (item.expect.storePending !== undefined) assert.equal(state.storePending, item.expect.storePending, item.label);
    if (item.expect.angle !== undefined) assert.equal(state.angle, item.expect.angle, item.label);
    if (item.expect.displayIncludes) assert.match(state.display, new RegExp(item.expect.displayIncludes), item.label);
  }

  click('[data-action="on"]');
  click('[data-action="reset"]');
});

const alphaCases = [
  { selector: '[data-action="calc"]', label: '=', setup: "state.expression='2+3'; state.cursor=3;", expect: { answer: 5 } },
  { selector: '[data-action="eng"]', label: 'i', expect: { expression: 'i' } },
  { selector: '[data-action="log"]', label: 'log□', expect: { expression: 'logb(' } },
  { selector: '[data-action="ln"]', label: '◀Blk', expect: { displayIncludes: '◀Blk' } },
  { selector: '[data-action="negate"]', label: 'A', expect: { expression: 'A' } },
  { selector: '[data-action="dms"]', label: 'B', expect: { expression: 'B' } },
  { selector: '[data-action="hyp"]', label: 'C', expect: { expression: 'C' } },
  { selector: '[data-action="sin"]', label: 'D', expect: { expression: 'D' } },
  { selector: '[data-action="cos"]', label: 'E', expect: { expression: 'E' } },
  { selector: '[data-action="tan"]', label: 'F', expect: { expression: 'F' } },
  { selector: '[data-action="rparen"]', label: 'X', expect: { expression: 'X' } },
  { selector: '[data-action="sd"]', label: 'Y', expect: { expression: 'Y' } },
  { selector: '[data-action="mplus"]', label: 'M', expect: { expression: 'M' } },
  { selector: '[data-value="."]', label: 'i-Rand', expect: { expression: 'iRand(' } },
  { selector: '[data-action="exp"]', label: 'e', expect: { expression: 'e' } },
  { selector: '[data-action="reciprocal"]', label: ':', expect: { expression: ':' } },
  { selector: '[data-action="integral"]', label: 'L', expect: { expression: 'L' } },
  { selector: '[data-action="ac"]', label: 'All', expect: { displayIncludes: 'All cleared' } },
];

test('each Alpha label produces its expected result', async (t) => {
  if (skipIfNeeded(t)) return;
  const keys = [...document.querySelectorAll('.btn')].filter((b) => b.querySelector('.alpha-label'));
  assert.equal(alphaCases.length, keys.length, 'Alpha table does not cover every Alpha key');

  for (const item of alphaCases) {
    click('[data-action="on"]');
    click('[data-action="reset"]');
    if (item.setup) window.eval(item.setup);

    const key = document.querySelector(item.selector);
    assert.ok(key, 'missing key ' + item.selector);
    assert.equal(key.querySelector('.alpha-label').textContent.replace(/\s+/g, ' ').trim(), item.label, item.selector);

    click('[data-action="alpha"]');
    click(item.selector);
    const state = pageState();

    if (item.expect.expression !== undefined) assert.equal(state.expression, item.expect.expression, item.label);
    if (item.expect.answer !== undefined) assert.equal(state.answer, item.expect.answer, item.label);
    if (item.expect.displayIncludes) assert.match(state.display, new RegExp(item.expect.displayIncludes), item.label);
  }

  click('[data-action="on"]');
  click('[data-action="reset"]');
});

test('multi-statement accepts a complex last result', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="on"]');
  click('[data-action="reset"]');
  window.eval("state.expression = '1+2i:3+4i'; state.cursor = 9;");
  click('[data-action="equals"]');
  await new Promise((r) => setTimeout(r, 100));

  assert.equal(window.eval('state.answerText'), '3+4i');
  assert.match(document.querySelector('#display-result').textContent, /3\+4i/);
});

test('Shift+F↔D toggles mixed and improper fractions in the page', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  window.eval("state.expression = '11/3'; state.lastResultText = '11/3'; state.justEvaluated = true; state.answer = 11/3;");

  click('[data-action="shift"]');
  click('[data-action="sd"]');
  assert.equal(window.eval('state.expression'), '3 2/3');

  click('[data-action="shift"]');
  click('[data-action="sd"]');
  assert.equal(window.eval('state.expression'), '11/3');

  click('[data-action="shift"]');
  click('[data-action="sd"]');
  assert.equal(window.eval('state.expression'), '3 2/3');
});

test('mode prompt opens on MODE button', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-action="mode"]');
  const expr = document.querySelector('#display-expr').textContent;
  assert.match(expr, /MODE  1-9 \?/);
});

test('digit selects mode', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-action="mode"]');
  click('.btn.button2[data-value="1"]');
  const mode = document.querySelector('#mode-indicator').textContent;
  assert.equal(mode, 'COMP');
});

test('new mode and Gradian indicators toggle active', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-action="mode"]');
  click('.btn.button2[data-value="5"]');
  assert.ok(document.getElementById('eqn-indicator').classList.contains('active'));
  click('[data-action="mode"]');
  click('.btn.button2[data-value="9"]');
  assert.ok(document.getElementById('dist-indicator').classList.contains('active'));
  assert.equal(document.getElementById('eqn-indicator').classList.contains('active'), false);
  window.eval("state.angle = 'GRA'; updateIndicators();");
  assert.ok(document.getElementById('gra-indicator').classList.contains('active'));
  assert.equal(document.getElementById('deg-indicator').classList.contains('active'), false);
  click('[data-action="reset"]');
});

test('STAT type selection opens data editor', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-action="mode"]');
  click('.btn.button2[data-value="3"]');
  click('.btn.button2[data-value="1"]');
  assert.equal(document.querySelector('#data-screen').hidden, false);
  assert.equal(document.querySelector('#data-screen td.data-cell.selected').textContent, '');
  assert.equal(document.querySelector('#data-tabs .data-tab.active').textContent, '1-VAR');
  assert.equal(document.querySelectorAll('#data-screen tbody tr').length, 1);

  click('[data-stat-tab="A+BX"]');
  assert.equal(window.eval('state.statType'), 'A+BX');
  assert.equal(document.querySelector('#data-tabs .data-tab.active').textContent, '2-VAR');
  assert.equal(document.querySelectorAll('#data-screen thead th').length, 3);
});

test('keyboard typing inserts digits', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: '5', bubbles: true }));
  const expr = document.querySelector('#display-expr').textContent;
  assert.match(expr, /5/);
});

test('reset button clears expression', async (t) => {
  if (skipIfNeeded(t)) return;
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: '9', bubbles: true }));
  click('[data-action="reset"]');
  const expr = document.querySelector('#display-expr').textContent.trim();
  assert.match(expr, /All cleared/);
});

test('every key has an accessible name and focus styles are present', async (t) => {
  if (skipIfNeeded(t)) return;
  for (const key of document.querySelectorAll('.btn')) {
    assert.ok(key.getAttribute('aria-label'), 'missing aria-label: ' + (key.dataset.action || key.dataset.value));
  }
  const css = ['themes.css', 'layout.css', 'responsive.css']
    .map((file) => fs.readFileSync(path.join(process.cwd(), 'src/styles', file), 'utf8'))
    .join('\n');
  assert.match(css, /:focus-visible/);
});

test('Enter on a focused button does not run equals as well', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  const button = document.querySelector('[data-value="7"]');
  button.focus();
  const event = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  button.dispatchEvent(event);
  assert.equal(window.eval('state.expression'), '');
});

test('history panel records results and recalls an expression', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-value="2"]');
  click('[data-action="add"]');
  click('[data-value="3"]');
  click('[data-action="equals"]');
  const history = window.eval('JSON.stringify(state.history)');
  const entries = JSON.parse(history);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].expression, '2+3');
  assert.equal(entries[0].result, '5');

  window.eval('state.historyIndex = 0');
  click('[data-action="equals"]');
  assert.equal(window.eval('state.historyIndex'), 1);

  click('#history-toggle');
  assert.equal(document.getElementById('history-panel').hidden, false);
  const item = document.querySelector('.history-item');
  assert.ok(item);
  click('#history-clear');
  assert.equal(window.eval('state.history.length'), 0);
  click('#history-toggle');
  assert.equal(document.getElementById('history-panel').hidden, true);
});

test('question mark opens quick help and Escape closes it', async (t) => {
  if (skipIfNeeded(t)) return;
  const button = document.querySelector('[data-value="7"]');
  button.focus();
  button.dispatchEvent(new window.KeyboardEvent('keydown', { key: '?', bubbles: true }));
  assert.equal(document.getElementById('help-panel').hidden, false);
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(document.getElementById('help-panel').hidden, true);
});

test('selection can be copied and replaced', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  window.eval("state.expression='12+34'; state.cursor=5; state.justEvaluated=false;");
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }));
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true }));
  assert.equal(window.eval('selectedText()'), '34');
  click('[data-value="9"]');
  assert.equal(window.eval('state.expression'), '12+9');
});

test('error keeps the expression for editing', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  window.eval("state.expression='1/0'; state.cursor=3; state.justEvaluated=false;");
  click('[data-action="equals"]');
  assert.equal(window.eval('state.expression'), '1/0');
  assert.equal(window.eval('state.justEvaluated'), false);
  assert.match(document.querySelector('#display-expr').textContent, /1\/0/);
  assert.match(document.querySelector('#display-result').textContent, /divide by zero/);
});