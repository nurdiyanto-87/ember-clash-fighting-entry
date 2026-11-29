# Ember Clash — a two-player fighting game

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/nurdiyanto-87/ember-clash-fighting-entry/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/nurdiyanto-87/ember-clash-fighting-entry/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

**Ember Clash** is an original two-player fighting game that runs in a desktop
browser from its own static files: no libraries, no network requests, all art
drawn in code and all sound synthesized live with WebAudio.

Two original fighters meet on a dusk arena: **Ember, the Ember Fox** — fast,
nimble, light on her feet — against **Boulder, the Stone Golem** — slow, heavy,
and hard to shove. Best of 3 rounds, 60 seconds a round, with a round timer,
health bars, round pips, a special meter, and a K.O. or time-up winner.

## Moves

- **Light punch** — fast, short reach, small damage.
- **Heavy kick** — slow startup, long reach, big damage and knockback.
- **Special** — costs half a meter: Ember hurls a fireball, Boulder throws a
  rock. It travels the whole stage.
- **Block** — hold to guard; blocked hits deal chip damage only and leave a
  blue spark instead of a red one.
- **Jump** — cross up over your opponent and attack from behind.

Hits freeze the action for a few frames (hit-stop), heavy hits shake the
screen, and every hit throws sparks and a damage number. Meter builds as you
deal and take damage, so a comeback special is always one good exchange away.

## Controls

| | Player 1 — Ember | Player 2 — Boulder |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Light | F | K |
| Heavy | G | L |
| Special | H | ; |

Press **C** on the title screen to toggle a CPU opponent for Player 2, then
**Enter** to fight. **M** mutes, **R** rematches at the end of a match.

## Run

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies: `game/index.html` plus its ES modules under
`game/src/` is the whole game. `main.ts` hands the entry in (copies `game/`
and `screenshots/` to the output directory and writes `dossier.json`).

<sub>Entered on [make.fun](https://make.fun/?ref=9ydfnnbk&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
