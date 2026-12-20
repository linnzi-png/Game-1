# Last Lantern

Fuzzy Sprite guards the last lantern in a dark forest. Red Flame and Blue Flame circle it and burn or freeze the shadows that pour in. Survive until dawn. Built with Expo (React Native) for iPhone first.

This is milestone 1, the "is it fun?" test: one enemy type, five upgrade cards, a 3-minute run and a lose screen.

## Play it on your phone
1. Install **Expo Go** from the App Store or Play Store.
2. On a computer with Node.js: `npm install`, then `npx expo start`.
3. Scan the QR code with your phone camera.

## How to play
- Drag anywhere to move the lantern.
- Defeated shadows drop embers. Fill the ember bar to pick an upgrade.
- Once Blue Flame joins, tap Fuzzy Sprite to swap which flame leads (the leader orbits wider and hits more often).
- If shadows reach the lantern its light drops. At zero the run ends. Survive 3:00 to see dawn.

## Where things are
- `src/game/sim.ts`: all the game rules (pure TypeScript, no React).
- `src/screens/RunScreen.tsx`: draws the run and handles touch.
- `src/game/sprites.ts`: which art file is used where.
- `assets/lantern/`: Linnzi's art pack, shrunk to game size by `tools/prepare_lantern_art.py`.
- `assets/characters/`: Red Flame and Fuzzy Sprite cut from the character board by `tools/cut_sprites.py` (to be replaced by the remakes).

## Checks
`npm test` runs the tests. `npm run typecheck` checks types.
