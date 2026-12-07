// Harbor Cup Soccer — AI: how the nine players you do not control behave.
// Teammates hold their shape and offer for a pass; opponents press the ball
// carrier and mark space; keepers guard their line and rush a close shot.
// Each function returns a desired movement vector for one player.

import { FORMATION, GOAL, PITCH, TUNE, clamp, distance } from './config.js';

// Where a player stands when play is settled: their formation spot, slid
// toward the ball so the team stays compact around the action.
export function homeSpot(player, ball, teamAttack) {
  const spot = FORMATION[player.slot];
  const u = spot.u;
  const v = spot.v;
  // u runs from the team's own goal line toward the opponent's goal.
  const xHome = teamAttack === 1
    ? PITCH.left + u * (PITCH.right - PITCH.left)
    : PITCH.right - u * (PITCH.right - PITCH.left);
  const yHome = PITCH.top + v * (PITCH.bottom - PITCH.top);
  const ballPull = TUNE.aiSupportShift;
  const x = xHome + (ball.x - xHome) * ballPull * (player.role === 'GK' ? 0.25 : 1);
  const y = yHome + (ball.y - yHome) * ballPull * (player.role === 'GK' ? 0.45 : 1);
  return { x, y };
}

// Steer toward a point, capped at the given speed, as a velocity vector.
export function seek(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0 };
  return { x: (dx / d) * speed, y: (dy / d) * speed };
}

// The keeper: stand on the line between the ball and the centre of the goal,
// step out for a loose ball nearby, and chase a fast shot that is already
// flying at the goal. A keeper never dives into a dribbling carrier — the
// body block in game.js is how a keeper stops a shot.
export function keeperMove(player, ball, ownGoalX, speed) {
  const goalCy = (PITCH.top + PITCH.bottom) / 2;
  // A flying shot: the keeper is committed to the angle they held when the
  // ball was kicked, and holds their ground instead of tracking the ball —
  // tracking a shot in flight let the keeper cover every corner.
  if (!ball.carrier && ball.speed > 250) return { x: 0, y: 0 };
  const lineX = ownGoalX + (ownGoalX < (PITCH.left + PITCH.right) / 2
    ? (PITCH.right - PITCH.left) * TUNE.keeperLine
    : -(PITCH.right - PITCH.left) * TUNE.keeperLine);
  // Track the ball's height, but stay near the line. The keeper shades
  // toward the ball's height in proportion to how far out the ball is: a
  // ball far away pulls the keeper across, while one already on the goal
  // line leaves the keeper near the centre to cover the far corner.
  // Shading hard at close range let the keeper stand on every shot's path.
  const distToGoal = Math.abs(ball.x - ownGoalX);
  const shade = distToGoal / (distToGoal + 320);
  const targetY = clamp(goalCy + (ball.y - goalCy) * shade, goalCy - GOAL.mouth / 2 + 8, goalCy + GOAL.mouth / 2 - 8);
  const ballClose = !ball.carrier && distance(ball.x, ball.y, ownGoalX, goalCy) < TUNE.keeperRushRadius;
  const ballLoose = ball.speed < 60 && distance(ball.x, ball.y, player.x, player.y) < 150;
  // No chase of a flying shot: the keeper commits to the angle before the
  // kick and holds it. A shot at the keeper is saved; a shot placed away
  // from the keeper's shade — across the goal, or to the far corner — beats
  // them. Chasing the ball mid-flight let the keeper cover every corner.
  if (ballClose || ballLoose) {
    return seek(player, ball.x, ball.y, speed * 1.18);
  }
  return seek(player, lineX, targetY, speed);
}

// An outfield teammate without the ball: the closest one chases a loose ball
// or presses an enemy carrier, the rest hold their spots and drift into
// space for a pass.
export function teammateMove(player, ball, isClosestToBall, teamAttack, speed) {
  if (isClosestToBall && ball.carrier && ball.carrier.team !== player.team) {
    const leadX = ball.carrier.x + ball.carrier.vx * 0.18;
    const leadY = ball.carrier.y + ball.carrier.vy * 0.18;
    return seek(player, leadX, leadY, speed * 1.06);
  }
  if (isClosestToBall && ball.speed < 260 && !ball.carrier) {
    return seek(player, ball.x, ball.y, speed);
  }
  const spot = homeSpot(player, ball, teamAttack);
  // Forwards push a little higher when their team has the ball.
  const push = ball.carrier && ball.carrier.team === player.team ? 40 : 0;
  return seek(player, spot.x + push * teamAttack, spot.y, speed * 0.92);
}

// An opponent: the nearest presses the carrier (or chases a loose ball),
// the next one cuts the passing lane, the rest hold their shape.
export function opponentMove(player, ball, isClosestToBall, isSecondClosest, teamAttack, speed) {
  if (isClosestToBall) {
    if (ball.carrier && ball.carrier.team !== player.team) {
      // Press the carrier, aiming slightly ahead of them to cut the dribble.
      const leadX = ball.carrier.x + ball.carrier.vx * 0.18;
      const leadY = ball.carrier.y + ball.carrier.vy * 0.18;
      return seek(player, leadX, leadY, speed * 1.06);
    }
    return seek(player, ball.x, ball.y, speed);
  }
  if (isSecondClosest && ball.carrier && ball.carrier.team !== player.team) {
    // Sit between the carrier and the goal: cut the lane, don't dive in.
    const goalX = teamAttack === 1 ? PITCH.right : PITCH.left;
    const goalCy = (PITCH.top + PITCH.bottom) / 2;
    const midX = (ball.carrier.x + goalX) / 2;
    const midY = (ball.carrier.y + goalCy) / 2;
    return seek(player, midX, midY, speed * 0.9);
  }
  const spot = homeSpot(player, ball, teamAttack);
  return seek(player, spot.x, spot.y, speed * 0.9);
}

// Pick the best teammate to pass to in a facing direction: prefer a player
// ahead of the passer, open, and not too close. Returns null if nobody fits.
export function pickPassTarget(passer, teammates, facingX, facingY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const ahead = (dx * facingX + dy * facingY) / dist; // 1 = straight ahead
    if (ahead < -0.25) continue;
    const openness = 1; // refined by the caller if marking data exists
    const score = ahead * 2 + openness - dist / 600;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// The teammate nearest a clicked point (for click-to-pass).
export function nearestTeammateTo(x, y, teammates, exclude) {
  let best = null;
  let bestDist = Infinity;
  for (const mate of teammates) {
    if (mate === exclude) continue;
    const d = distance(x, y, mate.x, mate.y);
    if (d < bestDist) {
      bestDist = d;
      best = mate;
    }
  }
  return bestDist < 90 ? best : null;
}
