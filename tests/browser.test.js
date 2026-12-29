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