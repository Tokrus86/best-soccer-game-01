// Harbor Cup Soccer — render: everything the player sees, drawn on one
// 1280x720 canvas. The pitch, the crowd, the players, the ball, the
// scoreboard and the overlays are all drawn from the game's own state.

import {
  BALL_RADIUS, GOAL, PITCH, PLAYER_RADIUS, TEAMS, TUNE, VIEW_H, VIEW_W,
  clamp, formatClock,
} from './config.js';
import { STATES } from './game.js';

const CROWD_COLORS = ['#f2c14e', '#e26d5a', '#7fb069', '#5b8def', '#e8e8e8', '#c084fc', '#f28482'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.crowd = this.buildCrowd();
  }

  // The crowd is a fixed set of seats around the pitch; only their bobbing
  // changes, driven by the game's crowd energy.
  buildCrowd() {
    const seats = [];
    let i = 0;
    const rows = 3;
    const gap = 26;
    for (let row = 0; row < rows; row += 1) {
      const yTop = 26 + row * 22;
      const yBottom = VIEW_H - 30 - row * 22;
      for (let x = 60; x <= VIEW_W - 60; x += gap) {
        seats.push({ x, y: yTop, color: CROWD_COLORS[i % CROWD_COLORS.length], phase: (i * 0.7) % (Math.PI * 2), top: true });
        seats.push({ x, y: yBottom, color: CROWD_COLORS[(i + 3) % CROWD_COLORS.length], phase: (i * 1.1) % (Math.PI * 2), top: false });
        i += 1;
      }
    }
    for (let row = 0; row < rows; row += 1) {
      const xLeft = 22 + row * 20;
      const xRight = VIEW_W - 22 - row * 20;
      for (let y = 120; y <= 600; y += gap) {
        seats.push({ x: xLeft, y, color: CROWD_COLORS[i % CROWD_COLORS.length], phase: (i * 0.9) % (Math.PI * 2), top: false });
        seats.push({ x: xRight, y, color: CROWD_COLORS[(i + 2) % CROWD_COLORS.length], phase: (i * 1.3) % (Math.PI * 2), top: false });
        i += 1;
      }
    }
    return seats;
  }

  draw(game, dt) {
    this.time += dt;
    const ctx = this.ctx;
    this.drawStands(game, ctx);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(game, ctx);
    this.drawBall(game, ctx);
    this.drawConfetti(game, ctx);
    this.drawScoreboard(game, ctx);
    this.drawHud(game, ctx);
    if (game.state === STATES.TITLE) this.drawTitle(game, ctx);
    if (game.state === STATES.GOAL) this.drawGoalBanner(game, ctx);
    if (game.state === STATES.FULLTIME) this.drawFullTime(game, ctx);
    if (game.shotFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(game.shotFlash / 0.12) * 0.25})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  drawStands(game, ctx) {
    ctx.fillStyle = '#17233a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const energy = game.crowdEnergy;
    for (const seat of this.crowd) {
      const bob = Math.sin(this.time * (3 + energy * 7) + seat.phase) * (1 + energy * 5);
      ctx.fillStyle = seat.color;
      ctx.globalAlpha = 0.75 + energy * 0.25;
      ctx.beginPath();
      ctx.arc(seat.x, seat.y + bob * 0.4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPitch(ctx) {
    // Mown stripes.
    const stripes = 10;
    const stripeW = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359235';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    const midX = (PITCH.left + PITCH.right) / 2;
    const midY = (PITCH.top + PITCH.bottom) / 2;
    ctx.beginPath();
    ctx.moveTo(midX, PITCH.top);
    ctx.lineTo(midX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, midY, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(midX, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [-1, 1]) {
      const boxW = 150;
      const boxH = 250;
      const x0 = side === -1 ? PITCH.left : PITCH.right - boxW;
      ctx.strokeRect(x0, midY - boxH / 2, boxW, boxH);
      const sixW = 62;
      const sixH = 150;
      const sx0 = side === -1 ? PITCH.left : PITCH.right - sixW;
      ctx.strokeRect(sx0, midY - sixH / 2, sixW, sixH);
      // Penalty spot and arc.
      const spotX = side === -1 ? PITCH.left + 108 : PITCH.right - 108;
      ctx.beginPath();
      ctx.arc(spotX, midY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(spotX, midY, 58, side === -1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === -1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, start] of [
      [PITCH.left, PITCH.top, 0],
      [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI],
      [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx) {
    const midY = (PITCH.top + PITCH.bottom) / 2;
    for (const side of [-1, 1]) {
      const lineX = side === -1 ? PITCH.left : PITCH.right;
      const outerX = side === -1 ? lineX - GOAL.depth : lineX + GOAL.depth;
      // Net: pale mesh inside the goal frame.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(lineX, outerX), midY - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const y = midY - GOAL.mouth / 2 + (GOAL.mouth / 4) * i;
        ctx.beginPath();
        ctx.moveTo(Math.min(lineX, outerX), y);
        ctx.lineTo(Math.max(lineX, outerX), y);
        ctx.stroke();
      }
      for (let i = 1; i < 3; i += 1) {
        const x = Math.min(lineX, outerX) + (GOAL.depth / 3) * i;
        ctx.beginPath();
        ctx.moveTo(x, midY - GOAL.mouth / 2);
        ctx.lineTo(x, midY + GOAL.mouth / 2);
        ctx.stroke();
      }
      // Posts and crossbar: thick white frame.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(outerX, midY - GOAL.mouth / 2);
      ctx.lineTo(lineX, midY - GOAL.mouth / 2);
      ctx.lineTo(lineX, midY + GOAL.mouth / 2);
      ctx.lineTo(outerX, midY + GOAL.mouth / 2);
      ctx.stroke();
    }
  }

  drawPlayers(game, ctx) {
    for (const player of game.players) {
      const team = TEAMS[player.team];
      const isControlled = player === game.controlled && game.state === STATES.PLAY;
      const bob = Math.sin(player.wobble) * (player.sprinting ? 1.5 : 0.7);
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(player.x + 2, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Control ring and arrow above the player you drive.
      if (isControlled) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 20 + bob);
        ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 30 + bob);
        ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 30 + bob);
        ctx.closePath();
        ctx.fill();
      }
      // Shirt.
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(player.x, player.y + bob * 0.3, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER_RADIUS + 4), player.y + Math.sin(player.facing) * (PLAYER_RADIUS + 4));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);
      // Keeper's gloves: a pale dot pair, so the keeper reads at a glance.
      if (player.role === 'GK') {
        ctx.fillStyle = team.trim;
        ctx.beginPath();
        ctx.arc(player.x - 5, player.y - PLAYER_RADIUS + 2, 2.5, 0, Math.PI * 2);
        ctx.arc(player.x + 5, player.y - PLAYER_RADIUS + 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBall(game, ctx) {
    const ball = game.ball;
    const heightScale = clamp(1 - ball.z / 260, 0.45, 1);
    // Shadow stays on the grass and shrinks as the ball rises.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 1, BALL_RADIUS * heightScale, 3.5 * heightScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const drawY = ball.y - ball.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Pentagon patches, rotating with the ball's spin.
    ctx.fillStyle = '#222222';
    const spin = ball.spin + ball.x * 0.02;
    for (let i = 0; i < 3; i += 1) {
      const angle = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(angle) * 4.5, drawY + Math.sin(angle) * 4.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawConfetti(game, ctx) {
    for (const piece of game.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.spin);
      ctx.globalAlpha = clamp(piece.life / 1.2, 0, 1);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawScoreboard(game, ctx) {
    const w = 420;
    const h = 62;
    const x = (VIEW_W - w) / 2;
    const y = 8;
    ctx.fillStyle = 'rgba(10,16,30,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Team names.
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillText('GULLS', x + 78, y + 22);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('FOXES', x + w - 78, y + 22);
    // Score, big and white.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${game.score.home} — ${game.score.away}`, x + w / 2, y + 23);
    // The clock, under the score.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(game.state === STATES.FULLTIME ? 'FULL TIME' : formatClock(game.clock), x + w / 2, y + h - 11);
  }

  drawHud(game, ctx) {
    // Stamina bar for the controlled player, bottom left.
    if (game.state === STATES.PLAY && game.controlled) {
      const w = 190;
      const h = 12;
      const x = 24;
      const y = VIEW_H - 44;
      ctx.fillStyle = 'rgba(10,16,30,0.8)';
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 22, w + 16, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`STAMINA  #${game.controlled.number}`, x, y - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(x, y + 2, w, h, 6);
      ctx.fill();
      const stamina = game.controlledStamina / TUNE.staminaMax;
      ctx.fillStyle = stamina < 0.22 ? '#ff5a3c' : stamina < 0.55 ? '#ffd23f' : '#37d67a';
      ctx.beginPath();
      ctx.roundRect(x, y + 2, Math.max(6, w * stamina), h, 6);
      ctx.fill();
      if (game.charging) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText('SHOT POWER', x, y + 30);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.roundRect(x, y + 40, w, h, 6);
        ctx.fill();
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath();
        ctx.roundRect(x, y + 40, Math.max(6, w * game.charge), h, 6);
        ctx.fill();
      }
    }
    // Controls hint, bottom right.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move · Shift sprint · Space pass · K shoot · Click pass / shoot · M mute', VIEW_W - 24, VIEW_H - 22);
    // Transient message banner, under the scoreboard.
    if (game.messageTimer > 0 && game.message) {
      ctx.globalAlpha = clamp(game.messageTimer, 0, 1);
      ctx.fillStyle = 'rgba(10,16,30,0.85)';
      const textW = ctx.measureText(game.message).width + 36;
      ctx.beginPath();
      ctx.roundRect((VIEW_W - textW) / 2, 82, textW, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(game.message, VIEW_W / 2, 98);
      ctx.globalAlpha = 1;
    }
  }

  drawTitle(game, ctx) {
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('HARBOR CUP', VIEW_W / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('S O C C E R', VIEW_W / 2, 244);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillText('Azure Gulls', VIEW_W / 2 - 150, 300);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('vs', VIEW_W / 2, 300);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('Crimson Foxes', VIEW_W / 2 + 150, 300);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Five-a-side · three-minute match · first to the final whistle wins', VIEW_W / 2, 352);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const pulse = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 420);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD / arrows to move · Shift to sprint · Space to pass · K to shoot · Click to pass or shoot', VIEW_W / 2, 470);
  }

  drawGoalBanner(game, ctx) {
    ctx.fillStyle = 'rgba(8,12,24,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const scale = 1 + Math.sin(Math.min(1, (3.2 - game.goalTimer) * 3)) * 0.06;
    ctx.save();
    ctx.translate(VIEW_W / 2, 300);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, 0);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    const scorer = game.goalScorer ? `#${game.goalScorer.number} ${TEAMS[game.lastScoringTeam ?? 'home'].short}` : '';
    ctx.fillText(`${scorer}  ·  ${game.score.home} — ${game.score.away}`, VIEW_W / 2, 380);
  }

  drawFullTime(game, ctx) {
    ctx.fillStyle = 'rgba(8,12,24,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 210);
    const winner = game.score.home > game.score.away ? 'Azure Gulls win the Harbor Cup!'
      : game.score.home < game.score.away ? 'Crimson Foxes win the Harbor Cup!'
      : 'Honours even — a Harbor Cup draw!';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(winner, VIEW_W / 2, 280);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(`${game.score.home} — ${game.score.away}`, VIEW_W / 2, 360);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('Gulls   ·   Foxes', VIEW_W / 2, 420);
    const pulse = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R or click to play again', VIEW_W / 2, 480);
    ctx.globalAlpha = 1;
  }
}
