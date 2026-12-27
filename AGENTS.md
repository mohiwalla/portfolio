# Portfolio

- Use Kamal’s current GitHub portrait as the reference for the character in the
  valley. Older social photos show an outdated haircut.
- Keep the existing public paths for the logo and résumé. Old profile links
  point to those files directly. The current PDF predates Decillion, so check
  its content before featuring it again.
- Use UI SDK for interactive controls and the local shadcn components where
  appropriate. Keep the two UI SDK packages on the same version, and list each
  UI SDK entry point in `optimizeDeps` or the dev server loads a second React.
- Section ids (`work`, `yap`, `prox`, `dino`, `lab`, `hood`, `contact`) are public
  links. Their order must match `CHAPTERS` in `src/world/link.ts`, `SHOTS` in
  `src/world/path.ts` and the `data-chapter` numbers. The camera, panels and
  trail all share that index.

## The valley

- Make every surface with `ink()`. The outline, fog and shadow passes read the
  normal and flag it writes, so a stock Three.js material shows up without
  outlines and can paint garbage over the sky.
- Night is plum and amber. Kamal rejected blue nights.
- `dark` hours in `SHOTS` are often negative on purpose. Pulling the sun down in
  the first view has to run the clock backwards, or the sun climbs instead.
- Words from the ridge to the “hood” chapter are cream in day and night. The mist
  behind them turns to dusk in `World.update`. Change both together or the text
  disappears.
- Check `SHOTS` in both framings after moving anything in `PLACES`. Upright
  screens use `tall`, and trees are kept out of the shots by `clear()` in
  `src/world/trees.ts`.
- The dinosaur stands still and the land moves. `uRun` slides grass, soil and trees
  inside `lane()` (ink.ts), and `lane.ts` moves the hills. The ridge must stay the
  same height all along z, and nothing static may be tall behind it, or the
  illusion breaks. Kamal noticed at once when the background stood still.
- Don't let the game's buttons change layout on pointer down. The tap then lands
  on whatever moved under the finger, which once opened an outside link.
- Never share scratch math objects between things that animate. A leftover leaf
  rotation once tipped over every key that was pressed.
- One scroll plays one whole flight at its own pace, whatever its speed. Kamal
  asked for this after a fast snap hid that the valley is one connected place.
  Durations come from distance and turning in `path.ts`; `src/lib/journey.ts`
  plays them and ignores trackpad momentum.
- Scrolling on from the desk dives through the screen and jumps to the top. The
  first and last entries in `SHOTS` must frame the same view or the cut shows.
- Keep `World.warm()`. It compiles and draws everything once behind the splash.
  Without it the first visit to a chapter froze for up to 380 ms on an M4 while
  shaders compiled.
- The splash lives inline in `index.html` and may only animate transform and
  opacity. The main thread is busy building the valley at that point, so any
  other animation freezes. Kamal rejected a blurry still picture as a loading
  state, so don't show stand-ins for the scene.
- `src/lib/splash.ts` lands the face and cat on `.wordmark img` and `.walker`.
  Rename or restyle those and check the landing.
- `world.calm` (reduced motion) must keep cutting between chapters, and the page
  must stay readable with no WebGL at all. The tests cover both.
