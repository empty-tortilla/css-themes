# Contributing

Thank you for wanting to. This package is CSS and the tools that check it: there is no
framework to learn, and a change can be seen in a browser a second after it is saved.

## Setting up

```bash
pnpm install
pnpm exec playwright install chromium   # for the screenshots and the audits
pnpm dev                                # the site, on http://localhost:5190
```

Node 22.13 or later, and the pnpm that `package.json` names (`corepack enable` picks it). `@empty-tortilla/core`, the components the themes are
written for, is a development dependency.

## Where things are

```
src/base/_tokens.css          the contract: every custom property, with its default
src/base/<component>.css      one component's structure, written against the properties
src/themes/<id>/              a theme: theme.json, theme.css, and its own component files
site/                         the showcase, the demo site and the guides (Vite)
site/demos/<component>.html   what the showcase renders for a component
docs/guides/                  the guides, in Markdown, one per setup
scripts/                      the build, the audits, the tests, the screenshots
```

[AUTHORING.md](./AUTHORING.md) is the reference for writing a component stylesheet, a demo or
a theme. Read it before the first one: the build, the audits and every theme count on its
rules.

## Changing a look

1. Find the property. Most of what a theme looks like is a custom property in
   `src/base/_tokens.css`, and a change to a theme is a change to the value it gives one in
   `src/themes/<id>/theme.css`.
2. If no property says it, it is a rule in the theme's file for that component
   (`src/themes/<id>/<component>.css`), anchored on the component.
3. Look at it: `node scripts/shot.mjs <component> --theme <id>`, in both schemes
   (`--scheme dark`), and at the sheets it could have moved
   (`node scripts/shot.mjs @core --theme <id> --width 1500`).

A change to `src/base/` changes every theme. Look at more than one before sending it.

## Adding a theme

A folder in `src/themes/` with a `theme.json` and a `theme.css`: the build, the site's
pickers, the gallery and the README's table all find it there. Start from the section "A
theme" of AUTHORING.md and from the two themes it names. A theme is welcome when it is not
another theme in other colours: it should be told from the rest by its shapes, its type and
the way its controls are made, in a thumbnail.

A theme that takes after a product says what kind of thing it takes after in `inspiredBy`,
without naming it ("a ride-hailing company's design system"), and takes the idea of its look
only:

- no company, brand, product or person is named in any file of the theme, comments included;
- its colours are its own, not the original's published values;
- no logos and no artwork;
- its font stacks name the openly licensed families it lists in `fonts` and the generic
  keywords (`system-ui`, `ui-monospace`, `serif`…), nothing else. `pnpm audit:themes` checks.

A theme built on an open-source colour scheme is the one exception to the first two: it keeps
the scheme's values, credits the scheme by its project name, and adds the notice its licence
asks for to [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).

## Before you send it

```bash
pnpm format          # Prettier
pnpm build           # the package, into dist/
pnpm lint            # the site's TypeScript
pnpm audits          # coverage, themes, contrast
pnpm test:consumers  # the package through each bundler and CSS tool
pnpm readme          # the README's table of themes
```

`pnpm release:check` runs them all, as the release does. A change to what the package holds
also comes with a changeset (`pnpm changeset`): see [Releasing](#releasing).

- **`pnpm audit:coverage`** fails when a component has no stylesheet or no demo.
- **`pnpm audit:themes`** fails on a property nothing reads (a typo), a property read that
  nothing sets, a theme that loads something, or two themes that are the same.
- **`pnpm audit:contrast`** measures every theme's colours in a browser, in both schemes:
  4.5:1 for text, 3:1 for the shapes a control is recognised by.
- **`pnpm test:consumers`** packs the package and builds small projects with it (Vite,
  webpack, esbuild, PostCSS, Sass, Tailwind, Lightning CSS, a plain page), then checks each
  result is whole, holds each shared file once, and holds nothing that was not asked for.

## Releasing

This project uses [Changesets](https://github.com/changesets/changesets): a change says what
it does to the version, and a release adds the changes up.

1. In your pull request, run `pnpm changeset` and follow the prompts. A property renamed or
   removed from the contract (`base/_tokens.css`), a theme renamed or removed, or a file moved
   in the package is a breaking change (major); a new theme, a new property or a new component
   stylesheet is a feature (minor); a look corrected is a fix (patch). A change to the site, the
   guides or the tools alone needs no changeset.
2. Commit the generated changeset file with the change. What it says becomes the version's
   entry in `CHANGELOG.md` and the text of its GitHub Release: nobody writes the version in
   `package.json` or the changelog by hand.
3. A release is started by hand, once CI has passed on the commit: Actions → **Release** → Run
   workflow, on `master`. A run that finds nothing to release says so and stops: the version in
   `package.json` has its tag and `master` is the same as that tag.
4. Otherwise the run writes the version the changesets ask for, and the changelog, as one
   commit on `release/v<version>`, and opens a draft pull request that brings it to `master`.
   It then runs `pnpm release` on that commit: the checks of `pnpm release:check`, and the
   package staged on npm from `dist/`. Staged is not published: nobody can install a staged
   version.
5. Approve the staged version on npmjs.com, in your account settings under **Staged Packages**
   (or `npm stage approve <stage id>`; the run's summary gives the id). npm asks for your
   second factor. This is the step that publishes.
6. The run waits a quarter of an hour for that approval. Once npm gives out the package it
   marks the pull request ready and puts the tag `v<version>` and its GitHub Release on the
   commit. If the approval comes later, start the Release workflow again: it finds the staged
   release and finishes it.
7. Merge the pull request. Until it is merged `master` still says the version before, and the
   Release workflow refuses to release again.
8. The run ends by starting the **After release** workflow
   (`.github/workflows/after-release.yml`), which adds the version to the site's version
   picker, at `/v/<version>/`.

To give a staged release up, reject its version under **Staged Packages** and close the pull
request: the next run stages anew. A version that is staged cannot be staged a second time, so
a run that failed after staging needs the same: reject what it staged before starting again.

`node scripts/release-plan.mjs` says what a run would do, and changes nothing.

Maintainers: the Release workflow needs the `NPM_TOKEN` secret, a granular access token that
can stage the packages of the `@empty-tortilla` scope ("Read and write (stage only)" is
enough: it cannot publish), and **Settings → Actions → General → Allow GitHub Actions to
create and approve pull requests**.

## Conduct

Be kind, be specific, assume the other person has a reason. Reports of a look that fails
someone (a contrast too low, a focus ring lost, motion that does not stop) are bugs of the
first order here.
