// Golden Boot Cup — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. */
export const PITCH = { left: 110, right: 1170, top: 120, bottom: 600 };
export const PITCH_CX = (PITCH.left + PITCH.right) / 2; // 640
export const PITCH_CY = (PITCH.top + PITCH.bottom) / 2; // 360

/** Goal mouths: left is Azure's goal, right is Crimson's. */
export const GOAL = { halfHeight: 78, depth: 30 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts 2 minutes, or ends at the first team to 3 goals. */
export const MATCH = { duration: 120, winGoals: 3, goalPause: 2.6 };

export const PLAYER = {
  radius: 14,
  speed: 232,
  sprintSpeed: 306,
  accel: 2600,
  staminaMax: 100,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 13, // stamina per second while not sprinting
  controlRadius: 26, // how close the ball must be to be dribbled
  kickCooldown: 0.35, // seconds between a player's touches on the ball
};

export const BALL = {
  radius: 8,
  friction: 0.55, // velocity lost per second (exponential damping)
  maxSpeed: 980,
  dribbleSpeed: 1.04, // ball keeps up with its dribbler, slightly ahead
  shotBase: 470,
  shotExtra: 460, // added at full charge
  shotRise: 210, // vertical speed of a full-power shot (the ball rises)
  passSpeed: 560,
  passLead: 0.25, // seconds of the receiver's motion a pass leads by
};

export const KEEPER = {
  /** How far from the goal line a keeper may wander while tracking the ball. */
  roam: 46,
  /** Reaction delay (s) before a keeper starts diving at a close shot. */
  reaction: 0.16,
  diveSpeed: 420,
  /** A shot inside this distance of the goal is one the keeper must dive for. */
  danger: 320,
};

/** Team identities: Azure (blue, the player) attacks right; Crimson attacks left. */
export const TEAMS = {
  azure: { name: 'AZURE', short: 'AZU', colour: '#2f7fe0', dark: '#1d5cb0', light: '#7db6f2', attack: 1 },
  crimson: { name: 'CRIMSON', short: 'CRI', colour: '#e0403c', dark: '#a92a26', light: '#f08a84', attack: -1 },
};

export const PALETTE = {
  stands: '#10151f',
  standLine: '#1d2534',
  pitchA: '#3da33f',
  pitchB: '#37973a',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.75)',
  post: '#f4f6f8',
  text: '#eef1f5',
  muted: '#aeb6c2',
  panel: 'rgba(10,14,22,0.82)',
  panelEdge: 'rgba(255,255,255,0.16)',
  gold: '#f2c94c',
  white: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'golden-boot-cup.best';
