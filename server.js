const path = require('path');
const express = require('express');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

// Serve public static directories
app.use('/assets', express.static(path.join(ROOT, 'assets'), { dotfiles: 'ignore' }));
app.use('/src', express.static(path.join(ROOT, 'src'), { dotfiles: 'ignore' }));
app.use('/civil-tools', express.static(path.join(ROOT, 'civil-tools'), { dotfiles: 'ignore' }));

// Serve root web app files explicitly
app.get('/manifest.json', (_req, res) => {
  res.sendFile(path.join(ROOT, 'manifest.json'));
});

app.get('/sw.js', (_req, res) => {
  res.type('application/javascript');
  res.sendFile(path.join(ROOT, 'sw.js'));
});

app.get(['/', '/index.html'], (_req, res) => {
  res.sendFile(path.join(ROOT, 'index.html'));
});

// Handle /civil-tools without trailing slash cleanly
app.get('/civil-tools', (_req, res) => {
  res.redirect(301, '/civil-tools/');
});

// Fallback for SPA/unknown routes
app.use((_req, res) => {
  res.status(404).sendFile(path.join(ROOT, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`CE Hub Calculator running at http://${HOST}:${PORT}`);
});
