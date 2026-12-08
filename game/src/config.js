// Monsoon Derby — tuning constants. One clear job: every number the game
// balances lives here, so a tweak never means hunting through logic.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,

  // Pitch (playable area) in canvas pixels. Goals sit on the left/right edges.
  pitch: { x: 70, y: 92, w: 1140, h: 536 },
  goalDepth: 26,
  goalMouth: 170, // vertical size of the goal mouth

  matchSeconds: 120, // a full match lasts two minutes of play

  playerRadius: 13,
  ballRadius: 7,

  // Movement speeds in pixels per second.
  speeds: {
    walk: 175,
    sprint: 265,
    gk: 200,
    ballFriction: 0.55, // ball speed lost per second (fraction)
    ballMax: 950,
  },

  stamina: {
    max: 100,
    sprintDrain: 26, // per second while sprinting
    regen: 14, // per second while not sprinting
    lowThreshold: 25, // below this the player is visibly slower
  },

  shot: {
    minPower: 320,
    maxPower: 880,
    chargeSeconds: 0.9, // hold to reach full power
    rise: 240, // how high a fully charged shot climbs (ball z)
  },

  pass: { speed: 520, lead: 0.55 },

  ai: {
    pressRadius: 260,
    tackleCooldownMs: 900,
    reactionMs: { amateur: 420, pro: 260, legend: 150 },
    speedFactor: { amateur: 0.82, pro: 0.95, legend: 1.05 },
    gkDiveRange: { amateur: 150, pro: 210, legend: 260 },
  },

  difficulties: ['amateur', 'pro', 'legend'],
  difficultyNames: { amateur: 'Amateur', pro: 'Pro', legend: 'Legend' },

  teams: {
    home: { name: 'Monsoon', short: 'MON', color: '#14b8a6', dark: '#0f766e', trim: '#f0fdfa' },
    away: { name: 'Ember', short: 'EMB', color: '#f59e0b', dark: '#92400e', trim: '#fffbeb' },
  },

  crowdRows: 3,
  rainDrops: 130,
};
