# Quick start

A theme is a stylesheet. Load one on a page that uses empty-tortilla's components and every
component on it is styled: there are no classes to add and nothing to configure. Nothing else
on the page changes: a theme styles the library's elements and no others.

## 1. Install

```sh
npm install @empty-tortilla/core @empty-tortilla/css-themes
```

## 2. Load a theme

The whole theme, from the stylesheet your app already has:

```css app.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

Or only the components you use. Each line brings one component and everything it is built
from; a file two of them share is loaded once.

```css app.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

The name after the theme is the element's tag without `empty-tortilla-`:
`<empty-tortilla-date-picker>` is `date-picker.css`.

## 3. Write the components

As the library documents them. Three attributes on the tag are the themes' own vocabulary, and
every theme understands them:

```html index.html
<empty-tortilla-button data-variant="primary" label="Place order"></empty-tortilla-button>
<empty-tortilla-button label="Save for later"></empty-tortilla-button>
<empty-tortilla-button data-variant="ghost" data-size="sm" label="Cancel"></empty-tortilla-button>

<empty-tortilla-badge data-tone="success" label="Open now"></empty-tortilla-badge>
```

| Attribute      | Values                                                                  | On                                      |
| -------------- | ----------------------------------------------------------------------- | --------------------------------------- |
| `data-variant` | `primary`, `soft`, `ghost`, `danger`. None is the plain, secondary look | Buttons and what is built from them     |
| `data-tone`    | `accent`, `success`, `warning`, `danger`, `info`                        | Badges, chips, alerts, status, progress |
| `data-size`    | `sm`, `lg`. None is medium                                              | Controls                                |

To size several controls at once, put `data-et-size="sm"` (or `lg`) on any element around
them.

With a framework wrapper the attributes are written the same way:
`<EmptyTortillaButton data-variant="primary" label="Place order" />`.

## 4. Light and dark

Every theme has both. Which one is the page's to say, never the theme's: a theme does not set
a colour scheme on a page that did not ask, so without anything it is light. Ask with
`data-et-scheme` on the root:

```html index.html
<html lang="en" data-et-scheme="auto">
  …
</html>
```

`auto` follows the operating system. `light` and `dark` pin one, which is what a switch sets.
Beside `data-et-scope`, the attribute decides for one part of a page alone:

```html index.html
<aside data-et-scope data-et-scheme="dark">…</aside>
```

The attribute is `color-scheme` underneath, and a `color-scheme` in your own stylesheet still
works. An inline `style="color-scheme: dark"` does nothing in a build that rewrites
`light-dark()`: see [Older browsers](./older-browsers.md).

## 5. The page around the components

A theme leaves it alone: your headings, your links, your `<body>` and another library's
widgets look as they did. For the theme's own page, its ground, its text colour, its type and
its scrollbars, ask on `<body>`:

```html index.html
<body data-et-page>
  …
</body>
```

Or take what you want of it in a rule of your own, from the same properties:

```css app.css
body {
  background: var(--et-bg);
  color: var(--et-fg);
  font-family: var(--et-font);
}
```

## 6. Your own CSS wins

Every rule in the package is in one cascade layer, `empty-tortilla`, so whatever you write in
your own stylesheet wins over the theme: a class, an attribute selector, a property on
`:root`, loaded before the theme or after.

That goes for rules you did not mean for the components too. A starter project's stylesheet
that styles `button` or `a`, or a reset such as `* { padding: 0; }`, wins over the theme like
any other rule of yours. Take those rules out, or put that stylesheet in a layer named before
the theme's:

```css app.css
@layer reset, empty-tortilla;

@import './reset.css' layer(reset);
@import '@empty-tortilla/css-themes/tortilla.css';
```

[Making a theme yours](./customizing.md) has the rest.

## Where next

- Which file to import, and what each tool does with it: [How the package is laid out](./packaging.md).
- Your accent, your corners, one region styled apart: [Making a theme yours](./customizing.md).
- Your setup: [a plain page](./plain-html.md), [Vite](./vite.md), [webpack](./webpack.md),
  [esbuild](./esbuild.md), [Sass](./sass.md), [PostCSS](./postcss.md),
  [Tailwind CSS](./tailwind.md).
