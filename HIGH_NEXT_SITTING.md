# WarRoom — High ship and next sitting

Pickup file for the next session. Read this before `ROADMAP_AND_HANDOFF_NOTES.md`. The old roadmap still describes the pre-High title, the old QA fail, and several bugs that High already closed.

Repo: `synchronizityx/WarRoom`  
Shipped commit: `e0f963d` on `main`  
Shipped message: `Ship High: forecast battles, real flags and armies, Open World spin-off, and isolated match state.`

Work only in this WarRoom repo. Do not touch other projects.

## How to run

```
npm install
npm run build
npm start
```

Open `http://127.0.0.1:8787`.

The Node server serves the built client from `dist/`. After client edits, rebuild. After engine edits, restart `npm start`. `tsx` loads the engine at process start, so a long-running server can keep old match logic even after a rebuild.

Windows mouse launcher: `tools/play_pc.ps1`.

## What High actually shipped

High is in the working tree and on GitHub as `e0f963d`. Unit tests at ship: `npx vitest run` → 34/34. Production build: `npm run build` succeeded.

Locked title lineup:

- WWIII
- WWII
- Revolution (1776)
- Open World
- 1947 hidden: click `R` in RGN SECURED, then `#ufoPad`
- Online hidden: click `S` in RGN SECURED, then `#ufoPad`

Campaign was removed from the title to match that list. Do not put it back unless the lineup lock changes.

High systems that landed in code:

- 4–5 chunky command verbs: ATTACK / BUILD / DEAL / COVERT / END TURN
- Clean map, hover/click large flag, click-to-zoom, Esc zooms out
- Catalog flags via `HAND` art plus `src/client/flagRecipes.ts`. Last-ditch bar is `#111827`, not letter fallbacks
- Real troop spend on kinetic orders. HUD troops and battle losses are the same pool
- Fire Emblem forecast: Your Units vs Enemy Units, FAVORED / EVEN / RISKY, expected casualties, STANDARD STRIKE / ALL-OUT PUSH / CANCEL
- Short Shining Force clash, SKIP or tap back to the map. Battle turns return to the map, not Breaking News
- Open World tap-boost only: 1.1x / 1.2x / 1.3x cap. WWIII / WWII / 1776 have no tap-mash
- WWIII crisis deck in `src/engine/crises.ts` (`WWIII_DECK`)
- Open World spin-off in `src/engine/openworld.ts`: grounded opening, then after turn 4 regional powers, strange pacts, domino shocks, cartels, breakaways
- Shared-state leak closed: `makeNation()` clones `lean` / `allies` / `factions` / `hidden` / `sanctions` / `tariffs`. Crisis cards are cloned on assign
- Hidden S online test path, `?room=` restore only after `localStorage warroom-online=1`
- In-game WARROOM logo returns to title and keeps the Continue session. Leave still clears the session

## What was missed at ship

These are the jobs for the next sitting. Do the play-pass before any Deluxe work.

### 1. Browser play-pass was not finished

High shipped after unit tests and a production build. The live click-through was cut short to save usage. Playwright was not re-run after `e0f963d`.

Do this first, on a rebuilt `dist/` and a freshly started server:

1. Title shows only WWIII / WWII / Revolution (1776) / Open World. No 1947. No Online. No version string. No cheat UI.
2. WWIII USA vs AI: pick crisis, ATTACK → SEND TROOPS, forecast appears, STANDARD STRIKE, END TURN, clash shows troop losses, SKIP or tap returns to the map.
3. Confirm ALL-OUT PUSH and CANCEL.
4. WWII and 1776 load, period flags, LEND LEASE / SEND NAVY, no tap-boost overlay.
5. Open World: any catalog flag, grounded first turns, later a weird card or headline, tap-boost overlay with SKIP.
6. Hover a country: large accurate flag. Click: zoom. Esc: zoom out.
7. Home logo returns to title. Continue Game restores the match.
8. `/?room=NOPE1` stays on title while Online is locked.
9. Unlock Online with S then `#ufoPad`. Create/join/reload if that path is in scope for the sitting.
10. Unlock 1947 with R then `#ufoPad`.
11. Landscape 844x390 and desktop 1280x720: command strip, END TURN, crisis choices reachable.

Then:

```
npx playwright test
```

Fix only failures from that pass. Do not add features during the play-pass.

### 2. WWIII crisis choices are still generic

`WWIII_DECK` cards exist and can fire:

- `taiwan-strait`
- `black-sea-grain`
- `arctic-cable`
- `gulf-tanker`
- `korea-alert`
- `nato-consult`
- `sahel-base`
- `tool-embargo`
- `pr-statehood` — Puerto Rico 51st-state vote. High likelihood in WWIII/Open World. All three paths raise GDP, clinics, factories, and calm for both sides.

Occasional Washington policy cards live in `src/engine/usPolicy.ts`: tariffs, NATO spending, Arctic bid, Panama transit, energy expansion. Cap is two per match, never before turn 3, about 18% after that. Every path has an upside and a cost. Tone stays table-game strategy. Jets, betrayal, and strikes still work.

Their choice ids (`escort`, `talk`, `reroute`, `reopen`, `buy`, `leverage`, and the rest) are **not** handled in `applyEraChoice()` or `applyScenarioChoice()`. `applyChoice()` still applies the generic first/second/third path: legitimacy, treasury/trade, or sovereignty/unrest.

Player-facing result: the card text promises escorts, grain corridors, cable repair, tanker seizures. The board mostly gets a generic bump.

Fix: add dedicated WWIII choice handlers, same style as `applyOpenWorldChoice()` in `src/engine/openworld.ts`. Keep outcomes grounded. No gag lines.

`forceCard()` also cannot force `WWIII_DECK` or `OPEN_WORLD_DECK` ids. Attract/debug force and any future QA card loop will miss them until those decks are added to the lookup in `src/engine/resolve.ts`.

### 3. Open World spin-off is coded, not playtested

Files:

- `src/engine/openworld.ts`
- `src/engine/crises.ts` (`pickCrisis` Open World branch)
- `src/engine/resolve.ts` (`maybeSpinOpenWorld`, `applyOpenWorldChoice`)

Intended feel: start grounded for the chosen flag, then wander into regional superpowers, strange alliances, and domino crises. WWII and 1776 stay historical. WWIII stays the serious flagship.

Play at least 6 Open World turns as a non-USA flag. Confirm:

- Turns 1–3 do not open on `ow-*` cards
- After turn 4, wilder cards/headlines can appear
- A rising neutral can become `kind: "power"`
- Strange pacts can add allies
- WWIII matches never run `maybeSpinOpenWorld`
- Seed twins still match (`runQaBatches`)

If the spin never shows up in live play, check heat/calm filters in `pickCrisis()` before adding new cards.

### 4. Stale docs and placeholders

These still describe the old build. Update them after the play-pass, not before:

- `ROADMAP_AND_HANDOFF_NOTES.md` — old title, old QA fail, old Home-logo gap
- `src/frameworks/multiplayer/placeholder.ts` — still says boot ignores `?room=`
- `DESIGN.md` army-scale notes still say EU/CANZAC in places

Do not treat placeholder folders under `src/frameworks/` as live systems.

### 5. Git identity on this machine

Local `user.name` / `user.email` may be empty. Do not change git config. If commit fails for identity, use the existing GitHub noreply identity with `git -c` for that commit only.

Never commit `node_modules/`, `dist/`, `data/rooms/`, `playwright-report/`, `test-results/`, `.env`.

## Next-version design notes — do not build yet

Steal the fun, not the clones:

- **Drug Wars:** buy-low / sell-high resource hustle, cartel and black-market price spikes, risky windfalls, instant profit.
- **Plague Inc.:** watch influence, instability, and trade spread across the map on glowing plane/ship routes, with tappable world-map alert bubbles.

Park this until the WWIII hover/click loop is actually playable.

## Leader portraits — MVP shipped, bespoke roster later

Tonight’s build uses real December 2026 executives for WWIII / Open World, real WWII leaders, and real 1776 leaders, drawn as inline SVG. Core playable powers have distinct trait portraits. The rest of the world uses the same generator keyed to each real leader’s name and look.

Next sitting: hand-tune a bespoke fierce portrait for every catalog nation instead of the shared generator, and refresh names whenever a government changes.

Secret 1947: homeworld **Zeta Reticuli**, leader/faction **GRAYS**, Gray alien SVG with neon-green saucer rim.

## Deluxe — parked until High is playtested

Do not start these until the High play-pass is green:

- Government switching UI: GOVERNMENT → CHANGE REGIME → SELECT TYPE → REVIEW RISKS → CONFIRM
- Wildcard YES/NO vote UI and `/api` route
- Shark / dossier / resentment tap-ins
- Final Win11 / portrait polish
- Xbox controller mapping
- Public Online / Cloudflare hosting
- Title Multiplayer button

Government and wildcards stay locked in WWII / 1776 / 1947 even after Deluxe.

## Next-sitting start order

1. Read this file.
2. `git pull` and confirm `HEAD` is `e0f963d` or later.
3. `npm run build` and restart `npm start`.
4. Play the High checklist above. Write down every miss.
5. `npx vitest run` and `npx playwright test`.
6. Fix WWIII choice handlers and any play-pass bugs.
7. Re-play Open World for the spin-off.
8. Only then open Deluxe, one feature at a time.

## File map for High

| Job | Where |
| --- | --- |
| Title, map, forecast, clash, hidden unlocks | `src/client/main.ts` |
| Command strip markup | `src/client/index.html` |
| Forecast / battle / verbbar CSS | `src/client/styles.css` |
| Flags | `src/client/flags.ts`, `src/client/flagRecipes.ts` |
| Forecast math, Open World boost clamp | `src/engine/wars.ts` |
| Troop spend, battle report | `src/engine/resolve.ts` `resolveBattle()` |
| Crisis fit, WWIII deck, Open World pool | `src/engine/crises.ts` |
| Open World spin and choice effects | `src/engine/openworld.ts` |
| Nested nation clone | `src/engine/nations.ts` `makeNation()` |
| Era titles / openings | `src/engine/eras.ts` |
| Unit tests | `tests/engine.test.ts`, `tests/flags.test.ts` |
| Browser tests | `tests/e2e/warroom.spec.ts` |

## Locks that still apply

- Zero version numbers in the player UI
- Zero cheat/debug UI
- Single-player first
- Simulation stays decoupled from UI
- Mouse-first Windows 16:9
- Multiplayer title button stays hidden until create/join/reload/`?room=` work in public
- Hidden networks stay unnamed in player-facing text
- No personal or employer info in repo files
