const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;
const GROUND_Y = 330;
const BEST_KEY = "coffee_run_best_v1";

const el = (id) => document.getElementById(id);

const QUIPS = [
  "Kesandung error 502.",
  "Ke-tag 'quick call?' pas lagi lari.",
  "Kurang Es Kopi Susu, bro.",
  "Bug produksi masih ngejar sampe parkiran.",
  "Tumpukan PR terlalu tinggi buat diloncatin.",
  "Stamina habis sebelum nyampe warkop.",
];

const SKY_PHASES = [
  { name: "Golden Hour", top: [46, 56, 110], mid: [168, 92, 118], bot: [251, 176, 108], sun: 1, rain: 0 },
  { name: "Sunset", top: [28, 19, 51], mid: [76, 38, 88], bot: [232, 122, 93], sun: 0.9, rain: 0 },
  { name: "Twilight", top: [13, 18, 44], mid: [36, 34, 78], bot: [110, 62, 118], sun: 0.25, rain: 0.1 },
  { name: "Midnight Rain", top: [8, 11, 26], mid: [18, 25, 50], bot: [38, 46, 78], sun: 0, rain: 1 },
];

const NEON_SIGNS = ["WARKOP", "NGOPI", "KOPI 24H", "NO DEPLOY", "INDOMIE"];

class AudioEngine {
  constructor() {
    this.sfxOn = true;
    this.musicOn = true;
    this.ctx = null;
    this.beatTimer = null;
    this.beatStep = 0;
  }

  ensure() {
    if (!this.sfxOn && !this.musicOn) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = "sine", vol = 0.07, slide = null, delay = 0) {
    if (!this.sfxOn) return;
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur);
  }

  jump(isDouble) {
    this.tone(isDouble ? 450 : 320, 0.12, "triangle", 0.08, isDouble ? 790 : 560);
  }
  slide() {
    this.tone(240, 0.09, "sine", 0.04, 145);
  }
  pickup(combo, big) {
    const boost = Math.min(combo, 8) * 32;
    this.tone((big ? 660 : 587) + boost, 0.1, "sine", 0.08, null, 0);
    this.tone((big ? 988 : 880) + boost, 0.16, "triangle", 0.08, null, 0.07);
  }
  powerup() {
    this.tone(440, 0.1, "triangle", 0.08, null, 0);
    this.tone(660, 0.1, "triangle", 0.08, null, 0.07);
    this.tone(880, 0.2, "sine", 0.09, null, 0.14);
  }
  rush() {
    this.tone(523, 0.12, "triangle", 0.09, null, 0);
    this.tone(659, 0.12, "triangle", 0.09, null, 0.08);
    this.tone(784, 0.12, "triangle", 0.09, null, 0.16);
    this.tone(1046, 0.3, "sine", 0.1, null, 0.24);
  }
  checkpoint() {
    this.tone(587, 0.1, "triangle", 0.08, null, 0);
    this.tone(740, 0.1, "triangle", 0.08, null, 0.09);
    this.tone(880, 0.22, "sine", 0.09, null, 0.18);
  }
  smash() {
    this.tone(190, 0.12, "square", 0.06, 440);
  }
  muteDeflect() {
    this.tone(760, 0.1, "triangle", 0.06, 1120);
  }
  bonk() {
    this.tone(180, 0.3, "sawtooth", 0.1, 62);
  }

  startBeat() {
    if (this.beatTimer) return;
    const bassNotes = [110, 110, 130.8, 98]; // cozy A minor lo-fi loop
    this.beatTimer = setInterval(() => {
      if (!this.musicOn || !state.running) return;
      const c = this.ensure();
      if (!c) return;
      const t = c.currentTime;
      const step = this.beatStep % 8;
      // Soft kick on 0 and 4
      if (step === 0 || step === 4) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(125, t);
        o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
        g.gain.setValueAtTime(0.055, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + 0.17);
      }
      // Gentle bass pluck on even beats
      if (step % 2 === 0) {
        const f = bassNotes[Math.floor(this.beatStep / 8) % bassNotes.length];
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.025, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + 0.3);
      }
      // Subtle off-beat tick
      if (step % 2 === 1) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(980, t);
        g.gain.setValueAtTime(0.008, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + 0.035);
      }
      this.beatStep++;
    }, 240);
  }
}

const sfx = new AudioEngine();

// Parallax world props generated once.
const farBuildings = Array.from({ length: 16 }, (_, i) => ({
  x: i * 85,
  w: 48 + ((i * 29) % 44),
  h: 72 + ((i * 53) % 125),
}));
const nearBuildings = Array.from({ length: 14 }, (_, i) => ({
  x: i * 112,
  w: 62 + ((i * 37) % 42),
  h: 58 + ((i * 41) % 92),
  sign: i % 3 === 0 ? NEON_SIGNS[i % NEON_SIGNS.length] : null,
  signColor: i % 2 === 0 ? "#fbbf24" : "#38bdf8",
}));
const trees = Array.from({ length: 10 }, (_, i) => ({
  x: i * 135 + 40,
  r: 18 + (i % 3) * 6,
}));
const poles = Array.from({ length: 6 }, (_, i) => ({
  x: i * 240 + 80,
}));
const clouds = Array.from({ length: 5 }, (_, i) => ({
  x: i * 230 + 60,
  y: 48 + (i % 3) * 34,
  s: 0.8 + (i % 3) * 0.28,
}));
const stars = Array.from({ length: 38 }, (_, i) => ({
  x: (i * 97) % W,
  y: 14 + ((i * 43) % 136),
  r: 0.9 + (i % 2) * 0.8,
  twinkle: i * 1.1,
}));
const raindrops = Array.from({ length: 60 }, () => ({
  x: Math.random() * W,
  y: Math.random() * GROUND_Y,
  len: 10 + Math.random() * 10,
}));

const state = {
  phase: "start", // start | playing | tumbling | over
  running: false,
  score: 0,
  best: 0,
  lives: 3,
  flight: 0,
  recover: 0,
  cups: 0,
  combo: 1,
  comboTimer: 0,
  rushMeter: 0,
  rushTimer: 0,
  noiseCancelTimer: 0,
  magnetTimer: 0,
  nextCheckpoint: 1000,
  checkpointBanner: null,
  hitstop: 0,
  tumbleTimer: 0,
  speed: 350,
  scroll: 0,
  time: 0,
  spawnTimer: 1.0,
  itemTimer: 0.7,
  lastTime: 0,
  raf: null,
  shake: 0,
  scooterX: W + 120,
  obstacles: [],
  items: [],
  particles: [],
  popups: [],
  afterimages: [],
  player: {
    x: 130,
    y: GROUND_Y,
    vy: 0,
    w: 38,
    h: 56,
    jumps: 0,
    coyote: 0,
    jumpBuffer: 0,
    sliding: false,
    runPhase: 0,
    scaleX: 1,
    scaleY: 1,
    rot: 0,
    slideDustTimer: 0,
  },
};

try { state.best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* Session only. */ }

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
}

function currentSky() {
  const cycle = (state.scroll / 4500) % SKY_PHASES.length;
  const idx = Math.floor(cycle);
  const next = (idx + 1) % SKY_PHASES.length;
  const t = cycle - idx;
  const a = SKY_PHASES[idx];
  const b = SKY_PHASES[next];
  return {
    name: a.name,
    top: lerpRGB(a.top, b.top, t),
    mid: lerpRGB(a.mid, b.mid, t),
    bot: lerpRGB(a.bot, b.bot, t),
    sun: lerp(a.sun, b.sun, t),
    rain: lerp(a.rain, b.rain, t),
  };
}

function spawnParticles(x, y, color, count = 8, speed = 170) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (0.35 + Math.random() * 0.75) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 65,
      life: 0.35 + Math.random() * 0.3,
      maxLife: 0.65,
      r: 2.4 + Math.random() * 3.5,
      color,
    });
  }
}

function addPopup(x, y, text, color = "#fde047") {
  state.popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
}

function requestJump() {
  if (state.phase !== "playing" || state.flight > 0) return;
  state.player.jumpBuffer = 0.13;
}

function tryExecuteJump() {
  const p = state.player;
  if (p.jumpBuffer <= 0) return;
  if (p.coyote > 0 || p.jumps < 2) {
    const isDouble = p.coyote <= 0 && p.jumps >= 1;
    p.vy = isDouble ? -565 : -615;
    p.jumps = isDouble ? 2 : 1;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.sliding = false;
    p.scaleX = 0.8;
    p.scaleY = 1.24;
    sfx.jump(isDouble);
    spawnParticles(p.x + p.w / 2, p.y, isDouble ? "#fde047" : "#e2d8f0", isDouble ? 11 : 6, 125);
  }
}

function setSlide(on) {
  if (state.phase !== "playing" || state.flight > 0) return;
  const p = state.player;
  if (on && !p.sliding) {
    p.sliding = true;
    if (p.y < GROUND_Y) p.vy = Math.max(p.vy, 540);
    sfx.slide();
  } else if (!on) {
    p.sliding = false;
  }
}

function spawnObstacle() {
  const r = state.wave === 1 ? 0.4 : state.wave === 2 ? 0 : Math.random();
  if (r < 0.27) {
    state.obstacles.push({
      kind: "ping",
      x: W + 40,
      y: GROUND_Y - 36,
      w: 62,
      h: 34,
      label: Math.random() < 0.5 ? "quick call?" : "P",
      bob: Math.random() * Math.PI * 2,
    });
  } else if (r < 0.57) {
    state.obstacles.push({ kind: "bug", x: W + 40, y: GROUND_Y, w: 44, h: 32, leg: 0 });
  } else if (r < 0.82) {
    state.obstacles.push({ kind: "err502", x: W + 40, y: GROUND_Y, w: 48, h: 48 });
  } else {
    state.obstacles.push({ kind: "lembur", x: W + 40, y: GROUND_Y, w: 42, h: 62 });
  }
}

function item(kind, x, height) {
  state.items.push({ kind, x, y: GROUND_Y - height, w: 30, h: 30, bob: 0 });
}

function nextWave() {
  if (state.wave % 9 === 8 && state.obstacles.some(o => o.x + o.w > state.player.x)) return;
  state.wave++;
  if (state.wave % 9 === 0) {
    state.flight = 5;
    state.spawnTimer = 5;
    state.itemTimer = 0;
    sfx.powerup();
    return;
  }
  spawnObstacle();
  const o = state.obstacles.at(-1);
  const low = o.kind === "ping";
  const center = o.x + o.w / 2 - 15;
  for (let i = -1; i <= 1; i++) {
    const kind = i === 0 && state.wave % 3 === 0 ? "indomie" : "kopi";
    item(kind, center + i * state.speed * 0.18, low ? 15 : 139 - 29 * i * i);
  }
  if (state.wave % 4 === 0) item(Math.random() < 0.5 ? "magnet" : "headphones", center + state.speed * 0.67, 29);
  state.spawnTimer = Math.max(1.24, 2.05 - state.wave * 0.033) + Math.random() * 0.23;
}

function updateHUD() {
  el("lives").textContent = "♥".repeat(state.lives) + "♡".repeat(3 - state.lives);
  el("score").textContent = Math.floor(state.score).toLocaleString("en-US");
  el("best").textContent = Math.floor(state.best).toLocaleString("en-US");
  el("combo").textContent = `x${state.combo}`;
  el("cups").textContent = state.cups;
  const rushing = state.rushTimer > 0;
  const pct = rushing ? (state.rushTimer / 5) * 100 : (state.rushMeter / 5) * 100;
  el("rush-fill").style.width = `${Math.max(0, Math.min(100, pct))}%`;
  el("rush-lbl").textContent = rushing ? "RUSH ACTIVE!" : `KOPISUS ${state.rushMeter}/5`;
  el("rush-lbl").classList.toggle("active", rushing);
  el("buff-nc").classList.toggle("hidden", state.noiseCancelTimer <= 0);
  el("buff-nc").textContent = `🎧 MUTED ${Math.ceil(state.noiseCancelTimer)}s`;
  el("buff-mag").classList.toggle("hidden", state.magnetTimer <= 0);
  el("buff-mag").textContent = `🧲 MAGNET ${Math.ceil(state.magnetTimer)}s`;
  el("phase-label").textContent = `${currentSky().name} · Ngopi dulu, prod belakangan`;
}

function playerHitbox() {
  const p = state.player;
  if (p.sliding && p.y >= GROUND_Y - 2) {
    return { x: p.x + 6, y: p.y - 30, w: p.w + 8, h: 28 };
  }
  return { x: p.x + 7, y: p.y - p.h + 8, w: p.w - 14, h: p.h - 10 };
}

function obstacleHitbox(o) {
  return { x: o.x + 6, y: o.y - o.h + 6, w: o.w - 12, h: o.h - 8 };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function triggerBonk() {
  state.phase = "tumbling";
  state.tumbleTimer = 0.65;
  state.player.vy = -340;
  state.shake = 0.4;
  sfx.bonk();
  spawnParticles(state.player.x + state.player.w / 2, state.player.y - 24, "#fb7185", 20, 240);
}

function finishGameOver() {
  state.phase = "over";
  state.running = false;
  if (state.score > state.best) {
    state.best = Math.floor(state.score);
    try { localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* Session only. */ }
  }
  el("quip").textContent = QUIPS[Math.floor(Math.random() * QUIPS.length)];
  el("over-score").textContent = Math.floor(state.score).toLocaleString("en-US");
  el("over-best").textContent = Math.floor(state.best).toLocaleString("en-US");
  el("over-cups").textContent = state.cups;
  el("over-overlay").classList.remove("hidden");
  updateHUD();
}

function startGame() {
  Object.assign(state, {
    phase: "playing",
    running: true,
    wave: 0,
    lives: 3,
    recover: 0,
    flight: 0,
    scroll: 0,
    score: 0,
    cups: 0,
    combo: 1,
    comboTimer: 0,
    rushMeter: 0,
    rushTimer: 0,
    noiseCancelTimer: 0,
    magnetTimer: 0,
    nextCheckpoint: 1000,
    checkpointBanner: null,
    hitstop: 0,
    tumbleTimer: 0,
    speed: 350,
    spawnTimer: 1.0,
    itemTimer: 0.65,
    shake: 0,
    obstacles: [],
    items: [],
    particles: [],
    popups: [],
    afterimages: [],
  });
  Object.assign(state.player, {
    y: GROUND_Y,
    vy: 0,
    jumps: 0,
    coyote: 0.11,
    jumpBuffer: 0,
    sliding: false,
    runPhase: 0,
    scaleX: 1,
    scaleY: 1,
    rot: 0,
  });
  el("start-overlay").classList.add("hidden");
  el("over-overlay").classList.add("hidden");
  item("kopi", 480, 30);
  item("kopi", 565, 30);
  sfx.startBeat();
  updateHUD();
  state.lastTime = performance.now();
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = requestAnimationFrame(loop);
}

function update(dt) {
  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - dt);
    return;
  }

  // Particles & popups animate during both play & bonk tumble.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 440 * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 50 * dt;
    pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }
  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    state.afterimages[i].life -= dt;
    if (state.afterimages[i].life <= 0) state.afterimages.splice(i, 1);
  }

  if (state.phase === "tumbling") {
    const p = state.player;
    p.vy += 1200 * dt;
    p.y += p.vy * dt;
    p.rot += dt * 11;
    state.tumbleTimer -= dt;
    if (state.tumbleTimer <= 0) finishGameOver();
    return;
  }

  const rushing = state.rushTimer > 0;
  if (rushing) state.rushTimer = Math.max(0, state.rushTimer - dt);
  if (state.noiseCancelTimer > 0) state.noiseCancelTimer = Math.max(0, state.noiseCancelTimer - dt);
  if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }

  state.speed = Math.min(555, 350 + state.scroll * 0.005);
  const effectiveSpeed = state.speed * (rushing ? 1.25 : 1);
  state.scroll += effectiveSpeed * dt;
  state.score += dt * (rushing ? 26 : 14);
  state.scooterX -= effectiveSpeed * 0.58 * dt;
  if (state.scooterX < -120) state.scooterX = W + 240 + Math.random() * 280;

  // Warkop Checkpoint every 1000 points
  if (state.score >= state.nextCheckpoint) {
    state.checkpointBanner = { x: W + 60, label: `WARKOP ${state.nextCheckpoint}!` };
    state.nextCheckpoint += 1000;
    state.score += 250;
    sfx.checkpoint();
    spawnParticles(state.player.x + 20, state.player.y - 60, "#34d399", 22, 260);
    spawnParticles(state.player.x + 20, state.player.y - 60, "#fbbf24", 16, 230);
    addPopup(state.player.x + 20, state.player.y - 80, "CHECKPOINT +250!", "#34d399");
  }
  if (state.checkpointBanner) {
    state.checkpointBanner.x -= effectiveSpeed * dt;
    if (state.checkpointBanner.x < -220) state.checkpointBanner = null;
  }

  // Player physics + coyote time + jump buffer
  const p = state.player;
  const onGround = p.y >= GROUND_Y - 1;
  if (onGround) {
    p.coyote = 0.11;
    p.jumps = 0;
  } else {
    p.coyote = Math.max(0, p.coyote - dt);
  }
  if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  tryExecuteJump();

  const wasAir = p.y < GROUND_Y;
  p.vy += 1650 * dt;
  p.y += p.vy * dt;
  if (p.y >= GROUND_Y) {
    p.y = GROUND_Y;
    p.vy = 0;
    if (wasAir) {
      p.scaleX = 1.18;
      p.scaleY = 0.84;
      spawnParticles(p.x + p.w / 2, GROUND_Y, "#a78bfa", 6, 90);
    }
  }
  p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
  p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
  p.runPhase += dt * (effectiveSpeed / 31);

  if (p.sliding && p.y >= GROUND_Y - 2) {
    p.slideDustTimer -= dt;
    if (p.slideDustTimer <= 0) {
      p.slideDustTimer = 0.045;
      spawnParticles(p.x + 6, GROUND_Y - 2, "rgba(255,247,237,0.55)", 1, 55);
    }
  }
  if (rushing && Math.random() < 0.65) {
    state.afterimages.push({ x: p.x + p.w / 2, y: p.y, life: 0.22, maxLife: 0.22, sliding: p.sliding && p.y >= GROUND_Y - 2 });
  }

  state.recover = Math.max(0, state.recover - dt);
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) nextWave();
  if (state.flight > 0) {
    state.flight = Math.max(0, state.flight - dt);
    p.sliding = false;
    p.vy = 0;
    p.y = GROUND_Y - 142 * Math.min(1, (5 - state.flight) * 3, state.flight * 3)
      + 10 * Math.sin(state.flight * Math.PI * 2);
    spawnParticles(p.x - 12, p.y, "#ffba43", 2, 90);
    state.itemTimer -= dt;
    if (state.itemTimer <= 0 && state.flight > 2.25) {
      item("indomie", W, 169);
      state.itemTimer = 0.23;
    }
  }

  const pBox = playerHitbox();

  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const o = state.obstacles[i];
    o.x -= effectiveSpeed * dt;
    if (o.kind === "ping") o.bob += dt * 7;
    if (o.kind === "bug") o.leg += dt * 16;
    if (o.x + o.w < -40) {
      state.obstacles.splice(i, 1);
      continue;
    }
    if (!state.recover && overlaps(pBox, obstacleHitbox(o))) {
      if (o.kind === "ping" && state.noiseCancelTimer > 0) {
        state.obstacles.splice(i, 1);
        state.score += 60;
        sfx.muteDeflect();
        spawnParticles(o.x + 30, o.y - 16, "#38bdf8", 12, 180);
        addPopup(o.x, o.y - 36, "MUTED! +60", "#38bdf8");
      } else if (rushing || state.flight > 0) {
        state.obstacles.splice(i, 1);
        state.score += 80;
        state.shake = 0.14;
        state.hitstop = 0.045;
        sfx.smash();
        spawnParticles(o.x + o.w / 2, o.y - o.h / 2, "#fbbf24", 16, 260);
        addPopup(o.x, o.y - o.h, "SMASH +80", "#fde047");
      } else {
        state.lives--;
        if (state.lives > 0) {
          state.obstacles.splice(i, 1);
          state.combo = 1;
          state.recover = 1.6;
          state.rushMeter = 0;
          state.shake = 0.2;
          sfx.bonk();
          spawnParticles(p.x, p.y - 25, "#fb7185", 16);
          addPopup(p.x, p.y - 80, "ADUH! -1 ♥", "#ff8896");
          continue;
        }
        triggerBonk();
        return;
      }
    }
  }

  for (let i = state.items.length - 1; i >= 0; i--) {
    const it = state.items[i];
    it.x -= effectiveSpeed * dt;
    it.bob += dt * 5;
    if (state.magnetTimer > 0 && (it.kind === "kopi" || it.kind === "indomie")) {
      const dx = p.x + p.w / 2 - (it.x + 15);
      const dy = p.y - 28 - it.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 240 && dist > 1) {
        it.x += (dx / dist) * 520 * dt;
        it.y += (dy / dist) * 520 * dt;
      }
    }
    if (it.x + it.w < -30) {
      state.items.splice(i, 1);
      continue;
    }
    const iBox = { x: it.x - 4, y: it.y - 18 + Math.sin(it.bob) * 5, w: it.w + 8, h: it.h + 8 };
    if (overlaps(pBox, iBox) && (it.y <= GROUND_Y - 20 || p.sliding || rushing || state.magnetTimer > 0)) {
      state.items.splice(i, 1);
      if (it.kind === "headphones") {
        state.noiseCancelTimer = 6.0;
        sfx.powerup();
        spawnParticles(it.x + 15, it.y, "#38bdf8", 14, 190);
        addPopup(it.x, it.y - 12, "NOISE CANCEL 6s!", "#38bdf8");
      } else if (it.kind === "magnet") {
        state.magnetTimer = 6.0;
        sfx.powerup();
        spawnParticles(it.x + 15, it.y, "#f472b6", 14, 190);
        addPopup(it.x, it.y - 12, "MAGNET KOPI 6s!", "#f9a8d4");
      } else if (it.kind === "indomie") {
        state.combo = Math.min(5, state.combo + 1);
        state.comboTimer = 4.0;
        const pts = 120 * state.combo;
        state.score += pts;
        sfx.pickup(state.combo, true);
        spawnParticles(it.x + 15, it.y, "#34d399", 15, 200);
        addPopup(it.x, it.y - 12, `INDOMIE +${pts}!`, "#34d399");
      } else {
        state.cups++;
        state.combo = Math.min(5, state.combo + 1);
        state.comboTimer = 4.0;
        const pts = 50 * state.combo;
        state.score += pts;
        sfx.pickup(state.combo, false);
        spawnParticles(it.x + 15, it.y, "#fbbf24", 10, 175);
        addPopup(it.x, it.y - 12, state.combo > 1 ? `KOPI x${state.combo} +${pts}` : `+${pts} KOPI`, "#fbbf24");
        if (state.rushTimer <= 0) {
          state.rushMeter++;
          if (state.rushMeter >= 5) {
            state.rushMeter = 0;
            state.rushTimer = 5.0;
            sfx.rush();
            spawnParticles(p.x + p.w / 2, p.y - 30, "#fde047", 26, 300);
            addPopup(p.x, p.y - 76, "KOPISUS RUSH!", "#fde047");
          }
        }
      }
    }
  }

  updateHUD();
}

function drawSky(sky) {
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // Twinkling stars
  for (const s of stars) {
    const alpha = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(state.time * 2.4 + s.twinkle));
    ctx.fillStyle = `rgba(255,247,237,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun or Moon
  if (sky.sun > 0.08) {
    ctx.save();
    ctx.globalAlpha = sky.sun;
    const sun = ctx.createRadialGradient(730, 172, 16, 730, 172, 88);
    sun.addColorStop(0, "#fef08a");
    sun.addColorStop(0.6, "#fb923c");
    sun.addColorStop(1, "rgba(251,146,60,0)");
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(730, 172, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(760, 86, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sky.top;
    ctx.beginPath();
    ctx.arc(770, 79, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting clouds
  ctx.fillStyle = "rgba(255, 214, 198, 0.2)";
  for (const c of clouds) {
    const x = (((c.x - state.scroll * 0.08) % (W + 240)) + (W + 240)) % (W + 240) - 120;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 44 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 26 * c.s, c.y - 8 * c.s, 28 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(list, speedFactor, color, windowColor, withSigns = false) {
  const step = withSigns ? 112 : 85;
  const span = list.length * step;
  for (const b of list) {
    const x = (((b.x - state.scroll * speedFactor) % span) + span) % span - 115;
    ctx.fillStyle = color;
    ctx.fillRect(x, GROUND_Y - b.h, b.w, b.h);
    ctx.fillStyle = windowColor;
    for (let wy = GROUND_Y - b.h + 12; wy < GROUND_Y - 14; wy += 16) {
      for (let wx = x + 9; wx < x + b.w - 10; wx += 14) {
        if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 5, 7);
      }
    }
    if (withSigns && b.sign) {
      ctx.save();
      ctx.fillStyle = "#120c20";
      ctx.strokeStyle = b.signColor;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x + 4, GROUND_Y - b.h - 18, Math.max(54, b.w - 8), 16);
      ctx.strokeRect(x + 4, GROUND_Y - b.h - 18, Math.max(54, b.w - 8), 16);
      ctx.fillStyle = b.signColor;
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText(b.sign, x + 4 + Math.max(54, b.w - 8) / 2, GROUND_Y - b.h - 7);
      ctx.restore();
    }
  }
}

function drawProps() {
  // Trees
  const treeSpan = trees.length * 135;
  for (const t of trees) {
    const x = (((t.x - state.scroll * 0.5) % treeSpan) + treeSpan) % treeSpan - 60;
    ctx.fillStyle = "#2b1d36";
    ctx.fillRect(x - 3, GROUND_Y - 26, 6, 26);
    ctx.fillStyle = "#1e3a34";
    ctx.beginPath();
    ctx.arc(x, GROUND_Y - 34, t.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Utility poles & sagging power lines
  const poleSpan = poles.length * 240;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
  ctx.lineWidth = 2;
  for (let i = 0; i < poles.length; i++) {
    const x = (((poles[i].x - state.scroll * 0.65) % poleSpan) + poleSpan) % poleSpan - 60;
    ctx.fillStyle = "#1e162e";
    ctx.fillRect(x - 2, GROUND_Y - 96, 4, 96);
    ctx.fillRect(x - 14, GROUND_Y - 90, 28, 3);
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - 88);
    ctx.quadraticCurveTo(x + 120, GROUND_Y - 66, x + 240, GROUND_Y - 88);
    ctx.stroke();
  }

  // Background silhouette scooter
  const sx = state.scooterX;
  const sy = GROUND_Y - 2;
  ctx.save();
  ctx.fillStyle = "rgba(15, 10, 26, 0.7)";
  ctx.fillRect(sx, sy - 16, 26, 10);
  ctx.beginPath();
  ctx.arc(sx + 6, sy - 5, 5, 0, Math.PI * 2);
  ctx.arc(sx + 22, sy - 5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(253, 224, 71, 0.45)";
  ctx.beginPath();
  ctx.moveTo(sx, sy - 12);
  ctx.lineTo(sx - 28, sy - 18);
  ctx.lineTo(sx - 28, sy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCheckpointBanner() {
  if (!state.checkpointBanner) return;
  const x = state.checkpointBanner.x;
  ctx.save();
  ctx.fillStyle = "#064e3b";
  ctx.fillRect(x - 4, GROUND_Y - 120, 6, 120);
  ctx.fillRect(x + 114, GROUND_Y - 120, 6, 120);
  ctx.fillStyle = "#10b981";
  ctx.beginPath();
  ctx.roundRect(x - 8, GROUND_Y - 134, 132, 26, 6);
  ctx.fill();
  ctx.fillStyle = "#03261b";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  ctx.fillText(state.checkpointBanner.label, x + 58, GROUND_Y - 117);
  ctx.restore();
}

function drawGround() {
  ctx.fillStyle = "#191326";
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = state.rushTimer > 0 ? "#fde047" : "#f59e0b";
  ctx.fillRect(0, GROUND_Y, W, 3);
  ctx.fillStyle = "rgba(255, 247, 237, 0.24)";
  const dash = 64;
  const offset = -(state.scroll % dash);
  for (let x = offset; x < W; x += dash) {
    ctx.fillRect(x, GROUND_Y + 32, 34, 4);
  }
}

function drawSpeedLines() {
  if (state.rushTimer <= 0) return;
  ctx.strokeStyle = "rgba(253, 224, 71, 0.35)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const y = 30 + ((i * 47 + state.time * 40) % (GROUND_Y - 40));
    const x = W - ((state.scroll * 1.9 + i * 190) % (W + 180));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 70, y);
    ctx.stroke();
  }
}

function drawRain(strength) {
  if (strength <= 0.05) return;
  ctx.strokeStyle = `rgba(186, 230, 253, ${(strength * 0.42).toFixed(2)})`;
  ctx.lineWidth = 1.2;
  for (const r of raindrops) {
    const x = (((r.x - state.time * 260) % W) + W) % W;
    const y = (r.y + state.time * 520) % GROUND_Y;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + r.len);
    ctx.stroke();
  }
}

function drawPlayer() {
  const p = state.player;
  const rushing = state.rushTimer > 0;

  // Golden afterimage trail during Rush
  for (const a of state.afterimages) {
    ctx.save();
    ctx.globalAlpha = (a.life / a.maxLife) * 0.35;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.roundRect(a.x - 14, a.y - (a.sliding ? 26 : 52), 28, a.sliding ? 20 : 42, 8);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y);
  ctx.rotate(p.rot);
  ctx.scale(p.scaleX, p.scaleY);

  if (rushing) {
    const aura = ctx.createRadialGradient(0, -28, 6, 0, -28, 48);
    aura.addColorStop(0, "rgba(253,224,71,0.58)");
    aura.addColorStop(1, "rgba(253,224,71,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -28, 48, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.noiseCancelTimer > 0) {
    ctx.strokeStyle = "rgba(56,189,248,0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -30, 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  const shadowScale = Math.max(0.32, 1 - (GROUND_Y - p.y) / 220);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 20 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const slidePose = p.sliding && p.y >= GROUND_Y - 2;
  if (slidePose) {
    ctx.fillStyle = rushing ? "#fbbf24" : "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(-22, -24, 42, 16, 7);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(16, -24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(rushing ? 14 : 18, -28, rushing ? 10 : 5, 4);
  } else {
    const swing = p.y < GROUND_Y ? 0.65 : Math.sin(p.runPhase) * 0.85;
    const wave = Math.sin(p.runPhase * 1.4) * 5;
    // Waving scarf / tie
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.quadraticCurveTo(-16, -34 + wave, -28, -26 - wave * 0.6);
    ctx.lineTo(-22, -20 - wave * 0.4);
    ctx.closePath();
    ctx.fill();

    // Back arm
    ctx.strokeStyle = "#0ea5e9";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-Math.sin(swing) * 14, -22);
    ctx.stroke();

    // Legs
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-4 + Math.sin(swing) * 14, -2);
    ctx.moveTo(4, -18);
    ctx.lineTo(4 - Math.sin(swing) * 14, -2);
    ctx.stroke();

    // Backpack
    ctx.fillStyle = "#6d28d9";
    ctx.beginPath();
    ctx.roundRect(-21, -40, 14, 22, 5);
    ctx.fill();

    // Hoodie torso
    ctx.fillStyle = rushing ? "#fbbf24" : "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(-10, -42, 22, 26, 7);
    ctx.fill();

    // Front arm
    ctx.strokeStyle = rushing ? "#f59e0b" : "#7dd3fc";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(4, -34);
    ctx.lineTo(6 + Math.sin(swing) * 14, -22);
    ctx.stroke();

    // Head
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(2, -52, 12, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(0, -56, 11, Math.PI, Math.PI * 2);
    ctx.fill();

    // Eyes / Rush sunglasses / Blink
    const blink = Math.sin(state.time * 1.9) > 0.96;
    if (rushing) {
      ctx.fillStyle = "#090d11";
      ctx.fillRect(3, -55, 11, 5);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(5, -54, 3, 2);
    } else if (blink) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(6, -52, 5, 1.5);
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(6, -54, 4, 4);
    }

    if (state.phase === "tumbling") {
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.arc(7, -46, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawObstacles() {
  for (const o of state.obstacles) {
    ctx.save();
    if (o.kind === "bug") {
      // Animated scuttling legs
      ctx.strokeStyle = "#fda4af";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const lx = o.x + 12 + i * 10;
        const wiggle = Math.sin(o.leg + i * 1.7) * 4;
        ctx.beginPath();
        ctx.moveTo(lx, o.y - 8);
        ctx.lineTo(lx - 2 + wiggle, o.y);
        ctx.stroke();
      }
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.ellipse(o.x + 22, o.y - 14, 19, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffe4e6";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(o.x + 13, o.y - 24);
      ctx.lineTo(o.x + 6, o.y - 34 + Math.sin(o.leg) * 2);
      ctx.moveTo(o.x + 29, o.y - 24);
      ctx.lineTo(o.x + 36, o.y - 34 - Math.sin(o.leg) * 2);
      ctx.stroke();
      ctx.fillStyle = "#1e1b2e";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("BUG", o.x + 22, o.y - 11);
    } else if (o.kind === "err502") {
      const blink = Math.floor(state.time * 8) % 2 === 0;
      // Flashing beacon
      ctx.fillStyle = blink ? "#fde047" : "#ef4444";
      ctx.beginPath();
      ctx.arc(o.x + o.w / 2, o.y - 51, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.roundRect(o.x, o.y - 46, o.w, 34, 6);
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(o.x + 8, o.y - 12, 5, 12);
      ctx.fillRect(o.x + o.w - 13, o.y - 12, 5, 12);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.fillText("502", o.x + o.w / 2, o.y - 24);
    } else if (o.kind === "lembur") {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#f8fafc" : "#e2e8f0";
        ctx.fillRect(o.x + (i % 2) * 3, o.y - 14 * (i + 1), o.w - 4, 12);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(o.x + 7, o.y - 14 * (i + 1) + 5, 22, 2);
      }
      ctx.fillStyle = "#fb7185";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("PR", o.x + o.w / 2, o.y - 62);
    } else if (o.kind === "ping") {
      const y = o.y + Math.sin(o.bob) * 5;
      const shakeX = Math.sin(o.bob * 2.5) * 1.5;
      ctx.fillStyle = "#a855f7";
      ctx.beginPath();
      ctx.roundRect(o.x + shakeX, y - o.h, o.w, o.h, 8);
      ctx.fill();
      ctx.strokeStyle = "#f5d0fe";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(o.label, o.x + shakeX + o.w / 2, y - 13);
      // Notification dot "1"
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(o.x + shakeX + o.w - 2, y - o.h + 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 9px monospace";
      ctx.fillText("1", o.x + shakeX + o.w - 2, y - o.h + 5);
    }
    ctx.restore();
  }
}

const ITEM_META = {
  kopi: { glow: "rgba(251,191,36,0.36)" },
  indomie: { label: "MIE", glow: "rgba(52,211,153,0.36)" },
  headphones: { label: "NC", glow: "rgba(56,189,248,0.42)" },
  magnet: { label: "MAG", glow: "rgba(244,114,182,0.42)" },
};

function drawItems() {
  for (const it of state.items) {
    const meta = ITEM_META[it.kind];
    const y = it.y + Math.sin(it.bob) * 5;
    ctx.save();
    ctx.font = "26px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = meta.glow;
    ctx.beginPath();
    ctx.arc(it.x + 15, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(it.x + 15, y);
    if (it.kind === "kopi") {
      ctx.fillStyle = "#fff5cf";
      ctx.fillRect(-10, -10, 20, 23);
      ctx.fillRect(-13, -13, 26, 5);
      ctx.fillStyle = "#b4512c";
      ctx.fillRect(-10, -5, 20, 14);
      ctx.fillStyle = "#ffcd52";
      ctx.fillRect(-4, -2, 8, 8);
    } else {
      ctx.fillStyle = "#19132c";
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff2ae";
      ctx.font = "bold 14px monospace";
      ctx.fillText(meta.label, 0, 1);
    }
    ctx.restore();
  }
}

function drawEffects() {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
}

function render() {
  const sky = currentSky();
  ctx.save();
  if (state.shake > 0) {
    const mag = state.shake * 22;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawSky(sky);
  drawSkyline(farBuildings, 0.16, "#2c1c42", "rgba(253,186,116,0.22)", false);
  drawSkyline(nearBuildings, 0.34, "#1f1533", "rgba(251,191,36,0.34)", true);
  drawProps();
  drawGround();
  drawCheckpointBanner();
  drawSpeedLines();
  drawItems();
  drawObstacles();
  ctx.save();
  if (state.recover && Math.sin(state.time * 27) > 0) ctx.globalAlpha = 0.38;
  if (state.flight > 0) {
    const { x, y } = state.player;
    ctx.textAlign = "center";
    ctx.fillStyle = "#241732";
    ctx.beginPath();
    ctx.roundRect(301, 20, 358, 43, 20);
    ctx.fill();
    ctx.fillStyle = "#ffdc62";
    ctx.font = "900 21px monospace";
    ctx.fillText("OJOL EXPRESS • MIE GRATIS!", W / 2, 48);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = ["#ff6587","#ffac43","#ffef87","#56efcd","#80baff"][i];
      ctx.fillRect(0, y + i * 5 - 5, x, 5);
    }
    ctx.font = "54px serif";
    ctx.save();
    ctx.translate(x + 18, y + 22);
    for (const dx of [-25, 25]) {
      ctx.fillStyle = "#17152d";
      ctx.beginPath();
      ctx.arc(dx, -4, 12, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "#ffedac";
      ctx.fillRect(dx - 4, -8, 8, 8);
    }
    ctx.fillStyle = "#22e7a4";
    ctx.beginPath();
    ctx.roundRect(-39, -24, 73, 16, 8);
    ctx.roundRect(19, -48, 12, 35, 5);
    ctx.fill();
    ctx.fillStyle = "#fff1aa";
    ctx.fillRect(29, -46, 7, 9);
    ctx.restore();
  }
  drawPlayer();
  ctx.restore();
  drawRain(sky.rain);
  drawEffects();
  ctx.restore();
}

function loop(now) {
  const dt = Math.max(0, Math.min(0.05, (now - state.lastTime) / 1000));
  state.lastTime = now;
  if (state.running) update(dt);
  render();
  if (state.running) state.raf = requestAnimationFrame(loop);
}

function pause() {
  if (state.phase !== "playing" && state.phase !== "paused") return;
  state.running = !state.running;
  state.phase = state.running ? "playing" : "paused";
  state.player.sliding = false;
  el("pause-overlay").classList.toggle("hidden", state.running);
  cancelAnimationFrame(state.raf);
  state.lastTime = performance.now();
  if (state.running) state.raf = requestAnimationFrame(loop);
}
el("pause").onclick = el("resume").onclick = pause;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.running) pause();
});

// Controls
el("start-btn").addEventListener("click", startGame);
el("retry-btn").addEventListener("click", startGame);
el("mute").addEventListener("click", () => {
  sfx.sfxOn = !sfx.sfxOn;
  el("mute").setAttribute("aria-pressed", sfx.sfxOn);
  el("mute").classList.toggle("off", !sfx.sfxOn);
});
el("music-btn").addEventListener("click", () => {
  sfx.musicOn = !sfx.musicOn;
  el("music-btn").setAttribute("aria-pressed", sfx.musicOn);
  el("music-btn").classList.toggle("off", !sfx.musicOn);
});

canvas.addEventListener("pointerdown", () => {
  if (state.phase === "playing") requestJump();
});
el("touch-jump").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  requestJump();
});
el("touch-slide").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  setSlide(true);
});
el("touch-slide").addEventListener("pointercancel", () => setSlide(false));
el("touch-slide").addEventListener("pointerup", () => setSlide(false));
el("touch-slide").addEventListener("pointerleave", () => setSlide(false));

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "KeyP" || e.code === "Escape") return pause();
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    e.preventDefault();
    if (state.phase === "start" || state.phase === "over") {
      startGame();
    } else if (state.phase === "playing" && !e.repeat) {
      requestJump();
    }
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    e.preventDefault();
    setSlide(true);
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowDown" || e.code === "KeyS") {
    setSlide(false);
  }
});

updateHUD();
render();
