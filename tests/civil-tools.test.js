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

test('civil tools page renders every tool and updates results', (t) => {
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
            'Reduced level',
            'Height of instrument',
            'Traverse latitude',
            'Traverse departure',
            'Earthwork (end area)',
            'Grid cut/fill volume',
        ]],
    ];

    const filterButtons = [...document.querySelectorAll('#civil-course-filter .course-filter-btn')];
    assert.deepEqual(
        filterButtons.map((btn) => btn.textContent.trim()),
        ['All', ...expected.map(([name]) => name)]
    );

    const groups = [...document.querySelectorAll('.civil-group')];
    assert.deepEqual(
        groups.map((group) => group.querySelector('h3').textContent.trim()),
        expected.map(([name]) => name)
    );

    const cards = groups.flatMap((group) => [...group.querySelectorAll('.civil-card')]);
    assert.deepEqual(
        cards.map((card) => card.querySelector('.civil-name').textContent.trim()),
        expected.flatMap(([, tools]) => tools)
    );

    const output = document.getElementById('civil-output');
    const copyBtn = document.getElementById('civil-copy');
    assert.ok(copyBtn, 'copy button exists');
    assert.equal(copyBtn.disabled, true, 'copy button starts disabled');
    const resultText = (card) => card.querySelector('.civil-result').textContent.trim().replace(/^Result: /, '');

    cards.forEach((card, index) => {
        const inputs = card.querySelectorAll('.civil-field input');
        const use = card.querySelector('.civil-use');
        assert.ok(inputs.length > 0, 'tool has input fields');
        assert.match(resultText(card), /\S/);
        assert.equal(use.disabled, false);

        use.click();
        assert.equal(output.value, resultText(card));
        assert.equal(copyBtn.disabled, false);

        const input = inputs[0];
        const before = resultText(card);
        input.value = String(Number(input.value) + 1);
        input.dispatchEvent(new window.Event('input', { bubbles: true }));

        const after = resultText(card);
        assert.notEqual(after, before);
        if (index === 0) {
            assert.equal(before, '0.45 m³');
            assert.equal(after, '0.6 m³');
        }
        use.click();
        assert.equal(output.value, after);
    });

    assert.deepEqual(errors, []);
});
