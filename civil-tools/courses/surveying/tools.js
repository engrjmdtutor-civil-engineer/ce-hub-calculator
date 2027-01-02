registerCivilCourse({
    name: 'Surveying',
    courses: ['Surveying'],
    tools: [
        {
            id: 'slope-percent',
            name: 'Slope',
            formula: 'S = rise ÷ run × 100',
            unit: '%',
            courses: ['Surveying'],
            fields: [
                { key: 'rise', label: 'Rise (m)', value: 1 },
                { key: 'run', label: 'Run (m)', value: 20 },
            ],
            validate: (v) => (v.run === 0 ? { field: 'run', message: 'Run (m) cannot be 0.' } : null),
            compute: (v) => (v.rise / v.run) * 100,
            steps: (v, r, f) => [
                'S = (rise ÷ run) × 100',
                `= (${f(v.rise)} ÷ ${f(v.run)}) × 100`,
                `= ${f(v.rise / v.run)} × 100 = ${r} %`,
            ],
        },
        {
            id: 'slope-distance',
            name: 'Slope distance',
            formula: 'Ds = √(rise² + run²)',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'rise', label: 'Rise (m)', value: 3 },
                { key: 'run', label: 'Run (m)', value: 4 },
            ],
            compute: (v) => Math.hypot(v.rise, v.run),
            steps: (v, r, f) => [
                'Ds = √(rise² + run²)',
                `= √(${f(v.rise)}² + ${f(v.run)}²)`,
                `= √(${f(v.rise * v.rise + v.run * v.run)}) = ${r} m`,
            ],
        },
        {
            id: 'reduced-level',
            name: 'Reduced level',
            formula: 'RL = BM + BS − FS',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'BM', label: 'BM (m)', value: 100 },
                { key: 'BS', label: 'BS (m)', value: 1.5 },
                { key: 'FS', label: 'FS (m)', value: 2.1 },
            ],
            compute: (v) => v.BM + v.BS - v.FS,
            steps: (v, r, f) => [
                'RL = BM + BS − FS',
                `= ${f(v.BM)} + ${f(v.BS)} − ${f(v.FS)}`,
                `= ${f(v.BM + v.BS)} − ${f(v.FS)} = ${r} m`,
            ],
        },
        {
            id: 'height-instrument',
            name: 'Height of instrument',
            formula: 'HI = BM + BS',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'BM', label: 'BM (m)', value: 100 },
                { key: 'BS', label: 'BS (m)', value: 1.54 },
            ],
            compute: (v) => v.BM + v.BS,
            steps: (v, r, f) => [
                'HI = BM + BS',
                `= ${f(v.BM)} + ${f(v.BS)} = ${r} m`,
            ],
        },
        {
            id: 'traverse-latitude',
            name: 'Traverse latitude',
            formula: 'Lat = D × cos(θ°)',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'D', label: 'Dist (m)', value: 50 },
                { key: 'theta', label: 'Azimuth (°)', value: 30 },
            ],
            validate: (v) => (v.D < 0 ? { field: 'D', message: 'Distance D cannot be negative.' } : null),
            compute: (v) => v.D * Math.cos((v.theta * Math.PI) / 180),
            steps: (v, r, f) => [
                'Lat = D × cos(θ°)',
                `= ${f(v.D)} × cos(${f(v.theta)}°)`,
                `= ${f(v.D)} × ${f(Math.cos((v.theta * Math.PI) / 180))} = ${r} m`,
            ],
        },
        {
            id: 'traverse-departure',
            name: 'Traverse departure',
            formula: 'Dep = D × sin(θ°)',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'D', label: 'Dist (m)', value: 50 },
                { key: 'theta', label: 'Azimuth (°)', value: 30 },
            ],
            validate: (v) => (v.D < 0 ? { field: 'D', message: 'Distance D cannot be negative.' } : null),
            compute: (v) => v.D * Math.sin((v.theta * Math.PI) / 180),
            steps: (v, r, f) => [
                'Dep = D × sin(θ°)',
                `= ${f(v.D)} × sin(${f(v.theta)}°)`,
                `= ${f(v.D)} × ${f(Math.sin((v.theta * Math.PI) / 180))} = ${r} m`,
            ],
        },
        {
            id: 'simple-curve-tangent',
            name: 'Simple curve tangent',
            formula: 'T = R × tan(I ÷ 2)',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'R', label: 'R (m)', value: 200 },
                { key: 'I', label: 'Deflection I (°)', value: 30 },
            ],
            validate: (v) => {
                if (v.R <= 0) return { field: 'R', message: 'Radius R must be greater than 0 m.' };
                if (v.I <= 0 || v.I >= 180) return { field: 'I', message: 'Deflection angle I must be between 0° and 180°.' };
                return null;
            },
            compute: (v) => v.R * Math.tan(((v.I / 2) * Math.PI) / 180),
            steps: (v, r, f) => [
                'T = R × tan(I ÷ 2)',
                `= ${f(v.R)} × tan(${f(v.I / 2)}°)`,
                `= ${f(v.R)} × ${f(Math.tan(((v.I / 2) * Math.PI) / 180))} = ${r} m`,
            ],
        },
        {
            id: 'simple-curve-length',
            name: 'Simple curve length',
            formula: 'Lc = R × I × π ÷ 180',
            unit: 'm',
            courses: ['Surveying'],
            fields: [
                { key: 'R', label: 'R (m)', value: 200 },
                { key: 'I', label: 'Deflection I (°)', value: 30 },
            ],
            validate: (v) => {
                if (v.R <= 0) return { field: 'R', message: 'Radius R must be greater than 0 m.' };
                if (v.I <= 0 || v.I > 360) return { field: 'I', message: 'Deflection angle I must be between 0° and 360°.' };
                return null;
            },
            compute: (v) => (v.R * v.I * Math.PI) / 180,
            steps: (v, r, f) => [
                'Lc = R × I × π ÷ 180',
                `= ${f(v.R)} × ${f(v.I)} × π ÷ 180`,
                `= ${r} m`,
            ],
        },
        {
            id: 'average-end-area',
            name: 'Earthwork (end area)',
            formula: 'V = (A1 + A2) ÷ 2 × L',
            unit: 'm³',
            courses: ['Surveying'],
            fields: [
                { key: 'A1', label: 'A1 (m²)', value: 24 },
                { key: 'A2', label: 'A2 (m²)', value: 36 },
                { key: 'L', label: 'L (m)', value: 20 },
            ],
            validate: (v) => {
                if (v.A1 < 0 || v.A2 < 0) return 'Cross-sectional areas A1 and A2 cannot be negative.';
                if (v.L < 0) return { field: 'L', message: 'Station interval L cannot be negative.' };
                return null;
            },
            compute: (v) => ((v.A1 + v.A2) / 2) * v.L,
            steps: (v, r, f) => [
                'V = ((A1 + A2) ÷ 2) × L',
                `= ((${f(v.A1)} + ${f(v.A2)}) ÷ 2) × ${f(v.L)}`,
                `= ${f((v.A1 + v.A2) / 2)} × ${f(v.L)} = ${r} m³`,
            ],
        },
        {
            id: 'prism-earthwork',
            name: 'Grid cut/fill volume',
            formula: 'V = (L × W) × (h1+h2+h3+h4) ÷ 4',
            unit: 'm³',
            courses: ['Surveying'],
            fields: [
                { key: 'L', label: 'L (m)', value: 10 },
                { key: 'W', label: 'W (m)', value: 10 },
                { key: 'h1', label: 'h1 (m)', value: 0.4 },
                { key: 'h2', label: 'h2 (m)', value: 0.6 },
                { key: 'h3', label: 'h3 (m)', value: 0.5 },
                { key: 'h4', label: 'h4 (m)', value: 0.7 },
            ],
            validate: (v) => {
                if (v.L < 0) return { field: 'L', message: 'Grid length L cannot be negative.' };
                if (v.W < 0) return { field: 'W', message: 'Grid width W cannot be negative.' };
                return null;
            },
            compute: (v) => (v.L * v.W * (v.h1 + v.h2 + v.h3 + v.h4)) / 4,
            steps: (v, r, f) => {
                const hSum = v.h1 + v.h2 + v.h3 + v.h4;
                return [
                    'V = (L × W) × (h1 + h2 + h3 + h4) ÷ 4',
                    `= (${f(v.L)} × ${f(v.W)}) × (${f(v.h1)} + ${f(v.h2)} + ${f(v.h3)} + ${f(v.h4)}) ÷ 4`,
                    `= ${f(v.L * v.W)} × ${f(hSum / 4)} = ${r} m³`,
                ];
            },
        },
    ],
});
