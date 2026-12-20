# Svelte

Svelte renders the library's tags as they are, so there are no wrapper components and nothing
between a theme and the page. `@empty-tortilla/svelte` registers every tag in one import. This
guide is for a Svelte 5 app built with Vite. For server rendering see
[SvelteKit](./sveltekit.md).

## Write the themes' attributes on the tag

```svelte src/lib/Order.svelte
<script lang="ts">
  import '@empty-tortilla/svelte';
</script>

<empty-tortilla-button data-variant="primary" label="Place order"></empty-tortilla-button>
<empty-tortilla-button data-variant="ghost" data-size="sm" label="Cancel"></empty-tortilla-button>
<empty-tortilla-badge data-tone="success" label="Open now"></empty-tortilla-badge>
```

`svelte-check` accepts the tags and the attributes with no declaration.

## Import a component's styles beside it

To ship only the components you use, import each from `@empty-tortilla/core` in place of the
one import above, and its styles on the next line:

```svelte src/lib/Order.svelte
<script lang="ts">
  import '@empty-tortilla/core/components/empty-tortilla-button.js';
  import '@empty-tortilla/css-themes/tortilla/button.js';

  import '@empty-tortilla/core/components/empty-tortilla-badge.js';
  import '@empty-tortilla/css-themes/tortilla/badge.js';
</script>
```

Each `.js` entry brings one component's styles and those of what it is built from. A file two
components share is in the build once, and a component you never import leaves no CSS behind.
The entries work the same beside `import '@empty-tortilla/svelte'`.

Import them in the script, not in a `<style>` block. Vite follows an `@import` there too, and
the rules come out unscoped, but each block is a stylesheet of its own: two components that
each `@import` an entry get a copy of the files the entries share, and it is left to the
minifier to merge them.

Or load the whole theme, from the stylesheet `main.ts` already imports:

```css src/app.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## A light and dark switch

Every theme pins the scheme from one attribute, `data-et-scheme`. The switch sets it on the
root:

```svelte src/lib/SchemeSwitch.svelte
<script lang="ts">
  import '@empty-tortilla/core/components/empty-tortilla-button.js';
  import '@empty-tortilla/css-themes/tortilla/button.js';

  let dark = $state(matchMedia('(prefers-color-scheme: dark)').matches);

  function toggle() {
    dark = !dark;
    document.documentElement.dataset.etScheme = dark ? 'dark' : 'light';
  }
</script>

<empty-tortilla-button
  data-variant="ghost"
  label={dark ? 'Light' : 'Dark'}
  onemptyTortillaButtonClick={toggle}
></empty-tortilla-button>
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

Checked with Svelte 5.62, `@empty-tortilla/svelte` 0.0.1 and Vite 8.4, December 2026.
