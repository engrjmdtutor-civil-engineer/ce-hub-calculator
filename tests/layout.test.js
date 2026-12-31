const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { chromium } = require('playwright');

const URL = 'file://' + path.join(process.cwd(), 'index.html');

function layoutIssues() {
    const issues = [];
    const buttons = [...document.querySelectorAll('.btn, .dpad-btn')];

    for (const button of buttons) {
        const box = button.getBoundingClientRect();
        for (const label of button.querySelectorAll('.main-label, .mod-label')) {
            const rect = label.getBoundingClientRect();
            if (label.scrollWidth > label.clientWidth + 0.5 ||
                rect.left < box.left - 0.5 || rect.right > box.right + 0.5 ||
                rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5) {
                issues.push({
                    type: 'clip',
                    key: button.dataset.action || button.dataset.value,
                    label: label.textContent.trim(),
                });
            }
        }
        const modLabels = [...button.querySelectorAll('.mod-label')];
        for (let i = 0; i < modLabels.length; i++) {
            for (let j = i + 1; j < modLabels.length; j++) {
                const a = modLabels[i].getBoundingClientRect();
                const b = modLabels[j].getBoundingClientRect();
                if (a.left < b.right - 0.5 && b.left < a.right - 0.5 &&
                    a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) {
                    issues.push({
                        type: 'label-overlap',
                        key: button.dataset.action || button.dataset.value,
                        labels: modLabels[i].textContent.trim() + '/' + modLabels[j].textContent.trim(),
                    });
                }
            }
        }
    }

    for (let i = 0; i < buttons.length; i++) {
        const a = buttons[i].getBoundingClientRect();
        for (let j = i + 1; j < buttons.length; j++) {
            const b = buttons[j].getBoundingClientRect();
            if (a.left < b.right - 0.5 && b.left < a.right - 0.5 &&
                a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) {
                issues.push({
                    type: 'button-overlap',
                    first: buttons[i].dataset.action || buttons[i].dataset.value,
                    second: buttons[j].dataset.action || buttons[j].dataset.value,
                });
            }
        }
    }

    const main = document.querySelector('main').getBoundingClientRect();
    for (const button of buttons) {
        const box = button.getBoundingClientRect();
        if (box.left < main.left - 0.5 || box.right > main.right + 0.5 ||
            box.top < main.top - 0.5 || box.bottom > main.bottom + 0.5) {
            issues.push({ type: 'outside-main', key: button.dataset.action || button.dataset.value });
        }
    }

    if (document.documentElement.scrollWidth > window.innerWidth + 1) {
        issues.push({ type: 'horizontal-scroll', width: document.documentElement.scrollWidth });
    }

    return issues;
}

function dataScreenIssues() {
    const issues = [];
    const screen = document.querySelector('#data-screen');
    if (!screen || screen.hidden) {
        issues.push({ type: 'data-screen-hidden' });
        return issues;
    }

    const screenRect = screen.getBoundingClientRect();
    if (screenRect.left < -0.5 || screenRect.right > window.innerWidth + 0.5 ||
        screenRect.top < -0.5 || screenRect.bottom > window.innerHeight + 0.5) {
        issues.push({ type: 'data-screen-outside', left: screenRect.left, right: screenRect.right, top: screenRect.top, bottom: screenRect.bottom });
    }

    const toolbar = document.querySelector('.data-toolbar');
    if (toolbar) {
        const toolbarRect = toolbar.getBoundingClientRect();
        if (toolbarRect.left < -0.5 || toolbarRect.right > window.innerWidth + 0.5 ||
            toolbarRect.top < -0.5 || toolbarRect.bottom > window.innerHeight + 0.5) {
            issues.push({ type: 'data-toolbar-outside', left: toolbarRect.left, right: toolbarRect.right, top: toolbarRect.top, bottom: toolbarRect.bottom });
        }
    }

    const wrap = document.querySelector('#data-table-wrap');
    if (wrap) {
        const wrapRect = wrap.getBoundingClientRect();
        if (wrapRect.left < -0.5 || wrapRect.right > window.innerWidth + 0.5 ||
            wrapRect.top < -0.5 || wrapRect.bottom > window.innerHeight + 0.5) {
            issues.push({ type: 'data-wrap-outside', left: wrapRect.left, right: wrapRect.right, top: wrapRect.top, bottom: wrapRect.bottom });
        }

        wrap.scrollTop = wrap.scrollHeight;
        const lastRow = wrap.querySelector('tbody tr:last-child');
        if (lastRow) {
            const rowRect = lastRow.getBoundingClientRect();
            if (rowRect.top < wrapRect.top - 1 || rowRect.bottom > wrapRect.bottom + 1) {
                issues.push({ type: 'data-last-row-not-visible', top: rowRect.top, bottom: rowRect.bottom, wrapTop: wrapRect.top, wrapBottom: wrapRect.bottom });
            }
        }
    } else {
        issues.push({ type: 'data-wrap-missing' });
    }

    const prompt = document.querySelector('#data-prompt');
    if (!prompt) {
        issues.push({ type: 'data-prompt-missing' });
    } else {
        const promptRect = prompt.getBoundingClientRect();
        if (promptRect.height < 1) issues.push({ type: 'data-prompt-hidden' });
    }

    if (document.documentElement.scrollWidth > window.innerWidth + 1) {
        issues.push({ type: 'horizontal-scroll', width: document.documentElement.scrollWidth });
    }

    return issues;
}

async function openBrowser() {
    try {
        return await chromium.launch({ headless: true });
    } catch (error) {
        throw new Error('Chromium is required for layout tests. Run: npx playwright install --with-deps chromium', { cause: error });
    }
}

test('layout has no clipped labels, overlaps, or off-screen keys', async () => {
    const browser = await openBrowser();

    try {
        const sizes = [
            { name: 'desktop', width: 1000, height: 1000 },
            { name: 'mobile-320', width: 320, height: 568 },
            { name: 'mobile-340', width: 340, height: 640 },
            { name: 'mobile-360', width: 360, height: 640 },
            { name: 'mobile-390', width: 390, height: 844 },
            { name: 'mobile-400', width: 400, height: 700 },
            { name: 'mobile-640', width: 640, height: 900 },
        ];

        for (const size of sizes) {
            const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
            await page.goto(URL, { waitUntil: 'load' });
            await page.waitForTimeout(300);
            const count = await page.locator('.btn').count();
            assert.ok(count > 0, size.name + ': calculator buttons did not render');
            const issues = await page.evaluate(layoutIssues);
            assert.deepEqual(issues, [], size.name + ': layout issues found');
            await page.close();
        }
    } finally {
        await browser.close().catch(() => {});
    }
});

test('fit view keeps the calculator inside the phone screen', async () => {
    const browser = await openBrowser();

    try {
        for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
            const page = await browser.newPage({ viewport: { width, height } });
            await page.goto(URL, { waitUntil: 'load' });
            await page.waitForTimeout(300);

            await page.evaluate(() => localStorage.removeItem('calculator-fit-view'));
            await page.reload({ waitUntil: 'load' });
            await page.waitForTimeout(300);

            const fit = await page.evaluate(() => {
                const main = document.querySelector('main').getBoundingClientRect();
                return {
                    active: document.body.classList.contains('fit-view'),
                    scale: Number(getComputedStyle(document.querySelector('main')).getPropertyValue('--fit-scale')) || 0,
                    top: main.top,
                    bottom: main.bottom,
                    left: main.left,
                    right: main.right,
                    pageHeight: document.documentElement.scrollHeight,
                    viewHeight: window.innerHeight,
                    viewWidth: window.innerWidth,
                };
            });

            assert.ok(fit.active, width + 'x' + height + ': fit view did not turn on');
            assert.ok(fit.scale > 0 && fit.scale <= 1, width + 'x' + height + ': bad fit scale');
            assert.ok(fit.top >= -1 && fit.bottom <= fit.viewHeight + 1, width + 'x' + height + ': calculator leaves the screen vertically');
            assert.ok(fit.left >= -1 && fit.right <= fit.viewWidth + 1, width + 'x' + height + ': calculator leaves the screen sideways');
            assert.ok(fit.pageHeight <= fit.viewHeight + 1, width + 'x' + height + ': page still scrolls');
            await page.close();
        }
    } finally {
        await browser.close().catch(() => {});
    }
});

test('fit view can be turned off from the header', async () => {
    const browser = await openBrowser();

    try {
        const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
        await page.goto(URL, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        await page.evaluate(() => localStorage.removeItem('calculator-fit-view'));
        await page.reload({ waitUntil: 'load' });
        await page.waitForTimeout(300);

        assert.ok(await page.evaluate(() => document.body.classList.contains('fit-view')), 'fit view should start on');
        await page.click('#fit-toggle');
        const off = await page.evaluate(() => ({
            active: document.body.classList.contains('fit-view'),
            pressed: document.getElementById('fit-toggle').getAttribute('aria-pressed'),
        }));
        assert.equal(off.active, false, 'fit view should turn off');
        assert.equal(off.pressed, 'false', 'fit toggle should report off');
        await page.close();
    } finally {
        await browser.close().catch(() => {});
    }
});

test('STAT data screen fits and scrolls on narrow screens', async () => {
    const browser = await openBrowser();

    try {
        for (const width of [320, 360]) {
            const page = await browser.newPage({ viewport: { width, height: 640 } });
            await page.goto(URL, { waitUntil: 'load' });
            await page.waitForTimeout(300);

            await page.evaluate(() => {
                state.mode = 'STAT';
                state.statType = '1-VAR';
                state.statFreq = false;
                state.statData = Array.from({ length: 8 }, (_, i) => ({ x: i + 1, y: i + 2, f: 1 }));
                state.statRow = 0;
                state.statCol = 0;
                state.statEditing = false;
                state.statTail = '';
                state.statEditor = true;
                renderStatEditor();
            });
            await page.waitForSelector('#data-screen:not([hidden])');
            await page.waitForTimeout(100);

            const issues = await page.evaluate(dataScreenIssues);
            assert.deepEqual(issues, [], 'STAT at ' + width + 'px: layout issues found');
            await page.close();
        }
    } finally {
        await browser.close().catch(() => {});
    }
});

test('TABLE data screen fits and scrolls on narrow screens', async () => {
    const browser = await openBrowser();

    try {
        for (const width of [320, 360]) {
            const page = await browser.newPage({ viewport: { width, height: 640 } });
            await page.goto(URL, { waitUntil: 'load' });
            await page.waitForTimeout(300);

            await page.evaluate(() => {
                state.mode = 'TABLE';
                state.expression = 'X';
                state.cursor = 1;
                openTableEditor();
                state.tableEditor.fields[1].input = '100';
                state.tableEditor.fields[2].input = '1';
                state.tableEditor.fields[3].input = '';
                state.tableEditor.index = 3;
                finishTableEditor();
            });
            await page.waitForSelector('#data-screen:not([hidden])');
            await page.waitForTimeout(100);

            const issues = await page.evaluate(dataScreenIssues);
            assert.deepEqual(issues, [], 'TABLE at ' + width + 'px: layout issues found');
            await page.close();
        }
    } finally {
        await browser.close().catch(() => {});
    }
});