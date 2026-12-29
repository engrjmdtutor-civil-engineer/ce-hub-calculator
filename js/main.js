document.querySelectorAll('.btn, .dpad-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleButton(btn.dataset.action, btn.dataset.value));
});

const keyMap = {
    '+': 'add', '-': 'sub', '*': 'mul', '/': 'div',
    Enter: 'equals', '=': 'equals', Escape: 'ac', Backspace: 'del',
    '(': 'lparen', ')': 'rparen', '^': 'power',
};

document.addEventListener('keydown', (e) => {
    const { key } = e;
    if (e.ctrlKey || e.metaKey) {
        if (key === 'z' && !e.shiftKey) { e.preventDefault(); undoExpression(); return; }
        if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redoExpression(); return; }
    }
    if ((key >= '0' && key <= '9') || key === '.') return handleButton(undefined, key);
    if (key === '[' || key === ']' || key === ',') return insertText(key);
    if (key === 'ArrowUp') { handleButton('replay-up'); return; }
    if (key === 'ArrowDown') { handleButton('replay-down'); return; }
    if (key === 'ArrowLeft') { handleButton('replay-left'); return; }
    if (key === 'ArrowRight') { handleButton('replay-right'); return; }
    if (key in keyMap) {
        if (key === '/' || key === 'Enter' || key === '=') e.preventDefault();
        handleButton(keyMap[key]);
    }
});

loadWorkState();
updateIndicators();
updateDisplay();
