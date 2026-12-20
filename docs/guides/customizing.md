# Making a theme yours

Every theme is the same structural stylesheets driven by one list of custom properties. Change
a property and everything written in terms of it follows.

## The properties

They are all named `--et-*`, and `base/_tokens.css` in the package lists every one with a
comment. The ones most worth knowing:

| Properties                                                             | What they are                                               |
| ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| `--et-bg`, `--et-surface`, `--et-subtle`, `--et-muted`                 | The page, and the three steps above it                      |
| `--et-fg`, `--et-fg-muted`, `--et-fg-subtle`                           | Text                                                        |
| `--et-line`, `--et-line-strong`                                        | Separators, and the edge of a control                       |
| `--et-accent`, `--et-on-accent`, `--et-accent-soft`, `--et-accent-fg`  | The accent as a fill, the text on it, its tint, and as text |
| `--et-danger`, `--et-success`, `--et-warning`, `--et-info`             | The tones, each with the same four                          |
| `--et-font`, `--et-font-heading`, `--et-font-mono`                     | Type                                                        |
| `--et-radius-sm`, `--et-radius`, `--et-radius-lg`                      | Corners                                                     |
| `--et-border-width`, `--et-shadow-sm`, `--et-shadow`, `--et-shadow-lg` | Edges and depth                                             |
| `--et-control-height`, `--et-control-padding`                          | The size of every control                                   |
| `--et-ring`, `--et-ring-width`, `--et-ring-offset`                     | The focus ring                                              |
| `--et-duration`, `--et-ease`                                           | Motion                                                      |

Then a family for each kind of thing, for when one kind should differ: `--et-button-*`,
`--et-field-*`, `--et-check-*`, `--et-switch-*`, `--et-card-*`, `--et-popup-*`, `--et-item-*`,
`--et-modal-*`, `--et-tooltip-*`, `--et-badge-*`, `--et-tab-*`, `--et-table-*`.

## The whole page

Set properties on `:root`, anywhere: before or after the theme, in any file. The themes set
theirs with no specificity and inside a cascade layer, so yours win.

```css app.css
@import '@empty-tortilla/css-themes/tortilla.css';

:root {
  --et-accent: light-dark(#7a3cff, #b79bff);
  --et-on-accent: light-dark(#fff, #1b0a3d);
  --et-radius: 2px;
  --et-font: 'Inter', system-ui, sans-serif;
}
```

A colour is a `light-dark()` pair: the first value is used on a light page, the second on a
dark one. One value is fine too, and is then the same in both.

## One part of the page

Many properties are written in terms of others: a primary button's background is
`var(--et-accent)`. A `var()` is worked out on the element that declares it, so setting
`--et-accent` on a `<section>` would not reach the buttons inside, which inherit a background
already worked out at the root.

Put `data-et-scope` on the element. The themes declare their whole list again there, so a
change made on it reaches everything written in terms of it:

```html index.html
<section data-et-scope class="checkout">
  <empty-tortilla-button data-variant="primary" label="Pay now"></empty-tortilla-button>
</section>
```

```css app.css
.checkout {
  --et-accent: light-dark(#b3261e, #ff8a7a);
  --et-control-height: 3rem;
}
```

A scope starts again from the theme: it does not inherit a change made on a scope around it.
It does keep the colour scheme of what it is in, until it carries `data-et-scheme` itself.

## Light, dark, and a switch

A theme never sets a colour scheme on a page by itself: it is light until the page asks, and
`data-et-scheme` on the root is how. `auto` follows the operating system, `light` and `dark`
pin one. To let a person choose, set it from a control:

```js theme-switch.js
const root = document.documentElement;

// 'light' or 'dark'. Anything else follows the operating system again.
root.dataset.etScheme = choice === 'light' || choice === 'dark' ? choice : 'auto';
```

And beside `data-et-scope` on one element, for a dark panel on a light page:

```html index.html
<aside data-et-scope data-et-scheme="dark">…</aside>
```

The attribute is `color-scheme` and nothing more. A rule in your stylesheet that sets
`color-scheme` does the same, on the root or on an element that carries `data-et-scope`. An
inline style does not everywhere: `style="color-scheme: dark"`, or `style.colorScheme` set from
a script, changes nothing in a build that rewrites `light-dark()`, and Vite's production build
is one. [Older browsers](./older-browsers.md) says why.

## What a theme leaves alone

Everything that is not the library's. Each rule in the package finds its elements by
something only the library or the package writes:

- `data-empty-tortilla-component-name`, on what a component renders, and what is inside that;
- an `empty-tortilla-…` tag;
- an attribute of the package's own, which you add where you want it: `data-et-scope`,
  `data-et-scheme`, `data-et-page`, `data-et-size`.

So a theme added to a page with a look of its own, or with another library's components on
it, changes neither. A `<button>` of yours stays yours, an element of yours that happens to
carry `data-state`, `data-part`, `data-size` or `hidden` is not touched, and the root is given
custom properties and nothing else: no colour scheme, no font, no background.

What is yours to ask for:

| Attribute                    | On          | What it asks for                                                              |
| ---------------------------- | ----------- | ----------------------------------------------------------------------------- |
| `data-et-page`               | `<body>`    | The theme's page: its ground, text colour, type, selection and scrollbars     |
| `data-et-scheme="auto"`      | `<html>`    | Light or dark with the operating system. `light` and `dark` pin one           |
| `data-et-size="sm"`, or `lg` | Any element | The small or the large controls, for every component inside it                |
| `data-et-scope`              | Any element | The properties declared again there, so that a change to one reaches the rest |

The names a stylesheet gives to something the whole page can see are the package's too: every
`@keyframes`, container, counter and anchor starts with `et-`, and no theme loads a font or
registers a property. Custom properties are inherited by whatever you put inside a component,
so they are named the same way: `--et-…` for the ones you may set, `--_et-…` for the ones a
stylesheet keeps to itself.

## Scrollbars

What scrolls inside a component has the theme's scrollbar: a dialog's content, a list, a table,
a multiline field. A page that asked for the theme's look with `data-et-page` gets it too, for
what scrolls on it and for its own window. Nothing else on a page is given one.

Each theme draws its own: a thin pill, a square strip, or a knob in a trough with a square
arrow button at each end. All of them are **as thick as each other**, so a layout that fits in
one theme fits in every other.

| Property                      | What it is                                                            |
| ----------------------------- | --------------------------------------------------------------------- |
| `--et-scrollbar-size`         | How thick the bar is. The same in every theme, and yours to change    |
| `--et-scrollbar-thumb`        | The thumb's colour. `-hover` and `-active` under the pointer          |
| `--et-scrollbar-track`        | The track's colour. `transparent` in most themes                      |
| `--et-scrollbar-inset`        | What the thumb keeps clear of the bar's sides and ends                |
| `--et-scrollbar-radius`       | The thumb's corners                                                   |
| `--et-scrollbar-thumb-image`  | Drawn over the thumb's colour: a gloss, a grip. `-x` for the flat bar |
| `--et-scrollbar-thumb-shadow` | Inset shadows on the thumb: an edge, a bevel                          |
| `--et-scrollbar-track-image`  | Drawn over the track's colour: a dither, a groove. `-x` likewise      |
| `--et-scrollbar-button-size`  | How long the arrow buttons are. `0px`, the default, is no arrows      |
| `--et-scrollbar-button-bg`    | An arrow button's fill, and `--et-scrollbar-arrow` the arrow's colour |
| `--et-scrollbar-round`        | The radius of the corners a bar runs into: it stops short of them     |
| `--et-scrollbar-margin`       | Not set. Set it and every bar stops that far short of both its ends   |

```css app.css
:root {
  --et-scrollbar-thumb: light-dark(#7a3cff, #b79bff);
  --et-scrollbar-button-size: var(--et-scrollbar-size); /* arrows, in a theme without them */
}

/* A round frame of yours with a scroll area in it: the bar keeps out of its corners. */
.feed {
  border-radius: 1rem;
  overflow: hidden;
  --et-scrollbar-round: 1rem;
}
```

How much of this a browser shows depends on what it lets a page draw. With a mouse, in a
browser with the `::-webkit-scrollbar` parts, the whole bar is drawn. Where there are only the
two standard properties, the bar is thin and takes the thumb's and the track's colour. On a
touch screen the system's own bar, which takes no room and goes away, is only coloured. In
forced colours the bar is left to the system.

To keep the system's bar on one box, give that box `scrollbar-color` or `scrollbar-width`
yourself: a browser that has both lets the standard properties switch the drawn bar off.

## One component, differently

Themes select what the library renders: `data-empty-tortilla-component-name` on a component's
own element, `data-part` on the elements inside it, `data-state` for what it is doing. So can
you:

```css app.css
[data-empty-tortilla-component-name='button'] {
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
```

Your rule wins, whatever its selector and wherever it is loaded, before the theme or after:
every rule in the package is in one cascade layer, `empty-tortilla`, and a rule in no layer
beats a rule in one. So for one instance a class is enough, through the library's class props
(`outer-class="…"`, and one per part):

```css app.css
.checkout {
  border-radius: 0;
  background: black;
}
```

```html index.html
<empty-tortilla-button label="Pay" outer-class="checkout"></empty-tortilla-button>
```

## The layer, your reset and your own layers

Everything a theme brings is inside `@layer empty-tortilla`, in every file of the package:
the whole theme, a component's entry, `tokens.css`. Five things follow.

**A reset outside a layer wins too.** `* { margin: 0; padding: 0; }` written in no layer takes
the padding off every control, as it would off anything else in a layer. Put the reset in a
layer of its own and name it first:

```css app.css
@layer reset, empty-tortilla;

@import './reset.css' layer(reset);
@import '@empty-tortilla/css-themes/tortilla.css';
```

Later in that list wins, so the theme stands on the reset, and your own rules, in no layer,
on both.

**Where your own styles are in layers**, name the theme's among them, once, before anything
else in the stylesheet:

```css app.css
@layer reset, empty-tortilla, components, overrides;
```

A layer after `empty-tortilla` changes a theme; one before it does not, and that holds for
`--et-*` properties set in a layer as for any other declaration.

**To put a theme inside a layer of yours**, import it there:
`@import '@empty-tortilla/css-themes/tortilla.css' layer(vendor);`. It is then
`vendor.empty-tortilla` and sorts where `vendor` does. [Tailwind CSS](./tailwind.md) does
this with its `components` layer.

**Your rule wins in every state.** A theme shows and hides things by state: what you slot
into a sidebar's header goes when the sidebar folds to a rail, for one. A `display` of your
own on that element wins over that as over anything else, and it stays on the rail. Leave
the slotted element bare and lay out an element inside it, or write the state yourself:

```html index.html
<empty-tortilla-sidebar>
  <span slot="header"><span class="brand">…</span></span>
</empty-tortilla-sidebar>
```

**Six declarations are `!important`**, and inside a layer that puts them over yours, an
`!important` of your own included. An element of the library's with `hidden` is not displayed.
One that carries `data-no-animation` (the library's `disable-animations`) neither animates nor
transitions. And the unnamed element a dialog wraps your content in is a box: the library
writes `display: contents` on it itself, which nothing else could undo, and without a box it
cannot be the part of a dialog that scrolls. In a command palette and a floating panel, which
have parts of their own inside that element, it stays no box at all. They are what the
attributes and the structure mean, not a look, and they hold for the components and what is in
them, not for the rest of your page.

## Your own elements

`tortilla/tokens.css` is the properties and nothing else. Import it alone to style a page of
your own with a theme's palette, with or without the components:

```css app.css
@import '@empty-tortilla/css-themes/tortilla/tokens.css';

.price {
  color: var(--et-accent-fg);
  font: var(--et-weight-bold) var(--et-text-lg) / 1.2 var(--et-font-heading);
}
```
