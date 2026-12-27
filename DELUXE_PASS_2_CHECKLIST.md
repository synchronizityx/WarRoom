# Deluxe Pass 2 Checklist

The full 22-hour Deluxe Bible is still the destination. Golden Cartridge is the playable slice so two houses can actually sit down. Nothing below is cancelled. Resume from the file path on each line.

Search the repo for `TODO(DELUXE-PASS-2)` before starting Pass 2. Do not delete those comments until the matching line is done.

Bible source: `C:\Users\jonat\Pictures\WarRoom\WARROOM_DELUXE_COMPLETE_BIBLE_AND_PROMPT.txt`

## Section 1 — North star, layout, lobby, modes, map, combat, online, Xbox
- [ ] 4–5 chunky surface buttons: LIGHT MAP / DARK MAP / MARKET / INTEL / PASS TURN — `src/client/main.ts`, `src/client/index.html`
- [ ] 3-Thing Action Drawer on country tap: flag + name + state, context actions, CONFIRM ORDER — `src/client/main.ts`
- [ ] Attract mode after about 20 seconds, Title only — `src/client/main.ts`
- [ ] Hover tooltip adds actor/bloc, state label, and leader portrait — `src/client/main.ts`
- [ ] Zoom-into-nations: double-click / wheel / pinch / WORLD reset; centroid flags as nested SVG — `src/client/main.ts`, `src/client/flags.ts`
- [ ] Phone landscape 844x390 compact side-by-side, zero clipped controls — `src/client/styles.css`
- [ ] Viewport lock also verified at 1366x768, 1920x1080, 430x932 — `tests/e2e/warroom.spec.ts`
- [ ] 4 victory tracks as compact HUD bars — `src/engine/resolve.ts`, `src/client/main.ts`
- [ ] Fire Emblem forecast + tap-to-skip clash for every kinetic move — `src/client/main.ts`, `src/engine/resolve.ts`
- [ ] Xbox Gamepad API mapping — `src/client/main.ts`, `src/frameworks/controller/placeholder.ts`
- [ ] Cloudflare free `workers.dev` deploy, live 2-player Create/Join/Reload — `wrangler.toml`, `worker/index.ts`
- [ ] Shared `src/data/` modules if Pass 2 wants Bible data isolated from engine — `src/engine/`

## Section 2 — Levers, states, hidden conditions, shadow layer
- [ ] 14 tangible resource levers with Bible start ranges — `src/engine/nations.ts`, `src/engine/types.ts`
- [ ] 8 visible geopolitical states, including OCCUPIED if used by abilities — `src/engine/nations.ts`, `src/client/main.ts`
- [ ] 12 hidden institutional conditions HC-01 through HC-12 — `src/engine/nations.ts`
- [ ] Unnamed shadow layer; never show Network A / Network B labels to players — `src/engine/undercurrent.ts`

## Section 3 — 80-card YES/NO wildcard showdown
- [ ] Replace the live 58-card deck with Bible cards #1–#80 word for word — `src/engine/wildcards.ts`
- [ ] Spawn from turn 2, at most one card every 2 turns, Part A/B/C weights, SHARK ONLY gate — `src/engine/wildcards.ts`
- [ ] Simultaneous secret YES/NO, default NO on timeout, table reveal with screen names — `src/engine/wildcards.ts`, `src/client/main.ts`

## Section 4 — World events and era scenarios
- [ ] Puerto Rico 51st statehood stays occasional and goes well for everyone — `src/engine/resolve.ts`
- [ ] Exact 8 US policy events, occasional frequency — `src/engine/usPolicy.ts`
- [ ] 12 multipolar global crisis cards — `src/engine/crises.ts`
- [ ] 10 WWII scenarios, including Canada and sober historical cards — `src/engine/eras.ts`
- [ ] 8 Revolution (1776) scenarios — `src/engine/eras.ts`
- [ ] 8 secret 1947 abilities and scenarios — `src/engine/eras.ts`
- [ ] Appendix C five vanilla + five controversial bangers word for word — `src/engine/scenarios.ts`

## Section 5 — Spy dossiers
- [ ] Expand from 6 live dossiers to Bible SD-01 through SD-15 — `src/engine/dossiers.ts`
- [ ] INTEL drawer access, 1 dossier every 2 turns from turn 3 — `src/client/main.ts`, `src/engine/dossiers.ts`

## Section 6 — Drug Wars arbitrage
- [ ] Expand from 4 lean commodities to Bible 6: sanctioned oil, grey-market chips, rare earths, emergency meds, grain reserves, gold bullion — `src/engine/markets.ts`
- [ ] 16 arbitrage market event cards ARB-01 through ARB-16 — `src/engine/markets.ts`
- [ ] Regional multipliers and sanctioned 1.3x import prices — `src/engine/markets.ts`

## Section 7 — Plague Inc. contagion
- [ ] Expand from 3 lean vectors to Bible 4: Cyber-Worm, Ideological Wave, Inflation Panic, Bio-Outbreak — `src/engine/markets.ts`
- [ ] 8 counter-levers CL-1 through CL-8, including weaponization — `src/engine/markets.ts`
- [ ] Stage news lines and corridor rules (digital / air / land / sea) — `src/engine/markets.ts`, `src/client/main.ts`

## Section 8 — Shark, balance of power, resentment, governments
- [ ] Exact JUMPING THE SHARK heat gains, inertia decay, 75 / 65-for-3 thresholds — `src/engine/inertia.ts`
- [ ] Balance-of-power friction and BALANCE COALITION — `src/engine/inertia.ts`
- [ ] Secret resentment 0–100, delayed revenge bands, INTEL reveal — `src/engine/grudge.ts`
- [ ] Trim live 10 government types to Bible 8, with costs, cooldown, and WWII/1776 lock — `src/engine/government.ts`

## Section 9 — Portraits
- [ ] Shared 120x140 fierce SVG style — `src/client/leaders.ts`
- [ ] 25 December 2026 WWIII / Open World leaders — `src/client/leaders.ts`
- [ ] Deterministic Open World generator for other nations — `src/client/leaders.ts`
- [ ] 10 WWII, 8 Revolution, 6 secret 1947 portraits — `src/client/leaders.ts`

## Section 10 — Audio
- [ ] Music ON/OFF separate from SFX, master gain 0.6 — `src/client/audio.ts`
- [ ] Exact UI SFX synth specs — `src/client/audio.ts`
- [ ] Period anthem tables for modern, WWII, 1776, 1947 — `src/client/audio.ts`

## Appendix A — Military scale
- [ ] Real-world headcount, projection, doctrine traits, occupation bleed — `src/engine/military.ts`

## Appendix B — 20 war abilities
- [ ] Light Map / Dark Map roster with AP, resource costs, cooldowns — `src/engine/resolve.ts`, `src/client/main.ts`

## Appendix D — Bug ledger D-01 through D-36
- [ ] D-01 empty pass never submits PEACE — `src/engine/resolve.ts` (Golden Cartridge already allows empty pass; keep the regression)
- [ ] D-02 4th order refused with THREE ORDERS MAX — `src/client/main.ts`
- [ ] D-03 AT WAR only from actual kinetic conflict — `src/engine/resolve.ts`
- [ ] D-04 Undo removed — `src/client/main.ts`
- [ ] D-05 / D-06 viewport and phone landscape — `src/client/styles.css`
- [ ] D-07 through D-13 army, clash, attack-any-country, ISO select — `src/engine/resolve.ts`, `src/client/main.ts`
- [ ] D-14 through D-21 flags, zoom, period flags, real countries, logo — `src/client/flags.ts`, `src/client/main.ts`
- [ ] D-22 through D-28 headlines and campaign contradictions — `src/engine/headlines.ts`, `src/engine/campaigns.ts`
- [ ] D-29 through D-36 online tokens, sanitize, spectator strip, TTL, SSE heartbeat, public invite origin — `worker/index.ts`, `src/server/index.ts`, `src/client/main.ts`

## Appendix E — Final acceptance
- [ ] Full Appendix E checklist after Pass 2 content lands — Bible Appendix E

## Pass 2 ideas worth building after the live playtest
- [ ] After TABLE REVEAL, hold the YES/NO line for one beat so both houses can argue it before the map returns — `src/client/main.ts`
- [ ] COPY INVITE LINK also copies the seated screen names — `src/client/main.ts`
- [ ] Phone landscape: map left, three orders right, same as laptop — `src/client/styles.css`
- [ ] Shadow shipment bust flashes the crate on the map for one second — `src/client/main.ts`, `src/engine/markets.ts`
- [ ] Resentment eruption pulses the smiling nation's border instead of opening a new panel — `src/client/main.ts`, `src/engine/grudge.ts`
- [ ] MARKET drawer shows held lots and last bust, still one screen, no spreadsheet — `src/client/main.ts`
- [ ] INTEL drawer lists dossiers, hidden conditions you have earned, and resentment as LOW / SIMMERING / DANGEROUS — `src/client/main.ts`
- [ ] Wildcard default NO if a seat PASSes without answering — `src/engine/wildcards.ts`
- [ ] Open World tap-boost stays Open World only; never leak it into WWIII — `src/client/main.ts`
- [ ] Attract demo uses the live map, one clash, and three headlines, then any input returns to Title — `src/client/main.ts`
- [ ] Hover chip portrait uses the same SVG as the country card, scaled to 36px — `src/client/leaders.ts`, `src/client/main.ts`
- [ ] Government switcher lives in INTEL, costs 1 AP, and shows the 4-turn cooldown — `src/client/main.ts`, `src/engine/government.ts`
- [ ] Contagion pulses stay color-coded and never cover country click targets — `src/client/main.ts`
- [ ] Recap after a wildcard turn leads with the table reveal, then the three headlines — `src/client/main.ts`
- [ ] Local invite copy says links work on the public site until `workers.dev` is live — `src/client/main.ts`

## FEATURE-VAULT
- [ ] 3-selection then undo streak: queue up to 3 planned orders, allow undo before commit, then lock the streak. Saved for a future tactical mode. Current live rule is set-in-stone: every action commits immediately, no undo. Search `TODO(FEATURE-VAULT)` in `src/client/main.ts`.

## Resume rule
Do the checklist top to bottom. Keep the Golden Cartridge playable the whole time. Do not rewrite a working module just to match a count until that module's line is the one being done.
