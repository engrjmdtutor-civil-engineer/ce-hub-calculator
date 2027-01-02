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
            validate: (v) => {
                if (v.Wd <= 0) return { field: 'Wd', message: 'Dry weight Wd must be greater than 0 g.' };
                if (v.Ww < 0) return { field: 'Ww', message: 'Wet weight Ww cannot be negative.' };
                return null;
            },
            compute: (v) => ((v.Ww - v.Wd) / v.Wd) * 100,
            steps: (v, r, f) => [
                'w = ((Ww − Wd) ÷ Wd) × 100',
                `= ((${f(v.Ww)} − ${f(v.Wd)}) ÷ ${f(v.Wd)}) × 100`,
                `= ${f((v.Ww - v.Wd) / v.Wd)} × 100 = ${r} %`,
            ],
        },
        {
            id: 'bulk-unit-weight',
            name: 'Bulk unit weight',
            formula: 'γ = W ÷ V',
            unit: 'kN/m³',
            courses: ['Soil Mechanics'],
            fields: [
                { key: 'W', label: 'W (kN)', value: 18.5 },
                { key: 'V', label: 'V (m³)', value: 1 },
            ],
            validate: (v) => (v.V <= 0 ? { field: 'V', message: 'Volume V must be greater than 0 m³.' } : null),
            compute: (v) => (v.V <= 0 ? NaN : v.W / v.V),
            steps: (v, r, f) => [
                'γ = W ÷ V',
                `= ${f(v.W)} ÷ ${f(v.V)} = ${r} kN/m³`,
            ],
        },
        {
            id: 'dry-unit-weight',
            name: 'Dry unit weight',
            formula: 'γd = γ ÷ (1 + w/100)',
            unit: 'kN/m³',
            courses: ['Soil Mechanics'],
            fields: [
                { key: 'gamma', label: 'γ (kN/m³)', value: 18.5 },
                { key: 'w', label: 'w (%)', value: 18 },
            ],
            validate: (v) => (1 + v.w / 100 <= 0 ? { field: 'w', message: 'Water content w must be greater than -100%.' } : null),
            compute: (v) => {
                const denom = 1 + v.w / 100;
                return denom <= 0 ? NaN : v.gamma / denom;
            },
            steps: (v, r, f) => [
                'γd = γ ÷ (1 + w ÷ 100)',
                `= ${f(v.gamma)} ÷ (1 + ${f(v.w / 100)})`,
                `= ${f(v.gamma)} ÷ ${f(1 + v.w / 100)} = ${r} kN/m³`,
            ],
        },
        {
            id: 'void-ratio',
            name: 'Void ratio',
            formula: 'e = (Gs × 9.81 ÷ γd) − 1',
            unit: 'ratio',
            courses: ['Soil Mechanics'],
            fields: [
                { key: 'Gs', label: 'Gs', value: 2.65 },
                { key: 'gd', label: 'γd (kN/m³)', value: 15.7 },
            ],
            validate: (v) => {
                if (v.gd <= 0) return { field: 'gd', message: 'Dry unit weight γd must be greater than 0.' };
                if (v.Gs <= 0) return { field: 'Gs', message: 'Specific gravity Gs must be greater than 0.' };
                return null;
            },
            compute: (v) => (v.gd <= 0 ? NaN : (v.Gs * 9.81) / v.gd - 1),
            steps: (v, r, f) => [
                'e = (Gs × 9.81 ÷ γd) − 1',
                `= (${f(v.Gs)} × 9.81 ÷ ${f(v.gd)}) − 1`,
                `= ${f((v.Gs * 9.81) / v.gd)} − 1 = ${r} ratio`,
            ],
        },
        {
            id: 'degree-saturation',
            name: 'Degree of saturation',
            formula: 'S = (w × Gs) ÷ e',
            unit: '%',
            courses: ['Soil Mechanics'],
            fields: [
                { key: 'w', label: 'w (%)', value: 18 },
                { key: 'Gs', label: 'Gs', value: 2.65 },
                { key: 'e', label: 'e', value: 0.65 },
            ],
            validate: (v) => (v.e <= 0 ? { field: 'e', message: 'Void ratio e must be greater than 0.' } : null),
            compute: (v) => (v.e <= 0 ? NaN : (v.w * v.Gs) / v.e),
            steps: (v, r, f) => [
                'S = (w × Gs) ÷ e',
                `= (${f(v.w)} × ${f(v.Gs)}) ÷ ${f(v.e)}`,
                `= ${f(v.w * v.Gs)} ÷ ${f(v.e)} = ${r} %`,
            ],
        },
        {
            id: 'terzaghi-bearing',
            name: 'Terzaghi strip bearing',
            formula: 'qu = c·Nc + γ·Df·Nq + 0.5·γ·B·Nγ',
            unit: 'kPa',
            courses: ['Soil Mechanics'],
            fields: [
                { key: 'c', label: 'c (kPa)', value: 15 },
                { key: 'gamma', label: 'γ (kN/m³)', value: 18 },
                { key: 'Df', label: 'Df (m)', value: 1.5 },
                { key: 'B', label: 'B (m)', value: 2 },
                { key: 'Nc', label: 'Nc', value: 25.13 },
                { key: 'Nq', label: 'Nq', value: 12.72 },
                { key: 'Ng', label: 'Nγ', value: 9.7 },
            ],
            validate: (v) => {
                if (v.B <= 0) return { field: 'B', message: 'Footing width B must be greater than 0 m.' };
                if (v.Df < 0) return { field: 'Df', message: 'Embedment depth Df cannot be negative.' };
                return null;
            },
            compute: (v) => v.c * v.Nc + v.gamma * v.Df * v.Nq + 0.5 * v.gamma * v.B * v.Ng,
            steps: (v, r, f) => {
                const t1 = v.c * v.Nc;
                const t2 = v.gamma * v.Df * v.Nq;
                const t3 = 0.5 * v.gamma * v.B * v.Ng;
                return [
                    'qu = c·Nc + γ·Df·Nq + 0.5·γ·B·Nγ',
                    `= ${f(t1)} + ${f(t2)} + ${f(t3)}`,
                    `= ${r} kPa`,
                ];
            },
        },
    ],
});
