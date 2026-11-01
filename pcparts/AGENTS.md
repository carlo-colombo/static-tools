# pcparts — Wingspan Pocket Rig Builder

Sub-project of `static-tools`. Read the repo root [`../AGENTS.md`](../AGENTS.md) first.

Solo card game: Vue 3 UI + DOM-free rules engine running in a module Web Worker. No build step, no bundler, no npm install.

## Layout

| Path | Role |
| --- | --- |
| `index.html` | Shell only: `<link rel="stylesheet">` + `<div id="app">` + `<script type="module" src="js/main.js">` |
| `js/main.js` | `createApp(App).mount('#app')`, `actions.boot()`, service worker registration |
| `js/store.js` | Reactive session (`snapshot`, `pending`, `modal`, `busy`), engine commands, URL hash save/restore, leaderboard |
| `js/engine-client.js` | Worker host + inline fallback; `toPlain()` for structured-clone safety |
| `js/worker/game-worker.js` | `onmessage` dispatcher, one entry per engine command |
| `js/engine/rules.js` | The whole rules engine. **No DOM, no storage, no timers** |
| `js/cards-data.js` | Generated card + goal data (`export const`), do not hand-edit |
| `js/food.js` | Shared food vocabulary: `PC_FOOD`, `foodIcon/foodLabel/foodColor/foodChoicesLabel` |
| `js/components/*.js` | One file per panel component |
| `js/components/modals/*.js` | One file per modal, all built on `BaseModal.js` |
| `css/app.css` | Single stylesheet, CSS variables in `:root` |

## Engine contract

Every engine command returns `{ state, pending }`:

- `state` — plain JSON-serializable snapshot of the game (spread of internal `S` plus derived fields: `goalList`, `canAct`, `playOptions`, `screwTargets`, `drawBoard`, `automaScore`, `totalFood`, …)
- `pending` — `null`, `{ kind: 'powers', message, slots[] }`, or `{ kind: 'gameOver', outcome, player, automa, playerReserve, automaReserve }`

Rules that keep this working:

1. The engine never touches `document`, `localStorage`, `location`, or `setTimeout`.
2. Build the return value with `settle()` inside `rules.js`; never return a bare object.
3. `pending` drives which modal shows. Set it before returning; clear it (`pending = null`) when a command consumes it, or the modal never closes.
4. UI selection state (draw picks, screw counts, power toggles) lives in the component; the engine receives finished decisions via `confirmDraw`, `confirmScrews`, `confirmPowers`.
5. Automa turns are scheduled by the main thread (`scheduleAutoma` in `store.js`, 500 ms delay) after any settle where `state.activePlayer === 'automa'` and nothing is pending. Don't add timers to the engine.
6. State is restored from the URL hash via `restore(state)`, which re-derives the game-over payload when `S.gameOver`. Keep `version: 4` and the `foodDecks.length === 4` shape or saved games are dropped.

## Adding an engine command

1. Export the function in `js/engine/rules.js`, returning `settle()`.
2. Add it to `commands` in `js/worker/game-worker.js`.
3. Add it to `commands` in `localEngine()` in `js/engine-client.js`.
4. Add a wrapper to `actions` in `js/store.js`; call it from a component.

## Adding a component

1. Create `js/components/YourPanel.js` exporting a plain options object with a `template` string (no SFCs, no build step).
2. Import it into `App.js` and add it to `components`.
3. Read state through props only; mutations go through `actions`.
4. Reach for `CardFace.js` for anything showing a component card.

## Card data

`js/cards-data.js` is generated from `../wingspan-pocket-20260729.xlsx`:

```bash
python3 scripts/generate_pcparts_cards.py
```

Regenerating rewrites both `PC_GENERATED_CARDS` and `PC_GENERATED_GOALS`. Never edit the generated file by hand.

## Pitfalls already hit (don't reintroduce)

- **Vue proxies can't cross `postMessage`.** `engine-client.js` runs args through `toPlain()`; keep that or you get `DataCloneError`.
- **`App.js` must keep multiple roots.** Wrapping the template in a single `<div>` makes that div a flex item that sizes to min-content and breaks mobile layout (page grows to ~661 px on a 390 px screen).
- **`#app` is a flex column with `align-items: center`.** Any new full-width section needs `width: 100%` + `min-width: 0`.
- **New files must be added to `sw.js` `ASSETS` and `CACHE_NAME` bumped.** The service worker is cache-first; a stale cache looks exactly like a code bug.
- **Module ESM + workers need `http://`.** `file://` fails; use `python3 -m http.server` from the repo root.

## Verifying a change

```bash
cd .. && python3 -m http.server 8899
# then open http://localhost:8899/pcparts/
```

Smoke test the engine without a browser:

```bash
node --input-type=module -e "
import * as e from './pcparts/js/engine/rules.js';
let r = e.initGame('normal');
let n = 0;
while (r.state && !r.state.gameOver && n++ < 300) {
  if (r.pending?.kind === 'powers') { r = e.confirmPowers(r.pending.slots.map(s => ({ index: s.index, checked: true, choice: s.selected }))); continue; }
  if (r.pending?.kind === 'gameOver') break;
  const s = r.state;
  if (s.activePlayer === 'automa' || !s.canAct) { r = e.automaTurn(); continue; }
  const play = s.playOptions.find(o => o.canPlay);
  r = play ? e.playCard(play.index) : e.confirmDraw(s.drawBoard.decks.filter(d => d.count).slice(0, 2).map(d => ({ type: 'food', index: d.index })));
}
console.log(r.state.turn, r.pending?.kind, r.pending?.player?.total, r.pending?.automa?.total);
"
```

In the browser, check: setup → start → each of the three rig buttons → powers modal → game over → New Game → reload mid-game restores from the hash. Console must be clean.
