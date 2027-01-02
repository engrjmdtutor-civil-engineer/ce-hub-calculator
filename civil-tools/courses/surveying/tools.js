registerCivilCourse({
    name: 'Surveying',
    courses: ['Surveying'],
    tools: [
        {
            id: 'slope-percent',
            name: 'Slope',
            formula: 'S = rise ÷ run × 100',
            unit: '%',
            courses: ['Surveying'],
            fields: [
                { key: 'rise', label: 'Rise (m)', value: 1 },
                { key: 'run', label: 'Run (m)', value: 20 },
            ],
            compute: (v) => (v.rise / v.run) * 100,
        },
        {
            id: 'reduced-level',
            name: 'Reduced level',
            formula: 'RL = BM + BS − FS',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'BM', label: 'BM (m)', value: 100 },
                { key: 'BS', label: 'BS (m)', value: 1.5 },
                { key: 'FS', label: 'FS (m)', value: 2.1 },
            ],
            compute: (v) => v.BM + v.BS - v.FS,
        },
    ],
});
