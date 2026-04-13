/**
 * UI Manager
 * ----------
 * Handles all DOM manipulation, view switching, and UI state:
 *   - View navigation (camera, dashboard, history)
 *   - Modal management (registration)
 *   - Dashboard rendering (user cards)
 *   - History rendering (timeline)
 *   - Toast notification system
 *   - Theme toggling (dark/light)
 *   - Loading progress
 */

const UI = {
  // Current active view
  currentView: 'camera',

  // Theme state
  isDarkMode: true,

  /**
   * Initialize UI — set up event listeners for navigation and theme
   */
  init() {
    // Theme from localStorage
    const savedTheme = localStorage.getItem('facevault-theme');
    if (savedTheme === 'light') {
      this.isDarkMode = false;
      document.documentElement.setAttribute('data-theme', 'light');
    }
  },

  // ─── View Navigation ──────────────────────────────────────

  /**
   * Switch to a different view (camera, dashboard, history)
   * @param {string} viewName - Name of the view to activate
   */
  showView(viewName) {
    this.currentView = viewName;

    // Update view sections
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const targetView = document.getElementById(`view-${viewName}`);
    if (targetView) targetView.classList.add('active');

    // Update nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
  },

  // ─── Loading Screen ───────────────────────────────────────

  /**
   * Update the loading progress bar and text
   * @param {number} percent - Progress percentage (0-100)
   */
  updateLoadingProgress(percent) {
    const bar = document.getElementById('load-progress-bar');
    const text = document.getElementById('load-progress-text');
    if (bar) bar.style.width = `${percent}%`;
    if (text) text.textContent = `${percent}%`;
  },

  /**
   * Hide the loading screen and show the main app
   */
  hideLoadingScreen() {
    const screen = document.getElementById('loading-screen');
    const app = document.getElementById('app');

    if (screen) {
      screen.classList.add('fade-out');
      setTimeout(() => {
        screen.style.display = 'none';
      }, 800);
    }

    if (app) {
      app.classList.remove('hidden');
    }
  },

  // ─── Camera Controls ──────────────────────────────────────

  /**
   * Update camera UI state (online/offline)
   * @param {boolean} isOnline - Whether camera is active
   */
  setCameraState(isOnline) {
    const dot = document.getElementById('camera-dot');
    const text = document.getElementById('camera-status-text');
    const placeholder = document.getElementById('camera-placeholder');
    const btnStart = document.getElementById('btn-start-camera');
    const btnStop = document.getElementById('btn-stop-camera');
    const btnRegister = document.getElementById('btn-register');

    if (dot) {
      dot.classList.toggle('online', isOnline);
      dot.classList.toggle('offline', !isOnline);
    }
    if (text) text.textContent = isOnline ? 'Camera Active' : 'Camera Offline';
    if (placeholder) placeholder.classList.toggle('hidden', isOnline);
    if (btnStart) btnStart.classList.toggle('hidden', isOnline);
    if (btnStop) btnStop.classList.toggle('hidden', !isOnline);
    if (btnRegister) btnRegister.disabled = !isOnline;
  },

  /**
   * Update the face count badge
   * @param {number} count - Number of faces detected
   */
  setFaceCount(count) {
    const el = document.getElementById('face-count');
    if (el) el.textContent = count;
  },

  /**
   * Update the live detection info panel
   * @param {object[]} results - Detection results array
   */
  updateDetectionInfo(results) {
    const container = document.getElementById('detection-info');
    if (!container) return;

    if (!results || results.length === 0) {
      container.innerHTML = '<p class="detection-empty">No faces detected</p>';
      return;
    }

    container.innerHTML = results.map(({ match }) => {
      const name = match ? match.name : 'Unknown';
      const confidence = match ? `${(match.confidence * 100).toFixed(1)}%` : '—';
      const isUnknown = !match;

      return `
        <div class="detection-item ${isUnknown ? 'unknown' : ''}">
          <div>
            <div class="det-name">${this.escapeHtml(name)}</div>
            <div class="det-confidence">${confidence}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  // ─── Registration Modal ───────────────────────────────────

  /**
   * Show the face registration modal
   * @param {string} snapshotDataUrl - Base64 face image to show in preview
   * @param {HTMLCanvasElement} previewCanvas - Canvas element in modal
   */
  showRegisterModal(snapshotDataUrl, previewCanvas) {
    const modal = document.getElementById('register-modal');
    const nameInput = document.getElementById('register-name');

    if (modal) modal.classList.remove('hidden');
    if (nameInput) {
      nameInput.value = '';
      nameInput.focus();
    }

    // Draw the snapshot on the preview canvas
    if (previewCanvas && snapshotDataUrl) {
      const ctx = previewCanvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        previewCanvas.width = 160;
        previewCanvas.height = 160;

        // Draw circular clip
        ctx.beginPath();
        ctx.arc(80, 80, 80, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, 0, 0, 160, 160);
      };
      img.src = snapshotDataUrl;
    }
  },

  /**
   * Hide the registration modal
   */
  hideRegisterModal() {
    const modal = document.getElementById('register-modal');
    if (modal) modal.classList.add('hidden');
  },

  // ─── Dashboard ────────────────────────────────────────────

  /**
   * Render the dashboard grid with user cards
   * @param {object[]} users - Array of user objects from database
   * @param {function} onDelete - Callback when delete is clicked
   */
  renderDashboard(users, onDelete) {
    const grid = document.getElementById('dashboard-grid');
    const countBadge = document.getElementById('user-count-badge');

    if (countBadge) countBadge.textContent = `${users.length} user${users.length !== 1 ? 's' : ''}`;

    if (!grid) return;

    if (users.length === 0) {
      grid.innerHTML = `
        <div class="empty-state glass-card" data-float data-float-weight="3">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <line x1="20" y1="8" x2="20" y2="14"/>
            <line x1="23" y1="11" x2="17" y2="11"/>
          </svg>
          <p>No registered users yet</p>
          <p class="empty-hint">Go to Camera view and register a face to get started</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = users.map(user => {
      const lastSeen = user.lastSeen ? this.formatDate(new Date(user.lastSeen)) : 'Never';
      const descriptorCount = user.descriptors ? user.descriptors.length : 0;
      const avatarSrc = user.thumbnail || this.getDefaultAvatar(user.name);

      return `
        <div class="user-card glass-card" data-float data-float-weight="4" data-user-id="${user._id}">
          <img src="${avatarSrc}" alt="${this.escapeHtml(user.name)}" class="user-avatar"
               onerror="this.src='${this.getDefaultAvatar(user.name)}'">
          <div class="user-name">${this.escapeHtml(user.name)}</div>
          <div class="user-meta">Last seen: ${lastSeen}</div>
          <div class="user-descriptors">${descriptorCount} face sample${descriptorCount !== 1 ? 's' : ''}</div>
          <button class="glass-btn danger small btn-delete-user" data-id="${user._id}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
            Remove
          </button>
        </div>
      `;
    }).join('');

    // Attach delete handlers
    grid.querySelectorAll('.btn-delete-user').forEach(btn => {
      btn.addEventListener('click', () => {
        if (onDelete) onDelete(btn.dataset.id);
      });
    });

    // Re-register floating elements after DOM change
    if (typeof AntiGravity !== 'undefined') {
      AntiGravity.refresh();
    }
  },

  // ─── History ──────────────────────────────────────────────

  /**
   * Render the history timeline
   * @param {object[]} events - Array of history event objects
   */
  renderHistory(events) {
    const timeline = document.getElementById('history-timeline');
    if (!timeline) return;

    if (events.length === 0) {
      timeline.innerHTML = `
        <div class="empty-state glass-card" data-float data-float-weight="3">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <p>No recognition events yet</p>
          <p class="empty-hint">Start the camera and let the AI recognize faces</p>
        </div>
      `;
      return;
    }

    timeline.innerHTML = events.map(event => {
      const time = this.formatDate(new Date(event.timestamp));
      const confidence = event.confidence ? `${(event.confidence * 100).toFixed(1)}%` : '—';
      const thumbSrc = event.thumbnail || this.getDefaultAvatar(event.userName);

      return `
        <div class="history-item glass-card" data-float data-float-weight="5">
          <img src="${thumbSrc}" alt="${this.escapeHtml(event.userName)}" class="hist-thumb"
               onerror="this.src='${this.getDefaultAvatar(event.userName)}'">
          <div class="hist-info">
            <div class="hist-name">${this.escapeHtml(event.userName)}</div>
            <div class="hist-time">${time}</div>
          </div>
          <div class="hist-confidence">${confidence}</div>
        </div>
      `;
    }).join('');

    // Re-register floating elements
    if (typeof AntiGravity !== 'undefined') {
      AntiGravity.refresh();
    }
  },

  // ─── Theme Toggle ─────────────────────────────────────────

  /**
   * Toggle between dark and light themes
   */
  toggleTheme() {
    this.isDarkMode = !this.isDarkMode;

    if (this.isDarkMode) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('facevault-theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('facevault-theme', 'light');
    }
  },

  // ─── Toast Notifications ──────────────────────────────────

  /**
   * Show a toast notification
   * @param {string} message - Message to display
   * @param {string} type    - Type: 'success', 'error', 'info', 'warning'
   * @param {number} duration - Auto-dismiss duration in ms (default 4000)
   */
  showToast(message, type = 'info', duration = 4000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = {
      success: '✓',
      error: '✕',
      info: 'ℹ',
      warning: '⚠'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    // Auto-dismiss
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  // ─── Utility Functions ────────────────────────────────────

  /**
   * Escape HTML to prevent XSS
   */
  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /**
   * Format a date for display
   */
  formatDate(date) {
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  /**
   * Generate a default avatar SVG data URL from a name
   */
  getDefaultAvatar(name) {
    const initial = (name || '?').charAt(0).toUpperCase();
    const hue = name ? name.charCodeAt(0) * 15 % 360 : 200;
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
        <rect width="200" height="200" rx="100" fill="hsl(${hue}, 60%, 25%)"/>
        <text x="100" y="115" text-anchor="middle" fill="hsl(${hue}, 80%, 70%)"
              font-family="Orbitron, sans-serif" font-size="80" font-weight="700">${initial}</text>
      </svg>
    `;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  }
};
