# webpack

webpack needs a loader for CSS, as for any stylesheet: `css-loader`, with
`mini-css-extract-plugin` to write a `.css` file (or `style-loader` to inject it).

```sh
npm install --save-dev css-loader mini-css-extract-plugin
```

```js webpack.config.js
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  module: {
    rules: [{ test: /\.css$/, use: [MiniCssExtractPlugin.loader, 'css-loader'] }],
  },
  plugins: [new MiniCssExtractPlugin()],
};
```

## Import from scripts

This is the way to use the themes with webpack. Import each component's styles where you
import the component:

```js src/checkout.js
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import '@empty-tortilla/css-themes/tortilla/select.js';

import '@empty-tortilla/core/components/empty-tortilla-dialog.js';
import '@empty-tortilla/css-themes/tortilla/dialog.js';
```

Each file is a module, and webpack puts a module in the build once. A component you never
import leaves nothing behind.

## From a stylesheet: name each file once

`css-loader` writes a stylesheet out at every `@import` of it. Three component entries in one
stylesheet would carry the theme's properties three times: harmless on the page, and twice
the bytes it should be.

So in a stylesheet, import the files themselves, each once. The package prints the list:

```sh
npx @empty-tortilla/css-themes tortilla button select dialog
```

```css src/app.css
@import '@empty-tortilla/css-themes/base/_tokens.css';
@import '@empty-tortilla/css-themes/tortilla/_theme.css';
@import '@empty-tortilla/css-themes/base/focus-trap.css';
@import '@empty-tortilla/css-themes/base/dialog.css';
@import '@empty-tortilla/css-themes/base/label.css';
@import '@empty-tortilla/css-themes/base/field.css';
@import '@empty-tortilla/css-themes/base/listbox.css';
@import '@empty-tortilla/css-themes/base/popover.css';
@import '@empty-tortilla/css-themes/base/button.css';
@import '@empty-tortilla/css-themes/base/checkbox.css';
@import '@empty-tortilla/css-themes/base/select.css';
```

Or import the whole theme, which is one file with no imports:

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## Sass

With `sass-loader` after `css-loader`, `@use` the Sass entries. Sass loads each file once:

```scss src/app.scss
@use '@empty-tortilla/css-themes/tortilla/button';
@use '@empty-tortilla/css-themes/tortilla/select';
```

```js webpack.config.js
{ test: /\.scss$/, use: [MiniCssExtractPlugin.loader, 'css-loader', 'sass-loader'] }
```

## If styles go missing in production

A `"sideEffects": false` in your own `package.json` tells webpack that an import with no
bindings can be dropped, your `import './app.css'` included. List your stylesheets:

```json package.json
{
  "sideEffects": ["*.css", "*.scss"]
}
```

The themes' own entries are marked in the package, so they are never dropped.
