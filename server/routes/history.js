/**
 * History API Routes
 * ------------------
 * Manages recognition event history with timestamps.
 * 
 * Endpoints:
 *   GET    /api/history   — Get recognition history (latest first)
 *   POST   /api/history   — Log a new recognition event
 *   DELETE /api/history   — Clear all history
 */

const express = require('express');
const router = express.Router();
const { historyDb } = require('../config/db');

/**
 * GET /api/history
 * Retrieve recognition history, sorted by most recent first.
 * Query params: ?limit=50 (default 50)
 */
router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const history = await historyDb.find({})
      .sort({ timestamp: -1 })
      .limit(limit);
    res.json({ success: true, data: history });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch history' });
  }
});

/**
 * POST /api/history
 * Log a new recognition event.
 * 
 * Body: {
 *   userName: string,      — Name of recognized person
 *   confidence: number,    — Match confidence (0-1)
 *   thumbnail: string      — Base64 snapshot at recognition time
 * }
 */
router.post('/', async (req, res) => {
  try {
    const { userName, confidence, thumbnail } = req.body;

    if (!userName) {
      return res.status(400).json({
        success: false,
        error: 'userName is required'
      });
    }

    const event = await historyDb.insert({
      userName,
      confidence: confidence || 0,
      thumbnail: thumbnail || null,
      timestamp: new Date()
    });

    res.status(201).json({ success: true, data: event });
  } catch (error) {
    console.error('Error logging history:', error);
    res.status(500).json({ success: false, error: 'Failed to log history' });
  }
});

/**
 * DELETE /api/history
 * Clear all recognition history.
 */
router.delete('/', async (req, res) => {
  try {
    const numRemoved = await historyDb.remove({}, { multi: true });
    res.json({ success: true, message: `Cleared ${numRemoved} history records` });
  } catch (error) {
    console.error('Error clearing history:', error);
    res.status(500).json({ success: false, error: 'Failed to clear history' });
  }
});

module.exports = router;
