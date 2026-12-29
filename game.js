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
  "Tumpukan lembur terlalu tinggi buat diloncatin.",
  "Stamina habis sebelum nyampe warkop.",
];

class SFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }
  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }
  tone(freq, dur, type = "sine", vol = 0.07, slide = null, delay = 0) {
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
  jump(isDouble) { this.tone(isDouble ? 440 : 320, 0.12, "triangle", 0.08, isDouble ? 760 : 560); }
  slide() { this.tone(240, 0.09, "sine", 0.04, 150); }
  pickup(big) {
    this.tone(big ? 660 : 587, 0.1, "sine", 0.08, null, 0);
    this.tone(big ? 988 : 880, 0.16, "triangle", 0.08, null, 0.07);
  }
  rush() {
    this.tone(523, 0.12, "triangle", 0.09, null, 0);
    this.tone(659, 0.12, "triangle", 0.09, null, 0.08);
    this.tone(784, 0.12, "triangle", 0.09, null, 0.16);
    this.tone(1046, 0.3, "sine", 0.1, null, 0.24);
  }
  smash() { this.tone(190, 0.12, "square", 0.06, 420); }
  bonk() { this.tone(180, 0.28, "sawtooth", 0.1, 65); }
}

const sfx = new SFX();

// Static skyline silhouette towers generated once.
const farBuildings = Array.from({ length: 16 }, (_, i) => ({
  x: i * 85,
  w: 48 + ((i * 29) % 44),
  h: 70 + ((i * 53) % 125),
}));
const nearBuildings = Array.from({ length: 14 }, (_, i) => ({
  x: i * 105,
  w: 58 + ((i * 37) % 42),
  h: 55 + ((i * 41) % 95),
}));
const clouds = Array.from({ length: 5 }, (_, i) => ({
  x: i * 230 + 60,
  y: 48 + (i % 3) * 34,
  s: 0.8 + (i % 3) * 0.28,
}));
const stars = Array.from({ length: 32 }, (_, i) => ({
  x: (i * 97) % W,
  y: 16 + ((i * 43) % 130),
  r: 1 + (i % 2),
}));

const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem(BEST_KEY) || "0"),
  cups: 0,
  rushMeter: 0,
  rushTimer: 0,
  speed: 350,
  scroll: 0,
  spawnTimer: 1.0,
  itemTimer: 0.7,
  lastTime: 0,
  raf: null,
  shake: 0,
  obstacles: [],
  items: [],
  particles: [],
  popups: [],
  player: {
    x: 130,
    y: GROUND_Y,
    vy: 0,
    w: 38,
    h: 56,
    jumps: 0,
    sliding: false,
    runPhase: 0,
    scaleX: 1,
    scaleY: 1,
  },
};

function spawnParticles(x, y, color, count = 8, speed = 170) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (0.35 + Math.random() * 0.75) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 60,
      life: 0.35 + Math.random() * 0.28,
      maxLife: 0.63,
      r: 2.5 + Math.random() * 3.5,
      color,
    });
  }
}

function addPopup(x, y, text, color = "#fde047") {
  state.popups.push({ x, y, text, color, life: 0.75, maxLife: 0.75 });
}

function jump() {
  if (!state.running) return;
  const p = state.player;
  if (p.jumps < 2) {
    const isDouble = p.jumps === 1;
    p.vy = isDouble ? -560 : -610;
    p.jumps++;
    p.sliding = false;
    p.scaleX = 0.82;
    p.scaleY = 1.22;
    sfx.jump(isDouble);
    spawnParticles(p.x + p.w / 2, p.y, isDouble ? "#fde047" : "#d6c8e8", isDouble ? 10 : 6, 120);
  }
}

function setSlide(on) {
  if (!state.running) return;
  const p = state.player;
  if (on && !p.sliding) {
    p.sliding = true;
    if (p.y < GROUND_Y) p.vy = Math.max(p.vy, 520);
    sfx.slide();
  } else if (!on) {
    p.sliding = false;
  }
}

function spawnObstacle() {
  const r = Math.random();
  if (r < 0.26) {
    // Overhead Slack ping — slide under or double-jump over.
    state.obstacles.push({
      kind: "ping",
      x: W + 40,
      y: GROUND_Y - 56,
      w: 58,
      h: 34,
      label: Math.random() < 0.5 ? "quick call?" : "P",
      bob: Math.random() * Math.PI * 2,
    });
  } else if (r < 0.56) {
    state.obstacles.push({ kind: "bug", x: W + 40, y: GROUND_Y, w: 42, h: 32, bob: 0 });
  } else if (r < 0.82) {
    state.obstacles.push({ kind: "err502", x: W + 40, y: GROUND_Y, w: 46, h: 48 });
  } else {
    state.obstacles.push({ kind: "lembur", x: W + 40, y: GROUND_Y, w: 42, h: 62 });
  }
}

function spawnItem() {
  const isIndomie = Math.random() < 0.22;
  const high = Math.random() < 0.52;
  state.items.push({
    kind: isIndomie ? "indomie" : "kopi",
    x: W + 40,
    y: high ? GROUND_Y - 125 : GROUND_Y - 46,
    w: 30,
    h: 30,
    bob: Math.random() * Math.PI * 2,
  });
}

function updateHUD() {
  el("score").textContent = Math.floor(state.score).toLocaleString("en-US");
  el("best").textContent = Math.floor(state.best).toLocaleString("en-US");
  el("cups").textContent = state.cups;
  const rushing = state.rushTimer > 0;
  const pct = rushing ? (state.rushTimer / 5) * 100 : (state.rushMeter / 5) * 100;
  el("rush-fill").style.width = `${Math.max(0, Math.min(100, pct))}%`;
  el("rush-lbl").textContent = rushing ? "RUSH ACTIVE!" : `KOPISUS ${state.rushMeter}/5`;
  el("rush-lbl").classList.toggle("active", rushing);
}

function playerHitbox() {
  const p = state.player;
  if (p.sliding && p.y >= GROUND_Y - 2) {
    return { x: p.x + 6, y: p.y - 30, w: p.w + 8, h: 28 };
  }
  return { x: p.x + 7, y: p.y - p.h + 8, w: p.w - 14, h: p.h - 10 };
}

function obstacleHitbox(o) {
  if (o.kind === "ping") return { x: o.x + 6, y: o.y - o.h + 4, w: o.w - 12, h: o.h - 8 };
  return { x: o.x + 6, y: o.y - o.h + 6, w: o.w - 12, h: o.h - 8 };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function gameOver() {
  state.running = false;
  if (state.raf) cancelAnimationFrame(state.raf);
  sfx.bonk();
  state.shake = 0.35;
  if (state.score > state.best) {
    state.best = Math.floor(state.score);
    localStorage.setItem(BEST_KEY, String(state.best));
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
    running: true,
    score: 0,
    cups: 0,
    rushMeter: 0,
    rushTimer: 0,
    speed: 350,
    spawnTimer: 1.0,
    itemTimer: 0.65,
    shake: 0,
    obstacles: [],
    items: [],
    particles: [],
    popups: [],
  });
  Object.assign(state.player, {
    y: GROUND_Y,
    vy: 0,
    jumps: 0,
    sliding: false,
    runPhase: 0,
    scaleX: 1,
    scaleY: 1,
  });
  el("start-overlay").classList.add("hidden");
  el("over-overlay").classList.add("hidden");
  updateHUD();
  state.lastTime = performance.now();
  state.raf = requestAnimationFrame(loop);
}

function update(dt) {
  const rushing = state.rushTimer > 0;
  if (rushing) state.rushTimer = Math.max(0, state.rushTimer - dt);

  state.speed = Math.min(640, 350 + state.score * 0.085);
  const effectiveSpeed = state.speed * (rushing ? 1.24 : 1);
  state.scroll += effectiveSpeed * dt;
  state.score += dt * (rushing ? 26 : 14);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

  const p = state.player;
  const wasAir = p.y < GROUND_Y;
  p.vy += 1650 * dt;
  p.y += p.vy * dt;
  if (p.y >= GROUND_Y) {
    p.y = GROUND_Y;
    p.vy = 0;
    if (wasAir) {
      p.jumps = 0;
      p.scaleX = 1.18;
      p.scaleY = 0.84;
      spawnParticles(p.x + p.w / 2, GROUND_Y, "#a78bfa", 5, 80);
    }
  }
  p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
  p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);
  p.runPhase += dt * (effectiveSpeed / 32);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnObstacle();
    state.spawnTimer = Math.max(0.78, 1.85 - state.score * 0.00055) + Math.random() * 0.45;
  }

  state.itemTimer -= dt;
  if (state.itemTimer <= 0) {
    spawnItem();
    state.itemTimer = 1.1 + Math.random() * 0.9;
  }

  const pBox = playerHitbox();

  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const o = state.obstacles[i];
    o.x -= effectiveSpeed * dt;
    if (o.kind === "ping") o.bob += dt * 6;
    if (o.x + o.w < -40) {
      state.obstacles.splice(i, 1);
      continue;
    }
    if (overlaps(pBox, obstacleHitbox(o))) {
      if (rushing) {
        state.obstacles.splice(i, 1);
        state.score += 80;
        state.shake = 0.12;
        sfx.smash();
        spawnParticles(o.x + o.w / 2, o.y - o.h / 2, "#fbbf24", 14, 240);
        addPopup(o.x, o.y - o.h, "SMASH +80", "#fde047");
      } else {
        spawnParticles(p.x + p.w / 2, p.y - 24, "#fb7185", 16, 220);
        gameOver();
        return;
      }
    }
  }

  for (let i = state.items.length - 1; i >= 0; i--) {
    const it = state.items[i];
    it.x -= effectiveSpeed * dt;
    it.bob += dt * 5;
    if (it.x + it.w < -30) {
      state.items.splice(i, 1);
      continue;
    }
    const iBox = { x: it.x - 4, y: it.y - 18 + Math.sin(it.bob) * 5, w: it.w + 8, h: it.h + 8 };
    if (overlaps(pBox, iBox)) {
      state.items.splice(i, 1);
      if (it.kind === "indomie") {
        state.score += 120;
        sfx.pickup(true);
        spawnParticles(it.x + 15, it.y, "#34d399", 14, 190);
        addPopup(it.x, it.y - 12, "INDOMIE +120!", "#34d399");
      } else {
        state.cups++;
        state.score += 50;
        sfx.pickup(false);
        spawnParticles(it.x + 15, it.y, "#fbbf24", 10, 170);
        addPopup(it.x, it.y - 12, "+50 KOPI", "#fbbf24");
        if (state.rushTimer <= 0) {
          state.rushMeter++;
          if (state.rushMeter >= 5) {
            state.rushMeter = 0;
            state.rushTimer = 5.0;
            sfx.rush();
            spawnParticles(p.x + p.w / 2, p.y - 30, "#fde047", 24, 290);
            addPopup(p.x, p.y - 72, "KOPISUS RUSH!", "#fde047");
          }
        }
      }
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 48 * dt;
    pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }

  updateHUD();
}

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, "#1c1333");
  sky.addColorStop(0.55, "#4c2658");
  sky.addColorStop(1, "#e87a5d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // Stars
  ctx.fillStyle = "rgba(255,247,237,0.75)";
  for (const s of stars) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Big warm sunset disc
  const sun = ctx.createRadialGradient(730, 175, 16, 730, 175, 86);
  sun.addColorStop(0, "#fef08a");
  sun.addColorStop(0.6, "#fb923c");
  sun.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(730, 175, 86, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds
  ctx.fillStyle = "rgba(255, 214, 198, 0.22)";
  for (const c of clouds) {
    const x = ((c.x - state.scroll * 0.08) % (W + 240) + (W + 240)) % (W + 240) - 120;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 44 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 26 * c.s, c.y - 8 * c.s, 28 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(list, speedFactor, color, windowColor) {
  const span = list.length * (speedFactor < 0.25 ? 85 : 105);
  ctx.fillStyle = color;
  for (const b of list) {
    const x = ((b.x - state.scroll * speedFactor) % span + span) % span - 110;
    ctx.fillRect(x, GROUND_Y - b.h, b.w, b.h);
    ctx.fillStyle = windowColor;
    for (let wy = GROUND_Y - b.h + 12; wy < GROUND_Y - 14; wy += 16) {
      for (let wx = x + 9; wx < x + b.w - 10; wx += 14) {
        if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 5, 7);
      }
    }
    ctx.fillStyle = color;
  }
}

function drawGround() {
  ctx.fillStyle = "#191326";
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, GROUND_Y, W, 3);

  // Dashed lane line
  ctx.fillStyle = "rgba(255, 247, 237, 0.24)";
  const dash = 64;
  const offset = -(state.scroll % dash);
  for (let x = offset; x < W; x += dash) {
    ctx.fillRect(x, GROUND_Y + 32, 34, 4);
  }
}

function drawPlayer() {
  const p = state.player;
  const rushing = state.rushTimer > 0;
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y);
  ctx.scale(p.scaleX, p.scaleY);

  if (rushing) {
    const aura = ctx.createRadialGradient(0, -28, 6, 0, -28, 44);
    aura.addColorStop(0, "rgba(253,224,71,0.55)");
    aura.addColorStop(1, "rgba(253,224,71,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -28, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow
  const shadowScale = Math.max(0.35, 1 - (GROUND_Y - p.y) / 220);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 20 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const slidePose = p.sliding && p.y >= GROUND_Y - 2;
  if (slidePose) {
    // Low sliding pose
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(-22, -24, 42, 16, 7);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(16, -24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(18, -28, 5, 3);
  } else {
    const swing = p.y < GROUND_Y ? 0.65 : Math.sin(p.runPhase) * 0.85;
    // Flying tie / scarf
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.lineTo(-24 - Math.abs(Math.sin(p.runPhase)) * 7, -30);
    ctx.lineTo(-20, -23);
    ctx.closePath();
    ctx.fill();

    // Legs
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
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

    // Head
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(2, -52, 12, 0, Math.PI * 2);
    ctx.fill();

    // Hair + determined eyes
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(0, -56, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(6, -54, 4, 3);
  }
  ctx.restore();
}

function drawObstacles() {
  for (const o of state.obstacles) {
    ctx.save();
    if (o.kind === "bug") {
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.ellipse(o.x + 21, o.y - 14, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffe4e6";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(o.x + 12, o.y - 24);
      ctx.lineTo(o.x + 6, o.y - 34);
      ctx.moveTo(o.x + 28, o.y - 24);
      ctx.lineTo(o.x + 34, o.y - 34);
      ctx.stroke();
      ctx.fillStyle = "#1e1b2e";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("BUG", o.x + 21, o.y - 11);
    } else if (o.kind === "err502") {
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
      ctx.fillStyle = "#a855f7";
      ctx.beginPath();
      ctx.roundRect(o.x, y - o.h, o.w, o.h, 8);
      ctx.fill();
      ctx.strokeStyle = "#f5d0fe";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText(o.label, o.x + o.w / 2, y - 13);
    }
    ctx.restore();
  }
}

function drawItems() {
  for (const it of state.items) {
    const y = it.y + Math.sin(it.bob) * 5;
    ctx.save();
    ctx.font = "26px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = it.kind === "indomie" ? "rgba(52,211,153,0.32)" : "rgba(251,191,36,0.35)";
    ctx.beginPath();
    ctx.arc(it.x + 15, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(it.kind === "indomie" ? "🍜" : "☕", it.x + 15, y + 1);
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
  ctx.save();
  if (state.shake > 0) {
    const mag = state.shake * 22;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawSky();
  drawSkyline(farBuildings, 0.16, "#2c1c42", "rgba(253,186,116,0.22)");
  drawSkyline(nearBuildings, 0.34, "#1f1533", "rgba(251,191,36,0.35)");
  drawGround();
  drawItems();
  drawObstacles();
  drawPlayer();
  drawEffects();
  ctx.restore();
}

function loop(now) {
  const dt = Math.min(0.05, (now - state.lastTime) / 1000);
  state.lastTime = now;
  if (state.running) update(dt);
  render();
  if (state.running) state.raf = requestAnimationFrame(loop);
}

// Controls
el("start-btn").addEventListener("click", startGame);
el("retry-btn").addEventListener("click", startGame);
el("mute").addEventListener("click", () => {
  sfx.enabled = !sfx.enabled;
  el("mute").textContent = sfx.enabled ? "🔊" : "🔇";
});

canvas.addEventListener("pointerdown", () => {
  if (state.running) jump();
});
el("touch-jump").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  jump();
});
el("touch-slide").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  setSlide(true);
});
el("touch-slide").addEventListener("pointerup", () => setSlide(false));
el("touch-slide").addEventListener("pointerleave", () => setSlide(false));

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    e.preventDefault();
    if (!state.running) {
      startGame();
    } else if (!e.repeat) {
      jump();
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
