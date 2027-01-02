// ========== CE HUB - OPTIONAL math.js ENGINE (preliminary) ==========
// Purpose: a second, optional number engine that the parser calls for work its
// own parser cannot do: complex numbers, matrices, units, big numbers. Normal
// arithmetic stays in the built-in parser, so the two engines never fight over
// the same expression.
//
// math.js is NOT loaded when the page opens. ensureMathJs() adds the local
// file assets/mathjs/math.min.js the first time a caller needs it, so the
// calculator keeps its small start-up weight and works offline.
//
// It is a bridge for advanced expressions, not a replacement for the parser.

(function (global) {
    'use strict';

    var MATHJS_PATH = 'assets/mathjs/math.min.js';
    var loadPromise = null;

    function isLoaded() {
        return !!(global.math && typeof global.math.evaluate === 'function');
    }

    // Load the local math.js build once. Safe to call many times.
    function ensureMathJs() {
        if (isLoaded()) return Promise.resolve(global.math);
        if (loadPromise) return loadPromise;

        if (typeof document === 'undefined') {
            loadPromise = Promise.reject(new Error('math.js needs a browser document'));
            return loadPromise;
        }

        loadPromise = new Promise(function (resolve, reject) {
            var script = document.createElement('script');
            script.src = MATHJS_PATH;
            script.async = true;
            script.onload = function () {
                if (isLoaded()) resolve(global.math);
                else reject(new Error('math.js loaded but not available'));
            };
            script.onerror = function () {
                reject(new Error('math.js could not be loaded'));
            };
            document.head.appendChild(script);
        });

        return loadPromise;
    }

    // Turn calculator keypad text into math.js text. The rules live in
    // calc-syntax.js and are shared with the parser, so both cannot drift apart.
    function toMathSyntax(source, options) {
        var opts = options || {};
        return global.CalcSyntax.convert(source, 'mathjs', {
            balance: true,
            memoryName: opts.memoryName || 'mem',
        });
    }

    // math.js always works in radians, so override the trig names for DEG / GRA.
    function angleScope(math, scope, angle) {
        var base = Object.assign({}, scope);

        // The keypad parser keeps atanh to real numbers, so |x| > 1 is NaN in
        // both engines instead of a complex answer.
        base.atanh = function (x) {
            if (typeof x === 'number' && Math.abs(x) > 1) return NaN;
            return math.atanh(x);
        };

        // Canon ROUND( function in the math.js engine.
        base.ROUND = function (value, digits) {
            if (typeof value !== 'number' || !Number.isFinite(value)) return NaN;
            if (digits === undefined) return Number(value.toPrecision(12));
            if (!Number.isInteger(digits) || digits < 0 || digits > 9) return NaN;
            return Number(value.toFixed(digits));
        };

        // Complex helpers used by the CPLX Apps menu and Canon names.
        base.Conj = function (z) { return math.conj(z); };
        base.Conjg = base.Conj;
        base.ReP = function (z) { return math.re(z); };
        base.Real = base.ReP;
        base.ImP = function (z) { return math.im(z); };
        base.Imag = base.ImP;
        base.Abs = function (z) { return math.abs(z); };
        base.arg = function (z) {
            const radians = math.arg(z);
            if (!angle || angle === 'RAD') return radians;
            const degrees = angle === 'GRA' ? 9 / 10 : 1;
            return (radians * 180) / (Math.PI * degrees);
        };
        base.Arg = base.arg;

        if (!angle || angle === 'RAD') return base;

        var degrees = angle === 'GRA' ? 9 / 10 : 1;
        var toRad = function (v) { return (v * degrees * Math.PI) / 180; };
        var fromRad = function (v) { return (v * 180) / (Math.PI * degrees); };

        base.sin = function (x) { return math.sin(toRad(x)); };
        base.cos = function (x) { return math.cos(toRad(x)); };
        base.tan = function (x) { return math.tan(toRad(x)); };
        base.asin = function (x) { return fromRad(math.asin(x)); };
        base.acos = function (x) { return fromRad(math.acos(x)); };
        base.atan = function (x) { return fromRad(math.atan(x)); };
        return base;
    }

    function formatResult(value, math) {
        if (value === null || value === undefined) return '';
        if (typeof value === 'number') return String(Number(value.toPrecision(12)));

        // Complex and matrix values get the same 10-digit budget as the keypad.
        if (math && typeof math.format === 'function') {
            try { return math.format(value, { precision: 10 }); } catch (error) { /* fall through */ }
        }

        if (typeof value.toString === 'function') return value.toString();
        return String(value);
    }

    // A matrix or vector becomes a grid of formatted cells, one cell per entry.
    // Returns null for every other value.
    function matrixGrid(value, math) {
        if (!math || typeof math.isMatrix !== 'function' || !math.isMatrix(value)) return null;

        var data = typeof value.toArray === 'function' ? value.toArray() : value;
        if (!Array.isArray(data)) return null;

        return data.map(function (row) {
            if (Array.isArray(row)) return row.map(function (cell) { return formatResult(cell, math); });
            return [formatResult(row, math)];
        });
    }

    // Expressions only math.js can handle: complex i, matrices, units, big numbers.
    function needsMathJs(source) {
        var text = String(source == null ? '' : source);
        if (/\[[\s\S]*\]/.test(text)) return true;          // matrix or vector
        if (/\d\s*i\b|\bi\b/.test(text)) return true;        // complex unit
        if (/∠/.test(text)) return true;                       // polar complex input
        if (/▶/.test(text)) return true;                       // forced complex format
        if (/\b(sqrt|det|inv|transpose|derivative|simplify|conj|Conj|arg|re|im|ImP|ReP|dot|cross|norm|mean|std|sum|median|variance|min|max)\s*\(/.test(text)) return true;
        return false;
    }

    function evaluate(source, options) {
        var opts = options || {};

        return ensureMathJs().then(function (math) {
            // Polar complex input: 5∠30 becomes 5*(cos(30)+i*sin(30)).
            var prepared = String(source == null ? '' : source).replace(
                /([A-Za-z0-9_.]+)∠([A-Za-z0-9_.]+)/g,
                '($1)*(cos($2)+i*sin($2))'
            );
            // Forced complex output markers are stripped; they only set the display format.
            prepared = prepared.replace(/▶r∠θ/g, '').replace(/▶a\+bi/g, '');
            var expression = toMathSyntax(prepared, opts);
            var scope = angleScope(math, Object.assign({ ans: 0, preans: 0, mem: 0 }, opts.scope), opts.angle);
            var value = math.evaluate(expression, scope);

            return {
                ok: true,
                expression: expression,
                value: value,
                text: formatResult(value, math),
                grid: matrixGrid(value, math),
                engine: 'mathjs',
            };
        });
    }

    // Two answers count as the same when they are close, with a relative
    // tolerance so very large answers such as 170! do not fail on their last
    // digits. Infinity and -Infinity must match exactly.
    function matches(a, b) {
        if (typeof a !== 'number' || typeof b !== 'number') return false;
        // Both refuse the input: that is agreement, not a difference.
        if (Number.isNaN(a) && Number.isNaN(b)) return true;
        if (Number.isNaN(a) || Number.isNaN(b)) return false;
        if (!Number.isFinite(a) || !Number.isFinite(b)) return Object.is(a, b);
        var scale = Math.max(1, Math.abs(a), Math.abs(b));
        return Math.abs(a - b) <= 1e-9 * scale;
    }

    // Side-by-side check for the hybrid plan: built-in parser vs math.js.
    function compare(source, options) {
        var opts = options || {};
        var builtIn = { engine: 'builtin', ok: false, text: '' };

        if (typeof global.evaluateSafe === 'function') {
            try {
                // Check both engines at the same angle unit.
                var value = typeof global.evaluateWithAngle === 'function'
                    ? global.evaluateWithAngle(String(source), opts.angle)
                    : global.evaluateSafe(String(source));
                builtIn.ok = typeof value === 'number' && !Number.isNaN(value);
                builtIn.value = value;
                builtIn.text = builtIn.ok && typeof global.formatResult === 'function'
                    ? global.formatResult(value)
                    : String(value);
            } catch (error) {
                builtIn.error = error.message || 'error';
            }
        }

        return evaluate(source, opts).then(function (mathjs) {
            // Compare with a relative tolerance, so very large answers such as
            // 170! do not fail on their last digits.
            var same = matches(builtIn.value, mathjs.value);
            return { source: String(source), builtIn: builtIn, mathjs: mathjs, same: same };
        }).catch(function (error) {
            return { source: String(source), builtIn: builtIn, mathjs: { ok: false, error: error.message }, same: false };
        });
    }

    // Prefetch math.js during idle time so later complex/matrix work is fast.
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(function () {
            try { ensureMathJs(); } catch (_) {}
        }, { timeout: 2000 });
    }

    global.MathEngine = {
        isLoaded: isLoaded,
        ensureMathJs: ensureMathJs,
        toMathSyntax: toMathSyntax,
        needsMathJs: needsMathJs,
        evaluate: evaluate,
        compare: compare,
        path: MATHJS_PATH,
    };
})(typeof window !== 'undefined' ? window : this);
