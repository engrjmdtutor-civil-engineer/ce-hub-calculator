const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { calc, context } = require('./helpers');

beforeEach(() => {
    const toggle = context.document.getElementById('history-toggle');
    if (toggle && typeof toggle.setAttribute !== 'function') toggle.setAttribute = () => {};
    calc.resetWorkState();
    context.closeOpenPanel();
});

function displayResult() {
    return context.document.getElementById('display-result').textContent;
}

function evaluateExpression(expression) {
    calc.state.expression = expression;
    calc.state.cursor = expression.length;
    calc.state.justEvaluated = false;
    calc.handleButton('equals');
}

function loadKeyboardHandler() {
    const handlers = {};
    const origAdd = context.document.addEventListener;
    context.document.addEventListener = (type, fn) => {
        handlers[type] = fn;
    };
    try {
        const src = fs.readFileSync(path.resolve(__dirname, '../src/main.js'), 'utf8');
        // Extract only the keydown listener block to avoid re-registering DOM hooks.
        const start = src.indexOf('const keyMap =');
        const end = src.indexOf('function isEditableTarget');
        vm.runInContext(`(() => {\n${src.slice(start, end)}\n})();`, context, { filename: 'main-keydown-test.js' });
    } finally {
        context.document.addEventListener = origAdd;
    }
    return (key, opts = {}) => {
        let prevented = false;
        handlers.keydown({
            key,
            ctrlKey: !!opts.ctrlKey,
            metaKey: !!opts.metaKey,
            altKey: !!opts.altKey,
            shiftKey: !!opts.shiftKey,
            target: opts.target || null,
            preventDefault() { prevented = true; },
        });
        return prevented;
    };
}

test('Pins menu opens via ALPHA+Apps, toggles favorites, persists, and resets on CLR All', () => {
    calc.handleButton('alpha');
    calc.handleButton('apps');
    assert.equal(calc.state.menu.title, 'PINS');
    assert.equal(
        calc.state.menu.pages.flat().map((item) => item.label).join('|'),
        'CONVT|C-VALUE|INEQ|Verify|Manage'
    );

    // Open Manage (item 5) and pin ENG Sym while keeping PIN EDIT open.
    calc.handleButton(undefined, '5');
    assert.equal(calc.state.menu.title, 'PIN EDIT');
    const engEntry = calc.state.menu.pages.flat().find((item) => item.label === 'ENG Sym');
    assert.ok(engEntry);
    assert.equal(engEntry.active, false);
    engEntry.run();
    assert.equal(calc.state.menu.title, 'PIN EDIT');
    assert.ok(calc.state.pinnedItems.includes('engSym'));
    const engEntryAfter = calc.state.menu.pages.flat().find((item) => item.label === 'ENG Sym');
    assert.equal(engEntryAfter.active, true);

    // Unpin Verify and verify persistence round-trip.
    context.togglePinnedItem('verify');
    assert.ok(!calc.state.pinnedItems.includes('verify'));
    calc.saveWorkState();
    calc.state.pinnedItems = [];
    calc.loadWorkState();
    assert.ok(calc.state.pinnedItems.includes('engSym'));
    assert.ok(!calc.state.pinnedItems.includes('verify'));

    // Toggle ENG Sym directly from PINS menu.
    context.openPinnedMenu();
    const pinEng = calc.state.menu.pages.flat().find((item) => item.label === 'ENG Sym');
    assert.ok(pinEng);
    pinEng.run();
    assert.equal(calc.state.engSymbol, true);

    // resetWorkState restores default pins.
    calc.resetWorkState();
    assert.equal(calc.state.pinnedItems.join('|'), 'convt|cvalue|ineq|verify');
});

test('Help action opens Cheat Sheet panel and index.html documents new functions and controls', () => {
    const helpPanel = context.document.getElementById('help-panel');
    helpPanel.hidden = true;
    calc.handleButton('help');
    assert.equal(helpPanel.hidden, false);

    const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
    assert.match(html, /Cheat sheet/);
    assert.match(html, /Ref\(/);
    assert.match(html, /Rref\(/);
    assert.match(html, /INEQ/);
    assert.match(html, /Verify/);
    assert.match(html, /ENG Sym/);
    assert.match(html, /id="history-copy-current"/);
    assert.match(html, /id="history-civil"/);
    assert.match(html, /id="help-pins"/);
    assert.match(html, /id="help-civil"/);
});

test('copyCurrentResult and getCivilToolsUrl handle active results, errors, and empty state', () => {
    // Empty state.
    assert.equal(context.copyCurrentResult(), false);
    assert.equal(context.getCivilToolsUrl(), 'civil-tools/index.html');

    // Numeric evaluation.
    evaluateExpression('12.5*4');
    assert.equal(calc.state.answer, 50);
    assert.equal(context.getCivilToolsUrl(), 'civil-tools/index.html?val=50');

    let copied = '';
    const origClip = context.navigator.clipboard;
    context.navigator.clipboard = {
        writeText: (text) => {
            copied = text;
            return Promise.resolve();
        },
    };
    try {
        assert.equal(context.copyCurrentResult(), true);
        assert.equal(copied, '50');
    } finally {
        context.navigator.clipboard = origClip;
    }

    // Error state falls back to plain hub URL.
    evaluateExpression('1/0');
    assert.match(displayResult(), /^Math ERROR/);
    assert.equal(context.getCivilToolsUrl(), 'civil-tools/index.html');
});

test('Desktop keyboard shortcuts open menus, insert variables/operators, and respect BASE mode', () => {
    const press = loadKeyboardHandler();

    // F1 toggles cheat sheet.
    const helpPanel = context.document.getElementById('help-panel');
    helpPanel.hidden = true;
    assert.equal(press('F1'), true);
    assert.equal(helpPanel.hidden, false);
    assert.equal(press('Escape'), true);
    assert.equal(helpPanel.hidden, true);

    // P -> PINS, M -> MODE, Shift+M -> SET-UP, U -> CONVT, K -> C-VALUE, V -> VERIFY, I -> INEQ.
    press('p');
    assert.equal(calc.state.menu.title, 'PINS');
    calc.state.menu = null;

    press('m');
    assert.match(calc.state.menu.title, /MODE/);
    calc.state.menu = null;

    press('M', { shiftKey: true });
    assert.equal(calc.state.menu.title, 'SET-UP');
    calc.state.menu = null;

    press('u');
    assert.equal(calc.state.menu.title, 'CONVT');
    calc.state.menu = null;

    press('k');
    assert.equal(calc.state.menu.title, 'C-VALUE');
    calc.state.menu = null;

    press('v');
    assert.equal(calc.state.menu.title, 'VERIFY');
    calc.state.menu = null;

    press('i');
    assert.equal(calc.state.menu.title, 'INEQ');
    calc.state.menu = null;

    // In CPLX mode, I inserts imaginary unit 'i'.
    calc.state.mode = 'CPLX';
    calc.state.expression = '';
    calc.state.cursor = 0;
    press('i');
    assert.equal(calc.state.expression, 'i');
    calc.state.mode = 'COMP';

    // Variables and new operators.
    calc.state.expression = '';
    calc.state.cursor = 0;
    press('x');
    press('+');
    press('y');
    press('%');
    press('!');
    press(':');
    assert.equal(calc.state.expression, 'X+Y%!:');

    // Ctrl+Z / Ctrl+Shift+Z work case-insensitively.
    press('Z', { ctrlKey: true });
    assert.equal(calc.state.expression, 'X+Y%!');
    press('Z', { ctrlKey: true, shiftKey: true });
    assert.equal(calc.state.expression, 'X+Y%!:');

    // Shortcuts do not hijack input in BASE mode.
    calc.state.mode = 'BASE';
    calc.state.menu = null;
    press('p');
    assert.equal(calc.state.menu, null);
});
