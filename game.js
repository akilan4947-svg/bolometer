"use strict";

(() => {
  const BASE_WIDTH = 960;
  const BASE_HEIGHT = 540;
  const MAX_DELTA_SECONDS = 0.05;
  const TOTAL_LEVELS = 3;

  const GameState = Object.freeze({
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAME_OVER: "game_over",
    VICTORY: "victory",
  });

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const statusEl = document.getElementById("status-text");
  const levelEl = document.getElementById("level-text");
  const mappedEl = document.getElementById("mapped-text");
  const remainingEl = document.getElementById("remaining-text");
  const frictionEl = document.getElementById("friction-text");
  const calvingEl = document.getElementById("calving-text");
  const scoreEl = document.getElementById("score-text");
  const fpsEl = document.getElementById("fps-text");
  const muteBtn = document.getElementById("mute-btn");
  const menuBtn = document.getElementById("menu-btn");
  const toggleBtn = document.getElementById("toggle-btn");
  const resetBtn = document.getElementById("reset-btn");

  const mainMenuEl = document.getElementById("main-menu");
  const levelMenuEl = document.getElementById("level-menu");
  const howToPlayMenuEl = document.getElementById("how-to-play-menu");
  const pauseMenuEl = document.getElementById("pause-menu");
  const levelCompleteMenuEl = document.getElementById("level-complete-menu");
  const gameOverMenuEl = document.getElementById("game-over-menu");
  const victoryMenuEl = document.getElementById("victory-menu");

  const levelCompleteSummaryEl = document.getElementById("level-complete-summary");
  const gameOverSummaryEl = document.getElementById("game-over-summary");
  const victorySummaryEl = document.getElementById("victory-summary");

  const playBtn = document.getElementById("play-btn");
  const levelSelectBtn = document.getElementById("level-select-btn");
  const howToPlayBtn = document.getElementById("how-to-play-btn");
  const levelBackBtn = document.getElementById("level-back-btn");
  const levelPlayBtn = document.getElementById("level-play-btn");
  const howBackBtn = document.getElementById("how-back-btn");
  const resumeBtn = document.getElementById("resume-btn");
  const pauseResetBtn = document.getElementById("pause-reset-btn");
  const pauseMenuBtn = document.getElementById("pause-menu-btn");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const lcMenuBtn = document.getElementById("lc-menu-btn");
  const retryBtn = document.getElementById("retry-btn");
  const goMenuBtn = document.getElementById("go-menu-btn");
  const playAgainBtn = document.getElementById("play-again-btn");
  const victoryMenuBtn = document.getElementById("victory-menu-btn");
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
   * Create the player-controlled glacier-floe bolometer rig state.
   */
  function createPlayerRig() {
    return {
      nx: 0.5, // Normalized horizontal position inside the fjord channel
      ny: 0.72, // Normalized vertical anchor on the fjord surface
      vx: 0, // Horizontal velocity (normalized units/s)
      vy: 0, // Vertical velocity (normalized units/s)
      accel: 1.45, // Acceleration on glacier-floe thrusters
      friction: 4.8, // Water drag / damping factor
      maxSpeed: 0.42, // Maximum drift speed (normalized units/s)
      halfWidthNorm: 0.052, // Platform collision half-width
      halfHeightNorm: 0.032, // Platform collision half-height
      angle: -Math.PI / 2, // Straight up into the glacier channel
      targetAngle: -Math.PI / 2,
      minAngle: -Math.PI + 0.22,
      maxAngle: -0.22,
      turnSpeed: 2.6, // rad/s for keyboard aiming
      bobOffset: 0,
      scanCooldown: 0,
      scanCooldownMax: 0.35,
      beamActiveTimer: 0,
    };
  }

  /**
   * Generate hidden heat sources inside the fjord chamber for the given level.
   * Positions remain invisible until successfully scanned by the bolometer beam.
   */
  function createHeatSources(level) {
    const layouts = {
      1: [
        // Controlled tutorial layout: 3 reachable, unobstructed sources
        { nx: 0.38, ny: 0.48, radius: 0.052, heatIntensity: 0.65 },
        { nx: 0.5, ny: 0.38, radius: 0.05, heatIntensity: 0.8 },
        { nx: 0.62, ny: 0.48, radius: 0.052, heatIntensity: 0.7 },
      ],
      2: [
        // Group A: Left split lane
        { nx: 0.25, ny: 0.44, radius: 0.036, heatIntensity: 0.72 },
        { nx: 0.34, ny: 0.28, radius: 0.034, heatIntensity: 0.92 },
        // Group B: Right split lane
        { nx: 0.66, ny: 0.29, radius: 0.034, heatIntensity: 0.78 },
        { nx: 0.75, ny: 0.46, radius: 0.036, heatIntensity: 0.84 },
        { nx: 0.69, ny: 0.56, radius: 0.034, heatIntensity: 0.64 },
      ],
      3: [
        { nx: 0.26, ny: 0.52, radius: 0.035, heatIntensity: 0.66 },
        { nx: 0.39, ny: 0.27, radius: 0.035, heatIntensity: 0.95 },
        { nx: 0.52, ny: 0.42, radius: 0.036, heatIntensity: 0.82 },
        { nx: 0.67, ny: 0.28, radius: 0.035, heatIntensity: 0.88 },
        { nx: 0.74, ny: 0.5, radius: 0.035, heatIntensity: 0.58 },
      ],
    };

    const chosen = layouts[level] || layouts[1];
    return chosen.map((item, idx) => ({
      id: `HS-${level}-${String(idx + 1).padStart(2, "0")}`,
      nx: item.nx,
      ny: item.ny,
      radius: item.radius,
      heatIntensity: item.heatIntensity,
      detected: false,
      detectionState: "hidden", // "hidden" | "detected"
      revealPulse: 0,
    }));
  }

  /**
   * Divide the fjord into 3 alternating chambers on every level so players
   * experience both high-friction and zero-friction conditions starting in Level 1.
   */
  function getChambers(level = 1) {
    const startWithZero = level % 2 === 0;
    const cond = (idx) => {
      const isZero = startWithZero ? idx % 2 === 0 : idx % 2 === 1;
      return isZero ? "zero_friction" : "high_friction";
    };

    return [
      { id: 1, label: "CH-1", minX: 0.0, maxX: 0.39, condition: cond(0) },
      { id: 2, label: "CH-2", minX: 0.39, maxX: 0.61, condition: cond(1) },
      { id: 3, label: "CH-3", minX: 0.61, maxX: 1.0, condition: cond(2) },
    ];
  }

  function getChamberAtX(nx, level = state.level) {
    const chambers = getChambers(level);
    for (const chamber of chambers) {
      if (nx >= chamber.minX && nx < chamber.maxX) {
        return chamber;
      }
    }
    return chambers[chambers.length - 1];
  }

  /**
   * Determine initial room friction condition at the player's starting chamber.
   */
  function getRoomCondition(level) {
    return getChamberAtX(0.5, level).condition;
  }

  /**
   * Create drifting floating iceberg obstacles inside the fjord channel.
   */
  function createIcebergObstacles(level = 1) {
    const configs = {
      // Controlled tutorial: no drifting icebergs obstructing sightlines
      1: [],
      2: [
        { nx: 0.3, ny: 0.56, vx: 0.075, radiusNorm: 0.052, minX: 0.24, maxX: 0.42 },
        { nx: 0.66, ny: 0.52, vx: -0.072, radiusNorm: 0.05, minX: 0.56, maxX: 0.74 },
        { nx: 0.36, ny: 0.36, vx: 0.06, radiusNorm: 0.044, minX: 0.25, maxX: 0.43 },
        { nx: 0.63, ny: 0.37, vx: -0.064, radiusNorm: 0.044, minX: 0.56, maxX: 0.74 },
      ],
      3: [
        { nx: 0.31, ny: 0.58, vx: 0.09, radiusNorm: 0.055, minX: 0.25, maxX: 0.48 },
        { nx: 0.68, ny: 0.48, vx: -0.088, radiusNorm: 0.055, minX: 0.45, maxX: 0.74 },
        { nx: 0.46, ny: 0.34, vx: 0.08, radiusNorm: 0.05, minX: 0.28, maxX: 0.72 },
      ],
    };

    const chosen = configs[level] || configs[1];
    return chosen.map((cfg, idx) => ({
      id: `ICE-${level}-${idx + 1}`,
      nx: cfg.nx,
      ny: cfg.ny,
      vx: cfg.vx,
      radiusNorm: cfg.radiusNorm,
      minX: cfg.minX,
      maxX: cfg.maxX,
      phase: idx * 1.9,
      warningLevel: 0, // 0..1 proximity/collision hazard glow
    }));
  }

  function createCalvingState(level = 1) {
    const interval = level === 1 ? 9.0 : level === 2 ? 7.5 : 6.5;
    return {
      interval,
      timer: interval,
      flashTimer: 0,
      count: 0,
      nextSide: "left", // Alternates "left" | "right" for fairness
      shards: [],
    };
  }

  /**
   * Trigger a timed iceberg calving event with animated ice separation
   * and safe route-blocking spawning.
   */
  function triggerCalvingEvent() {
    const calving = state.calving;
    const isLeft = calving.nextSide === "left";
    calving.nextSide = isLeft ? "right" : "left";
    calving.count += 1;
    calving.flashTimer = 1.1;
    calving.timer = calving.interval;
    audio.playCalving();

    // Spawn separating ice shards from the glacier cliff wall
    const originX = isLeft ? 0.22 : 0.78;
    const dirX = isLeft ? 1 : -1;
    for (let i = 0; i < 5; i += 1) {
      calving.shards.push({
        nx: originX + (Math.random() - 0.5) * 0.03,
        ny: 0.42 + i * 0.045,
        vx: dirX * (0.04 + Math.random() * 0.06),
        vy: 0.05 + Math.random() * 0.05,
        size: 6 + Math.random() * 8,
        alpha: 1,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.4,
      });
    }

    // Fairly spawn a new drifting iceberg only if below the cap
    const maxIcebergs = state.level === 1 ? 3 : 4;
    if (state.icebergs.length < maxIcebergs) {
      const spawnY = 0.46 + (calving.count % 2) * 0.09;
      const spawnX = isLeft ? 0.28 : 0.72;
      // Ensure we never spawn directly on top of the player
      if (Math.abs(state.player.nx - spawnX) > 0.14) {
        state.icebergs.push({
          id: `ICE-${state.level}-C${calving.count}`,
          nx: spawnX,
          ny: spawnY,
          vx: dirX * (0.05 + state.level * 0.012),
          radiusNorm: 0.046,
          minX: 0.26,
          maxX: 0.74,
          phase: calving.count * 1.4,
          warningLevel: 0.85,
        });
      }
    }
  }

  /**
   * Central game state for Fjord Bolometer.
   */
  function createInitialState(selectedLevel = 1) {
    return {
      status: GameState.MENU,
      menuView: "main", // "main" | "levels" | "how"
      level: selectedLevel,
      roomCondition: getRoomCondition(selectedLevel), // "normal" | "high_friction"
      elapsedTime: 0,
      levelTime: 0,
      score: 0,
      temperature: 0.5, // Normalized bolometer reading (0.0 - 1.0)
      collisionWarningTimer: 0,
      calving: createCalvingState(selectedLevel),
      scanFeedback: { text: "", tone: "neutral", timer: 0 },
      lastFrameTime: 0,
      fpsTimer: 0,
      frameCount: 0,
      fps: 0,
      input: {
        left: false,
        right: false,
      },
      player: createPlayerRig(),
      scans: [], // Active bolometer scan pulses
      heatSources: createHeatSources(selectedLevel),
      icebergs: createIcebergObstacles(selectedLevel),
      mappedSourceIds: new Set(), // Tracks already mapped IDs to prevent double-counting
      mappedRecords: [], // Ordered list of discovered thermal sources
      viewport: {
        width: BASE_WIDTH,
        height: BASE_HEIGHT,
        dpr: 1,
      },
      environment: createEnvironment(),
      rafId: null,
    };
  }

  /**
   * Lightweight procedural Web Audio synthesizer for fjord environment SFX.
   * No external audio assets required; safely unlocks on first user gesture.
   */
  const audio = (() => {
    let audioCtx = null;
    let muted = false;

    function ensureContext() {
      if (muted) return null;
      if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function tone(freq, duration, type = "sine", gainValue = 0.08, endFreq = null) {
      const ctxAudio = ensureContext();
      if (!ctxAudio) return;
      const now = ctxAudio.currentTime;
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    return {
      isMuted: () => muted,
      toggleMute: () => {
        muted = !muted;
        return muted;
      },
      playScan: (isZeroFriction) =>
        tone(isZeroFriction ? 560 : 420, 0.16, "triangle", 0.06, isZeroFriction ? 880 : 620),
      playDiscover: (intensity = 0.7) => {
        const base = 440 + intensity * 260;
        tone(base, 0.22, "sine", 0.09, base * 1.25);
        window.setTimeout(() => tone(base * 1.5, 0.28, "sine", 0.07), 70);
      },
      playBlocked: () => tone(165, 0.14, "sawtooth", 0.05, 95),
      playCalving: () => tone(92, 0.45, "sawtooth", 0.07, 42),
      playVictory: () => {
        tone(523.25, 0.24, "triangle", 0.07);
        window.setTimeout(() => tone(659.25, 0.24, "triangle", 0.07), 90);
        window.setTimeout(() => tone(783.99, 0.36, "triangle", 0.08), 180);
      },
    };
  })();

  let state = createInitialState();

  /**
   * Single source of truth for all state transitions.
   * Prevents duplicate loops, stale timers, and mismatched overlays.
   */
  function transitionTo(nextStatus, options = {}) {
    if (!Object.values(GameState).includes(nextStatus)) {
      return;
    }

    if (typeof options.level === "number") {
      state.level = Math.max(1, Math.min(TOTAL_LEVELS, options.level));
      state.roomCondition = getRoomCondition(state.level);
      syncLevelSelectionUI();
    }

    if (options.menuView) {
      state.menuView = options.menuView;
    }

    if (options.resetLevel) {
      state.levelTime = 0;
      state.temperature = 0.5;
      state.player = createPlayerRig();
      state.scans = [];
      state.heatSources = createHeatSources(state.level);
      state.icebergs = createIcebergObstacles(state.level);
      state.collisionWarningTimer = 0;
      state.calving = createCalvingState(state.level);
      state.scanFeedback = { text: "", tone: "neutral", timer: 0 };
      state.mappedSourceIds = new Set();
      state.mappedRecords = [];
      state.input.left = false;
      state.input.right = false;
    }

    if (options.resetScore) {
      state.score = 0;
    }

    state.status = nextStatus;

    // Reset frame timestamp when entering active play to avoid a large dt spike.
    if (nextStatus === GameState.PLAYING) {
      state.lastFrameTime = 0;
    }

    // Update overlay visibility strictly from state.status and state.menuView.
    const inMenu = nextStatus === GameState.MENU;
    mainMenuEl.classList.toggle("hidden", !(inMenu && state.menuView === "main"));
    levelMenuEl.classList.toggle("hidden", !(inMenu && state.menuView === "levels"));
    howToPlayMenuEl.classList.toggle("hidden", !(inMenu && state.menuView === "how"));
    pauseMenuEl.classList.toggle("hidden", nextStatus !== GameState.PAUSED);
    levelCompleteMenuEl.classList.toggle("hidden", nextStatus !== GameState.LEVEL_COMPLETE);
    gameOverMenuEl.classList.toggle("hidden", nextStatus !== GameState.GAME_OVER);
    victoryMenuEl.classList.toggle("hidden", nextStatus !== GameState.VICTORY);

    // Sync contextual summary text.
    if (nextStatus === GameState.LEVEL_COMPLETE) {
      levelCompleteSummaryEl.textContent = `Sector ${state.level} cleared • Score: ${state.score}`;
    } else if (nextStatus === GameState.GAME_OVER) {
      gameOverSummaryEl.textContent = `Sector ${state.level} • Score: ${state.score}`;
    } else if (nextStatus === GameState.VICTORY) {
      victorySummaryEl.textContent = `Final Score: ${state.score}`;
    }

    // Sync footer controls.
    const inRun =
      nextStatus === GameState.PLAYING || nextStatus === GameState.PAUSED;
    menuBtn.classList.toggle("hidden", nextStatus === GameState.MENU);
    toggleBtn.disabled = !inRun;
    resetBtn.disabled = !inRun;

    if (nextStatus === GameState.LEVEL_COMPLETE || nextStatus === GameState.VICTORY) {
      audio.playVictory();
    }

    syncHud();
  }

  function syncLevelSelectionUI() {
    for (const btn of levelButtons) {
      btn.classList.toggle("selected", Number(btn.dataset.level) === state.level);
    }
  }

  function startGame(level = state.level, resetScore = true) {
    transitionTo(GameState.PLAYING, {
      level,
      resetLevel: true,
      resetScore,
    });
  }

  function completeCurrentLevel() {
    if (state.status !== GameState.PLAYING) return;
    if (state.level >= TOTAL_LEVELS) {
      transitionTo(GameState.VICTORY);
    } else {
      transitionTo(GameState.LEVEL_COMPLETE);
    }
  }

  function triggerGameOver() {
    if (state.status !== GameState.PLAYING) return;
    transitionTo(GameState.GAME_OVER);
  }

  function togglePause() {
    if (state.status === GameState.PLAYING) {
      transitionTo(GameState.PAUSED);
    } else if (state.status === GameState.PAUSED) {
      transitionTo(GameState.PLAYING);
    }
  }

  function triggerScan() {
    if (state.status !== GameState.PLAYING) return;
    if (state.player.scanCooldown > 0) return;

    const { width, height } = state.viewport;
    const scale = Math.max(0.65, Math.min(1.25, Math.min(width / BASE_WIDTH, height / BASE_HEIGHT)));
    const pivotX = state.player.nx * width;
    const pivotY = state.player.ny * height + state.player.bobOffset - 6 * scale;
    const muzzleDist = 46 * scale;
    const angle = state.player.angle;

    state.scans.push({
      x: pivotX + Math.cos(angle) * muzzleDist,
      y: pivotY + Math.sin(angle) * muzzleDist,
      angle,
      distance: 0,
      maxDistance: Math.min(width, height) * 0.72,
      speed: Math.min(width, height) * 1.15,
      alpha: 1,
    });

    state.player.scanCooldown = state.player.scanCooldownMax;
    state.player.beamActiveTimer = 0.28;

    // Check hidden heat sources along the unobstructed beam segment
    const beam = castBolometerBeam(width, height);
    const dx = Math.cos(beam.angle);
    const dy = Math.sin(beam.angle);
    const minDim = Math.min(width, height);
    let newlyDetected = false;

    for (const source of state.heatSources) {
      // Skip already detected or mapped sources so they are never counted twice
      if (source.detected || state.mappedSourceIds.has(source.id)) continue;
      const sx = source.nx * width;
      const sy = source.ny * height;
      const sr = source.radius * minDim;
      const t = rayCircleIntersect(beam.startX, beam.startY, dx, dy, sx, sy, sr);

      if (t !== null && t <= beam.distance) {
        source.detected = true;
        source.detectionState = "detected";
        source.revealPulse = 1;

        // Record into thermal mapping system exactly once
        state.mappedSourceIds.add(source.id);
        state.mappedRecords.push({
          id: source.id,
          nx: source.nx,
          ny: source.ny,
          heatIntensity: source.heatIntensity,
          discoveredAt: state.levelTime,
        });

        state.score += Math.round(100 * source.heatIntensity);
        state.temperature = Math.min(1, Math.max(0.2, source.heatIntensity));
        newlyDetected = true;
      }
    }

    if (!newlyDetected) {
      state.score += 10;
      if (beam.hitType === "iceberg" || beam.hitType === "pillar") {
        audio.playBlocked();
        state.scanFeedback = {
          text:
            beam.hitType === "pillar"
              ? "BEAM BLOCKED BY PILLAR"
              : "BEAM BLOCKED BY ICEBERG",
          tone: "warn",
          timer: 1.3,
        };
      } else {
        audio.playScan(state.roomCondition === "zero_friction");
        state.scanFeedback = {
          text: "NO HEAT SIGNAL DETECTED",
          tone: "neutral",
          timer: 1.1,
        };
      }
    } else {
      const latest = state.mappedRecords[state.mappedRecords.length - 1];
      audio.playDiscover(latest.heatIntensity);
      state.scanFeedback = {
        text: `MAPPED ${latest.id} (${Math.round(latest.heatIntensity * 100)}%)`,
        tone: "hit",
        timer: 1.6,
      };
    }

    syncHud();

    // Auto-complete the level once every hidden heat source is mapped
    if (
      state.heatSources.length > 0 &&
      state.mappedRecords.length >= state.heatSources.length
    ) {
      window.setTimeout(() => {
        if (state.status === GameState.PLAYING) {
          completeCurrentLevel();
        }
      }, 450);
    }
  }

  function nextLevel() {
    if (state.level >= TOTAL_LEVELS) {
      transitionTo(GameState.VICTORY);
    } else {
      startGame(state.level + 1, false);
    }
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
    // Freeze world motion only when explicitly paused.
    if (state.status !== GameState.PAUSED) {
      state.elapsedTime += dt;
    }

    if (state.status === GameState.PLAYING) {
      state.levelTime += dt;
      const levelSpeed = 1.4 + (state.level - 1) * 0.45;
      state.temperature = 0.5 + 0.35 * Math.sin(state.levelTime * levelSpeed);

      // Detect which alternating chamber the glacier-floe is currently inside
      const player = state.player;
      const activeChamber = getChamberAtX(player.nx, state.level);
      state.currentChamber = activeChamber;
      state.roomCondition = activeChamber.condition;

      const isHighFriction = state.roomCondition === "high_friction";
      const isZeroFriction = state.roomCondition === "zero_friction";
      const frictionMultiplier = isZeroFriction ? 0 : isHighFriction ? 2.4 : 1.0;
      const speedMultiplier = isZeroFriction ? 1.15 : isHighFriction ? 0.65 : 1.0;
      const effectiveFriction = player.friction * frictionMultiplier;
      const effectiveMaxSpeed = player.maxSpeed * speedMultiplier;
      const effectiveAccel =
        player.accel * (isZeroFriction ? 0.9 : isHighFriction ? 0.78 : 1.0);

      let moveX = 0;
      if (state.input.left) moveX -= 1;
      if (state.input.right) moveX += 1;

      if (moveX !== 0) {
        player.vx += moveX * effectiveAccel * dt;
      } else if (!isZeroFriction) {
        // Exponential water/slush friction for smooth deceleration
        player.vx *= Math.exp(-effectiveFriction * dt);
        if (Math.abs(player.vx) < 0.001) player.vx = 0;
      }
      // In zero_friction, velocity is preserved when input stops.

      // Clamp horizontal velocity to prevent uncontrolled acceleration
      player.vx = Math.max(-effectiveMaxSpeed, Math.min(effectiveMaxSpeed, player.vx));
      player.nx += player.vx * dt;

      // Vertical water drift damping (preserve momentum in zero_friction)
      if (!isZeroFriction) {
        player.vy *= Math.exp(-effectiveFriction * dt);
        if (Math.abs(player.vy) < 0.001) player.vy = 0;
      }
      player.ny += player.vy * dt;

      // Sloped glacier-channel collision bounds at player.ny
      const minY = 0.66;
      const maxY = 0.76;
      if (player.ny < minY) {
        player.ny = minY;
        player.vy = Math.abs(player.vy) * 0.2;
      } else if (player.ny > maxY) {
        player.ny = maxY;
        player.vy = -Math.abs(player.vy) * 0.2;
      }

      // Match the inner glacier channel cliff slope from y=0.62 (x=0.24..0.76) to y=1.0 (x=0.12..0.88)
      const wallSlope = Math.min(1, Math.max(0, (player.ny - 0.62) / 0.38));
      const leftWall = 0.24 - wallSlope * 0.08;
      const rightWall = 0.76 + wallSlope * 0.08;
      const minX = leftWall + player.halfWidthNorm;
      const maxX = rightWall - player.halfWidthNorm;

      const wallBounce = isZeroFriction ? 0.55 : 0.22;
      if (player.nx < minX) {
        player.nx = minX;
        player.vx = Math.abs(player.vx) * wallBounce;
      } else if (player.nx > maxX) {
        player.nx = maxX;
        player.vx = -Math.abs(player.vx) * wallBounce;
      }

      // Keyboard aiming tilt
      if (state.input.left) {
        player.targetAngle -= player.turnSpeed * 0.55 * dt;
      }
      if (state.input.right) {
        player.targetAngle += player.turnSpeed * 0.55 * dt;
      }
      player.targetAngle = Math.max(
        player.minAngle,
        Math.min(player.maxAngle, player.targetAngle)
      );

      // Smoothly interpolate barrel angle toward targetAngle
      const blend = Math.min(1, dt * 14);
      player.angle += (player.targetAngle - player.angle) * blend;

      if (state.player.scanCooldown > 0) {
        state.player.scanCooldown = Math.max(0, state.player.scanCooldown - dt);
      }

      if (state.player.beamActiveTimer > 0) {
        state.player.beamActiveTimer = Math.max(0, state.player.beamActiveTimer - dt);
      }

      // Advance active bolometer scan pulses using the friction of their current chamber
      for (let i = state.scans.length - 1; i >= 0; i -= 1) {
        const scan = state.scans[i];
        const pulseX = (scan.x + Math.cos(scan.angle) * scan.distance) / Math.max(1, state.viewport.width);
        const pulseChamber = getChamberAtX(pulseX, state.level);
        const pulseDamping =
          pulseChamber.condition === "zero_friction"
            ? 1.15
            : pulseChamber.condition === "high_friction"
            ? 0.72
            : 1.0;
        scan.distance += scan.speed * pulseDamping * dt;
        scan.alpha = Math.max(0, 1 - scan.distance / scan.maxDistance);
        if (scan.distance >= scan.maxDistance) {
          state.scans.splice(i, 1);
        }
      }

      // Decay reveal pulse animation on detected heat sources
      for (const source of state.heatSources) {
        if (source.revealPulse > 0) {
          source.revealPulse = Math.max(0, source.revealPulse - dt * 1.4);
        }
      }

      if (state.collisionWarningTimer > 0) {
        state.collisionWarningTimer = Math.max(0, state.collisionWarningTimer - dt);
      }

      if (state.scanFeedback.timer > 0) {
        state.scanFeedback.timer = Math.max(0, state.scanFeedback.timer - dt);
      }

      // In Level 1, activate the iceberg calving cycle after the first heat source is mapped
      const calvingActive = state.level > 1 || state.mappedRecords.length >= 1;
      if (calvingActive) {
        state.calving.timer -= dt;
        if (state.calving.flashTimer > 0) {
          state.calving.flashTimer = Math.max(0, state.calving.flashTimer - dt);
        }
        if (state.calving.timer <= 0) {
          triggerCalvingEvent();
        }
        for (let i = state.calving.shards.length - 1; i >= 0; i -= 1) {
          const shard = state.calving.shards[i];
          shard.nx += shard.vx * dt;
          shard.ny += shard.vy * dt;
          shard.rot += shard.rotSpeed * dt;
          shard.alpha = Math.max(0, shard.alpha - dt * 0.55);
          if (shard.alpha <= 0) {
            state.calving.shards.splice(i, 1);
          }
        }
      }

      // Move drifting iceberg obstacles and resolve solid collisions with player rig
      for (const berg of state.icebergs) {
        const chamber = getChamberAtX(berg.nx, state.level);
        const speedMod =
          chamber.condition === "zero_friction"
            ? 1.25
            : chamber.condition === "high_friction"
            ? 0.65
            : 1.0;

        berg.nx += berg.vx * speedMod * dt;
        if (berg.nx < berg.minX) {
          berg.nx = berg.minX;
          berg.vx = Math.abs(berg.vx);
        } else if (berg.nx > berg.maxX) {
          berg.nx = berg.maxX;
          berg.vx = -Math.abs(berg.vx);
        }

        // Proximity warning glow
        const dx = player.nx - berg.nx;
        const dy = player.ny - berg.ny;
        const dist = Math.hypot(dx, dy);
        const warnDist = berg.radiusNorm + player.halfWidthNorm + 0.08;
        berg.warningLevel = Math.max(0, Math.min(1, 1 - dist / warnDist));

        // Solid circle collision resolution
        const minDist = berg.radiusNorm + player.halfWidthNorm;
        if (dist < minDist && dist > 1e-5) {
          const nx = dx / dist;
          const overlap = minDist - dist;
          player.nx += nx * overlap;
          player.vx = nx * Math.max(0.12, Math.abs(player.vx) * 0.6);
          state.collisionWarningTimer = 0.35;
          berg.warningLevel = 1;
        }
      }
    }

    // Gentle floating motion on the fjord surface
    state.player.bobOffset = Math.sin(state.elapsedTime * 2.1) * 3.5;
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

    const mist = ctx.createLinearGradient(0, height * 0.42, 0, height * 0.68);
    mist.addColorStop(0, "rgba(78, 205, 196, 0)");
    mist.addColorStop(0.55, "rgba(78, 205, 196, 0.12)");
    mist.addColorStop(1, "rgba(18, 43, 64, 0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.42, width, height * 0.26);

    drawFloatingIce(width, height);
    drawGlacierChannel(width, height);
    drawWaterReflection(width, height);
    if (
      state.status === GameState.PLAYING ||
      state.status === GameState.PAUSED
    ) {
      drawChamberDividers(width, height);
      if (state.level === 2) {
        drawSplitLanePillar(width, height);
      }
      drawIcebergObstacles(width, height);
      drawCalvingShards(width, height);
      drawHeatSources(width, height);
      drawDirectionalBeam(width, height);
    }
    drawScanPulses();
    drawBolometerRig(width, height);

    if (
      state.status === GameState.PLAYING ||
      state.status === GameState.PAUSED
    ) {
      drawBolometerGauge(width, height, state.temperature);
      drawScanFeedback(width, height);
      drawThermalMap(width, height);
      drawEnvironmentIndicator();
      if (state.level > 1 || state.mappedRecords.length >= 1) {
        drawCalvingIndicator();
      }
      if (state.level === 1 && state.status === GameState.PLAYING) {
        drawTutorialPrompt(width);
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

  function getGlacierChannelPolygons(width, height) {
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

    return [
      [channelLeft, true],
      [channelRight, false],
    ];
  }

  function getFloatingIceCircles(width, height) {
    const baseSize = Math.min(width, height) * 0.075;
    return state.environment.iceFormations.map((ice) => {
      const bob = Math.sin(state.elapsedTime * ice.speed + ice.phase) * 7;
      return {
        x: ice.nx * width,
        y: ice.ny * height + bob,
        r: baseSize * ice.scale * 0.66,
      };
    });
  }

  function raySegmentIntersect(ox, oy, dx, dy, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const denom = dx * vy - dy * vx;
    if (Math.abs(denom) < 1e-6) return null;

    const qpx = x1 - ox;
    const qpy = y1 - oy;
    const t = (qpx * vy - qpy * vx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;

    if (t >= 0 && u >= 0 && u <= 1) {
      return t;
    }
    return null;
  }

  function rayCircleIntersect(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;

    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / 2;
    const t2 = (-b + sqrtDisc) / 2;
    if (t1 >= 0) return t1;
    if (t2 >= 0) return t2;
    return null;
  }

  /**
   * Cast the directional bolometer radiation beam with limited range
   * and exact collision detection against glacier walls and floating ice.
   */
  function castBolometerBeam(width, height) {
    const scale = Math.max(
      0.65,
      Math.min(1.25, Math.min(width / BASE_WIDTH, height / BASE_HEIGHT))
    );
    const pivotX = state.player.nx * width;
    const pivotY = state.player.ny * height + state.player.bobOffset - 6 * scale;
    const muzzleDist = 46 * scale;
    const angle = state.player.angle;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const startX = pivotX + dx * muzzleDist;
    const startY = pivotY + dy * muzzleDist;
    const maxRange = Math.min(width, height) * 0.62;

    let closest = maxRange;
    let hit = false;
    let hitType = null;

    // Check solid glacier channel cliff edges
    for (const [points] of getGlacierChannelPolygons(width, height)) {
      for (let i = 0; i < points.length - 1; i += 1) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[i + 1];
        const t = raySegmentIntersect(startX, startY, dx, dy, x1, y1, x2, y2);
        if (t !== null && t < closest) {
          closest = t;
          hit = true;
          hitType = "glacier";
        }
      }
    }

    // Check floating ice formations
    for (const circle of getFloatingIceCircles(width, height)) {
      const t = rayCircleIntersect(
        startX,
        startY,
        dx,
        dy,
        circle.x,
        circle.y,
        circle.r
      );
      if (t !== null && t < closest) {
        closest = t;
        hit = true;
        hitType = "ice";
      }
    }

    // Check drifting solid iceberg obstacles (obstruct scanning beam)
    const minDim = Math.min(width, height);
    for (const berg of state.icebergs) {
      const bx = berg.nx * width;
      const by = berg.ny * height;
      const br = berg.radiusNorm * minDim;
      const t = rayCircleIntersect(startX, startY, dx, dy, bx, by, br);
      if (t !== null && t < closest) {
        closest = t;
        hit = true;
        hitType = "iceberg";
      }
    }

    // Check central split-lane glacier pillar in Level 2
    if (state.level === 2) {
      const px = width * 0.5;
      const py = height * 0.42;
      const pr = Math.min(width, height) * 0.055;
      const t = rayCircleIntersect(startX, startY, dx, dy, px, py, pr);
      if (t !== null && t < closest) {
        closest = t;
        hit = true;
        hitType = "pillar";
      }
    }

    return {
      startX,
      startY,
      endX: startX + dx * closest,
      endY: startY + dy * closest,
      angle,
      distance: closest,
      maxRange,
      hit,
      hitType,
    };
  }

  /**
   * Draw the directional bolometer radiation beam with layered glow and impact flare.
   */
  function drawDirectionalBeam(width, height) {
    const beam = castBolometerBeam(width, height);
    const boost = state.player.beamActiveTimer > 0
      ? Math.min(1, state.player.beamActiveTimer / 0.28)
      : 0;
    const flicker = 0.88 + 0.12 * Math.sin(state.elapsedTime * 18);

    ctx.save();
    ctx.lineCap = "round";

    // Outer radiant glow gradient along beam
    const outerGrad = ctx.createLinearGradient(
      beam.startX,
      beam.startY,
      beam.endX,
      beam.endY
    );
    outerGrad.addColorStop(
      0,
      `rgba(78, 205, 196, ${((0.28 + boost * 0.28) * flicker).toFixed(3)})`
    );
    outerGrad.addColorStop(
      0.85,
      `rgba(78, 205, 196, ${((0.16 + boost * 0.2) * flicker).toFixed(3)})`
    );
    outerGrad.addColorStop(
      1,
      beam.hit
        ? `rgba(142, 246, 239, ${((0.45 + boost * 0.35) * flicker).toFixed(3)})`
        : "rgba(78, 205, 196, 0)"
    );

    ctx.strokeStyle = outerGrad;
    ctx.lineWidth = 10 + boost * 10;
    ctx.beginPath();
    ctx.moveTo(beam.startX, beam.startY);
    ctx.lineTo(beam.endX, beam.endY);
    ctx.stroke();

    // Inner bright core
    const coreGrad = ctx.createLinearGradient(
      beam.startX,
      beam.startY,
      beam.endX,
      beam.endY
    );
    coreGrad.addColorStop(
      0,
      `rgba(180, 255, 250, ${((0.55 + boost * 0.4) * flicker).toFixed(3)})`
    );
    coreGrad.addColorStop(
      0.9,
      `rgba(142, 246, 239, ${((0.35 + boost * 0.35) * flicker).toFixed(3)})`
    );
    coreGrad.addColorStop(
      1,
      beam.hit
        ? `rgba(220, 255, 255, ${((0.8 + boost * 0.2) * flicker).toFixed(3)})`
        : "rgba(142, 246, 239, 0)"
    );

    ctx.strokeStyle = coreGrad;
    ctx.lineWidth = 2.5 + boost * 2.5;
    ctx.beginPath();
    ctx.moveTo(beam.startX, beam.startY);
    ctx.lineTo(beam.endX, beam.endY);
    ctx.stroke();

    // Impact flare where the beam stops on a solid obstacle
    if (beam.hit) {
      const flareRadius = 11 + boost * 11;
      const flare = ctx.createRadialGradient(
        beam.endX,
        beam.endY,
        1,
        beam.endX,
        beam.endY,
        flareRadius
      );
      flare.addColorStop(0, "rgba(230, 255, 255, 0.95)");
      flare.addColorStop(0.4, "rgba(110, 240, 230, 0.55)");
      flare.addColorStop(1, "rgba(78, 205, 196, 0)");
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(beam.endX, beam.endY, flareRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawGlacierChannel(width, height) {
    for (const [points, isLeft] of getGlacierChannelPolygons(width, height)) {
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

  /**
   * Draw active radiant bolometer scan pulses emitted from the barrel.
   */
  function drawScanPulses() {
    for (const scan of state.scans) {
      const cx = scan.x + Math.cos(scan.angle) * scan.distance;
      const cy = scan.y + Math.sin(scan.angle) * scan.distance;
      const spread = 12 + scan.distance * 0.14;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(scan.angle);

      ctx.strokeStyle = `rgba(142, 246, 239, ${scan.alpha.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, spread, -0.55, 0.55);
      ctx.stroke();

      ctx.strokeStyle = `rgba(78, 205, 196, ${(scan.alpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-6, 0, spread * 0.72, -0.45, 0.45);
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * Draw the player-controlled glacier-floe bolometer rig inside the fjord channel.
   */
  function drawBolometerRig(width, height) {
    const x = state.player.nx * width;
    const y = state.player.ny * height + state.player.bobOffset;
    const scale = Math.min(width / BASE_WIDTH, height / BASE_HEIGHT);
    const s = Math.max(0.65, Math.min(1.25, scale));

    ctx.save();
    ctx.translate(x, y);

    // Underside water reflection glow
    const waterGlow = ctx.createRadialGradient(0, 12 * s, 4, 0, 12 * s, 68 * s);
    waterGlow.addColorStop(0, "rgba(78, 205, 196, 0.28)");
    waterGlow.addColorStop(1, "rgba(78, 205, 196, 0)");
    ctx.fillStyle = waterGlow;
    ctx.beginPath();
    ctx.ellipse(0, 12 * s, 68 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floating crystalline glacier-floe platform
    ctx.fillStyle = "#10283d";
    ctx.strokeStyle = "rgba(120, 230, 230, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-48 * s, 4 * s);
    ctx.lineTo(-32 * s, -10 * s);
    ctx.lineTo(30 * s, -11 * s);
    ctx.lineTo(50 * s, 2 * s);
    ctx.lineTo(34 * s, 18 * s);
    ctx.lineTo(-34 * s, 19 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top ice deck facet
    ctx.fillStyle = "rgba(130, 215, 238, 0.22)";
    ctx.beginPath();
    ctx.moveTo(-36 * s, 2 * s);
    ctx.lineTo(-24 * s, -7 * s);
    ctx.lineTo(24 * s, -7 * s);
    ctx.lineTo(38 * s, 2 * s);
    ctx.lineTo(22 * s, 10 * s);
    ctx.lineTo(-24 * s, 10 * s);
    ctx.closePath();
    ctx.fill();

    // Pivot position for turret barrel and radiant sensor
    const pivotY = -6 * s;
    const angle = state.player.angle;
    const showAimLine =
      state.status === GameState.PLAYING || state.status === GameState.PAUSED;

    // Visible aiming direction line & reticle
    if (showAimLine) {
      const aimLength = Math.min(width, height) * 0.34;
      const tipX = Math.cos(angle) * (46 * s);
      const tipY = pivotY + Math.sin(angle) * (46 * s);
      const endX = Math.cos(angle) * aimLength;
      const endY = pivotY + Math.sin(angle) * aimLength;

      ctx.save();
      ctx.strokeStyle = "rgba(110, 240, 230, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Aim reticle at end of trajectory line
      ctx.strokeStyle = "rgba(110, 240, 230, 0.78)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(endX, endY, 7 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rotating bolometer barrel
    ctx.save();
    ctx.translate(0, pivotY);
    ctx.rotate(angle);

    // Barrel chassis
    ctx.fillStyle = "#193a54";
    ctx.strokeStyle = "#4ecdc4";
    ctx.lineWidth = 1.5;
    ctx.fillRect(4 * s, -7 * s, 40 * s, 14 * s);
    ctx.strokeRect(4 * s, -7 * s, 40 * s, 14 * s);

    // Glowing cooling coils along barrel
    ctx.fillStyle = "rgba(120, 240, 235, 0.78)";
    ctx.fillRect(14 * s, -4 * s, 5 * s, 8 * s);
    ctx.fillRect(24 * s, -4 * s, 5 * s, 8 * s);

    // Emitter muzzle ring
    ctx.fillStyle = "#9be7ff";
    ctx.fillRect(42 * s, -9 * s, 5 * s, 18 * s);
    ctx.restore();

    // Futuristic radiant sensor dome
    const sensorPulse = 0.45 + 0.55 * state.temperature;
    const sensorGlow = ctx.createRadialGradient(
      0,
      pivotY,
      2,
      0,
      pivotY,
      24 * s
    );
    sensorGlow.addColorStop(0, `rgba(140, 250, 240, ${(0.55 * sensorPulse).toFixed(2)})`);
    sensorGlow.addColorStop(1, "rgba(78, 205, 196, 0)");
    ctx.fillStyle = sensorGlow;
    ctx.beginPath();
    ctx.arc(0, pivotY, 24 * s, 0, Math.PI * 2);
    ctx.fill();

    // Armored sensor housing
    ctx.fillStyle = "#0e2235";
    ctx.strokeStyle = "#6de0d8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, pivotY, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Radiant inner core
    ctx.fillStyle = "#8ef6ef";
    ctx.beginPath();
    ctx.arc(0, pivotY, 6 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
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

  /**
   * Draw a compact thermal mapping mini-interface recording every discovered heat source.
   */
  function drawThermalMap(width, height) {
    const mapW = Math.min(148, Math.max(112, Math.round(width * 0.16)));
    const mapH = Math.round(mapW * 0.68);
    const pad = 14;
    const x = width - mapW - pad;
    const y = pad;

    ctx.save();

    // Panel backdrop
    ctx.fillStyle = "rgba(8, 19, 32, 0.86)";
    ctx.strokeStyle = "rgba(78, 205, 196, 0.58)";
    ctx.lineWidth = 1.25;
    ctx.fillRect(x, y, mapW, mapH);
    ctx.strokeRect(x, y, mapW, mapH);

    // Subtle inner fjord channel silhouette
    ctx.fillStyle = "rgba(18, 48, 68, 0.55)";
    ctx.beginPath();
    ctx.moveTo(x + mapW * 0.18, y + mapH * 0.16);
    ctx.lineTo(x + mapW * 0.82, y + mapH * 0.16);
    ctx.lineTo(x + mapW * 0.72, y + mapH * 0.92);
    ctx.lineTo(x + mapW * 0.28, y + mapH * 0.92);
    ctx.closePath();
    ctx.fill();

    // Subtle grid lines
    ctx.strokeStyle = "rgba(78, 205, 196, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + mapW * 0.5, y + 18);
    ctx.lineTo(x + mapW * 0.5, y + mapH - 4);
    ctx.moveTo(x + 6, y + mapH * 0.55);
    ctx.lineTo(x + mapW - 6, y + mapH * 0.55);
    ctx.stroke();

    // Header label and counter
    const total = state.heatSources.length;
    const mapped = state.mappedRecords.length;
    ctx.fillStyle = "#cde3f0";
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("THERMAL MAP", x + 7, y + 5);
    ctx.textAlign = "right";
    ctx.fillStyle = "#4ecdc4";
    ctx.fillText(`${mapped}/${total}`, x + mapW - 7, y + 5);

    // Player rig position marker
    const px = x + state.player.nx * mapW;
    const py = y + 14 + state.player.ny * (mapH - 18);
    ctx.fillStyle = "#4ecdc4";
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();

    // Plot every discovered/mapped heat source
    for (const record of state.mappedRecords) {
      const mx = x + record.nx * mapW;
      const my = y + 14 + record.ny * (mapH - 18);
      const dotR = 2.8 + record.heatIntensity * 2;

      ctx.fillStyle = `rgba(255, 160, 90, ${(0.35 + record.heatIntensity * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, dotR + 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = record.heatIntensity >= 0.8 ? "#ffcf70" : "#ff8559";
      ctx.beginPath();
      ctx.arc(mx, my, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Draw subtle chamber boundaries and labels showing alternating friction zones.
   */
  function drawChamberDividers(width, height) {
    const chambers = getChambers(state.level);
    const waterTop = height * 0.62;

    ctx.save();
    for (const chamber of chambers) {
      const xStart = Math.max(chamber.minX, 0.16) * width;
      const xEnd = Math.min(chamber.maxX, 0.84) * width;
      const isZero = chamber.condition === "zero_friction";

      // Soft floor tint distinguishing high-friction vs zero-friction zones
      ctx.fillStyle = isZero
        ? "rgba(130, 210, 255, 0.05)"
        : "rgba(255, 164, 91, 0.04)";
      ctx.fillRect(xStart, waterTop, xEnd - xStart, height - waterTop);

      // Chamber divider line on internal boundaries
      if (chamber.id > 1) {
        const divX = chamber.minX * width;
        ctx.strokeStyle = "rgba(142, 246, 239, 0.28)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(divX, waterTop);
        ctx.lineTo(divX, height);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Small floor label
      const midX = (xStart + xEnd) / 2;
      ctx.fillStyle = isZero
        ? "rgba(165, 226, 255, 0.65)"
        : "rgba(255, 190, 130, 0.65)";
      ctx.font = "600 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        `${chamber.label}: ${isZero ? "ZERO FRICTION" : "HIGH FRICTION"}`,
        midX,
        height - 10
      );
    }
    ctx.restore();
  }

  /**
   * Draw animated ice shards separating from the glacier cliffs during calving.
   */
  function drawCalvingShards(width, height) {
    for (const shard of state.calving.shards) {
      const x = shard.nx * width;
      const y = shard.ny * height;
      const s = shard.size;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(shard.rot);
      ctx.globalAlpha = shard.alpha;

      ctx.fillStyle = "#9be7ff";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.75, -s * 0.1);
      ctx.lineTo(s * 0.3, s * 0.85);
      ctx.lineTo(-s * 0.65, s * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * Draw compact calving cycle countdown badge below the environment indicator.
   */
  function drawCalvingIndicator() {
    const isFlash = state.calving.flashTimer > 0;
    const isWarn = state.calving.timer <= 2.5;
    const label = isFlash
      ? "CALVING EVENT!"
      : `CALVING IN ${Math.max(0, state.calving.timer).toFixed(1)}s`;
    const x = 14;
    const y = 44;

    ctx.save();
    ctx.font = "700 10px system-ui, sans-serif";
    const textW = ctx.measureText(label).width;
    const boxW = textW + 24;
    const boxH = 22;

    ctx.fillStyle = isFlash
      ? "rgba(84, 34, 24, 0.9)"
      : isWarn
      ? "rgba(62, 38, 18, 0.88)"
      : "rgba(8, 22, 36, 0.78)";
    ctx.strokeStyle = isFlash
      ? "rgba(255, 115, 85, 0.9)"
      : isWarn
      ? "rgba(255, 190, 100, 0.8)"
      : "rgba(130, 210, 240, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeRect(x, y, boxW, boxH);

    ctx.fillStyle = isFlash ? "#ffd2c2" : isWarn ? "#ffe6bd" : "#cde3f0";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + 12, y + boxH / 2 + 0.5);
    ctx.restore();
  }

  /**
   * Draw a clear top-left indicator showing current chamber and friction condition.
   */
  function drawEnvironmentIndicator() {
    const chamberLabel = state.currentChamber ? state.currentChamber.label : "CH-2";
    const isHigh = state.roomCondition === "high_friction";
    const isZero = state.roomCondition === "zero_friction";
    const label = isZero
      ? `${chamberLabel} • ZERO FRICTION`
      : isHigh
      ? `${chamberLabel} • HIGH FRICTION`
      : `${chamberLabel} • NORMAL`;
    const x = 14;
    const y = 14;

    ctx.save();
    ctx.font = "700 10px system-ui, sans-serif";
    const textW = ctx.measureText(label).width;
    const boxW = textW + 26;
    const boxH = 24;

    ctx.fillStyle = isZero
      ? "rgba(18, 36, 68, 0.88)"
      : isHigh
      ? "rgba(56, 30, 18, 0.88)"
      : "rgba(8, 22, 36, 0.82)";
    ctx.strokeStyle = isZero
      ? "rgba(130, 210, 255, 0.85)"
      : isHigh
      ? "rgba(255, 165, 95, 0.78)"
      : "rgba(78, 205, 196, 0.45)";
    ctx.lineWidth = 1.25;
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeRect(x, y, boxW, boxH);

    // Status dot
    ctx.fillStyle = isZero ? "#8fd3ff" : isHigh ? "#ffa45b" : "#4ecdc4";
    ctx.beginPath();
    ctx.arc(x + 11, y + boxH / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isZero ? "#e0f4ff" : isHigh ? "#ffe2c6" : "#cde3f0";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + 20, y + boxH / 2 + 0.5);
    ctx.restore();
  }

  /**
   * Draw concise tutorial guidance during Level 1.
   */
  function drawTutorialPrompt(width) {
    const mapped = state.mappedRecords.length;
    const text =
      mapped === 0
        ? "STEP 1/3: Aim with Mouse • Left-Click or SPACE to Scan"
        : mapped === 1
        ? "STEP 2/3: Use A/D or Arrows to Glide (High vs Zero Friction)"
        : "STEP 3/3: Watch Calving Icebergs! Map the last heat source";

    ctx.save();
    ctx.font = "600 12px system-ui, sans-serif";
    const textW = ctx.measureText(text).width;
    const boxW = textW + 28;
    const boxH = 26;
    const x = (width - boxW) / 2;
    const y = 14;

    ctx.fillStyle = "rgba(8, 22, 36, 0.86)";
    ctx.strokeStyle = "rgba(78, 205, 196, 0.65)";
    ctx.lineWidth = 1.25;
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeRect(x, y, boxW, boxH);

    ctx.fillStyle = "#e6f5fc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, y + boxH / 2 + 0.5);
    ctx.restore();
  }

  /**
   * Draw concise scanning feedback pill above the bolometer gauge.
   */
  function drawScanFeedback(width, height) {
    if (state.scanFeedback.timer <= 0 || !state.scanFeedback.text) return;
    const alpha = Math.min(1, state.scanFeedback.timer / 0.45);
    const tone = state.scanFeedback.tone;
    const color =
      tone === "hit"
        ? `rgba(255, 224, 150, ${alpha.toFixed(3)})`
        : tone === "warn"
        ? `rgba(255, 145, 105, ${alpha.toFixed(3)})`
        : `rgba(175, 220, 240, ${alpha.toFixed(3)})`;

    ctx.save();
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = color;
    ctx.fillText(state.scanFeedback.text, width / 2, height * 0.8 - 24);
    ctx.restore();
  }

  function formatStatusLabel(status) {
    switch (status) {
      case GameState.PLAYING:
        return "Running";
      case GameState.PAUSED:
        return "Paused";
      case GameState.LEVEL_COMPLETE:
        return "Level Complete";
      case GameState.GAME_OVER:
        return "Game Over";
      case GameState.VICTORY:
        return "Victory";
      default:
        return "Menu";
    }
  }

  function syncHud() {
    const total = state.heatSources.length;
    const mapped = state.mappedRecords.length;
    const remaining = Math.max(0, total - mapped);
    const chamberLabel = state.currentChamber ? state.currentChamber.label : "CH-2";
    const frictionShort =
      state.roomCondition === "zero_friction"
        ? "ZERO"
        : state.roomCondition === "high_friction"
        ? "HIGH"
        : "NORM";

    statusEl.textContent = formatStatusLabel(state.status);
    levelEl.textContent = `Level: ${state.level}`;
    mappedEl.textContent = `Mapped: ${mapped}/${total}`;
    remainingEl.textContent = `Left: ${remaining}`;
    frictionEl.textContent = `${chamberLabel}: ${frictionShort}`;
    calvingEl.textContent = `Calving: ${Math.max(0, state.calving.timer).toFixed(1)}s`;
    scoreEl.textContent = `Score: ${state.score}`;
    fpsEl.textContent = `FPS: ${state.fps}`;
    toggleBtn.textContent = state.status === GameState.PAUSED ? "Resume" : "Pause";
  }

  /**
   * Single animation loop driven by requestAnimationFrame.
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

  function ensureLoopRunning() {
    if (state.rafId === null) {
      state.lastFrameTime = 0;
      state.rafId = window.requestAnimationFrame(loop);
    }
  }

  // Menu & state button bindings
  playBtn.addEventListener("click", () => startGame(state.level, true));
  levelPlayBtn.addEventListener("click", () => startGame(state.level, true));
  levelSelectBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "levels" })
  );
  howToPlayBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "how" })
  );
  levelBackBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );
  howBackBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );

  resumeBtn.addEventListener("click", () => transitionTo(GameState.PLAYING));
  pauseResetBtn.addEventListener("click", () => startGame(state.level, false));
  pauseMenuBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );

  nextLevelBtn.addEventListener("click", nextLevel);
  lcMenuBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );

  retryBtn.addEventListener("click", () => startGame(state.level, false));
  goMenuBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );

  playAgainBtn.addEventListener("click", () => startGame(1, true));
  victoryMenuBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );

  muteBtn.addEventListener("click", () => {
    const isMuted = audio.toggleMute();
    muteBtn.textContent = isMuted ? "Audio: Off" : "Audio: On";
  });

  menuBtn.addEventListener("click", () =>
    transitionTo(GameState.MENU, { menuView: "main" })
  );
  toggleBtn.addEventListener("click", togglePause);
  resetBtn.addEventListener("click", () => startGame(state.level, false));

  for (const btn of levelButtons) {
    btn.addEventListener("click", () => {
      state.level = Number(btn.dataset.level);
      syncLevelSelectionUI();
      syncHud();
    });
  }

  function updateAimFromPointer(clientX, clientY) {
    if (state.status !== GameState.PLAYING) return;
    const rect = canvas.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    const rigX = state.player.nx * state.viewport.width;
    const rigY = state.player.ny * state.viewport.height + state.player.bobOffset - 6;

    const dx = pointerX - rigX;
    const dy = pointerY - rigY;
    if (dx === 0 && dy === 0) return;

    const rawAngle = Math.atan2(dy, dx);
    state.player.targetAngle = Math.max(
      state.player.minAngle,
      Math.min(state.player.maxAngle, rawAngle)
    );
  }

  canvas.addEventListener("pointermove", (event) => {
    updateAimFromPointer(event.clientX, event.clientY);
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    updateAimFromPointer(event.clientX, event.clientY);
    triggerScan();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || event.key === "p" || event.key === "P") {
      if (state.status === GameState.PLAYING || state.status === GameState.PAUSED) {
        event.preventDefault();
        togglePause();
      }
      return;
    }

    if (event.key === "r" || event.key === "R") {
      if (
        state.status === GameState.PLAYING ||
        state.status === GameState.PAUSED ||
        state.status === GameState.LEVEL_COMPLETE ||
        state.status === GameState.GAME_OVER
      ) {
        event.preventDefault();
        startGame(state.level, false);
      }
      return;
    }

    if (event.code === "Space") {
      if (state.status === GameState.PLAYING) {
        event.preventDefault();
        triggerScan();
      }
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
      state.input.left = true;
    } else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
      state.input.right = true;
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
      state.input.left = false;
    } else if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
      state.input.right = false;
    }
  });

  window.addEventListener("resize", () => {
    resizeCanvas();
    render();
  });

  /**
   * Draw the central split-lane glacier pillar for Level 2.
   * Divides scanning sightlines into left and right lanes.
   */
  function drawSplitLanePillar(width, height) {
    const cx = width * 0.5;
    const cy = height * 0.42;
    const r = Math.min(width, height) * 0.055;

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle dark base shadow
    ctx.fillStyle = "rgba(4, 12, 22, 0.55)";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.9, r * 1.1, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Central glacier spire
    ctx.fillStyle = "#10283f";
    ctx.strokeStyle = "rgba(120, 225, 240, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.92, -r * 0.15);
    ctx.lineTo(r * 0.72, r * 0.85);
    ctx.lineTo(-r * 0.72, r * 0.85);
    ctx.lineTo(-r * 0.92, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lit icy ridge
    ctx.fillStyle = "rgba(155, 231, 255, 0.25)";
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.92, -r * 0.15);
    ctx.lineTo(0, r * 0.1);
    ctx.lineTo(-r * 0.92, -r * 0.15);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draw large drifting iceberg obstacles with pulsing hazard warning effects.
   */
  function drawIcebergObstacles(width, height) {
    const minDim = Math.min(width, height);
    const pulse = 0.65 + 0.35 * Math.sin(state.elapsedTime * 6);

    for (const berg of state.icebergs) {
      const bob = Math.sin(state.elapsedTime * 1.6 + berg.phase) * 3;
      const x = berg.nx * width;
      const y = berg.ny * height + bob;
      const r = berg.radiusNorm * minDim;
      const hazard = Math.max(berg.warningLevel, state.collisionWarningTimer > 0 ? 0.5 : 0);

      ctx.save();
      ctx.translate(x, y);

      // Visual warning aura when player approaches or collides
      if (hazard > 0.05) {
        const warnR = r * (1.25 + hazard * 0.45 * pulse);
        const warnGrad = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, warnR);
        warnGrad.addColorStop(0, `rgba(255, 110, 75, ${(0.35 * hazard).toFixed(3)})`);
        warnGrad.addColorStop(1, "rgba(255, 80, 50, 0)");
        ctx.fillStyle = warnGrad;
        ctx.beginPath();
        ctx.arc(0, 0, warnR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Solid iceberg polygon body
      ctx.fillStyle = "#163048";
      ctx.strokeStyle =
        hazard > 0.25
          ? `rgba(255, 130, 85, ${(0.75 + 0.25 * pulse).toFixed(3)})`
          : "rgba(130, 215, 240, 0.72)";
      ctx.lineWidth = hazard > 0.25 ? 2.5 : 1.75;
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, r * 0.28);
      ctx.lineTo(-r * 0.62, -r * 0.76);
      ctx.lineTo(r * 0.08, -r * 0.96);
      ctx.lineTo(r * 0.78, -r * 0.42);
      ctx.lineTo(r * 0.96, r * 0.34);
      ctx.lineTo(r * 0.32, r * 0.88);
      ctx.lineTo(-r * 0.5, r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lit upper ice ridge
      ctx.fillStyle = "rgba(170, 232, 250, 0.28)";
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.76);
      ctx.lineTo(r * 0.08, -r * 0.96);
      ctx.lineTo(r * 0.78, -r * 0.42);
      ctx.lineTo(r * 0.04, -r * 0.12);
      ctx.closePath();
      ctx.fill();

      // Subtle hazard diamond emblem in center
      ctx.strokeStyle =
        hazard > 0.25 ? "rgba(255, 190, 120, 0.92)" : "rgba(255, 160, 100, 0.55)";
      ctx.lineWidth = 1.4;
      const d = r * 0.24;
      ctx.beginPath();
      ctx.moveTo(0, -d);
      ctx.lineTo(d, 0);
      ctx.lineTo(0, d);
      ctx.lineTo(-d, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * Draw ONLY detected heat sources. Undetected sources remain invisible.
   */
  function drawHeatSources(width, height) {
    const minDim = Math.min(width, height);
    for (const source of state.heatSources) {
      if (!source.detected) continue;

      const x = source.nx * width;
      const y = source.ny * height;
      const r = source.radius * minDim;
      const pulse = 0.85 + 0.15 * Math.sin(state.elapsedTime * 4 + source.heatIntensity * 6);
      const glowRadius = r * (1.8 + source.revealPulse * 1.2) * pulse;

      ctx.save();

      // Thermal glow aura
      const grad = ctx.createRadialGradient(x, y, 2, x, y, glowRadius);
      grad.addColorStop(0, `rgba(255, 196, 110, ${(0.85 * source.heatIntensity).toFixed(2)})`);
      grad.addColorStop(0.45, `rgba(255, 107, 74, ${(0.48 * source.heatIntensity).toFixed(2)})`);
      grad.addColorStop(1, "rgba(255, 80, 50, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Expanding ping ring when first discovered
      if (source.revealPulse > 0) {
        const ringR = r + (1 - source.revealPulse) * r * 2.1;
        ctx.strokeStyle = `rgba(255, 210, 140, ${source.revealPulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Detected signature marker
      ctx.strokeStyle = "rgba(255, 190, 115, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#ffe6bd";
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        `${source.id} • ${Math.round(source.heatIntensity * 100)}%`,
        x,
        y - r * 0.65
      );

      ctx.restore();
    }
  }

  // Expose minimal state transition helpers for testing/integration.
  window.FjordBolometer = Object.freeze({
    GameState,
    getState: () => state.status,
    getHeatSources: () =>
      state.heatSources.map(({ id, heatIntensity, detected, detectionState }) => ({
        id,
        heatIntensity,
        detected,
        detectionState,
      })),
    transitionTo,
    setRoomCondition: (condition) => {
      if (
        condition === "normal" ||
        condition === "high_friction" ||
        condition === "zero_friction"
      ) {
        state.roomCondition = condition;
      }
    },
    completeCurrentLevel,
    triggerGameOver,
  });

  // Initialize on the Main Menu with a single animation loop.
  resizeCanvas();
  syncLevelSelectionUI();
  transitionTo(GameState.MENU, { menuView: "main" });
  render();
  ensureLoopRunning();
})();
