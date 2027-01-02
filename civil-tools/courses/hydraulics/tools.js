registerCivilCourse({
    name: 'Hydraulics',
    courses: ['Hydraulics'],
    tools: [
        {
            id: 'flow-rate',
            name: 'Flow rate',
            formula: 'Q = A × V',
            unit: 'm³/s',
            courses: ['Hydraulics'],
            fields: [
                { key: 'A', label: 'A (m²)', value: 0.5 },
                { key: 'V', label: 'V (m/s)', value: 1.2 },
            ],
            compute: (v) => v.A * v.V,
        },
    ],
});
