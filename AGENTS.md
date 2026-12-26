# Portfolio

- Use Kamal’s current GitHub portrait as the reference for the avatar and the
  character in the landscape. Older social photos show an outdated haircut.
- Keep the day and night artwork aligned in both orientations. The portrait
  images recompose the scene so a narrow phone still shows Kamal and the cat.
  The landscape is anchored to the bottom. Its top row matches the CSS sky
  color so tall phones can extend the sky without a seam.
- Keep the existing public paths for the logo and résumé. Old profile links
  point to those files directly. The current PDF predates Decillion, so check
  its content before featuring it again.
- The computer screen is a 300 × 186 opening at (94, 72) in the 488 × 392
  illustration. Keep the aspect ratio and bezel offsets in stage.css in sync
  with the artwork or the landscape will detach from the screen on scroll.
- Use UI SDK for interactive controls and the local shadcn components where
  appropriate. Keep the two UI SDK packages on the same version.
- Keep Kamal, the cat, their shadow and the oak on the same moving canvas.
  Independent pixel rounding makes the shadow slide under the tree. Only the
  distant landscape gets a different parallax rate. The dark paint behind
  the screen must match its rim or the rounded corners expose the page.
