# @empty-tortilla/css-themes

CSS themes for [empty-tortilla](https://empty-tortilla.com/), the headless web components that
ship with nothing inside: [the list](#the-themes) is below. Each theme styles every element of the
library, in a light and a dark scheme, with plain CSS: no preprocessor, no runtime, no classes
to add.

- **See them:** [css-themes.empty-tortilla.com](https://css-themes.empty-tortilla.com/) has the
  gallery, [every component under every theme](https://css-themes.empty-tortilla.com/components/)
  and [a whole demo site](https://css-themes.empty-tortilla.com/demo/) to switch between them.
- **Whole or by the slice:** one file per theme, or one file per component per theme. A
  component's file brings what the component is built from, and a file shared by two of them is
  loaded once.
- **Any setup:** a `<link>`, a CSS `@import`, or an `import` in a script. There is a
  [guide for each](https://css-themes.empty-tortilla.com/guides/): plain HTML, Vite, webpack,
  Next.js, Nuxt, SvelteKit, Angular, Astro, Sass, PostCSS, Tailwind CSS, and React, Vue, Svelte
  and Solid.

## Install

```sh
npm install @empty-tortilla/core @empty-tortilla/css-themes
```

## Use

Pick a theme (here `tortilla`, the house one) and one of three ways.

**The whole theme, no build step.** Every component, one minified file:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@empty-tortilla/css-themes/tortilla.min.css"
/>
```

**By component, in a stylesheet.** One line per element you use; your bundler (or the browser)
follows the `@import`s:

```css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

**By component, in a script.** Beside the element's own import, where a bundler handles CSS:

```js
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import '@empty-tortilla/css-themes/tortilla/select.js';
```

Then write the elements as the library documents them. There is nothing else to do: a theme
selects the elements by the attributes the library renders (`data-empty-tortilla-component-name`,
`data-part`, `data-state`), so no class is needed anywhere.

```html
<empty-tortilla-button data-variant="primary" label="Place order"></empty-tortilla-button>
<empty-tortilla-select label="Tortilla">
  <option>Corn</option>
  <option>Flour</option>
</empty-tortilla-select>
```

A theme never loads a font. Each theme's page on the site says which fonts it names and the one
`<link>` that loads them; without it the theme falls back to system fonts.

## What a theme gives you to write

The library has no notion of "a primary button". The themes add a small vocabulary, as
attributes on the element's tag, and every theme understands all of it:

| Attribute      | Values                                             | On                                         |
| -------------- | -------------------------------------------------- | ------------------------------------------ |
| `data-variant` | `primary`, `soft`, `ghost`, `danger` (none: plain) | buttons and what is built from them        |
| `data-tone`    | `accent`, `success`, `warning`, `danger`, `info`   | badges, chips, alerts, status and progress |
| `data-size`    | `sm`, `lg` (none: medium)                          | controls, and any element around them      |

## Make it yours

Every theme is the same structural stylesheets driven by one list of custom properties, all
named `--et-*`: colours as `light-dark()` pairs, type, corners, borders, shadows, motion, and a
family for each kind of control (`--et-button-*`, `--et-field-*`, `--et-popup-*`, …). Set a few
and the theme follows:

```css
@import '@empty-tortilla/css-themes/tortilla.css';

:root {
  --et-accent: light-dark(#7a3cff, #b79bff);
  --et-radius: 2px;
}
```

To change one part of a page only, put `data-et-scope` on the element that holds it. The
properties are worked out again from there, so one change reaches everything written in terms
of it:

```html
<section data-et-scope style="--et-accent: light-dark(#b3261e, #ff8a7a)">…</section>
```

**Your rules win.** Every rule in the package is in one cascade layer, `empty-tortilla`, so a
rule of your own beats a theme's whatever its selector and wherever it is loaded: a class in a
class prop (`outer-class="checkout"`) is enough to restyle one button. A reset belongs in a
layer named before the theme's (`@layer reset, empty-tortilla;`), or it wins as well:
[Making a theme yours](https://css-themes.empty-tortilla.com/guides/?g=customizing) has the
details.

**Nothing but the components.** Every rule finds its elements by something only the library
or this package writes: the name on what a component renders, an `empty-tortilla-…` tag, or
a `data-et-…` attribute you add yourself. A theme added to a page changes no heading, link,
`<body>` or other library's widget on it, and gives the root custom properties and nothing
else. `pnpm audit:scope` reads every selector of every theme to keep it so. For the theme's
own page (its ground, text colour, type and scrollbars), put `data-et-page` on `<body>`.

**Light and dark.** A theme has both and never sets a colour scheme on a page by itself: it
is light until the page asks. `data-et-scheme="auto"` on `<html>` follows the operating
system, `"dark"` and `"light"` pin one, and beside `data-et-scope` on any element the
attribute decides for that part of the page. It is `color-scheme` underneath, and a
`color-scheme` in your stylesheet still works; an inline `style="color-scheme: dark"` does
nothing in a build that rewrites `light-dark()`.

**Only the properties.** `@empty-tortilla/css-themes/<theme>/tokens.css` has a theme's custom
properties and nothing else, for styling your own elements to match.

## What is in the package

| Path                       | What it is                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `<theme>.css`              | The whole theme in one file, readable                                                                              |
| `<theme>.min.css`          | The same, minified                                                                                                 |
| `<theme>/<component>.css`  | One component: `@import`s of what it needs, in order                                                               |
| `<theme>/<component>.js`   | The same list as `import`s, for a bundler                                                                          |
| `<theme>/<component>.scss` | The same list as Sass `@use`s, for a build that is Sass alone                                                      |
| `<theme>/tokens.css`       | The theme's custom properties only                                                                                 |
| `base/…`, `<theme>/_…`     | The shared files the entries above import. Named directly only in the list `npx @empty-tortilla/css-themes` prints |
| `themes.json`              | Every theme: name, summary, fonts, colours                                                                         |
| `components.json`          | Every component and the components it is built from                                                                |

`<component>` is the element's tag without `empty-tortilla-`: `text-field`, `date-picker`.

The files are plain CSS with nesting and `light-dark()`, as written: Chrome and Edge 123,
Firefox 120, Safari 17.5. For older browsers, run them through your own build
([Lightning CSS](https://lightningcss.dev/) lowers both).

## The themes

<!-- themes:start -->

60 themes. Each links to its page in the showcase.

### House

| Theme                                                                        | Import     | After              | Looks like                                                                                         |
| ---------------------------------------------------------------------------- | ---------- | ------------------ | -------------------------------------------------------------------------------------------------- |
| [Tortilla](https://css-themes.empty-tortilla.com/components/?theme=tortilla) | `tortilla` | empty-tortilla.com | The house theme: warm paper, pepper green, and a corn-yellow spark. What empty-tortilla.com wears. |

### Design systems

| Theme                                                                            | Import       | After                                            | Looks like                                                                                                                                                       |
| -------------------------------------------------------------------------------- | ------------ | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Tonal](https://css-themes.empty-tortilla.com/components/?theme=tonal)           | `tonal`      | A mobile platform's tonal design language        | Lavender surfaces mixed from one violet seed, pill buttons, underlined filled fields, washes instead of hover colours, 28px dialogs.                             |
| [Mainframe](https://css-themes.empty-tortilla.com/components/?theme=mainframe)   | `mainframe`  | An enterprise computing company's design system  | Square everything on a pale grey page: grey fields ruled only underneath, buttons with the label pushed to the start, a blue 2px line under tabs.                |
| [Workbook](https://css-themes.empty-tortilla.com/components/?theme=workbook)     | `workbook`   | A productivity suite's design language           | White controls in grey hairlines on a near-white page, a blue line that grows under the focused field, a short rounded tab marker, blurred menus.                |
| [Handset](https://css-themes.empty-tortilla.com/components/?theme=handset)       | `handset`    | A phone maker's interface guidelines             | Grey grouped page with white rounded groups, blue capsule buttons, green pill switches, segmented tabs, frosted menus and narrow centred alerts.                 |
| [Storefront](https://css-themes.empty-tortilla.com/components/?theme=storefront) | `storefront` | A commerce platform's admin design system        | Grey page, white cards with a faint bevel, near-black buttons that sit like physical keys, a blue focus ring, banners with a coloured header strip.              |
| [Merge](https://css-themes.empty-tortilla.com/components/?theme=merge)           | `merge`      | A code-hosting site's design system              | White boxes with hairline borders and grey header bands, a green button among grey ones, coral under the open tab, labels as outlined pills.                     |
| [Backlog](https://css-themes.empty-tortilla.com/components/?theme=backlog)       | `backlog`    | A work-tracking suite's design system            | Navy text on white, edgeless grey buttons, cards lifted by a keyline shadow, status in bold capitals, a blue line on a grey rule under the tab, a green toggle.  |
| [Intranet](https://css-themes.empty-tortilla.com/components/?theme=intranet)     | `intranet`   | An enterprise admin component library            | White panels on a grey console, hairlines that turn blue under the pointer, a soft blue halo on focus, small tinted tags and pale table headers.                 |
| [Scaffold](https://css-themes.empty-tortilla.com/components/?theme=scaffold)     | `scaffold`   | A widely used front-end toolkit                  | Solid blue buttons with a wide blue focus ring, grey outline buttons, tabs as folder boxes, striped tables, capped cards and striped progress bars.              |
| [Prism](https://css-themes.empty-tortilla.com/components/?theme=prism)           | `prism`      | A creative-software maker's design system        | Neutral greys and one electric blue. Bold pill buttons edged in two pixels, two-pixel field borders, hollow ring thumbs, extra-bold headings.                    |
| [Dispatch](https://css-themes.empty-tortilla.com/components/?theme=dispatch)     | `dispatch`   | A ride-hailing company's design system           | Black and white at forty-eight pixels: grey-filled fields, black primary buttons, a five-pixel black tab bar, colour only for status.                            |
| [Townhall](https://css-themes.empty-tortilla.com/components/?theme=townhall)     | `townhall`   | A government's design system for public services | Square black on white: forty-pixel inputs in two-pixel black frames, green buttons on a dark ledge, blue underlined links, and yellow wherever the keyboard is.  |
| [Graphite](https://css-themes.empty-tortilla.com/components/?theme=graphite)     | `graphite`   | A copy-and-paste component collection            | Cool greys and nothing else: hairline borders, quiet shadows, near-black buttons, tabs on a grey track, and a grey halo for focus.                               |
| [Scrapbook](https://css-themes.empty-tortilla.com/components/?theme=scrapbook)   | `scrapbook`  | An image-pinning service's design system         | White and roomy: red pill buttons, grey pills for the rest, fields rounded to sixteen pixels with the label inside, black pill tooltips, a blue focus halo.      |
| [Stratus](https://css-themes.empty-tortilla.com/components/?theme=stratus)       | `stratus`    | A cloud console's design system                  | A calm, dense console: white round-cornered containers on a pale blue-grey page, an orange pill to press first, and alerts as solid bars of their tone.          |
| [Newsfeed](https://css-themes.empty-tortilla.com/components/?theme=newsfeed)     | `newsfeed`   | A social network's interface                     | White cards floating on a cool grey page, borderless grey pills and buttons, one confident blue, tabs on a thick blue bar, red count pills.                      |
| [Getaway](https://css-themes.empty-tortilla.com/components/?theme=getaway)       | `getaway`    | A travel marketplace's design language           | White and airy with near-black ink: one coral-to-raspberry button, tall fields with the label inside, ink ticks and tabs, white floating panels on soft shadows. |
| [Broadcast](https://css-themes.empty-tortilla.com/components/?theme=broadcast)   | `broadcast`  | A public broadcaster's design language           | A black studio of square grey blocks, bold white type and one hot pink: thick bars mark what is on, and the primary button ends in a darker block with an arrow. |
| [Mixtape](https://css-themes.empty-tortilla.com/components/?theme=mixtape)       | `mixtape`    | A music streaming service's design system        | Near-black and raised greys, white type: a green pill that swells under the pointer, chip tabs that turn white, grey fields, thin lines that light up green.     |
| [Streak](https://css-themes.empty-tortilla.com/components/?theme=streak)         | `streak`     | A language-learning app's design language        | Chunky and cheerful: everything stands on a thick ledge it sinks onto when pressed, green buttons with bold capitals, sky-blue choices, fat round bars.          |
| [Ledger](https://css-themes.empty-tortilla.com/components/?theme=ledger)         | `ledger`     | A payments company's design language             | White panels floating on soft blue shadows over a pale page, blue-violet pill buttons with a small arrow, a slanted colour wash and navy code.                   |
| [Citation](https://css-themes.empty-tortilla.com/components/?theme=citation)     | `citation`   | A free encyclopedia's design system              | The plain document: white page, grey text, blue links turning purple once read, book-serif headings over a hairline, small two-pixel controls, gridded tables.   |
| [Flatpack](https://css-themes.empty-tortilla.com/components/?theme=flatpack)     | `flatpack`   | A furniture retailer's design system             | A white page and near-black type, tall bold pill buttons in a strong blue, square yellow tags, pale grey cards without borders and 48px fields.                  |
| [Autobahn](https://css-themes.empty-tortilla.com/components/?theme=autobahn)     | `autobahn`   | Two car makers' design systems                   | A black showroom: wide light headings, small tracked capitals, 1px white lines and square corners, with one red kept for the needle.                             |

### Desktops

| Theme                                                                      | Import    | After                                                     | Looks like                                                                                                                                               |
| -------------------------------------------------------------------------- | --------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Bevel](https://css-themes.empty-tortilla.com/components/?theme=bevel)     | `bevel`   | A mid-1990s desktop operating system                      | Battleship grey, two-pixel bevels, a navy title bar on every dialog. Nothing is rounded and everything can be pressed.                                   |
| [Meadow](https://css-themes.empty-tortilla.com/components/?theme=meadow)   | `meadow`  | An early-2000s desktop operating system                   | Beige windows under glossy blue title bars with a red close box, pillow buttons that glow orange, green ticks, orange-striped tabs.                      |
| [Glaze](https://css-themes.empty-tortilla.com/components/?theme=glaze)     | `glaze`   | A glass desktop of the late 2000s                         | White panes in frames of blue see-through glass, two-tone glossy buttons that turn sky blue, pale rounded selections, a green bar with a glint.          |
| [One-Bit](https://css-themes.empty-tortilla.com/components/?theme=one-bit) | `one-bit` | A black-and-white desktop of the 1980s                    | Ink and paper only: dithers for grey, pinstriped title bars, round-cornered buttons with a thick default ring, and every selection inverted.             |
| [Gel](https://css-themes.empty-tortilla.com/components/?theme=gel)         | `gel`     | A glossy desktop of the early 2000s                       | Lozenge buttons of glossy gel, clear blue for the default, brushed title bars with red, yellow and green buttons, pinstriped pages.                      |
| [Basalt](https://css-themes.empty-tortilla.com/components/?theme=basalt)   | `basalt`  | A workstation desktop of the late 1980s                   | Charcoal and grey under solid black title bars, heavy white-and-black bevels, dimpled knobs, and a selection that lights up white instead of coloured.   |
| [Floppy](https://css-themes.empty-tortilla.com/components/?theme=floppy)   | `floppy`  | A home computer's desktop of the late 1980s               | A blue screen, white lines, orange for what is chosen; striped drag bars with square buttons, and a pixel face at double height.                         |
| [Pennant](https://css-themes.empty-tortilla.com/components/?theme=pennant) | `pennant` | A media operating system of the 1990s                     | Light grey windows on thin one-pixel bevels, each dialog under a yellow tab only as wide as its title, with gradient buttons and triangle slider thumbs. |
| [Tiles](https://css-themes.empty-tortilla.com/components/?theme=tiles)     | `tiles`   | A flat tile interface for phones and tablets, around 2012 | Flat to the bone: black or white, one cobalt, big light lower-case words, cards as tiles of colour and dialogs as a band across the screen.              |

### Palettes

| Theme                                                                        | Import     | After                                                    | Looks like                                                                                                                                                  |
| ---------------------------------------------------------------------------- | ---------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Fjord](https://css-themes.empty-tortilla.com/components/?theme=fjord)       | `fjord`    | The Nord colour palette                                  | Arctic night slate and snow, frost-blue fills, hairlines and no shadows. Light, open type; a frost dot marks what is selected.                              |
| [Solstice](https://css-themes.empty-tortilla.com/components/?theme=solstice) | `solstice` | The Solarized colour scheme                              | A code editor in cream or deep teal: monospace throughout, a strip of boxed tabs, underlined fields on wells, status-bar badges, zebra listings.            |
| [Nocturne](https://css-themes.empty-tortilla.com/components/?theme=nocturne) | `nocturne` | The Dracula colour theme, and Alucard, its light variant | Night-violet slate, cream by day. Purple-to-pink gradient buttons with dark ink, soft glows on focus and selection, pill tabs, cards edged in faint violet. |
| [Groove](https://css-themes.empty-tortilla.com/components/?theme=groove)     | `groove`   | The Gruvbox colour scheme                                | Gruvbox's warm browns and orange: keycap buttons on a thick bottom edge, recessed fields, rocker switches, label-tape badges, slab-serif titles.            |
| [Purr](https://css-themes.empty-tortilla.com/components/?theme=purr)         | `purr`     | The Catppuccin colour scheme (Mocha and Latte)           | Catppuccin's pastels with a mauve accent: no borders, only tones; pill buttons that squash when pressed, springy round switches, folder tabs.               |
| [Midnight](https://css-themes.empty-tortilla.com/components/?theme=midnight) | `midnight` | The Tokyo Night colour scheme                            | Night signage seen through a terminal: compact and hairline-thin, accent-outlined buttons, mono capitals for labels, tabs and badges, a glowing tab line.   |

### Movements

| Theme                                                                            | Import       | After                                                                                                 | Looks like                                                                                                                                                    |
| -------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Brutal](https://css-themes.empty-tortilla.com/components/?theme=brutal)         | `brutal`     | Neo-brutalist web design                                                                              | Three-pixel ink borders, hard shadows that never blur, a yellow that shouts. Buttons lift when you point and slam flat when you press.                        |
| [Emboss](https://css-themes.empty-tortilla.com/components/?theme=emboss)         | `emboss`     | Neumorphism (soft UI)                                                                                 | One cool grey for everything, pushed out by soft paired shadows or pressed into it. Buttons rise and sink when pressed; a clear blue marks what is on.        |
| [Frost](https://css-themes.empty-tortilla.com/components/?theme=frost)           | `frost`      | Glassmorphism                                                                                         | Panes of frosted glass floating over a soft violet and blue glow: blurred, translucent, edged with a hairline of light, every button a pill.                  |
| [Clay](https://css-themes.empty-tortilla.com/components/?theme=clay)             | `clay`       | Claymorphism                                                                                          | Puffy pastel shapes with a white sheen inside and a coloured shadow under them: mint buttons, peach cards, a violet that squashes when pressed.               |
| [Gridline](https://css-themes.empty-tortilla.com/components/?theme=gridline)     | `gridline`   | The International Typographic Style (Swiss Style)                                                     | White, black and one red. A grotesque set big, bold and tight; rules instead of boxes, a thick one over each card, and buttons that invert under the pointer. |
| [Geometric](https://css-themes.empty-tortilla.com/components/?theme=geometric)   | `geometric`  | The geometric modernism of 1920s German design schools                                                | Red squares, blue circles and black triangles on off-white paper and yellow bands, ruled in two-pixel black: flat, square, with spaced capital titles.        |
| [Terrazzo](https://css-themes.empty-tortilla.com/components/?theme=terrazzo)     | `terrazzo`   | 1980s postmodern design: squiggles, terrazzo and clashing colour                                      | Hot pink, teal and yellow in black outlines on confetti-dotted mint, lopsided corners, coloured block shadows, tilted badges and tabs of every colour.        |
| [Deco](https://css-themes.empty-tortilla.com/components/?theme=deco)             | `deco`       | Art Deco                                                                                              | Gold on midnight lacquer: cut and stepped corners, double gold frames, diamonds for thumbs and radios, titles in spaced capitals under a rising sun.          |
| [Broadsheet](https://css-themes.empty-tortilla.com/components/?theme=broadsheet) | `broadsheet` | The printed newspaper                                                                                 | Black ink on newsprint: display-serif headlines, serif text, labels in spaced capitals, a thick and a thin rule over each card, rules where boxes would be.   |
| [Phosphor](https://css-themes.empty-tortilla.com/components/?theme=phosphor)     | `phosphor`   | Green-screen video terminals of the late 1970s, and the fanfold green-bar paper their printers ran on | A green CRT terminal: glowing text on black and scanlines, [ BRACKETED ] buttons, [x] and (*) ticks, inverse-video hover; green-bar fanfold paper by day.     |
| [Afterglow](https://css-themes.empty-tortilla.com/components/?theme=afterglow)   | `afterglow`  | Synthwave and 1980s retro-futurist art                                                                | A violet night over a neon grid; cyan tubes for edges, sunset-gradient primary buttons, slanted buttons and italic capital titles that glow.                  |
| [Glitch](https://css-themes.empty-tortilla.com/components/?theme=glitch)         | `glitch`     | Cyberpunk interfaces and head-up displays                                                             | Hazard yellow on black, corners cut at forty-five degrees, machine labels in the corners of frames, and a label that splits red and cyan when pointed at.     |
| [Napkin](https://css-themes.empty-tortilla.com/components/?theme=napkin)         | `napkin`     | Hand-drawn sketches and wireframes on paper                                                           | Sketched in pencil on a paper napkin: wobbly outlines a degree off true, handwritten labels, highlighter yellow, hatched bars. Dark is a chalkboard.          |
| [Blueprint](https://css-themes.empty-tortilla.com/components/?theme=blueprint)   | `blueprint`  | Technical drawings and blueprint prints                                                               | White hairlines on blueprint blue over a drafting grid: hatching for fills, crop marks round cards, title blocks, dimension-line rules, lettered capitals.    |
| [Eight-Bit](https://css-themes.empty-tortilla.com/components/?theme=eight-bit)   | `eight-bit`  | 8-bit home console games                                                                              | A cartridge console's screen: white pixel frames with their corner pixels missing, buttons that drop onto a ledge, pixel hearts, stepped motion.              |
| [Typewriter](https://css-themes.empty-tortilla.com/components/?theme=typewriter) | `typewriter` | Manual typewriters and the typed office page                                                          | A typed page on cream paper: round keys that sink when struck, fields typed on a dotted line, [x] for a tick, red ribbon underlines and stamped badges.       |
| [E-Paper](https://css-themes.empty-tortilla.com/components/?theme=epaper)        | `epaper`     | Electronic-paper readers                                                                              | An e-paper reader: greys on off-white paper, crisp black lines, a large leaded serif, finger-sized controls, nothing that moves; selection is inversion.      |
| [Contrast](https://css-themes.empty-tortilla.com/components/?theme=contrast)     | `contrast`   | The high-contrast colour schemes of operating systems, and WCAG AAA                                   | Black and white at full strength, yellow for action and focus, cyan links. Big type, thick edges, a ring you cannot miss, nothing said by colour alone.       |
| [Linen](https://css-themes.empty-tortilla.com/components/?theme=linen)           | `linen`      | Early smartphone skeuomorphism, 2009 to 2012                                                          | A woven linen page, glossy blue-grey title bars over pinstripes, convex shiny buttons, stitched paper cards and a switch that says ON and OFF.                |
| [Mochi](https://css-themes.empty-tortilla.com/components/?theme=mochi)           | `mochi`      | Kawaii stationery and Japanese cute design                                                            | Pastel pink, mint and lavender pills with fat outlines a shade darker, plum for ink, a heart in the checkbox, a face on the switch, sparkles, a little hop.   |

<!-- themes:end -->

No theme is a copy. A theme takes after the idea of a look (a kind of design system, an era
of desktops, a movement), is not made or endorsed by anyone but its authors here, and holds no
one else's code, fonts, artwork or colour values. The six palette themes are the exception on
colour: each uses an open-source colour scheme, named in its row above and credited in
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).

## Developing

```sh
pnpm install
pnpm dev               # the site, with every theme, at http://localhost:5190
pnpm build             # the package, into dist/
pnpm audit:coverage    # every component has a stylesheet and a demo
pnpm audit:themes      # every theme is whole, and sets only properties something reads
pnpm audit:contrast    # every theme can be read, light and dark (needs Playwright's chromium)
pnpm test:consumers    # the package through Vite, webpack, esbuild, Sass, PostCSS, Tailwind
```

[AUTHORING.md](./AUTHORING.md) has the rules a component stylesheet and a theme are written by,
and [CONTRIBUTING.md](./CONTRIBUTING.md) how a release and the site's versions work.

## Licence

MIT. See [LICENSE](./LICENSE).

Six themes use an open-source colour scheme, each under its own licence: the notices are in
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).
