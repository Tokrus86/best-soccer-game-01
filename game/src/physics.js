// Harbor Cup Soccer — physics: the ball's flight, bounces, posts, goals,
// and the kicks that set it moving. Players move in game.js; this file only
// knows the ball, the pitch walls and the two goal mouths.

import { BALL_RADIUS, GOAL, PITCH, TUNE, clamp } from './config.js';

export class Ball {
  constructor() {
    this.resetMidfield();
    this.freeTime = 0; // seconds since the ball last had a carrier
  }

  resetMidfield() {
    this.x = (PITCH.left + PITCH.right) / 2;
    this.y = (PITCH.top + PITCH.bottom) / 2;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the grass, in pixels
    this.vz = 0;
    this.lastTouch = null; // the team that last kicked it
    this.spin = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get moving() {
    return this.speed > TUNE.ballStop || Math.abs(this.vz) > 12;
  }

  // A ground kick: speed along (dx, dy) and an optional lift that arcs the ball.
  kick(dx, dy, speed, lift = 0, team = null) {
    const length = Math.hypot(dx, dy) || 1;
    this.vx = (dx / length) * speed;
    this.vy = (dy / length) * speed;
    this.vz = lift;
    if (team) this.lastTouch = team;
    this.spin = (Math.random() - 0.5) * 6;
  }

  // A pass that leads the receiver: aim at where they will be, not where they are.
  passTo(fromX, fromY, target, team) {
    const leadX = target.x + target.vx * TUNE.passLead;
    const leadY = target.y + target.vy * TUNE.passLead;
    const dist = Math.hypot(leadX - fromX, leadY - fromY);
    const speed = Math.min(TUNE.passSpeed + dist * 0.35, 620);
    this.kick(leadX - fromX, leadY - fromY, speed, 0, team);
  }

  // One simulation step. Returns 'home' or 'away' when the ball crosses a
  // goal line inside the mouth, 'post' when it rattles a post, else null.
  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0) {
      this.vz -= 520 * dt; // gravity pulls a lobbed ball back down
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        this.vx *= 0.82; // landing scrubs speed off the ball
        this.vy *= 0.82;
      }
    }
    const drag = Math.pow(TUNE.ballFriction, dt);
    this.vx *= drag;
    this.vy *= drag;
    if (this.speed < TUNE.ballStop) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin *= Math.pow(0.4, dt);

    const goalTop = (PITCH.top + PITCH.bottom) / 2 - GOAL.mouth / 2;
    const goalBottom = (PITCH.top + PITCH.bottom) / 2 + GOAL.mouth / 2;
    const inMouth = this.y > goalTop + BALL_RADIUS && this.y < goalBottom - BALL_RADIUS;

    // Goal lines: the ball crossing the line inside the mouth is a goal,
    // judged at the line itself — a shot from a steep angle crosses the
    // line on target and must not be judged 26 pixels later, past the net,
    // where its path has already drifted out of the mouth.
    if (this.x <= PITCH.left && inMouth) return 'away'; // crossed the left line: Foxes attacked it
    if (this.x >= PITCH.right && inMouth) return 'home';

    // Side walls and the goal-line wall outside the mouth.
    if (this.x < PITCH.left + BALL_RADIUS) {
      if (!inMouth) {
        this.x = PITCH.left + BALL_RADIUS;
        this.vx = Math.abs(this.vx) * 0.55;
        return 'post';
      }
    }
    if (this.x > PITCH.right - BALL_RADIUS) {
      if (!inMouth) {
        this.x = PITCH.right - BALL_RADIUS;
        this.vx = -Math.abs(this.vx) * 0.55;
        return 'post';
      }
    }
    if (this.y < PITCH.top + BALL_RADIUS) {
      this.y = PITCH.top + BALL_RADIUS;
      this.vy = Math.abs(this.vy) * 0.55;
    }
    if (this.y > PITCH.bottom - BALL_RADIUS) {
      this.y = PITCH.bottom - BALL_RADIUS;
      this.vy = -Math.abs(this.vy) * 0.55;
    }

    // The posts: two small circles at each mouth's corners.
    for (const postX of [PITCH.left, PITCH.right]) {
      for (const postY of [goalTop, goalBottom]) {
        const dx = this.x - postX;
        const dy = this.y - postY;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < BALL_RADIUS + 4) {
          const nx = dx / d;
          const ny = dy / d;
          this.x = postX + nx * (BALL_RADIUS + 4);
          this.y = postY + ny * (BALL_RADIUS + 4);
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= 1.7 * dot * nx;
            this.vy -= 1.7 * dot * ny;
          }
          return 'post';
        }
      }
    }
    return null;
  }

  // Keep the ball glued to a dribbling carrier's feet.
  dribbleWith(player) {
    const angle = Math.atan2(player.vy, player.vx);
    const moving = Math.hypot(player.vx, player.vy) > 12;
    const ahead = moving ? 20 : 16;
    const ax = moving ? Math.cos(angle) : Math.cos(player.facing);
    const ay = moving ? Math.sin(angle) : Math.sin(player.facing);
    this.x = clamp(player.x + ax * ahead, PITCH.left + BALL_RADIUS, PITCH.right - BALL_RADIUS);
    this.y = clamp(player.y + ay * ahead, PITCH.top + BALL_RADIUS, PITCH.bottom - BALL_RADIUS);
    this.z = 0;
    this.vx = player.vx * TUNE.dribbleGrip;
    this.vy = player.vy * TUNE.dribbleGrip;
  }
}
