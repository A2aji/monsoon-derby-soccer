// Monsoon Derby — everything the eye sees: stands, rain, pitch, players,
// ball, scoreboard, banners and menus. One job: draw the world each frame.
import { CONFIG } from './config.js';

const P = CONFIG.pitch;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, world, time) {
  // Two stands, top and bottom, packed with a crowd that bounces.
  const strips = [
    { y0: 0, y1: 78 },
    { y0: 642, y1: 720 },
  ];
  for (const s of strips) {
    const g = ctx.createLinearGradient(0, s.y0, 0, s.y1);
    g.addColorStop(0, '#0b1526');
    g.addColorStop(1, '#13243d');
    ctx.fillStyle = g;
    ctx.fillRect(0, s.y0, 1280, s.y1 - s.y0);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < 1280; x += 26) {
      ctx.fillRect(x, s.y0 + 4, 18, 3);
    }
  }
  const excite = 0.5 + world.crowd * 2.2;
  for (let i = 0; i < 520; i++) {
    const row = i % 3;
    const top = i % 2 === 0;
    const x = (i * 37.7) % 1280;
    const yBase = top ? 14 + row * 20 : 654 + row * 20;
    const bounce = Math.abs(Math.sin(time * 2.4 + i * 1.7)) * 3 * excite;
    const palette = ['#f8fafc', '#fbbf24', '#38bdf8', '#f472b6', '#a3e635', '#f97316'];
    ctx.fillStyle = palette[i % palette.length];
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(x, yBase - bounce, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, world, dt) {
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const d of world.rain) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + 13);
  }
  ctx.stroke();
  // Splashes where drops land on the pitch.
  ctx.fillStyle = 'rgba(186, 230, 253, 0.5)';
  for (const d of world.rain) {
    if (d.y > P.y + P.h - 8) {
      ctx.beginPath();
      ctx.ellipse(d.x, P.y + P.h - 4, 4, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void dt;
}

function drawPitch(ctx) {
  // Wet grass: alternating mowing stripes under a dusk gradient.
  const g = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
  g.addColorStop(0, '#15803d');
  g.addColorStop(0.5, '#16a34a');
  g.addColorStop(1, '#15803d');
  ctx.fillStyle = g;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.x, P.y, P.w, P.h);
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(P.x + (i * P.w) / 10, P.y, P.w / 10, P.h);
  }
  // Wet sheen: faint diagonal light.
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.beginPath();
  ctx.moveTo(P.x, P.y + P.h);
  ctx.lineTo(P.x + P.w * 0.45, P.y);
  ctx.lineTo(P.x + P.w * 0.7, P.y);
  ctx.lineTo(P.x + P.w * 0.25, P.y + P.h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(P.x + P.w / 2, P.y);
  ctx.lineTo(P.x + P.w / 2, P.y + P.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? P.x : P.x + P.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), P.y + P.h / 2 - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), P.y + P.h / 2 - 74, 62, 148);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, P.y + P.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, P.y + P.h / 2 - 130, 26, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy] of [[P.x, P.y], [P.x + P.w, P.y], [P.x, P.y + P.h], [P.x + P.w, P.y + P.h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = P.y + P.h / 2;
  const half = CONFIG.goalMouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? P.x : P.x + P.w;
    const dir = side === 0 ? -1 : 1;
    // Net: white mesh in a shallow box behind the line.
    ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.fillRect(Math.min(gx, gx + dir * CONFIG.goalDepth), cy - half, CONFIG.goalDepth, CONFIG.goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * (i * CONFIG.goalDepth) / 5, cy - half);
      ctx.lineTo(gx + dir * (i * CONFIG.goalDepth) / 5, cy + half);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - half + (i * CONFIG.goalMouth) / 7);
      ctx.lineTo(gx + dir * CONFIG.goalDepth, cy - half + (i * CONFIG.goalMouth) / 7);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - half);
    ctx.lineTo(gx, cy + half);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, world, time) {
  const team = CONFIG.teams[p.team];
  const kit = p.role === 'gk'
    ? (p.team === 'home' ? '#a855f7' : '#ef4444')
    : team.color;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 9, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring + marker.
  if (p.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CONFIG.playerRadius + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - 26 + bob);
    ctx.lineTo(p.x + 7, p.y - 26 + bob);
    ctx.lineTo(p.x, p.y - 17 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle, dark ring, white number.
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CONFIG.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick toward movement.
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 30) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + (p.vx / sp) * 18, p.y + (p.vy / sp) * 18);
    ctx.stroke();
  }
  // Stamina bar under the controlled player.
  if (p.controlled) {
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, p.x - w / 2, p.y + 20, w, 6, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina < CONFIG.stamina.lowThreshold ? '#f97316' : '#4ade80';
    roundRect(ctx, p.x - w / 2 + 1, p.y + 21, (w - 2) * (p.stamina / 100), 4, 2);
    ctx.fill();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Shadow shrinks and fades as the ball rises.
  const shScale = Math.max(0.35, 1 - b.z / 320);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shScale})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, 8 * shScale, 3.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z * 0.55;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(b.x, by, CONFIG.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon spots so the ball reads at speed.
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(b.x - 2, by - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 1, by - 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  const mm = Math.floor(world.clock / 60);
  const ss = Math.floor(world.clock % 60);
  const clock = `${mm}:${String(ss).padStart(2, '0')}`;
  const w = 430;
  const x = (1280 - w) / 2;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
  roundRect(ctx, x, 10, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = CONFIG.teams.home.color;
  ctx.fillText('MON', x + 52, 37);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.score.home}  –  ${world.score.away}`, x + w / 2, 37);
  ctx.fillStyle = CONFIG.teams.away.color;
  ctx.fillText('EMB', x + w - 52, 37);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`MONSOON DERBY  •  ${clock}  •  ${CONFIG.difficultyNames[world.difficulty]}`, x + w / 2, 52);
}

function drawCharge(ctx, world, charge) {
  if (!charge || charge <= 0.02) return;
  const c = world.controlled;
  if (!c) return;
  const w = 64;
  const x = c.x - w / 2;
  const y = c.y - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, 9, 4);
  ctx.fill();
  const col = charge > 0.66 ? '#ef4444' : charge > 0.33 ? '#f59e0b' : '#4ade80';
  ctx.fillStyle = col;
  roundRect(ctx, x + 1, y + 1, (w - 2) * charge, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT', x + w / 2, y - 6);
}

function drawTicker(ctx, world) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  ctx.fillRect(0, 686, 1280, 34);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('COMMENTARY', 18, 703);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px system-ui, sans-serif';
  const line = world.commentary[0] ? world.commentary[0].text : 'Welcome to the Monsoon Derby — five-a-side soccer in the rain.';
  ctx.fillText(line, 140, 703);
}

function drawGoalBanner(ctx, world) {
  const t = world.phaseT;
  const scale = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
  roundRect(ctx, -260, -52, 520, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, -12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${CONFIG.teams.home.name} ${world.score.home} – ${world.score.away} ${CONFIG.teams.away.name}`, 0, 30);
  ctx.restore();
}

function drawMenu(ctx, world, selected) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('MONSOON DERBY', 640, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Five-a-side soccer in the rain — Monsoon vs Ember', 640, 238);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('WASD / arrows to move  •  hold SPACE to charge a shot  •  X to pass  •  SHIFT to sprint', 640, 300);
  ctx.fillText('Mouse: click to shoot toward the cursor  •  P pause  •  M mute', 640, 328);
  // Difficulty picker.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DIFFICULTY', 640, 396);
  const names = CONFIG.difficulties;
  const bw = 170;
  const gap = 24;
  const total = names.length * bw + (names.length - 1) * gap;
  names.forEach((d, i) => {
    const x = 640 - total / 2 + i * (bw + gap);
    const sel = d === selected;
    ctx.fillStyle = sel ? '#f59e0b' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, 420, bw, 52, 10);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = sel ? '#1e293b' : '#e2e8f0';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(CONFIG.difficultyNames[d], x + bw / 2, 447);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', 640, 530);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('A complete match: two minutes, throw-ins, corners, goal kicks and full-time stats.', 640, 566);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Monsoon ${world.score.home} – ${world.score.away} Ember`, 640, 218);
  const s = world.stats;
  const possTotal = Math.max(1, s.possessionTicks.home + s.possessionTicks.away);
  const possHome = Math.round((s.possessionTicks.home / possTotal) * 100);
  const rows = [
    ['Shots', s.shots.home, s.shots.away],
    ['On target', s.onTarget.home, s.onTarget.away],
    ['Passes', s.passes.home, s.passes.away],
    ['Saves', s.saves.home, s.saves.away],
    ['Possession', `${possHome}%`, `${100 - possHome}%`],
  ];
  ctx.font = '20px system-ui, sans-serif';
  let y = 300;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('MON', 520, y - 8);
  ctx.fillText('EMB', 760, y - 8);
  for (const [label, h, a] of rows) {
    y += 42;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(label, 640, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(String(h), 520, y);
    ctx.fillText(String(a), 760, y);
    ctx.font = '20px system-ui, sans-serif';
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to play again', 640, y + 72);
}

export function render(ctx, world, opts) {
  const { time, charge, difficulty } = opts;
  // Backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#0a1120');
  bg.addColorStop(1, '#0f1f38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  drawStands(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so lower ones draw last (a hint of depth).
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, world, time);
  drawBall(ctx, world);
  drawParticles(ctx, world);
  drawRain(ctx, world, 0);
  drawScoreboard(ctx, world);
  drawCharge(ctx, world, charge);
  drawTicker(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'menu') drawMenu(ctx, world, difficulty);
  if (world.phase === 'end') drawEnd(ctx, world);
}
