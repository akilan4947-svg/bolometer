"use strict";

(() => {
  const BASE_WIDTH = 960;
  const BASE_HEIGHT = 540;
  const MAX_DELTA_SECONDS = 0.05;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const statusEl = document.getElementById("status-text");
  const scoreEl = document.getElementById("score-text");
  const fpsEl = document.getElementById("fps-text");
  const toggleBtn = document.getElementById("toggle-btn");
  const resetBtn = document.getElementById("reset-btn");

  /**
   * Central game state for Fjord Bolometer.
   */
  function createInitialState() {
    return {
      running: true,
      elapsedTime: 0,
      score: 0,
      temperature: 0.5, // Normalized bolometer reading (0.0 - 1.0)
      lastFrameTime: 0,
      fpsTimer: 0,
      frameCount: 0,
      fps: 0,
      viewport: {
        width: BASE_WIDTH,
        height: BASE_HEIGHT,
        dpr: 1,
      },
      rafId: null,
    };
  }

  let state = createInitialState();

  /**
   * Resize the canvas to match its CSS container with devicePixelRatio scaling.
   */
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    state.viewport.width = width;
    state.viewport.height = height;
    state.viewport.dpr = dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Update simulation state.
   */
  function update(dt) {
    state.elapsedTime += dt;
    // Gentle oscillating baseline reading to verify the animation loop is alive.
    state.temperature = 0.5 + 0.35 * Math.sin(state.elapsedTime * 1.6);
  }

  /**
   * Draw the fjord backdrop and placeholder bolometer readout.
   */
  function render() {
    const { width, height } = state.viewport;
    ctx.clearRect(0, 0, width, height);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.65);
    sky.addColorStop(0, "#0b1a2a");
    sky.addColorStop(0.6, "#16354d");
    sky.addColorStop(1, "#2a5d73");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Distant fjord peaks
    drawMountainLayer(width, height, height * 0.58, "#102436", [
      [0, 0.25],
      [0.18, -0.18],
      [0.34, 0.06],
      [0.52, -0.24],
      [0.7, 0.04],
      [0.86, -0.14],
      [1, 0.12],
    ]);

    // Water surface
    const waterTop = height * 0.62;
    const water = ctx.createLinearGradient(0, waterTop, 0, height);
    water.addColorStop(0, "#123447");
    water.addColorStop(1, "#081724");
    ctx.fillStyle = water;
    ctx.fillRect(0, waterTop, width, height - waterTop);

    // Subtle animated water shimmer line
    ctx.strokeStyle = "rgba(78, 205, 196, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const waveY =
        waterTop + Math.sin(x * 0.025 + state.elapsedTime * 2.2) * 3;
      if (x === 0) {
        ctx.moveTo(x, waveY);
      } else {
        ctx.lineTo(x, waveY);
      }
    }
    ctx.stroke();

    // Minimal bolometer gauge bar
    drawBolometerGauge(width, height, state.temperature);

    // Center status banner when paused
    if (!state.running) {
      ctx.fillStyle = "rgba(8, 17, 26, 0.55)";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#e6f0f7";
      ctx.font = `600 ${Math.max(18, Math.round(height * 0.055))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUSED", width / 2, height / 2);
    }
  }

  function drawMountainLayer(width, height, baseY, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (const [nx, ny] of points) {
      ctx.lineTo(nx * width, baseY + ny * height * 0.5);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawBolometerGauge(width, height, value) {
    const gaugeWidth = Math.min(280, width * 0.45);
    const gaugeHeight = 14;
    const x = (width - gaugeWidth) / 2;
    const y = height * 0.8;

    ctx.fillStyle = "rgba(18, 35, 52, 0.85)";
    ctx.strokeStyle = "#4ecdc4";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, gaugeWidth, gaugeHeight);
    ctx.strokeRect(x, y, gaugeWidth, gaugeHeight);

    const fillWidth = Math.max(0, Math.min(1, value)) * (gaugeWidth - 4);
    ctx.fillStyle = "#4ecdc4";
    ctx.fillRect(x + 2, y + 2, fillWidth, gaugeHeight - 4);

    ctx.fillStyle = "#cde3f0";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      `Bolometer Flux: ${(value * 100).toFixed(0)}%`,
      width / 2,
      y - 6
    );
  }

  function syncHud() {
    statusEl.textContent = state.running ? "Running" : "Paused";
    scoreEl.textContent = `Score: ${state.score}`;
    fpsEl.textContent = `FPS: ${state.fps}`;
    toggleBtn.textContent = state.running ? "Pause" : "Resume";
  }

  /**
   * Main animation loop driven by requestAnimationFrame.
   */
  function loop(timestamp) {
    if (!state.lastFrameTime) {
      state.lastFrameTime = timestamp;
    }

    const rawDelta = (timestamp - state.lastFrameTime) / 1000;
    const dt = Math.min(Math.max(rawDelta, 0), MAX_DELTA_SECONDS);
    state.lastFrameTime = timestamp;

    state.frameCount += 1;
    state.fpsTimer += rawDelta;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
      syncHud();
    }

    if (state.running) {
      update(dt);
    }

    render();
    state.rafId = window.requestAnimationFrame(loop);
  }

  function togglePause() {
    state.running = !state.running;
    state.lastFrameTime = 0;
    syncHud();
  }

  function resetGame() {
    const previousRafId = state.rafId;
    if (previousRafId !== null) {
      window.cancelAnimationFrame(previousRafId);
    }
    state = createInitialState();
    resizeCanvas();
    syncHud();
    render();
    state.rafId = window.requestAnimationFrame(loop);
  }

  window.addEventListener("resize", () => {
    resizeCanvas();
    render();
  });
  toggleBtn.addEventListener("click", togglePause);
  resetBtn.addEventListener("click", resetGame);

  // Initialize and start the game loop.
  resizeCanvas();
  syncHud();
  render();
  state.rafId = window.requestAnimationFrame(loop);
})();
