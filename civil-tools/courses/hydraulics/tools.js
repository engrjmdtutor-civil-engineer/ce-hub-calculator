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
        {
            id: 'pipe-flow-rate',
            name: 'Pipe flow rate',
            formula: 'Q = π × D² ÷ 4 × V',
            unit: 'm³/s',
            courses: ['Hydraulics'],
            fields: [
                { key: 'D', label: 'D (m)', value: 0.3 },
                { key: 'V', label: 'V (m/s)', value: 1.5 },
            ],
            compute: (v) => (Math.PI * v.D * v.D * v.V) / 4,
        },
        {
            id: 'pipe-velocity',
            name: 'Pipe velocity',
            formula: 'V = 4Q ÷ (π × D²)',
            unit: 'm/s',
            courses: ['Hydraulics'],
            fields: [
                { key: 'Q', label: 'Q (m³/s)', value: 0.1 },
                { key: 'D', label: 'D (m)', value: 0.3 },
            ],
            compute: (v) => (4 * v.Q) / (Math.PI * v.D * v.D),
        },
        {
            id: 'manning-flow',
            name: 'Manning open-channel flow',
            formula: 'Q = (1/n) × A × R^(2/3) × S^(1/2)',
            unit: 'm³/s',
            courses: ['Hydraulics'],
            fields: [
                { key: 'n', label: 'n', value: 0.015 },
                { key: 'A', label: 'A (m²)', value: 2 },
                { key: 'R', label: 'R (m)', value: 0.6 },
                { key: 'S', label: 'S (m/m)', value: 0.002 },
            ],
            compute: (v) => {
                if (v.n <= 0 || v.R < 0 || v.S < 0) return NaN;
                return (1 / v.n) * v.A * Math.pow(v.R, 2 / 3) * Math.sqrt(v.S);
            },
        },
        {
            id: 'darcy-weisbach',
            name: 'Darcy-Weisbach head loss',
            formula: 'hf = f × (L/D) × (V²/2g)',
            unit: 'm',
            courses: ['Hydraulics'],
            fields: [
                { key: 'f', label: 'f', value: 0.02 },
                { key: 'L', label: 'L (m)', value: 100 },
                { key: 'D', label: 'D (m)', value: 0.2 },
                { key: 'V', label: 'V (m/s)', value: 1.8 },
            ],
            compute: (v) => {
                if (v.D <= 0) return NaN;
                return v.f * (v.L / v.D) * ((v.V * v.V) / (2 * 9.81));
            },
        },
    ],
});
