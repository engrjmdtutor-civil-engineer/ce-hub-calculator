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
            validate: (v) => (v.d <= 0 ? { field: 'd', message: 'Diameter d must be greater than 0 mm.' } : null),
            compute: (v) => (v.d * v.d) / 162,
            steps: (v, r, f) => [
                'w = d² ÷ 162',
                `= (${f(v.d)})² ÷ 162`,
                `= ${f(v.d * v.d)} ÷ 162 = ${r} kg/m`,
            ],
        },
        {
            id: 'rebar-weight',
            name: 'Rebar total weight',
            formula: 'W = d² ÷ 162 × L × n',
            unit: 'kg',
            courses: ['Steel'],
            fields: [
                { key: 'd', label: 'd (mm)', value: 16 },
                { key: 'L', label: 'L (m)', value: 6 },
                { key: 'n', label: 'n', value: 10 },
            ],
            validate: (v) => {
                if (v.d <= 0) return { field: 'd', message: 'Diameter d must be greater than 0 mm.' };
                if (v.L < 0) return { field: 'L', message: 'Length L cannot be negative.' };
                if (v.n < 0) return { field: 'n', message: 'Bar count n cannot be negative.' };
                return null;
            },
            compute: (v) => ((v.d * v.d) / 162) * v.L * v.n,
            steps: (v, r, f) => [
                'W = (d² ÷ 162) × L × n',
                `= (${f(v.d)}² ÷ 162) × ${f(v.L)} × ${f(v.n)}`,
                `= ${f((v.d * v.d) / 162)} × ${f(v.L * v.n)} = ${r} kg`,
            ],
        },
        {
            id: 'plate-weight',
            name: 'Steel plate weight',
            formula: 'W = L × W × t × 7850',
            unit: 'kg',
            courses: ['Steel'],
            fields: [
                { key: 'L', label: 'L (m)', value: 1 },
                { key: 'W', label: 'W (m)', value: 1 },
                { key: 't', label: 't (m)', value: 0.01 },
            ],
            validate: (v) => {
                if (v.L < 0) return { field: 'L', message: 'Length L cannot be negative.' };
                if (v.W < 0) return { field: 'W', message: 'Width W cannot be negative.' };
                if (v.t < 0) return { field: 't', message: 'Thickness t cannot be negative.' };
                return null;
            },
            compute: (v) => v.L * v.W * v.t * 7850,
            steps: (v, r, f) => [
                'W = L × W × t × 7850',
                `= ${f(v.L)} × ${f(v.W)} × ${f(v.t)} × 7850`,
                `= ${f(v.L * v.W * v.t)} × 7850 = ${r} kg`,
            ],
        },
        {
            id: 'rebar-area',
            name: 'Rebar cross-sectional area',
            formula: 'As = π × d² ÷ 4',
            unit: 'mm²',
            courses: ['Steel'],
            fields: [{ key: 'd', label: 'd (mm)', value: 16 }],
            validate: (v) => (v.d <= 0 ? { field: 'd', message: 'Diameter d must be greater than 0 mm.' } : null),
            compute: (v) => (Math.PI * v.d * v.d) / 4,
            steps: (v, r, f) => [
                'As = π × d² ÷ 4',
                `= π × (${f(v.d)})² ÷ 4`,
                `= ${r} mm²`,
            ],
        },
        {
            id: 'steel-bar-spacing',
            name: 'Required bar spacing',
            formula: 's = (1000 × Ab) ÷ As',
            unit: 'mm',
            courses: ['Steel'],
            fields: [
                { key: 'Ab', label: 'Ab (mm²)', value: 113.1 },
                { key: 'As', label: 'As req (mm²/m)', value: 754 },
            ],
            validate: (v) => {
                if (v.Ab <= 0) return { field: 'Ab', message: 'Bar area Ab must be greater than 0 mm².' };
                if (v.As <= 0) return { field: 'As', message: 'Required steel area As must be greater than 0.' };
                return null;
            },
            compute: (v) => (1000 * v.Ab) / v.As,
            steps: (v, r, f) => [
                's = (1000 × Ab) ÷ As',
                `= (1000 × ${f(v.Ab)}) ÷ ${f(v.As)}`,
                `= ${f(1000 * v.Ab)} ÷ ${f(v.As)} = ${r} mm`,
            ],
        },
        {
            id: 'steel-axial-stress',
            name: 'Axial stress',
            formula: 'σ = P × 1000 ÷ A',
            unit: 'MPa',
            courses: ['Steel'],
            fields: [
                { key: 'P', label: 'P (kN)', value: 250 },
                { key: 'A', label: 'A (mm²)', value: 1600 },
            ],
            validate: (v) => (v.A <= 0 ? { field: 'A', message: 'Area A must be greater than 0 mm².' } : null),
            compute: (v) => (v.P * 1000) / v.A,
            steps: (v, r, f) => [
                'σ = (P × 1000) ÷ A',
                `= (${f(v.P)} × 1000) ÷ ${f(v.A)}`,
                `= ${f(v.P * 1000)} ÷ ${f(v.A)} = ${r} MPa`,
            ],
        },
        {
            id: 'euler-buckling',
            name: 'Euler buckling load',
            formula: 'Pcr = π² × E × I ÷ (K·L)²',
            unit: 'kN',
            courses: ['Steel'],
            fields: [
                { key: 'E', label: 'E (GPa)', value: 200 },
                { key: 'I', label: 'I (×10⁶ mm⁴)', value: 8.5 },
                { key: 'K', label: 'K', value: 1 },
                { key: 'L', label: 'L (m)', value: 4 },
            ],
            validate: (v) => {
                if (v.E <= 0) return { field: 'E', message: 'Modulus E must be greater than 0 GPa.' };
                if (v.I <= 0) return { field: 'I', message: 'Moment of inertia I must be greater than 0.' };
                if (v.K <= 0) return { field: 'K', message: 'Effective length factor K must be greater than 0.' };
                if (v.L <= 0) return { field: 'L', message: 'Unbraced length L must be greater than 0 m.' };
                return null;
            },
            compute: (v) => {
                const kl = v.K * v.L;
                return (Math.PI * Math.PI * v.E * v.I) / (kl * kl);
            },
            steps: (v, r, f) => {
                const kl = v.K * v.L;
                return [
                    'Pcr = π² × E × I ÷ (K·L)²  (GPa·10⁶mm⁴/m² → kN)',
                    `= π² × ${f(v.E)} × ${f(v.I)} ÷ (${f(v.K)} × ${f(v.L)})²`,
                    `= ${f(Math.PI * Math.PI * v.E * v.I)} ÷ ${f(kl * kl)} = ${r} kN`,
                ];
            },
        },
    ],
});
