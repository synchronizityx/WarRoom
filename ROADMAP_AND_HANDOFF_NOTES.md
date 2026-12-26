# WarRoom — Roadmap and Handoff Notes

Pickup file for the next session. Multiplayer stays hidden until it actually works.

## How to run

```
npm install
npm run build
npm start
```

Open `http://127.0.0.1:8787`.

Windows mouse launcher: `tools/play_pc.ps1`.
Windows 11 exe: `tools/launcher/` builds `WarRoom.exe`. Double-click it to boot the 1280x720 mouse window.

The Node server serves the built client from `dist/`. After client edits, rebuild before judging the live page.

## What is live and playable tonight

- Title screen with Single-Player, Campaign, World War 2, Revolutionary War, Open World.
- Multiplayer title button is hidden. `?room=` links stay on the title screen.
- Single-player vs AI: pick a country, play 30-second-style turns, queue up to 3 orders, Breaking News.
- Continue Game via local room session if a match is still on disk.
- Real-country modern board, including Canada, Australia, UK, India, Japan, Israel, and Middle East roster seats.
- Unique flag tests exist in `tests/flags.test.ts`.
- Attack labels on Dark Map: SEND TROOPS / SEND JETS / SEND NAVY.
- Ally strike confirm: YEAH / NO.
- Empty END TURN is refused. Fourth order is refused.
- WWII board includes Nazi Germany, Soviet Union, Canada, Australia, Italy, China, plus major battle crises.
- Hidden 1947 UFO mode: click the R in RGN SECURED, then the empty pad at the bottom of the title.
- Government engine and wildcard deck exist in code, but are not playable UI yet.

## What is not done

- Multiplayer is intentionally hidden. Server room APIs still exist.
- QA batch test still fails: `modern/rus` seed mismatch.
- Government switching has no 4-tap UI.
- Wildcard YES/NO has no client/server vote route.
- Extra wildcard JSON packs are placeholders only.
- In-game WARROOM brand is not a Home button. Title emblem is.
- `DESIGN.md` still mentions EU/CANZAC in army-scale notes. Live EU nation name is European Union.
- No public hosted URL tonight. Local play is `http://127.0.0.1:8787`.
- Xbox controller support is not in the build. Next session must add it. Mouse-first Windows play stays; pad support is required on top of that.

## Architecture

| Layer | Path | Role |
| --- | --- | --- |
| Client | `src/client/main.ts` | Screens, map, orders, news |
| Flags | `src/client/flags.ts` | SVG flags |
| Styles | `src/client/styles.css` | Dual-screen, 16:9, landscape |
| Engine | `src/engine/resolve.ts` | Match create, orders, turn resolve |
| Nations | `src/engine/nations.ts` | Modern board |
| Roster | `src/engine/roster.ts` | Extra real countries |
| Eras | `src/engine/eras.ts` | modern / ww2 / revwar / openworld / ufo1947 |
| Server | `src/server/index.ts` | Rooms, persistence, static `dist/` |
| Framework hooks | `src/frameworks/` | Tomorrow placeholders, not wired |
| Content stubs | `content/` | Unwired data packs |

Engine rules: pure TypeScript, seeded RNG via `nextRng` in `src/engine/rng.ts`. Do not use `Math.random` for match outcomes. `nid()` is the exception for room/match ids.

## Tomorrow priority

1. Make the current single-player build boringly reliable.
2. Fix remaining attack / tension / headline / layout bugs with a play pass.
3. Finish flags/countries if any fallback remains.
4. WWII/story play pass.
5. Only then: wildcard UI, government UI, resentment/shark polish.
6. Xbox controller support. Next build better have it.
7. Multiplayer last, and only after create/join/reload/`?room=` work.

## Remaining bugs and exact places to look

### QA seed mismatch

- Test: `tests/engine.test.ts` → `runQaBatches()` in `src/engine/qa.ts`
- Failure: `modern/rus` seed mismatch, 1 issue across 157 batches
- Diagnosis already done:
  - Two fresh matches with the same seed stay identical through turn 1.
  - Playing match A turn 2 mutates match B.
  - JSON-cloned twins stay in sync.
  - Conclusion: some crisis/card object is shared by reference across matches.
- Likely cause: `pickCrisis()` in `src/engine/crises.ts` returns `CRISIS_DECK` / `DOSSIERS` entries by reference. `forceCard()` in `src/engine/resolve.ts` also assigns deck objects directly.
- Fix tomorrow: clone every crisis card when assigning `state.crisis`. Then re-run `npx vitest run`.

### Tension >= 78

- Search `src/engine` and `src/client/main.ts` for attack lockouts tied to tension.
- Play pass: raise tension, confirm SEND TROOPS / JETS / NAVY still queue.

### Empty-turn PEACE

- Client already refuses empty END TURN in `endTurn()` with `Queue at least one move. Empty turns are not a secret peace.`
- Re-verify in browser. Also confirm the engine does not invent a peace order for an empty submit.

### Fourth-order queue

- Client `addOrder()` refuses a 4th order and sets `boardNote`.
- Re-verify the note is visible on 16:9 and phone layouts. `.command .muted` was made visible for this.

### Headlines

- `src/engine/headlines.ts`
- Old filler strings `BAKERIES`, `FIRES X AT Y`, and `HOLDS THE LINE` were removed.
- Play pass: every turn should show 3 readable headlines, never empty or contradictory gag lines.

### Flags and countries

- Art: `src/client/flags.ts`
- Tests: `tests/flags.test.ts`
- Board: `src/engine/nations.ts`, `src/engine/roster.ts`
- Must keep unique flags for Canada, Australia, UK, India, Japan, Israel, Middle East.
- Must not paint Canada/Australia as the EU flag.
- Generic fallback colors `#245c3a` + `#d4b45a` must fail the test. `NAT` still uses a related green/gold treaty mark; do not let real countries fall through to generic art.

### Attacks

- Client: `movesForMood()`, `queueOrder()`, `allyPromptHtml()`, `addOrder()` in `src/client/main.ts`
- Dark Map vs a foreign country should offer strike/air/blockade/navy/drones.
- Ally confirm overlay uses YEAH / NO.
- Engine already allows striking an ally; the confirm is a client courtesy.

### Home logo

- Title emblem `#brand` is wired.
- In-game `.brand` WARROOM is not a home button. Tomorrow: click it to leave to title, without wiping a Continue session unless that is the intended Leave behavior.

### 844x390 landscape

- CSS: `@media (orientation: landscape) and (max-height: 520px)` in `src/client/styles.css`
- Also the 16:9 grid media query includes landscape max-height 520.
- Play pass at 844x390: title, country pick, board, END TURN, crisis choices all reachable without page scroll.

## Feature hooks for tomorrow

### Flags and real countries

- Live: `src/client/flags.ts`, `src/engine/nations.ts`, `src/engine/roster.ts`
- Placeholder: `src/frameworks/flags/placeholder.ts`, `src/frameworks/countries/placeholder.ts`

### Attacks and ally confirm

- Live: `src/client/main.ts`
- Placeholder: `src/frameworks/attacks/placeholder.ts`

### Home logo and layout

- Live: `src/client/main.ts`, `src/client/styles.css`
- Placeholder: `src/frameworks/layout/placeholder.ts`

### WWII / political storylines

- Live: `src/engine/eras.ts` WWII nations, crises, opening line
- Placeholder: `src/frameworks/story/placeholder.ts`, `content/story/ww2-beats.placeholder.json`
- Keep Canada as a serious Allied heavy-hitter. Keep Nazi Germany and the Soviet Union historically grave, not gag factions.

### Open World any-country

- Live era: `openworld` in `src/engine/eras.ts`
- Placeholder: `src/frameworks/openworld/placeholder.ts`

### Government switching

- Engine: `src/engine/government.ts`
- Allowed: Open World always; Modern WWIII only if `govSwitch` is opted in, default OFF
- Forbidden: WWII, 1776, 1947
- No UI yet. Flow to build: GOVERNMENT → CHANGE REGIME → SELECT TYPE → REVIEW RISKS → CONFIRM
- Placeholder: `src/frameworks/government/placeholder.ts`

### Wildcard Policy Showdown

- Engine/deck: `src/engine/wildcards.ts`
- Spawn after turn resolve. Votes are separate from the 3 orders.
- Both players must YES. Votes stay secret until both submit.
- Open World and Modern WWIII only. Never WWII / 1776 / 1947.
- After turn 3, about 8% (22% on shark), max one every 5 turns, no repeats.
- `submitWildcardVote()` exists. No UI and no `/api` route yet.
- Placeholder: `src/frameworks/wildcards/placeholder.ts`
- Extra packs: `content/wildcards/*.placeholder.json`

### Beholder dossiers

- Live: `src/engine/dossiers.ts`, mixed into `pickCrisis()` when intel/heat/hidden tags allow
- Placeholder: `src/frameworks/dossiers/placeholder.ts`

### Resentment

- Live: `src/engine/grudge.ts`, delayed `apply: "grudge"` in `resolve.ts`
- Placeholder: `src/frameworks/resentment/placeholder.ts`

### Political Insanity / Jumping the Shark

- Live: `src/engine/inertia.ts` heat + shark banner
- Placeholder: `src/frameworks/shark/placeholder.ts`

### 1947 UFO easter egg

- Live and unlisted.
- Unlock in `titleScreen()`: click `[data-rgn-r]`, then `#ufoPad`
- Era pack: `src/engine/eras.ts` `ufo1947`
- Placeholder: `src/frameworks/ufo1947/placeholder.ts`

### Xbox controller support

- Not implemented tonight. Notes only. Tomorrow's build must have it.
- Full Xbox Controller / Gamepad API support on the Windows 16:9 board.
- Placeholder: `src/frameworks/controller/placeholder.ts`
- Required mapping, do not invent a second UI:
  - Left Stick / D-Pad: country and menu navigation
  - A: confirm
  - B: back / undo
  - LB / RB: Light Map <-> Dark Map toggle
  - Y / Start: End Turn
- Keep mouse and Dual-Screen working. Controller is additive.
- Browser Gamepad API is the hook. Poll in `src/client/main.ts` `boot()`. No cheat/debug overlay.
- Play-pass: title, country pick, queue 3 orders, ally YEAH/NO, crisis choice, END TURN, Breaking News, NEXT TURN, all without touching the mouse.

### Multiplayer re-enablement

- Hidden on purpose.
- Title button removed. Boot no longer consumes `?room=`.
- Server rooms, tokens, SSE, and disk persistence in `data/rooms/` still exist.
- Restore checklist: `src/frameworks/multiplayer/placeholder.ts`
- Playwright MP tests are skipped until then.
- `scripts/prove-mp.mjs` can still hit the API; do not treat that as player-facing MP.

## Tests

```
npx vitest run
npx playwright test
```

Last unit run tonight: 29 passed, 1 failed (`modern/rus` seed mismatch). Flags and persistence passed.

E2E now expects the multiplayer button to be absent.

## Git / GitHub

Repo target: `synchronizityx/WarRoom`

Do not commit:

- `node_modules/`
- `dist/`
- `data/rooms/`
- `playwright-report/`
- `test-results/`
- `.env`

## Next-session start order

1. Read this file.
2. `npm run build && npm start`
3. Play Single-Player USA vs AI for two turns.
4. Clone crisis cards and re-run Vitest until QA is green.
5. Play-pass attacks, headlines, Home logo, 844x390.
6. Add Xbox controller support. Next build better have it.
7. Only then open a framework folder and wire one Phase 2 feature through existing card/news UI.
