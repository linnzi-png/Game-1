# Last Lantern

Fuzzy Sprite guards the last lantern in a dark forest. Red Flame and Blue Flame circle it and burn or freeze the shadows that pour in. Survive until dawn. Built with Expo (React Native) for iPhone first.

Phase 2 adds four more shadows (Dark Moth, Gloom Blob, Smother Shade and the Hollow Owl mini-boss), the final boss The Long Night, Ice Freeze and the Steam Blast combo, and seven upgrade cards. 

Phase 4 makes a run 10 minutes through four biomes (Enchanted Woodland, Frozen Hollow with stronger ice, Emberwood with stronger fire, and The Long Night). Rocks, logs and crystals block movement, but every grid cell keeps open lanes so the lantern can never be boxed in. Flames break crystals and rune pots for embers. Portals bring ambushes with an elite, and the bosses. Rare reward chests open when the lantern comes near. Every timing lives in one place at the top of `src/game/sim.ts` (`RUN_LENGTH`, `BIOMES`, `MINI_BOSS_AT`, `LONG_NIGHT_AT`, `AMBUSH_AT`, `CHEST_ODDS`). Scenery placement is in `src/game/scenery.ts`.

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
- `assets/lantern/`: Linnzi's art packs, shrunk to game size by `tools/prepare_lantern_art.py` (first pack) and `tools/prepare_phase2_art.py` (Red Flame remake and the Phase 2 enemies, effects and card icons).
- `assets/ui/`: Linnzi's Phase 3 interface art (health bar, ember counter, card frames, buttons, enemy and boss bars, banners, results panels), copied as-is from her 2x PNGs. Sizes come from her manifest, in `UI_SIZE` in `src/game/sprites.ts`. The ability icons are used as power indicators (not buttons) and the wave banners as milestone banners.
- `assets/world/`: Linnzi's Phase 4 environment art plus the Phase 3 chests, trimmed and sized by `tools/prepare_phase4_art.py`.
- `assets/characters/`: Fuzzy Sprite cut from the character board by `tools/cut_sprites.py` (to be replaced by the remake).

## Checks
`npm test` runs the tests. `npm run typecheck` checks types.
