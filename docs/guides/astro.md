# Astro

Astro builds with Vite. A stylesheet imported in a layout's frontmatter is in the `<head>` of
every page that uses the layout, in development too. The components are the library's own tags
in the markup, and a `<script>` on the page registers them in the browser.

## The whole theme

Import it in the layout:

```astro src/layouts/Layout.astro
---
import '@empty-tortilla/css-themes/tortilla.css';
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Order</title>
  </head>
  <body>
    <slot />
  </body>
</html>
```

## Only some components

Import the entries in one stylesheet, and that stylesheet in the layout:

```css src/styles/app.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

```astro src/layouts/Layout.astro
---
import '../styles/app.css';
---
```

Vite inlines the imports, and a file two components share is written once. The same `@import`s
in a `<style is:global>` block in the layout do the same.

Do not import the `.css` entries one by one in the frontmatter. Each is then bundled by itself,
with its own copy of the files the entries share: four entries had the theme's properties four
times before the minifier merged what it could.

## Beside each component

A page registers the components it uses in a `<script>`. The `.js` entries go there, beside
them:

```astro src/pages/index.astro
---
import Layout from '../layouts/Layout.astro';
---

<Layout>
  <empty-tortilla-select label="Tortilla">
    <option>Corn</option>
    <option>Flour</option>
  </empty-tortilla-select>
  <empty-tortilla-button data-variant="primary" label="Place order"></empty-tortilla-button>
</Layout>

<script>
  import '@empty-tortilla/core/components/empty-tortilla-button.js';
  import '@empty-tortilla/css-themes/tortilla/button.js';

  import '@empty-tortilla/core/components/empty-tortilla-select.js';
  import '@empty-tortilla/css-themes/tortilla/select.js';
</script>
```

Each file is in the build once, and the built page links its styles in the `<head>`. A page
links only what it imports: with two pages, the files both use went to one stylesheet that
both link, and the select's and the dialog's to one each.

In `astro dev` these styles are not in the page the server sends. The script adds them once it
has run, as [Vite](./vite.md) describes. A stylesheet imported in the frontmatter does not
have that delay.

The `.js` entries do not work in the frontmatter. It runs in Node, which cannot import a
stylesheet, and the build stops with `Unknown file extension ".css"`. Keep them in the
`<script>`, or have Vite bundle the package:

```js astro.config.mjs
import { defineConfig } from 'astro/config';

export default defineConfig({
  vite: {
    resolve: { noExternal: ['@empty-tortilla/css-themes'] },
  },
});
```

## Before the components have rendered

The page arrives with each component as a bare tag, and the element renders once its script
has run. Import the library's pre-hydration stylesheet first in the layout, so a tag is not
shown in between. It holds no styling:

```astro src/layouts/Layout.astro
---
import '@empty-tortilla/core/prehydrate.css';
import '../styles/app.css';
---
```

## Light and dark without a flash

Every theme takes the scheme from one attribute, `data-et-scheme`. Start it at `auto` on
`<html>`, which follows the operating system. A static page cannot read a cookie, so keep a
person's choice in `localStorage` and set the attribute from a script in the `<head>`, before
the page paints. `is:inline` leaves the script where you wrote it:

```astro src/layouts/Layout.astro
<html lang="en" data-et-scheme="auto">
  <head>
    <meta charset="utf-8" />
    <script is:inline>
      try {
        const scheme = localStorage.getItem('scheme');
        if (scheme) document.documentElement.dataset.etScheme = scheme;
      } catch {}
    </script>
  </head>
  <body>
    <slot />
  </body>
</html>
```

The switch sets the attribute and stores the choice:

```astro src/pages/index.astro
<empty-tortilla-button
  id="scheme"
  data-variant="ghost"
  label="Light / dark"
></empty-tortilla-button>

<script>
  import '@empty-tortilla/core/components/empty-tortilla-button.js';

  document.querySelector('#scheme')?.addEventListener('emptyTortillaButtonClick', () => {
    const root = document.documentElement;
    const dark =
      root.dataset.etScheme === 'auto'
        ? matchMedia('(prefers-color-scheme: dark)').matches
        : root.dataset.etScheme === 'dark';
    const scheme = dark ? 'light' : 'dark';
    root.dataset.etScheme = scheme;
    localStorage.setItem('scheme', scheme);
  });
</script>
```

Until the switch is used the attribute is `auto`, and the page follows the operating system.
For one part of a page, put `data-et-scope data-et-scheme="dark"` on its element.

The attribute is `color-scheme` underneath, and a `color-scheme` in your stylesheet still
works. Astro's build leaves `light-dark()` as written, so an inline
`style="color-scheme: dark"` works here as well. It does nothing in a build that rewrites the
function, as Vite's own does by default. [Older browsers](./older-browsers.md) says why.

Checked with Astro 7.5 (Vite 8.4), `astro build` with `astro preview`, and `astro dev`,
December 2026. The pages were static: rendering on demand, where a cookie could be read on the
server, was not run.
