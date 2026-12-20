# Vue

`@empty-tortilla/vue` has a component for every element of the library. A theme asks nothing of
Vue: it styles the tag each component renders. This guide is for a Vue app built with Vite. For
server rendering see [Nuxt](./nuxt.md).

## Write the themes' attributes on the component

`data-variant`, `data-tone` and `data-size` go on the component and reach its tag unchanged:

```vue src/components/Order.vue
<script setup lang="ts">
import { EmptyTortillaBadge, EmptyTortillaButton } from '@empty-tortilla/vue';
</script>

<template>
  <EmptyTortillaButton data-variant="primary" label="Place order" />
  <EmptyTortillaButton data-variant="ghost" data-size="sm" label="Cancel" />
  <EmptyTortillaBadge data-tone="success" label="Open now" />
</template>
```

`vue-tsc` accepts them with no declaration.

## Import a component's styles beside it

In the script, not in a `<style>` block:

```vue src/components/Order.vue
<script setup lang="ts">
import { EmptyTortillaBadge, EmptyTortillaButton } from '@empty-tortilla/vue';
import '@empty-tortilla/css-themes/tortilla/badge.js';
import '@empty-tortilla/css-themes/tortilla/button.js';
</script>
```

Each line brings one component's styles and those of what it is built from. A file two
components share is in the build once, and a component you never import leaves no CSS behind.

A `<style>` block is a stylesheet of its own. Two components that each `@import` an entry
there each get a copy of the files the entries share, and it is left to the minifier to merge
them.

Or load the whole theme, from the stylesheet `main.ts` already imports:

```css src/style.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## A light and dark switch

Every theme pins the scheme from one attribute, `data-et-scheme`. The switch sets it on the
root:

```vue src/components/SchemeSwitch.vue
<script setup lang="ts">
import { ref, watch } from 'vue';
import { EmptyTortillaButton } from '@empty-tortilla/vue';
import '@empty-tortilla/css-themes/tortilla/button.js';

const dark = ref(matchMedia('(prefers-color-scheme: dark)').matches);

watch(dark, (value) => {
  document.documentElement.dataset.etScheme = value ? 'dark' : 'light';
});
</script>

<template>
  <EmptyTortillaButton
    data-variant="ghost"
    :label="dark ? 'Light' : 'Dark'"
    @empty-tortilla-button-click="dark = !dark"
  />
</template>
```

The switch starts from the operating system's scheme, so let the page start there too: put
`data-et-scheme="auto"` on `<html>` in `index.html`. Without the attribute a theme is light,
whatever the system says. For one part of a page, put `data-et-scope data-et-scheme="dark"` on
its element.

The attribute is `color-scheme` underneath, and a `color-scheme` in your stylesheet still
works. An inline `style="color-scheme: dark"` does nothing in a production build: Vite
rewrites `light-dark()` there, and a rewritten theme only follows a `color-scheme` set in a
stylesheet. [Older browsers](./older-browsers.md) says why.

## The rest

[Vite](./vite.md) has the rest: importing from a stylesheet instead of a script, the unstyled
first paint in development, and Sass.

Checked with Vue 3.5, `@empty-tortilla/vue` 0.0.1 and Vite 8.4, December 2026.
