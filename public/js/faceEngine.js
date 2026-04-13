/**
 * Face Detection & Recognition Engine
 * ------------------------------------
 * Wraps face-api.js to provide:
 *   - Model loading with progress tracking
 *   - Real-time face detection from webcam video
 *   - Face recognition (matching against stored descriptors)
 *   - Drawing bounding boxes with names and confidence on canvas overlay
 *   - Snapshot capture for registration
 *
 * Uses the @vladmandic/face-api fork loaded from CDN.
 */

const FaceEngine = {
  // CDN URL for face-api.js model weights
  MODEL_URL: 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1/model',

  // Detection loop state
  isDetecting: false,
  detectionInterval: null,
  detectionIntervalMs: 200, // Run detection every 200ms for performance

  // References to video & canvas elements
  video: null,
  canvas: null,
  ctx: null,

  // Stored face descriptors for recognition
  // Format: [{ name, descriptors: [Float32Array, ...] }]
  storedFaces: [],

  // Callback for when faces are detected
  onDetection: null,

  // Face matcher threshold (lower = stricter matching)
  matchThreshold: 0.6,

  // Throttle history logging (don't log same person every frame)
  lastLoggedFaces: {},
  logCooldownMs: 10000, // Log same person at most once every 10 seconds

  /**
   * Load all required face-api.js models
   * @param {function} onProgress - Callback with progress (0-100)
   * @returns {Promise<void>}
   */
  async loadModels(onProgress) {
    const models = [
      { name: 'SSD MobileNet',    loader: () => faceapi.nets.ssdMobilenetv1.loadFromUri(this.MODEL_URL) },
      { name: 'Face Landmarks',   loader: () => faceapi.nets.faceLandmark68Net.loadFromUri(this.MODEL_URL) },
      { name: 'Face Recognition', loader: () => faceapi.nets.faceRecognitionNet.loadFromUri(this.MODEL_URL) },
      { name: 'Face Expression',  loader: () => faceapi.nets.faceExpressionNet.loadFromUri(this.MODEL_URL) }
    ];

    for (let i = 0; i < models.length; i++) {
      console.log(`Loading model: ${models[i].name}...`);
      await models[i].loader();
      const progress = Math.round(((i + 1) / models.length) * 100);
      if (onProgress) onProgress(progress);
      console.log(`✓ ${models[i].name} loaded (${progress}%)`);
    }

    console.log('All face-api models loaded successfully!');
  },

  /**
   * Set up video and canvas element references
   * @param {HTMLVideoElement} videoEl  - The video element showing webcam
   * @param {HTMLCanvasElement} canvasEl - The overlay canvas for drawing
   */
  setup(videoEl, canvasEl) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
  },

  /**
   * Update the stored faces for recognition matching
   * @param {object[]} users - Array of user objects from the database
   *   Each user: { name: string, descriptors: number[][] }
   */
  updateStoredFaces(users) {
    this.storedFaces = users.map(user => ({
      name: user.name,
      _id: user._id,
      // Convert plain arrays back to Float32Arrays for face-api
      descriptors: user.descriptors.map(d => new Float32Array(d))
    }));
    console.log(`Face database updated: ${this.storedFaces.length} users loaded`);
  },

  /**
   * Start the face detection loop
   * Detects faces every [detectionIntervalMs] milliseconds
   */
  startDetection() {
    if (this.isDetecting) return;
    if (!this.video || !this.canvas) {
      console.error('FaceEngine: video or canvas not set up');
      return;
    }

    this.isDetecting = true;

    // Run detection at a fixed interval for performance
    this.detectionInterval = setInterval(async () => {
      if (!this.isDetecting) return;
      await this.detectFrame();
    }, this.detectionIntervalMs);

    console.log('Face detection started');
  },

  /**
   * Stop the face detection loop
   */
  stopDetection() {
    this.isDetecting = false;
    if (this.detectionInterval) {
      clearInterval(this.detectionInterval);
      this.detectionInterval = null;
    }

    // Clear the canvas
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    console.log('Face detection stopped');
  },

  /**
   * Process a single frame: detect faces, recognize, and draw overlays
   */
  async detectFrame() {
    if (!this.video || this.video.paused || this.video.ended) return;
    if (this.video.videoWidth === 0) return; // Video not ready yet

    // Match canvas size to video dimensions
    const displayWidth = this.video.clientWidth;
    const displayHeight = this.video.clientHeight;

    if (this.canvas.width !== displayWidth || this.canvas.height !== displayHeight) {
      this.canvas.width = displayWidth;
      this.canvas.height = displayHeight;
    }

    try {
      // Detect all faces with landmarks, descriptors, and expressions
      const detections = await faceapi
        .detectAllFaces(this.video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptors()
        .withFaceExpressions();

      // Resize detections to match display size
      const resized = faceapi.resizeResults(detections, {
        width: displayWidth,
        height: displayHeight
      });

      // Clear previous overlays
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      // Process each detected face
      const results = resized.map(detection => {
        const match = this.findBestMatch(detection.descriptor);
        return {
          detection,
          match // { name, confidence } or null
        };
      });

      // Draw bounding boxes and labels
      this.drawResults(results);

      // Invoke callback with detection results
      if (this.onDetection) {
        this.onDetection(results);
      }

    } catch (error) {
      // Silently handle detection errors (can happen if frame changes during detection)
      if (error.message && !error.message.includes('input')) {
        console.warn('Detection frame error:', error.message);
      }
    }
  },

  /**
   * Find the best matching face in the stored database
   * @param {Float32Array} descriptor - 128-dim face descriptor
   * @returns {object|null} { name, confidence, _id } or null if no match
   */
  findBestMatch(descriptor) {
    if (!this.storedFaces.length) return null;

    let bestMatch = null;
    let bestDistance = Infinity;

    this.storedFaces.forEach(user => {
      user.descriptors.forEach(storedDesc => {
        // Calculate Euclidean distance between descriptors
        const distance = faceapi.euclideanDistance(descriptor, storedDesc);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestMatch = { name: user.name, _id: user._id };
        }
      });
    });

    // If distance is below threshold, it's a match
    if (bestDistance < this.matchThreshold) {
      const confidence = 1 - bestDistance; // Convert distance to confidence (0-1)
      return {
        ...bestMatch,
        confidence: Math.max(0, Math.min(1, confidence)),
        distance: bestDistance
      };
    }

    return null; // No match found
  },

  /**
   * Draw face bounding boxes, names, and confidence on the overlay canvas
   * @param {object[]} results - Array of { detection, match }
   */
  drawResults(results) {
    results.forEach(({ detection, match }) => {
      const box = detection.detection.box;

      // ── Draw bounding box ──────────────────────────────
      this.ctx.strokeStyle = match
        ? 'rgba(0, 212, 255, 0.8)'    // Cyan for recognized
        : 'rgba(245, 158, 11, 0.8)';  // Amber for unknown
      this.ctx.lineWidth = 2;

      // Rounded rectangle
      this.roundRect(box.x, box.y, box.width, box.height, 8);
      this.ctx.stroke();

      // Animated corner accents
      const cornerLen = 15;
      this.ctx.lineWidth = 3;
      this.ctx.strokeStyle = match
        ? 'rgba(0, 212, 255, 1)'
        : 'rgba(245, 158, 11, 1)';

      // Top-left corner
      this.drawCorner(box.x, box.y, cornerLen, 'tl');
      // Top-right corner
      this.drawCorner(box.x + box.width, box.y, cornerLen, 'tr');
      // Bottom-left corner
      this.drawCorner(box.x, box.y + box.height, cornerLen, 'bl');
      // Bottom-right corner
      this.drawCorner(box.x + box.width, box.y + box.height, cornerLen, 'br');

      // ── Draw label ──────────────────────────────────────
      const label = match
        ? `${match.name} (${(match.confidence * 100).toFixed(1)}%)`
        : 'Unknown';

      const padding = 6;
      const fontSize = 13;
      this.ctx.font = `600 ${fontSize}px 'Inter', sans-serif`;
      const textWidth = this.ctx.measureText(label).width;

      // Label background
      const labelX = box.x;
      const labelY = box.y - fontSize - padding * 2 - 4;
      const labelW = textWidth + padding * 2;
      const labelH = fontSize + padding * 2;

      this.ctx.fillStyle = match
        ? 'rgba(0, 212, 255, 0.85)'
        : 'rgba(245, 158, 11, 0.85)';
      this.roundRectFill(labelX, labelY, labelW, labelH, 6);

      // Label text
      this.ctx.fillStyle = match
        ? 'rgba(0, 10, 30, 0.95)'
        : 'rgba(30, 10, 0, 0.95)';
      this.ctx.fillText(label, labelX + padding, labelY + padding + fontSize - 2);

      // ── Draw expression (small text below box) ─────────
      // if (detection.expressions) {
      //   const topExpression = Object.entries(detection.expressions)
      //     .sort((a, b) => b[1] - a[1])[0];
      //   if (topExpression) {
      //     this.ctx.font = '500 11px Inter, sans-serif';
      //     this.ctx.fillStyle = 'rgba(200, 220, 255, 0.6)';
      //     this.ctx.fillText(
      //       `${topExpression[0]}: ${(topExpression[1] * 100).toFixed(0)}%`,
      //       box.x, box.y + box.height + 16
      //     );
      //   }
      // }
    });
  },

  /**
   * Draw a corner accent line
   */
  drawCorner(x, y, len, position) {
    this.ctx.beginPath();
    switch (position) {
      case 'tl':
        this.ctx.moveTo(x, y + len);
        this.ctx.lineTo(x, y);
        this.ctx.lineTo(x + len, y);
        break;
      case 'tr':
        this.ctx.moveTo(x - len, y);
        this.ctx.lineTo(x, y);
        this.ctx.lineTo(x, y + len);
        break;
      case 'bl':
        this.ctx.moveTo(x, y - len);
        this.ctx.lineTo(x, y);
        this.ctx.lineTo(x + len, y);
        break;
      case 'br':
        this.ctx.moveTo(x - len, y);
        this.ctx.lineTo(x, y);
        this.ctx.lineTo(x, y - len);
        break;
    }
    this.ctx.stroke();
  },

  /**
   * Draw a rounded rectangle (stroke only)
   */
  roundRect(x, y, w, h, r) {
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.lineTo(x + w - r, y);
    this.ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    this.ctx.lineTo(x + w, y + h - r);
    this.ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.ctx.lineTo(x + r, y + h);
    this.ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    this.ctx.lineTo(x, y + r);
    this.ctx.quadraticCurveTo(x, y, x + r, y);
    this.ctx.closePath();
  },

  /**
   * Draw a filled rounded rectangle
   */
  roundRectFill(x, y, w, h, r) {
    this.roundRect(x, y, w, h, r);
    this.ctx.fill();
  },

  /**
   * Capture a snapshot from the current video frame
   * @param {number} size - Output image size (square)
   * @returns {string} Base64 encoded JPEG image data
   */
  captureSnapshot(size = 200) {
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = size;
    tmpCanvas.height = size;
    const tmpCtx = tmpCanvas.getContext('2d');

    // Calculate crop area to get square center portion of video
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    const cropSize = Math.min(vw, vh);
    const sx = (vw - cropSize) / 2;
    const sy = (vh - cropSize) / 2;

    tmpCtx.drawImage(this.video, sx, sy, cropSize, cropSize, 0, 0, size, size);

    return tmpCanvas.toDataURL('image/jpeg', 0.8);
  },

  /**
   * Capture a face-specific snapshot (cropped to face region)
   * @param {object} detection - Face detection with box
   * @returns {string} Base64 encoded JPEG of just the face
   */
  captureFaceSnapshot(detection) {
    if (!detection) return this.captureSnapshot();

    const box = detection.detection.box;
    const tmpCanvas = document.createElement('canvas');
    const size = 200;
    tmpCanvas.width = size;
    tmpCanvas.height = size;
    const tmpCtx = tmpCanvas.getContext('2d');

    // Calculate source coordinates in actual video dimensions
    const scaleX = this.video.videoWidth / this.video.clientWidth;
    const scaleY = this.video.videoHeight / this.video.clientHeight;

    // Expand the box slightly for better framing
    const padding = 0.3;
    const sx = Math.max(0, (box.x - box.width * padding) * scaleX);
    const sy = Math.max(0, (box.y - box.height * padding) * scaleY);
    const sw = Math.min(this.video.videoWidth - sx, box.width * (1 + padding * 2) * scaleX);
    const sh = Math.min(this.video.videoHeight - sy, box.height * (1 + padding * 2) * scaleY);

    tmpCtx.drawImage(this.video, sx, sy, sw, sh, 0, 0, size, size);

    return tmpCanvas.toDataURL('image/jpeg', 0.8);
  },

  /**
   * Check if a face should be logged to history
   * Implements cooldown to avoid spamming history with same person
   * @param {string} name - Person's name
   * @returns {boolean} Whether this recognition should be logged
   */
  shouldLogFace(name) {
    const now = Date.now();
    const lastLogged = this.lastLoggedFaces[name];

    if (!lastLogged || (now - lastLogged) > this.logCooldownMs) {
      this.lastLoggedFaces[name] = now;
      return true;
    }

    return false;
  }
};
