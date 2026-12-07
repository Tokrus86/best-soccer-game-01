// Harbor Cup Soccer — shared constants: pitch geometry, teams, timing, tuning.
// Every number the rest of the game uses lives here, so a balance change is one edit.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch: a green rectangle framed by the crowd stands. Goals sit on the
// left and right edges, centred vertically on the pitch.
export const PITCH = {
  left: 76,
  top: 118,
  right: 1204,
  bottom: 602,
};
export const GOAL = {
  mouth: 150, // height of the goal mouth, in pixels
  depth: 26, // how far the net sticks out past the pitch line
};
export const MATCH_SECONDS = 180; // a three-minute match
export const GOAL_PAUSE_SECONDS = 3.2; // celebration time after a goal
export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 8;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Azure Gulls',
    short: 'GULLS',
    shirt: '#1f8fff',
    trim: '#ffffff',
    shorts: '#0b3d91',
    attack: 1, // attacks the right-hand goal
    defend: -1,
  },
  away: {
    key: 'away',
    name: 'Crimson Foxes',
    short: 'FOXES',
    shirt: '#ff5a3c',
    trim: '#ffe9c9',
    shorts: '#7a1d08',
    attack: -1, // attacks the left-hand goal
    defend: 1,
  },
};

// Home spots for each role, as fractions across the pitch from the team's own
// goal line (u) and down the pitch (v). The away team mirrors them.
export const FORMATION = [
  { role: 'GK', u: 0.045, v: 0.5 },
  { role: 'DF', u: 0.26, v: 0.26 },
  { role: 'DF', u: 0.26, v: 0.74 },
  { role: 'FW', u: 0.46, v: 0.34 },
  { role: 'FW', u: 0.46, v: 0.66 },
];

// Movement and stamina tuning.
export const TUNE = {
  walkSpeed: 168,
  sprintSpeed: 238,
  aiSpeed: 178,
  keeperSpeed: 196,
  staminaMax: 100,
  staminaSprintDrain: 34, // per second while sprinting
  staminaWalkRegen: 13, // per second while walking
  staminaIdleRegen: 22, // per second while standing still
  tiredBelow: 22, // under this, top speed is cut hard
  ballFriction: 0.62, // ground-ball velocity kept per second
  ballStop: 6, // below this speed the ball is treated as still
  kickoffSpeed: 0,
  passSpeed: 470,
  passLead: 0.35, // seconds the receiver's motion is led by
  shotSpeed: 640,
  shotChargeMax: 260, // extra speed at a full charge
  shotLift: 235, // upward velocity of a full-power shot
  dribbleGrip: 0.9, // how much of the carrier's velocity the ball keeps
  controlRadius: 26, // a player this close to a slow ball takes it
  tackleRadius: 24,
  interceptRadius: 30,
  aiPressRadius: 260,
  aiSupportShift: 0.22, // formation slides toward the ball by this much
  keeperRushRadius: 200,
  keeperLine: 0.02, // how far off the line the keeper stands, pitch fraction
};

// A tiny seeded random generator, so the ?shot= presets render the same way
// every time and the match never depends on Math.random's mood.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
