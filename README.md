# Matterhorn Pomodoro

A Pomodoro timer that runs in your browser. Each focus session takes you higher up one of the 14 eight-thousanders, and every finished session fills a square in a GitHub-style study log. The Matterhorn, Mont Blanc, Mount Fuji and Kilimanjaro are also waiting to be climbed.

No account, no backend, no tracking: your data stays in your browser. By default the app makes no external requests; the only exception is the optional **video sound** (see below), which loads a YouTube player when you turn it on.

Written in **TypeScript** and **CSS**, built with **Vite**. The build turns the TypeScript into plain JavaScript.

![png](matterhorn-pomodoro.png)

## Features

- Cycle of 4 focus sessions: **50 min** focus, **10 min** short break, **15 min** long break (configurable)
- **18 mountains**: Matterhorn (4,478 m), Mont Blanc (4,806 m), Mt Fuji (3,776 m), Kilimanjaro (5,895 m), then the
  **14 eight-thousanders** from lowest to highest: Shishapangma, Gasherbrum II, Broad Peak, Gasherbrum I, Annapurna,
  Nanga Parbat, Manaslu, Dhaulagiri, Cho Oyu, Makalu, Lhotse, Kangchenjunga, K2 and Mount Everest (8,849 m).
  Summit one to unlock the next.
- **Study log**: 53 weeks of squares; finished sessions light up today, click a past day to tick it by hand;
  streaks and totals. The current month is always labelled at the right end.
- **What did you study?**: when a focus session ends, a small box asks what it was about ("Bretton Woods").
  The last topic is pre-filled, so Enter keeps it; Skip or Esc closes it. Topics are saved with that day: hover a
  square to see them, and the study log shows "Studied today". They are included in the backup.
- **Checklist**: your own tasks ("Study AWS", "10 push-ups"). _Daily_ tasks return unchecked every morning,
  _Today_ tasks disappear after the day. Tick everything for the "Perfect day" badge.
- **Achievements**: 36 badges. "Climbing Beyond Possible" is for all 14 eight-thousanders; K2 4 times, Everest
  9 times and 52 eight-thousander summits in total each have their own badge, and all three together unlock a
  final one
- **Survives a reload**: the timer stores an absolute end time. A phase that ended while the page was closed
  counts if it ended up to 15 minutes ago; older than that it is not counted; state older than 12 h is dropped.
- **Survives a power cut or crash**: a running timer is saved every 5 s and marked when the page closes normally.
  If the page died without closing (computer switched off, battery died, browser crashed), the timer comes back
  **paused** with the time that was left, so no focus time is lost. The video sound also resumes where it was.
- **Installable and offline** (PWA): "Install app" in Chrome/Edge gives it its own window and taskbar icon.
- **Alerts** (opt-in): the button asks for notification permission only when clicked; it notifies only while
  the tab is in the background.
- **Backup**: export / import as JSON (merge, higher count wins) and a request for persistent storage
- **Versioned data** (schema v3) with automatic migration, and read-only mode if the data comes from a newer app
- Bell chimes and optional **brown noise** while focusing. Keys: `Space` start/pause, `R` reset, `B` brown noise, `V` video sound.
- **Video sound** (optional): plays a YouTube video as background sound while you focus, and pauses it when you pause or take a break. It is exclusive with brown noise and uses the same volume slider. To use another video, paste a YouTube link (or just its ID) into **Settings → Video**; it is saved with your settings and starts from the beginning. Clear the field to go back to the default video. The default is `DEFAULT_VIDEO_ID` in `src/config.ts`. Details: the player is only created the first time it is needed (no request to YouTube before that), it uses `youtube-nocookie.com`, and it stays visible in a panel, as YouTube's embed rules require (at least 200x200 px). It needs internet and an `http(s)` address, so it is disabled in the single-file build opened from `file://`, and the offline/PWA cache cannot cover it. YouTube/Google still receive the usual requests for the embedded player, so leave it off if you want zero external traffic.

## Develop

Use **Node.js 22.22 or newer** (or 24.15+). The unit-test tools (jsdom 31, Vitest 5) need it. Check with `node -v`.
On an older Node (20.19 and up) typecheck, lint and build still work, but `npm test` stops with a message that
explains this. To get a current Node without touching the system one, use
[nvm](https://github.com/nvm-sh/nvm): `nvm install 22 && nvm use` (the `.nvmrc` file says 22).

```bash
npm install
npm run dev           # local dev server with hot reload
npm run check         # typecheck + lint + format check + unit tests (what CI runs first)
npm test              # unit tests (Vitest + jsdom)
npm run test:e2e      # end-to-end tests in a real browser (Playwright)
npm run lint:fix      # fix lint problems
npm run format        # format all code with Prettier
npm run build         # production site in dist/
npm run build:single  # ONE self-contained file in dist-single/index.html (double-click it, works offline)
```

First time with the e2e tests: `npx playwright install chromium`.
If you already have Chrome: `CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.

**Troubleshooting.** If `npm test` says the tests need a newer Node, upgrade Node as above, then
`rm -rf node_modules && npm install`. (Underneath, the old Node lacks `zlib.createZstdDecompress`, which jsdom's
`undici` calls when it loads.)

TypeScript is pinned to 6.0.x on purpose: `typescript-eslint` does not support 6.1 or newer yet
(Dependabot is told to skip it; remove that rule in `.github/dependabot.yml` once it does).

## Publish with GitHub Pages

1. Push this repository to GitHub (branch `main`).
2. Settings, Pages, **Build and deployment: Source = GitHub Actions**.
3. `.github/workflows/deploy.yml` checks, tests, builds and deploys on every push to `main`.
   Pull requests run the same checks but do not deploy.
4. Your timer is live at `https://<your-user>.github.io/<repo-name>/`.

## Security

- **No runtime dependencies**: everything in `package.json` is a devDependency used at build time, so the
  published app ships only our own code and the Outfit font.
- **Content-Security-Policy** (in the built `dist/index.html`): scripts, styles, fonts, images and connections
  are allowed only from the site's own origin (the one exception is `frame-src` for `https://www.youtube-nocookie.com`, used by the optional video sound; no YouTube script runs in our page); objects, `<base>` and form posts are off. There are no inline
  styles or scripts, which is what makes such a strict policy possible. An e2e test proves that an injected
  inline script is blocked.
- **Untrusted input**: backups are size-limited, validated key by key, and task text is only ever inserted
  with `textContent`, never `innerHTML`.
- **Supply chain**: `package-lock.json` is committed and CI uses `npm ci`; CI runs `npm audit` and
  `npm audit signatures`; GitHub Actions are pinned to commit SHAs; the workflow token is read-only except in
  the deploy job; Dependabot opens weekly update PRs.
- Limit of a `<meta>` CSP: it cannot set `frame-ancestors`. If you serve the site yourself, send the CSP as
  a real HTTP header too.

## Project layout

```
index.html             page markup and the SVG scene
src/
  main.ts              entry point (CSS, init, service worker registration)
  app.ts               wires every module together
  types.ts             shared types
  storage.ts           versioned, defensive localStorage layer + migrations
  config.ts            settings            meta.ts       summits, achievements, flags
  state.ts             timer state         timer.ts      phases, persistence across reloads
  render.ts            clock, bar, climber scene.ts      mountains, trees, route
  peaks.ts             mountain data      himalaya.ts   the 14 eight-thousanders
  audio.ts             bells, brown noise  notify.ts     opt-in notifications
  video.ts             optional YouTube video sound (iframe + postMessage)
  studylog.ts          GitHub-style grid   achievements.ts, peakui.ts, todos.ts, backup.ts
  controls.ts          buttons and keys    events.ts     tiny event bus
  styles/              base, scene, hud, panels, responsive (CSS)
pwa/sw.js              service worker template (cache version + file list are filled in at build time)
public/                manifest, icons, font licence (copied as they are)
tests/                 unit tests (Vitest)
e2e/                   browser tests (Playwright)
vite.config.ts         build; also adds the CSP and writes the service worker
terminal/              the older terminal version (Python)
```

To change the data format: bump `DATA_VERSION` in `src/storage.ts` and add a function to `MIGRATIONS`.

## Licenses

Code: MIT (`LICENSE`). The bundled Outfit font: SIL Open Font License 1.1 (`public/OUTFIT-OFL.txt`).
