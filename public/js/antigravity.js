/**
 * Anti-Gravity Physics Engine
 * ---------------------------
 * Creates the floating, reactive UI effect:
 *   - Elements with [data-float] attribute react to mouse movement
 *   - data-float-weight controls how heavy the element feels (1-10)
 *   - Ambient particle system adds atmosphere
 *   - Smooth lerp-based animation at 60fps
 */

const AntiGravity = {
  // Mouse state
  mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  targetMouse: { x: window.innerWidth / 2, y: window.innerHeight / 2 },

  // All floating elements
  elements: [],

  // Particle system
  particles: [],
  particleCanvas: null,
  particleCtx: null,

  // Animation frame ID
  animationId: null,
  isRunning: false,

  /**
   * Initialize the anti-gravity system
   * Finds all [data-float] elements and starts the animation loop
   */
  init() {
    // Set up mouse/touch tracking
    window.addEventListener('mousemove', (e) => {
      this.targetMouse.x = e.clientX;
      this.targetMouse.y = e.clientY;
    });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        this.targetMouse.x = e.touches[0].clientX;
        this.targetMouse.y = e.touches[0].clientY;
      }
    });

    // Set up particle canvas
    this.particleCanvas = document.getElementById('particle-canvas');
    if (this.particleCanvas) {
      this.particleCtx = this.particleCanvas.getContext('2d');
      this.resizeCanvas();
      window.addEventListener('resize', () => this.resizeCanvas());
      this.initParticles();
    }

    // Find and register all floating elements
    this.registerElements();

    // Start the animation loop
    this.start();
  },

  /**
   * Find all elements with [data-float] attribute and cache them
   */
  registerElements() {
    const els = document.querySelectorAll('[data-float]');
    this.elements = Array.from(els).map(el => ({
      dom: el,
      // Weight: higher = less reactive to mouse (heavier objects move less)
      weight: parseFloat(el.dataset.floatWeight) || 5,
      // Current transform offsets (for smooth interpolation)
      currentX: 0,
      currentY: 0,
      // Unique phase offset for idle floating animation
      phase: Math.random() * Math.PI * 2,
      // Idle float amplitude (in pixels)
      amplitude: 3 + Math.random() * 5,
      // Cache the element's original CSS transform (e.g. translateX(-50%) on navbar)
      baseTransform: this.getBaseTransform(el)
    }));
  },

  /**
   * Get the element's original CSS transform (if any)
   * Needed to preserve transforms like translateX(-50%) for centering
   */
  getBaseTransform(el) {
    // Check the computed style transform from inline/stylesheet
    const cs = window.getComputedStyle(el);
    const t = cs.transform;
    // matrix(1,0,0,1,0,0) is the identity — means no custom transform
    if (!t || t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)') {
      return '';
    }
    return t;
  },

  /**
   * Re-register floating elements (call after DOM changes)
   */
  refresh() {
    this.registerElements();
  },

  /**
   * Resize particle canvas to fill viewport
   */
  resizeCanvas() {
    if (!this.particleCanvas) return;
    this.particleCanvas.width = window.innerWidth;
    this.particleCanvas.height = window.innerHeight;
  },

  /**
   * Create initial particle pool
   */
  initParticles() {
    const count = Math.min(60, Math.floor(window.innerWidth * window.innerHeight / 20000));
    this.particles = [];

    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        radius: 1 + Math.random() * 2,
        opacity: 0.1 + Math.random() * 0.3,
        // Color: cyan or purple tint
        hue: Math.random() > 0.5 ? 190 : 270,
        phase: Math.random() * Math.PI * 2
      });
    }
  },

  /**
   * Start the animation loop
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  },

  /**
   * Stop the animation loop
   */
  stop() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  },

  /**
   * Main animation loop — 60fps
   * Updates floating elements and particles each frame
   */
  animate() {
    if (!this.isRunning) return;

    const time = performance.now() / 1000;

    // Smooth mouse interpolation (lerp)
    this.mouse.x += (this.targetMouse.x - this.mouse.x) * 0.08;
    this.mouse.y += (this.targetMouse.y - this.mouse.y) * 0.08;

    // Center of screen
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;

    // Mouse offset from center (normalized to -1..1)
    const offsetX = (this.mouse.x - centerX) / centerX;
    const offsetY = (this.mouse.y - centerY) / centerY;

    // ── Update floating elements ──────────────────────────
    this.elements.forEach(el => {
      // Calculate target offset based on mouse position and element weight
      // Heavier elements move less (divide by weight)
      const maxMove = 15; // Max pixels of movement
      const targetX = -(offsetX * maxMove) / el.weight;
      const targetY = -(offsetY * maxMove) / el.weight;

      // Add idle floating animation (sine wave)
      const idleY = Math.sin(time * 0.8 + el.phase) * el.amplitude / el.weight;
      const idleX = Math.cos(time * 0.6 + el.phase) * (el.amplitude * 0.3) / el.weight;

      // Smooth interpolation to target
      el.currentX += ((targetX + idleX) - el.currentX) * 0.06;
      el.currentY += ((targetY + idleY) - el.currentY) * 0.06;

      // Apply transform (GPU-accelerated) — preserve base transform
      const floatTransform = `translate3d(${el.currentX}px, ${el.currentY}px, 0)`;
      el.dom.style.transform = el.baseTransform
        ? `${el.baseTransform} ${floatTransform}`
        : floatTransform;
    });

    // ── Update and draw particles ─────────────────────────
    this.updateParticles(time);

    // Next frame
    this.animationId = requestAnimationFrame(() => this.animate());
  },

  /**
   * Update particle positions and draw them
   * @param {number} time - Current time in seconds
   */
  updateParticles(time) {
    if (!this.particleCtx) return;

    const ctx = this.particleCtx;
    const w = this.particleCanvas.width;
    const h = this.particleCanvas.height;

    // Clear canvas
    ctx.clearRect(0, 0, w, h);

    this.particles.forEach(p => {
      // Mouse influence on particles (gentle push away)
      const dx = p.x - this.mouse.x;
      const dy = p.y - this.mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 150) {
        // Particles near mouse get pushed away gently
        const force = (150 - dist) / 150 * 0.5;
        p.vx += (dx / dist) * force * 0.1;
        p.vy += (dy / dist) * force * 0.1;
      }

      // Apply velocity
      p.x += p.vx;
      p.y += p.vy;

      // Gentle dampening
      p.vx *= 0.99;
      p.vy *= 0.99;

      // Add slight drift
      p.vx += (Math.random() - 0.5) * 0.02;
      p.vy += (Math.random() - 0.5) * 0.02;

      // Wrap around screen edges
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;
      if (p.y < -10) p.y = h + 10;
      if (p.y > h + 10) p.y = -10;

      // Pulsing opacity
      const pulse = Math.sin(time * 1.5 + p.phase) * 0.15;
      const alpha = Math.max(0.05, p.opacity + pulse);

      // Draw particle
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${alpha})`;
      ctx.fill();

      // Draw subtle glow
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 3, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${alpha * 0.15})`;
      ctx.fill();
    });

    // Draw connection lines between nearby particles
    for (let i = 0; i < this.particles.length; i++) {
      for (let j = i + 1; j < this.particles.length; j++) {
        const a = this.particles[i];
        const b = this.particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 120) {
          const alpha = (1 - dist / 120) * 0.08;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(100, 200, 255, ${alpha})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }
};
