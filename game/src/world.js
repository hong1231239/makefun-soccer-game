// The match itself: players, ball physics, AI, goals and the clock.
// One fixed 1/60 s step at a time; the renderer only paints this state.
import { BALL, FIELD, GOAL, KEEPER, MATCH, PITCH, PITCH_CX, PITCH_CY, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_PASS = 2;
export const EVENT_SHOT = 4;
export const EVENT_GOAL = 8;
export const EVENT_OVER = 16;
export const EVENT_WHISTLE = 32;
export const EVENT_SAVE = 64;

const FORMATION = {
  // [role, x from own goal line, y offset from centre] — mirrored for Crimson.
  azure: [
    ['gk', 34, 0],
    ['df', 250, -118],
    ['df', 250, 118],
    ['fw', 430, -72],
    ['fw', 430, 72],
  ],
  crimson: [
    ['gk', 34, 0],
    ['df', 250, -118],
    ['df', 250, 118],
    ['fw', 430, -72],
    ['fw', 430, 72],
  ],
};
const NUMBERS = { gk: 1, df: 2, fw: 9 };

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Which team, if any, has a player close enough to own the ball right now. */
function ballOwner(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.touchCooldown > 0) continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD <= PLAYER.controlRadius + 2 && state.ball.z < 16) return best;
  return null;
}

export function createWorld(rng) {
  const state = {
    phase: 'title', // title | play | goal | over
    timeLeft: MATCH.duration,
    elapsed: 0,
    score: { azure: 0, crimson: 0 },
    shots: { azure: 0, crimson: 0 },
    players: [],
    ball: { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0 },
    particles: [],
    crowd: 0.25,
    goalScorer: null,
    goalTimer: 0,
    overReason: '',
    freeBall: 0,
    keeperHold: 0,
    lastOwner: null,
    timeSinceShot: 99,
    kickoffTeam: 'azure',
    controlled: null,
  };

  function placePlayers(kickoffTeam) {
    state.players = [];
    for (const team of ['azure', 'crimson']) {
      const dir = TEAMS[team].attack; // azure attacks right (+1), crimson left (-1)
      const ownLine = dir === 1 ? PITCH.left : PITCH.right;
      for (const [role, offX, offY] of FORMATION[team]) {
        const x = ownLine + dir * offX;
        const y = PITCH_CY + offY;
        state.players.push({
          team, role, num: NUMBERS[role],
          x, y, vx: 0, vy: 0, fx: dir, fy: 0,
          homeX: x, homeY: y,
          stamina: PLAYER.staminaMax,
          touchCooldown: 0,
          controlled: false,
        });
      }
    }
    // The kickoff team's forward starts on the ball.
    const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'fw');
    if (kicker) {
      kicker.x = PITCH_CX - TEAMS[kickoffTeam].attack * 34;
      kicker.y = PITCH_CY;
      kicker.fx = TEAMS[kickoffTeam].attack;
    }
    state.ball = { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0 };
    state.freeBall = 0;
    state.keeperHold = 0;
    state.lastOwner = null;
    state.timeSinceShot = 99;
    state.controlled = null;
  }

  function reset(kickoffTeam = 'azure') {
    state.score = { azure: 0, crimson: 0 };
    state.shots = { azure: 0, crimson: 0 };
    state.timeLeft = MATCH.duration;
    state.elapsed = 0;
    state.particles = [];
    state.crowd = 0.25;
    state.goalScorer = null;
    state.goalTimer = 0;
    state.overReason = '';
    state.kickoffTeam = kickoffTeam;
    placePlayers(kickoffTeam);
  }

  function kickoff(team) {
    state.kickoffTeam = team;
    placePlayers(team);
    state.phase = 'play';
  }

  function spawnGoalBurst(x, y, colour) {
    for (let i = 0; i < 42; i += 1) {
      const a = rng.next() * Math.PI * 2;
      const sp = 120 + rng.next() * 380;
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        life: 0.7 + rng.next() * 0.7, age: 0, colour: rng.next() < 0.5 ? colour : '#f2c94c',
        size: 3 + rng.next() * 4,
      });
    }
  }

  function shootBall(player, power, aimY) {
    const targetX = player.team === 'azure' ? PITCH.right : PITCH.left;
    const dx = targetX - state.ball.x;
    const dy = aimY - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotBase + BALL.shotExtra * power;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.vz = BALL.shotRise * power;
    state.freeBall = 0.3;
    state.timeSinceShot = 0;
    player.touchCooldown = PLAYER.kickCooldown;
    state.shots[player.team] += 1;
    state.crowd = Math.min(1, state.crowd + 0.15);
    return EVENT_SHOT;
  }

  function passBall(player) {
    // The teammate with the most room ahead of the ball, preferring forward.
    const dir = TEAMS[player.team].attack;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player) continue;
      const forward = (mate.x - state.ball.x) * dir;
      let nearestOpp = Infinity;
      for (const opp of state.players) {
        if (opp.team === player.team) continue;
        nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
      }
      const score = forward * 1.2 + nearestOpp * 0.8 - dist(mate.x, mate.y, state.ball.x, state.ball.y) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return EVENT_NONE;
    const tx = best.x + best.vx * BALL.passLead;
    const ty = best.y + best.vy * BALL.passLead;
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * BALL.passSpeed;
    state.ball.vy = (dy / len) * BALL.passSpeed;
    state.ball.vz = 0;
    state.freeBall = 0.22;
    player.touchCooldown = PLAYER.kickCooldown;
    return EVENT_PASS;
  }

  function movePlayer(p, tx, ty, sprint, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const wantSprint = sprint && p.stamina > 1 && d > 12;
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.speed;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    if (d > 4) {
      const ax = (dx / d) * PLAYER.accel;
      const ay = (dy / d) * PLAYER.accel;
      p.vx += ax * dt;
      p.vy += ay * dt;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > speed) {
        p.vx = (p.vx / sp) * speed;
        p.vy = (p.vy / sp) * speed;
      }
      p.fx = dx / d;
      p.fy = dy / d;
    } else {
      p.vx *= Math.pow(0.0001, dt);
      p.vy *= Math.pow(0.0001, dt);
    }
    p.x = clamp(p.x + p.vx * dt, PITCH.left - GOAL.depth - 6, PITCH.right + GOAL.depth + 6);
    p.y = clamp(p.y + p.vy * dt, PITCH.top - 6, PITCH.bottom + 6);
    // Keep outfield players out of the goal mouths; keepers may enter their own.
    if (p.role !== 'gk') {
      if (p.x < PITCH.left - 2 && Math.abs(p.y - PITCH_CY) < GOAL.halfHeight) p.x = PITCH.left - 2;
      if (p.x > PITCH.right + 2 && Math.abs(p.y - PITCH_CY) < GOAL.halfHeight) p.x = PITCH.right + 2;
    }
    if (p.touchCooldown > 0) p.touchCooldown -= dt;
  }

  /** Where an AI player wants to be this step. */
  function aiTarget(p, owner) {
    const ball = state.ball;
    const dir = TEAMS[p.team].attack;
    const ownLine = dir === 1 ? PITCH.left : PITCH.right;
    const oppGoalX = dir === 1 ? PITCH.right : PITCH.left;
    const myTeamHasBall = owner !== null && owner.team === p.team;
    const ballInOwnHalf = (ball.x - PITCH_CX) * dir < 0;

    if (p.role === 'gk') {
      // Shuffle along the line tracking the ball; step out when it comes close.
      const press = clamp(1 - Math.abs(ball.x - ownLine) / 420, 0, 1);
      const gx = ownLine + dir * (10 + press * KEEPER.roam);
      const gy = clamp(PITCH_CY + (ball.y - PITCH_CY) * 0.4, PITCH_CY - GOAL.halfHeight - 14, PITCH_CY + GOAL.halfHeight + 14);
      return { x: gx, y: gy, sprint: false };
    }
    if (owner === null) {
      // Loose ball: the nearest outfield player on each team chases it.
      let nearest = null;
      let nearestD = Infinity;
      for (const mate of state.players) {
        if (mate.team !== p.team || mate.role === 'gk') continue;
        const d = dist(mate.x, mate.y, ball.x, ball.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = mate;
        }
      }
      if (nearest === p) return { x: ball.x, y: ball.y, sprint: nearestD > 160 };
      return { x: p.homeX + (ball.x - PITCH_CX) * 0.18, y: p.homeY + (ball.y - PITCH_CY) * 0.18, sprint: false };
    }
    if (myTeamHasBall) {
      if (owner === p) {
        // I have the ball: dribble at goal, shoot from range, pass when pressed.
        const goalDist = Math.abs(oppGoalX - ball.x);
        if (goalDist < 380 && Math.abs(ball.y - PITCH_CY) < 220) return { x: oppGoalX, y: PITCH_CY + (p.role === 'fw' ? (rng.next() < 0.5 ? -46 : 46) : 0), sprint: false, shoot: true };
        let nearestOpp = Infinity;
        for (const opp of state.players) {
          if (opp.team !== p.team) nearestOpp = Math.min(nearestOpp, dist(opp.x, opp.y, ball.x, ball.y));
        }
        if (nearestOpp < 46) return { x: oppGoalX, y: ball.y, sprint: false, pass: true };
        return { x: oppGoalX, y: ball.y + (ball.y < PITCH_CY ? 30 : -30) * 0.2, sprint: goalDist > 320 };
      }
      // Teammate has it: spread out, push forward into space.
      const ahead = p.homeX + dir * 130;
      const side = p.role === 'df' ? 0 : (p.num % 2 === 0 ? -90 : 90);
      return { x: clamp(ahead, PITCH.left + 40, PITCH.right - 40), y: clamp(p.homeY + side * 0.4 + (ball.y - PITCH_CY) * 0.2, PITCH.top + 30, PITCH.bottom - 30), sprint: false };
    }
    // Opponents have it: press if I am the nearest, else drop back goal-side.
    let nearest = null;
    let nearestD = Infinity;
    for (const mate of state.players) {
      if (mate.team !== p.team || mate.role === 'gk') continue;
      const d = dist(mate.x, mate.y, ball.x, ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = mate;
      }
    }
    if (nearest === p) return { x: ball.x, y: ball.y, sprint: nearestD > 120 };
    const goalSideX = ownLine + dir * 160;
    return {
      x: clamp(ball.x * 0.35 + goalSideX * 0.65, PITCH.left + 30, PITCH.right - 30),
      y: clamp(ball.y * 0.5 + p.homeY * 0.5, PITCH.top + 30, PITCH.bottom - 30),
      sprint: false,
    };
  }

  function aiAct(p, target, dt) {
    if (target.shoot) {
      const owner = ballOwner(state);
      if (owner === p) {
        const aimY = PITCH_CY + (rng.next() < 0.5 ? -52 : 52);
        return shootBall(p, 0.65 + rng.next() * 0.35, aimY);
      }
    }
    if (target.pass) {
      const owner = ballOwner(state);
      if (owner === p) return passBall(p);
    }
    return EVENT_NONE;
  }

  function pickControlled() {
    // The Azure outfield player nearest the ball, with a little stickiness so
    // control does not flicker between two players every step.
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 'azure' || p.role === 'gk') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    const current = state.controlled;
    if (current && current.team === 'azure' && current.role !== 'gk') {
      const curD = dist(current.x, current.y, state.ball.x, state.ball.y);
      if (curD < bestD + 34) best = current;
    }
    for (const p of state.players) p.controlled = false;
    if (best) {
      best.controlled = true;
      state.controlled = best;
    }
    return best;
  }

  function stepBall(dt) {
    const b = state.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz !== 0) {
      b.z += b.vz * dt;
      b.vz -= 900 * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = b.vz < -120 ? -b.vz * 0.3 : 0;
      }
    }
    const damp = Math.exp(-BALL.friction * dt);
    b.vx *= damp;
    b.vy *= damp;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > BALL.maxSpeed) {
      b.vx = (b.vx / sp) * BALL.maxSpeed;
      b.vy = (b.vy / sp) * BALL.maxSpeed;
    }
    // Top and bottom walls always bounce.
    if (b.y < PITCH.top + BALL.radius) {
      b.y = PITCH.top + BALL.radius;
      b.vy = Math.abs(b.vy) * 0.72;
    } else if (b.y > PITCH.bottom - BALL.radius) {
      b.y = PITCH.bottom - BALL.radius;
      b.vy = -Math.abs(b.vy) * 0.72;
    }
    // Goal lines: inside a mouth the ball flies into the net; outside it bounces.
    const inMouth = Math.abs(b.y - PITCH_CY) < GOAL.halfHeight;
    if (b.x < PITCH.left + BALL.radius) {
      if (inMouth && b.x < PITCH.left - 2) {
        // Inside the net: kill the pace, let it settle.
        b.vx *= Math.pow(0.001, dt);
        b.vy *= Math.pow(0.001, dt);
        if (b.x < PITCH.left - GOAL.depth + BALL.radius) b.x = PITCH.left - GOAL.depth + BALL.radius;
      } else if (!inMouth || b.x > PITCH.left) {
        b.x = PITCH.left + BALL.radius;
        b.vx = Math.abs(b.vx) * 0.72;
      }
    } else if (b.x > PITCH.right - BALL.radius) {
      if (inMouth && b.x > PITCH.right + 2) {
        b.vx *= Math.pow(0.001, dt);
        b.vy *= Math.pow(0.001, dt);
        if (b.x > PITCH.right + GOAL.depth - BALL.radius) b.x = PITCH.right + GOAL.depth - BALL.radius;
      } else if (!inMouth || b.x < PITCH.right) {
        b.x = PITCH.right - BALL.radius;
        b.vx = -Math.abs(b.vx) * 0.72;
      }
    }
  }

  function checkGoal() {
    const b = state.ball;
    if (b.x < PITCH.left - 4 && Math.abs(b.y - PITCH_CY) < GOAL.halfHeight) return 'crimson';
    if (b.x > PITCH.right + 4 && Math.abs(b.y - PITCH_CY) < GOAL.halfHeight) return 'azure';
    return null;
  }

  function step(dt, input, attract) {
    let events = EVENT_NONE;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      state.crowd = Math.max(0.25, state.crowd - 0.12 * dt);
      updateParticles(dt);
      if (state.goalTimer <= 0) {
        const scored = state.goalScorer;
        if (state.score.azure >= MATCH.winGoals || state.score.crimson >= MATCH.winGoals) {
          state.phase = 'over';
          state.overReason = `${TEAMS[scored].name} reach ${MATCH.winGoals} first`;
          events |= EVENT_OVER | EVENT_WHISTLE;
        } else {
          kickoff(scored === 'azure' ? 'crimson' : 'azure');
          events |= EVENT_WHISTLE;
        }
      }
      return events;
    }
    if (state.phase !== 'play' && !attract) return events;
    if (state.phase === 'title' && !attract) return events;

    state.elapsed += dt;
    state.timeSinceShot += dt;
    if (!attract) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.phase = 'over';
        state.overReason = state.score.azure === state.score.crimson
          ? 'Dead level after two minutes'
          : `${state.score.azure > state.score.crimson ? 'AZURE' : 'CRIMSON'} hold on for the win`;
        updateParticles(dt);
        return EVENT_OVER | EVENT_WHISTLE;
      }
    }

    const owner = ballOwner(state);
    if (state.freeBall > 0) state.freeBall -= dt;

    // The controlled Azure player follows the input (or the AI in attract mode).
    const controlled = attract ? null : pickControlled();
    for (const p of state.players) {
      if (p.role === 'gk' && p.team === 'azure' && !attract) {
        // The keeper is always AI, even for the player's team.
      }
      const isControlled = controlled === p;
      if (isControlled) {
        const tx = p.x + (input?.mx ?? 0) * 60;
        const ty = p.y + (input?.my ?? 0) * 60;
        movePlayer(p, tx, ty, input?.sprint ?? false, dt);
        if (owner === p) {
          if (input?.shoot) {
            const aimY = PITCH_CY + (input.my < -0.3 ? -56 : input.my > 0.3 ? 56 : (rng.next() < 0.5 ? -40 : 40));
            events |= shootBall(p, input.shoot, aimY);
          } else if (input?.pass) {
            events |= passBall(p);
          }
        }
      } else {
        const target = aiTarget(p, owner);
        if (owner === p && p.role !== 'gk') events |= aiAct(p, target, dt);
        const tx = target.x;
        const ty = target.y;
        // Keepers dive at a fast ball heading for their goal, after a beat
        // to react — a well-placed shot from close range beats them.
        if (p.role === 'gk') {
          const ball = state.ball;
          const goalX = p.team === 'azure' ? PITCH.left : PITCH.right;
          const incoming = (p.team === 'azure' ? ball.vx < -260 : ball.vx > 260)
            && Math.abs(ball.x - goalX) < KEEPER.danger && ball.z < 30
            && state.timeSinceShot > KEEPER.reaction;
          if (incoming && Math.abs(ball.y - p.y) < 130) {
            // Dive for the intercept point on the goal line, not the ball:
            // the keeper can only reach a shot aimed near where it stands.
            const t = Math.abs((goalX - ball.x) / (ball.vx || 1));
            const iy = clamp(ball.y + ball.vy * t, PITCH_CY - GOAL.halfHeight - 20, PITCH_CY + GOAL.halfHeight + 20);
            movePlayer(p, goalX + TEAMS[p.team].attack * 6, iy, true, dt);
          } else {
            movePlayer(p, tx, ty, target.sprint, dt);
          }
        } else {
          movePlayer(p, tx, ty, target.sprint, dt);
        }
      }
    }

    // Keeper punch: a fast ball at the keeper is parried away from goal.
    for (const p of state.players) {
      if (p.role !== 'gk') continue;
      const b = state.ball;
      const goalX = p.team === 'azure' ? PITCH.left : PITCH.right;
      const dir = TEAMS[p.team].attack;
      const fastIn = (p.team === 'azure' ? b.vx < -240 : b.vx > 240) && Math.abs(b.x - goalX) < 120;
      if (fastIn && dist(p.x, p.y, b.x, b.y) < PLAYER.controlRadius && b.z < 30) {
        b.vx = dir * (300 + rng.next() * 160);
        b.vy = (rng.next() - 0.5) * 420;
        b.vz = 70 + rng.next() * 60;
        state.freeBall = 0.4;
        p.touchCooldown = PLAYER.kickCooldown;
        events |= EVENT_SAVE;
      }
    }

    // Dribbling: the ball sticks to its owner, just ahead of them. A tackle
    // that wins the ball usually pokes it loose instead of trapping it clean,
    // so a dribbler can beat a press and a loose ball stays alive.
    const nowOwner = ballOwner(state);
    if (nowOwner && state.freeBall <= 0) {
      const b = state.ball;
      if (state.lastOwner && state.lastOwner !== nowOwner && state.lastOwner.team !== nowOwner.team && rng.next() < 0.65) {
        const dx = b.x - nowOwner.x;
        const dy = b.y - nowOwner.y;
        const len = Math.hypot(dx, dy) || 1;
        b.vx = (dx / len) * 220 + nowOwner.vx * 0.3;
        b.vy = (dy / len) * 220 + nowOwner.vy * 0.3;
        b.vz = 30;
        state.freeBall = 0.45;
        nowOwner.touchCooldown = PLAYER.kickCooldown;
        state.lastOwner = nowOwner;
        state.keeperHold = 0;
      } else {
        const fx = nowOwner.fx;
        const fy = nowOwner.fy;
        const ahead = PLAYER.radius + BALL.radius + 2;
        const wantX = nowOwner.x + fx * ahead;
        const wantY = nowOwner.y + fy * ahead;
        b.x += (wantX - b.x) * Math.min(1, 18 * dt);
        b.y += (wantY - b.y) * Math.min(1, 18 * dt);
        b.vx = nowOwner.vx * BALL.dribbleSpeed;
        b.vy = nowOwner.vy * BALL.dribbleSpeed;
        state.lastOwner = nowOwner;
        // A keeper who gathers a slow ball plays it out after a beat.
        if (nowOwner.role === 'gk') {
          state.keeperHold += dt;
          if (state.keeperHold > 0.8) {
            state.keeperHold = 0;
            events |= passBall(nowOwner);
          }
        } else {
          state.keeperHold = 0;
        }
      }
    } else {
      state.keeperHold = 0;
    }

    stepBall(dt);

    const scorer = checkGoal();
    if (scorer) {
      state.score[scorer] += 1;
      state.goalScorer = scorer;
      state.phase = 'goal';
      state.goalTimer = MATCH.goalPause;
      state.crowd = 1;
      const gx = scorer === 'azure' ? PITCH.right : PITCH.left;
      spawnGoalBurst(gx, PITCH_CY, TEAMS[scorer].colour);
      events |= EVENT_GOAL;
      return events;
    }

    state.crowd = Math.max(0.25, state.crowd - 0.1 * dt);
    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
      if (pt.age >= pt.life) state.particles.splice(i, 1);
    }
  }

  reset('azure');
  return { state, reset, kickoff, step, pickControlled };
}

export { STEP };
