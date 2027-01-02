registerCivilCourse({
    name: 'Concrete',
    courses: ['Concrete'],
    tools: [
        {
            id: 'rect-volume',
            name: 'Rectangular volume',
            formula: 'V = L × W × H',
            unit: 'm³',
            courses: ['Concrete'],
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
            courses: ['Concrete'],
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
        {
            id: 'slab-volume',
            name: 'Slab concrete volume',
            formula: 'V = L × W × t',
            unit: 'm³',
            courses: ['Concrete'],
            fields: [
                { key: 'L', label: 'L (m)', value: 6 },
                { key: 'W', label: 'W (m)', value: 4 },
                { key: 't', label: 't (m)', value: 0.12 },
            ],
            compute: (v) => v.L * v.W * v.t,
        },
        {
            id: 'beam-volume',
            name: 'Beam concrete volume',
            formula: 'V = b × h × L × n',
            unit: 'm³',
            courses: ['Concrete'],
            fields: [
                { key: 'b', label: 'b (m)', value: 0.3 },
                { key: 'h', label: 'h (m)', value: 0.5 },
                { key: 'L', label: 'L (m)', value: 5 },
                { key: 'n', label: 'n', value: 4 },
            ],
            compute: (v) => v.b * v.h * v.L * v.n,
        },
        {
            id: 'dry-concrete-volume',
            name: 'Dry concrete volume',
            formula: 'Vd = Vwet × 1.54',
            unit: 'm³',
            courses: ['Concrete'],
            fields: [{ key: 'Vwet', label: 'Vwet (m³)', value: 2.88 }],
            compute: (v) => v.Vwet * 1.54,
        },
        {
            id: 'cement-bags-mix',
            name: 'Cement bags (mix ratio)',
            formula: 'N = 1.54·V·(c/(c+s+g)) ÷ 0.035',
            unit: 'bags',
            courses: ['Concrete'],
            fields: [
                { key: 'V', label: 'Vwet (m³)', value: 1 },
                { key: 'c', label: 'Cement', value: 1 },
                { key: 's', label: 'Sand', value: 2 },
                { key: 'g', label: 'Gravel', value: 4 },
            ],
            compute: (v) => {
                const sum = v.c + v.s + v.g;
                if (sum <= 0 || v.c < 0 || v.s < 0 || v.g < 0 || v.V < 0) return NaN;
                return (v.V * 1.54 * (v.c / sum)) / 0.035;
            },
        },
    ],
});
