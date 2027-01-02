const { test } = require('node:test');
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

const EXPECTED = [
    ['Concrete', 'concrete', [
        ['rect-volume', 'Rectangular volume'],
        ['cyl-volume', 'Cylinder volume'],
        ['concrete-weight', 'Concrete weight'],
        ['slab-volume', 'Slab concrete volume'],
        ['beam-volume', 'Beam concrete volume'],
        ['dry-concrete-volume', 'Dry concrete volume'],
        ['cement-bags-mix', 'Cement bags (mix ratio)'],
    ]],
    ['Steel', 'steel', [
        ['rebar-unit-weight', 'Rebar weight per metre'],
        ['rebar-weight', 'Rebar total weight'],
        ['plate-weight', 'Steel plate weight'],
        ['rebar-area', 'Rebar cross-sectional area'],
        ['steel-bar-spacing', 'Required bar spacing'],
        ['steel-axial-stress', 'Axial stress'],
        ['euler-buckling', 'Euler buckling load'],
    ]],
    ['Hydraulics', 'hydraulics', [
        ['flow-rate', 'Flow rate'],
        ['pipe-flow-rate', 'Pipe flow rate'],
        ['pipe-velocity', 'Pipe velocity'],
        ['manning-flow', 'Manning open-channel flow'],
        ['darcy-weisbach', 'Darcy-Weisbach head loss'],
    ]],
    ['Soil Mechanics', 'soil-mechanics', [
        ['moisture-content', 'Moisture content'],
        ['bulk-unit-weight', 'Bulk unit weight'],
        ['dry-unit-weight', 'Dry unit weight'],
        ['void-ratio', 'Void ratio'],
        ['degree-saturation', 'Degree of saturation'],
        ['terzaghi-bearing', 'Terzaghi strip bearing'],
    ]],
    ['Construction Estimates', 'construction-estimates', [
        ['excavation-volume', 'Excavation volume'],
        ['formwork-area', 'Formwork area (beam/col)'],
        ['chb-quantity', 'CHB wall blocks'],
        ['tile-quantity', 'Tile quantity'],
        ['paint-coverage', 'Paint required'],
    ]],
    ['Surveying', 'surveying', [
        ['slope-percent', 'Slope'],
        ['slope-distance', 'Slope distance'],
        ['reduced-level', 'Reduced level'],
        ['height-instrument', 'Height of instrument'],
        ['traverse-latitude', 'Traverse latitude'],
        ['traverse-departure', 'Traverse departure'],
        ['simple-curve-tangent', 'Simple curve tangent'],
        ['simple-curve-length', 'Simple curve length'],
        ['average-end-area', 'Earthwork (end area)'],
        ['prism-earthwork', 'Grid cut/fill volume'],
    ]],
];

async function loadPage(filePath, search = '') {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => errors.push(String(error.message || error)));
    virtualConsole.on('error', (error) => errors.push(String(error)));
    const dom = new JSDOM(fs.readFileSync(filePath, 'utf8'), {
        url: 'file://' + filePath + search,
        resources: 'usable',
        runScripts: 'dangerously',
        virtualConsole,
    });
    await new Promise((resolve) => setTimeout(resolve, 120));
    return { dom, errors };
}

test('civil tools hub renders per-course filter and links to standalone solver pages', async (t) => {
    if (!JSDOM) {
        t.skip('JSDOM unavailable');
        return;
    }

    const hubFile = path.join(process.cwd(), 'civil-tools', 'index.html');
    const { dom, errors } = await loadPage(hubFile);
    const { document } = dom.window;

    try {
        const filterButtons = [...document.querySelectorAll('#civil-course-filter .course-filter-btn')];
        assert.deepEqual(
            filterButtons.map((btn) => btn.textContent.trim()),
            EXPECTED.map(([name]) => name)
        );
        assert.equal(filterButtons[0].classList.contains('is-active'), true, 'first course active by default');
        assert.equal(filterButtons[0].getAttribute('aria-pressed'), 'true');

        EXPECTED.forEach(([courseName, slug, tools], idx) => {
            filterButtons[idx].click();
            const heading = document.querySelector('.civil-group h3');
            assert.equal(heading.textContent.trim(), courseName);

            const links = [...document.querySelectorAll('.solver-card-link')];
            assert.deepEqual(
                links.map((a) => a.querySelector('.civil-name').textContent.trim()),
                tools.map(([, name]) => name)
            );
            assert.deepEqual(
                links.map((a) => a.getAttribute('href')),
                tools.map(([id]) => `solvers/${slug}/${id}.html`)
            );
        });

        assert.deepEqual(errors, []);
    } finally {
        dom.window.close();
    }
});

test('every standalone solver HTML file loads, navigates, computes, validates, and renders extras', async (t) => {
    if (!JSDOM) {
        t.skip('JSDOM unavailable');
        return;
    }

    const totalSolvers = EXPECTED.reduce((sum, [, , tools]) => sum + tools.length, 0);
    let diagramCount = 0;
    let firstChecked = false;

    for (const [courseName, slug, tools] of EXPECTED) {
        for (const [id, toolName] of tools) {
            const solverFile = path.join(process.cwd(), 'civil-tools', 'solvers', slug, `${id}.html`);
            assert.ok(fs.existsSync(solverFile), `missing standalone solver file: ${solverFile}`);

            const { dom, errors } = await loadPage(solverFile);
            const { window } = dom;
            const { document } = window;

            try {
                assert.equal(document.querySelector('h1').textContent.trim(), toolName);
                assert.ok(document.querySelector('.solver-breadcrumb'), 'breadcrumb renders');
                assert.equal(
                    document.querySelectorAll('#solver-switcher option').length,
                    totalSolvers,
                    'quick-jump switcher lists every solver'
                );
                assert.ok(document.querySelector('#solver-pager a'), 'pager renders navigation link');

                const card = document.querySelector('#solver-mount .civil-card');
                assert.ok(card, 'solver card renders');
                assert.equal(card.querySelector('.civil-name').textContent.trim(), toolName);

                const inputs = card.querySelectorAll('.civil-field input');
                const use = card.querySelector('.civil-use');
                const output = document.getElementById('civil-output');
                const copyBtn = document.getElementById('civil-copy');
                const sendBtn = document.getElementById('civil-send');
                const stepsDetails = card.querySelector('.civil-steps');
                const stepsBody = card.querySelector('.civil-steps-body');
                const diagramDetails = card.querySelector('.civil-diagram');
                const errorHint = card.querySelector('.civil-error');

                const resultText = () => card.querySelector('.civil-result').textContent.trim().replace(/^Result: /, '');

                assert.ok(inputs.length > 0, `${toolName} has inputs`);
                assert.equal(use.disabled, false);
                assert.equal(copyBtn.disabled, true);
                assert.equal(sendBtn.disabled, true);
                assert.equal(errorHint.hidden, true);
                assert.equal(stepsDetails.hidden, false);
                assert.ok(stepsBody.textContent.trim().length > 0);

                if (!diagramDetails.hidden) {
                    assert.ok(diagramDetails.querySelector('svg.civil-diagram-svg'));
                    diagramCount += 1;
                }

                use.click();
                assert.equal(output.value, resultText());
                assert.equal(copyBtn.disabled, false);
                assert.equal(sendBtn.disabled, false);

                const beforeVal = resultText();
                inputs[0].value = String(Number(inputs[0].value) + 1);
                inputs[0].dispatchEvent(new window.Event('input', { bubbles: true }));
                const afterVal = resultText();
                assert.notEqual(afterVal, beforeVal, `${toolName} recalculates on input`);

                if (!firstChecked) {
                    assert.equal(beforeVal, '0.45 m³');
                    assert.equal(afterVal, '0.6 m³');
                    firstChecked = true;
                }

                use.click();
                assert.equal(output.value, afterVal);

                // Validation check on Surveying slope-percent
                if (slug === 'surveying' && id === 'slope-percent') {
                    inputs[1].value = '0';
                    inputs[1].dispatchEvent(new window.Event('input', { bubbles: true }));
                    assert.equal(use.disabled, true);
                    assert.equal(errorHint.hidden, false);
                    assert.match(errorHint.textContent, /Run \(m\) cannot be 0/);
                    assert.equal(inputs[1].getAttribute('aria-invalid'), 'true');
                    assert.equal(stepsDetails.hidden, true);
                    assert.equal(diagramDetails.hidden, true);
                }

                assert.deepEqual(errors, [], `console/JSDOM errors on ${courseName}/${id}`);
            } finally {
                dom.window.close();
            }
        }
    }

    assert.ok(diagramCount >= 15, 'key standalone solvers render live SVG diagrams');
});
