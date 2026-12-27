# mohiwalla.com

Kamaljot Singh’s portfolio: one continuous walk through a pixel art valley, drawn live in the browser. Scrolling moves a camera between eight places while the day passes. Built with React, TypeScript, Vite and Three.js.

## Run locally

```sh
bun install
bun run dev
```

In development the running scene is on `window.valley`. For example, `valley.hour` is the time of day and `valley.at` is the current chapter.

## Check the site

```sh
bun run lint
bunx playwright install --with-deps chromium webkit
bun run test
```

The tests build the site and use a preview server on port 4193. They cover every project demo, keyboard control, the night setting, scroll settling, screen sizes and the plain page people get without WebGL.

## Where things live

| Path | What it does |
| --- | --- |
| `src/components/chapters.tsx` | The words, links and demos for each place |
| `src/lib/journey.ts` | Turns a scroll, swipe or key into one flight |
| `src/components/stage.tsx` | Pointer and keyboard input, and the frame loop |
| `index.html`, `src/lib/splash.ts` | The splash, and how it turns into the logo |
| `src/world/path.ts` | Camera stops, framing for wide and upright screens, and the hour at each stop |
| `src/world/world.ts` | The renderer and everything that updates each frame |
| `src/world/ink.ts` | The one material every surface uses |
| `src/world/post.ts` | Outlines, fog, light shafts, mist and the pixel grid |
| `src/world/sky.ts` | Colors for the whole day, keyed by hour |
| `src/world/land.ts`, `trees.ts`, `places.ts`, `friends.ts`, `stars.ts`, `room.ts` | The valley and what is in it |
| `src/world/ridge.ts`, `lane.ts` | The dinosaur game, and the country that rolls past it |
| `src/world/audio.ts` | Synthesized sound. Off until the visitor turns it on |

There are no model or texture files. The desk loads one image, the photo in `public/art/kamal-on-bike.webp`. `day.webp` and `night.webp` are backgrounds for browsers without WebGL.

## Fonts and marks

Jersey 25 and DM Sans are self-hosted under the SIL Open Font License. See `public/fonts/*-OFL.txt`, and `public/marks/NOTICE.txt` for logo credits.
