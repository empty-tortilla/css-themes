# Writing the stylesheets

How the component stylesheets, the demos and the themes in this repository are written. Read
it before adding a component or a theme: the build, the audits and every theme count on these
rules.

## What there is

```
src/base/_tokens.css          the contract: every custom property, with its default
src/base/<component>.css      one component's structure, written against the properties
src/themes/<id>/theme.json    a theme's name, credits and fonts
src/themes/<id>/theme.css     the properties it sets again, and rules that are not about one component
src/themes/<id>/<component>.css   its own rules for one component (optional)
site/demos/<component>.html   the markup the showcase renders for the component
```

A component is named as its attribute names it: the tag without `empty-tortilla-`
(`text-field`, `listbox-option`). One file per component, named after it, nothing else.

The build (`pnpm build`) makes, for each theme, one stylesheet with everything and one entry
per component that imports only what the component needs. That is why a file here holds one
component and nothing else: whatever you put in `select.css` is shipped to everyone who uses a
select, and to nobody who does not.

## A component stylesheet

### 1. Anchor every rule on the component

Every component renders one outer element that carries
`data-empty-tortilla-component-name="<name>"`, and inner elements that carry `data-part`.
The custom-element tag around them (`empty-tortilla-<name>`) is in the light DOM too.

```css
/* The tag: the box the page lays out. Display and size only. */
empty-tortilla-select {
  display: block;
}

/* The rendered element and its parts: the look. */
[data-empty-tortilla-component-name='select'] {
  [data-part='trigger-button'] { … }
}
```

- **No rule starts with a bare `[data-part='…']`.** Part names are shared between components
  (`panel`, `trigger`, `input`, `header`, `title`…): unanchored, a dialog's rule lands on a
  tooltip. Nest parts under the component's own selector.
- **A composite contains other components.** `[…='figure'] [data-part='title']` also matches
  the title of the empty state a figure composes. When a part name is shared with something
  the component composes, use the child combinator down from the root
  (`> [data-part='header'] > [data-part='title']`).
- **The tag is for layout, the rendered element for looks.** Set `display` on the tag (an
  unknown tag is `inline`): `block` for what fills its container (fields, cards, lists),
  `inline-block` for what sits in a line of text (buttons, badges). Give the rendered element
  `inline-size: 100%` when it should fill the tag. Leave a tag alone when the library already
  sets `display: contents` on it inline.
- Use native CSS nesting. No preprocessor, no `@import`, no `@layer`, no `!important`, no ids.
  (The build puts every file of rules in the package's one cascade layer, `empty-tortilla`,
  so that a page's own rules win over a theme; inside it the stylesheets sort among
  themselves by specificity and order, as they are written to. The demos and the showcase
  load the themes in that layer too.)

### 2. Only the contract's properties

Every colour, corner, shadow, size, font and duration comes from a custom property in
`src/base/_tokens.css`. No colour literals (`transparent` and `currentColor` are fine), no
`px` for what the contract names.

- Prefer the **family** properties over the raw palette: a button-like part reads
  `--et-button-*`, a box you type in `--et-field-*`, a floating panel `--et-popup-*`, a row in a
  list `--et-item-*`, a dialog `--et-modal-*`. A theme then changes every one of them in one
  place. The families and what belongs to each are listed in `_tokens.css`.
- If a component needs a value of its own that a theme might want to change, name it
  `--et-<component>-<thing>` and give it a fallback **where it is used**, built from the
  contract: `inline-size: var(--et-knob-size, 4rem)`. Do not edit `_tokens.css` for it.
- Private values, for variants: `--_bg`, `--_fg`… declared on the element that uses them (see
  `button.css`).
- Sizes: `rem` for type and for control dimensions, the `--et-space-*` steps for gaps and
  padding.
- Directions: logical properties only (`margin-inline`, `inset-inline-start`,
  `border-block-end`, `inline-size`). `translate` has no logical form: flip its inline part
  under `:dir(rtl)` when it matters.

### 3. States come from the component

- `data-state` on the outer element and on most parts (`open`/`closed`, `checked`, `disabled`,
  `invalid`, `readonly`, `selected`, `active`…). Some hold several tokens: match with `~=`.
- ARIA attributes the component writes (`aria-selected`, `aria-current`, `aria-disabled`,
  `aria-expanded`, `aria-pressed`) and native pseudo-classes (`:checked`, `:disabled`,
  `:placeholder-shown`).
- `[hidden]`: a rule that sets `display` on something the component hides must keep
  `&[hidden] { display: none; }`.
- Other attributes some components publish: `data-orientation`, `data-placement`,
  `data-level`, `data-open`, `data-no-animation`.
- Hover only on what can be used: `&[data-state='default']:hover`, or
  `:hover:not(:disabled, [aria-disabled='true'])`.
- Disabled: `opacity: var(--et-disabled-opacity)` and `cursor: not-allowed`.

### 4. Focus

The foundation gives every focusable element inside a component an outline in the ring
colour. Keep it. Adjust only where the box is wrong: a field's wrapper wears the ring for its
input (`:focus-within`, see `text-field.css`), a row in a list pulls the ring inside itself
(`outline-offset: calc(var(--et-ring-width) * -1)`). Never `outline: none` without a
replacement that forced-colors mode shows.

### 5. Motion

Time every transition and animation with `--et-duration-fast`, `--et-duration` or
`--et-duration-slow`, and ease it with `--et-ease`, `--et-ease-out` or `--et-ease-spring`:
reduced motion is switched off in one place by those. Name keyframes
`et-<component>-<what>`. Something that must keep moving to mean anything (a spinner) says so
in a comment and slows down under `prefers-reduced-motion` instead of stopping.

What is held to an edge of the window (a drawer) or is the page's layout (a sidebar's width)
never goes past where it stops: past an edge a gap opens, past a width every line beside it is
set twice. A theme whose `--et-ease` or `--et-ease-out` overshoots gives those a curve of its
own without the overshoot, `--et-theme-ease-steady` (see `clay`).

### 6. Variants, tones and sizes

A headless component has no "primary". A theme's vocabulary is three attributes **on the
tag**, the same under every theme:

| Attribute      | Values                                                           | For                                             |
| -------------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| `data-variant` | `primary`, `soft`, `ghost`, `danger` (none: secondary)           | buttons and what is built from them             |
| `data-tone`    | `accent`, `success`, `warning`, `danger`, `info` (none: neutral) | badges, chips, alerts, status, progress, meters |
| `data-size`    | `sm`, `lg`                                                       | anything with controls in it                    |

`data-size` needs nothing from a component: the foundation sets the control properties again
for the subtree, on a component's tag and on anything inside what a component renders
(`data-et-size` does the same from any element of the page). A theme whose fields or tabs
keep steps of their own sets `--et-field-height-sm`, `--et-field-padding-lg`,
`--et-tab-height-sm` and the like beside its other properties: it never writes a rule for
`[data-size]`, which would reach the page's own elements. A component that has a prop of its own for the same thing (an alert's
`variant`, an empty state's `status`) is styled from what that prop renders, and takes
`data-tone` as well where the prop does not exist.

Tones set private values on the rendered element:

```css
empty-tortilla-badge {
  &[data-tone='success'] > [data-empty-tortilla-component-name='badge'] {
    --_bg: var(--et-success-soft);
    --_fg: var(--et-success-fg);
  }
}
```

### 7. What a component composes

A select draws its panel through a popover and its rows through a listbox. Their stylesheets
are theirs: never edit another component's file, and never restyle another component for
everyone. Say what yours does differently, in your file, under your root, with a selector
that is more specific than the one it overrides:

```css
[data-empty-tortilla-component-name='select'] {
  /* The list fills the panel: no padding around it, no border of its own. */
  [data-empty-tortilla-component-name='popover'] > [data-part='panel'] {
    padding: 0;
  }
  [data-empty-tortilla-component-name='listbox'] {
    border: 0;
  }
}
```

What a page slots in (an accordion's items, a menu's items, a tab's panels) is a tag of its
own with a file of its own.

### Recipes

The same kinds of thing are drawn the same way everywhere. Copy the declarations; they read
the family's properties, so a theme moves them together.

**A button-like part** (a `<button>` that is a part: a dialog's confirm, a pagination's page):

```css
display: inline-flex;
align-items: center;
justify-content: center;
gap: var(--et-control-gap);
min-block-size: var(--et-control-height);
margin: 0;
padding: 0 var(--et-control-padding);
border: var(--et-button-border-width) var(--et-button-border-style) var(--et-button-border-color);
border-radius: var(--et-button-radius);
background: var(--et-button-bg);
box-shadow: var(--et-button-shadow);
color: var(--et-button-fg);
font: inherit;
font-size: var(--et-control-font-size);
font-weight: var(--et-button-font-weight);
line-height: var(--et-leading-tight);
letter-spacing: var(--et-button-tracking);
text-transform: var(--et-button-transform);
cursor: pointer;
transition:
  background-color var(--et-duration-fast) var(--et-ease),
  border-color var(--et-duration-fast) var(--et-ease),
  box-shadow var(--et-duration-fast) var(--et-ease);
&:hover:not(:disabled, [aria-disabled='true']) {
  border-color: var(--et-button-hover-border-color);
  background: var(--et-button-hover-bg);
  box-shadow: var(--et-button-hover-shadow);
}
&:active:not(:disabled, [aria-disabled='true']) {
  background: var(--et-button-active-bg);
  box-shadow: var(--et-button-active-shadow);
}
&:disabled,
&[aria-disabled='true'] {
  opacity: var(--et-disabled-opacity);
  cursor: not-allowed;
}
/* The one that confirms reads the primary properties instead:
   --et-button-primary-bg / -fg / -border-color / -shadow / -hover-bg / -active-bg. */
```

**An icon button** (close, previous, next, clear, a stepper's arrows):

```css
display: inline-grid;
place-items: center;
flex: none;
inline-size: var(--et-icon-button-size);
block-size: var(--et-icon-button-size);
margin: 0;
padding: 0;
border: var(--et-icon-button-border);
border-radius: var(--et-icon-button-radius);
background: var(--et-icon-button-bg);
box-shadow: var(--et-icon-button-shadow);
color: var(--et-icon-button-fg);
font: inherit;
line-height: 1;
cursor: pointer;
transition:
  background-color var(--et-duration-fast) var(--et-ease),
  color var(--et-duration-fast) var(--et-ease);
&:hover:not(:disabled, [aria-disabled='true']) {
  background: var(--et-icon-button-hover-bg);
  color: var(--et-icon-button-hover-fg);
}
&:active:not(:disabled, [aria-disabled='true']) {
  background: var(--et-icon-button-active-bg);
  box-shadow: var(--et-icon-button-active-shadow);
}
&:disabled,
&[aria-disabled='true'] {
  opacity: var(--et-disabled-opacity);
  cursor: not-allowed;
}
```

A part that renders no icon of its own (an empty `<button>`, or one holding a character) gets
its glyph from the stylesheet: a `::before` cut with `clip-path`, or two borders of a small
box turned 45 degrees for a chevron, in `currentColor`. Never an image with a colour in it.

**A field box** (what is typed or picked sits in it): see `text-field.css`,
`[data-part='input-wrapper']` and `[data-part='input']`. A trigger that looks like a field (a
select's, a date picker's) takes the wrapper's declarations on the button itself.

**A popup panel**: the popover draws it (`popover.css`). In your component, only what
differs.

**An item** (a row in a list): see `listbox-option.css`.

**A modal panel**:

```css
border: var(--et-modal-border);
border-radius: var(--et-modal-radius);
background: var(--et-modal-bg);
box-shadow: var(--et-modal-shadow);
color: var(--et-modal-fg);
/* its scrim */
background: var(--et-overlay);
backdrop-filter: var(--et-overlay-backdrop);
z-index: var(--et-z-overlay); /* the panel: var(--et-z-modal) */
```

**A title and a description** (of a dialog, a card, an alert, an empty state):

```css
/* title */
margin: 0;
color: inherit;
font-family: var(--et-title-font);
font-size: var(--et-title-font-size);
font-weight: var(--et-title-font-weight);
line-height: var(--et-leading-tight);
letter-spacing: var(--et-title-tracking);
text-transform: var(--et-title-transform);
/* description */
margin: 0;
color: var(--et-description-fg);
font-size: var(--et-description-font-size);
line-height: var(--et-leading);
```

**Helper and error text** that a component renders itself (not through a field):
`--et-helper-fg`, `--et-helper-font-size`, `--et-error-fg`.

**A card-like container**: `--et-card-bg`, `--et-card-border`, `--et-card-radius`,
`--et-card-shadow`, `--et-card-padding`.

## A demo

`site/demos/<component>.html` is a fragment: the tags as a page would write them.

- **No class props and no styles on a component.** Not `outer-class`, not `style`. The
  point of the demo is that the theme does all of it. `data-variant`, `data-tone` and
  `data-size` are the theme's vocabulary and are welcome.
- Layout comes from a few classes on plain elements (`site/src/preview/preview.css`):
  `demo-section` with a `demo-title` caption, `demo-row` (side by side, wrapping; add `start`
  or `end` to align), `demo-stack` (one under the other), `demo-grid` (equal columns),
  `demo-narrow` / `demo-medium` (a measure; these two may also go on a component's tag, which
  is its layout box), `demo-room` (space for something that opens; `tall` for more),
  `demo-box` (a stand-in for content), `demo-text` (a paragraph).
- Show the component as it is used: its default, its variants or tones, its sizes when they
  matter, and its states (selected, invalid, read-only, disabled, loading, empty).
- Something that opens is shown **open**, so the page shows the part that needed styling: use
  the component's own `open` / `default-open` where it has one. A modal that would cover the
  whole frame is opened by a button instead, and the demo says so in the caption.
- Real words, not lorem ipsum: orders, menus, tables and staff of a taquería are the running
  example.
- What markup cannot say (rows for a table, options as data) goes in one
  `<script type="module">` at the end of the fragment. Give the elements it needs an id that
  starts with `demo-`.
- Icons: `<empty-tortilla-icon icon="lucide:<name>" size="16">`; every Lucide icon is
  available in the showcase.

## Looking at it

```bash
pnpm dev                                      # the site, on http://localhost:5190
node scripts/shot.mjs select                  # shots/select--tortilla--light.png
node scripts/shot.mjs select --scheme dark
node scripts/shot.mjs select --theme <id>
node scripts/shot.mjs select --click "[data-part='trigger-button']"   # after a click
node scripts/shot.mjs select --focus "[data-part='trigger-button']"   # with the keyboard's ring
node scripts/shot.mjs @core --theme <id> --width 1500   # a sheet of components, side by side
node scripts/build.mjs --check                # parses every stylesheet
```

The sheets, which together show every component: `@core`, `@forms`, `@pickers`, `@inputs`,
`@overlays`, `@data`, `@display`, `@nav`, `@feedback` (they are listed in
`site/src/preview/component.ts`).

A component is done when it reads well in the light and the dark scheme, with the keyboard's
focus on it, at 360 px wide (`--width 360`), and its open, selected, invalid and disabled
states all look meant.

## A theme

`src/themes/<id>/` holds `theme.json`, `theme.css` and any number of `<component>.css`.

- `theme.css` sets properties in one `:where(:root, [data-et-scope]) { … }` block, spelled
  exactly so (the build refuses `:root { --et-… }`), and holds only rules that are not about
  one component (how selected text is marked, a page texture, a `@keyframes`). The selector
  is the one `_tokens.css` uses: it is what lets a page set a property on one region
  (`data-et-scope`) and have everything written in terms of it follow.
- Nothing reaches an element that is not the library's. A theme is added to pages with a
  look of their own, so every selector is anchored on what a component renders, on an
  `empty-tortilla-…` tag, or on an attribute of the package's (`data-et-…`): never `body`,
  `html`, a bare `::selection`, a bare `[hidden]` or `[data-state]`, or an element that only
  comes after a component (`+`, `~`) or only has one in it (`:has()`). The root is given
  `--et-*` properties and nothing else. `pnpm audit:scope` reads every selector of every
  built theme and fails on one that is not; `pnpm test:consumers` puts each theme on a plain
  page and compares every property of every element.
- The page's own look is asked for with `data-et-page`, so that is where a page texture
  goes: `:where([data-et-page]) { background-image: … }`. Selected text is marked on that
  page and inside the components, with the selector every theme uses:
  `:where([data-et-page], [data-et-page] *, [data-empty-tortilla-component-name],
[data-empty-tortilla-component-name] *)::selection`.
- A scrollbar is drawn once, by the shared rule in `_tokens.css`, from the
  `--et-scrollbar-*` properties: for what scrolls in a component, on a `data-et-page` page,
  and for that page's window. A theme sets the properties in `theme.css` (thumb, track,
  their pictures and inset shadows, the arrow buttons, the corner) and writes no
  `scrollbar-color`, no `scrollbar-width` and no `::-webkit-scrollbar` part anywhere; neither
  does a component, apart from hiding a bar altogether. The standard properties switch the
  drawn bar off wherever they are set, which is how every bar used to be a thin grey strip.
  `--et-scrollbar-thumb` and `--et-scrollbar-track` stay plain colours, because the standard
  properties are the fallback and take nothing else. A theme never sets
  `--et-scrollbar-size`: every theme's bar is as thick, so a layout that fits in one fits in
  all (`pnpm audit:themes` refuses all three).
- A box that scrolls inside round corners says how round with `--et-scrollbar-round` (its
  own radius, or that of the frame it fills), and the bar stops short of them. That sum
  needs one length: a theme whose corners are two radii each, or four different ones, sets
  `--et-scrollbar-margin` instead, which every bar then keeps clear at both ends. An arrow
  button stands in the very corner and no margin moves it, so a theme with round boxes has
  no arrow buttons.
- A scrollbar stands at the inside of its box's border, over anything drawn inside that
  edge. A theme that draws a frame inside a panel's edge with inset shadows says how deep
  with `--et-modal-inset` (a dialog's scrollbar and a command palette's stand inside it) and
  with `--et-popup-inset` (the list that fills a select's, a combobox's, a time picker's
  popup). For any other box that scrolls flush inside such a frame, the theme pads the box
  by the frame's depth, or draws the frame as a border.
- What a stylesheet names for the whole page starts with `et-`: `@keyframes et-…`,
  `container-name: et-…`, `anchor-name: --et-…`, a counter. No `@font-face`, no `@property`.
- A custom property a stylesheet keeps to itself is `--_et-<name>` (`--_et-pad`,
  `--_et-tone`), never a bare `--_pad`: custom properties are inherited by whatever a page
  slots into a component, another library's elements included, and a bare name is one they
  may be reading too.
- A rule about a component goes in the file named after that component, anchored as above.
  It comes after the component's own stylesheet, so the same selector wins.
- Colours are `light-dark()` pairs: every theme has a light and a dark rendering. Which one
  shows is the page's choice (`data-et-scheme`, or `color-scheme`), so a theme never sets
  `color-scheme` itself: a theme at home in the dark is one whose dark values were drawn first.
  `pnpm audit:contrast` checks the pairs listed at the top of `_tokens.css`.
- A theme names fonts and never loads them. `theme.json` lists the stylesheets that do
  (`fonts`), for the showcase and for the guides. A stack names the families listed there
  and ends in generic keywords (`system-ui`, `ui-monospace`, `ui-rounded`, `serif`…), and
  names nothing else: a face the page was never told to load is a different look on every
  machine, and a proprietary one is not a theme's to name (`pnpm audit:themes` refuses both).
  The families listed are openly licensed, and `fontNote` says under which licence.
- A theme names no one. No company, brand, product or person appears in any of its files,
  comments included, and its own name is not one either. What it takes after is said in
  general words in `inspiredBy` ("a ride-hailing company's design system"), and it takes the
  idea of a look only: colours of its own, not the original's published values, no logos, no
  artwork. The one exception is a theme built on an open-source colour scheme: it keeps the
  scheme's values, credits it by its project name, and adds the notice its licence asks for
  to `THIRD-PARTY-NOTICES.md`.
- Start with the properties. Write a component rule only for what properties cannot say: a
  pseudo-element, a clip-path, a different layout. `pnpm properties` lists the properties
  single components read beyond the contract (`--et-slider-length`, `--et-alert-tint`…).
- A length is written with its unit, zero too: `--et-radius: 0px`. The shared stylesheets do
  sums with these, `calc(0 + 4px)` is not a length, and the declaration it is in is dropped
  whole (`pnpm audit:themes` refuses the ones that matter).
- A value the theme uses in many places (an ink colour, a bevel, a glow) is a property of
  its own named `--et-theme-<thing>`, set in `theme.css` and read by the theme's files. Any
  other `--et-*` name nothing reads is refused as a typo (`pnpm audit:themes`).
- A theme that draws its edges with shadows or backgrounds gives real borders back under
  `@media (forced-colors: active)`, where shadows are dropped (see `bevel/theme.css`).
- An animation of the theme's own stops under `@media (prefers-reduced-motion: reduce)`.
  Everything timed with the contract's durations already does.
- A block that is always light (a white sheet of paper on a dark page) sets the colours it
  needs itself. It cannot say `color-scheme: light`: that holds as written and not in a build
  that lowers `light-dark()`, where the properties were worked out at the root.
- Contrast is measured, 4.5:1 for text and 3:1 for the shapes a control is recognised by.
  Where a shape is drawn by something a colour does not say (a bevel, an ink border), the
  theme explains the pair in `theme.json`, and the audit lists it as explained:
  `"contrastNotes": { "check-checked-bg on bg": "A white box in a two-pixel sunken bevel…" }`.
  Text is never excused, and a note for a pair that is not short is refused.
- Two finished themes to read first: `bevel` (a desktop: bevels, title bars) and
  `brutal` (a movement: ink borders, hard shadows, web fonts).

What a property reaches is wider than its name, and these have caught most themes once:

- A floating panel, a sheet and an alert dialog are dialogs: what a theme does to the modal
  panel, they get.
- `--et-check-*` draw the checkbox and also the boxes in table rows, tree items, transfer
  lists and select options. `--et-check-mark` is the stepper's done mark too; the tick of a
  chosen row in a list is `--et-item-check-mark`.
- A row that fills with a strong colour when it is under the pointer or chosen takes the
  focus ring, its quiet text and a check box's edge with it. Three properties bring them
  back, each usually set to `currentColor`: `--et-item-ring`, `--et-item-filled-subtle-fg`,
  `--et-item-check-border-color`.
- In a mention list, a command palette, a rich-text menu and a combobox, `aria-selected` is
  where the keyboard is, not what was chosen: it takes the hover look, not the selected one.
- A pill radius makes capsules of everything that groups (button group, input group, toggle
  group, pagination): look at them before keeping it.
- The separator is the one in menus, menubars and toolbars too.
- The colour picker's strips are sliders: a rule a theme writes for its slider reaches them
  unless it leaves them out (see `groove/slider.css`).
- A table header with a fill of its own sets `--et-table-header-fg` and
  `--et-table-header-active-fg` (the sorted heading); the footer takes the header's.
- A theme that paints a part the shared stylesheet also colours (a table's footer, a toast)
  sets that part's text colour with it.

```json
{
  "name": "Graphite",
  "summary": "One sentence on what it looks like.",
  "inspiredBy": "What it takes after, in general words and naming no one.",
  "group": "Design systems",
  "tags": ["sharp", "dense"],
  "fonts": ["https://fonts.googleapis.com/css2?family=…&display=swap"],
  "fontNote": "The families and their licences.",
  "order": 10
}
```
