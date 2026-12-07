// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (chase the ball, dribble at goal, shoot in range), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { PITCH, PITCH_CX, PITCH_CY, PLAYER, STEP } from './config.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const SCENE_LIMIT_SECONDS = 200;

/** The Azure outfield player nearest the ball — the one the autopilot drives. */
function nearestAzure(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 'azure' || p.role === 'gk') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Is `p` the player with the ball (closest player, close enough to own it)? */
function hasBall(state, p) {
  if (!p) return false;
  let closest = null;
  let closestD = Infinity;
  for (const q of state.players) {
    const d = Math.hypot(q.x - state.ball.x, q.y - state.ball.y);
    if (d < closestD) {
      closestD = d;
      closest = q;
    }
  }
  return closest === p && closestD <= PLAYER.controlRadius + 4;
}

export function autopilot(state) {
  const me = nearestAzure(state);
  const ball = state.ball;
  if (!me) return { mx: 0, my: 0, sprint: false, shoot: 0, pass: false };
  const goalDist = Math.hypot(PITCH.right - ball.x, PITCH_CY - ball.y);
  if (hasBall(state, me)) {
    // Dribbling: run at the goal and shoot once inside range.
    const dx = PITCH.right - me.x;
    const dy = PITCH_CY - me.y;
    const len = Math.hypot(dx, dy) || 1;
    if (goalDist < 290) {
      // Aim for the far corner from the ball's side.
      const my = ball.y < PITCH_CY ? 1 : -1;
      return { mx: dx / len, my, sprint: false, shoot: 0.9, pass: false };
    }
    return { mx: dx / len, my: dy / len, sprint: goalDist > 380, shoot: 0, pass: false };
  }
  // No ball: chase it. If a teammate has it, push up in support instead.
  let owner = null;
  let ownerD = Infinity;
  for (const q of state.players) {
    const d = Math.hypot(q.x - ball.x, q.y - ball.y);
    if (d < ownerD) {
      ownerD = d;
      owner = q;
    }
  }
  if (owner && owner.team === 'azure' && ownerD <= PLAYER.controlRadius + 4) {
    const tx = Math.min(PITCH.right - 180, me.homeX + 260);
    const ty = me.homeY + (ball.y - PITCH_CY) * 0.3;
    const dx = tx - me.x;
    const dy = ty - me.y;
    const len = Math.hypot(dx, dy) || 1;
    return { mx: dx / len, my: dy / len, sprint: false, shoot: 0, pass: false };
  }
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const len = Math.hypot(dx, dy) || 1;
  const d = Math.hypot(dx, dy);
  return { mx: dx / len, my: dy / len, sprint: d > 200, shoot: 0, pass: false };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    // Kickoff frame: both teams in formation, ball on the spot, title over it.
    world.reset('azure');
    state.phase = 'title';
    return { screen: SCREEN_TITLE, best: '' };
  }
  if (name === 'play') {
    world.reset('azure');
    world.kickoff('azure');
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) world.step(STEP, autopilot(state), false);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    world.reset('azure');
    world.kickoff('azure');
    for (let i = 0; i < SCENE_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(state), false);
      if (state.phase === 'goal') return { screen: SCREEN_GOAL, best: '' };
    }
    return { screen: SCREEN_PLAY, best: '' };
  }
  // end: play the whole match out.
  world.reset('azure');
  world.kickoff('azure');
  for (let i = 0; i < SCENE_LIMIT_SECONDS / STEP; i += 1) {
    world.step(STEP, autopilot(state), false);
    if (state.phase === 'over') break;
  }
  const s = state.score;
  return { screen: SCREEN_OVER, best: `AZURE ${s.azure} – ${s.crimson} CRIMSON` };
}
