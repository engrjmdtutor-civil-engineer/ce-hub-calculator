registerCivilCourse({
    name: 'Soil Mechanics',
    courses: ['Soil Mechanics'],
    tools: [
        {
            id: 'moisture-content',
            name: 'Moisture content',
            formula: 'w = (Ww − Wd) ÷ Wd × 100',
            unit: '%',
            courses: ['Soil Mechanics'],
            fields: [
                { key: 'Ww', label: 'Ww (g)', value: 150 },
                { key: 'Wd', label: 'Wd (g)', value: 120 },
            ],
            compute: (v) => ((v.Ww - v.Wd) / v.Wd) * 100,
        },
    ],
});
