// MODE menu: build the mode grid and switch to the selected mode.

function modeDisplayName(name) {
    return modeDisplayNames[name] || name;
}

function modePromptGrid() {
    const cells = modeNames.map((name, i) => ({
        num: String(i + 1),
        label: modeDisplayName(name),
        active: state.mode === name,
    }));
    const rows = [];
    for (let i = 0; i < cells.length; i += 3) rows.push(cells.slice(i, i + 3));
    return rows;
}

function modePromptPages() {
    return ['MODE  1-9 ?'];
}

function openModeMenu() {
    clearPendingInput();
    const titles = modePromptPages();
    state.menu = {
        title: titles[0],
        onDigit: (digit) => {
            if (digit < 1 || digit > modeNames.length) return;
            state.mode = modeNames[digit - 1];
            clearPendingInput();
            saveWorkState();
            updateIndicators();
            if (state.mode === 'STAT') {
                openStatTypeMenu();
            } else if (state.mode === 'EQN') {
                openEqnMenu();
            } else if (state.mode === 'MATX') {
                openMatrixMenu();
            } else if (state.mode === 'VCTR') {
                openVectorMenu();
            } else if (state.mode === 'DIST') {
                openDistMenu();
            } else {
                showSetting(`Mode: ${modeDisplayName(state.mode)}`);
            }
        },
        pages: null,
        digitPages: titles,
        page: 0,
        grid: modePromptGrid(),
    };
    state.shift = false;
    state.alpha = false;
    state.hyp = false;
    updateIndicators();
    renderMenu();
}
