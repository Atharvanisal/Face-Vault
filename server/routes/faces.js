/**
 * Faces API Routes
 * ----------------
 * CRUD operations for registered face data.
 * 
 * Endpoints:
 *   GET    /api/faces       — List all registered users
 *   POST   /api/faces       — Register a new face
 *   DELETE /api/faces/:id   — Remove a registered user
 */

const express = require('express');
const router = express.Router();
const { usersDb } = require('../config/db');

/**
 * GET /api/faces
 * Retrieve all registered faces (without full descriptor data for efficiency)
 */
router.get('/', async (req, res) => {
  try {
    const users = await usersDb.find({}).sort({ createdAt: -1 });
    res.json({ success: true, data: users });
  } catch (error) {
    console.error('Error fetching faces:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch faces' });
  }
});

/**
 * POST /api/faces
 * Register a new face with name, descriptor(s), and thumbnail image.
 * 
 * Body: {
 *   name: string,               — Person's display name
 *   descriptors: number[][],     — Array of 128-dim face descriptor arrays
 *   thumbnail: string            — Base64 encoded face thumbnail
 * }
 */
router.post('/', async (req, res) => {
  try {
    const { name, descriptors, thumbnail } = req.body;

    // Validate required fields
    if (!name || !descriptors || !descriptors.length) {
      return res.status(400).json({
        success: false,
        error: 'Name and at least one face descriptor are required'
      });
    }

    // Check if user with same name already exists
    const existing = await usersDb.findOne({ name: name.trim() });
    if (existing) {
      // Update existing user: add new descriptors to their profile
      const updatedDescriptors = [...existing.descriptors, ...descriptors];
      await usersDb.update(
        { _id: existing._id },
        {
          $set: {
            descriptors: updatedDescriptors,
            thumbnail: thumbnail || existing.thumbnail,
            lastSeen: new Date()
          }
        }
      );
      const updated = await usersDb.findOne({ _id: existing._id });
      return res.json({ success: true, data: updated, updated: true });
    }

    // Create new user record
    const newUser = await usersDb.insert({
      name: name.trim(),
      descriptors,
      thumbnail: thumbnail || null,
      lastSeen: new Date()
    });

    res.status(201).json({ success: true, data: newUser });
  } catch (error) {
    console.error('Error registering face:', error);
    res.status(500).json({ success: false, error: 'Failed to register face' });
  }
});

/**
 * DELETE /api/faces/:id
 * Remove a registered user by their database ID.
 */
router.delete('/:id', async (req, res) => {
  try {
    const numRemoved = await usersDb.remove({ _id: req.params.id }, {});
    if (numRemoved === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({ success: true, message: 'User removed successfully' });
  } catch (error) {
    console.error('Error deleting face:', error);
    res.status(500).json({ success: false, error: 'Failed to delete face' });
  }
});

module.exports = router;
