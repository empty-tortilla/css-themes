# @empty-tortilla/css-themes

## 0.1.1

### Patch Changes

- 4f0304b: Motion that jumped now glides, in every theme.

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

## 0.1.0

### Minor Changes

- 901bf1a: The first release.

  - Themes for every component of `@empty-tortilla/core` 0.0.1, each as one stylesheet
    (`<theme>.css`, `<theme>.min.css`) and as one entry per component (`<theme>/<component>.css`,
    `.js` and `.scss`) that brings only what the component needs.
  - The contract: every look is a set of `--et-*` custom properties (`<theme>/tokens.css`),
    with a light and a dark value for each colour, and `data-et-scope` to change them for one
    part of a page.
  - Nothing but the components: every rule is anchored on what the library renders, on an
    `empty-tortilla-…` tag or on a `data-et-…` attribute of the package's own, so a theme
    changes no other element of a page it is added to, and gives the root custom properties
    and nothing else. `@keyframes`, containers, counters and anchors are named `et-…`.
  - `data-et-scheme` on the root, or beside `data-et-scope`: `"auto"` follows the operating
    system, `"light"` and `"dark"` pin a scheme. Without it a theme is light, as the page is.
    It holds in builds that rewrite `light-dark()` for older browsers, where an inline
    `color-scheme` does not.
  - `data-et-page` on `<body>`, for the theme's own page: its ground, text colour, type,
    selection and scrollbars.
  - Scrollbars in each theme's own style, for what scrolls inside a component and for a
    `data-et-page` page and its window: thumb, track and, in the themes that have them, a
    square arrow button at each end, all drawn from `--et-scrollbar-*` properties. Every
    theme's bar is as thick (`--et-scrollbar-size`), so a layout fits in all of them alike.
    `--et-scrollbar-round` keeps a bar out of round corners, and `--et-scrollbar-margin` does
    it for a whole theme.
  - A dialog, a sheet and an alert dialog scroll their content and nothing else: the header and
    the actions stay in place, and the scrollbar stands between them, inside the panel's edge.
    `--et-modal-inset` is for a theme that draws a frame inside that edge, and
    `--et-popup-inset` the same for a popup a list fills.
  - One cascade layer, `empty-tortilla`, round every rule in the package: a page's own rules
    win over a theme whatever their selectors and wherever they are loaded, and a reset in a
    layer named first stays under it.
  - The theme vocabulary: `data-variant`, `data-tone` and `data-size` on a component's tag, and
    `data-et-size` on any element to size the controls inside it.
  - `npx @empty-tortilla/css-themes <theme> <component…>`: the imports a stylesheet needs for a
    set of components, each file once, for tools that repeat a shared `@import`.
  - `themes.json` and `components.json`: the themes and the files of each component, as data.
  - The showcase, the demo site and the guides at <https://css-themes.empty-tortilla.com/>.
