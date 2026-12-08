// Monsoon Derby — the world: match state, players, ball physics, goals and
// set pieces. No drawing here, no input here: pure match logic.
import { CONFIG } from './config.js';
import { makeRng, range } from './random.js';

const P = CONFIG.pitch;

export function formationSpots(team) {
  // 5v5: one keeper, two defenders, two forwards. Home attacks right.
  const dir = team === 'home' ? 1 : -1;
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  const gx = team === 'home' ? P.x + 26 : P.x + P.w - 26;
  const spots = [
    { role: 'gk', x: gx, y: cy },
    { role: 'def', x: cx - dir * 300, y: cy - 150 },
    { role: 'def', x: cx - dir * 300, y: cy + 150 },
    { role: 'fwd', x: cx - dir * 90, y: cy - 110 },
    { role: 'fwd', x: cx - dir * 90, y: cy + 110 },
  ];
  return spots;
}

export function createWorld(seed, difficulty) {
  const rng = makeRng(seed);
  const players = [];
  for (const team of ['home', 'away']) {
    formationSpots(team).forEach((s, i) => {
      players.push({
        team, role: s.role, num: i + 1,
        x: s.x, y: s.y, vx: 0, vy: 0,
        homeX: s.x, homeY: s.y,
        stamina: 100, sprinting: false,
        tackleAt: 0, kickAt: 0, diveAt: 0, diveVx: 0, diveVy: 0,
        controlled: false,
      });
    });
  }
  return {
    rng, difficulty,
    players,
    ball: { x: P.x + P.w / 2, y: P.y + P.h / 2, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: 'home' },
    score: { home: 0, away: 0 },
    clock: CONFIG.matchSeconds,
    phase: 'menu', // menu | play | goal | setpiece | end
    phaseT: 0,
    goalBanner: '',
    carrier: null, // the player currently dribbling the ball
    controlled: null, // the home player the human drives
    kickoffTeam: 'home',
    lastEvent: '',
    stats: {
      shots: { home: 0, away: 0 },
      onTarget: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      passesDone: { home: 0, away: 0 },
      possessionTicks: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      scorers: [],
    },
    crowd: 0, // 0..1 excitement, decays over time
    particles: [],
    commentary: [],
    time: 0,
  };
}

export function resetKickoff(world, team) {
  const spots = { home: formationSpots('home'), away: formationSpots('away') };
  for (const p of world.players) {
    const s = spots[p.team][p.num - 1];
    p.x = s.x; p.y = s.y; p.vx = 0; p.vy = 0;
    p.homeX = s.x; p.homeY = s.y;
    p.stamina = Math.max(p.stamina, 60);
    p.diveAt = 0;
  }
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h / 2;
  // The kickoff taker stands beside the ball.
  const taker = world.players.find((p) => p.team === team && p.role === 'fwd');
  taker.x = cx + (team === 'home' ? -22 : 22);
  taker.y = cy;
  world.ball.x = cx; world.ball.y = cy;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
  world.ball.lastTouch = team;
  world.carrier = taker;
  world.kickoffTeam = team;
  world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'fwd' && p.num === 4) || taker;
}

function goalMouthY() {
  const cy = P.y + P.h / 2;
  return { top: cy - CONFIG.goalMouth / 2, bottom: cy + CONFIG.goalMouth / 2 };
}

function clampToPitch(p, pad) {
  p.x = Math.max(P.x + pad, Math.min(P.x + P.w - pad, p.x));
  p.y = Math.max(P.y + pad, Math.min(P.y + P.h - pad, p.y));
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      life: range(world.rng, 0.5, 1.1), max: 1.1, color, size: range(world.rng, 2, 4.5),
    });
  }
}

export function say(world, text) {
  world.commentary.unshift({ text, t: world.time });
  if (world.commentary.length > 3) world.commentary.pop();
  world.lastEvent = text;
}

export function celebrateGoal(world, team) {
  const name = CONFIG.teams[team].name;
  world.score[team] += 1;
  world.phase = 'goal';
  world.phaseT = 0;
  world.goalBanner = `GOAL! ${name} ${world.score.home} - ${world.score.away}`;
  world.crowd = 1;
  const gx = team === 'home' ? P.x + P.w : P.x;
  burst(world, gx, P.y + P.h / 2, '#fbbf24', 90, 320);
  burst(world, gx, P.y + P.h / 2, CONFIG.teams[team].color, 60, 260);
  burst(world, P.x + P.w / 2, P.y + 120, '#ffffff', 40, 200);
  world.stats.scorers.push({ team, at: Math.max(0, CONFIG.matchSeconds - world.clock) });
  say(world, `GOAL! ${name} score — ${world.score.home}–${world.score.away}. The crowd is on its feet!`);
}

function placeForSetPiece(world, kind, team) {
  // Returns {x, y} where the ball restarts, and resets players to shape.
  const cy = P.y + P.h / 2;
  const spots = { home: formationSpots('home'), away: formationSpots('away') };
  for (const p of world.players) {
    const s = spots[p.team][p.num - 1];
    p.x = s.x; p.y = s.y; p.vx = 0; p.vy = 0;
  }
  let x = P.x + P.w / 2;
  let y = cy;
  if (kind === 'corner') {
    x = team === 'home' ? P.x + P.w - 24 : P.x + 24;
    y = world.ball.y < cy ? P.y + 24 : P.y + P.h - 24;
  } else if (kind === 'goalkick') {
    x = team === 'home' ? P.x + 150 : P.x + P.w - 150;
    y = cy;
  } else if (kind === 'throwin') {
    x = Math.max(P.x + 30, Math.min(P.x + P.w - 30, world.ball.x));
    y = world.ball.y < cy ? P.y + 20 : P.y + P.h - 20;
  }
  const taker = world.players.find((p) => p.team === team && p.role !== 'gk');
  taker.x = x + (team === 'home' ? -24 : 24);
  taker.y = y;
  return { x, y, taker };
}

export function restartAfterOut(world, kind, team) {
  const spot = placeForSetPiece(world, kind, team);
  world.ball.x = spot.x; world.ball.y = spot.y;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
  world.ball.lastTouch = team;
  world.carrier = spot.taker;
  world.phase = 'setpiece';
  world.phaseT = 0;
  const label = { corner: 'Corner', goalkick: 'Goal kick', throwin: 'Throw-in' }[kind];
  say(world, `${label} for ${CONFIG.teams[team].name}.`);
}

export function stepWorld(world, dt, input) {
  world.time += dt;
  // Crowd excitement decays; particles age.
  world.crowd = Math.max(0, world.crowd - dt * 0.25);
  for (const pt of world.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);

  if (world.phase === 'goal') {
    world.phaseT += dt;
    // Ball rests in the net while the crowd cheers.
    world.ball.vx *= 0.9; world.ball.vy *= 0.9;
    world.ball.x += world.ball.vx * dt; world.ball.y += world.ball.vy * dt;
    if (world.phaseT > 2.4) {
      resetKickoff(world, world.score.home + world.score.away > 0
        ? (world.ball.lastTouch === 'home' ? 'away' : 'home') : 'home');
      world.phase = 'play';
      world.phaseT = 0;
    }
    return;
  }
  if (world.phase === 'setpiece') {
    world.phaseT += dt;
    if (world.phaseT > 0.9) { world.phase = 'play'; world.phaseT = 0; }
    return;
  }
  if (world.phase !== 'play') return;

  // Match clock runs only in open play.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = 'end';
    world.phaseT = 0;
    say(world, `Full time! ${CONFIG.teams.home.name} ${world.score.home}–${world.score.away} ${CONFIG.teams.away.name}.`);
    return;
  }

  const b = world.ball;
  // Ball height: gravity pulls a rising shot back down.
  if (b.z > 0 || b.vz > 0) {
    b.vz -= 520 * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  // Ball friction and movement.
  const fr = Math.max(0, 1 - CONFIG.speeds.ballFriction * dt);
  b.vx *= fr; b.vy *= fr;
  b.x += b.vx * dt; b.y += b.vy * dt;

  // Possession ticks for the stats page.
  if (b.lastTouch) world.stats.possessionTicks[b.lastTouch] += dt;

  // Dribbling: the carrier keeps the ball glued slightly ahead.
  if (world.carrier) {
    const c = world.carrier;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const d = Math.hypot(dx, dy);
    const moving = Math.hypot(c.vx, c.vy) > 20;
    if (d > 26 || !moving) {
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      b.x = c.x + nx * 20;
      b.y = c.y + ny * 20;
      if (moving) { b.vx = c.vx * 0.9; b.vy = c.vy * 0.9; }
    }
    b.lastTouch = c.team;
  }

  // Goal detection: crossing the line inside the mouth, low ball.
  const mouth = goalMouthY();
  if (b.z < 26) {
    if (b.x <= P.x - 4 && b.y > mouth.top && b.y < mouth.bottom) {
      celebrateGoal(world, 'away');
      return;
    }
    if (b.x >= P.x + P.w + 4 && b.y > mouth.top && b.y < mouth.bottom) {
      celebrateGoal(world, 'home');
      return;
    }
  }
  // Posts: bounce off the goal frame.
  for (const gy of [mouth.top, mouth.bottom]) {
    for (const gx of [P.x, P.x + P.w]) {
      const dx = b.x - gx;
      const dy = b.y - gy;
      const d = Math.hypot(dx, dy);
      if (d < CONFIG.ballRadius + 5 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
          b.vx *= 0.7; b.vy *= 0.7;
          burst(world, gx, gy, '#e2e8f0', 10, 120);
          say(world, 'Off the woodwork!');
        }
      }
    }
  }
  // Out of bounds on the sides: throw-in, corner or goal kick.
  if (b.x < P.x - 6 || b.x > P.x + P.w + 6) {
    // Behind the goal line but outside the mouth.
    const attacking = b.x > P.x + P.w + 6 ? 'home' : 'away';
    const defending = attacking === 'home' ? 'away' : 'home';
    if (b.lastTouch === attacking) restartAfterOut(world, 'goalkick', defending);
    else restartAfterOut(world, 'corner', attacking);
    return;
  }
  if (b.y < P.y - 6 || b.y > P.y + P.h + 6) {
    const team = b.lastTouch === 'home' ? 'away' : 'home';
    restartAfterOut(world, 'throwin', team);
    return;
  }
  // Keep the ball inside the pitch walls otherwise.
  b.x = Math.max(P.x - 4, Math.min(P.x + P.w + 4, b.x));
  b.y = Math.max(P.y - 4, Math.min(P.y + P.h + 4, b.y));

  // Stamina: sprinting drains, resting restores.
  for (const p of world.players) {
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - CONFIG.stamina.sprintDrain * dt);
    else p.stamina = Math.min(100, p.stamina + CONFIG.stamina.regen * dt);
  }

  // Tackles: an opponent close to the carrier can win the ball.
  if (world.carrier && world.time * 1000 - world.carrier.kickAt > 400) {
    for (const p of world.players) {
      if (p.team === world.carrier.team) continue;
      if (world.time * 1000 - p.tackleAt < CONFIG.ai.tackleCooldownMs) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < 24 && world.rng() < 0.5) {
        p.tackleAt = world.time * 1000;
        world.carrier = p;
        b.lastTouch = p.team;
        burst(world, b.x, b.y, '#ffffff', 8, 90);
        if (p.team === 'away') say(world, 'Ember win it back with a crunching tackle.');
      }
    }
  }

  // Move every player by its velocity, then clamp.
  for (const p of world.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p, 16);
  }
  void input;
}

export function shootBall(world, shooter, tx, ty, power) {
  const b = world.ball;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = CONFIG.shot.minPower + (CONFIG.shot.maxPower - CONFIG.shot.minPower) * power;
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = CONFIG.shot.rise * power;
  b.lastTouch = shooter.team;
  world.carrier = null;
  shooter.kickAt = world.time * 1000;
  world.stats.shots[shooter.team] += 1;
  const gx = shooter.team === 'home' ? P.x + P.w : P.x;
  const onTarget = Math.abs(ty - (P.y + P.h / 2)) < CONFIG.goalMouth / 2 + 30;
  if (onTarget) world.stats.onTarget[shooter.team] += 1;
  burst(world, b.x, b.y, '#bae6fd', 12, 160);
  if (power > 0.65) say(world, `${CONFIG.teams[shooter.team].name} let fly from distance!`);
  return { gx, onTarget };
}

export function passBall(world, passer, receiver) {
  const b = world.ball;
  const lead = CONFIG.pass.lead;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * CONFIG.pass.speed;
  b.vy = (dy / d) * CONFIG.pass.speed;
  b.vz = 0;
  b.lastTouch = passer.team;
  world.carrier = null;
  passer.kickAt = world.time * 1000;
  world.stats.passes[passer.team] += 1;
  // The receiver becomes the carrier when the ball arrives (checked in main loop).
  world.stats.passesDone[passer.team] += 1;
}

export function nearestToBall(world, team) {
  let best = null;
  let bd = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'gk') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
