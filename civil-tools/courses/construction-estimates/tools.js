registerCivilCourse({
    name: 'Construction Estimates',
    courses: ['Construction Estimates'],
    tools: [
        {
            id: 'excavation-volume',
            name: 'Excavation volume',
            formula: 'V = L × W × D × n',
            unit: 'm³',
            courses: ['Construction Estimates'],
            fields: [
                { key: 'L', label: 'L (m)', value: 2 },
                { key: 'W', label: 'W (m)', value: 2 },
                { key: 'D', label: 'D (m)', value: 1.5 },
                { key: 'n', label: 'n', value: 6 },
            ],
            compute: (v) => v.L * v.W * v.D * v.n,
        },
        {
            id: 'formwork-area',
            name: 'Formwork area (beam/col)',
            formula: 'A = 2(b + h) × L × n',
            unit: 'm²',
            courses: ['Construction Estimates'],
            fields: [
                { key: 'b', label: 'b (m)', value: 0.4 },
                { key: 'h', label: 'h (m)', value: 0.4 },
                { key: 'L', label: 'L (m)', value: 3 },
                { key: 'n', label: 'n', value: 8 },
            ],
            compute: (v) => 2 * (v.b + v.h) * v.L * v.n,
        },
        {
            id: 'chb-quantity',
            name: 'CHB wall blocks',
            formula: 'N = A × 12.5 × (1 + waste%)',
            unit: 'pcs',
            courses: ['Construction Estimates'],
            fields: [
                { key: 'A', label: 'Area (m²)', value: 24 },
                { key: 'waste', label: 'Waste (%)', value: 5 },
            ],
            compute: (v) => Math.ceil(v.A * 12.5 * (1 + v.waste / 100)),
        },
        {
            id: 'tile-quantity',
            name: 'Tile quantity',
            formula: 'N = ceil(A ÷ (tw×tl) × (1 + waste%))',
            unit: 'pcs',
            courses: ['Construction Estimates'],
            fields: [
                { key: 'A', label: 'Area (m²)', value: 20 },
                { key: 'tw', label: 'Tile W (m)', value: 0.6 },
                { key: 'tl', label: 'Tile L (m)', value: 0.6 },
                { key: 'waste', label: 'Waste (%)', value: 10 },
            ],
            compute: (v) => {
                const area = v.tw * v.tl;
                if (area <= 0) return NaN;
                return Math.ceil((v.A / area) * (1 + v.waste / 100));
            },
        },
        {
            id: 'paint-coverage',
            name: 'Paint required',
            formula: 'V = (A × coats) ÷ coverage',
            unit: 'L',
            courses: ['Construction Estimates'],
            fields: [
                { key: 'A', label: 'Area (m²)', value: 80 },
                { key: 'coats', label: 'Coats', value: 2 },
                { key: 'cov', label: 'm²/L', value: 10 },
            ],
            compute: (v) => (v.cov <= 0 ? NaN : (v.A * v.coats) / v.cov),
        },
    ],
});
