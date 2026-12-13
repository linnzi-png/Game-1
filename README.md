# Ember Sort

A flame-sorting puzzle for iPhone, starring Red Flame, Blue Flame and Fuzzy Sprite. Built with Expo (React Native).

## Play it on your iPhone
1. Install **Expo Go** from the App Store.
2. On a computer with Node.js: `npm install`, then `npx expo start`.
3. Scan the QR code with your iPhone camera.

## Where things are
- `src/game/engine.ts`: the pour and win rules. `src/game/solver.ts`: finds the fewest pours for a level.
- `src/game/levels.ts`: the levels. `src/screens/GameScreen.tsx`: the game screen.
- `assets/characters/`: characters cut from the character board by `tools/cut_sprites.py`.
- `assets/tokens/`: flame tokens made from Red Flame and Blue Flame by `tools/make_tokens.py`.

## Checks
`npm test` runs the tests. `npm run typecheck` checks types.
