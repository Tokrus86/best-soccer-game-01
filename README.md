# Harbor Cup Soccer — best-soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Tokrus86/best-soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Tokrus86/best-soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Harbor Cup Soccer** is an original top-down 5-a-side soccer game that runs entirely
from static files in a desktop browser — no network, no build step, no downloads.

Two harbour sides meet on the green: the **Azure Gulls** in blue against the
**Crimson Foxes** in red-orange. Each team fields a goalkeeper, two defenders and
two forwards. You control the Gull nearest the ball (the game switches control
automatically when possession changes); your teammates and every Fox are driven
by simple AI that chases the loose ball, presses the carrier, holds its shape,
and guards the goal.

What makes a move work:

- **Passing that travels** — pass to a teammate in the direction you are facing,
  or click a teammate to pass straight to them.
- **Shooting that rises** — shots lob over the keeper with a visible arc and
  shadow; hold to charge power, or click a spot in the attacking half to shoot
  at it.
- **Stamina that matters** — sprinting drains stamina and slows you down when
  it runs dry; jogging and standing still bring it back.
- **A crowd that reacts** — the stands bounce and confetti falls when the ball
  crosses the line, and the goal banner celebrates the scorer.
- **A match that ends** — a three-minute clock, a live scoreboard, and a
  full-time screen with the final score and a play-again button.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled Gull |
| Shift (hold) | Sprint (drains stamina) |
| Space or J | Pass to a teammate in the facing direction |
| K or L | Shoot toward the Foxes' goal (hold to charge) |
| Mouse click | Pass to the clicked teammate, or shoot at the clicked spot |
| R or click | Play again after full time |
| M | Mute / unmute sound |

All sound is synthesized with WebAudio — kick thumps, the referee's whistle
and the crowd's cheer — with no audio files at all.

## How to run

```sh
node serve.ts
```

Then open <http://localhost:8080> in desktop Chrome and play. The game is
plain static files under `game/`; any static HTTP server works.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code: the title screen, open play, a goal celebration, and the full-time
screen.

---

*This entry was built for [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600).*
