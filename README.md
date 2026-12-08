# monsoon-derby-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/A2aji/monsoon-derby-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/A2aji/monsoon-derby-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Monsoon Derby** — five-a-side soccer in the rain. Monsoon (teal) vs Ember (amber) under the floodlights: a full two-minute match with pressing AI, diving goalkeepers, charged shots, stamina, throw-ins, corners, goal kicks, a roaring crowd and full-time stats. Played with keyboard and mouse, straight from static files — no network request.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Controls

- **WASD / arrows** — move the controlled player (white ring; switches to the teammate nearest the ball)
- **Hold SPACE, release** — charged shot (hold longer, shoot harder and higher; aim with the mouse)
- **Click** — shoot toward the cursor
- **X** — pass to the best-placed teammate
- **SHIFT** — sprint (drains stamina; a tired player runs slower)
- **P** — pause, **M** — mute, **ENTER** — kick off / play again

## The match

Two minutes on the clock, 5v5 with real goalkeepers who track the ball and dive at shots. The opposition presses, marks and tackles; your teammates spread out and make runs. Goals trigger a crowd wave, confetti and a commentary line. At full time you get shots, on-target, passes, saves and possession. Three difficulties: Amateur, Pro, Legend.

## Layout

- `main.ts` — the entrypoint: copies `game/` + `screenshots/` to the output and writes `dossier.json`
- `game/index.html` — the page; `game/src/` — one file per job: `config`, `random`, `world` (state + physics), `input`, `ai`, `render`, `audio`, `main` (loop)
- `screenshots/` — four real renders of the game (kickoff, open play, goal, full time)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=a2aji&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
