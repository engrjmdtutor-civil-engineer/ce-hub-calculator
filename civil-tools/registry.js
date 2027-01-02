// Civil Tools solver registry.
// This is the only file to edit when you add a course or a solver.
// Each solver is a standalone HTML file you write yourself. See civil-tools/README.md
// for the required page markup and scripts.
//
// Add a solver:
//   1. Write your standalone HTML file at civil-tools/solvers/<course-slug>/<solver-id>.html
//   2. Add one entry to that course's solvers list below.
//   3. Add the HTML file path to ASSETS in sw.js.
//
// Add a course:
//   1. Make a folder named <course-slug> inside civil-tools/solvers/.
//   2. Add a course block below with the same slug.
//   3. Put your standalone solver HTML files in that folder and list them under solvers.
//
// `file` is the path to the solver HTML file, relative to civil-tools/index.html.

(function (global) {
    'use strict';

    global.CIVIL_SOLVERS_INDEX = [
        {
            slug: "concrete",
            name: "Concrete",
            solvers: [
                { id: "rect-volume", name: "Rectangular volume", formula: "V = L × W × H", unit: "m³", file: "solvers/concrete/rect-volume.html" },
                { id: "cyl-volume", name: "Cylinder volume", formula: "V = π × D² ÷ 4 × H", unit: "m³", file: "solvers/concrete/cyl-volume.html" },
                { id: "concrete-weight", name: "Concrete weight", formula: "W = V × 24", unit: "kN", file: "solvers/concrete/concrete-weight.html" },
                { id: "slab-volume", name: "Slab concrete volume", formula: "V = L × W × t", unit: "m³", file: "solvers/concrete/slab-volume.html" },
                { id: "beam-volume", name: "Beam concrete volume", formula: "V = b × h × L × n", unit: "m³", file: "solvers/concrete/beam-volume.html" },
                { id: "dry-concrete-volume", name: "Dry concrete volume", formula: "Vd = Vwet × 1.54", unit: "m³", file: "solvers/concrete/dry-concrete-volume.html" },
                { id: "cement-bags-mix", name: "Cement bags (mix ratio)", formula: "N = 1.54·V·(c/(c+s+g)) ÷ 0.035", unit: "bags", file: "solvers/concrete/cement-bags-mix.html" }
            ],
        },
        {
            slug: "steel",
            name: "Steel",
            solvers: [
                { id: "rebar-unit-weight", name: "Rebar weight per metre", formula: "w = d² ÷ 162", unit: "kg/m", file: "solvers/steel/rebar-unit-weight.html" },
                { id: "rebar-weight", name: "Rebar total weight", formula: "W = d² ÷ 162 × L × n", unit: "kg", file: "solvers/steel/rebar-weight.html" },
                { id: "plate-weight", name: "Steel plate weight", formula: "W = L × W × t × 7850", unit: "kg", file: "solvers/steel/plate-weight.html" },
                { id: "rebar-area", name: "Rebar cross-sectional area", formula: "As = π × d² ÷ 4", unit: "mm²", file: "solvers/steel/rebar-area.html" },
                { id: "steel-bar-spacing", name: "Required bar spacing", formula: "s = (1000 × Ab) ÷ As", unit: "mm", file: "solvers/steel/steel-bar-spacing.html" },
                { id: "steel-axial-stress", name: "Axial stress", formula: "σ = P × 1000 ÷ A", unit: "MPa", file: "solvers/steel/steel-axial-stress.html" },
                { id: "euler-buckling", name: "Euler buckling load", formula: "Pcr = π² × E × I ÷ (K·L)²", unit: "kN", file: "solvers/steel/euler-buckling.html" }
            ],
        },
        {
            slug: "hydraulics",
            name: "Hydraulics",
            solvers: [
                { id: "flow-rate", name: "Flow rate", formula: "Q = A × V", unit: "m³/s", file: "solvers/hydraulics/flow-rate.html" },
                { id: "pipe-flow-rate", name: "Pipe flow rate", formula: "Q = π × D² ÷ 4 × V", unit: "m³/s", file: "solvers/hydraulics/pipe-flow-rate.html" },
                { id: "pipe-velocity", name: "Pipe velocity", formula: "V = 4Q ÷ (π × D²)", unit: "m/s", file: "solvers/hydraulics/pipe-velocity.html" },
                { id: "manning-flow", name: "Manning open-channel flow", formula: "Q = (1/n) × A × R^(2/3) × S^(1/2)", unit: "m³/s", file: "solvers/hydraulics/manning-flow.html" },
                { id: "darcy-weisbach", name: "Darcy-Weisbach head loss", formula: "hf = f × (L/D) × (V²/2g)", unit: "m", file: "solvers/hydraulics/darcy-weisbach.html" }
            ],
        },
        {
            slug: "soil-mechanics",
            name: "Soil Mechanics",
            solvers: [
                { id: "moisture-content", name: "Moisture content", formula: "w = (Ww − Wd) ÷ Wd × 100", unit: "%", file: "solvers/soil-mechanics/moisture-content.html" },
                { id: "bulk-unit-weight", name: "Bulk unit weight", formula: "γ = W ÷ V", unit: "kN/m³", file: "solvers/soil-mechanics/bulk-unit-weight.html" },
                { id: "dry-unit-weight", name: "Dry unit weight", formula: "γd = γ ÷ (1 + w/100)", unit: "kN/m³", file: "solvers/soil-mechanics/dry-unit-weight.html" },
                { id: "void-ratio", name: "Void ratio", formula: "e = (Gs × 9.81 ÷ γd) − 1", unit: "ratio", file: "solvers/soil-mechanics/void-ratio.html" },
                { id: "degree-saturation", name: "Degree of saturation", formula: "S = (w × Gs) ÷ e", unit: "%", file: "solvers/soil-mechanics/degree-saturation.html" },
                { id: "terzaghi-bearing", name: "Terzaghi strip bearing", formula: "qu = c·Nc + γ·Df·Nq + 0.5·γ·B·Nγ", unit: "kPa", file: "solvers/soil-mechanics/terzaghi-bearing.html" }
            ],
        },
        {
            slug: "construction-estimates",
            name: "Construction Estimates",
            solvers: [
                { id: "excavation-volume", name: "Excavation volume", formula: "V = L × W × D × n", unit: "m³", file: "solvers/construction-estimates/excavation-volume.html" },
                { id: "formwork-area", name: "Formwork area (beam/col)", formula: "A = 2(b + h) × L × n", unit: "m²", file: "solvers/construction-estimates/formwork-area.html" },
                { id: "chb-quantity", name: "CHB wall blocks", formula: "N = A × 12.5 × (1 + waste%)", unit: "pcs", file: "solvers/construction-estimates/chb-quantity.html" },
                { id: "tile-quantity", name: "Tile quantity", formula: "N = ceil(A ÷ (tw×tl) × (1 + waste%))", unit: "pcs", file: "solvers/construction-estimates/tile-quantity.html" },
                { id: "paint-coverage", name: "Paint required", formula: "V = (A × coats) ÷ coverage", unit: "L", file: "solvers/construction-estimates/paint-coverage.html" }
            ],
        },
        {
            slug: "surveying",
            name: "Surveying",
            solvers: [
                { id: "slope-percent", name: "Slope", formula: "S = rise ÷ run × 100", unit: "%", file: "solvers/surveying/slope-percent.html" },
                { id: "slope-distance", name: "Slope distance", formula: "Ds = √(rise² + run²)", unit: "m", file: "solvers/surveying/slope-distance.html" },
                { id: "reduced-level", name: "Reduced level", formula: "RL = BM + BS − FS", unit: "m", file: "solvers/surveying/reduced-level.html" },
                { id: "height-instrument", name: "Height of instrument", formula: "HI = BM + BS", unit: "m", file: "solvers/surveying/height-instrument.html" },
                { id: "traverse-latitude", name: "Traverse latitude", formula: "Lat = D × cos(θ°)", unit: "m", file: "solvers/surveying/traverse-latitude.html" },
                { id: "traverse-departure", name: "Traverse departure", formula: "Dep = D × sin(θ°)", unit: "m", file: "solvers/surveying/traverse-departure.html" },
                { id: "simple-curve-tangent", name: "Simple curve tangent", formula: "T = R × tan(I ÷ 2)", unit: "m", file: "solvers/surveying/simple-curve-tangent.html" },
                { id: "simple-curve-length", name: "Simple curve length", formula: "Lc = R × I × π ÷ 180", unit: "m", file: "solvers/surveying/simple-curve-length.html" },
                { id: "average-end-area", name: "Earthwork (end area)", formula: "V = (A1 + A2) ÷ 2 × L", unit: "m³", file: "solvers/surveying/average-end-area.html" },
                { id: "prism-earthwork", name: "Grid cut/fill volume", formula: "V = (L × W) × (h1+h2+h3+h4) ÷ 4", unit: "m³", file: "solvers/surveying/prism-earthwork.html" }
            ],
        }
    ];
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
