// Canon F-789SGA metric conversion list: 8 category pages, 36 unit symbols.
// Each unit carries its factor to the category base unit (temp is special).
const conversionCategories = [
    {
        name: 'DIST',
        units: [['in', 0.0254], ['ft', 0.3048], ['yd', 0.9144], ['mile', 1609.344], ['cm', 0.01],
            ['m', 1], ['km', 1000], ['mm', 0.001], ['mil', 0.0000254]],
    },
    {
        name: 'AREA',
        units: [['ft²', 0.09290304], ['yd²', 0.83612736], ['m²', 1], ['mile²', 2589988.110336],
            ['km²', 1000000], ['ha', 10000], ['acre', 4046.8564224]],
    },
    { name: 'TEMP', units: [['°F'], ['°C']] },
    {
        name: 'CAP',
        units: [['gal', 4.54609], ['L', 1], ['B.gal', 3.785411784], ['pint', 0.473176473],
            ['fl.oz', 0.0295735295625]],
    },
    {
        name: 'WT',
        units: [['Tr.oz', 0.0311034768], ['oz', 0.028349523125], ['lb', 0.45359237],
            ['kg', 1], ['g', 0.001]],
    },
    { name: 'ENRG', units: [['J', 1], ['cal.f', 4.1868]] },
    {
        name: 'PRES',
        units: [['atm', 101325], ['kPa', 1000], ['mmHg', 133.322387415], ['cmH2O', 98.0665]],
    },
    { name: 'SPD', units: [['m/s', 1], ['km/h', 1 / 3.6]] },
];

// Dedicated civil engineering unit conversions (base unit factor = SI unit).
// All labels stay <= 8 characters so every LCD menu renders cleanly in 2 columns.
const LBF_TO_N = 4.4482216152605;
const KIP_TO_N = 4448.2216152605;
const FT_TO_M = 0.3048;
const IN_TO_M = 0.0254;
const LB_TO_KG = 0.45359237;
const G0 = 9.80665;

const civilConversionCategories = [
    {
        name: 'PRES/STR',
        units: [
            ['Pa', 1],
            ['kPa', 1e3],
            ['MPa', 1e6],
            ['GPa', 1e9],
            ['bar', 1e5],
            ['atm', 101325],
            ['psi', LBF_TO_N / (IN_TO_M ** 2)],
            ['ksi', KIP_TO_N / (IN_TO_M ** 2)],
            ['psf', LBF_TO_N / (FT_TO_M ** 2)],
            ['kgf/cm²', G0 * 1e4],
            ['N/mm²', 1e6],
            ['kN/m²', 1e3],
            ['mmHg', 133.322387415],
            ['mH2O', G0 * 1e3],
        ],
    },
    {
        name: 'FLOW',
        units: [
            ['m³/s', 1],
            ['m³/min', 1 / 60],
            ['m³/h', 1 / 3600],
            ['L/s', 1e-3],
            ['L/min', 1e-3 / 60],
            ['L/h', 1e-3 / 3600],
            ['cfs', FT_TO_M ** 3],
            ['cfm', (FT_TO_M ** 3) / 60],
            ['gpm(US)', 0.003785411784 / 60],
            ['gpm(UK)', 0.00454609 / 60],
            ['MGD(US)', (0.003785411784 * 1e6) / 86400],
        ],
    },
    {
        name: 'FORCE',
        units: [
            ['N', 1],
            ['kN', 1e3],
            ['MN', 1e6],
            ['lbf', LBF_TO_N],
            ['kip', KIP_TO_N],
            ['kgf', G0],
            ['tf', G0 * 1e3],
        ],
    },
    {
        name: 'LOAD/L',
        units: [
            ['N/m', 1],
            ['kN/m', 1e3],
            ['N/mm', 1e3],
            ['lbf/ft', LBF_TO_N / FT_TO_M],
            ['klf', KIP_TO_N / FT_TO_M],
            ['lbf/in', LBF_TO_N / IN_TO_M],
            ['kgf/m', G0],
        ],
    },
    {
        name: 'MOMENT',
        units: [
            ['N·m', 1],
            ['kN·m', 1e3],
            ['N·mm', 1e-3],
            ['kN·mm', 1],
            ['lbf·ft', LBF_TO_N * FT_TO_M],
            ['lbf·in', LBF_TO_N * IN_TO_M],
            ['kip·ft', KIP_TO_N * FT_TO_M],
            ['kip·in', KIP_TO_N * IN_TO_M],
            ['kgf·m', G0],
        ],
    },
    {
        name: 'UNIT WT',
        units: [
            ['N/m³', 1],
            ['kN/m³', 1e3],
            ['pcf', LBF_TO_N / (FT_TO_M ** 3)],
            ['kcf', KIP_TO_N / (FT_TO_M ** 3)],
            ['kgf/m³', G0],
            ['gf/cm³', G0 * 1e3],
        ],
    },
    {
        name: 'DENSITY',
        units: [
            ['kg/m³', 1],
            ['g/cm³', 1e3],
            ['t/m³', 1e3],
            ['lb/ft³', LB_TO_KG / (FT_TO_M ** 3)],
            ['lb/in³', LB_TO_KG / (IN_TO_M ** 3)],
            ['slug/ft³', 14.59390293720636 / (FT_TO_M ** 3)],
        ],
    },
    {
        name: 'INERTIA',
        units: [
            ['m⁴', 1],
            ['cm⁴', 1e-8],
            ['mm⁴', 1e-12],
            ['ft⁴', FT_TO_M ** 4],
            ['in⁴', IN_TO_M ** 4],
        ],
    },
];
