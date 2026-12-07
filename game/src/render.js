// Everything the eye sees: the pitch, the teams, the ball, the scoreboard and
// the screens. It only paints the world's state; it never changes it.
import { BALL, FIELD, FONT, GOAL, MATCH, PALETTE, PITCH, PITCH_CX, PITCH_CY, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Crowd dots in the stands, fixed for the life of the page. */
function crowdDots() {
  const dots = [];
  let s = 1234567;
  const rnd = () => {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
  const colours = ['#e8e4d8', '#d8c9a8', '#a8c8d8', '#d8a8a8', '#c8d8a8', '#e8b8d0', '#b8b8e0'];
  for (let i = 0; i < 520; i += 1) {
    const edge = Math.floor(rnd() * 4);
    let x;
    let y;
    if (edge === 0) {
      x = 20 + rnd() * (FIELD.width - 40);
      y = 14 + rnd() * 52;
    } else if (edge === 1) {
      x = 20 + rnd() * (FIELD.width - 40);
      y = FIELD.height - 66 + rnd() * 52;
    } else if (edge === 2) {
      x = 14 + rnd() * 52;
      y = 80 + rnd() * (FIELD.height - 160);
    } else {
      x = FIELD.width - 66 + rnd() * 52;
      y = 80 + rnd() * (FIELD.height - 160);
    }
    // Keep the dots out of the pitch and the scoreboard.
    if (x > PITCH.left - 14 && x < PITCH.right + 14 && y > PITCH.top - 14 && y < PITCH.bottom + 14) continue;
    if (y < 96 && x > FIELD.width / 2 - 320 && x < FIELD.width / 2 + 320) continue;
    dots.push({ x, y, colour: colours[Math.floor(rnd() * colours.length)], r: 2 + rnd() * 2.2 });
  }
  return dots;
}

const CROWD = crowdDots();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawStands(state) {
    ctx.fillStyle = PALETTE.stands;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const excitement = state.crowd;
    for (const dot of CROWD) {
      const jump = excitement > 0.6 ? Math.sin((state.elapsed * 9 + dot.x * 0.7)) * 3 * excitement : 0;
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.55 + excitement * 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + jump, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch() {
    // Mowing stripes.
    const stripeW = (PITCH.right - PITCH.left) / 10;
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.top);
    ctx.lineTo(PITCH_CX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, spots, corner arcs.
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      const x0 = side === -1 ? PITCH.left : PITCH.right;
      const bx = side === -1 ? PITCH.left : PITCH.right - 150;
      ctx.strokeRect(bx, PITCH_CY - 132, 150, 264);
      const sx = side === -1 ? PITCH.left : PITCH.right - 56;
      ctx.strokeRect(sx, PITCH_CY - 76, 56, 152);
      ctx.beginPath();
      ctx.arc(side === -1 ? PITCH.left + 104 : PITCH.right - 104, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Penalty arc.
      ctx.beginPath();
      ctx.arc(side === -1 ? PITCH.left + 104 : PITCH.right - 104, PITCH_CY, 62,
        side === -1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2,
        side === -1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
    }
    for (const [cx, cy, a0, a1] of [
      [PITCH.left, PITCH.top, 0, Math.PI / 2], [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
      [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5], [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [-1, 1]) {
      const gx = side === -1 ? PITCH.left : PITCH.right;
      const x0 = side === -1 ? gx - GOAL.depth : gx;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x0, PITCH_CY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const x = x0 + (GOAL.depth / 4) * i;
        ctx.beginPath();
        ctx.moveTo(x, PITCH_CY - GOAL.halfHeight);
        ctx.lineTo(x, PITCH_CY + GOAL.halfHeight);
        ctx.stroke();
      }
      for (let i = 1; i < 8; i += 1) {
        const y = PITCH_CY - GOAL.halfHeight + (GOAL.halfHeight * 2 / 8) * i;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + GOAL.depth, y);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = PALETTE.post;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, PITCH_CY - GOAL.halfHeight);
      ctx.lineTo(gx, PITCH_CY + GOAL.halfHeight);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, PITCH_CY - GOAL.halfHeight);
      ctx.lineTo(gx, PITCH_CY - GOAL.halfHeight);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, PITCH_CY + GOAL.halfHeight);
      ctx.lineTo(gx, PITCH_CY + GOAL.halfHeight);
      ctx.stroke();
    }
  }

  function drawPlayers(state) {
    // Keepers first (behind), then outfield, so the controlled ring stays visible.
    const ordered = [...state.players].sort((a, b) => (a.role === 'gk' ? -1 : 0) - (b.role === 'gk' ? -1 : 0));
    for (const p of ordered) {
      const team = TEAMS[p.team];
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 5, PLAYER.radius, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring.
      if (p.controlled) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - PLAYER.radius - 14);
        ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 24);
        ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 24);
        ctx.closePath();
        ctx.fill();
      }
      // Shirt.
      ctx.fillStyle = p.role === 'gk' ? team.dark : team.colour;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.fx * (PLAYER.radius + 4), p.y + p.fy * (PLAYER.radius + 4));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);
    }
  }

  function drawBall(state) {
    const b = state.ball;
    const lift = b.z * 0.55;
    // Shadow stays on the grass, shrinking as the ball rises.
    const shScale = Math.max(0.45, 1 - b.z / 260);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 4, BALL.radius * shScale, BALL.radius * 0.55 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - lift;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1c2430';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pentagon dots, spinning with travel.
    const spin = state.elapsed * 2 + b.x * 0.02;
    ctx.fillStyle = '#1c2430';
    for (let i = 0; i < 5; i += 1) {
      const a = spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 4.6, by + Math.sin(a) * 4.6, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(b.x, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
      ctx.fillStyle = pt.colour;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const cx = FIELD.width / 2;
    const w = 460;
    const h = 64;
    const x = cx - w / 2;
    const y = 12;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS.azure.light;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('AZURE', x + 78, y + 24);
    ctx.fillStyle = TEAMS.crimson.light;
    ctx.fillText('CRIMSON', x + w - 78, y + 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.score.azure}  –  ${state.score.crimson}`, cx, y + 24);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(`${fmtClock(state.timeLeft)}  ·  FIRST TO ${MATCH.winGoals}`, cx, y + 50);
  }

  function drawStamina(state, ui) {
    const p = state.controlled;
    if (!p || state.phase !== 'play') return;
    const x = 24;
    const y = FIELD.height - 58;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, 220, 40, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${p.num}  STAMINA`, x + 12, y + 12);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x + 12, y + 24, 196, 8, 4);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#7ddc8a' : '#f2c94c';
    roundRect(ctx, x + 12, y + 24, 196 * (p.stamina / 100), 8, 4);
    ctx.fill();
    if (ui.charge > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText('SHOT POWER', x + 12, y - 16);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, x + 12, y - 8, 196, 8, 4);
      ctx.fill();
      ctx.fillStyle = ui.charge > 0.75 ? '#ff6b5e' : PALETTE.gold;
      roundRect(ctx, x + 12, y - 8, 196 * ui.charge, 8, 4);
      ctx.fill();
    }
  }

  function drawHint(state) {
    if (state.phase !== 'play') return;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move · SHIFT sprint · SPACE hold to shoot · X pass · P pause · R restart', FIELD.width - 24, FIELD.height - 18);
  }

  function banner(title, sub, colour) {
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2 - 40;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, cx - 330, cy - 64, 660, 128, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, cx - 330, cy - 64, 660, 128, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText(title, cx, cy - 16);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText(sub, cx, cy + 34);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8,12,20,0.42)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const cx = FIELD.width / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('★  5-A-SIDE  ·  FIRST TO 3 OR 2:00  ★', cx, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('GOLDEN BOOT CUP', cx, 252);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('You are AZURE (blue). Beat CRIMSON (red) before the clock runs out.', cx, 316);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('WASD / arrows — move      SHIFT — sprint      SPACE (hold) — shoot', cx, 392);
    ctx.fillText('X — pass      P — pause      R — restart      M — mute', cx, 424);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('Press SPACE or click to kick off', cx, 492);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 16px ${FONT}`;
      ctx.fillText(`Best result: ${best}`, cx, 540);
    }
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(8,12,20,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const cx = FIELD.width / 2;
    const won = state.score.azure > state.score.crimson;
    const drawn = state.score.azure === state.score.crimson;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('FULL TIME', cx, 196);
    ctx.fillStyle = drawn ? PALETTE.text : won ? TEAMS.azure.light : TEAMS.crimson.light;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(drawn ? 'IT\'S A DRAW' : won ? 'AZURE WIN!' : 'CRIMSON WIN', cx, 268);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(`AZURE ${state.score.azure}  –  ${state.score.crimson} CRIMSON`, cx, 344);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText(state.overReason, cx, 396);
    ctx.fillText(`Shots: Azure ${state.shots.azure} · Crimson ${state.shots.crimson}`, cx, 430);
    if (best) {
      ctx.fillText(`Best result: ${best}`, cx, 462);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('Press R or SPACE to play again', cx, 524);
  }

  function draw(state, screen, best, ui = {}) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawStands(state);
    drawPitch();
    drawGoals();
    drawPlayers(state);
    drawBall(state);
    drawParticles(state);
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_GOAL) {
      const scorer = state.goalScorer;
      banner('GOAL!', `${TEAMS[scorer].name} score — ${state.score.azure} : ${state.score.crimson}`, TEAMS[scorer].light);
    } else if (screen === SCREEN_PAUSED) banner('PAUSED', 'Press P or SPACE to resume', PALETTE.text);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    if (screen === SCREEN_PLAY) {
      drawStamina(state, ui);
      drawHint(state);
    }
    if (ui.muted) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔇 muted', 24, 28);
    }
  }

  return { draw, fit };
}
