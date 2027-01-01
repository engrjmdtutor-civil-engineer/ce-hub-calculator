// BASE-N mode: convert the active number to another base.

function convertBase(base) {
    const value = getActiveNumericTarget();
    if (!Number.isFinite(value)) return;
    const text = Math.trunc(value).toString(base).toUpperCase();
    state.expression = text;
    state.lastResultText = text;
    state.answer = value;
    state.answerText = null;
    state.justEvaluated = true;
    state.cursor = text.length;
    updateDisplay(`${formatResult(value)}\n= ${text}`);
    showSetting(`Base ${base}`);
}
