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
            compute: (v) => (v.V <= 0 ? NaN : v.W / v.V),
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
            compute: (v) => {
                const denom = 1 + v.w / 100;
                return denom <= 0 ? NaN : v.gamma / denom;
            },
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
            compute: (v) => (v.gd <= 0 ? NaN : (v.Gs * 9.81) / v.gd - 1),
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
            compute: (v) => (v.e <= 0 ? NaN : (v.w * v.Gs) / v.e),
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
            compute: (v) => v.c * v.Nc + v.gamma * v.Df * v.Nq + 0.5 * v.gamma * v.B * v.Ng,
        },
    ],
});
