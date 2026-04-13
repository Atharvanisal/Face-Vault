/**
 * Database Configuration
 * ----------------------
 * Uses NeDB (a lightweight embedded database) for zero-setup persistence.
 * Data is stored as JSON files in the /data directory.
 * No MongoDB installation required!
 */

const Datastore = require('nedb-promises');
const path = require('path');
const fs = require('fs');

// Create the data directory path (relative to project root)
const DATA_DIR = path.join(__dirname, '..', '..', 'data');

// Ensure the data directory exists (NeDB doesn't create directories)
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Create database instances for each collection
// NeDB will automatically create the files if they don't exist
const usersDb = Datastore.create({
  filename: path.join(DATA_DIR, 'users.db'),
  autoload: true,          // Automatically load the database on creation
  timestampData: true       // Adds createdAt and updatedAt fields automatically
});

const historyDb = Datastore.create({
  filename: path.join(DATA_DIR, 'history.db'),
  autoload: true,
  timestampData: true
});

// Create indexes for faster queries
usersDb.ensureIndex({ fieldName: 'name' });
historyDb.ensureIndex({ fieldName: 'timestamp' });

module.exports = { usersDb, historyDb };
