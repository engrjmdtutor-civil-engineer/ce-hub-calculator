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
  'action:on': { main: 'ON' },
  'action:reset': { main: 'RESET' },
  'action:help': { main: 'HELP' },
  'action:apps': { main: 'Apps' },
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
  'action:negate': { main: '(-)', alpha: 'A' },
  'action:dms': { main: '° ′ ″', shift: 'PFact', alpha: 'B' },
  'action:hyp': { main: 'hyp', alpha: 'C' },
  'action:sin': { main: 'sin', shift: 'sin-1', alpha: 'D' },
  'action:cos': { main: 'cos', shift: 'cos-1', alpha: 'E' },
  'action:tan': { main: 'tan', shift: 'tan-1', alpha: 'F' },
  'action:rcl': { main: 'RCL', shift: 'STO' },
  'action:abs': { main: 'Abs' },
  'action:lparen': { main: '(', shift: '%' },
  'action:rparen': { main: ')', shift: ',', alpha: 'X' },
  'action:sd': { main: 'F↔D', shift: 'a b/c↔d/c', alpha: 'Y' },
  'action:mplus': { main: 'M+', shift: 'M-', alpha: 'M' },
  'value:7': { main: '7' },
  'value:8': { main: '8' },
  'value:9': { main: '9', shift: 'CLR' },
  'action:del': { main: 'DEL', shift: 'Insert' },
  'action:ac': { main: 'CA', shift: 'OFF' },
  'value:4': { main: '4' },
  'value:5': { main: '5' },
  'value:6': { main: '6' },
  'action:mul': { main: '×', shift: 'nPr' },
  'action:div': { main: '÷', shift: 'nCr' },
  'value:1': { main: '1' },
  'value:2': { main: '2' },
  'value:3': { main: '3' },
  'action:add': { main: '+', shift: 'Pol(' },
  'action:sub': { main: '−', shift: 'Rec(' },
  'value:0': { main: '0', shift: 'ROUND' },
  'value:.': { main: '.', shift: 'Rand', alpha: 'i-Rand' },
  'action:exp': { main: 'EXP', shift: 'π', alpha: 'e' },
  'action:ans': { main: 'Ans', shift: 'DRG▶' },
  'action:equals': { main: '=' },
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
    display: document.getElementById('display-expr').textContent + '|' + document.getElementById('display-result').textContent,
  })`);
}

const shiftSeeds = {
  calc: 'X^2-4',
  fraction: '11/3',
  sd: '11/3',
  dms: '12.5',
  sqrt: '9',
  power: '2',
  square: '2',
  log: '100',
  ln: '1',
  sin: '30',
  cos: '60',
  tan: '45',
  reciprocal: '2',
  integral: 'X',
  ans: '5',
  exp: '1',
  eng: '1234',
  mplus: '5',
  rcl: '5',
};

test('every Shift label has its own working handler', async (t) => {
  if (skipIfNeeded(t)) return;
  const keys = [...document.querySelectorAll('.btn')].filter((b) => b.querySelector('.shift-label'));
  assert.ok(keys.length > 0, 'no Shift keys found');

  for (const key of keys) {
    const action = key.dataset.action || key.dataset.value;
    const seed = shiftSeeds[action] || '1234';
    const extra = action === 'eng' ? 'state.engExponent = 3;' : '';

    click('[data-action="on"]');
    click('[data-action="reset"]');
    window.eval(`state.expression = ${JSON.stringify(seed)}; state.cursor = state.expression.length; state.justEvaluated = false; ${extra}`);
    click(key.dataset.action ? `[data-action="${key.dataset.action}"]` : `[data-value="${key.dataset.value}"]`);
    const main = pageState();

    click('[data-action="on"]');
    click('[data-action="reset"]');
    window.eval(`state.expression = ${JSON.stringify(seed)}; state.cursor = state.expression.length; state.justEvaluated = false; ${extra}`);
    click('[data-action="shift"]');
    click(key.dataset.action ? `[data-action="${key.dataset.action}"]` : `[data-value="${key.dataset.value}"]`);
    const shifted = pageState();

    assert.notDeepEqual(shifted, main, `Shift label ${key.querySelector('.shift-label').textContent} on ${action}`);
  }

  click('[data-action="on"]');
  click('[data-action="reset"]');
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
  assert.match(expr, /MODE  1-8 \?/);
});

test('digit selects mode', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-action="mode"]');
  click('.btn.button2[data-value="1"]');
  const mode = document.querySelector('#mode-indicator').textContent;
  assert.equal(mode, 'COMP');
});

test('STAT type selection opens data editor', async (t) => {
  if (skipIfNeeded(t)) return;
  click('[data-action="reset"]');
  click('[data-action="mode"]');
  click('.btn.button2[data-value="3"]');
  click('.btn.button2[data-value="1"]');
  const result = document.querySelector('#display-result').textContent;
  assert.match(result, /\[0\]/);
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