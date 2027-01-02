const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calc, context } = require('./helpers');

beforeEach(() => calc.resetWorkState());

function closeTo(actual, expected, relTol = 1e-6) {
    const scale = Math.max(1, Math.abs(expected));
    assert.ok(Math.abs(actual - expected) <= relTol * scale, `${actual} != ${expected}`);
}

function findCategory(name) {
    const cat = calc.civilConversionCategories.find((c) => c.name === name);
    assert.ok(cat, `missing category ${name}`);
    return cat;
}

function convert(catName, fromLabel, toLabel, value) {
    const cat = findCategory(catName);
    const fromIdx = cat.units.findIndex(([u]) => u === fromLabel);
    const toIdx = cat.units.findIndex(([u]) => u === toLabel);
    assert.ok(fromIdx >= 0, `missing unit ${fromLabel} in ${catName}`);
    assert.ok(toIdx >= 0, `missing unit ${toLabel} in ${catName}`);
    return calc.convertUnit(cat, fromIdx, toIdx, value);
}

test('CONVT opens hub with Standard and dedicated Civil Eng menus', () => {
    calc.handleButton('convt');
    assert.equal(calc.state.menu.title, 'CONVT');
    assert.equal(calc.state.menu.pages[0].map((i) => i.label).join('|'), 'Standard|Civil Eng');

    // Standard keeps all 8 original Canon F-789SGA categories.
    calc.handleButton(undefined, '1');
    assert.equal(calc.state.menu.title, 'STANDARD');
    assert.equal(
        calc.state.menu.pages[0].map((i) => i.label).join('|'),
        'DIST|AREA|TEMP|CAP|WT|ENRG|PRES|SPD'
    );

    // Civil Eng shows 8 engineering categories on a single 4x2 page.
    calc.handleButton('ac');
    calc.handleButton('convt');
    calc.handleButton(undefined, '2');
    assert.equal(calc.state.menu.title, 'CIVIL ENG');
    assert.equal(calc.state.menu.pages.length, 1);
    assert.equal(
        calc.state.menu.pages[0].map((i) => i.label).join('|'),
        'PRES/STR|FLOW|FORCE|LOAD/L|MOMENT|UNIT WT|DENSITY|INERTIA'
    );

    // Every category and unit label fits inside 2-column LCD layout (<= 11 chars).
    for (const cat of calc.civilConversionCategories) {
        assert.ok(cat.name.length <= 11, `category too long: ${cat.name}`);
        for (const [label, factor] of cat.units) {
            assert.ok(label.length <= 11, `unit too long: ${label}`);
            assert.ok(Number.isFinite(factor) && factor > 0, `invalid factor for ${label}`);
        }
    }
});

test('civil engineering conversion factors match reference values', () => {
    // Pressure & Stress
    closeTo(convert('PRES/STR', 'MPa', 'psi', 1), 145.03773773, 1e-6);
    closeTo(convert('PRES/STR', 'ksi', 'MPa', 1), 6.894757293, 1e-6);
    closeTo(convert('PRES/STR', 'kPa', 'kN/m²', 250), 250, 1e-9);
    closeTo(convert('PRES/STR', 'MPa', 'N/mm²', 28), 28, 1e-9);
    closeTo(convert('PRES/STR', 'kgf/cm²', 'kPa', 1), 98.0665, 1e-7);
    closeTo(convert('PRES/STR', 'atm', 'kPa', 1), 101.325, 1e-7);

    // Flow rates
    closeTo(convert('FLOW', 'm³/s', 'L/s', 1), 1000, 1e-9);
    closeTo(convert('FLOW', 'cfs', 'm³/s', 1), 0.028316846592, 1e-9);
    closeTo(convert('FLOW', 'gpm(US)', 'L/min', 1), 3.785411784, 1e-7);
    closeTo(convert('FLOW', 'm³/h', 'm³/s', 3600), 1, 1e-9);
    closeTo(convert('FLOW', 'MGD(US)', 'm³/s', 1), 0.0438126363888, 1e-6);

    // Force, Distributed Load, Moment
    closeTo(convert('FORCE', 'kip', 'kN', 1), 4.448221615, 1e-7);
    closeTo(convert('FORCE', 'lbf', 'N', 10), 44.48221615, 1e-7);
    closeTo(convert('LOAD/L', 'klf', 'kN/m', 1), 14.593902937, 1e-6);
    closeTo(convert('MOMENT', 'kip·ft', 'kN·m', 1), 1.355817948, 1e-7);

    // Unit weight, Density, Moment of Inertia
    closeTo(convert('UNIT WT', 'kN/m³', 'pcf', 9.80665), 62.427960576, 1e-4);
    closeTo(convert('DENSITY', 'g/cm³', 'kg/m³', 1), 1000, 1e-9);
    closeTo(convert('DENSITY', 'lb/ft³', 'kg/m³', 62.42796), 1000, 1e-4);
    closeTo(convert('INERTIA', 'in⁴', 'mm⁴', 1), 416231.4256, 1e-5);
    closeTo(convert('INERTIA', 'cm⁴', 'm⁴', 1e8), 1, 1e-9);
});

test('CONVT keypad workflow converts values, shifts PreAns, and prompts when empty', () => {
    // Empty input shows helpful message instead of blanking display.
    calc.handleButton('convt');
    calc.handleButton(undefined, '2'); // Civil Eng
    calc.handleButton(undefined, '1'); // PRES/STR
    calc.handleButton(undefined, '3'); // MPa
    calc.handleButton(undefined, '1'); // Pa
    assert.match(context.document.getElementById('display-expr').textContent, /CONVT: enter a value/);

    // Convert 21 MPa (typical concrete f'c) to psi.
    calc.state.expression = '21';
    calc.state.cursor = 2;
    calc.state.answer = 21;
    calc.state.justEvaluated = true;
    calc.handleButton('convt');
    calc.handleButton(undefined, '2'); // Civil Eng
    calc.handleButton(undefined, '1'); // PRES/STR
    calc.handleButton(undefined, '3'); // FROM: MPa (index 2 -> key 3)
    // TO menu omits MPa, so psi (index 6 originally -> index 5 -> key 6).
    calc.handleButton(undefined, '6');
    assert.equal(calc.state.preAnswer, 21);
    closeTo(calc.state.answer, 21 * 145.03773773, 1e-5);
    assert.match(context.document.getElementById('display-expr').textContent, /MPa→psi/);
});
