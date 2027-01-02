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
            validate: (v) => (v.A < 0 ? { field: 'A', message: 'Flow area A cannot be negative.' } : null),
            compute: (v) => v.A * v.V,
            steps: (v, r, f) => [
                'Q = A × V',
                `= ${f(v.A)} × ${f(v.V)} = ${r} m³/s`,
            ],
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
            validate: (v) => (v.D <= 0 ? { field: 'D', message: 'Pipe diameter D must be greater than 0 m.' } : null),
            compute: (v) => (Math.PI * v.D * v.D * v.V) / 4,
            steps: (v, r, f) => [
                'Q = (π × D² ÷ 4) × V',
                `= (π × ${f(v.D)}² ÷ 4) × ${f(v.V)}`,
                `= ${f((Math.PI * v.D * v.D) / 4)} × ${f(v.V)} = ${r} m³/s`,
            ],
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
            validate: (v) => (v.D <= 0 ? { field: 'D', message: 'Pipe diameter D must be greater than 0 m.' } : null),
            compute: (v) => (4 * v.Q) / (Math.PI * v.D * v.D),
            steps: (v, r, f) => [
                'V = 4Q ÷ (π × D²)',
                `= (4 × ${f(v.Q)}) ÷ (π × ${f(v.D)}²)`,
                `= ${f(4 * v.Q)} ÷ ${f(Math.PI * v.D * v.D)} = ${r} m/s`,
            ],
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
            validate: (v) => {
                if (v.n <= 0) return { field: 'n', message: 'Roughness coefficient n must be greater than 0.' };
                if (v.A < 0) return { field: 'A', message: 'Area A cannot be negative.' };
                if (v.R < 0) return { field: 'R', message: 'Hydraulic radius R cannot be negative.' };
                if (v.S < 0) return { field: 'S', message: 'Slope S cannot be negative.' };
                return null;
            },
            compute: (v) => {
                if (v.n <= 0 || v.R < 0 || v.S < 0) return NaN;
                return (1 / v.n) * v.A * Math.pow(v.R, 2 / 3) * Math.sqrt(v.S);
            },
            steps: (v, r, f) => [
                'Q = (1 ÷ n) × A × R^(2/3) × S^(1/2)',
                `= (1 ÷ ${f(v.n)}) × ${f(v.A)} × ${f(Math.pow(v.R, 2 / 3))} × ${f(Math.sqrt(v.S))}`,
                `= ${r} m³/s`,
            ],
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
            validate: (v) => {
                if (v.f < 0) return { field: 'f', message: 'Friction factor f cannot be negative.' };
                if (v.L < 0) return { field: 'L', message: 'Pipe length L cannot be negative.' };
                if (v.D <= 0) return { field: 'D', message: 'Pipe diameter D must be greater than 0 m.' };
                return null;
            },
            compute: (v) => {
                if (v.D <= 0) return NaN;
                return v.f * (v.L / v.D) * ((v.V * v.V) / (2 * 9.81));
            },
            steps: (v, r, f) => [
                'hf = f × (L ÷ D) × (V² ÷ 2g)',
                `= ${f(v.f)} × (${f(v.L)} ÷ ${f(v.D)}) × (${f(v.V)}² ÷ 19.62)`,
                `= ${f(v.f * (v.L / v.D))} × ${f((v.V * v.V) / (2 * 9.81))} = ${r} m`,
            ],
        },
    ],
});
