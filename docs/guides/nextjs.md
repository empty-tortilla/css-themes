# Next.js

Next.js bundles CSS itself, with Turbopack or with webpack, and needs no configuration for a
theme. A stylesheet imported from a layout or a component is a `<link>` in the `<head>` of the
page the server sends. The components render in the browser: use `@empty-tortilla/react` from
client components, as [React](./react.md) shows.

This guide is for the App Router. The Pages Router has a section at the end.

## The whole theme

Import it in the root layout, before your own stylesheet:

```tsx app/layout.tsx
import '@empty-tortilla/css-themes/tortilla.css';
import './globals.css';
```

## Only some components

Import a component's `.css` entry where you import the component, from the script:

```tsx app/order.tsx
'use client';

import { EmptyTortillaButton, EmptyTortillaSelect } from '@empty-tortilla/react';
import '@empty-tortilla/css-themes/tortilla/button.css';
import '@empty-tortilla/css-themes/tortilla/select.css';

export function Order() {
  return (
    <>
      <EmptyTortillaSelect label="Tortilla">
        <option>Corn</option>
        <option>Flour</option>
      </EmptyTortillaSelect>
      <EmptyTortillaButton data-variant="primary" label="Place order" />
    </>
  );
}
```

Both bundlers treat every file an entry lists as a module, so a file two components share is
written once. Between two routes it goes to a stylesheet both pages link, and each route
carries only what is its own. The same imports work in `app/layout.tsx` or a page.

The `.js` entries do the same in the App Router. Use the `.css` ones: they also work in the
Pages Router, where the `.js` ones fail the build.

In `globals.css` the two bundlers differ. Turbopack writes a shared file once. webpack does
not: three `@import`s of three entries came out as two stylesheets, each carrying the theme's
properties, 58 kB where the list below gives 41 kB. If you import in a stylesheet and build
with webpack, import the files themselves, each once:

```sh
npx @empty-tortilla/css-themes tortilla button select dialog
```

```css app/globals.css
@import '@empty-tortilla/css-themes/base/_tokens.css';
@import '@empty-tortilla/css-themes/tortilla/_theme.css';
/* …the rest of what it printed */
```

## Before the components have rendered

The server sends each component as a bare tag, and the element renders once its script has
run. Import the library's pre-hydration stylesheet first in the root layout, so a tag is not
shown in between. It holds no styling:

```tsx app/layout.tsx
import '@empty-tortilla/core/prehydrate.css';
import '@empty-tortilla/css-themes/tortilla.css';
import './globals.css';
```

## Light and dark without a flash

Every theme takes the scheme from one attribute, `data-et-scheme`: `auto` follows the
operating system, `light` and `dark` pin one. Keep a person's choice in a cookie and write it
on `<html>` in the root layout. The server's HTML is then right from the first byte:

```tsx app/layout.tsx
import { cookies } from 'next/headers';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const scheme = (await cookies()).get('scheme')?.value;

  return (
    <html lang="en" data-et-scheme={scheme ?? 'auto'}>
      <body>{children}</body>
    </html>
  );
}
```

```tsx app/scheme-switch.tsx
'use client';

import { EmptyTortillaButton } from '@empty-tortilla/react';
import '@empty-tortilla/css-themes/tortilla/button.css';

export function SchemeSwitch() {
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

  return (
    <EmptyTortillaButton
      data-variant="ghost"
      label="Light / dark"
      onEmptyTortillaButtonClick={toggle}
    />
  );
}
```

Without the cookie the attribute is `auto`, and the page follows the operating system. For one
part of a page, put `data-et-scope data-et-scheme="dark"` on its element. Reading a cookie in
the root layout makes every route render on demand: `next build` lists them as `ƒ`, not `○`.

The attribute is `color-scheme` underneath, and a `color-scheme` in `globals.css` still works.
Two other ways do not hold up:

- `style={{ colorScheme: scheme }}` on `<html>` works with webpack and does nothing with
  Turbopack. Turbopack rewrites `light-dark()` for the browsers Next.js targets by default
  (Chrome 111, Safari 16.4), and a rewritten theme only follows a `color-scheme` set in a
  stylesheet. webpack leaves the theme as written. [Older browsers](./older-browsers.md) says
  why.
- An inline script in `<head>` that sets the attribute from `localStorage` loses it on a page
  with the components. A component that has rendered before React hydrates is a hydration
  mismatch (React logs error 418), React then renders the document again in the browser, and
  the attribute was gone after every load here. On a page with no components it stayed.

To have Turbopack leave the theme as written, name browsers that have `light-dark()`:

```json package.json
{
  "browserslist": ["chrome 123", "edge 123", "firefox 120", "safari 17.5"]
}
```

## Pages Router

Import the theme, or the `.css` entries, in `pages/_app.tsx`. The entries can also be imported
in a page or a component, as above:

```tsx pages/_app.tsx
import '@empty-tortilla/core/prehydrate.css';
import '@empty-tortilla/css-themes/tortilla.css';
import '../styles/globals.css';
```

The `.js` entries fail the build here unless Next.js compiles the package:

```ts next.config.ts
const nextConfig = {
  transpilePackages: ['@empty-tortilla/css-themes'],
};

export default nextConfig;
```

React does not render `<html>` in the browser in this router, so the inline script does hold:

```tsx pages/_document.tsx
import { Head, Html, Main, NextScript } from 'next/document';

const pinScheme = `
  try {
    const scheme = localStorage.getItem('scheme');
    if (scheme) document.documentElement.dataset.etScheme = scheme;
  } catch {}
`;

export default function Document() {
  return (
    <Html lang="en" data-et-scheme="auto">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: pinScheme }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
```

The switch then writes `localStorage.setItem('scheme', scheme)` in place of the cookie.

Checked with Next.js 16.5 (Turbopack and webpack, App Router and Pages Router), React 19.3 and
`@empty-tortilla/react` 0.0.1, December 2026.
