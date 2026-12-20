# A plain HTML page

No bundler, no build: a theme is a file the browser can read as it is.

## The whole theme, from a CDN

One `<link>` in the page's `<head>`. Pin the version, so a page looks tomorrow as it does today:

```html index.html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@empty-tortilla/css-themes@0.1.0/tortilla.min.css"
/>
```

That is every component of the library, minified, in one request. For a page without a build
it is the right default: one file, cached for good.

## Serving the files yourself

The package is plain files. Install it, or download it, and serve the folder:

```sh
npm install @empty-tortilla/css-themes
cp -r node_modules/@empty-tortilla/css-themes public/themes
```

```html index.html
<link rel="stylesheet" href="/themes/tortilla.min.css" />
```

## Only some components

Link a component's own file instead of the whole theme. It is a short list of `@import`s with
relative paths, which the browser follows by itself, so the folders have to stay together as
they are in the package (`base/` beside `tortilla/`):

```html index.html
<link rel="stylesheet" href="/themes/tortilla/button.css" />
<link rel="stylesheet" href="/themes/tortilla/select.css" />
<link rel="stylesheet" href="/themes/tortilla/dialog.css" />
```

A file two of them share (the properties, the popover that both a select and a menu open) is
fetched once. What you pay for is a request for each file and one round trip to discover them,
so this is worth it for a page with a handful of components and not for an app with fifty: past
a dozen, link the whole theme.

The same from a stylesheet of your own:

```css site.css
@import '/themes/tortilla/button.css';
@import '/themes/tortilla/select.css';
```

## Before the components have rendered

The components draw their markup from JavaScript. On a page whose HTML arrives first, link the
library's pre-hydration stylesheet too, so a tag is not shown before it has rendered. It holds
no styling, and it goes before the theme:

```html index.html
<link rel="stylesheet" href="/node_modules/@empty-tortilla/core/dist/prehydrate.css" />
<link rel="stylesheet" href="/themes/tortilla.min.css" />
```

## Light and dark without a build

A theme is light until the page asks for something else, and `data-et-scheme` on the root is
how: `auto` follows the operating system, `dark` and `light` pin one.

```html index.html
<html lang="en" data-et-scheme="auto">
  …
</html>
```

To switch it from a button:

```html index.html
<button type="button" id="scheme">Light / dark</button>
<script>
  document.getElementById('scheme').addEventListener('click', () => {
    const root = document.documentElement;
    const dark =
      root.dataset.etScheme === 'auto'
        ? matchMedia('(prefers-color-scheme: dark)').matches
        : root.dataset.etScheme === 'dark';
    root.dataset.etScheme = dark ? 'light' : 'dark';
  });
</script>
```

Beside `data-et-scope`, the attribute pins one part of the page:

```html index.html
<aside data-et-scope data-et-scheme="dark">…</aside>
```

The attribute is `color-scheme` underneath. A page with no build has the theme as written, so
`color-scheme` works here wherever you set it, an inline `style="color-scheme: dark"` included.
A build that rewrites `light-dark()` does not follow an inline style: see
[Older browsers](./older-browsers.md).

## Changing it

A `<style>` after the link, or a stylesheet of your own:

```html index.html
<style>
  :root {
    --et-accent: light-dark(#7a3cff, #b79bff);
    --et-radius: 2px;
  }
</style>
```

See [Making a theme yours](./customizing.md) for the properties.
