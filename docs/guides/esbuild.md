# esbuild

esbuild bundles CSS by itself. Both ways of importing work with no plugin, and a file two
components share is written once either way.

## A stylesheet as the entry point

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

```sh
npx esbuild src/app.css --bundle --outfile=dist/app.css
```

## From scripts

Import a component's styles where you import the component. esbuild writes the CSS it met
into a `.css` file beside the script's output, which the page links:

```js src/main.js
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import '@empty-tortilla/css-themes/tortilla/select.js';
```

```sh
npx esbuild src/main.js --bundle --format=esm --outdir=dist
```

```html index.html
<link rel="stylesheet" href="/dist/main.css" />
<script type="module" src="/dist/main.js"></script>
```

## The whole theme

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## Angular

Angular's application builder bundles styles with esbuild. Add a theme to the `styles` of the
build target, or import it from `src/styles.css` as above:

```json angular.json
"styles": ["src/styles.css", "node_modules/@empty-tortilla/css-themes/tortilla.css"]
```
