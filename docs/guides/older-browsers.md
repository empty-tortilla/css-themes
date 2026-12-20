# Older browsers

The themes are written with two newer parts of CSS, and shipped as written:

| Feature        | Chrome, Edge | Firefox | Safari |
| -------------- | ------------ | ------- | ------ |
| Nesting        | 120          | 117     | 17.2   |
| `light-dark()` | 123          | 120     | 17.5   |

A browser from before these reads a theme as a stylesheet full of errors, and shows the
components nearly unstyled. If you support such browsers, lower the theme in your own build.
[Lightning CSS](https://lightningcss.dev/) does both.

## With Vite

Vite's CSS minifier is Lightning CSS, and a production build lowers both features without
being asked. Unless told otherwise, Vite 8 builds for Chrome and Edge 111, Firefox 114 and
Safari 16.4, which are older than nesting and `light-dark()`. `vite dev` serves the theme as
written.

For browsers older still, name them:

```js vite.config.js
export default {
  build: {
    cssTarget: ['chrome100', 'firefox100', 'safari15'],
  },
};
```

To ship the theme as written, name browsers that have both features:

```js vite.config.js
export default {
  build: {
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
  },
};
```

## With Lightning CSS itself

```sh
npm install --save-dev lightningcss
```

```js build-theme.js
import { readFileSync, writeFileSync } from 'node:fs';
import { transform } from 'lightningcss';

const { code } = transform({
  filename: 'tortilla.css',
  code: readFileSync('node_modules/@empty-tortilla/css-themes/tortilla.css'),
  minify: true,
  // Major version in the high 16 bits.
  targets: { chrome: 100 << 16, firefox: 100 << 16, safari: 15 << 16 },
});
writeFileSync('public/tortilla.css', code);
```

Lower the single-file theme, or a stylesheet your bundler has already put together. Lowering
the package's small files one by one would not work: the colours are declared in one file and
used in the others.

## What changes

**The file is bigger.** Every nested rule is written out in full, and every colour for both
schemes. Built by Vite, the whole theme was 394 kB as written and 613 kB lowered: 56 kB and
66 kB compressed.

**The scheme is found differently.** A lowered theme cannot ask the browser which scheme an
element is in. Lightning CSS writes two helper properties wherever a rule in the stylesheet it
processed sets `color-scheme`, and every colour reads them. So:

- `data-et-scheme` works as before, `auto` included, on the root and on a part of a page. Its
  rules are in the theme, and are lowered with it.
- A page that asks for nothing is light, as it is with the theme as written. The theme
  carries those two properties for that case itself, so a build nobody told a scheme still
  has its colours.
- A `color-scheme` of your own works from a rule in a stylesheet that goes through the same
  build, on the root or on an element that carries `data-et-scope`. Write it in no layer, or
  in a layer after the theme's: in a layer before it, it loses to the theme's answer for a
  page that asks for nothing, as any declaration there loses to the theme.
- An inline `style="color-scheme: dark"` does nothing, and neither does `style.colorScheme` set
  from a script, nor a `<meta name="color-scheme">`. None is a rule, so the helper properties
  are never written.

**Colours of your own.** A `light-dark()` you write in a stylesheet that goes through the same
build is lowered with the rest. One set from JavaScript, or in an inline style, is not.

## Not lowered

Everything else the themes use is older than both: custom properties, `:where()`, `:has()`
(Chrome 105, Firefox 121, Safari 15.4), `color-mix()` (Chrome 111, Firefox 113, Safari 16.2)
and logical properties. Where a theme uses `:has()` or `color-mix()` for a finishing touch, an
older browser shows the component without it.

Cascade layers are older too (Chrome and Edge 99, Firefox 97, Safari 15.4), and no tool
writes them out. Every rule of a theme is in one (see
[Making a theme yours](./customizing.md)), and a browser from before layers drops a layer with
everything in it: that is the floor under a lowered theme.
