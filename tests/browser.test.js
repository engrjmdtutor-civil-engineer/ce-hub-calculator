const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

let chromium = null;
try { chromium = require('playwright').chromium; } catch (_) { chromium = null; }

let server, browser, page, baseUrl;
let skipAll = false;

before(async () => {
  if (!chromium) { skipAll = true; return; }
  server = http.createServer((req, res) => {
    let file = path.join(__dirname, '..', req.url.split('?')[0]);
    if (file.endsWith('/')) file += 'index.html';
    fs.readFile(file, (err, data) => {
      if (err) { res.statusCode = 404; res.end(); return; }
      res.end(data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${server.address().port}/`;
  try {
    browser = await chromium.launch();
    page = await browser.newPage();
    await page.goto(baseUrl);
  } catch (_) {
    skipAll = true;
    if (browser) await browser.close().catch(() => {});
    browser = null;
  }
});

after(async () => {
  if (browser) await browser.close().catch(() => {});
  if (server) server.close();
});

function skipIfNeeded(t) {
  if (skipAll) { t.skip('Playwright browser unavailable'); return true; }
  return false;
}

test('mode prompt opens on MODE button', async (t) => {
  if (skipIfNeeded(t)) return;
  await page.click('[data-action="mode"]');
  const expr = await page.textContent('#display-expr');
  assert.match(expr, /MODE  1-8 \?/);
});

test('digit selects mode', async (t) => {
  if (skipIfNeeded(t)) return;
  await page.click('[data-action="mode"]');
  await page.click('.btn.button2[data-value="1"]');
  const mode = await page.textContent('#mode-indicator');
  assert.equal(mode, 'COMP');
});

test('STAT type selection opens data editor', async (t) => {
  if (skipIfNeeded(t)) return;
  await page.click('[data-action="mode"]');
  await page.click('.btn.button2[data-value="3"]');
  const result = await page.textContent('#display-result');
  assert.match(result, /\[0\]/);
});

test('keyboard typing inserts digits', async (t) => {
  if (skipIfNeeded(t)) return;
  await page.keyboard.press('5');
  const expr = await page.textContent('#display-expr');
  assert.match(expr, /5/);
});

test('reset button clears expression', async (t) => {
  if (skipIfNeeded(t)) return;
  await page.keyboard.press('9');
  await page.click('[data-action="reset"]');
  const expr = await page.textContent('#display-expr');
  assert.equal(expr.trim(), '');
});
