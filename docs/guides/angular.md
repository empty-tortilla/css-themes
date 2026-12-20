# Angular

Angular's builder bundles the global stylesheet, `src/styles.css`, and links it from
`index.html`. A theme goes there. The components are `@empty-tortilla/angular`'s.

## The whole theme

```css src/styles.css
@import '@empty-tortilla/css-themes/tortilla.css';
```

Listing `node_modules/@empty-tortilla/css-themes/tortilla.css` under `styles` in `angular.json`
gives the same file.

A new project has a budget of 500 kB for what a page loads first, and a whole theme is more
than that by itself: 606 kB here, 45 kB compressed. `ng build` warned that the budget was
exceeded. Raise the `initial` budget in `angular.json`, or import only the components you use.

## Only some components

```css src/styles.css
@import '@empty-tortilla/css-themes/tortilla/button.css';
@import '@empty-tortilla/css-themes/tortilla/select.css';
@import '@empty-tortilla/css-themes/tortilla/dialog.css';
```

The builder inlines the imports, and a file two components share is written once. The same
entries listed under `styles` in `angular.json` give the same file.

## Write the themes' attributes in the template

```ts src/app/app.ts
import { Component } from '@angular/core';
import { EmptyTortillaButton, EmptyTortillaSelect } from '@empty-tortilla/angular';

@Component({
  selector: 'app-root',
  imports: [EmptyTortillaButton, EmptyTortillaSelect],
  templateUrl: './app.html',
})
export class App {}
```

```html src/app/app.html
<empty-tortilla-select label="Tortilla">
  <option>Corn</option>
  <option>Flour</option>
</empty-tortilla-select>
<empty-tortilla-button data-variant="primary" label="Place order"></empty-tortilla-button>
<empty-tortilla-button data-variant="ghost" data-size="sm" label="Cancel"></empty-tortilla-button>
```

`data-variant`, `data-tone` and `data-size` are plain attributes, and reach the tag unchanged.

## Two places a theme does not work

Keep the theme in the global stylesheet. These two do not style the components:

- An entry imported from TypeScript, `.js` or `.css`. The build passes and writes the styles to
  a `main-….css` that `index.html` never links. The components are unstyled and nothing says
  so.
- An `@import` in a component's own stylesheet. Angular scopes every selector there to that
  component's template (`[_ngcontent-…]`), and the markup the library's components render is
  not part of it, so the rules match nothing. A production build also stops on the
  `anyComponentStyle` budget.

## No unstyled first paint

A production build inlines the rules it judges critical in `index.html` and loads the
stylesheet itself without waiting for it. What it inlined here had no rule for the components'
own markup, which is not in the page until they render. With the stylesheet slowed down, the
components were painted unstyled first.

Turn the inlining off. The stylesheet is then an ordinary `<link>`, and the first paint waits
for it:

```json angular.json
{
  "projects": {
    "your-app": {
      "architect": {
        "build": {
          "configurations": {
            "production": {
              "optimization": { "styles": { "inlineCritical": false } }
            }
          }
        }
      }
    }
  }
}
```

`ng serve` links the stylesheet plainly already.

## Light and dark without a flash

Every theme takes the scheme from one attribute, `data-et-scheme`. Start it at `auto` on
`<html>`, which follows the operating system. Keep a person's choice in `localStorage`, and
set the attribute from a script in the `<head>` of `src/index.html`, before the page paints:

```html src/index.html
<html lang="en" data-et-scheme="auto">
  <head>
    <meta charset="utf-8" />
    <script>
      try {
        const scheme = localStorage.getItem('scheme');
        if (scheme) document.documentElement.dataset.etScheme = scheme;
      } catch {}
    </script>
  </head>
  …
</html>
```

The switch sets the attribute and stores the choice:

```ts src/app/scheme-switch.ts
import { Component } from '@angular/core';
import { EmptyTortillaButton } from '@empty-tortilla/angular';

@Component({
  selector: 'app-scheme-switch',
  imports: [EmptyTortillaButton],
  template: `
    <empty-tortilla-button
      data-variant="ghost"
      label="Light / dark"
      (emptyTortillaButtonClick)="toggle()"
    ></empty-tortilla-button>
  `,
})
export class SchemeSwitch {
  protected toggle() {
    const root = document.documentElement;
    const dark =
      root.dataset['etScheme'] === 'auto'
        ? matchMedia('(prefers-color-scheme: dark)').matches
        : root.dataset['etScheme'] === 'dark';
    const scheme = dark ? 'light' : 'dark';
    root.dataset['etScheme'] = scheme;
    localStorage.setItem('scheme', scheme);
  }
}
```

Until the switch is used the attribute is `auto`, and the page follows the operating system.
For one part of a page, put `data-et-scope data-et-scheme="dark"` on its element.

The attribute is `color-scheme` underneath, and a `color-scheme` in the global stylesheet still
works. Angular's build leaves `light-dark()` as written, so an inline
`style="color-scheme: dark"` works here as well. It does nothing in a build that rewrites the
function. [Older browsers](./older-browsers.md) says why.

## Server rendering

With `@angular/ssr` the server sends each component as a bare tag. The `<head>` of
`src/index.html` is in every page it sends, with the stylesheet and the script above, so the
theme and the scheme need nothing more.

Import the library's pre-hydration stylesheet first in the global stylesheet, so a tag is not
shown before it has rendered. It holds no styling:

```css src/styles.css
@import '@empty-tortilla/core/prehydrate.css';
@import '@empty-tortilla/css-themes/tortilla/button.css';
```

> `ng add @angular/ssr` turns on client hydration, and with it this page broke. Angular
> reported `NG0500`, a mismatch between the server's markup and what it found in the browser,
> where the components had already rendered, and the template's event bindings did nothing.
> Without `provideClientHydration()` in `src/app/app.config.ts` there was no error and
> everything worked. That is between the components and Angular, with or without a theme.

Checked with Angular 22.3 (the `@angular/build` application builder) and
`@empty-tortilla/angular` 0.0.1: `ng build`, `ng serve`, and `@angular/ssr` with a prerendered
route served by its Node server, December 2026. A scheme read from a cookie on the server was
not run.
