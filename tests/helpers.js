// Shared test setup. Loads the browser scripts in Node so the same code that
// runs in the page can be tested in CI without a browser.
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function createShimContext() {
    const storage = {};
    const ctx = {
        console,
        setTimeout: () => 0,
        clearTimeout: () => {},
        process,
        Math,
        Number,
        String,
        Array,
        Object,
        RegExp,
        JSON,
        isNaN,
        isFinite,
        parseInt,
        parseFloat,
        Error,
    };

    ctx.localStorage = {
        getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
        setItem: (k, v) => { storage[k] = String(v); },
        removeItem: (k) => { delete storage[k]; },
    };
    const makeElement = () => ({
        textContent: '',
        innerHTML: '',
        className: '',
        classList: { toggle() {}, add() {}, remove() {} },
        addEventListener() {},
        dataset: {},
    });
    const elements = new Map();
    ctx.document = {
        documentElement: { setAttribute() {}, getAttribute() { return 'midnight'; } },
        getElementById: (id) => {
            if (!elements.has(id)) elements.set(id, makeElement());
            return elements.get(id);
        },
        querySelectorAll: () => [],
        addEventListener: () => {},
        createElement: () => ({ async: false, onload: null, onerror: null, src: '', appendChild() {}, head: { appendChild() {} } }),
    };
    ctx.navigator = {};
    vm.createContext(ctx);
    ctx.window = ctx;
    ctx.globalThis = ctx;

    // math.js is loaded in the main realm and reused by math-engine.js there;
    // the sandbox only needs it for MathEngine.needsMathJs, so a reference is enough.
    ctx.math = require(path.join(root, 'assets/mathjs/math.min.js'));

    // calc-syntax.js (sets ctx.CalcSyntax)
    vm.runInContext(fs.readFileSync(path.join(root, 'src/core/calc-syntax.js'), 'utf8'), ctx, { filename: 'src/core/calc-syntax.js' });

    // math-engine.js (sets ctx.MathEngine)
    vm.runInContext(fs.readFileSync(path.join(root, 'src/core/math-engine.js'), 'utf8'), ctx, { filename: 'src/core/math-engine.js' });

    // Calculator modules (built-in parser and state).
    const scriptFiles = [
        'src/data/mode-config.js', 'src/data/units.js', 'src/data/constants.js',
        'src/core/state.js', 'src/ui/display.js',
        'src/core/math-utils.js', 'src/core/parser.js', 'src/core/evaluators.js',
        'src/ui/history.js', 'src/core/persistence.js', 'src/ui/menus.js',
        'src/modes/comp.js', 'src/modes/stat.js', 'src/modes/base-n.js',
        'src/modes/advanced-shared.js', 'src/modes/grid-editor.js', 'src/modes/table.js',
        'src/modes/eqn.js', 'src/modes/matx.js', 'src/modes/vctr.js', 'src/modes/dist.js',
        'src/modes/mode-menu.js', 'src/ui/actions.js', 'src/main.js',
    ];
    for (const file of scriptFiles) {
        vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
    }

    vm.runInContext(
        'globalThis.__calc = { evaluateSafe, evaluateWithAngle, formatResult, tokenize, normalizeExpression, evalWithVariable, state, MathEngine, handleBaseEvaluate, formatBaseResult, handleButton, handleTableEvaluate, openStatDataPrompt, renderStatEditor, statColumns, openStatTypeMenu, isStatPaired, statNumbers, statExpanded, openStatDataEditor, closeStatEditor, openTableEditor, handleTableEditorButton, finishTableEditor, closeTableEditor, renderTableEditor, openModeMenu, openAppsMenu, openSetupMenu, resetWorkState, undoExpression, redoExpression, pushUndo, openEqnMenu, openEqnEditor, solveLinearSystem, polynomialRoots, solveEqnGrid, handleSolve, openGridEditor, handleGridEditorButton, startMatrixEditor, startVectorEditor, openMatrixMenu, openVectorMenu, openDistMenu, openClrMenu, handleMatrixEvaluate, handleVectorEvaluate, evaluateMatrixExpression, evaluateVectorExpression, startDistInput, handleDistInputButton, computeDistribution, rewriteVectorExpression, rewriteMatrixExpression, openRatioMenu, openRatioEditor, solveRatioGrid, scrollPreviousBlock, loadWorkState, saveWorkState, startConversion, openStandardConversionMenu, openCivilConversionMenu, convertUnit, conversionCategories, civilConversionCategories };',
        ctx,
        { filename: 'calc-export.js' }
    );

    return ctx;
}

const ctx = createShimContext();

// Main-realm math.js and MathEngine (used by the existing math-engine tests).
const math = require(path.join(root, 'assets/mathjs/math.min.js'));
const calcSyntaxModule = require(path.join(root, 'src/core/calc-syntax.js'));
const CalcSyntax = calcSyntaxModule.CalcSyntax || calcSyntaxModule;
globalThis.math = math;
globalThis.CalcSyntax = CalcSyntax;
const mathEngineModule = require(path.join(root, 'src/core/math-engine.js'));
// math-engine.js runs with `this` as its module object in Node, so the globals
// it expects (math, CalcSyntax) are set there.
mathEngineModule.math = math;
mathEngineModule.CalcSyntax = CalcSyntax;
const MathEngine = mathEngineModule.MathEngine;

const calc = ctx.__calc;

// Make the built-in parser available to MathEngine.compare() so parity tests can
// check both engines at once, exactly as the browser does.
mathEngineModule.evaluateSafe = calc.evaluateSafe;
mathEngineModule.evaluateWithAngle = calc.evaluateWithAngle;
mathEngineModule.formatResult = calc.formatResult;

module.exports = { MathEngine, math, CalcSyntax, calc, context: ctx };
