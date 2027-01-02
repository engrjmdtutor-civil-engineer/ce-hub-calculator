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
            validate: (v) => {
                if (v.L < 0 || v.W < 0 || v.D < 0 || v.n < 0) return 'Dimensions L, W, D, and count n cannot be negative.';
                return null;
            },
            compute: (v) => v.L * v.W * v.D * v.n,
            steps: (v, r, f) => [
                'V = L × W × D × n',
                `= ${f(v.L)} × ${f(v.W)} × ${f(v.D)} × ${f(v.n)} = ${r} m³`,
            ],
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
            validate: (v) => {
                if (v.b < 0 || v.h < 0 || v.L < 0 || v.n < 0) return 'Dimensions b, h, L, and count n cannot be negative.';
                return null;
            },
            compute: (v) => 2 * (v.b + v.h) * v.L * v.n,
            steps: (v, r, f) => [
                'A = 2(b + h) × L × n',
                `= 2(${f(v.b)} + ${f(v.h)}) × ${f(v.L)} × ${f(v.n)}`,
                `= ${f(2 * (v.b + v.h))} × ${f(v.L * v.n)} = ${r} m²`,
            ],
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
            validate: (v) => {
                if (v.A < 0) return { field: 'A', message: 'Wall area cannot be negative.' };
                if (v.waste < 0) return { field: 'waste', message: 'Waste (%) cannot be negative.' };
                return null;
            },
            compute: (v) => Math.ceil(v.A * 12.5 * (1 + v.waste / 100)),
            steps: (v, r, f) => {
                const raw = v.A * 12.5 * (1 + v.waste / 100);
                return [
                    'N = ceil(A × 12.5 × (1 + waste ÷ 100))',
                    `= ceil(${f(v.A)} × 12.5 × ${f(1 + v.waste / 100)})`,
                    `= ceil(${f(raw)}) = ${r} pcs`,
                ];
            },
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
            validate: (v) => {
                if (v.A < 0) return { field: 'A', message: 'Area cannot be negative.' };
                if (v.tw <= 0) return { field: 'tw', message: 'Tile width must be greater than 0 m.' };
                if (v.tl <= 0) return { field: 'tl', message: 'Tile length must be greater than 0 m.' };
                if (v.waste < 0) return { field: 'waste', message: 'Waste (%) cannot be negative.' };
                return null;
            },
            compute: (v) => {
                const area = v.tw * v.tl;
                if (area <= 0) return NaN;
                return Math.ceil((v.A / area) * (1 + v.waste / 100));
            },
            steps: (v, r, f) => {
                const area = v.tw * v.tl;
                const raw = (v.A / area) * (1 + v.waste / 100);
                return [
                    'N = ceil((A ÷ (tw × tl)) × (1 + waste ÷ 100))',
                    `= ceil((${f(v.A)} ÷ ${f(area)}) × ${f(1 + v.waste / 100)})`,
                    `= ceil(${f(raw)}) = ${r} pcs`,
                ];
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
            validate: (v) => {
                if (v.A < 0) return { field: 'A', message: 'Area cannot be negative.' };
                if (v.coats < 0) return { field: 'coats', message: 'Coats cannot be negative.' };
                if (v.cov <= 0) return { field: 'cov', message: 'Coverage (m²/L) must be greater than 0.' };
                return null;
            },
            compute: (v) => (v.cov <= 0 ? NaN : (v.A * v.coats) / v.cov),
            steps: (v, r, f) => [
                'V = (A × coats) ÷ coverage',
                `= (${f(v.A)} × ${f(v.coats)}) ÷ ${f(v.cov)}`,
                `= ${f(v.A * v.coats)} ÷ ${f(v.cov)} = ${r} L`,
            ],
        },
    ],
});
