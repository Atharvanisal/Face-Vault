/**
 * API Client
 * ----------
 * Helper module for communicating with the backend REST API.
 * All methods return Promises and handle errors gracefully.
 */

const API = {
  // Base URL for API requests (same origin)
  BASE: '/api',

  /**
   * Generic fetch wrapper with error handling
   * @param {string} endpoint - API endpoint path
   * @param {object} options  - fetch options (method, body, etc.)
   * @returns {Promise<object>} Parsed JSON response
   */
  async request(endpoint, options = {}) {
    try {
      const response = await fetch(`${this.BASE}${endpoint}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error(`API Error [${endpoint}]:`, error);
      throw error;
    }
  },

  // ─── Face Endpoints ──────────────────────────────────────

  /**
   * Get all registered faces from the database
   * @returns {Promise<object[]>} Array of user objects
   */
  async getFaces() {
    return this.request('/faces');
  },

  /**
   * Register a new face with name, descriptors, and thumbnail
   * @param {string}     name        - Person's display name
   * @param {number[][]} descriptors - Array of 128-dim descriptor arrays
   * @param {string}     thumbnail   - Base64 encoded face image
   * @returns {Promise<object>} Created or updated user object
   */
  async registerFace(name, descriptors, thumbnail) {
    return this.request('/faces', {
      method: 'POST',
      body: JSON.stringify({ name, descriptors, thumbnail })
    });
  },

  /**
   * Delete a registered face by ID
   * @param {string} id - Database ID of the user to remove
   * @returns {Promise<object>} Deletion confirmation
   */
  async deleteFace(id) {
    return this.request(`/faces/${id}`, { method: 'DELETE' });
  },

  // ─── History Endpoints ───────────────────────────────────

  /**
   * Get recognition history events
   * @param {number} limit - Max number of events to retrieve (default 50)
   * @returns {Promise<object[]>} Array of history events
   */
  async getHistory(limit = 50) {
    return this.request(`/history?limit=${limit}`);
  },

  /**
   * Log a new recognition event
   * @param {string} userName   - Name of recognized person
   * @param {number} confidence - Match confidence (0-1)
   * @param {string} thumbnail  - Base64 snapshot
   * @returns {Promise<object>} Created history event
   */
  async logRecognition(userName, confidence, thumbnail) {
    return this.request('/history', {
      method: 'POST',
      body: JSON.stringify({ userName, confidence, thumbnail })
    });
  },

  /**
   * Clear all recognition history
   * @returns {Promise<object>} Deletion confirmation
   */
  async clearHistory() {
    return this.request('/history', { method: 'DELETE' });
  }
};
