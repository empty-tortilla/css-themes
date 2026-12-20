# How the package is laid out

Everything is a file at the path you import it by. There is no build step between the package
and your app, and nothing to configure in a bundler.

## The files

| Path                    | What it is                                                           |
| ----------------------- | -------------------------------------------------------------------- |
| `tortilla.css`          | The whole theme in one file                                          |
| `tortilla.min.css`      | The same, minified: for a `<link>`                                   |
| `tortilla/button.css`   | One component: a list of `@import`s, in order, of the files it needs |
| `tortilla/button.js`    | The same list as `import`s, for a bundler                            |
| `tortilla/button.scss`  | The same list as Sass `@use`s                                        |
| `tortilla/tokens.css`   | The theme's custom properties and page defaults, nothing else        |
| `base/…`, `tortilla/_…` | The files with the rules. The entries above import them              |

An entry never holds a rule, and a file with rules never imports anything. That is what lets
two entries share a file without it reaching the page twice. `tortilla/select.css` is:

```css tortilla/select.css
@import '../base/_tokens.css';
@import './_theme.css';
@import '../base/label.css';
@import '../base/field.css';
@import '../base/listbox.css';
@import '../base/popover.css';
@import '../base/checkbox.css';
@import '../base/select.css';
```

`base/` is the structure every theme shares; `tortilla/_theme.css` is the theme's properties,
and a theme that restyles a component by more than properties has a `tortilla/_<component>.css`
right after that component's base file.

Each file of rules, and the whole theme in one file, wraps what it holds in one cascade layer,
`@layer empty-tortilla { … }`. However a theme reaches the page (a `<link>`, an `@import`, a
script's `import`, Sass), your own rules are outside that layer and win over it:
[Making a theme yours](./customizing.md).

## Which entry for which tool

Every row is checked against the tool itself every time the package is released
(`pnpm test:consumers`).

| Tool                        | Import                                                       | A shared file is written                             |
| --------------------------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| The browser, no build       | `<link>` or `@import` of the `.css` entries                  | fetched once                                         |
| Vite                        | `.css` entries in a stylesheet, or `.js` entries in a script | once                                                 |
| Vite                        | `.css` entries in a script                                   | **once for each entry**, then merged by the minifier |
| esbuild                     | `.css` entries in a stylesheet, or `.js` entries in a script | once                                                 |
| PostCSS with postcss-import | `.css` entries                                               | once                                                 |
| Sass                        | `@use` of the `.scss` entries                                | once                                                 |
| webpack                     | `.js` entries in a script                                    | once                                                 |
| webpack                     | `.css` entries in a stylesheet                               | **each time it is imported**                         |
| Tailwind CSS v4             | `.css` entries                                               | **each time it is imported**                         |

So from a script import the `.js` entries, and from a stylesheet the `.css` ones. Vite bundles
a `.css` entry imported from a script by itself, shared files and all, and that goes for what
builds with Vite too: Nuxt, SvelteKit, Astro. Its minifier is on by default and merges the
copies again: four entries came to 58.3 kB against 57.6 kB. With the minifier off they were
166 kB against 76 kB.

For the last two rows, the package prints the list for you: the same files, each named once.

```sh
npx @empty-tortilla/css-themes tortilla button select dialog
```

```css
@import '@empty-tortilla/css-themes/base/_tokens.css';
@import '@empty-tortilla/css-themes/tortilla/_theme.css';
@import '@empty-tortilla/css-themes/base/focus-trap.css';
@import '@empty-tortilla/css-themes/base/dialog.css';
@import '@empty-tortilla/css-themes/base/label.css';
@import '@empty-tortilla/css-themes/base/field.css';
@import '@empty-tortilla/css-themes/base/listbox.css';
@import '@empty-tortilla/css-themes/base/popover.css';
@import '@empty-tortilla/css-themes/base/button.css';
@import '@empty-tortilla/css-themes/base/checkbox.css';
@import '@empty-tortilla/css-themes/base/select.css';
```

Add `--layer components` to put every line in a cascade layer, `--as scss` or `--as js` for
the other two spellings, and `--list` to see the themes (`--list tortilla` for the components).

## What a bundler leaves out

An entry is imported for its effect, so the package marks every stylesheet and every entry as
having one (`sideEffects` in its `package.json`): a bundler keeps
`import '@empty-tortilla/css-themes/tortilla/button.js'` though nothing is taken from it, and
leaves out every component you did not import, because nothing imports it.

## Without `node_modules`

`themes.json` and `components.json` at the package root say what there is: every theme with
its name, credit and fonts, and every component with the components it is built from. The
default export of the package is the same list of themes, typed:

```js
import themes from '@empty-tortilla/css-themes';

for (const theme of themes) console.log(theme.id, theme.name, theme.fonts);
```
