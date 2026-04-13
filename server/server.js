/**
 * Express Server — Entry Point
 * ----------------------------
 * Sets up the Express server with:
 * - CORS for cross-origin requests
 * - JSON body parser (large limit for base64 image data)
 * - Static file serving from /public
 * - API routes for face data and history
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────
// Enable CORS for all origins (development-friendly)
app.use(cors());

// Parse JSON bodies — large limit needed for base64 face image data
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ─── Static Files ────────────────────────────────────────────
// Serve the frontend from the /public directory
app.use(express.static(path.join(__dirname, '..', 'public')));

// ─── API Routes ──────────────────────────────────────────────
const facesRouter = require('./routes/faces');
const historyRouter = require('./routes/history');

app.use('/api/faces', facesRouter);
app.use('/api/history', historyRouter);

// ─── Health Check ────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Catch-all: serve index.html for SPA navigation ─────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ─── Start Server ────────────────────────────────────────────
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`
  ╔══════════════════════════════════════════════╗
  ║   🚀 Face Recognition Server Running        ║
  ║   📡 http://localhost:${PORT}                  ║
  ║   🗂️  Database: NeDB (file-based)            ║
  ╚══════════════════════════════════════════════╝
  `);
});
