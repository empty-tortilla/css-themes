# React

`@empty-tortilla/react` has a component for every element of the library. A theme asks nothing
of React: it styles the tag each component renders. This guide is for a React app built with
Vite. For the App Router and the Pages Router see [Next.js](./nextjs.md).

## Write the themes' attributes as props

`data-variant`, `data-tone` and `data-size` go on the component and reach its tag unchanged:

```tsx src/Order.tsx
import { EmptyTortillaBadge, EmptyTortillaButton } from '@empty-tortilla/react';

export function Order() {
  return (
    <>
      <EmptyTortillaButton data-variant="primary" label="Place order" />
      <EmptyTortillaButton data-variant="ghost" data-size="sm" label="Cancel" />
      <EmptyTortillaBadge data-tone="success" label="Open now" />
    </>
  );
}
```

TypeScript accepts them with no declaration.

## Import a component's styles beside it

```tsx src/Order.tsx
import { EmptyTortillaBadge, EmptyTortillaButton } from '@empty-tortilla/react';
import '@empty-tortilla/css-themes/tortilla/badge.js';
import '@empty-tortilla/css-themes/tortilla/button.js';
```

Each line brings one component's styles and those of what it is built from. A file two
components share is in the build once, and a component you never import leaves no CSS behind.

Or load the whole theme, from the stylesheet `main.tsx` already imports:

```css src/index.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

## A light and dark switch

Every theme pins the scheme from one attribute, `data-et-scheme`. The switch sets it on the
root:

```tsx src/SchemeSwitch.tsx
import { useState } from 'react';
import { EmptyTortillaButton } from '@empty-tortilla/react';
import '@empty-tortilla/css-themes/tortilla/button.js';

export function SchemeSwitch() {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);

  function toggle() {
    document.documentElement.dataset.etScheme = dark ? 'light' : 'dark';
    setDark(!dark);
  }

  return (
    <EmptyTortillaButton
      data-variant="ghost"
      label={dark ? 'Light' : 'Dark'}
      onEmptyTortillaButtonClick={toggle}
    />
  );
}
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

Checked with React 19.3, `@empty-tortilla/react` 0.0.1 and Vite 8.4, December 2026.
