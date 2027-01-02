const CACHE_NAME = 'ce-hub-v14';

const ASSETS = [
    './',
    'index.html',
    'civil-tools/index.html',
    'manifest.json',
    'src/styles/themes.css',
    'src/styles/layout.css',
    'src/styles/responsive.css',
    'src/data/mode-config.js',
    'src/data/units.js',
    'src/data/constants.js',
    'src/core/calc-syntax.js',
    'src/core/math-engine.js',
    'src/core/state.js',
    'src/ui/display.js',
    'src/core/math-utils.js',
    'src/core/parser.js',
    'src/core/evaluators.js',
    'src/ui/history.js',
    'civil-tools/civil-tools.css',
    'civil-tools/courses/manifest.js',
    'civil-tools/courses/concrete/tools.js',
    'civil-tools/courses/steel/tools.js',
    'civil-tools/courses/hydraulics/tools.js',
    'civil-tools/courses/soil-mechanics/tools.js',
    'civil-tools/courses/construction-estimates/tools.js',
    'civil-tools/courses/surveying/tools.js',
    'civil-tools/tools.js',
    'civil-tools/panel.js',
    'src/core/persistence.js',
    'src/ui/menus.js',
    'src/modes/comp.js',
    'src/modes/stat.js',
    'src/modes/base-n.js',
    'src/modes/mode-menu.js',
    'src/modes/advanced-shared.js',
    'src/modes/grid-editor.js',
    'src/modes/table.js',
    'src/modes/eqn.js',
    'src/modes/matx.js',
    'src/modes/vctr.js',
    'src/modes/dist.js',
    'src/ui/actions.js',
    'src/main.js',
    'assets/fonts/fonts.css',
    'assets/fonts/orbitron-latin.woff2',
    'assets/fonts/share-tech-mono-latin.woff2',
    'assets/katex/katex.min.css',
    'assets/katex/katex.min.js',
    'assets/katex/fonts/KaTeX_AMS-Regular.woff2',
    'assets/katex/fonts/KaTeX_Caligraphic-Bold.woff2',
    'assets/katex/fonts/KaTeX_Caligraphic-Regular.woff2',
    'assets/katex/fonts/KaTeX_Fraktur-Bold.woff2',
    'assets/katex/fonts/KaTeX_Fraktur-Regular.woff2',
    'assets/katex/fonts/KaTeX_Main-Bold.woff2',
    'assets/katex/fonts/KaTeX_Main-BoldItalic.woff2',
    'assets/katex/fonts/KaTeX_Main-Italic.woff2',
    'assets/katex/fonts/KaTeX_Main-Regular.woff2',
    'assets/katex/fonts/KaTeX_Math-BoldItalic.woff2',
    'assets/katex/fonts/KaTeX_Math-Italic.woff2',
    'assets/katex/fonts/KaTeX_SansSerif-Bold.woff2',
    'assets/katex/fonts/KaTeX_SansSerif-Italic.woff2',
    'assets/katex/fonts/KaTeX_SansSerif-Regular.woff2',
    'assets/katex/fonts/KaTeX_Script-Regular.woff2',
    'assets/katex/fonts/KaTeX_Size1-Regular.woff2',
    'assets/katex/fonts/KaTeX_Size2-Regular.woff2',
    'assets/katex/fonts/KaTeX_Size3-Regular.woff2',
    'assets/katex/fonts/KaTeX_Size4-Regular.woff2',
    'assets/katex/fonts/KaTeX_Typewriter-Regular.woff2',
    'assets/mathjs/math.min.js',
    'assets/homebg.jpeg',
    'assets/icon-192.png',
    'assets/icon-512.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(request).then((response) => {
            if (response && response.ok && response.type === 'basic') {
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
        }).catch(async () => {
            const cached = await caches.match(request);
            if (cached) return cached;
            if (request.mode === 'navigate') return caches.match('index.html');
            return Response.error();
        })
    );
});
