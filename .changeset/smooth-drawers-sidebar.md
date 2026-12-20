---
'@empty-tortilla/css-themes': patch
---

Motion that jumped now glides, in every theme.

- A drawer slides in from its edge. One on the right or at the bottom (on the left, when the
  page reads from the right) appeared all at once: focus moves into it as it opens, and the
  browser scrolled the overlay to show it.
- A sidebar folds and opens without anything jumping ahead of it. The toggle stayed put
  while the panel narrowed under it, then jumped to the middle; it now rides the panel's
  edge to the middle of the rail. The room before each row's text widens and narrows with
  the panel, the header's text is clipped away with the rows instead of vanishing first
  (where the browser can delay `display`), and the arrow turns.
- Clay and Terrazzo: a drawer no longer bounces past its edge, which opened a gap between it
  and the window, and in Clay the sidebar's width no longer overshoots. A dialog in the
  middle of the window still bounces.
