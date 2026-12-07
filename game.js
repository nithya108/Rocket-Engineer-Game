"use strict";

/**
 * Rocket Engineer (G0184) — 4-Level 2D Space Launch Game
 * Level 1: Basic Rocket Launch (unlimited fuel, no obstacles)
 * Level 2: Fuel Management (limited fuel, stationary obstacles)
 * Level 3: Obstacle Challenge (moving obstacles, shifting platforms, limited fuel)
 * Level 4: Ultimate Rocket Engineer (countdown timer, shifting geometry, moving obstacles, limited fuel)
 */

const CONFIG = {
  WIDTH: 960,
  HEIGHT: 560,
  GRAVITY: 145,
  MAX_THRUST_ACCEL: 310,
  STEER_SPEED: 210,
  ROCKET_RADIUS: 16,
  STORAGE_KEY: "rocket_engineer_progress_v1",
};

const GAME_STATES = {
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  WON: "WON",
  LOST: "LOST",
};

const LEVELS = [
  {
    id: 1,
    name: "Basic Rocket Launch",
    description: "Learn thrust & launch controls. Unlimited fuel, no obstacles.",
    unlimitedFuel: true,
    fuelMax: 100,
    fuelDrainRate: 0,
    timeLimit: null,
    pad: { x: 480, y: 505, w: 120, h: 16 },
    target: { x: 480, y: 78, w: 140, h: 24 },
    obstacles: [],
    rewards: [{ x: 480, y: 290, r: 12 }],
  },
  {
    id: 2,
    name: "Fuel Management",
    description: "Limited fuel and stationary space debris. Balance thrust carefully.",
    unlimitedFuel: false,
    fuelMax: 100,
    fuelDrainRate: 13,
    timeLimit: null,
    pad: { x: 220, y: 505, w: 110, h: 16 },
    target: { x: 740, y: 82, w: 130, h: 24 },
    obstacles: [
      { x: 350, y: 310, w: 130, h: 20, vx: 0, minX: 350, maxX: 350 },
      { x: 560, y: 210, w: 130, h: 20, vx: 0, minX: 560, maxX: 560 },
    ],
    rewards: [
      { x: 340, y: 410, r: 12 },
      { x: 580, y: 145, r: 12 },
    ],
  },
  {
    id: 3,
    name: "Obstacle Challenge",
    description: "Moving space obstacles and shifting platforms. Steer with precision.",
    unlimitedFuel: false,
    fuelMax: 100,
    fuelDrainRate: 15,
    timeLimit: null,
    pad: { x: 180, y: 505, w: 105, h: 16 },
    target: { x: 770, y: 80, w: 120, h: 24, vx: 65, minX: 640, maxX: 840 },
    obstacles: [
      { x: 320, y: 360, w: 120, h: 20, vx: 110, minX: 180, maxX: 680 },
      { x: 520, y: 240, w: 120, h: 20, vx: -125, minX: 220, maxX: 720 },
      { x: 400, y: 150, w: 100, h: 20, vx: 95, minX: 250, maxX: 650 },
    ],
    rewards: [
      { x: 380, y: 430, r: 12 },
      { x: 600, y: 300, r: 12 },
    ],
  },
  {
    id: 4,
    name: "Ultimate Rocket Engineer",
    description: "Countdown timer, limited fuel, shifting geometry, and fast hazards.",
    unlimitedFuel: false,
    fuelMax: 100,
    fuelDrainRate: 16.5,
    timeLimit: 32,
    pad: { x: 480, y: 505, w: 100, h: 16 },
    target: { x: 480, y: 76, w: 115, h: 24, vx: 95, minX: 220, maxX: 740 },
    obstacles: [
      { x: 260, y: 390, w: 125, h: 20, vx: 145, minX: 120, maxX: 720 },
      { x: 560, y: 295, w: 125, h: 20, vx: -155, minX: 140, maxX: 740 },
      { x: 340, y: 200, w: 125, h: 20, vx: 165, minX: 160, maxX: 720 },
    ],
    rewards: [
      { x: 260, y: 340, r: 12 },
      { x: 700, y: 245, r: 12 },
      { x: 480, y: 140, r: 12 },
    ],
  },
];

const hasDOM = typeof document !== "undefined";
const canvas = hasDOM ? document.getElementById("gameCanvas") : null;
const ctx = canvas ? canvas.getContext("2d") : null;

const ui = hasDOM
  ? {
      levelBadge: document.getElementById("levelBadge"),
      levelSubtitle: document.getElementById("levelSubtitle"),
      fuelFill: document.getElementById("fuelFill"),
      hudFuel: document.getElementById("hudFuel"),
      thrustFill: document.getElementById("thrustFill"),
      hudThrust: document.getElementById("hudThrust"),
      hudAlt: document.getElementById("hudAlt"),
      hudTimer: document.getElementById("hudTimer"),
      hudScore: document.getElementById("hudScore"),
      soundBtn: document.getElementById("soundBtn"),
      pauseBtn: document.getElementById("pauseBtn"),
      levelsBtn: document.getElementById("levelsBtn"),
      restartBtn: document.getElementById("restartBtn"),
      menuOverlay: document.getElementById("menuOverlay"),
      playBtn: document.getElementById("playBtn"),
      menuLevelsBtn: document.getElementById("menuLevelsBtn"),
      levelSelectOverlay: document.getElementById("levelSelectOverlay"),
      closeLevelsBtn: document.getElementById("closeLevelsBtn"),
      levelCardsGrid: document.getElementById("levelCardsGrid"),
      pauseOverlay: document.getElementById("pauseOverlay"),
      resumeBtn: document.getElementById("resumeBtn"),
      pauseRestartBtn: document.getElementById("pauseRestartBtn"),
      pauseMenuBtn: document.getElementById("pauseMenuBtn"),
      resultOverlay: document.getElementById("resultOverlay"),
      resultCard: document.getElementById("resultCard"),
      resultTitle: document.getElementById("resultTitle"),
      resultBody: document.getElementById("resultBody"),
      nextLevelBtn: document.getElementById("nextLevelBtn"),
      retryBtn: document.getElementById("retryBtn"),
      resultMenuBtn: document.getElementById("resultMenuBtn"),
    }
  : null;

const audio = {
  ctx: null,
  enabled: true,
  ensure() {
    if (!this.enabled || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  play(freq, dur, type = "sine", gainVal = 0.06, slide = null) {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(25, slide), now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  sfx(kind) {
    if (!this.enabled) return;
    if (kind === "launch") this.play(180, 0.28, "sawtooth", 0.08, 420);
    else if (kind === "reward") this.play(660, 0.12, "triangle", 0.07, 990);
    else if (kind === "hit") this.play(140, 0.3, "sawtooth", 0.11, 40);
    else if (kind === "win") [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.play(f, 0.15, "triangle", 0.07), i * 80));
  },
  toggle() {
    this.enabled = !this.enabled;
    if (hasDOM && ui.soundBtn) ui.soundBtn.textContent = this.enabled ? "Sound: ON" : "Sound: OFF";
  },
};

const input = { left: false, right: false, up: false, down: false };
const stars = Array.from({ length: 65 }, (_, i) => ({
  x: (i * 149) % CONFIG.WIDTH,
  y: (i * 97) % CONFIG.HEIGHT,
  r: (i % 3) * 0.7 + 0.8,
}));

let progress = loadProgress();
let state = null;
let lastTime = 0;

function loadProgress() {
  const fallback = { unlockedLevel: 1, completed: {} };
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.max(1, Math.min(LEVELS.length, Number(parsed.unlockedLevel) || 1)),
      completed: parsed.completed && typeof parsed.completed === "object" ? parsed.completed : {},
    };
  } catch {
    return fallback;
  }
}

function saveProgress() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

function createLevelState(levelIndex, gameState = GAME_STATES.PLAYING) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const spec = LEVELS[idx];
  return {
    gameState,
    levelIndex: idx,
    levelId: spec.id,
    levelName: spec.name,
    unlimitedFuel: spec.unlimitedFuel,
    timeLeft: spec.timeLimit,
    score: 0,
    elapsed: 0,
    rocket: {
      x: spec.pad.x,
      y: spec.pad.y - CONFIG.ROCKET_RADIUS,
      vx: 0,
      vy: 0,
      radius: CONFIG.ROCKET_RADIUS,
      thrust: 55, // 0..100
      fuel: spec.fuelMax,
      launched: false,
    },
    pad: { ...spec.pad },
    target: { ...spec.target },
    obstacles: spec.obstacles.map((o) => ({ ...o })),
    rewards: spec.rewards.map((r) => ({ ...r, collected: false })),
    particles: [],
  };
}

function hideAllOverlays() {
  if (!hasDOM) return;
  ui.menuOverlay.classList.add("hidden");
  ui.levelSelectOverlay.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  ui.resultOverlay.classList.add("hidden");
}

function startLevel(levelIndex) {
  const targetId = (LEVELS[levelIndex] && LEVELS[levelIndex].id) || 1;
  if (targetId > progress.unlockedLevel) return false;
  state = createLevelState(levelIndex, GAME_STATES.PLAYING);
  hideAllOverlays();
  updateHUD();
  return true;
}

function restartLevel() {
  startLevel(state ? state.levelIndex : 0);
}

function launchRocket() {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  const r = state.rocket;
  if (r.launched) return;
  if (r.thrust < 35) {
    triggerEnd(false, "Thrust too low! Increase thrust above 35% before launching.");
    return;
  }
  r.launched = true;
  r.vy = -45;
  audio.sfx("launch");
}

function triggerEnd(won, reason) {
  if (!state) return;
  state.gameState = won ? GAME_STATES.WON : GAME_STATES.LOST;
  if (won) {
    state.score += 500 + Math.round(state.rocket.fuel * 3);
    progress.completed[state.levelId] = true;
    if (state.levelId >= progress.unlockedLevel && state.levelId < LEVELS.length) {
      progress.unlockedLevel = state.levelId + 1;
    }
    saveProgress();
    audio.sfx("win");
  } else {
    audio.sfx("hit");
  }
  if (!hasDOM) return;
  ui.resultOverlay.classList.remove("hidden");
  ui.resultCard.classList.toggle("lose", !won);
  if (won) {
    const hasNext = state.levelIndex < LEVELS.length - 1;
    ui.resultTitle.textContent = hasNext ? `LEVEL ${state.levelId} COMPLETE!` : "MASTER ROCKET ENGINEER!";
    ui.resultBody.textContent = `${reason} Score: ${state.score}`;
    ui.nextLevelBtn.classList.toggle("hidden", !hasNext);
  } else {
    ui.resultTitle.textContent = "LAUNCH FAILED";
    ui.resultBody.textContent = reason;
    ui.nextLevelBtn.classList.add("hidden");
  }
  updateHUD();
}

function update(dt) {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  const spec = LEVELS[state.levelIndex];
  const r = state.rocket;
  state.elapsed += dt;

  // Countdown timer if applicable
  if (state.timeLeft !== null) {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      triggerEnd(false, "Mission timer expired!");
      return;
    }
  }

  // Thrust adjustment
  if (input.up) r.thrust = Math.min(100, r.thrust + 45 * dt);
  if (input.down) r.thrust = Math.max(0, r.thrust - 45 * dt);

  // Moving target & obstacles
  if (state.target.vx) {
    state.target.x += state.target.vx * dt;
    if (state.target.x < state.target.minX || state.target.x > state.target.maxX) {
      state.target.vx *= -1;
      state.target.x = Math.max(state.target.minX, Math.min(state.target.maxX, state.target.x));
    }
  }
  for (const o of state.obstacles) {
    if (o.vx) {
      o.x += o.vx * dt;
      if (o.x < o.minX || o.x > o.maxX) {
        o.vx *= -1;
        o.x = Math.max(o.minX, Math.min(o.maxX, o.x));
      }
    }
  }

  // Rocket flight physics
  if (r.launched) {
    const hasFuel = state.unlimitedFuel || r.fuel > 0;
    const thrustAccel = hasFuel ? (r.thrust / 100) * CONFIG.MAX_THRUST_ACCEL : 0;
    r.vy += (CONFIG.GRAVITY - thrustAccel) * dt;

    if (!state.unlimitedFuel && r.thrust > 0 && r.fuel > 0) {
      r.fuel = Math.max(0, r.fuel - (r.thrust / 100) * spec.fuelDrainRate * dt);
    }

    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const wobble = r.thrust > 85 ? Math.sin(state.elapsed * 24) * 90 : 0;
    r.vx = steer * CONFIG.STEER_SPEED + wobble;

    r.x = Math.max(r.radius + 10, Math.min(CONFIG.WIDTH - r.radius - 10, r.x + r.vx * dt));
    r.y += r.vy * dt;

    // Exhaust particles
    if (hasFuel && r.thrust > 10) {
      state.particles.push({
        x: r.x + (Math.random() - 0.5) * 8,
        y: r.y + r.radius,
        vy: 80 + Math.random() * 60,
        life: 0.25,
      });
    }

    // Ground crash
    if (r.y + r.radius > CONFIG.HEIGHT - 10) {
      triggerEnd(false, "Rocket crashed into the launchpad!");
      return;
    }

    // Obstacle collision
    for (const o of state.obstacles) {
      const cx = Math.max(o.x, Math.min(r.x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(r.y, o.y + o.h));
      if (Math.hypot(r.x - cx, r.y - cy) < r.radius - 2) {
        triggerEnd(false, "Rocket collided with a space hazard!");
        return;
      }
    }

    // Rewards
    for (const rw of state.rewards) {
      if (!rw.collected && Math.hypot(r.x - rw.x, r.y - rw.y) <= r.radius + rw.r) {
        rw.collected = true;
        state.score += 100;
        if (!state.unlimitedFuel) r.fuel = Math.min(100, r.fuel + 20);
        audio.sfx("reward");
      }
    }

    // Target landing zone
    const t = state.target;
    if (
      r.x >= t.x - t.w / 2 &&
      r.x <= t.x + t.w / 2 &&
      r.y - r.radius <= t.y + t.h / 2 &&
      r.y + r.radius >= t.y - t.h / 2
    ) {
      triggerEnd(true, "Rocket reached the target landing zone!");
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

function updateHUD() {
  if (!hasDOM || !state) return;
  const r = state.rocket;
  ui.levelBadge.textContent = `LVL ${state.levelId} / ${LEVELS.length}`;
  ui.levelSubtitle.textContent = state.levelName;
  ui.fuelFill.style.width = `${Math.round(r.fuel)}%`;
  ui.hudFuel.textContent = state.unlimitedFuel ? "UNL" : `${Math.round(r.fuel)}%`;
  ui.thrustFill.style.width = `${Math.round(r.thrust)}%`;
  ui.hudThrust.textContent = `${Math.round(r.thrust)}%`;
  ui.hudAlt.textContent = `${Math.max(0, Math.round(state.pad.y - r.radius - r.y))}m`;
  ui.hudTimer.textContent = state.timeLeft === null ? "--" : `${Math.ceil(state.timeLeft)}s`;
  ui.hudScore.textContent = `${state.score}`;
  ui.pauseBtn.textContent = state.gameState === GAME_STATES.PAUSED ? "Resume" : "Pause";
}

function openLevelSelect() {
  if (!hasDOM) return;
  ui.levelCardsGrid.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const unlocked = lvl.id <= progress.unlockedLevel;
    const completed = Boolean(progress.completed[lvl.id]);
    const card = document.createElement("button");
    card.type = "button";
    card.className = `level-card${unlocked ? "" : " locked"}${completed ? " completed" : ""}`;
    card.innerHTML = `<strong>Level ${lvl.id}: ${lvl.name}</strong><span>${lvl.description}</span><small>${completed ? "COMPLETED" : unlocked ? "UNLOCKED" : "LOCKED"}</small>`;
    if (unlocked) card.addEventListener("click", () => startLevel(idx));
    ui.levelCardsGrid.appendChild(card);
  });
  hideAllOverlays();
  ui.levelSelectOverlay.classList.remove("hidden");
}

function render() {
  if (!ctx || !state) return;
  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.fillStyle = "#040814";
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  // Stars & planet
  ctx.fillStyle = "rgba(248, 250, 252, 0.7)";
  for (const s of stars) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(140, 110, 38, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
  ctx.fill();

  // Target landing zone
  const t = state.target;
  ctx.fillStyle = "rgba(52, 211, 153, 0.25)";
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 2.5;
  ctx.fillRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h);
  ctx.strokeRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h);

  // Launchpad
  const pad = state.pad;
  ctx.fillStyle = "#334155";
  ctx.fillRect(pad.x - pad.w / 2, pad.y, pad.w, pad.h);

  // Obstacles
  ctx.fillStyle = "#7f1d1d";
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 2;
  for (const o of state.obstacles) {
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  }

  // Rewards
  for (const rw of state.rewards) {
    if (rw.collected) continue;
    ctx.beginPath();
    ctx.arc(rw.x, rw.y, rw.r, 0, Math.PI * 2);
    ctx.fillStyle = "#fbbf24";
    ctx.fill();
  }

  // Exhaust particles
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(245, 158, 11, ${p.life * 4})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rocket
  const r = state.rocket;
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(0, -2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function gameLoop(ts) {
  if (!lastTime) lastTime = ts;
  const dt = Math.min(0.05, (ts - lastTime) / 1000);
  lastTime = ts;
  update(dt);
  updateHUD();
  render();
  if (typeof requestAnimationFrame !== "undefined") requestAnimationFrame(gameLoop);
}

if (hasDOM) {
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") input.up = true;
    if (e.key === "ArrowDown") input.down = true;
    if (e.key === "ArrowLeft") input.left = true;
    if (e.key === "ArrowRight") input.right = true;
    if (e.code === "Space") {
      e.preventDefault();
      launchRocket();
    }
    if (e.key.toLowerCase() === "p" || e.key === "Escape") {
      if (state && state.gameState === GAME_STATES.PLAYING) {
        state.gameState = GAME_STATES.PAUSED;
        ui.pauseOverlay.classList.remove("hidden");
      } else if (state && state.gameState === GAME_STATES.PAUSED) {
        state.gameState = GAME_STATES.PLAYING;
        ui.pauseOverlay.classList.add("hidden");
      }
      updateHUD();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowUp") input.up = false;
    if (e.key === "ArrowDown") input.down = false;
    if (e.key === "ArrowLeft") input.left = false;
    if (e.key === "ArrowRight") input.right = false;
  });

  ui.playBtn.addEventListener("click", () => startLevel(0));
  ui.menuLevelsBtn.addEventListener("click", openLevelSelect);
  ui.levelsBtn.addEventListener("click", openLevelSelect);
  ui.closeLevelsBtn.addEventListener("click", () => {
    ui.levelSelectOverlay.classList.add("hidden");
    if (state && state.gameState === GAME_STATES.MENU) ui.menuOverlay.classList.remove("hidden");
  });
  ui.soundBtn.addEventListener("click", () => audio.toggle());
  ui.pauseBtn.addEventListener("click", () => {
    if (!state) return;
    if (state.gameState === GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PAUSED;
      ui.pauseOverlay.classList.remove("hidden");
    } else if (state.gameState === GAME_STATES.PAUSED) {
      state.gameState = GAME_STATES.PLAYING;
      ui.pauseOverlay.classList.add("hidden");
    }
    updateHUD();
  });
  ui.resumeBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.PLAYING;
    ui.pauseOverlay.classList.add("hidden");
    updateHUD();
  });
  ui.pauseRestartBtn.addEventListener("click", restartLevel);
  ui.pauseMenuBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.MENU;
    hideAllOverlays();
    ui.menuOverlay.classList.remove("hidden");
  });
  ui.restartBtn.addEventListener("click", restartLevel);
  ui.retryBtn.addEventListener("click", restartLevel);
  ui.resultMenuBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.MENU;
    hideAllOverlays();
    ui.menuOverlay.classList.remove("hidden");
  });
  ui.nextLevelBtn.addEventListener("click", () => {
    if (state && state.levelIndex < LEVELS.length - 1) startLevel(state.levelIndex + 1);
  });

  state = createLevelState(0, GAME_STATES.MENU);
  updateHUD();
  requestAnimationFrame(gameLoop);
} else {
  startLevel(0);
}

const RocketAPI = {
  CONFIG,
  GAME_STATES,
  LEVELS,
  startLevel,
  restartLevel,
  launchRocket,
  step: update,
  getProgress: () => ({ ...progress, completed: { ...progress.completed } }),
  getState: () => state,
};

if (typeof window !== "undefined") window.RocketEngineer = RocketAPI;
if (typeof module !== "undefined" && module.exports) module.exports = RocketAPI;
