# WarRoom

**Pick a nation. Read the map. Issue orders. Watch the world react.**

WarRoom is a browser-based, turn-based geopolitical strategy game presented like a war-room broadcast. Select a country, choose how you will move, pass the turn, and deal with what the world does next.

## How it plays

1. **Pick a nation** on the world map.
2. **Read the map** — who is allied, influenced, contested, at war, or collapsing.
3. **Issue an order:**
   - **ATTACK** — apply military pressure
   - **BUILD** — strengthen what you hold
   - **DEAL** — negotiate your way forward
   - **COVERT** — move where the cameras are not looking
4. **Pass the turn** and watch the consequences arrive as map changes, crises, and breaking news.

No two matches ask quite the same question. A good order in one world can be a disaster in the next.

## Features

- Turn-based geopolitical strategy in the browser
- A readable world map with clear stages of alliance, influence, coercion, war, neutrality, contest, collapse, and liberation
- Four core order verbs: ATTACK, BUILD, DEAL, COVERT
- Breaking-news style event reporting between turns
- Scenarios and war abilities that change the pressure on the board
- Leaders, flags, audio, and save/persistence
- Offline-only GitHub Pages build, with multiplayer room infrastructure in development

## Status

**v0.1.0 — active development.**

WarRoom is in a polish pass. Expect rough edges, changing balance, and new surfaces landing as they are ready. Feedback on clarity, pacing, and whether the map tells the story at a glance is especially useful right now.

## Run locally

Requirements: Node 22 is used in CI.

```bash
npm ci
npm run dev
```

## Build and test

```bash
npm run build
npm run preview
npm test
npm run test:e2e
npm run typecheck
```

## Tech

Vanilla TypeScript, HTML/CSS, and Vite. Vitest for unit tests, Playwright for end-to-end and screenshot QA, Wrangler/Cloudflare for multiplayer room infrastructure.

## Credits

Built by Synchronizityx / RGN Studioz in Calgary.
