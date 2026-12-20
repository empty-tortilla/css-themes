// Is every theme whole, and its own?
//
//   node scripts/audit-themes.mjs
//
// For each folder in src/themes:
//   - theme.json says what the pickers and the gallery need: name, summary, inspiredBy, group,
//     order, tags, fonts (stylesheet addresses over https) and a note on the fonts' licence;
//   - every `--et-*` property the theme sets is one somebody reads: named in the contract
//     (src/base/_tokens.css) or by a component stylesheet. A property nobody reads is a typo,
//     and a typo is a theme that silently looks like the default;
//     A theme's own helpers are named `--et-theme-*`, set in theme.css and read by its files;
//   - every `var(--et-*)` it reads is one somebody sets, or has a fallback;
//   - a length the shared stylesheets do sums with is written with its unit, zero too;
//   - it names no font but the families its theme.json lists and the generic keywords;
//   - it sets the properties that make a theme a theme (page, text, accent, font), with a
//     light and a dark value for each colour.
// Across themes: ids, names and orders are not shared, and no two themes have the same page
// colour, accent and font, which would make them the same theme twice.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  baseComponent,
  baseTokens,
  listComponents,
  listThemes,
  readCore,
  swatches,
  themeComponent,
  themeOverrides,
  themesDir,
  themeTokens,
} from './lib/themes.mjs';

const GROUPS = ['House', 'Design systems', 'Desktops', 'Palettes', 'Movements'];
/** What a theme has to decide for itself to be one. */
const ESSENTIAL = ['--et-bg', '--et-fg', '--et-accent', '--et-font'];
/** Colours that need both schemes: one value for the two is a theme with no dark side. */
const PAIRED = ['--et-bg', '--et-surface', '--et-fg', '--et-accent', '--et-line'];
/** A theme's own properties, which only its own files read. */
const HELPER = '--et-theme-';

const problems = [];
const warnings = [];
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const declaredIn = (css) =>
  new Set([...stripComments(css).matchAll(/(--et-[\w-]+)\s*:/g)].map((m) => m[1]));
/** `var(--et-x)` with no fallback: the ones that have to be set somewhere. */
const readBare = (css) =>
  new Set([...stripComments(css).matchAll(/var\(\s*(--et-[\w-]+)\s*\)/g)].map((m) => m[1]));
const readAny = (css) =>
  new Set([...stripComments(css).matchAll(/var\(\s*(--et-[\w-]+)/g)].map((m) => m[1]));

const core = readCore();
const components = listComponents(core.docs);
const contract = declaredIn(baseTokens());
// Everything any shared stylesheet reads: the contract's own names, and the component
// properties read with a fallback at their place of use (`var(--et-slider-tick, …)`).
const read = new Set(contract);
for (const name of readAny(baseTokens())) read.add(name);
for (const { name } of components) for (const used of readAny(baseComponent(name))) read.add(used);

// The lengths the shared stylesheets do sums with. `calc(0 + 4px)` is not a length, and a
// declaration that holds it is thrown away whole: a theme that writes `--et-popup-padding: 0`
// takes the padding off every row measured from it. `0px` is what it means.
const sources = [baseTokens(), ...components.map(({ name }) => baseComponent(name))].map(
  stripComments,
);
const summed = new Set();
for (const css of sources) {
  const opening = /\b(?:calc|min|max|clamp)\(/g;
  for (let match; (match = opening.exec(css));) {
    let depth = 1;
    let end = opening.lastIndex;
    for (; end < css.length && depth; end++)
      depth += css[end] === '(' ? 1 : css[end] === ')' ? -1 : 0;
    for (const [, name] of css.slice(opening.lastIndex, end).matchAll(/var\(\s*(--et-[\w-]+)/g))
      summed.add(name);
  }
}
const defaults = new Map();
for (const css of sources) {
  for (const [, name, value] of css.matchAll(/(--et-[\w-]+)\s*:\s*([^;{}]+);/g)) {
    if (!defaults.has(name)) defaults.set(name, value.trim());
  }
  for (const [, name, value] of css.matchAll(
    /var\(\s*(--et-[\w-]+)\s*,\s*([^;{}]+?)\)\s*[;,)*+/-]/g,
  )) {
    if (!defaults.has(name)) defaults.set(name, value.trim());
  }
}
const LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:px|r?em|ch|ex|lh|v[hw]|vmin|vmax|%)$/;
/** The keywords a font stack may end in: every browser resolves them, and they name no one. */
const GENERIC_FAMILIES = new Set(
  'serif sans-serif monospace cursive fantasy system-ui ui-serif ui-sans-serif ui-monospace ui-rounded emoji math fangsong inherit initial unset revert revert-layer'.split(
    ' ',
  ),
);
/** Whether a declaration holds a list of families: `font-family`, `font`, a custom property
 *  for fonts, and any custom property whose value ends the way a stack does (a helper such as
 *  `--et-theme-display: 'Some Face', sans-serif`). */
const ENDS_AS_A_STACK =
  /(?:^|,)\s*(?:sans-serif|serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded)\s*$/;
const namesFamilies = (property, value) =>
  property === 'font-family' ||
  property === 'font' ||
  (property.startsWith('--') && ENDS_AS_A_STACK.test(value.trim())) ||
  (/font/.test(property) &&
    !/size|weight|style|settings|variant|stretch|leading|tracking|feature|smoothing|kerning|scale/.test(
      property,
    ));
/** The families a value names, keywords and `var()` left out. In a shorthand, the quoted ones. */
function familiesIn(value, shorthand) {
  const quoted = [...value.matchAll(/(['"])(.*?)\1/g)].map(([, , name]) => name);
  if (shorthand) return quoted;
  const bare = value
    .replace(/(['"]).*?\1/g, '')
    .replace(/var\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => /^-?[a-z][\w -]*$/i.test(part) && !GENERIC_FAMILIES.has(part.toLowerCase()));
  return [...quoted, ...bare];
}
/** The families a theme lists for loading, from the `family=` of each stylesheet address. */
const listedFamilies = (fonts) =>
  new Set(
    (Array.isArray(fonts) ? fonts : []).flatMap((href) =>
      [...String(href).matchAll(/family=([^:&]+)/g)].map(([, name]) =>
        decodeURIComponent(name.replace(/\+/g, ' ')).toLowerCase(),
      ),
    ),
  );

const isLength = (name, hops = 0) => {
  const value = defaults.get(name);
  if (!value || hops > 6) return false;
  const alias = /^var\(\s*(--et-[\w-]+)\s*\)?$/.exec(value);
  return alias ? isLength(alias[1], hops + 1) : LENGTH.test(value) || value.startsWith('calc(');
};
const summedLengths = new Set([...summed].filter((name) => isLength(name)));

const themes = listThemes();
const folders = existsSync(themesDir) ? readdirSync(themesDir) : [];
for (const folder of folders) {
  if (!existsSync(path.join(themesDir, folder, 'theme.json'))) {
    problems.push(`src/themes/${folder} has no theme.json`);
  }
}

const seen = { name: new Map(), order: new Map(), look: new Map() };
// A scrollbar styled outside the shared rule: its colours, a width other than `none`, or one
// of its pieces. (Hiding a bar, as a strip of tabs does, is not drawing one.)
const DRAWS_SCROLLBAR =
  /scrollbar-color\s*:|scrollbar-width\s*:\s*(?!none|\s)|::-webkit-scrollbar-(?:thumb|track|button|corner)/;
for (const { name } of components) {
  if (DRAWS_SCROLLBAR.test(stripComments(baseComponent(name)))) {
    problems.push(
      `src/base/${name}.css styles a scrollbar itself: the shared rule in _tokens.css draws every bar, and a second one switches it off`,
    );
  }
}

for (const theme of themes) {
  const where = `src/themes/${theme.id}`;
  const say = (message) => problems.push(`${where}: ${message}`);

  // ── theme.json
  for (const key of ['name', 'summary', 'inspiredBy', 'group']) {
    if (typeof theme[key] !== 'string' || !theme[key].trim()) say(`theme.json has no "${key}"`);
  }
  if (!GROUPS.includes(theme.group))
    say(`"group" is "${theme.group}": one of ${GROUPS.join(', ')}`);
  if (!Number.isFinite(theme.order) || theme.order === 1000) say('theme.json has no "order"');
  if (!Array.isArray(theme.tags) || theme.tags.length < 2) say('"tags" needs at least two words');
  if (!Array.isArray(theme.fonts))
    say('"fonts" is a list of stylesheet addresses (it may be empty)');
  else {
    for (const href of theme.fonts) {
      if (!/^https:\/\//.test(href)) say(`a font is not loaded over https: ${href}`);
    }
    if (theme.fonts.length && !theme.fontNote)
      say('"fontNote" says what the fonts are and their licence');
  }
  if (typeof theme.summary === 'string' && theme.summary.length > 160) {
    say(`"summary" is ${theme.summary.length} characters: 160 at most, it is a card's one line`);
  }
  for (const [key, value] of [
    ['name', theme.name],
    ['order', theme.order],
  ]) {
    const other = seen[key].get(value);
    if (other) say(`shares its ${key} (${value}) with ${other}`);
    else seen[key].set(value, theme.id);
  }

  // ── theme.css and the component files
  const tokens = themeTokens(theme.id);
  if (!tokens.trim()) say('has no theme.css');
  const files = [
    ['theme.css', tokens],
    ...themeOverrides(theme.id, components).map(({ name }) => [
      `${name}.css`,
      themeComponent(theme.id, name),
    ]),
  ];
  const sets = new Set();
  const reads = new Set();
  const listed = listedFamilies(theme.fonts);
  for (const [file, css] of files) {
    for (const name of declaredIn(css)) sets.add(name);
    for (const name of readAny(css)) reads.add(name);
  }
  for (const [file, css] of files) {
    for (const name of declaredIn(css)) {
      // A theme's own helpers (the four greys of a bevel, a hard shadow it uses everywhere)
      // are named `--et-theme-*`: set in theme.css, read by the theme's own files.
      if (name.startsWith(HELPER)) {
        if (file !== 'theme.css')
          say(`${file} sets ${name}: a theme's helpers are set in theme.css`);
        else if (!reads.has(name)) say(`${file} sets ${name}, which the theme never reads`);
      } else if (!read.has(name)) say(`${file} sets ${name}, which nothing reads (a typo?)`);
    }
    for (const name of readBare(css)) {
      if (!contract.has(name) && !sets.has(name)) {
        say(`${file} reads var(${name}), which nothing sets and has no fallback`);
      }
    }
    // Scrollbars are drawn once, by the shared rule in the tokens' file, from the theme's
    // properties; and they are as thick in every theme, so that what fits in one fits in all.
    for (const [, name] of stripComments(css).matchAll(/(--et-scrollbar-(?:size|width))\s*:/g)) {
      say(`${file} sets ${name}: a scrollbar is as thick in every theme (a page may set it)`);
    }
    if (DRAWS_SCROLLBAR.test(stripComments(css))) {
      say(
        `${file} styles a scrollbar itself: set the --et-scrollbar-* properties in theme.css, the shared rule draws every bar from them`,
      );
    }
    for (const [, name] of stripComments(css).matchAll(/(--et-[\w-]+)\s*:\s*0\s*;/g)) {
      if (summedLengths.has(name)) {
        say(`${file} sets ${name}: 0, a length the shared stylesheets do sums with: write 0px`);
      }
    }
    // A theme names the families it lists for loading and the keywords every browser knows,
    // nothing else: a typeface that is someone's property is not a theme's to name, and a
    // family the page was never told to load is a different look on every machine.
    for (const [, property, value] of stripComments(css).matchAll(
      /(?:^|[;{\s])((?:--[\w-]+|font-family|font))\s*:\s*([^;{}]+)/g,
    )) {
      if (!namesFamilies(property, value)) continue;
      for (const family of familiesIn(value, property === 'font')) {
        if (!listed.has(family.toLowerCase())) {
          say(
            `${file} names the font "${family}", which theme.json does not list: a theme names the families in its "fonts" and the generic keywords (system-ui, ui-monospace, serif…)`,
          );
        }
      }
    }
    // A theme is plain colours on plain selectors: nothing that phones home.
    if (/@import|url\(\s*['"]?(?:https?:)?\/\//i.test(stripComments(css))) {
      say(`${file} loads something from the network: a theme never does (fonts go in theme.json)`);
    }
    // The scheme is the page's to choose: a theme that sets it takes `data-et-scheme` away
    // from the page (its rule comes later than the foundation's, and wins). Nor can a
    // component file set it for one block that is always light: that holds as written and
    // not in a build that lowers `light-dark()`, where the colours were worked out at the
    // root. Such a block sets the colours it needs.
    if (
      /(?<![-\w])color-scheme\s*:/.test(
        stripComments(css).replace(/\(prefers-color-scheme\s*:[^)]*\)/g, ''),
      )
    ) {
      say(`${file} sets color-scheme: a theme has both schemes and leaves the choice to the page`);
    }
    if (/!important/.test(stripComments(css))) {
      warnings.push(`${where}/${file} uses !important: a page can then not override it`);
    }
  }
  if (theme.id !== 'tortilla') {
    const own = declaredIn(tokens);
    for (const name of ESSENTIAL) {
      if (!own.has(name)) say(`theme.css does not set ${name}`);
    }
    const raw = stripComments(tokens);
    for (const name of PAIRED) {
      const value = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(raw)?.[1] ?? '';
      if (own.has(name) && !/light-dark\(|var\(/.test(value)) {
        say(`${name} is one colour (${value.trim()}): it needs a light-dark() pair`);
      }
    }
    if (files.length < 4) {
      warnings.push(`${where} has ${files.length - 1} component files: is it more than a palette?`);
    }
  }

  // ── Its look, to tell it from the others.
  const { light, dark, font } = swatches(theme);
  const look = [light.bg, light.accent, dark.bg, font].join(' | ');
  const twin = seen.look.get(look);
  if (twin) say(`has the page colour, accent and font of ${twin}`);
  else seen.look.set(look, theme.id);
}

for (const message of warnings) console.warn(`warning: ${message}`);
for (const message of problems) console.error(`error: ${message}`);
const groups = GROUPS.map((group) => `${themes.filter((t) => t.group === group).length} ${group}`);
console.log(
  `${themes.length} themes (${groups.join(', ')}): ${problems.length} problems, ${warnings.length} warnings.`,
);
if (problems.length) process.exitCode = 1;
