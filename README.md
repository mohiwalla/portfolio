# mohiwalla.com

Kamaljot Singh’s portfolio, built with React, TypeScript, Vite and Framer Motion.

## Run locally

```sh
bun install
bun run dev
```

## Check the site

```sh
bun run lint
bunx playwright install --with-deps chromium webkit
bun run test
```

Playwright builds the production site and starts a temporary preview on port
4193. It checks navigation, the theme, product links, interactive demos, the
missing-page route and responsive widths.

For a standalone production preview, run `bun run build` and `bun run preview`.
The static output goes to `dist/`.

## Editing

- Edit the introduction and projects in `src/components/work.tsx`, examples in
  `src/components/demos.tsx` and experiments in `src/components/lab.tsx`.
  Profile and contact URLs live in `src/lib/config.ts`.
- The illustrated scenes, social card, project artwork and GitHub portrait
  live in `public/art/`. The Dino 3D camera uses 6 × 6 frame sheets captured
  in the game’s light and dark modes. The cloud
  illustration and product icons come from the respective project sites.
- Edit the desk interactions in `src/components/desk.tsx`, the second-cursor
  example in `src/components/agents.tsx` and build notes in `src/components/notes.tsx`.
- DM Sans and Silkscreen are self-hosted under the SIL Open Font License. See
  `public/fonts/DM-Sans-OFL.txt`, `public/fonts/Silkscreen-OFL.txt` and `public/marks/NOTICE.txt` for credits.
