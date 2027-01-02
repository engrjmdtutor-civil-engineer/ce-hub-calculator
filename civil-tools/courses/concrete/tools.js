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
            validate: (v) => {
                if (v.L < 0) return { field: 'L', message: 'Length L cannot be negative.' };
                if (v.W < 0) return { field: 'W', message: 'Width W cannot be negative.' };
                if (v.H < 0) return { field: 'H', message: 'Height H cannot be negative.' };
                return null;
            },
            compute: (v) => v.L * v.W * v.H,
            steps: (v, r, f) => [
                'V = L × W × H',
                `= ${f(v.L)} × ${f(v.W)} × ${f(v.H)}`,
                `= ${r} m³`,
            ],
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
            validate: (v) => {
                if (v.D < 0) return { field: 'D', message: 'Diameter D cannot be negative.' };
                if (v.H < 0) return { field: 'H', message: 'Height H cannot be negative.' };
                return null;
            },
            compute: (v) => (Math.PI * v.D * v.D * v.H) / 4,
            steps: (v, r, f) => [
                'V = (π × D² ÷ 4) × H',
                `= (π × ${f(v.D)}² ÷ 4) × ${f(v.H)}`,
                `= ${f((Math.PI * v.D * v.D) / 4)} × ${f(v.H)} = ${r} m³`,
            ],
        },
        {
            id: 'concrete-weight',
            name: 'Concrete weight',
            formula: 'W = V × 24',
            unit: 'kN',
            courses: ['Concrete'],
            fields: [{ key: 'V', label: 'V (m³)', value: 1 }],
            validate: (v) => (v.V < 0 ? { field: 'V', message: 'Volume V cannot be negative.' } : null),
            compute: (v) => v.V * 24,
            steps: (v, r, f) => [
                'W = V × 24 kN/m³',
                `= ${f(v.V)} × 24 = ${r} kN`,
            ],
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
            validate: (v) => {
                if (v.L < 0) return { field: 'L', message: 'Length L cannot be negative.' };
                if (v.W < 0) return { field: 'W', message: 'Width W cannot be negative.' };
                if (v.t < 0) return { field: 't', message: 'Thickness t cannot be negative.' };
                return null;
            },
            compute: (v) => v.L * v.W * v.t,
            steps: (v, r, f) => [
                'V = L × W × t',
                `= ${f(v.L)} × ${f(v.W)} × ${f(v.t)} = ${r} m³`,
            ],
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
            validate: (v) => {
                if (v.b < 0 || v.h < 0 || v.L < 0 || v.n < 0) return 'Dimensions b, h, L, and count n cannot be negative.';
                return null;
            },
            compute: (v) => v.b * v.h * v.L * v.n,
            steps: (v, r, f) => [
                'V = b × h × L × n',
                `= ${f(v.b)} × ${f(v.h)} × ${f(v.L)} × ${f(v.n)} = ${r} m³`,
            ],
        },
        {
            id: 'dry-concrete-volume',
            name: 'Dry concrete volume',
            formula: 'Vd = Vwet × 1.54',
            unit: 'm³',
            courses: ['Concrete'],
            fields: [{ key: 'Vwet', label: 'Vwet (m³)', value: 2.88 }],
            validate: (v) => (v.Vwet < 0 ? { field: 'Vwet', message: 'Wet volume Vwet cannot be negative.' } : null),
            compute: (v) => v.Vwet * 1.54,
            steps: (v, r, f) => [
                'Vd = Vwet × 1.54',
                `= ${f(v.Vwet)} × 1.54 = ${r} m³`,
            ],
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
            validate: (v) => {
                if (v.V < 0) return { field: 'V', message: 'Wet volume Vwet cannot be negative.' };
                if (v.c < 0 || v.s < 0 || v.g < 0) return 'Mix ratio parts cannot be negative.';
                if (v.c + v.s + v.g <= 0) return 'Sum of mix ratio parts (c + s + g) must be greater than 0.';
                return null;
            },
            compute: (v) => {
                const sum = v.c + v.s + v.g;
                if (sum <= 0 || v.c < 0 || v.s < 0 || v.g < 0 || v.V < 0) return NaN;
                return (v.V * 1.54 * (v.c / sum)) / 0.035;
            },
            steps: (v, r, f) => {
                const sum = v.c + v.s + v.g;
                const dry = v.V * 1.54;
                return [
                    'N = 1.54 × V × (c ÷ (c + s + g)) ÷ 0.035',
                    `= ${f(dry)} × (${f(v.c)} ÷ ${f(sum)}) ÷ 0.035`,
                    `= ${f((dry * v.c) / sum)} ÷ 0.035 = ${r} bags`,
                ];
            },
        },
    ],
});
