:root {
    --bg-body: #0e1011;
    --panel-bg: #1c2124;
    --text-white: #f4f5f6;
    --subtext-color: #c2c9d0;
    --blue: #4da3ff;
    --result-green: #9fe0ae;
}

*, *::before, *::after {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    min-height: 100vh;
    padding: 20px;
    background-color: var(--bg-body);
    background-image: radial-gradient(circle at top, rgba(77, 163, 255, 0.12), transparent 42%);
    color: var(--text-white);
    font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}

.site-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
    flex-wrap: wrap;
    max-width: 760px;
    margin: 0 auto 18px;
}

.eyebrow {
    margin-bottom: 2px;
    color: var(--subtext-color);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.8px;
    text-transform: uppercase;
}

h1 {
    font-size: 1.45rem;
    line-height: 1.2;
}

.back-link {
    padding: 8px 12px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
    font-size: 0.85rem;
    text-decoration: none;
}

.back-link:hover { background: rgba(255, 255, 255, 0.2); }

.civil-page {
    max-width: 760px;
    margin: 0 auto;
}

.result-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
    padding: 12px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 12px;
    background: var(--panel-bg);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
}

.result-bar-label {
    flex-shrink: 0;
    color: var(--subtext-color);
    font-size: 0.78rem;
    font-weight: 700;
}

.result-bar-value {
    flex: 1;
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.25);
    color: var(--result-green);
    font: inherit;
    font-size: 0.95rem;
    font-weight: 700;
}

.result-bar-value:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 1px;
}

.civil-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 14px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 12px;
    background: var(--panel-bg);
    box-shadow: 0 18px 42px rgba(0, 0, 0, 0.42);
}

.civil-group h3 {
    margin: 0 0 6px;
    color: var(--subtext-color);
    font-size: 0.78rem;
    letter-spacing: 0.6px;
    text-transform: uppercase;
}

.civil-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 9px 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.06);
}

.civil-card + .civil-card { margin-top: 6px; }

.civil-card-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
}

.civil-name { font-size: 0.86rem; font-weight: 700; }
.civil-formula { color: #c2c9d0; font-size: 0.76rem; }

.civil-fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
    gap: 6px;
}

.civil-field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: #d7dde3;
    font-size: 0.72rem;
}

.civil-field input {
    width: 100%;
    padding: 5px 7px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.25);
    color: #fff;
    font: inherit;
    font-size: 0.82rem;
}

.civil-field input:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 1px;
}

.civil-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.civil-result {
    color: var(--result-green);
    font-size: 0.9rem;
    font-weight: 700;
    overflow-wrap: anywhere;
}

.civil-use {
    padding: 5px 10px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.1);
    color: #fff;
    font: inherit;
    font-size: 0.78rem;
    cursor: pointer;
}

.civil-use:hover:not(:disabled) { background: rgba(255, 255, 255, 0.2); }
.civil-use:disabled { opacity: 0.45; cursor: default; }
.civil-use:focus-visible { outline: 2px solid var(--blue); outline-offset: 1px; }

@media (max-width: 640px) {
    body { padding: 14px; }
    .result-bar { flex-direction: column; align-items: stretch; gap: 6px; }
}
