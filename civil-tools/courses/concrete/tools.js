registerCivilCourse({
    name: 'Concrete',
    courses: ['Concrete'],
    tools: [
        {
            id: 'rect-volume',
            name: 'Rectangular volume',
            formula: 'V = L × W × H',
            unit: 'm³',
            courses: ['Concrete', 'Construction Estimates'],
            fields: [
                { key: 'L', label: 'L (m)', value: 3 },
                { key: 'W', label: 'W (m)', value: 0.3 },
                { key: 'H', label: 'H (m)', value: 0.5 },
            ],
            compute: (v) => v.L * v.W * v.H,
        },
        {
            id: 'cyl-volume',
            name: 'Cylinder volume',
            formula: 'V = π × D² ÷ 4 × H',
            unit: 'm³',
            courses: ['Concrete', 'Construction Estimates'],
            fields: [
                { key: 'D', label: 'D (m)', value: 0.6 },
                { key: 'H', label: 'H (m)', value: 6 },
            ],
            compute: (v) => (Math.PI * v.D * v.D * v.H) / 4,
        },
        {
            id: 'concrete-weight',
            name: 'Concrete weight',
            formula: 'W = V × 24',
            unit: 'kN',
            courses: ['Concrete'],
            fields: [{ key: 'V', label: 'V (m³)', value: 1 }],
            compute: (v) => v.V * 24,
        },
    ],
});
