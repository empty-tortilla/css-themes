# SvelteKit

SvelteKit builds with Vite. A stylesheet imported in the root layout is linked in the `<head>`
of every page the server sends. The components are the library's own tags in the markup, as
[Svelte](./svelte.md) shows, and they render in the browser.

## The whole theme

Import it in the root layout:

```svelte src/routes/+layout.svelte
<script lang="ts">
  import '@empty-tortilla/css-themes/tortilla.css';

  let { children } = $props();
</script>

{@render children()}
```

## Only some components

Import the entries in one stylesheet, and that stylesheet in the root layout:

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

```svelte src/routes/+layout.svelte
<script lang="ts">
  import '../app.css';

  let { children } = $props();
</script>

{@render children()}
```

Vite inlines the imports, and a file two components share is written once.

Do not import the `.css` entries from a script instead. Each is then bundled by itself, with
its own copy of the files the entries share, and it is left to the minifier to merge them.

## Beside each component

The `.js` entries are written once as well, and go where the component is imported. A page
then links only what it imports: with two routes, the files both use went to one stylesheet
that both link, and the select's and the dialog's to one each.

```svelte src/routes/+page.svelte
<script lang="ts">
  import '@empty-tortilla/core/components/empty-tortilla-button.js';
  import '@empty-tortilla/css-themes/tortilla/button.js';

  import '@empty-tortilla/core/components/empty-tortilla-select.js';
  import '@empty-tortilla/css-themes/tortilla/select.js';
</script>

<empty-tortilla-select label="Tortilla">
  <option>Corn</option>
  <option>Flour</option>
</empty-tortilla-select>
<empty-tortilla-button data-variant="primary" label="Place order"></empty-tortilla-button>
```

They need one line of configuration. The server loads a package from `node_modules` as it is,
and Node cannot import a stylesheet. Without the line `vite build` passes, and then the
development server and the built one answer with an error (`Unknown file extension ".css"`):

```ts vite.config.ts
import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  ssr: { noExternal: ['@empty-tortilla/css-themes'] },
  plugins: [sveltekit({ adapter: adapter() })],
});
```

## Register the components

Import each component from `@empty-tortilla/core` in the page or component that uses it, as
above, or all of them with `import '@empty-tortilla/svelte'`. The import runs on the server
too, without error.

> The library's lazy loader, `defineCustomElements()` from `@empty-tortilla/core/loader` called
> in `onMount`, did not work here. The browser asked for a file that was not there
> (`empty-tortilla-select.entry.js`, a 404), in development and in the build, and no component
> rendered.

## Before the components have rendered

The server sends each component as a bare tag, and the element renders once its script has
run. Import the library's pre-hydration stylesheet in the root layout, so a tag is not shown in
between. It holds no styling:

```svelte src/routes/+layout.svelte
<script lang="ts">
  import '@empty-tortilla/core/prehydrate.css';
  import '../app.css';

  let { children } = $props();
</script>

{@render children()}
```

## Light and dark without a flash

Every theme takes the scheme from one attribute, `data-et-scheme`: `auto` follows the
operating system, `light` and `dark` pin one. Keep a person's choice in a cookie, and have the
server write it on `<html>`. Put a placeholder in the page template:

```html src/app.html
<!doctype html>
<html lang="en" data-et-scheme="%scheme%">
  <head>
    <meta charset="utf-8" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
```

Fill it in a server hook:

```ts src/hooks.server.ts
import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = ({ event, resolve }) => {
  const cookie = event.cookies.get('scheme');
  const scheme = cookie === 'light' || cookie === 'dark' ? cookie : 'auto';

  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('%scheme%', scheme),
  });
};
```

The switch sets the attribute and the cookie:

```svelte src/lib/SchemeSwitch.svelte
<script lang="ts">
  import '@empty-tortilla/core/components/empty-tortilla-button.js';

  function toggle() {
    const root = document.documentElement;
    const dark =
      root.dataset.etScheme === 'auto'
        ? matchMedia('(prefers-color-scheme: dark)').matches
        : root.dataset.etScheme === 'dark';
    const scheme = dark ? 'light' : 'dark';
    root.dataset.etScheme = scheme;
    document.cookie = `scheme=${scheme}; path=/; max-age=31536000`;
  }
</script>

<empty-tortilla-button
  data-variant="ghost"
  label="Light / dark"
  onemptyTortillaButtonClick={toggle}
></empty-tortilla-button>
```

Without the cookie the attribute is `auto`, and the page follows the operating system. For one
part of a page, put `data-et-scope data-et-scheme="dark"` on its element.

The attribute is `color-scheme` underneath, and a `color-scheme` in your stylesheet still
works. An inline `style="color-scheme: dark"` on `<html>` does nothing in a production build:
Vite rewrites `light-dark()` there, and a rewritten theme only follows a `color-scheme` set in
a stylesheet. [Older browsers](./older-browsers.md) says why. To ship the theme as written,
name browsers that have `light-dark()`, and the inline style works as well:

```ts vite.config.ts
export default defineConfig({
  build: { cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'] },
  plugins: [sveltekit({ adapter: adapter() })],
});
```

Checked with SvelteKit 3.5 (Svelte 5.62, Vite 8.4, `adapter-auto`): `vite build` with
`vite preview`, `vite dev` and `svelte-check`, December 2026.
