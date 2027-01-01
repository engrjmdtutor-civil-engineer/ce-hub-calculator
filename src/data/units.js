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
