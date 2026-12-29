"use strict";

(() => {
  const BASE_WIDTH = 960;
  const BASE_HEIGHT = 540;
  const MAX_DELTA_SECONDS = 0.05;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const statusEl = document.getElementById("status-text");
  const levelEl = document.getElementById("level-text");
  const scoreEl = document.getElementById("score-text");
  const fpsEl = document.getElementById("fps-text");
  const menuBtn = document.getElementById("menu-btn");
  const toggleBtn = document.getElementById("toggle-btn");
  const resetBtn = document.getElementById("reset-btn");

  const mainMenuEl = document.getElementById("main-menu");
  const levelMenuEl = document.getElementById("level-menu");
  const howToPlayMenuEl = document.getElementById("how-to-play-menu");

  const playBtn = document.getElementById("play-btn");
  const levelSelectBtn = document.getElementById("level-select-btn");
  const howToPlayBtn = document.getElementById("how-to-play-btn");
  const levelBackBtn = document.getElementById("level-back-btn");
  const levelPlayBtn = document.getElementById("level-play-btn");
  const howBackBtn = document.getElementById("how-back-btn");
  const levelButtons = Array.from(document.querySelectorAll(".level-btn"));

  /**
   * Create a deterministic starfield and floating ice formations.
   */
  function createEnvironment() {
    const stars = [];
    for (let i = 0; i < 90; i += 1) {
      stars.push({
        nx: ((i * 73.13) % 100) / 100,
        ny: ((i * 37.91) % 58) / 100,
        radius: 0.6 + ((i * 19) % 10) * 0.14,
        phase: i * 0.9,
        speed: 0.8 + ((i * 11) % 7) * 0.25,
        tint: i % 5 === 0 ? "#9be7ff" : i % 7 === 0 ? "#b7c9ff" : "#e8f4ff",
      });
    }

    const iceFormations = [
      { nx: 0.18, ny: 0.34, scale: 0.9, speed: 0.65, phase: 0.2 },
      { nx: 0.82, ny: 0.28, scale: 1.05, speed: 0.55, phase: 1.8 },
      { nx: 0.31, ny: 0.24, scale: 0.55, speed: 0.8, phase: 3.1 },
      { nx: 0.72, ny: 0.42, scale: 0.65, speed: 0.72, phase: 4.5 },
      { nx: 0.5, ny: 0.19, scale: 0.45, speed: 0.5, phase: 2.4 },
    ];

    return { stars, iceFormations };
  }

  /**
   * Central game state for Fjord Bolometer.
   */
  function createInitialState(selectedLevel = 1) {
    return {
      screen: "menu", // "menu" | "levels" | "how" | "playing"
      running: false, // Game starts only when the player selects Play Game
      level: selectedLevel,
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
      environment: createEnvironment(),
      rafId: null,
    };
  }

  let state = createInitialState();

  /**
   * Switch between menu overlays and active gameplay.
   */
  function setScreen(screenName) {
    state.screen = screenName;
    mainMenuEl.classList.toggle("hidden", screenName !== "menu");
    levelMenuEl.classList.toggle("hidden", screenName !== "levels");
    howToPlayMenuEl.classList.toggle("hidden", screenName !== "how");

    const inGame = screenName === "playing";
    menuBtn.classList.toggle("hidden", !inGame);
    toggleBtn.disabled = !inGame;
    resetBtn.disabled = !inGame;

    if (!inGame) {
      state.running = false;
    }

    syncHud();
  }

  function startGame() {
    state.score = 0;
    state.temperature = 0.5;
    state.running = true;
    state.lastFrameTime = 0;
    setScreen("playing");
  }

  function selectLevel(levelNumber) {
    state.level = levelNumber;
    for (const btn of levelButtons) {
      const isSelected = Number(btn.dataset.level) === levelNumber;
      btn.classList.toggle("selected", isSelected);
    }
    syncHud();
  }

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
   * Update background animation and active gameplay state.
   */
  function update(dt) {
    // Keep the fjord background gently animated on menu screens too.
    if (state.screen !== "playing" || state.running) {
      state.elapsedTime += dt;
    }

    if (state.screen === "playing" && state.running) {
      const levelSpeed = 1.4 + (state.level - 1) * 0.45;
      state.temperature = 0.5 + 0.35 * Math.sin(state.elapsedTime * levelSpeed);
    }
  }

  /**
   * Draw the dark futuristic fjord environment and bolometer readout.
   */
  function render() {
    const { width, height } = state.viewport;
    ctx.clearRect(0, 0, width, height);

    // Deep space-fjord sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#040812");
    sky.addColorStop(0.42, "#0a1728");
    sky.addColorStop(0.68, "#122b40");
    sky.addColorStop(1, "#060f1a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    drawStars(width, height);
    drawCelestialGlow(width, height);
    drawAurora(width, height);

    // Distant fjord ridge silhouettes
    drawMountainLayer(width, height, height * 0.56, "#091523", [
      [0, 0.08],
      [0.14, -0.26],
      [0.29, -0.02],
      [0.41, -0.14],
      [0.5, 0.16],
      [0.61, -0.18],
      [0.74, 0.02],
      [0.88, -0.28],
      [1, 0.06],
    ]);

    // Atmospheric mist separating the background from the gameplay corridor
    const mist = ctx.createLinearGradient(0, height * 0.42, 0, height * 0.68);
    mist.addColorStop(0, "rgba(78, 205, 196, 0)");
    mist.addColorStop(0.55, "rgba(78, 205, 196, 0.12)");
    mist.addColorStop(1, "rgba(18, 43, 64, 0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.42, width, height * 0.26);

    // Floating crystalline ice formations in the upper/side space
    drawFloatingIce(width, height);

    // Narrow glacier channel walls framing the central playable corridor
    drawGlacierChannel(width, height);

    // Dark fjord water / reflection floor in the center corridor
    drawWaterReflection(width, height);

    // Show the bolometer gauge only during active gameplay
    if (state.screen === "playing") {
      drawBolometerGauge(width, height, state.temperature);

      if (!state.running) {
        ctx.fillStyle = "rgba(4, 8, 18, 0.58)";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = "#e6f0f7";
        ctx.font = `600 ${Math.max(18, Math.round(height * 0.055))}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("PAUSED", width / 2, height / 2);
      }
    }
  }

  function drawStars(width, height) {
    for (const star of state.environment.stars) {
      const twinkle =
        0.35 + 0.65 * Math.abs(Math.sin(state.elapsedTime * star.speed + star.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.tint;
      ctx.beginPath();
      ctx.arc(star.nx * width, star.ny * height, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawCelestialGlow(width, height) {
    const cx = width * 0.5;
    const cy = height * 0.27;
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, height * 0.34);
    halo.addColorStop(0, "rgba(155, 231, 255, 0.22)");
    halo.addColorStop(0.35, "rgba(78, 205, 196, 0.1)");
    halo.addColorStop(1, "rgba(4, 8, 18, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, height * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(210, 240, 255, 0.16)";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(14, height * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAurora(width, height) {
    ctx.save();
    for (let band = 0; band < 2; band += 1) {
      const baseY = height * (0.18 + band * 0.08);
      const grad = ctx.createLinearGradient(0, baseY - 36, 0, baseY + 46);
      grad.addColorStop(0, "rgba(78, 205, 196, 0)");
      grad.addColorStop(
        0.5,
        band === 0 ? "rgba(78, 205, 196, 0.11)" : "rgba(108, 156, 255, 0.09)"
      );
      grad.addColorStop(1, "rgba(78, 205, 196, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= width; x += 24) {
        const wave =
          Math.sin(x * 0.006 + state.elapsedTime * (0.35 + band * 0.15) + band) * 18 +
          Math.cos(x * 0.014 - state.elapsedTime * 0.2) * 8;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(width, baseY + 56);
      ctx.lineTo(0, baseY + 56);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFloatingIce(width, height) {
    const baseSize = Math.min(width, height) * 0.075;
    for (const ice of state.environment.iceFormations) {
      const bob = Math.sin(state.elapsedTime * ice.speed + ice.phase) * 7;
      const x = ice.nx * width;
      const y = ice.ny * height + bob;
      const s = baseSize * ice.scale;

      ctx.save();
      ctx.translate(x, y);

      const glow = ctx.createRadialGradient(0, s * 0.2, 2, 0, s * 0.2, s * 1.15);
      glow.addColorStop(0, "rgba(78, 205, 196, 0.16)");
      glow.addColorStop(1, "rgba(78, 205, 196, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, s * 0.2, s * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#142c44";
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.72);
      ctx.lineTo(s * 0.85, -s * 0.1);
      ctx.lineTo(s * 0.45, s * 0.68);
      ctx.lineTo(-s * 0.35, s * 0.54);
      ctx.lineTo(-s * 0.82, -s * 0.18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(130, 215, 238, 0.34)";
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.72);
      ctx.lineTo(s * 0.85, -s * 0.1);
      ctx.lineTo(0, s * 0.08);
      ctx.lineTo(-s * 0.82, -s * 0.18);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(120, 230, 230, 0.55)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-s * 0.82, -s * 0.18);
      ctx.lineTo(0, -s * 0.72);
      ctx.lineTo(s * 0.85, -s * 0.1);
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawGlacierChannel(width, height) {
    const channelLeft = [
      [0, height * 0.14],
      [width * 0.08, height * 0.26],
      [width * 0.16, height * 0.48],
      [width * 0.24, height * 0.62],
      [width * 0.18, height * 0.78],
      [width * 0.12, height],
      [0, height],
    ];

    const channelRight = [
      [width, height * 0.12],
      [width * 0.92, height * 0.28],
      [width * 0.84, height * 0.48],
      [width * 0.76, height * 0.62],
      [width * 0.82, height * 0.78],
      [width * 0.88, height],
      [width, height],
    ];

    for (const [points, isLeft] of [
      [channelLeft, true],
      [channelRight, false],
    ]) {
      const cliffGrad = ctx.createLinearGradient(
        isLeft ? 0 : width,
        0,
        isLeft ? width * 0.25 : width * 0.75,
        height
      );
      cliffGrad.addColorStop(0, "#0b1929");
      cliffGrad.addColorStop(0.55, "#10273d");
      cliffGrad.addColorStop(1, "#07131f");

      ctx.fillStyle = cliffGrad;
      ctx.beginPath();
      points.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(78, 205, 196, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < points.length - 1; i += 1) {
        const [px, py] = points[i];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    const pulse = 0.2 + 0.18 * Math.sin(state.elapsedTime * 2.4);
    ctx.strokeStyle = `rgba(78, 205, 196, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.moveTo(width * 0.24, height * 0.62);
    ctx.lineTo(width * 0.15, height);
    ctx.moveTo(width * 0.76, height * 0.62);
    ctx.lineTo(width * 0.85, height);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawWaterReflection(width, height) {
    const waterTop = height * 0.62;
    const water = ctx.createLinearGradient(0, waterTop, 0, height);
    water.addColorStop(0, "rgba(18, 52, 71, 0.88)");
    water.addColorStop(0.5, "rgba(9, 27, 42, 0.92)");
    water.addColorStop(1, "rgba(4, 11, 20, 0.98)");
    ctx.fillStyle = water;
    ctx.fillRect(width * 0.12, waterTop, width * 0.76, height - waterTop);

    for (let layer = 0; layer < 3; layer += 1) {
      const yBase = waterTop + layer * 22;
      ctx.strokeStyle = `rgba(78, 205, 196, ${(0.28 - layer * 0.08).toFixed(2)})`;
      ctx.lineWidth = layer === 0 ? 2 : 1;
      ctx.beginPath();
      for (let x = width * 0.16; x <= width * 0.84; x += 14) {
        const waveY =
          yBase +
          Math.sin(x * (0.02 + layer * 0.006) + state.elapsedTime * (2 - layer * 0.3)) *
            (3 - layer * 0.6);
        if (x === width * 0.16) ctx.moveTo(x, waveY);
        else ctx.lineTo(x, waveY);
      }
      ctx.stroke();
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
    if (state.screen === "playing") {
      statusEl.textContent = state.running ? "Running" : "Paused";
    } else {
      statusEl.textContent = "Menu";
    }
    levelEl.textContent = `Level: ${state.level}`;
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

    update(dt);
    render();
    state.rafId = window.requestAnimationFrame(loop);
  }

  function togglePause() {
    if (state.screen !== "playing") return;
    state.running = !state.running;
    state.lastFrameTime = 0;
    syncHud();
  }

  function resetGame() {
    const previousRafId = state.rafId;
    const currentLevel = state.level;
    if (previousRafId !== null) {
      window.cancelAnimationFrame(previousRafId);
    }
    state = createInitialState(currentLevel);
    resizeCanvas();
    startGame();
    render();
    state.rafId = window.requestAnimationFrame(loop);
  }

  // Menu button bindings
  playBtn.addEventListener("click", startGame);
  levelPlayBtn.addEventListener("click", startGame);
  levelSelectBtn.addEventListener("click", () => setScreen("levels"));
  howToPlayBtn.addEventListener("click", () => setScreen("how"));
  levelBackBtn.addEventListener("click", () => setScreen("menu"));
  howBackBtn.addEventListener("click", () => setScreen("menu"));
  menuBtn.addEventListener("click", () => setScreen("menu"));

  for (const btn of levelButtons) {
    btn.addEventListener("click", () => selectLevel(Number(btn.dataset.level)));
  }

  window.addEventListener("resize", () => {
    resizeCanvas();
    render();
  });
  toggleBtn.addEventListener("click", togglePause);
  resetBtn.addEventListener("click", resetGame);

  // Initialize on the Main Menu with the animated background running.
  resizeCanvas();
  setScreen("menu");
  render();
  state.rafId = window.requestAnimationFrame(loop);
})();
