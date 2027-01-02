const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM = null;
let VirtualConsole = null;
try {
    ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch (_) {
    JSDOM = null;
}

let dom = null;
let window = null;
let document = null;
const errors = [];
let skipAll = false;

before(async () => {
    if (!JSDOM) { skipAll = true; return; }
    const file = path.join(process.cwd(), 'civil-tools', 'index.html');
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => errors.push(String(error.message || error)));
    virtualConsole.on('error', (error) => errors.push(String(error)));
    dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
        url: 'file://' + file,
        resources: 'usable',
        runScripts: 'dangerously',
        virtualConsole,
    });
    await new Promise((resolve) => setTimeout(resolve, 800));
    window = dom.window;
    document = window.document;
});

after(() => {
    if (dom && dom.window) dom.window.close();
});

test('civil tools page uses per-course filter, updates results, steps, diagrams, validation, and actions', (t) => {
    if (skipAll) {
        t.skip('JSDOM unavailable');
        return;
    }

    const expected = [
        ['Concrete', [
            'Rectangular volume',
            'Cylinder volume',
            'Concrete weight',
            'Slab concrete volume',
            'Beam concrete volume',
            'Dry concrete volume',
            'Cement bags (mix ratio)',
        ]],
        ['Steel', [
            'Rebar weight per metre',
            'Rebar total weight',
            'Steel plate weight',
            'Rebar cross-sectional area',
            'Required bar spacing',
            'Axial stress',
            'Euler buckling load',
        ]],
        ['Hydraulics', [
            'Flow rate',
            'Pipe flow rate',
            'Pipe velocity',
            'Manning open-channel flow',
            'Darcy-Weisbach head loss',
        ]],
        ['Soil Mechanics', [
            'Moisture content',
            'Bulk unit weight',
            'Dry unit weight',
            'Void ratio',
            'Degree of saturation',
            'Terzaghi strip bearing',
        ]],
        ['Construction Estimates', [
            'Excavation volume',
            'Formwork area (beam/col)',
            'CHB wall blocks',
            'Tile quantity',
            'Paint required',
        ]],
        ['Surveying', [
            'Slope',
            'Slope distance',
            'Reduced level',
            'Height of instrument',
            'Traverse latitude',
            'Traverse departure',
            'Simple curve tangent',
            'Simple curve length',
            'Earthwork (end area)',
            'Grid cut/fill volume',
        ]],
    ];

    const filterButtons = [...document.querySelectorAll('#civil-course-filter .course-filter-btn')];
    assert.deepEqual(
        filterButtons.map((btn) => btn.textContent.trim()),
        expected.map(([name]) => name)
    );
    assert.equal(filterButtons[0].classList.contains('is-active'), true, 'first course is active by default');
    assert.equal(filterButtons[0].getAttribute('aria-pressed'), 'true');

    const output = document.getElementById('civil-output');
    const copyBtn = document.getElementById('civil-copy');
    const sendBtn = document.getElementById('civil-send');
    assert.ok(copyBtn, 'copy button exists');
    assert.ok(sendBtn, 'send to calculator button exists');
    assert.equal(copyBtn.disabled, true, 'copy button starts disabled');
    assert.equal(sendBtn.disabled, true, 'send button starts disabled');

    const resultText = (card) => card.querySelector('.civil-result').textContent.trim().replace(/^Result: /, '');

    let globalIndex = 0;
    let diagramCount = 0;

    expected.forEach(([courseName, expectedTools], courseIndex) => {
        filterButtons[courseIndex].click();

        const groups = [...document.querySelectorAll('.civil-group')];
        assert.deepEqual(
            groups.map((group) => group.querySelector('h3').textContent.trim()),
            [courseName]
        );

        const cards = [...document.querySelectorAll('.civil-card')];
        assert.deepEqual(
            cards.map((card) => card.querySelector('.civil-name').textContent.trim()),
            expectedTools
        );

        cards.forEach((card) => {
            const inputs = card.querySelectorAll('.civil-field input');
            const use = card.querySelector('.civil-use');
            const stepsDetails = card.querySelector('.civil-steps');
            const stepsBody = card.querySelector('.civil-steps-body');
            const diagramDetails = card.querySelector('.civil-diagram');
            const errorHint = card.querySelector('.civil-error');

            assert.ok(inputs.length > 0, 'tool has input fields');
            assert.match(resultText(card), /\S/);
            assert.equal(use.disabled, false);
            assert.equal(errorHint.hidden, true, 'valid default shows no error');
            assert.equal(stepsDetails.hidden, false, 'steps panel is available');
            assert.ok(stepsBody.textContent.trim().length > 0, 'steps show substitution text');

            if (!diagramDetails.hidden) {
                assert.ok(diagramDetails.querySelector('svg.civil-diagram-svg'), 'diagram renders SVG');
                diagramCount += 1;
            }

            use.click();
            assert.equal(output.value, resultText(card));
            assert.equal(copyBtn.disabled, false);
            assert.equal(sendBtn.disabled, false);

            const input = inputs[0];
            const beforeVal = resultText(card);
            input.value = String(Number(input.value) + 1);
            input.dispatchEvent(new window.Event('input', { bubbles: true }));

            const afterVal = resultText(card);
            assert.notEqual(afterVal, beforeVal);
            if (globalIndex === 0) {
                assert.equal(beforeVal, '0.45 m³');
                assert.equal(afterVal, '0.6 m³');
            }
            use.click();
            assert.equal(output.value, afterVal);
            globalIndex += 1;
        });
    });

    assert.ok(diagramCount >= 15, 'key solvers include live SVG diagrams');

    // Validation check: Surveying Slope with run = 0 displays a clear hint and disables Use
    filterButtons[5].click();
    const slopeCard = [...document.querySelectorAll('.civil-card')]
        .find((c) => c.querySelector('.civil-name').textContent.trim() === 'Slope');
    const runInput = slopeCard.querySelectorAll('.civil-field input')[1];
    runInput.value = '0';
    runInput.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(slopeCard.querySelector('.civil-use').disabled, true);
    assert.equal(slopeCard.querySelector('.civil-error').hidden, false);
    assert.match(slopeCard.querySelector('.civil-error').textContent, /Run \(m\) cannot be 0/);
    assert.equal(runInput.getAttribute('aria-invalid'), 'true');
    assert.equal(slopeCard.querySelector('.civil-steps').hidden, true);
    assert.equal(slopeCard.querySelector('.civil-diagram').hidden, true);

    assert.deepEqual(errors, []);
});
