const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { calc, context } = require('./helpers');

function reset() {
    calc.resetWorkState();
}

function displayResult() {
    return context.document.getElementById('display-result').textContent;
}
function displayExpr() {
    return context.document.getElementById('display-expr').textContent;
}

beforeEach(() => reset());

test('mode prompt opens and digit changes mode', () => {
    calc.openModeMenu();
    assert.match(displayExpr(), /MODE  1-9 \?/);
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.mode, 'COMP');
});

test('mode works while an apps menu is open', () => {
    calc.state.mode = 'STAT';
    calc.openAppsMenu();
    calc.handleButton('mode');
    assert.match(displayExpr(), /MODE  1-9 \?/);
});

test('STAT type selection opens data editor', () => {
    calc.openStatTypeMenu();
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.statEditor, true);
    assert.equal(calc.state.statType, '1-VAR');
    assert.equal(calc.statNumbers().n, 0);
});

test('STAT type menu shows single numbering and marks the current type', () => {
    calc.state.statType = 'A+BX';
    calc.openStatTypeMenu();
    const page = calc.state.menu.pages[0];
    assert.equal(page.map((item) => item.label).join('|'), '1-VAR|A+BX|_+CX²|ln X|e^X|A·B^X|A·X^B|1/X');
    assert.equal(page.filter((item) => item.active).map((item) => item.label).join(','), 'A+BX');
});

test('MODE menu is a 3x3 grid with BASE-N and the current mode active', () => {
    calc.state.mode = 'STAT';
    calc.openModeMenu();
    const grid = calc.state.menu.grid;
    assert.equal(grid.length, 3);
    assert.equal(grid[0].length, 3);
    assert.equal(grid[1][0].label, 'BASE-N');
    assert.equal(grid.flat().filter((cell) => cell.active).map((cell) => cell.label).join(','), 'STAT');
    calc.handleButton(undefined, '4');
    assert.equal(calc.state.mode, 'BASE');
});

test('opening a menu clears STO/RCL/CALC/DIST pending input', () => {
    calc.state.storePending = true;
    calc.openAppsMenu();
    assert.equal(calc.state.storePending, false);

    calc.state.menu = null;
    calc.state.expression = 'X+1';
    calc.state.cursor = 3;
    calc.handleButton('calc');
    assert.ok(calc.state.calcPending);
    calc.handleButton('mode');
    assert.equal(calc.state.calcPending, null);
    assert.equal(calc.state.menu.title, 'MODE  1-9 ?');

    calc.state.menu = null;
    calc.state.mode = 'DIST';
    calc.startDistInput('normalPd');
    calc.handleButton('apps');
    assert.equal(calc.state.distPending, null);
    assert.equal(calc.state.menu.title, 'DIST');
});

test('SET-UP groups format, angle, and mode options on separate pages', () => {
    calc.state.numberFormat = 'FIX';
    calc.state.angle = 'RAD';
    calc.openSetupMenu();
    const pages = calc.state.menu.pages.map((page) => page.map((item) => item.label).join(','));
    assert.equal(pages.join('|'), 'FIX,SCI,NORM|DEG,RAD,GRA|STAT,CPLX,ENG Sym');
    assert.ok(calc.state.menu.pages[0][0].active, 'FIX should be active');
    assert.ok(calc.state.menu.pages[1][1].active, 'RAD should be active');
});

test('STAT editor typing replaces selected cell', () => {
    calc.state.statType = '1-VAR';
    calc.openStatDataPrompt();
    calc.handleButton(undefined, '5');
    const table = context.document.getElementById('data-table-wrap').innerHTML;
    assert.match(table, /<td class="data-cell selected">5<\/td>/);
});

test('STAT editor accepts negative values', () => {
    calc.state.statType = '1-VAR';
    calc.openStatDataPrompt();
    calc.handleButton('sub');
    calc.handleButton(undefined, '5');
    const table = context.document.getElementById('data-table-wrap').innerHTML;
    assert.match(table, /<td class="data-cell selected">-5<\/td>/);
});

test('STAT editor navigation moves selection', () => {
    calc.state.statType = '1-VAR';
    calc.openStatDataPrompt();
    calc.handleButton('replay-down');
    assert.equal(calc.state.statRow, 1);
});

test('multi-statements return the last value and report errors', () => {
    calc.state.expression = '1+2:3+4';
    calc.handleButton('equals');
    assert.equal(calc.state.answer, 7);

    calc.state.expression = '1+2::3+4';
    calc.handleButton('equals');
    assert.equal(displayExpr(), '1+2::3+4');
    assert.match(displayResult(), /^Syntax ERROR/);

    calc.state.expression = '1/0:2';
    calc.handleButton('equals');
    assert.equal(displayExpr(), '1/0:2');
    assert.match(displayResult(), /^Math ERROR/);
    assert.equal(calc.state.expression, '1/0:2');
    assert.equal(calc.state.justEvaluated, false);
});

test('main CALC asks for variable values', () => {
    calc.state.expression = 'X+1';
    calc.state.cursor = 3;
    calc.handleButton('calc');
    assert.ok(calc.state.calcPending);
    assert.match(displayExpr(), /CALC X\?/);

    calc.handleButton(undefined, '2');
    calc.handleButton('equals');
    assert.equal(calc.state.calcPending, null);
    assert.equal(calc.state.answer, 3);
    assert.match(displayResult(), /3/);
});

test('main CALC prompts for two variables', () => {
    calc.state.expression = 'X*Y';
    calc.state.cursor = 3;
    calc.handleButton('calc');
    assert.match(displayExpr(), /CALC X\?/);

    calc.handleButton(undefined, '2');
    calc.handleButton('equals');
    assert.match(displayExpr(), /CALC Y\?/);

    calc.handleButton(undefined, '3');
    calc.handleButton('equals');
    assert.equal(calc.state.calcPending, null);
    assert.equal(calc.state.answer, 6);
    assert.match(displayResult(), /6/);
});

test('alpha + CALC evaluates without prompts', () => {
    calc.state.expression = 'X+1';
    calc.state.cursor = 3;
    calc.state.variables.X = 4;

    calc.handleButton('alpha');
    calc.handleButton('calc');
    assert.equal(calc.state.calcPending, null);
    assert.equal(calc.state.answer, 5);
    assert.match(displayResult(), /5/);
});

test('shift + (-) inserts angle only in CPLX mode', () => {
    calc.state.mode = 'COMP';
    calc.handleButton('shift');
    calc.handleButton('negate');
    assert.equal(calc.state.expression, '(-');

    calc.state.expression = '';
    calc.state.cursor = 0;
    calc.state.mode = 'CPLX';
    calc.handleButton('shift');
    calc.handleButton('negate');
    assert.equal(calc.state.expression, '∠');
});

test('shift F↔D toggles mixed and improper fractions', () => {
    calc.state.expression = '11/3';
    calc.state.lastResultText = '11/3';
    calc.state.justEvaluated = true;

    calc.handleButton('shift');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '3 2/3');

    calc.handleButton('shift');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '11/3');

    calc.handleButton('shift');
    calc.handleButton('sd');
    assert.equal(calc.state.expression, '3 2/3');
});

test('reset clears work state', () => {
    calc.state.expression = '1+2';
    calc.state.memory = 5;
    calc.resetWorkState();
    assert.equal(calc.state.expression, '');
    assert.equal(calc.state.memory, 0);
});
