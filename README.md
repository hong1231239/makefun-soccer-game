# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/hong1231239/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/hong1231239/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Golden Boot Cup** — a complete 5-a-side soccer game that plays offline in a desktop browser from static files. You are Azure (blue) against Crimson (red): dribble, pass, charge a shot, sprint on stamina, beat the keeper, and win before the clock runs out. A match lasts 2 minutes or ends at the first team to 3 goals.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server — the game loads nothing over the network.

## Controls

- **WASD / arrow keys** — move (you control the Azure outfield player nearest the ball)
- **SHIFT** — sprint (drains stamina, refills when you ease off)
- **SPACE (hold)** — charge a shot, release to shoot (the ball rises with power)
- **X** — pass to the teammate with the most room
- **P** — pause · **R** — restart · **M** — mute

## The game

- 5v5 including goalkeepers who shuffle the line, dive at close shots and parry fast balls
- Teammates spread into formation and make runs; opponents press the ball carrier and track back
- Tackles poke the ball loose instead of trapping it clean, so a dribble can beat a press
- Scoreboard and match clock always visible; goal celebration with crowd reaction; full-time result with shots count and a restart
- Synthesised sounds (kick, pass, save, whistle, goal cheer) — no audio files
- `?seed=N` fixes the match; `?shot=start|play|goal|end` stages a screenshot scene

## Files

- `game/` — the playable game (index.html + ES modules, no library, no network)
- `main.ts` — the hand-in program (Node 22): copies game/ and screenshots/ to /output and writes dossier.json
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `screenshots/` — 4 real renders of the game's own code
- `serve.ts` — a tiny static server for local play-testing

---

<sub>Entered on [make.fun](https://make.fun/?ref=m1cjq5ww&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
