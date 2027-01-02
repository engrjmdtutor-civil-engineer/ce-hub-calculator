// TABLE mode: result table display.

function renderTableResult(expression, grid) {
    const columns = Array.isArray(grid) && grid.length ? grid[0] : ['X', 'f(X)'];
    const rows = (Array.isArray(grid) ? grid.slice(1) : []).map((row, i) => ({
        number: i + 1,
        cells: Array.from({ length: columns.length }, (_, c) => ({
            text: String(Array.isArray(row) && row[c] !== undefined ? row[c] ?? '' : ''),
        })),
    }));
    renderDataScreen({
        columns,
        rows,
        rowNumbers: false,
        tabs: [],
        title: 'Table',
        prompt: `<span class="data-prompt-expr">${escapeDisplayText('f(x) = ' + expression)}</span>`,
    });
}
