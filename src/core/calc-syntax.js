// ========== CE HUB - SHARED SYNTAX CONVERTER ==========
// One place for the calculator's own keypad rules: fractions (1⁄2, mixed 3⁄1⁄2),
// roots (√, ∛), degrees-minutes-seconds (12°34′56″), and the key symbols
// (× ÷ − ² ³ π Ans M). parser.js and display.js use it for the built-in
// evaluator and KaTeX; math-engine.js uses it for math.js. Change a rule here
// once and every target follows.
//
// Targets:
//   'eval'   -> text for the built-in parser in parser.js   (sqrt(9), (1/2), ...)
//   'mathjs' -> text for math.js                            (same shape, own memory name)
//   'latex'  -> text for KaTeX                              (\sqrt{9}, \frac{1}{2}, ...)

(function (global) {
    'use strict';

    var ROOT_NAMES = {
        eval: { '√': 'sqrt', '∛': 'cbrt' },
        mathjs: { '√': 'sqrt', '∛': 'cbrt' },
        latex: { '√': '\\sqrt', '∛': '\\sqrt[3]' },
    };

    function normalizeTarget(target) {
        return target === 'mathjs' || target === 'latex' ? target : 'eval';
    }

    function balanceParens(text) {
        var open = 0;
        var close = 0;
        for (var i = 0; i < text.length; i++) {
            if (text[i] === '(') open++;
            else if (text[i] === ')') close++;
        }
        return open > close ? text + ')'.repeat(open - close) : text;
    }

    // √(...), √2 and ∛(...) become a named call or a radical sign.
    function convertRoots(text, target) {
        var names = ROOT_NAMES[target];
        var out = '';

        for (var i = 0; i < text.length; i++) {
            var ch = text[i];
            var isRoot = ch === '√' || ch === '∛';

            if (isRoot && text[i + 1] === '(') {
                var depth = 0;
                var j = i + 1;
                for (; j < text.length; j++) {
                    if (text[j] === '(') depth++;
                    else if (text[j] === ')') { depth--; if (depth === 0) break; }
                }

                var inner = convertRoots(text.slice(i + 2, j), target);
                out += target === 'latex'
                    ? names[ch] + '{' + inner + '}'
                    : names[ch] + '(' + inner + ')';
                i = j;
            } else if (isRoot) {
                var operand = text.slice(i + 1).match(/^(\d+(?:\.\d*)?|\.\d+|[A-Za-z]+|π)/);
                if (operand) {
                    var bareInner = convertRoots(operand[1], target);
                    out += target === 'latex'
                        ? names[ch] + '{' + bareInner + '}'
                        : names[ch] + '(' + bareInner + ')';
                    i += operand[1].length;
                } else {
                    out += ch;
                }
            } else {
                out += ch;
            }
        }

        return out;
    }

    // Postfix percent: 25% becomes (25/100), with the percent bound to the
    // value just before it so 750/1250% is 750/(1250/100).
    function convertPercent(text, target) {
        var out = '';
        for (var i = 0; i < text.length; i++) {
            var ch = text[i];
            if (ch !== '%') { out += ch; continue; }
            var trimmed = out.replace(/\s+$/, '');
            var atomStart = -1;
            if (trimmed.slice(-1) === ')') {
                var depth = 0;
                var j = trimmed.length - 1;
                for (; j >= 0; j--) {
                    if (trimmed[j] === ')') depth++;
                    else if (trimmed[j] === '(') { depth--; if (depth === 0) break; }
                }
                if (j >= 0) {
                    atomStart = j;
                    while (atomStart > 0 && /[A-Za-z√∛]/.test(trimmed[atomStart - 1])) atomStart--;
                }
            } else {
                var match = trimmed.match(/((?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z0-9_]*|π|PreAns|Ans)$/);
                if (match) atomStart = trimmed.length - match[0].length;
            }
            if (atomStart < 0) { out += ch; continue; }
            var atom = trimmed.slice(atomStart);
            var prefix = trimmed.slice(0, atomStart);
            out = prefix + (target === 'latex'
                ? '\\frac{' + atom + '}{100}'
                : '(' + atom + '/100)');
        }
        return out;
    }

    function convert(source, target, options) {
        var mode = normalizeTarget(target);
        var opts = options || {};
        var memoryName = opts.memoryName || 'mem';
        var s = String(source == null ? '' : source);

        // A half-typed expression is closed for display and for math.js; the
        // built-in parser keeps its own error for an open bracket.
        if (opts.balance) s = balanceParens(s);

        // postfix percent
        s = convertPercent(s, mode);

        // degrees, minutes, seconds
        s = s.replace(
            /(\d+(?:\.\d+)?)°(?:(\d+(?:\.\d+)?)′)?(?:(\d+(?:\.\d+)?)″)?/g,
            function (match, deg, min, sec) {
                if (mode === 'latex') {
                    var out = deg + '^\\circ ';
                    if (min !== undefined) out += min + "'";
                    if (sec !== undefined) out += sec + "''";
                    return out;
                }
                return '(' + deg + '+' + (min || 0) + '/60+' + (sec || 0) + '/3600)';
            }
        );

        // roots
        s = convertRoots(s, mode);

        // fractions: mixed 3⁄1⁄2 and plain 1⁄2
        s = s.replace(
            /(\d+(?:\.\d+)?)\u2044(\d+(?:\.\d+)?)\u2044(\d+(?:\.\d+)?)/g,
            function (match, whole, num, den) {
                return mode === 'latex'
                    ? whole + '\\frac{' + num + '}{' + den + '}'
                    : '(' + whole + '+' + num + '/' + den + ')';
            }
        );

        s = s.replace(
            /(\d+(?:\.\d+)?)\u2044(\d+(?:\.\d+)?)/g,
            function (match, num, den) {
                return mode === 'latex'
                    ? '\\frac{' + num + '}{' + den + '}'
                    : '(' + num + '/' + den + ')';
            }
        );

        // LaTeX only: real function names, real powers
        if (mode === 'latex') {
            s = s.replace(/(asinh|acosh|atanh|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|ln|log|abs|mod)\(/g, function (match, name) {
                var inverse = {
                    asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}',
                    asinh: '\\sinh^{-1}', acosh: '\\cosh^{-1}', atanh: '\\tanh^{-1}',
                }[name];
                if (inverse) return inverse + '(';
                if (name === 'abs') return '\\mathrm{abs}(';
                if (name === 'mod') return '\\mathrm{mod}(';
                return '\\' + name + '(';
            });

            s = s.replace(/\^\(([^()]*)\)/g, '^{$1}');
        }

        // symbols shared by the three targets
        s = s
            .replace(/×/g, mode === 'latex' ? '\\times ' : '*')
            .replace(/÷/g, mode === 'latex' ? '\\div ' : '/')
            .replace(/−/g, '-')
            .replace(/²/g, mode === 'latex' ? '^{2}' : '^2')
            .replace(/³/g, mode === 'latex' ? '^{3}' : '^3')
            .replace(/π/g, mode === 'latex' ? '\\pi ' : 'pi')
            .replace(/√/g, mode === 'latex' ? '\\sqrt' : 'sqrt')
            .replace(/∛/g, mode === 'latex' ? '\\sqrt[3]' : 'cbrt')
            .replace(/PreAns/g, '\u0002')
            .replace(/Ans/g, mode === 'latex' ? '\\mathrm{Ans}' : 'ans')
            .replace(/\u0002/g, mode === 'latex' ? '\\mathrm{PreAns}' : 'preans');

        // math.js spells a few names differently. Order matters: log goes first
        // so the new "log(" from ln is not turned into log10 again.
        if (mode === 'mathjs') {
            s = s.replace(/log\(/g, 'log10(');
            s = s.replace(/ln\(/g, 'log(');
            s = s.replace(/(^|[^A-Za-z0-9_])P\(/g, '$1permutations(');
            s = s.replace(/(^|[^A-Za-z0-9_])C\(/g, '$1combinations(');
        }

        // M is the memory. The display keeps the letter, the parsers use a name.
        // Keep the M in Max( and Min(; every other M is the memory variable.
        if (mode !== 'latex' && memoryName !== 'M') s = s.replace(/M(?!ax\b|in\b)/g, memoryName);

        // math.js reads "pi2" or "A2" as one unknown name, so split a name from a digit.
        if (mode === 'mathjs') s = s.replace(/(preans|pi|ans|mem|[A-FXY])(?=\d)/g, '$1*');

        // LaTeX only: leftover marks, small powers of ten, brackets and the caret bar
        if (mode === 'latex') {
            s = s
                .replace(/°/g, '^\\circ ')
                .replace(/′/g, "'")
                .replace(/″/g, "''")
                .replace(/(\d)e([+-]?\d+)\b/g, '$1\\times 10^{$2}');

            s = s.replace(/d\/dx/g, '\\frac{d}{dx}').replace(/∫/g, '\\int ');

            s = s.replace(/\(/g, '\\left(').replace(/\)/g, '\\right)');
            s = s.replace(/\u0001/g, '\\color{#1e7a4a}{|}');
        }

        return s;
    }

    var api = {
        convert: convert,
        balanceParens: balanceParens,
    };

    global.CalcSyntax = api;
})(typeof window !== 'undefined' ? window : this);
