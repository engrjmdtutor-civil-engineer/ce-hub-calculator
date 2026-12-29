const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { chromium = null; }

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

test('layout has no clipped labels, overlaps, or off-screen keys', async (t) => {
    if (!chromium) {
        t.skip('Playwright is not installed');
        return;
    }

    let browser = null;
    try {
        browser = await chromium.launch({ headless: true });
    } catch (error) {
        t.skip('Chromium is not installed: ' + error.message.split('\n')[0]);
        return;
    }

    try {
        const sizes = [
            { name: 'desktop', width: 1000, height: 1000 },
            { name: 'mobile', width: 390, height: 844 },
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
        if (browser) await browser.close().catch(() => {});
    }
});
