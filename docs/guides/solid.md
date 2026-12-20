# Solid

Solid renders the library's tags as they are: there is no wrapper package, and nothing between
a theme and the page. This guide is for a Solid app built with Vite.

## Write the themes' attributes on the tag

```tsx src/Order.tsx
import '@empty-tortilla/core/components/empty-tortilla-button.js';
import '@empty-tortilla/core/components/empty-tortilla-badge.js';

export function Order() {
  return (
    <>
      <empty-tortilla-button data-variant="primary" label="Place order" />
      <empty-tortilla-button data-variant="ghost" data-size="sm" label="Cancel" />
      <empty-tortilla-badge data-tone="success" label="Open now" />
    </>
  );
}
```

TypeScript needs the tags declared, as the library's README shows. Once a tag is declared, the
`data-*` attributes need nothing more. In Solid 2 the JSX types are in `@solidjs/web`, so that
is the module to declare them in:

```ts src/custom-elements.d.ts
import type { JSX } from '@solidjs/web';

type AnyElementProps = JSX.HTMLAttributes<HTMLElement> & Record<string, unknown>;

declare module '@solidjs/web' {
  namespace JSX {
    interface IntrinsicElements {
      'empty-tortilla-button': AnyElementProps;
      'empty-tortilla-badge': AnyElementProps;
    }
  }
}
```

In Solid 1 write `solid-js` in both places.

## Import a component's styles beside it

```tsx src/Order.tsx
import '@empty-tortilla/core/components/empty-tortilla-button.js';
import '@empty-tortilla/css-themes/tortilla/button.js';

import '@empty-tortilla/core/components/empty-tortilla-badge.js';
import '@empty-tortilla/css-themes/tortilla/badge.js';
```

Each `.js` entry brings one component's styles and those of what it is built from. A file two
components share is in the build once, and a component you never import leaves no CSS behind.

Or load the whole theme, from the stylesheet `index.tsx` already imports:

```css src/index.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## A light and dark switch

Every theme pins the scheme from one attribute, `data-et-scheme`. The switch sets it on the
root:

```tsx src/SchemeSwitch.tsx
import { createSignal } from 'solid-js';
import '@empty-tortilla/core/components/empty-tortilla-button.js';
import '@empty-tortilla/css-themes/tortilla/button.js';

export function SchemeSwitch() {
  const [dark, setDark] = createSignal(matchMedia('(prefers-color-scheme: dark)').matches);

  const toggle = () => {
    const next = !dark();
    document.documentElement.dataset.etScheme = next ? 'dark' : 'light';
    setDark(next);
  };

  return (
    <empty-tortilla-button
      data-variant="ghost"
      label={dark() ? 'Light' : 'Dark'}
      ref={(el: HTMLElement) => el.addEventListener('emptyTortillaButtonClick', toggle)}
    />
  );
}
```

The switch starts from the operating system's scheme, so let the page start there too: put
`data-et-scheme="auto"` on `<html>` in `index.html`. Without the attribute a theme is light,
whatever the system says. For one part of a page, put `data-et-scope data-et-scheme="dark"` on
its element.

The listener is added through `ref` because Solid 2 has no `on:` namespace: its compiler
refuses `on:emptyTortillaButtonClick`. The `ref` form works in Solid 1 as well.

The attribute is `color-scheme` underneath, and a `color-scheme` in your stylesheet still
works. An inline `style="color-scheme: dark"` does nothing in a production build: Vite
rewrites `light-dark()` there, and a rewritten theme only follows a `color-scheme` set in a
stylesheet. [Older browsers](./older-browsers.md) says why.

## The rest

[Vite](./vite.md) has the rest: importing from a stylesheet instead of a script, the unstyled
first paint in development, and Sass.

Checked with Solid 2.0 (`@solidjs/vite-plugin` 3.0) and Solid 1.9 (`vite-plugin-solid` 2.11),
both on Vite 8.4, December 2026.
