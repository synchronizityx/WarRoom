# WarRoom — Roadmap and Handoff Notes

Pickup file for the next session: **`HIGH_NEXT_SITTING.md`**. Read that first.

This file is the short index. High shipped in `e0f963d`. The next sitting is a play-pass and the misses listed in `HIGH_NEXT_SITTING.md`, not a new feature wave.

Multiplayer stays hidden on the title until it actually works. Hidden unlock: click `S` in RGN SECURED, then the bottom pad.

## How to run

```
npm install
npm run build
npm start
```

Open `http://127.0.0.1:8787`.

The Node server serves `dist/`. Rebuild after client edits. Restart the server after engine edits.

Windows mouse launcher: `tools/play_pc.ps1`.

## What is live after High

- Title: WWIII, WWII, Revolution (1776), Open World.
- Hidden 1947: click `R` in RGN SECURED, then `#ufoPad`.
- Hidden Online test: click `S`, then `#ufoPad`. `?room=` restores only after that unlock.
- 4–5 verb strip, map zoom, hover/click flags, catalog flag recipes.
- Real troop spend, Fire Emblem forecast, short clash, back to the map.
- Open World tap-boost only, cap 1.3x.
- Open World spin-off engine in `src/engine/openworld.ts`.
- QA seed mismatch closed by cloning nested nation state and crisis cards.
- Unit tests at ship: 34/34. Production build succeeded.

## What is not done

See `HIGH_NEXT_SITTING.md` for the exact list. Short version:

- High browser play-pass and Playwright were not finished at ship.
- WWIII crisis cards still use generic choice effects.
- `forceCard()` cannot force WWIII or Open World deck ids.
- Open World spin-off is coded, not playtested.
- Deluxe is parked: government UI, wildcard YES/NO, shark/dossier/resentment tap-ins, portrait polish, Xbox, public hosting.

## Architecture

| Layer | Path | Role |
| --- | --- | --- |
| Client | `src/client/main.ts` | Screens, map, forecast, clash, hidden unlocks |
| Flags | `src/client/flags.ts`, `src/client/flagRecipes.ts` | Hand art plus recipe flags |
| Styles | `src/client/styles.css` | Dual-screen, 16:9, forecast, battle |
| Engine | `src/engine/resolve.ts` | Match create, orders, turn resolve, battles |
| Wars | `src/engine/wars.ts` | Combat power, forecast, Open World boost clamp |
| Crises | `src/engine/crises.ts` | Fit scoring, WWIII deck, Open World pool |
| Open World | `src/engine/openworld.ts` | Spin-off events and choice effects |
| Nations | `src/engine/nations.ts` | Board plus nested clones |
| Eras | `src/engine/eras.ts` | modern / ww2 / revwar / openworld / ufo1947 |
| Server | `src/server/index.ts` | Rooms, persistence, static `dist/` |

Engine rules: pure TypeScript, seeded RNG via `nextRng` in `src/engine/rng.ts`. Do not use `Math.random` for match outcomes.

## Tests

```
npx vitest run
npx playwright test
```

Last unit run at High ship: 34 passed. Playwright was not re-run after `e0f963d`.

## Git / GitHub

Repo target: `synchronizityx/WarRoom`

Do not commit `node_modules/`, `dist/`, `data/rooms/`, `playwright-report/`, `test-results/`, `.env`.

If local git identity is empty, do not change git config. Pass the existing GitHub noreply identity with `git -c` for that commit only.

## Next-session start order

1. Read `HIGH_NEXT_SITTING.md`.
2. `npm run build` and restart `npm start`.
3. Play the High checklist.
4. Run Vitest and Playwright.
5. Fix WWIII choice handlers and play-pass bugs.
6. Only then start Deluxe.
