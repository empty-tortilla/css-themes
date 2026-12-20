# Tailwind CSS

The library takes Tailwind classes through its class props (`outer-class`, and one per part).
A theme and Tailwind work together: the theme gives every component a finished look, and a
utility in a class prop changes one thing on one instance. For that the theme has to sit in a
cascade layer under Tailwind's utilities.

This guide is for Tailwind v4. For v3 see [PostCSS](./postcss.md).

## Import the theme into the `components` layer

```css src/app.css
@import 'tailwindcss';
@import '@empty-tortilla/css-themes/tortilla.css' layer(components);
```

Tailwind's layers are, in order, `theme`, `base`, `components`, `utilities`. In `components`
the theme wins over Tailwind's reset and loses to every utility:

```html index.html
<!-- The theme's button, with a wider one-off margin from Tailwind. -->
<empty-tortilla-button data-variant="primary" label="Place order" outer-class="mt-8 w-full">
</empty-tortilla-button>
```

The theme's own layer, `empty-tortilla`, is then inside `components`
(`components.empty-tortilla`) and sorts with it. Without `layer(…)` it would be a layer of its
own, named after Tailwind's four and so above them all: no utility could change a component.

## Only some components

Tailwind writes a stylesheet out wherever it is imported, so three component entries would
carry the files they share three times. Import the files themselves instead, each once. The
package prints the list, with the layer on every line:

```sh
npx @empty-tortilla/css-themes tortilla button select dialog --layer components
```

```css src/app.css
@import 'tailwindcss';
@import '@empty-tortilla/css-themes/base/_tokens.css' layer(components);
@import '@empty-tortilla/css-themes/tortilla/_theme.css' layer(components);
@import '@empty-tortilla/css-themes/base/button.css' layer(components);
/* …the rest of what it printed */
```

Run it again when you start using another component.

## The theme's colours as utilities

Name the theme's properties in Tailwind's own, and `bg-accent`, `text-muted` and the rest
exist, follow the theme, and switch with the colour scheme:

```css src/app.css
@theme inline {
  --color-page: var(--et-bg);
  --color-surface: var(--et-surface);
  --color-ink: var(--et-fg);
  --color-muted: var(--et-fg-muted);
  --color-line: var(--et-line);
  --color-accent: var(--et-accent);
  --color-on-accent: var(--et-on-accent);
  --color-danger: var(--et-danger);

  --radius-control: var(--et-control-radius);
  --font-sans: var(--et-font);
  --font-mono: var(--et-font-mono);
}
```

```html index.html
<header class="border-b border-line bg-surface text-ink">…</header>
```

`inline` matters: it makes the utility read `var(--et-accent)` where it is used, so it follows
a `data-et-scope` and a pinned colour scheme like the components do.

## Dark mode

Tailwind's `dark:` variant follows the operating system out of the box. A theme does when the
page asks it to: put `data-et-scheme="auto"` on `<html>`, and with no switch in your app there
is nothing else to write. (Without the attribute a theme is light: it never sets a colour
scheme on a page by itself.)

With a switch, set the attribute to `light` or `dark` (for "system", from
`matchMedia('(prefers-color-scheme: dark)')`), and point `dark:` at the same attribute, so
one attribute moves the theme and your utilities together:

```css src/app.css
@custom-variant dark (&:where([data-et-scheme='dark'], [data-et-scheme='dark'] *));
```

If your app already toggles a `.dark` class, keep it and tie the theme to it instead:

```css src/app.css
.dark {
  color-scheme: dark;
}
@custom-variant dark (&:where(.dark, .dark *));
```

Either way the rule is in a stylesheet, which is what counts: an inline
`style="color-scheme: dark"` changes nothing in a build that rewrites `light-dark()`
([Older browsers](./older-browsers.md) says why).

## With the Vite plugin, PostCSS or the CLI

The imports above are written the same way with `@tailwindcss/vite`, `@tailwindcss/postcss`
and `@tailwindcss/cli`: it is Tailwind that reads the stylesheet in all three. (The package's
own tests run them through the CLI.)
