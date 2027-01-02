// Civil Tools solver registry — the single place that lists courses and solvers.
// Browser: exposes window.CIVIL_SOLVERS_INDEX for the hub and solver pages.
// Node: run `node civil-tools/registry.js` to scan solvers/<course-slug>/*.html
//       and rebuild the data below. Also syncs the offline cache in sw.js.
//
// Add a solver: drop solvers/<course-slug>/<solver-id>.html, then run this file.
// Add a course: add a folder under solvers/ with at least one solver HTML, then run this file.
// COURSE_ORDER below controls course display order.

(function (global) {
    'use strict';

    // BEGIN_REGISTRY_DATA
    const REGISTRY_INDEX = [
    {
        "name": "Concrete",
        "slug": "concrete",
        "solvers": [
            {
                "id": "rect-volume",
                "name": "Rectangular volume",
                "formula": "V = L × W × H",
                "unit": "m³",
                "file": "solvers/concrete/rect-volume.html"
            },
            {
                "id": "cyl-volume",
                "name": "Cylinder volume",
                "formula": "V = π × D² ÷ 4 × H",
                "unit": "m³",
                "file": "solvers/concrete/cyl-volume.html"
            },
            {
                "id": "concrete-weight",
                "name": "Concrete weight",
                "formula": "W = V × 24",
                "unit": "kN",
                "file": "solvers/concrete/concrete-weight.html"
            },
            {
                "id": "slab-volume",
                "name": "Slab concrete volume",
                "formula": "V = L × W × t",
                "unit": "m³",
                "file": "solvers/concrete/slab-volume.html"
            },
            {
                "id": "beam-volume",
                "name": "Beam concrete volume",
                "formula": "V = b × h × L × n",
                "unit": "m³",
                "file": "solvers/concrete/beam-volume.html"
            },
            {
                "id": "dry-concrete-volume",
                "name": "Dry concrete volume",
                "formula": "Vd = Vwet × 1.54",
                "unit": "m³",
                "file": "solvers/concrete/dry-concrete-volume.html"
            },
            {
                "id": "cement-bags-mix",
                "name": "Cement bags (mix ratio)",
                "formula": "N = 1.54·V·(c/(c+s+g)) ÷ 0.035",
                "unit": "bags",
                "file": "solvers/concrete/cement-bags-mix.html"
            }
        ]
    },
    {
        "name": "Steel",
        "slug": "steel",
        "solvers": [
            {
                "id": "rebar-unit-weight",
                "name": "Rebar weight per metre",
                "formula": "w = d² ÷ 162",
                "unit": "kg/m",
                "file": "solvers/steel/rebar-unit-weight.html"
            },
            {
                "id": "rebar-weight",
                "name": "Rebar total weight",
                "formula": "W = d² ÷ 162 × L × n",
                "unit": "kg",
                "file": "solvers/steel/rebar-weight.html"
            },
            {
                "id": "plate-weight",
                "name": "Steel plate weight",
                "formula": "W = L × W × t × 7850",
                "unit": "kg",
                "file": "solvers/steel/plate-weight.html"
            },
            {
                "id": "rebar-area",
                "name": "Rebar cross-sectional area",
                "formula": "As = π × d² ÷ 4",
                "unit": "mm²",
                "file": "solvers/steel/rebar-area.html"
            },
            {
                "id": "steel-bar-spacing",
                "name": "Required bar spacing",
                "formula": "s = (1000 × Ab) ÷ As",
                "unit": "mm",
                "file": "solvers/steel/steel-bar-spacing.html"
            },
            {
                "id": "steel-axial-stress",
                "name": "Axial stress",
                "formula": "σ = P × 1000 ÷ A",
                "unit": "MPa",
                "file": "solvers/steel/steel-axial-stress.html"
            },
            {
                "id": "euler-buckling",
                "name": "Euler buckling load",
                "formula": "Pcr = π² × E × I ÷ (K·L)²",
                "unit": "kN",
                "file": "solvers/steel/euler-buckling.html"
            }
        ]
    },
    {
        "name": "Hydraulics",
        "slug": "hydraulics",
        "solvers": [
            {
                "id": "flow-rate",
                "name": "Flow rate",
                "formula": "Q = A × V",
                "unit": "m³/s",
                "file": "solvers/hydraulics/flow-rate.html"
            },
            {
                "id": "pipe-flow-rate",
                "name": "Pipe flow rate",
                "formula": "Q = π × D² ÷ 4 × V",
                "unit": "m³/s",
                "file": "solvers/hydraulics/pipe-flow-rate.html"
            },
            {
                "id": "pipe-velocity",
                "name": "Pipe velocity",
                "formula": "V = 4Q ÷ (π × D²)",
                "unit": "m/s",
                "file": "solvers/hydraulics/pipe-velocity.html"
            },
            {
                "id": "manning-flow",
                "name": "Manning open-channel flow",
                "formula": "Q = (1/n) × A × R^(2/3) × S^(1/2)",
                "unit": "m³/s",
                "file": "solvers/hydraulics/manning-flow.html"
            },
            {
                "id": "darcy-weisbach",
                "name": "Darcy-Weisbach head loss",
                "formula": "hf = f × (L/D) × (V²/2g)",
                "unit": "m",
                "file": "solvers/hydraulics/darcy-weisbach.html"
            }
        ]
    },
    {
        "name": "Soil Mechanics",
        "slug": "soil-mechanics",
        "solvers": [
            {
                "id": "moisture-content",
                "name": "Moisture content",
                "formula": "w = (Ww − Wd) ÷ Wd × 100",
                "unit": "%",
                "file": "solvers/soil-mechanics/moisture-content.html"
            },
            {
                "id": "bulk-unit-weight",
                "name": "Bulk unit weight",
                "formula": "γ = W ÷ V",
                "unit": "kN/m³",
                "file": "solvers/soil-mechanics/bulk-unit-weight.html"
            },
            {
                "id": "dry-unit-weight",
                "name": "Dry unit weight",
                "formula": "γd = γ ÷ (1 + w/100)",
                "unit": "kN/m³",
                "file": "solvers/soil-mechanics/dry-unit-weight.html"
            },
            {
                "id": "void-ratio",
                "name": "Void ratio",
                "formula": "e = (Gs × 9.81 ÷ γd) − 1",
                "unit": "ratio",
                "file": "solvers/soil-mechanics/void-ratio.html"
            },
            {
                "id": "degree-saturation",
                "name": "Degree of saturation",
                "formula": "S = (w × Gs) ÷ e",
                "unit": "%",
                "file": "solvers/soil-mechanics/degree-saturation.html"
            },
            {
                "id": "terzaghi-bearing",
                "name": "Terzaghi strip bearing",
                "formula": "qu = c·Nc + γ·Df·Nq + 0.5·γ·B·Nγ",
                "unit": "kPa",
                "file": "solvers/soil-mechanics/terzaghi-bearing.html"
            }
        ]
    },
    {
        "name": "Construction Estimates",
        "slug": "construction-estimates",
        "solvers": [
            {
                "id": "excavation-volume",
                "name": "Excavation volume",
                "formula": "V = L × W × D × n",
                "unit": "m³",
                "file": "solvers/construction-estimates/excavation-volume.html"
            },
            {
                "id": "formwork-area",
                "name": "Formwork area (beam/col)",
                "formula": "A = 2(b + h) × L × n",
                "unit": "m²",
                "file": "solvers/construction-estimates/formwork-area.html"
            },
            {
                "id": "chb-quantity",
                "name": "CHB wall blocks",
                "formula": "N = A × 12.5 × (1 + waste%)",
                "unit": "pcs",
                "file": "solvers/construction-estimates/chb-quantity.html"
            },
            {
                "id": "tile-quantity",
                "name": "Tile quantity",
                "formula": "N = ceil(A ÷ (tw×tl) × (1 + waste%))",
                "unit": "pcs",
                "file": "solvers/construction-estimates/tile-quantity.html"
            },
            {
                "id": "paint-coverage",
                "name": "Paint required",
                "formula": "V = (A × coats) ÷ coverage",
                "unit": "L",
                "file": "solvers/construction-estimates/paint-coverage.html"
            }
        ]
    },
    {
        "name": "Surveying",
        "slug": "surveying",
        "solvers": [
            {
                "id": "slope-percent",
                "name": "Slope",
                "formula": "S = rise ÷ run × 100",
                "unit": "%",
                "file": "solvers/surveying/slope-percent.html"
            },
            {
                "id": "slope-distance",
                "name": "Slope distance",
                "formula": "Ds = √(rise² + run²)",
                "unit": "m",
                "file": "solvers/surveying/slope-distance.html"
            },
            {
                "id": "reduced-level",
                "name": "Reduced level",
                "formula": "RL = BM + BS − FS",
                "unit": "m",
                "file": "solvers/surveying/reduced-level.html"
            },
            {
                "id": "height-instrument",
                "name": "Height of instrument",
                "formula": "HI = BM + BS",
                "unit": "m",
                "file": "solvers/surveying/height-instrument.html"
            },
            {
                "id": "traverse-latitude",
                "name": "Traverse latitude",
                "formula": "Lat = D × cos(θ°)",
                "unit": "m",
                "file": "solvers/surveying/traverse-latitude.html"
            },
            {
                "id": "traverse-departure",
                "name": "Traverse departure",
                "formula": "Dep = D × sin(θ°)",
                "unit": "m",
                "file": "solvers/surveying/traverse-departure.html"
            },
            {
                "id": "simple-curve-tangent",
                "name": "Simple curve tangent",
                "formula": "T = R × tan(I ÷ 2)",
                "unit": "m",
                "file": "solvers/surveying/simple-curve-tangent.html"
            },
            {
                "id": "simple-curve-length",
                "name": "Simple curve length",
                "formula": "Lc = R × I × π ÷ 180",
                "unit": "m",
                "file": "solvers/surveying/simple-curve-length.html"
            },
            {
                "id": "average-end-area",
                "name": "Earthwork (end area)",
                "formula": "V = (A1 + A2) ÷ 2 × L",
                "unit": "m³",
                "file": "solvers/surveying/average-end-area.html"
            },
            {
                "id": "prism-earthwork",
                "name": "Grid cut/fill volume",
                "formula": "V = (L × W) × (h1+h2+h3+h4) ÷ 4",
                "unit": "m³",
                "file": "solvers/surveying/prism-earthwork.html"
            }
        ]
    }
];
    // END_REGISTRY_DATA

    global.CIVIL_SOLVERS_INDEX = REGISTRY_INDEX;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));

// ============================================================================
// Node-only registry builder
// ============================================================================

if (typeof require === 'function' && typeof module !== 'undefined' && require.main === module) {
    const fs = require('node:fs');
    const path = require('node:path');
    const vm = require('node:vm');

    const CIVIL_ROOT = __dirname;
    const SOLVERS_ROOT = path.join(CIVIL_ROOT, 'solvers');
    const REGISTRY_PATH = __filename;

    const COURSE_ORDER = [
        'concrete',
        'steel',
        'hydraulics',
        'soil-mechanics',
        'construction-estimates',
        'surveying',
    ];

    function titleFromSlug(slug) {
        return slug
            .split('-')
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ');
    }

    function scanSolvers() {
        const existing = Array.isArray(globalThis.CIVIL_SOLVERS_INDEX) ? globalThis.CIVIL_SOLVERS_INDEX : [];
        const existingOrder = existing.map((course) => course.slug);
        const existingBySlug = new Map(existing.map((course) => [course.slug, course]));

        const dirs = fs.readdirSync(SOLVERS_ROOT, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name);

        const order = [...new Set([...COURSE_ORDER, ...existingOrder, ...dirs])]
            .filter((slug) => dirs.includes(slug));

        return order.map((slug) => {
            const dirPath = path.join(SOLVERS_ROOT, slug);
            const existingCourse = existingBySlug.get(slug);
            const knownOrder = (existingCourse && existingCourse.solvers || []).map((solver) => solver.id);
            const htmlFiles = fs.readdirSync(dirPath)
                .filter((file) => file.endsWith('.html'))
                .map((file) => file.replace(/\.html$/, ''));
            const orderedIds = [...new Set([...knownOrder, ...htmlFiles])]
                .filter((id) => htmlFiles.includes(id));

            let courseName = (existingCourse && existingCourse.name) || titleFromSlug(slug);
            const tools = [];

            for (const id of orderedIds) {
                const filePath = path.join(dirPath, `${id}.html`);
                const html = fs.readFileSync(filePath, 'utf8');
                const nameMatch = html.match(/data-course-name="([^"]+)"/);
                if (nameMatch) courseName = nameMatch[1];

                const scriptMatch = html.match(/<script>\s*(window\.CIVIL_SOLVER\s*=\s*[\s\S]*?)\s*<\/script>/);
                if (!scriptMatch) {
                    throw new Error(`Missing inline window.CIVIL_SOLVER definition in ${filePath}`);
                }

                const ctx = { console, Math, Number, Array, Object, String, Set, Map };
                ctx.globalThis = ctx;
                ctx.window = ctx;
                vm.createContext(ctx);
                vm.runInContext(scriptMatch[1], ctx, { filename: filePath });
                if (!ctx.window.CIVIL_SOLVER) {
                    throw new Error(`Failed to evaluate window.CIVIL_SOLVER in ${filePath}`);
                }
                tools.push(ctx.window.CIVIL_SOLVER);
            }

            return { name: courseName, slug, tools };
        });
    }

    function writeRegistryAndSw(courses) {
        const index = courses.map((course) => ({
            name: course.name,
            slug: course.slug,
            solvers: course.tools.map((tool) => ({
                id: tool.id,
                name: tool.name,
                formula: tool.formula,
                unit: tool.unit || '',
                file: `solvers/${course.slug}/${tool.id}.html`,
            })),
        }));

        const beginMarker = '    // BEGIN_REGISTRY_DATA';
        const endMarker = '    // END_REGISTRY_DATA';
        const source = fs.readFileSync(REGISTRY_PATH, 'utf8');
        const startIdx = source.indexOf(beginMarker);
        const endIdx = source.indexOf(endMarker);
        if (startIdx < 0 || endIdx < startIdx) {
            throw new Error(`Registry markers were not found in ${REGISTRY_PATH}`);
        }
        const nextBlock = `${beginMarker}\n    const REGISTRY_INDEX = ${JSON.stringify(index, null, 4)};\n${endMarker}`;
        fs.writeFileSync(REGISTRY_PATH, source.slice(0, startIdx) + nextBlock + source.slice(endIdx + endMarker.length), 'utf8');

        const swPath = path.join(CIVIL_ROOT, '..', 'sw.js');
        if (fs.existsSync(swPath)) {
            const swSource = fs.readFileSync(swPath, 'utf8');
            const swBegin = '    // BEGIN_GENERATED_SOLVERS';
            const swEnd = '    // END_GENERATED_SOLVERS';
            const swStart = swSource.indexOf(swBegin);
            const swStop = swSource.indexOf(swEnd);
            if (swStart >= 0 && swStop > swStart) {
                const lines = [];
                for (const course of index) {
                    for (const solver of course.solvers) {
                        lines.push(`    'civil-tools/${solver.file}',`);
                    }
                }
                const nextSwBlock = `${swBegin}\n${lines.join('\n')}\n${swEnd}`;
                fs.writeFileSync(swPath, swSource.slice(0, swStart) + nextSwBlock + swSource.slice(swStop + swEnd.length), 'utf8');
            }
        }

        return index;
    }

    const courses = scanSolvers();
    const index = writeRegistryAndSw(courses);
    const total = index.reduce((sum, course) => sum + course.solvers.length, 0);
    console.log(`Indexed ${total} standalone solver HTML files into registry.js and synced sw.js.`);
}
