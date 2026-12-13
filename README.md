# Thornbanner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Mimzy54/thornbanner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Mimzy54/thornbanner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)'s "Make the best turn-based tactics game" bounty.

A turn-based tactics campaign for the browser. Raiders are burning the
border farms, and your five-strong banner is all that stands in their way —
five hand-built battlefields, one road home.

![Thornbanner mid-battle: movement range, ringed targets, turn order](screenshots/1-battle.jpg)

## How to play

- **Turn order:** units act one at a time in initiative order (fastest
  first), shown in the strip at the top. On a hero's turn: move, then
  strike or mend — or Wait.
- **Move:** blue tiles are in reach (terrain costs apply — forest and hills
  are slow going). The dotted line previews your path. Undo move (U) lets
  you reposition before acting.
- **Strike:** ringed red foes are in range; hovering one shows the attack
  forecast — expected damage, killing blows, and the counterattack you
  would eat. Ringed green allies can be mended by the cleric.
- **The squad:** Ser Brann the knight (armoured wall), Wren the archer
  (range 2–3, longer from a hill), Sister Pyre the mage (thornfire splashes
  neighbours), Brother Ansel the cleric (mends 9 HP), and Tamsin the rogue
  (fastest feet, 30% critical strikes).
- **Terrain matters:** forest gives +2 cover, forts +3 and restore HP each
  turn you end on them, hills extend bow range, rivers and crags block
  movement — bridges don't.
- **Campaign:** five escalating battles — the ford ambush, the thornwood,
  the broken fort, the ashen fields, and Korvath the Thorn-Burner himself.
  Every hero levels up between battles (+3 HP, +1 attack). Fallen heroes
  return for the next battle; losing one lets you retry it.
- **Score:** kills, damage, healing, speed and survivors all count; your
  best campaign score is kept in the browser.

Keyboard works too: arrows/WASD move the cursor, Enter confirms, Space
waits, U undoes a move, M mutes. Sound is synthesized WebAudio — no files,
no network, works fully offline. `?seed=N` always fights the same campaign.

## Run it

Static files only: serve `game/` with any static server, or from this
directory run `node serve.ts` and open http://localhost:8080.

MIT licensed.
