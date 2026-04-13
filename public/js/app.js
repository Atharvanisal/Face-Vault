/**
 * Main Application Orchestrator
 * -----------------------------
 * Ties together all modules (FaceEngine, AntiGravity, UI, API).
 *
 * Handles:
 *   - App initialization and model loading
 *   - Camera start/stop lifecycle
 *   - Face detection callback processing
 *   - Face registration workflow
 *   - Data synchronization with the backend
 *   - Event delegation for all user interactions
 */

const App = {
  // Application state
  state: {
    cameraStream: null,     // MediaStream object
    isCameraActive: false,
    registeredUsers: [],    // Cached user data from backend
    currentDetections: [],  // Latest detection results
    pendingSnapshot: null,  // Snapshot data for registration
    pendingDescriptor: null // Face descriptor for registration
  },

  /**
   * Initialize the entire application
   * Called on DOMContentLoaded
   */
  async init() {
    console.log('🚀 FaceVault initializing...');

    // Initialize UI module
    UI.init();

    // Initialize Anti-Gravity effects
    AntiGravity.init();

    // Set up event listeners
    this.bindEvents();

    // Load face-api models with progress tracking
    try {
      await FaceEngine.loadModels((progress) => {
        UI.updateLoadingProgress(progress);
      });

      // Set up face engine
      FaceEngine.setup(
        document.getElementById('video-feed'),
        document.getElementById('overlay-canvas')
      );

      // Set detection callback
      FaceEngine.onDetection = (results) => this.handleDetections(results);

      // Load registered users from backend
      await this.loadRegisteredUsers();

      // Hide loading screen and show the app
      setTimeout(() => {
        UI.hideLoadingScreen();
      }, 500);

      console.log('✅ FaceVault ready!');

    } catch (error) {
      console.error('❌ Failed to initialize:', error);
      UI.updateLoadingProgress(0);
      document.getElementById('load-progress-text').textContent = 'Failed to load models. Please refresh.';
    }
  },

  /**
   * Bind all UI event listeners
   * Uses event delegation where possible
   */
  bindEvents() {
    // ── Navigation ───────────────────────────────────────
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.view;
        if (view) {
          UI.showView(view);
          // Refresh data when switching views
          if (view === 'dashboard') this.refreshDashboard();
          if (view === 'history') this.refreshHistory();
        }
      });
    });

    // ── Theme Toggle ─────────────────────────────────────
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => UI.toggleTheme());
    }

    // ── Camera Controls ──────────────────────────────────
    const btnStart = document.getElementById('btn-start-camera');
    const btnStop = document.getElementById('btn-stop-camera');
    const btnRegister = document.getElementById('btn-register');

    if (btnStart) btnStart.addEventListener('click', () => this.startCamera());
    if (btnStop) btnStop.addEventListener('click', () => this.stopCamera());
    if (btnRegister) btnRegister.addEventListener('click', () => this.openRegistration());

    // ── Registration Modal ───────────────────────────────
    const modalClose = document.getElementById('modal-close');
    const btnSave = document.getElementById('btn-save-face');
    const btnCancel = document.getElementById('btn-cancel-register');

    if (modalClose) modalClose.addEventListener('click', () => UI.hideRegisterModal());
    if (btnCancel) btnCancel.addEventListener('click', () => UI.hideRegisterModal());
    if (btnSave) btnSave.addEventListener('click', () => this.saveFace());

    // Close modal on overlay click
    const modalOverlay = document.getElementById('register-modal');
    if (modalOverlay) {
      modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) UI.hideRegisterModal();
      });
    }

    // Save on Enter key in name input
    const nameInput = document.getElementById('register-name');
    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.saveFace();
      });
    }

    // ── History Controls ─────────────────────────────────
    const btnClearHistory = document.getElementById('btn-clear-history');
    if (btnClearHistory) {
      btnClearHistory.addEventListener('click', () => this.clearHistory());
    }
  },

  // ─── Camera Lifecycle ──────────────────────────────────────

  /**
   * Start the webcam and begin face detection
   */
  async startCamera() {
    try {
      // Request webcam access
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user' // Front camera
        },
        audio: false
      });

      this.state.cameraStream = stream;
      this.state.isCameraActive = true;

      // Attach stream to video element
      const video = document.getElementById('video-feed');
      video.srcObject = stream;

      // Wait for video to be ready
      await new Promise((resolve) => {
        video.onloadedmetadata = () => {
          video.play();
          resolve();
        };
      });

      // Start detection loop
      FaceEngine.startDetection();
      UI.setCameraState(true);
      UI.showToast('Camera activated', 'success');

    } catch (error) {
      console.error('Camera error:', error);

      if (error.name === 'NotAllowedError') {
        UI.showToast('Camera access denied. Please allow camera permissions.', 'error');
      } else if (error.name === 'NotFoundError') {
        UI.showToast('No camera found. Please connect a webcam.', 'error');
      } else {
        UI.showToast(`Camera error: ${error.message}`, 'error');
      }
    }
  },

  /**
   * Stop the webcam and face detection
   */
  stopCamera() {
    // Stop detection
    FaceEngine.stopDetection();

    // Stop all video tracks
    if (this.state.cameraStream) {
      this.state.cameraStream.getTracks().forEach(track => track.stop());
      this.state.cameraStream = null;
    }

    // Clear video source
    const video = document.getElementById('video-feed');
    if (video) video.srcObject = null;

    this.state.isCameraActive = false;
    this.state.currentDetections = [];

    UI.setCameraState(false);
    UI.setFaceCount(0);
    UI.updateDetectionInfo([]);
    UI.showToast('Camera stopped', 'info');
  },

  // ─── Face Detection Handling ───────────────────────────────

  /**
   * Handle face detection results from FaceEngine
   * Called each time faces are detected in a frame
   * @param {object[]} results - Array of { detection, match }
   */
  handleDetections(results) {
    this.state.currentDetections = results;

    // Update UI
    UI.setFaceCount(results.length);
    UI.updateDetectionInfo(results);

    // Log recognized faces to history (with cooldown)
    results.forEach(({ detection, match }) => {
      if (match && FaceEngine.shouldLogFace(match.name)) {
        const thumbnail = FaceEngine.captureFaceSnapshot(detection);
        API.logRecognition(match.name, match.confidence, thumbnail)
          .catch(err => console.warn('Failed to log recognition:', err));
      }
    });
  },

  // ─── Face Registration ─────────────────────────────────────

  /**
   * Open the registration workflow:
   * 1. Capture a snapshot from current video frame
   * 2. Get face descriptor for the detected face
   * 3. Open the modal for name input
   */
  async openRegistration() {
    if (!this.state.isCameraActive) {
      UI.showToast('Start the camera first', 'warning');
      return;
    }

    // Try to get the current face detection
    if (this.state.currentDetections.length === 0) {
      UI.showToast('No face detected. Make sure your face is visible to the camera.', 'warning');
      return;
    }

    // Use the first detected face
    const firstResult = this.state.currentDetections[0];
    const descriptor = firstResult.detection.descriptor;
    const snapshot = FaceEngine.captureFaceSnapshot(firstResult.detection);

    // Store for saving later
    this.state.pendingDescriptor = Array.from(descriptor); // Convert Float32Array to plain array
    this.state.pendingSnapshot = snapshot;

    // Show the modal
    const previewCanvas = document.getElementById('face-preview');
    UI.showRegisterModal(snapshot, previewCanvas);
  },

  /**
   * Save the registered face to the backend
   * Called when user clicks "Save Face" in the modal
   */
  async saveFace() {
    const nameInput = document.getElementById('register-name');
    const name = nameInput ? nameInput.value.trim() : '';

    if (!name) {
      UI.showToast('Please enter a name', 'warning');
      return;
    }

    if (!this.state.pendingDescriptor) {
      UI.showToast('No face data captured. Try again.', 'error');
      return;
    }

    try {
      // Save to backend
      const result = await API.registerFace(
        name,
        [this.state.pendingDescriptor], // Array of descriptors
        this.state.pendingSnapshot
      );

      if (result.success) {
        const msg = result.updated
          ? `Updated face data for "${name}"`
          : `Registered "${name}" successfully!`;
        UI.showToast(msg, 'success');

        // Close modal and refresh data
        UI.hideRegisterModal();
        await this.loadRegisteredUsers();

        // Clear pending data
        this.state.pendingDescriptor = null;
        this.state.pendingSnapshot = null;
      }

    } catch (error) {
      UI.showToast(`Failed to save: ${error.message}`, 'error');
    }
  },

  // ─── Data Loading ──────────────────────────────────────────

  /**
   * Load all registered users from the backend
   * Updates FaceEngine's stored faces for recognition matching
   */
  async loadRegisteredUsers() {
    try {
      const result = await API.getFaces();
      if (result.success) {
        this.state.registeredUsers = result.data;
        // Update the face engine's matching database
        FaceEngine.updateStoredFaces(result.data);
      }
    } catch (error) {
      console.warn('Failed to load registered users:', error);
    }
  },

  /**
   * Refresh the dashboard view with latest data
   */
  async refreshDashboard() {
    await this.loadRegisteredUsers();
    UI.renderDashboard(this.state.registeredUsers, (id) => this.deleteUser(id));
  },

  /**
   * Refresh the history view with latest data
   */
  async refreshHistory() {
    try {
      const result = await API.getHistory();
      if (result.success) {
        UI.renderHistory(result.data);
      }
    } catch (error) {
      console.warn('Failed to load history:', error);
      UI.renderHistory([]);
    }
  },

  // ─── User Management ──────────────────────────────────────

  /**
   * Delete a registered user
   * @param {string} id - User database ID
   */
  async deleteUser(id) {
    try {
      const result = await API.deleteFace(id);
      if (result.success) {
        UI.showToast('User removed', 'success');
        await this.refreshDashboard();
      }
    } catch (error) {
      UI.showToast(`Failed to remove user: ${error.message}`, 'error');
    }
  },

  /**
   * Clear all recognition history
   */
  async clearHistory() {
    try {
      const result = await API.clearHistory();
      if (result.success) {
        UI.showToast('History cleared', 'success');
        await this.refreshHistory();
      }
    } catch (error) {
      UI.showToast(`Failed to clear history: ${error.message}`, 'error');
    }
  }
};

// ─── Bootstrap ───────────────────────────────────────────────
// Wait for both DOM and face-api.js to be ready
document.addEventListener('DOMContentLoaded', () => {
  // face-api.js is loaded with defer, so it should be available
  // But let's wait a tick to be safe
  const checkReady = setInterval(() => {
    if (typeof faceapi !== 'undefined') {
      clearInterval(checkReady);
      App.init();
    }
  }, 100);

  // Timeout after 15 seconds
  setTimeout(() => {
    clearInterval(checkReady);
    if (typeof faceapi === 'undefined') {
      document.getElementById('load-progress-text').textContent =
        'Failed to load face-api.js. Check your internet connection.';
    }
  }, 15000);
});
