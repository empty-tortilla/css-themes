# Sass

The themes are plain CSS, and Sass reads plain CSS. Beside every `button.css` the package has
a `button.scss` that loads the same files with `@use`, which is what makes Sass load a shared
file once.

## `@use`, not `@import`

```scss app.scss
@use '@empty-tortilla/css-themes/tortilla/button';
@use '@empty-tortilla/css-themes/tortilla/select';
@use '@empty-tortilla/css-themes/tortilla/dialog';
```

Leave the extension off: Sass then takes the `.scss` entry. With `@import '….css'` Sass does
nothing at all: it leaves the line in its output as a CSS import, for a bundler after it to
follow, or for the browser to fail on.

## Telling Sass where `node_modules` is

Through a bundler (Vite, or webpack with `sass-loader`) there is nothing to do. With Sass on
its own, give it the folder as a load path:

```sh
npx sass --load-path=node_modules app.scss app.css
```

```js build.js
import * as sass from 'sass';

const { css } = sass.compile('app.scss', { loadPaths: ['node_modules'] });
```

## With the `pkg:` importer

Sass's own way of naming a package works too. Write the extension there: without it the path
could be the Sass entry or the CSS one, and the importer refuses to choose.

```scss app.scss
@use 'pkg:@empty-tortilla/css-themes/tortilla/button.scss';
@use 'pkg:@empty-tortilla/css-themes/tortilla/select.scss';
```

```js build.js
import * as sass from 'sass';

const { css } = sass.compile('app.scss', {
  importers: [new sass.NodePackageImporter()],
});
```

## The whole theme

```scss app.scss
@use '@empty-tortilla/css-themes/tortilla';
```

## Setting properties from Sass

A custom property takes its value as written, so a Sass variable goes in with `#{…}`:

```scss app.scss
@use '@empty-tortilla/css-themes/tortilla/button';

$brand: #7a3cff;

:root {
  --et-accent: #{$brand};
  --et-accent-hover: #{darken($brand, 6%)};
}
```

## What comes out

The themes use CSS nesting and `light-dark()`, and Sass passes both through untouched: its
output is for the same browsers as the package (Chrome and Edge 123, Firefox 120, Safari 17.5).
For older ones see [Older browsers](./older-browsers.md).
