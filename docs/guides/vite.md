# Vite

Nothing to install or configure: Vite follows a CSS `@import` into `node_modules`, and a
stylesheet imported from a script, on its own. This covers every framework that builds with
Vite: Nuxt, SvelteKit, Astro, SolidStart, and a Vue, React, Svelte or Solid app made with
`create-vite`.

## In a stylesheet

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

```js src/main.js
import './app.css';
```

Vite inlines the imports, and a file that two components share is written once.

## In a script, beside each component

Where you import a component, import its styles. A page that never imports the dialog never
ships the dialog's CSS:

```js src/checkout.js
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import '@empty-tortilla/css-themes/tortilla/select.js';

import '@empty-tortilla/core/components/empty-tortilla-dialog.js';
import '@empty-tortilla/css-themes/tortilla/dialog.js';
```

Each file is a module, and a module is in the build once however many scripts import it. With
lazily loaded routes, a file two routes share goes to a chunk they both load, not into both.

## The whole theme

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## No flash in development

In development Vite adds a stylesheet imported from a script after the page has painted, so
the first paint is unstyled for a moment. A production build does not do this. To have it right
in development too, link your stylesheet from `index.html` instead of importing it:

```html index.html
<link rel="stylesheet" href="/src/app.css" />
```

Vite processes a linked stylesheet exactly as an imported one.

## Sass

In a `.scss` file use `@use` and leave the extension off: the package has a Sass entry beside
each CSS one. See [Sass](./sass.md).

```scss src/app.scss
@use '@empty-tortilla/css-themes/tortilla/button';
@use '@empty-tortilla/css-themes/tortilla/select';
```

## What a production build changes

The themes use CSS nesting and `light-dark()`. `vite build` rewrites both without being asked:
the browsers Vite 8 builds for by default are older than either. `vite dev` does not.
`data-et-scheme` works as before, `auto` included, and two things change:

- The CSS is bigger. The whole theme was 613 kB against 394 kB as written: 66 kB against 56 kB
  compressed.
- An inline `style="color-scheme: dark"` no longer does anything. Set `data-et-scheme`, or
  `color-scheme` in a stylesheet.

To ship the theme as written, name browsers that have both features:

```js vite.config.js
export default {
  build: {
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
  },
};
```

For browsers older than Vite's own list, name those instead.
[Older browsers](./older-browsers.md) has both lists, and what a lowered theme does
differently.
