// Monsoon Derby — the game loop: menu, kickoff, play, goals, full time.
// It wires input, AI, physics and rendering together, and stages the four
// screenshot scenes the maker captures with ?shot=start|play|goal|end.
import { CONFIG } from './config.js';
import { makeRng, range } from './random.js';
import { createWorld, resetKickoff, stepWorld, shootBall, passBall, nearestToBall, say } from './world.js';
import { createInput } from './input.js';
import { stepAi } from './ai.js';
import { render } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '7');

const audio = createAudio();
const input = createInput(canvas);
const world = createWorld(seed, 'pro');
world.rain = [];
for (let i = 0; i < CONFIG.rainDrops; i++) {
  world.rain.push({
    x: Math.random() * 1280,
    y: Math.random() * 720,
    v: 520 + Math.random() * 260,
  });
}

let difficulty = 'pro';
let charge = 0;
let chargeStart = 0;
let paused = false;
let last = performance.now();
let muted = false;
// Debug handle for automated play-testing (read-only view of the match).
window.__monsoon = { world, get phase() { return world.phase; } };

// --- Screenshot staging -------------------------------------------------
// A staged scene is a real render of the game's own code, set up deterministically.
function stageScene(name) {
  const rng = makeRng(seed * 31 + name.length);
  resetKickoff(world, 'home');
  world.phase = 'play';
  if (name === 'start') {
    world.clock = CONFIG.matchSeconds;
    say(world, 'Welcome to the Monsoon Derby — five-a-side soccer in the rain.');
  } else if (name === 'play') {
    world.clock = 72;
    world.score = { home: 1, away: 0 };
    // Midfield battle: a home forward carries the ball toward the box.
    const fwd = world.players.find((p) => p.team === 'home' && p.role === 'fwd' && p.num === 5);
    const foe = world.players.find((p) => p.team === 'away' && p.role === 'def' && p.num === 2);
    fwd.x = 880; fwd.y = 330;
    foe.x = 930; foe.y = 350;
    world.ball.x = 900; world.ball.y = 335;
    world.carrier = fwd;
    world.controlled = fwd;
    fwd.stamina = 62;
    say(world, 'Monsoon break forward — can they double the lead?');
  } else if (name === 'goal') {
    world.clock = 47;
    world.score = { home: 2, away: 1 };
    world.phase = 'goal';
    world.phaseT = 0.6;
    world.goalBanner = 'GOAL! Monsoon 2 - 1';
    world.crowd = 1;
    world.ball.x = CONFIG.pitch.x + CONFIG.pitch.w - 6;
    world.ball.y = CONFIG.pitch.y + CONFIG.pitch.h / 2;
    for (let i = 0; i < 60; i++) {
      world.particles.push({
        x: CONFIG.pitch.x + CONFIG.pitch.w - 20 + range(rng, -60, 60),
        y: CONFIG.pitch.y + CONFIG.pitch.h / 2 + range(rng, -70, 70),
        vx: range(rng, -160, 160), vy: range(rng, -260, -40),
        life: range(rng, 0.5, 1.1), max: 1.1,
        color: ['#fbbf24', '#14b8a6', '#ffffff'][i % 3], size: range(rng, 2, 4.5),
      });
    }
    say(world, 'GOAL! Monsoon score — 2–1. The crowd is on its feet!');
  } else if (name === 'end') {
    world.clock = 0;
    world.score = { home: 3, away: 2 };
    world.phase = 'end';
    world.stats.shots = { home: 9, away: 7 };
    world.stats.onTarget = { home: 5, away: 4 };
    world.stats.passes = { home: 34, away: 29 };
    world.stats.saves = { home: 2, away: 3 };
    world.stats.possessionTicks = { home: 68, away: 52 };
    say(world, 'Full time! Monsoon 3–2 Ember.');
  }
  world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'fwd' && p.num === 5)
    || world.players[3];
  for (const p of world.players) p.controlled = (p === world.controlled);
}

if (shot) {
  stageScene(shot);
  render(ctx, world, { time: 1.2, charge: shot === 'play' ? 0.55 : 0, difficulty });
  document.title = `Monsoon Derby — ${shot}`;
} else {
  world.phase = 'menu';
  resetKickoff(world, 'home');
  requestAnimationFrame(frame);
}

// --- Human control ------------------------------------------------------
function bestPassTarget(passer) {
  // The teammate furthest upfield in roughly the direction we face.
  const mates = world.players.filter((p) => p.team === passer.team && p !== passer && p.role !== 'gk');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Prefer forward, open teammates: upfield progress minus closeness of markers.
    const forward = passer.team === 'home' ? dx : -dx;
    const marker = world.players
      .filter((q) => q.team !== passer.team)
      .reduce((min, q) => Math.min(min, Math.hypot(q.x - m.x, q.y - m.y)), 999);
    const score = forward * 1.4 + marker * 0.8 - dist * 0.25;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function stepHuman(dt) {
  const c = world.controlled;
  if (!c || world.phase !== 'play') return;
  const axis = input.axis();
  const sprint = input.sprinting() && c.stamina > 0;
  const sp = CONFIG.speeds.walk * (sprint ? CONFIG.speeds.sprint / CONFIG.speeds.walk : 1)
    * (c.stamina < CONFIG.stamina.lowThreshold ? 0.78 : 1);
  c.vx = axis.x * sp;
  c.vy = axis.y * sp;
  c.sprinting = sprint && (axis.x !== 0 || axis.y !== 0);
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  const P = CONFIG.pitch;
  c.x = Math.max(P.x + 16, Math.min(P.x + P.w - 16, c.x));
  c.y = Math.max(P.y + 16, Math.min(P.y + P.h - 16, c.y));
}

let passWasDown = false;
let shootWasDown = false;

function stepHumanActions(dt) {
  const c = world.controlled;
  if (!c || world.phase !== 'play') return;
  const isCarrier = world.carrier === c;
  // Pass: X key, on press.
  const passDown = input.keys.has('pass');
  if (passDown && !passWasDown && isCarrier) {
    const target = bestPassTarget(c);
    if (target) {
      passBall(world, c, target);
      audio.pass();
    }
  }
  passWasDown = passDown;
  // Shoot: hold SPACE (or mouse) to charge, release to shoot.
  const shootDown = input.keys.has('shoot') || input.mouse.down;
  if (shootDown && isCarrier) {
    if (!shootWasDown) chargeStart = performance.now();
    charge = Math.min(1, (performance.now() - chargeStart) / (CONFIG.shot.chargeSeconds * 1000));
  } else if (shootWasDown && isCarrier && charge > 0.05) {
    // Release: shoot toward the mouse when it moved lately, else at goal.
    const useMouse = performance.now() - lastMouseMove < 4000;
    const gx = CONFIG.pitch.x + CONFIG.pitch.w;
    const gy = CONFIG.pitch.y + CONFIG.pitch.h / 2;
    const tx = useMouse ? input.mouse.x : gx + (Math.random() - 0.5) * 60;
    const ty = useMouse ? input.mouse.y : gy + (Math.random() - 0.5) * 90;
    const res = shootBall(world, c, tx, ty, charge);
    audio.kick(charge);
    if (res.onTarget) audio.startCheerLoop();
    charge = 0;
  } else if (!shootDown) {
    charge = 0;
  }
  shootWasDown = shootDown;
  // Mouse click shoots toward the cursor even without holding space.
  const click = input.consumeClick();
  if (click && isCarrier && !shootDown) {
    const res = shootBall(world, c, click.x, click.y, 0.7);
    audio.kick(0.7);
    if (res.onTarget) audio.startCheerLoop();
  }
}

let lastMouseMove = 0;
canvas.addEventListener('mousemove', () => { lastMouseMove = performance.now(); });

// AI shooting / passing flags.
function stepAiActions() {
  for (const p of world.players) {
    if (p.team !== 'away') continue;
    if (p.shootAt && world.time - p.shootAt < 0.05 && world.carrier === p) {
      const gx = CONFIG.pitch.x;
      const gy = CONFIG.pitch.y + CONFIG.pitch.h / 2;
      shootBall(world, p, gx + (Math.random() - 0.5) * 40, gy + (Math.random() - 0.5) * 80, 0.55 + Math.random() * 0.3);
      audio.kick(0.6);
      p.shootAt = 0;
    }
    if (p.passAt && world.time - p.passAt < 0.05 && world.carrier === p) {
      const mates = world.players.filter((q) => q.team === 'away' && q !== p && q.role !== 'gk');
      const target = mates[Math.floor(Math.random() * mates.length)];
      if (target) { passBall(world, p, target); audio.pass(); }
      p.passAt = 0;
    }
  }
}

// Ball arrival: a pass finds its receiver.
function stepReception() {
  if (world.carrier) return;
  const b = world.ball;
  if (b.z > 12) return;
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of world.players) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < 22 && speed < 620) {
      // A keeper parrying a hard shot: save!
      if (p.role === 'gk' && speed > 380) {
        world.stats.saves[p.team] += 1;
        say(world, `${CONFIG.teams[p.team].name} keeper pulls off a brilliant save!`);
        audio.save();
        b.vx = (p.team === 'home' ? 1 : -1) * 260;
        b.vy = (Math.random() - 0.5) * 300;
        b.lastTouch = p.team;
        continue;
      }
      world.carrier = p;
      b.lastTouch = p.team;
      b.vx *= 0.25; b.vy *= 0.25;
      return;
    }
  }
}

function switchControl() {
  if (world.phase !== 'play') return;
  const next = nearestToBall(world, 'home');
  if (next && next !== world.controlled) {
    for (const p of world.players) p.controlled = false;
    world.controlled = next;
    next.controlled = true;
  }
}

// --- Main loop ----------------------------------------------------------
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Global keys.
  if (input.edge('mute')) {
    muted = audio.toggleMute();
    document.getElementById('mute').textContent = muted ? 'Sound: off (M)' : 'Sound: on (M)';
  }
  if (input.edge('pause') && (world.phase === 'play' || paused)) {
    paused = !paused;
    document.getElementById('pause').textContent = paused ? 'Paused — press P to resume' : '';
  }
  // Menu: pick difficulty with left/right, start with Enter/click.
  if (world.phase === 'menu') {
    const idx = CONFIG.difficulties.indexOf(difficulty);
    if (input.keys.has('left') && !frame._l) { difficulty = CONFIG.difficulties[(idx + 2) % 3]; frame._l = true; }
    if (!input.keys.has('left')) frame._l = false;
    if (input.keys.has('right') && !frame._r) { difficulty = CONFIG.difficulties[(idx + 1) % 3]; frame._r = true; }
    if (!input.keys.has('right')) frame._r = false;
    const click = input.consumeClick();
    if (input.edge('confirm') || click) {
      audio.unlock();
      audio.startCheerLoop();
      world.difficulty = difficulty;
      resetKickoff(world, 'home');
      world.phase = 'play';
      world.clock = CONFIG.matchSeconds;
      say(world, 'Kick-off! Monsoon vs Ember — two minutes, winner takes the derby.');
      audio.whistle(false);
    }
  } else if (world.phase === 'play' && !paused) {
    stepHuman(dt);
    stepAi(world, dt);
    stepHumanActions(dt);
    stepAiActions();
    stepWorld(world, dt, input);
    stepReception();
    switchControl();
    audio.setCrowd(world.crowd);
  } else if ((world.phase === 'goal' || world.phase === 'setpiece') && !paused) {
    stepWorld(world, dt, input);
    if (world.phase === 'goal' && world.phaseT < 0.1) audio.cheer();
  } else if (world.phase === 'end') {
    if (input.edge('confirm')) {
      world.score = { home: 0, away: 0 };
      world.stats = {
        shots: { home: 0, away: 0 }, onTarget: { home: 0, away: 0 },
        passes: { home: 0, away: 0 }, passesDone: { home: 0, away: 0 },
        possessionTicks: { home: 0, away: 0 }, saves: { home: 0, away: 0 }, scorers: [],
      };
      resetKickoff(world, 'home');
      world.phase = 'play';
      world.clock = CONFIG.matchSeconds;
      audio.whistle(false);
    }
  }

  // Rain falls and recycles.
  for (const d of world.rain) {
    d.y += d.v * dt;
    d.x -= d.v * dt * 0.12;
    if (d.y > 720) { d.y = -14; d.x = Math.random() * 1360; }
    if (d.x < -10) d.x = 1290;
  }

  render(ctx, world, { time: now / 1000, charge, difficulty });
  requestAnimationFrame(frame);
}
