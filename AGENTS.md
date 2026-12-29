# static-tools

Static, dependency-free browser toys hosted on GitHub Pages. One folder per tool, each opening from its own `index.html`.

## Rules for this repo

1. **No build step.** No bundler, no npm install, no transpiling. Vanilla HTML/CSS/JS or a vendored library file.
2. **No CDN at runtime.** Third-party code is vendored (for example `pcparts/vendor/vue.esm-browser.prod.js`) so the app works offline behind the service worker.
3. **Every new asset goes into `sw.js`.** Add the path to `ASSETS` and bump `CACHE_NAME`, or returning visitors get stale files.
4. **New tools get a link** in the root `index.html` next to the existing tool buttons.
5. **Relative paths only.** The site is served from a subpath, so never start a URL with `/`.

## Layout

| Path | Tool |
| --- | --- |
| `index.html` | Hub page with links + scoundrel leaderboard |
| `scoundrel/` | Card game, single HTML file |
| `the-mind/` | Card game, single HTML file |
| `mint-works/` | Board game, single HTML file |
| `split-flap/` | Split-flap display, single HTML file |
| `mini-rogue/` | Mini Rogue dungeon crawler, single HTML file |
| `mutuo/` | Italian mortgage simulator with IRPEF deduction calculator, HTML + ES module |
| `pcparts/` | Wingspan Pocket rig builder — Vue 3 + Web Worker, multi-file |
| `sw.js` | Service worker, cache-first |
| `manifest.json` | PWA manifest |
| `scripts/` | Python generators (not shipped to the browser) |

## Sub-project docs

- [`pcparts/AGENTS.md`](pcparts/AGENTS.md) — architecture, engine contract, worker protocol, pitfalls, verification steps

## Serving locally

```bash
python3 -m http.server 8899
# http://localhost:8899/
```

`file://` fails for `pcparts/` (ES modules + workers); the single-file tools also expect the service worker to be reachable.
