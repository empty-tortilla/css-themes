# PostCSS

PostCSS does not follow `@import` by itself. `postcss-import` does, it finds packages in
`node_modules`, and it writes a file that two entries share once.

```sh
npm install --save-dev postcss postcss-import
```

```js postcss.config.js
export default {
  plugins: {
    // First: the plugins after it then see one stylesheet with everything in it.
    'postcss-import': {},
  },
};
```

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

## The whole theme

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## Imports come first

CSS wants every `@import` before any rule, and `postcss-import` holds to it. Put the themes at
the top of the file and your own rules under them.

## Tailwind CSS v3

Tailwind v3 runs as a PostCSS plugin, after `postcss-import`:

```js postcss.config.js
export default {
  plugins: {
    'postcss-import': {},
    tailwindcss: {},
  },
};
```

```css src/app.css
@layer tailwind-base, empty-tortilla;

@import 'tailwindcss/base' layer(tailwind-base);
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import 'tailwindcss/components';
@import 'tailwindcss/utilities';
```

Tailwind v3 writes its rules in no cascade layer, and a theme's are all in one
(`empty-tortilla`), so everything Tailwind writes wins over the theme. For its utilities that
is the point: one in a class prop changes a component. Its reset would take the padding, the
fill and the border off every control as well, so the reset goes in a layer of its own, named
before the theme's. ([Making a theme yours](./customizing.md) says more about the layer.) For
Tailwind v4 see [Tailwind CSS](./tailwind.md).

## Older browsers

The themes use CSS nesting and `light-dark()`. See [Older browsers](./older-browsers.md) for
lowering both.
