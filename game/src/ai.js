// Monsoon Derby — the brains: teammate runs, opponent pressing and the
// goalkeeper. One job: decide where every non-controlled player runs to.
import { CONFIG } from './config.js';
import { nearestToBall } from './world.js';

const P = CONFIG.pitch;

function speedOf(world, p) {
  const tired = p.stamina < CONFIG.stamina.lowThreshold ? 0.78 : 1;
  const factor = p.team === 'away'
    ? CONFIG.ai.speedFactor[world.difficulty]
    : 1;
  const base = p.role === 'gk' ? CONFIG.speeds.gk : CONFIG.speeds.walk;
  return base * tired * factor;
}

function runToward(world, p, tx, ty, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const sp = speedOf(world, p) * (sprint ? 1.45 : 1);
  if (d < 6) { p.vx = 0; p.vy = 0; return; }
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.sprinting = !!sprint && d > 40;
}

function holdShape(world, p) {
  // Drift back toward the home spot, biased toward the ball's side.
  const bias = (world.ball.x - (P.x + P.w / 2)) / (P.w / 2);
  const tx = p.homeX + bias * (p.role === 'fwd' ? 130 : 70);
  const ty = p.homeY + (world.ball.y - (P.y + P.h / 2)) * 0.22;
  runToward(world, p, tx, ty, false);
}

function keeperLogic(world, p) {
  const b = world.ball;
  const cy = P.y + P.h / 2;
  const ownGoalX = p.team === 'home' ? P.x : P.x + P.w;
  const dir = p.team === 'home' ? 1 : -1;
  // Stay on the line, tracking the ball's height, a step out when it is close.
  const dist = Math.abs(b.x - ownGoalX);
  const standX = ownGoalX + dir * (dist < 260 ? 46 : 22);
  const standY = cy + (b.y - cy) * 0.55;
  // Dive: when a fast shot is heading for our goal, burst at its line.
  const headingGoal = (p.team === 'home' && b.vx < -260) || (p.team === 'away' && b.vx > 260);
  const inMouth = Math.abs(b.y - cy) < CONFIG.goalMouth / 2 + 40;
  const now = world.time * 1000;
  if (headingGoal && inMouth && dist < CONFIG.ai.gkDiveRange[world.difficulty] && now - p.diveAt > 1400) {
    p.diveAt = now;
    // Intercept point on the goal line, slightly ahead of the ball.
    const t = Math.abs((ownGoalX - b.x) / (b.vx || 1));
    const iy = b.y + b.vy * Math.min(t, 0.6);
    p.diveVx = (ownGoalX - p.x) * 2.2;
    p.diveVy = (iy - p.y) * 2.2;
  }
  if (now - p.diveAt < 420) {
    p.vx = p.diveVx;
    p.vy = p.diveVy;
    p.sprinting = true;
    return;
  }
  runToward(world, p, standX, standY, false);
}

function chaseBall(world, p) {
  const b = world.ball;
  // Lead the ball slightly so the chase cuts it off instead of trailing it.
  const tx = b.x + b.vx * 0.18;
  const ty = b.y + b.vy * 0.18;
  runToward(world, p, tx, ty, true);
}

function markOpponent(world, p, foe) {
  // Stand goal-side of the marked foe, between them and our goal.
  const ownGoalX = p.team === 'home' ? P.x : P.x + P.w;
  const mx = foe.x + (ownGoalX - foe.x) * 0.18;
  const my = foe.y + ((P.y + P.h / 2) - foe.y) * 0.12;
  runToward(world, p, mx, my, false);
}

function supportRun(world, p) {
  // With the ball: spread out, offer a lane, and push up when we attack.
  const b = world.ball;
  const attacking = p.team === 'home' ? b.x > P.x + P.w * 0.35 : b.x < P.x + P.w * 0.65;
  const push = attacking ? 90 : -40;
  const dir = p.team === 'home' ? 1 : -1;
  const tx = p.homeX + dir * push + (b.x - (P.x + P.w / 2)) * 0.25;
  const ty = p.homeY + (b.y - (P.y + P.h / 2)) * 0.3;
  runToward(world, p, tx, ty, false);
}

export function stepAi(world, dt) {
  const b = world.ball;
  const ourBall = b.lastTouch;
  const homeHasIt = ourBall === 'home';
  const chaserHome = nearestToBall(world, 'home');
  const chaserAway = nearestToBall(world, 'away');

  for (const p of world.players) {
    if (p.controlled) continue; // the human drives this one
    if (p.role === 'gk') { keeperLogic(world, p); continue; }

    const myBall = p.team === ourBall;
    if (myBall) {
      // Our team has it: the carrier is driven (human or AI), the rest support.
      if (world.carrier === p) {
        if (p.team === 'away') {
          // AI carrier: dribble toward goal, shoot when close, pass when pressed.
          const gx = P.x + P.w;
          const gy = P.y + P.h / 2;
          const distGoal = Math.hypot(gx - p.x, gy - p.y);
          const presser = chaserHome;
          const pressDist = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
          if (distGoal < 300 && world.rng() < 0.02) {
            // The AI shoots: main.js watches for this flag via p.shootAt.
            p.shootAt = world.time;
          } else if (pressDist < 70 && world.rng() < 0.03) {
            p.passAt = world.time;
          }
          const tx = gx - 60;
          const ty = p.y + (gy - p.y) * 0.35;
          runToward(world, p, tx, ty, distGoal > 220);
        } else {
          // Home carrier without human control (kickoff/set-piece beat): hold.
          p.vx = 0; p.vy = 0;
        }
      } else {
        supportRun(world, p);
      }
    } else {
      // Defending: nearest presses, the other marks.
      const chaser = p.team === 'home' ? chaserHome : chaserAway;
      if (p === chaser) {
        // Press only when the ball is on our half or close; else hold shape.
        const ballNear = p.team === 'home'
          ? b.x < P.x + P.w * 0.62
          : b.x > P.x + P.w * 0.38;
        if (ballNear || Math.hypot(p.x - b.x, p.y - b.y) < CONFIG.ai.pressRadius) chaseBall(world, p);
        else holdShape(world, p);
      } else {
        const foes = world.players.filter((q) => q.team !== p.team && q.role !== 'gk');
        const nearest = foes.reduce((a, q) => {
          const da = Math.hypot(a.x - p.x, a.y - p.y);
          const dq = Math.hypot(q.x - p.x, q.y - p.y);
          return dq < da ? q : a;
        }, foes[0]);
        markOpponent(world, p, nearest);
      }
    }
  }
  void dt;
}
