registerCivilCourse({
    name: 'Steel',
    courses: ['Steel'],
    tools: [
        {
            id: 'rebar-unit-weight',
            name: 'Rebar weight per metre',
            formula: 'w = d² ÷ 162',
            unit: 'kg/m',
            courses: ['Steel'],
            fields: [{ key: 'd', label: 'd (mm)', value: 16 }],
            compute: (v) => (v.d * v.d) / 162,
        },
        {
            id: 'rebar-weight',
            name: 'Rebar total weight',
            formula: 'W = d² ÷ 162 × L × n',
            unit: 'kg',
            courses: ['Steel', 'Construction Estimates'],
            fields: [
                { key: 'd', label: 'd (mm)', value: 16 },
                { key: 'L', label: 'L (m)', value: 6 },
                { key: 'n', label: 'n', value: 10 },
            ],
            compute: (v) => ((v.d * v.d) / 162) * v.L * v.n,
        },
        {
            id: 'plate-weight',
            name: 'Steel plate weight',
            formula: 'W = L × W × t × 7850',
            unit: 'kg',
            courses: ['Steel', 'Construction Estimates'],
            fields: [
                { key: 'L', label: 'L (m)', value: 1 },
                { key: 'W', label: 'W (m)', value: 1 },
                { key: 't', label: 't (m)', value: 0.01 },
            ],
            compute: (v) => v.L * v.W * v.t * 7850,
        },
    ],
});
