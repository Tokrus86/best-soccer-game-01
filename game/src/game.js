// Harbor Cup Soccer — game: the match itself. Players, possession, stamina,
// passing and shooting, the clock, goals, the crowd's mood, and the four
// ?shot= presets the screenshots are taken from. Rendering lives in render.js.

import {
  BALL_RADIUS, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER_RADIUS,
  TEAMS, TUNE, clamp, distance, formatClock, makeRng,
} from './config.js';
import { Ball } from './physics.js';
import {
  homeSpot, keeperMove, nearestTeammateTo, opponentMove, pickPassTarget,
  seek, teammateMove,
} from './ai.js';

export const STATES = {
  TITLE: 'title',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

function makePlayer(team, slot, index) {
  const spot = FORMATION[slot];
  return {
    team,
    slot,
    role: spot.role,
    number: team === 'home' ? [1, 4, 5, 9, 11][slot] : [1, 2, 3, 7, 10][slot],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI,
    stamina: TUNE.staminaMax,
    sprinting: false,
    tackleCooldown: 0,
    wobble: Math.random() * Math.PI * 2,
  };
}

export class SoccerGame {
  constructor(sound, input, preset = 'start', seed = 1) {
    this.sound = sound;
    this.input = input;
    this.rng = makeRng(seed);
    this.state = STATES.TITLE;
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.goalTimer = 0;
    this.goalScorer = null;
    this.lastScoringTeam = null;
    this.crowdEnergy = 0.25;
    this.confetti = [];
    this.charge = 0;
    this.charging = false;
    this.aiShootCooldown = 0;
    this.controlSwitchTimer = 0;
    this.controlled = null;
    this.message = '';
    this.messageTimer = 0;
    this.shotFlash = 0;
    this.players = [];
    for (let slot = 0; slot < 5; slot += 1) {
      this.players.push(makePlayer('home', slot, slot));
      this.players.push(makePlayer('away', slot, slot));
    }
    this.ball = new Ball();
    this.resetPositions();
    this.applyPreset(preset);
  }

  // Everyone back to their formation spots; the ball at the centre spot.
  resetPositions() {
    for (const player of this.players) {
      const spot = homeSpot(player, this.ball, TEAMS[player.team].attack);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.facing = TEAMS[player.team].attack === 1 ? 0 : Math.PI;
      player.stamina = TUNE.staminaMax;
      player.tackleCooldown = 0;
    }
    this.ball.resetMidfield();
    this.ball.carrier = null;
    this.controlled = this.players.find((p) => p.team === 'home' && p.role === 'FW');
  }

  // The four screenshot presets: real states of this same game, reached by
  // setting the score, the clock and the players' positions — never by
  // drawing anything the game itself could not show.
  applyPreset(preset) {
    if (preset === 'play') {
      this.state = STATES.PLAY;
      this.score = { home: 1, away: 0 };
      this.clock = 97; // 01:37 gone, an attack building on the right
      this.scatterForPlay();
      this.giveBallToNearestHomeForward();
    } else if (preset === 'goal') {
      this.state = STATES.GOAL;
      this.score = { home: 2, away: 1 };
      this.clock = 64;
      this.goalTimer = 1.4;
      this.crowdEnergy = 1;
      this.goalScorer = this.players.find((p) => p.team === 'home' && p.number === 9);
      // The scorer celebrates where the goal happened, by the right goal.
      if (this.goalScorer) {
        this.goalScorer.x = PITCH.right - 190;
        this.goalScorer.y = (PITCH.top + PITCH.bottom) / 2 + 46;
        this.goalScorer.facing = 0;
      }
      this.ball.x = PITCH.right + GOAL.depth - 6;
      this.ball.y = (PITCH.top + PITCH.bottom) / 2 - 12;
      this.ball.z = 0;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.carrier = null;
      this.spawnConfetti(90);
    } else if (preset === 'end') {
      this.state = STATES.FULLTIME;
      this.score = { home: 3, away: 2 };
      this.clock = 0;
      this.ball.resetMidfield();
      this.ball.carrier = null;
    }
    // 'start' (and anything unknown) keeps the title screen.
  }

  // Scatter the players around their spots with the seeded generator, so the
  // open-play screenshot shows a match in motion rather than a kickoff pose.
  scatterForPlay() {
    const midX = (PITCH.left + PITCH.right) / 2;
    for (const player of this.players) {
      const spot = homeSpot(player, this.ball, TEAMS[player.team].attack);
      const spread = player.role === 'GK' ? 12 : 90;
      player.x = clamp(spot.x + (this.rng() - 0.5) * spread * 2 + (player.team === 'home' ? 60 : -60), PITCH.left + 20, PITCH.right - 20);
      player.y = clamp(spot.y + (this.rng() - 0.5) * spread, PITCH.top + 20, PITCH.bottom - 20);
      player.facing = TEAMS[player.team].attack === 1 ? 0 : Math.PI;
    }
    // The ball starts near the right penalty area, at a Gull forward's feet.
    this.ball.x = midX + 330 + this.rng() * 40;
    this.ball.y = (PITCH.top + PITCH.bottom) / 2 - 40 + this.rng() * 80;
    this.ball.z = 0;
    this.ball.vx = 120;
    this.ball.vy = -40;
    this.ball.carrier = null;
  }

  giveBallToNearestHomeForward() {
    const forward = this.players
      .filter((p) => p.team === 'home' && p.role === 'FW')
      .sort((a, b) => distance(a.x, a.y, this.ball.x, this.ball.y) - distance(b.x, b.y, this.ball.x, this.ball.y))[0];
    if (forward) {
      forward.x = this.ball.x - 22;
      forward.y = this.ball.y + 6;
      this.ball.carrier = forward;
      this.controlled = forward;
    }
  }

  get homeScore() {
    return this.score.home;
  }

  get awayScore() {
    return this.score.away;
  }

  get clockText() {
    return formatClock(this.clock);
  }

  get controlledStamina() {
    return this.controlled ? this.controlled.stamina : TUNE.staminaMax;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.resetPositions();
    this.state = STATES.PLAY;
    this.sound.whistle(1);
    this.showMessage('Kick off — Gulls to start', 2.2);
  }

  showMessage(text, seconds = 2) {
    this.message = text;
    this.messageTimer = seconds;
  }

  spawnConfetti(count) {
    const colors = ['#ffd23f', '#1f8fff', '#ff5a3c', '#ffffff', '#37d67a'];
    for (let i = 0; i < count; i += 1) {
      this.confetti.push({
        x: PITCH.left + this.rng() * (PITCH.right - PITCH.left),
        y: PITCH.top + this.rng() * 120,
        vx: (this.rng() - 0.5) * 60,
        vy: 40 + this.rng() * 90,
        size: 3 + this.rng() * 5,
        color: colors[Math.floor(this.rng() * colors.length)],
        life: 2.4 + this.rng(),
        spin: this.rng() * Math.PI * 2,
      });
    }
  }

  // One frame. dt is seconds, capped by the caller.
  update(dt) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.shotFlash > 0) this.shotFlash -= dt;
    this.crowdEnergy = Math.max(0.18, this.crowdEnergy - dt * 0.05);
    this.updateConfetti(dt);

    if (this.state === STATES.TITLE) {
      this.idleDrift(dt);
      if (this.input.pressed.has('start') || this.input.pressed.has('pass') || this.input.click) {
        this.input.click = null;
        this.startMatch();
      }
      return;
    }

    if (this.state === STATES.GOAL) {
      this.goalTimer -= dt;
      this.idleDrift(dt);
      // The ball settles inside the net it just scored in, slowing down
      // instead of flying through the back of it.
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      this.ball.vx *= Math.pow(0.4, dt);
      this.ball.vy *= Math.pow(0.4, dt);
      if (this.ball.z > 0) this.ball.z = Math.max(0, this.ball.z - 140 * dt);
      const goalCy = (PITCH.top + PITCH.bottom) / 2;
      this.ball.x = clamp(this.ball.x, PITCH.left - GOAL.depth + BALL_RADIUS, PITCH.right + GOAL.depth - BALL_RADIUS);
      this.ball.y = clamp(this.ball.y, goalCy - GOAL.mouth / 2 + BALL_RADIUS, goalCy + GOAL.mouth / 2 - BALL_RADIUS);
      if (this.goalTimer <= 0) this.kickoffAfterGoal();
      return;
    }

    if (this.state === STATES.FULLTIME) {
      this.idleDrift(dt);
      if (this.input.pressed.has('restart') || this.input.click) {
        this.input.click = null;
        this.startMatch();
      }
      return;
    }

    this.updatePlay(dt);
  }

  idleDrift(dt) {
    for (const player of this.players) {
      player.wobble += dt * 2;
    }
  }

  updateConfetti(dt) {
    for (const piece of this.confetti) {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vy += 30 * dt;
      piece.spin += dt * 5;
      piece.life -= dt;
    }
    this.confetti = this.confetti.filter((piece) => piece.life > 0 && piece.y < PITCH.bottom + 90);
  }

  updatePlay(dt) {
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.state = STATES.FULLTIME;
      this.ball.carrier = null;
      this.sound.whistle(3);
      this.showMessage('Full time', 4);
      return;
    }

    if (this.input.pressed.has('mute')) this.sound.toggleMute();
    this.handleClick();
    this.controlSwitchTimer -= dt;
    if (this.controlSwitchTimer <= 0) {
      this.controlSwitchTimer = 0.25;
      this.pickControlled();
    }

    this.moveControlled(dt);
    this.moveAi(dt);
    this.integratePlayers(dt);
    if (this.ball.carrier) this.ball.freeTime = 0;
    else this.ball.freeTime += dt;
    this.updatePossession(dt);
    this.updateShooting(dt);
    this.updateAiShooting(dt);

    // The ball flies free when nobody carries it.
    if (!this.ball.carrier) {
      const result = this.ball.step(dt);
      if (result === 'home' || result === 'away') this.onGoal(result);
      else if (result === 'post') {
        this.crowdEnergy = Math.max(this.crowdEnergy, 0.55);
        this.sound.post();
      }
    }
  }

  // Control goes to the home outfield player nearest the ball.
  pickControlled() {
    const candidates = this.players.filter((p) => p.team === 'home' && p.role !== 'GK');
    let best = this.controlled;
    let bestDist = Infinity;
    for (const player of candidates) {
      const d = distance(player.x, player.y, this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    // Don't yank control mid-dribble unless the ball is loose or has changed feet.
    if (this.ball.carrier && this.ball.carrier.team === 'home' && this.ball.carrier.role !== 'GK') {
      this.controlled = this.ball.carrier;
    } else if (best) {
      this.controlled = best;
    }
  }

  moveControlled(dt) {
    const player = this.controlled;
    if (!player) return;
    const move = this.input.moveVector();
    const wantSprint = this.input.sprint && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
    player.sprinting = wantSprint;
    const tired = player.stamina < TUNE.tiredBelow;
    const base = wantSprint ? TUNE.sprintSpeed : TUNE.walkSpeed;
    const speed = base * (tired ? 0.72 : 1);
    player.vx = move.x * speed;
    player.vy = move.y * speed;
    if (move.x !== 0 || move.y !== 0) player.facing = Math.atan2(move.y, move.x);
    if (wantSprint) player.stamina = Math.max(0, player.stamina - TUNE.staminaSprintDrain * dt);
    else if (move.x === 0 && move.y === 0) player.stamina = Math.min(TUNE.staminaMax, player.stamina + TUNE.staminaIdleRegen * dt);
    else player.stamina = Math.min(TUNE.staminaMax, player.stamina + TUNE.staminaWalkRegen * dt);
  }

  moveAi(dt) {
    const ball = this.ball;
    const byTeam = { home: [], away: [] };
    for (const player of this.players) {
      if (player !== this.controlled) byTeam[player.team].push(player);
    }
    // Rank each side by closeness to the ball: nearest presses, next covers.
    const ranked = {};
    for (const team of ['home', 'away']) {
      ranked[team] = [...byTeam[team]]
        .filter((p) => p.role !== 'GK')
        .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
    }
    for (const player of this.players) {
      if (player === this.controlled) continue;
      player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
      const speed = this.speedFor(player);
      let desired;
      if (ball.carrier === player) {
        // The carrier dribbles at the opponent's goal, weaving a little
        // across the lane instead of running dead straight.
        const team = TEAMS[player.team];
        const goalX = team.attack === 1 ? PITCH.right : PITCH.left;
        const goalCy = (PITCH.top + PITCH.bottom) / 2;
        const lane = goalCy + Math.sin(player.wobble * 0.5) * 42;
        desired = seek(player, goalX, lane, speed);
      } else if (player.role === 'GK') {
        const ownGoalX = TEAMS[player.team].defend === -1 ? PITCH.left : PITCH.right;
        desired = keeperMove(player, ball, ownGoalX, TUNE.keeperSpeed);
      } else if (player.team === 'home') {
        const rank = ranked.home.indexOf(player);
        desired = teammateMove(player, ball, rank === 0, TEAMS.home.attack, speed);
      } else {
        const rank = ranked.away.indexOf(player);
        desired = opponentMove(player, ball, rank === 0, rank === 1, TEAMS.away.attack, speed);
      }
      player.vx = desired.x;
      player.vy = desired.y;
      if (desired.x !== 0 || desired.y !== 0) player.facing = Math.atan2(desired.y, desired.x);
      // AI pressing sprints and tires, like the player does.
      const sprinting = Math.hypot(desired.x, desired.y) > TUNE.walkSpeed + 5;
      player.sprinting = sprinting;
      if (sprinting) player.stamina = Math.max(0, player.stamina - TUNE.staminaSprintDrain * dt * 0.7);
      else player.stamina = Math.min(TUNE.staminaMax, player.stamina + TUNE.staminaWalkRegen * dt);
    }
  }

  speedFor(player) {
    const tired = player.stamina < TUNE.tiredBelow;
    return TUNE.aiSpeed * (tired ? 0.75 : 1);
  }

  integratePlayers(dt) {
    for (const player of this.players) {
      player.x = clamp(player.x + player.vx * dt, PITCH.left + PLAYER_RADIUS, PITCH.right - PLAYER_RADIUS);
      player.y = clamp(player.y + player.vy * dt, PITCH.top + PLAYER_RADIUS, PITCH.bottom - PLAYER_RADIUS);
      player.wobble += dt * 2;
      // Keep bodies apart: a soft push so players never stack on one spot.
      // Goalkeepers are solid: a dribbler cannot shove a keeper out of the
      // goal — the carrier takes the whole push instead.
      for (const other of this.players) {
        if (other === player) continue;
        const dx = player.x - other.x;
        const dy = player.y - other.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_RADIUS * 2 - 2;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          if (other.role === 'GK' && player.role !== 'GK') {
            player.x += (dx / d) * push * 2;
            player.y += (dy / d) * push * 2;
          } else if (player.role === 'GK' && other.role !== 'GK') {
            // The keeper holds: the other player is pushed when its own
            // turn in this loop comes.
          } else {
            player.x += (dx / d) * push;
            player.y += (dy / d) * push;
          }
        }
      }
      player.x = clamp(player.x, PITCH.left + PLAYER_RADIUS, PITCH.right - PLAYER_RADIUS);
      player.y = clamp(player.y, PITCH.top + PLAYER_RADIUS, PITCH.bottom - PLAYER_RADIUS);
    }
  }

  updatePossession() {
    const ball = this.ball;
    if (ball.carrier) {
      const carrier = ball.carrier;
      ball.dribbleWith(carrier);
      // A nearby outfield opponent can win it back with a tackle. Keepers
      // never dive into a carrier — they stop shots with their body instead.
      for (const player of this.players) {
        if (player.team === carrier.team || player.tackleCooldown > 0 || player.role === 'GK') continue;
        if (distance(player.x, player.y, ball.x, ball.y) < TUNE.tackleRadius) {
          player.tackleCooldown = 0.9;
          carrier.tackleCooldown = 0.5;
          ball.carrier = player;
          ball.lastTouch = player.team;
          this.sound.kick(0.4);
          if (player.team === 'home') this.controlled = player;
          this.showMessage(`${TEAMS[player.team].short} win it back`, 1.4);
          break;
        }
      }
      return;
    }
    // A fast free ball meets a body: a teammate of the team that last
    // touched it traps it, an opponent blocks it and the shot is saved.
    // A ball still high in the air flies over bodies — only one low enough
    // to smother can be blocked, so a long lob beats the keeper while a
    // close-range one can still be saved. A body only meets a ball that is
    // travelling toward it: one the ball has already passed is left alone.
    if (ball.speed >= 300 && ball.z < 40) {
      for (const player of this.players) {
        const dx = ball.x - player.x;
        const dy = ball.y - player.y;
        const d = Math.hypot(dx, dy);
        const touch = PLAYER_RADIUS + BALL_RADIUS + 2;
        if (d === 0 || d >= touch) continue;
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot >= 0) continue;
        if (player.team === ball.lastTouch) {
          ball.carrier = player;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          if (player.team === 'home' && player.role !== 'GK') this.controlled = player;
        } else {
          ball.x = player.x + nx * touch;
          ball.y = player.y + ny * touch;
          ball.vx -= 1.55 * dot * nx;
          ball.vy -= 1.55 * dot * ny;
          ball.vx *= 0.55;
          ball.vy *= 0.55;
          this.sound.kick(0.5);
          this.crowdEnergy = Math.max(this.crowdEnergy, 0.5);
        }
        break;
      }
      if (ball.carrier) return;
    }
    // Loose ball: the nearest player inside the control radius takes it.
    if (ball.speed < 300) {
      let best = null;
      let bestDist = Infinity;
      for (const player of this.players) {
        const d = distance(player.x, player.y, ball.x, ball.y);
        if (d < TUNE.controlRadius && d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      if (best) {
        ball.carrier = best;
        ball.lastTouch = best.team;
        if (best.team === 'home' && best.role !== 'GK') this.controlled = best;
      }
    }
  }

  updateShooting(dt) {
    const carrier = this.ball.carrier;
    const isMine = carrier && carrier === this.controlled;
    if (!isMine) {
      this.charge = 0;
      this.charging = false;
      return;
    }
    if (this.input.pressed.has('pass')) this.doPass();
    if (this.input.chargingShot) {
      this.charging = true;
      this.charge = Math.min(1, this.charge + dt / 0.65);
    } else if (this.charging) {
      this.charging = false;
      this.doShoot(this.charge);
      this.charge = 0;
    }
  }

  // The Foxes shoot too: a Fox carrier close to the Gulls' goal, on the
  // attacking side, takes a shot at the goal instead of dribbling forever.
  // The home keeper's body block is what stops these.
  updateAiShooting(dt) {
    this.aiShootCooldown = Math.max(0, this.aiShootCooldown - dt);
    const carrier = this.ball.carrier;
    if (!carrier || carrier.team !== 'away' || this.aiShootCooldown > 0) return;
    const goalX = PITCH.left;
    const goalCy = (PITCH.top + PITCH.bottom) / 2;
    const dist = distance(carrier.x, carrier.y, goalX, goalCy);
    if (dist > 300 || carrier.x > (PITCH.left + PITCH.right) / 2) return;
    if (this.rng() < dt * 0.9) {
      // The Foxes aim inside the mouth but not always on target: a wide
      // shot rattles the wall instead of beating the keeper.
      const aimY = clamp(goalCy + (this.rng() - 0.5) * (GOAL.mouth + 30), goalCy - GOAL.mouth / 2 - 12, goalCy + GOAL.mouth / 2 + 12);
      this.ball.carrier = null;
      this.ball.kick(goalX - this.ball.x, aimY - this.ball.y, 560 + this.rng() * 120, 110 + this.rng() * 90, 'away');
      this.sound.kick(0.8);
      this.shotFlash = 0.12;
      this.goalScorer = carrier;
      this.aiShootCooldown = 2.5;
    }
  }

  doPass() {
    const passer = this.ball.carrier;
    if (!passer) return;
    const mates = this.players.filter((p) => p.team === passer.team && p !== passer);
    const target = pickPassTarget(passer, mates, Math.cos(passer.facing), Math.sin(passer.facing));
    if (!target) return;
    this.ball.carrier = null;
    this.ball.passTo(this.ball.x, this.ball.y, target, passer.team);
    this.sound.pass();
    this.showMessage(`Pass to #${target.number}`, 1);
  }

  doShoot(power) {
    const shooter = this.ball.carrier;
    if (!shooter) return;
    const team = TEAMS[shooter.team];
    const goalX = team.attack === 1 ? PITCH.right : PITCH.left;
    const goalCy = (PITCH.top + PITCH.bottom) / 2;
    const move = this.input.moveVector();
    // A harder-hit shot rises more — and sprays wider, so power costs accuracy.
    const spread = (this.rng() - 0.5) * 24 * (1 + power * 2);
    const aimY = clamp(goalCy + move.y * 55 + spread, goalCy - GOAL.mouth / 2 + 14, goalCy + GOAL.mouth / 2 - 14);
    const speed = TUNE.shotSpeed + TUNE.shotChargeMax * power;
    const lift = TUNE.shotLift * power;
    this.ball.carrier = null;
    // Aim from the ball's own spot, not the shooter's feet: the ball is
    // dribbled a step ahead of the carrier, and aiming from the feet sends
    // a steep shot across the line above the mouth instead of through it.
    this.ball.kick(goalX - this.ball.x, aimY - this.ball.y, speed, lift, shooter.team);
    this.sound.kick(0.6 + 0.4 * power);
    this.shotFlash = 0.12;
    this.goalScorer = shooter;
  }

  // Mouse: click a teammate to pass to them; click open grass in the
  // attacking half to shoot at it; anywhere else, pass toward the click.
  handleClick() {
    const click = this.input.click;
    if (!click) return;
    this.input.click = null;
    const carrier = this.ball.carrier;
    if (!carrier || carrier !== this.controlled) return;
    const mates = this.players.filter((p) => p.team === carrier.team && p !== carrier);
    const mate = nearestTeammateTo(click.x, click.y, mates, carrier);
    if (mate) {
      this.ball.carrier = null;
      this.ball.passTo(this.ball.x, this.ball.y, mate, carrier.team);
      this.sound.pass();
      this.showMessage(`Pass to #${mate.number}`, 1);
      return;
    }
    const team = TEAMS[carrier.team];
    const attackingHalf = team.attack === 1 ? click.x > (PITCH.left + PITCH.right) / 2 : click.x < (PITCH.left + PITCH.right) / 2;
    if (attackingHalf) {
      const goalX = team.attack === 1 ? PITCH.right : PITCH.left;
      const goalCy = (PITCH.top + PITCH.bottom) / 2;
      const aimY = clamp(click.y, goalCy - GOAL.mouth / 2 + 12, goalCy + GOAL.mouth / 2 - 12);
      this.ball.carrier = null;
      this.ball.kick(goalX - this.ball.x, aimY - this.ball.y, TUNE.shotSpeed, TUNE.shotLift * 0.7, carrier.team);
      this.sound.kick(0.9);
      this.shotFlash = 0.12;
      this.goalScorer = carrier;
    } else {
      // A pass into space: pick the teammate nearest the click.
      let best = null;
      let bestDist = Infinity;
      for (const other of mates) {
        const d = distance(other.x, other.y, click.x, click.y);
        if (d < bestDist) {
          bestDist = d;
          best = other;
        }
      }
      if (best) {
        this.ball.carrier = null;
        this.ball.passTo(this.ball.x, this.ball.y, best, carrier.team);
        this.sound.pass();
      }
    }
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    this.lastScoringTeam = scoringTeam;
    this.state = STATES.GOAL;
    this.goalTimer = 3.2;
    this.crowdEnergy = 1;
    this.spawnConfetti(110);
    this.sound.cheer();
    this.sound.whistle(1);
    const scorer = this.goalScorer;
    const name = scorer ? `#${scorer.number} ${TEAMS[scoringTeam].short}` : TEAMS[scoringTeam].short;
    this.showMessage(`GOAL! ${name}`, 3);
  }

  kickoffAfterGoal() {
    // The team that conceded restarts with the ball at the centre spot.
    const restartTeam = this.lastScoringTeam === 'home' ? 'away' : 'home';
    this.resetPositions();
    const taker = this.players.find((p) => p.team === restartTeam && p.role === 'FW');
    if (taker) {
      taker.x = (PITCH.left + PITCH.right) / 2 - 24;
      taker.y = (PITCH.top + PITCH.bottom) / 2;
      this.ball.carrier = taker;
      this.ball.x = taker.x + 22;
      this.ball.y = taker.y;
    }
    this.state = STATES.PLAY;
    this.sound.whistle(1);
  }
}
