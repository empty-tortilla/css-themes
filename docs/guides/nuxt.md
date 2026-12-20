# Nuxt

Nuxt builds with Vite, and takes global stylesheets from the `css` list in `nuxt.config.ts`.
What is listed there is linked in the `<head>` of the page the server sends, in development
too. The components are `@empty-tortilla/vue`'s, written as [Vue](./vue.md) shows, and they
render in the browser: see the section on that below before you write the first one.

## The whole theme

```ts nuxt.config.ts
export default defineNuxtConfig({
  css: ['@empty-tortilla/css-themes/tortilla.css'],
});
```

## Only some components

Import the entries in one stylesheet of your own, and list that stylesheet:

```css app/assets/css/main.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

```ts nuxt.config.ts
export default defineNuxtConfig({
  css: ['~/assets/css/main.css'],
});
```

Vite inlines the imports, and a file two components share is written once.

Do not list the entries one by one in `css`, or import the `.css` entries from a script. Each
is then bundled by itself, with its own copy of the files the entries share: four entries had
the theme's properties four times before the minifier merged what it could.

The `.js` entries, imported beside each component, are written once as well. They need one
line of configuration, because the development server loads the package as it is and Node
cannot import a stylesheet (`Unknown file extension ".css"`):

```ts nuxt.config.ts
export default defineNuxtConfig({
  build: { transpile: ['@empty-tortilla/css-themes'] },
});
```

```vue app/pages/index.vue
<script setup lang="ts">
import { EmptyTortillaButton, EmptyTortillaSelect } from '@empty-tortilla/vue';
import '@empty-tortilla/css-themes/tortilla/button.js';
import '@empty-tortilla/css-themes/tortilla/select.js';
</script>
```

## Render the components in the browser

Put the components inside `<ClientOnly>`:

```vue app/pages/index.vue
<script setup lang="ts">
import { EmptyTortillaButton, EmptyTortillaSelect } from '@empty-tortilla/vue';
</script>

<template>
  <ClientOnly>
    <EmptyTortillaSelect label="Tortilla">
      <option>Corn</option>
      <option>Flour</option>
    </EmptyTortillaSelect>
    <EmptyTortillaButton data-variant="primary" label="Place order" />
  </ClientOnly>
</template>
```

The server then sends nothing for them, the theme is already in the `<head>`, and each
component renders once, styled.

> Outside `<ClientOnly>` the server sends each component as a bare tag, and here that went
> wrong when Vue hydrated the page: it took off the class a component marks itself rendered
> with, so every component was hidden again for three seconds, and a select was left empty.
> That is between the components and Vue, with or without a theme.

For tags the server does send, the library has a pre-hydration stylesheet that hides them until
they have rendered. It holds no styling, and goes first in the list:

```ts nuxt.config.ts
export default defineNuxtConfig({
  css: ['@empty-tortilla/core/prehydrate.css', '~/assets/css/main.css'],
});
```

## Light and dark without a flash

Every theme takes the scheme from one attribute, `data-et-scheme`: `auto` follows the
operating system, `light` and `dark` pin one. Keep a person's choice in a cookie and write it
on `<html>` with `useHead`, and the server renders the attribute:

```vue app/app.vue
<script setup lang="ts">
import { EmptyTortillaButton } from '@empty-tortilla/vue';

const scheme = useCookie<string | undefined>('scheme', { maxAge: 60 * 60 * 24 * 365 });

useHead({ htmlAttrs: { 'data-et-scheme': computed(() => scheme.value ?? 'auto') } });

function toggle() {
  const dark = scheme.value
    ? scheme.value === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  scheme.value = dark ? 'light' : 'dark';
}
</script>

<template>
  <ClientOnly>
    <EmptyTortillaButton
      data-variant="ghost"
      label="Light / dark"
      @empty-tortilla-button-click="toggle"
    />
  </ClientOnly>
  <NuxtPage />
</template>
```

Without the cookie the attribute is `auto`, and the page follows the operating system. For one
part of a page, put `data-et-scope data-et-scheme="dark"` on its element.

The attribute is `color-scheme` underneath, and a `color-scheme` in your stylesheet still
works. An inline `style="color-scheme: dark"` on `<html>` does nothing in a production build:
Vite rewrites `light-dark()` there, and a rewritten theme only follows a `color-scheme` set in
a stylesheet. [Older browsers](./older-browsers.md) says why. To ship the theme as written,
name browsers that have `light-dark()`, and the inline style works as well:

```ts nuxt.config.ts
export default defineNuxtConfig({
  vite: {
    build: { cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'] },
  },
});
```

Checked with Nuxt 4.7 (Vite 8.4, Vue 3.5) and `@empty-tortilla/vue` 0.0.1: `nuxt build` with
its Node server, `nuxt dev` and `nuxt typecheck`, December 2026.
