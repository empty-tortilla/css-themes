// What the build, the site and the audits all need to know: which components there are, which
// themes, and how a theme's stylesheets are put together from the sources.
//
//   src/base/_tokens.css          the contract: every custom property, the page, the focus ring
//   src/base/<component>.css      one component's structure, written against the properties
//   src/themes/<id>/theme.json    a theme's name and credits
//   src/themes/<id>/theme.css     its properties, and rules that are not about one component
//   src/themes/<id>/<component>.css   its own rules for one component (optional)
//
// A component is named as its attribute names it: the tag without `empty-tortilla-`.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '../..');
export const baseDir = path.join(root, 'src/base');
export const themesDir = path.join(root, 'src/themes');

const require = createRequire(import.meta.url);
const TAG_PREFIX = 'empty-tortilla-';
const short = (tag) => tag.slice(TAG_PREFIX.length);

/** The core package the themes are written for: its version and Stencil's `docs.json`. */
export function readCore() {
  const docsFile = require.resolve('@empty-tortilla/core/docs.json');
  const packageFile = require.resolve('@empty-tortilla/core/package.json');
  return {
    version: JSON.parse(readFileSync(packageFile, 'utf8')).version,
    docs: JSON.parse(readFileSync(docsFile, 'utf8')),
  };
}

/**
 * Every component, dependencies before dependents, each with what it composes.
 *
 * `needs` is the closure of what the component renders inside itself (Stencil's dependency
 * graph), in the order their stylesheets have to come: a select's stylesheet is nothing
 * without the field, popover and listbox it draws through. What a page slots into a
 * component (an accordion's items, a menu's items) is not a dependency: the page names those
 * tags itself, and imports their stylesheets as it imports their scripts.
 */
export function listComponents(docs = readCore().docs) {
  const byName = new Map();
  for (const component of docs.components) {
    const match = component.filePath.match(/components\/([^/]+)\/([^/]+)\//);
    byName.set(short(component.tag), {
      name: short(component.tag),
      tag: component.tag,
      category: match?.[1] ?? 'other',
      folder: match?.[2] ?? short(component.tag),
      direct: (component.dependencies ?? []).map(short).sort(),
      parts: component.parts.map((part) => part.name),
      docs: component.docs,
    });
  }
  // Depth-first, alphabetical: an order that only changes when the graph does.
  const ordered = [];
  const state = new Map();
  const visit = (name) => {
    if (state.get(name) === 'done') return;
    if (state.get(name) === 'open') return; // a cycle: the first one met goes first
    state.set(name, 'open');
    for (const dependency of byName.get(name).direct) if (byName.has(dependency)) visit(dependency);
    state.set(name, 'done');
    ordered.push(byName.get(name));
  };
  for (const name of [...byName.keys()].sort()) visit(name);

  const position = new Map(ordered.map((component, index) => [component.name, index]));
  for (const component of ordered) {
    const seen = new Set();
    const collect = (name) => {
      for (const dependency of byName.get(name)?.direct ?? []) {
        if (seen.has(dependency) || dependency === component.name) continue;
        seen.add(dependency);
        collect(dependency);
      }
    };
    collect(component.name);
    component.needs = [...seen].sort((a, b) => position.get(a) - position.get(b));
  }
  return ordered;
}

/** A theme id is a folder, a file name and a part of every import path. */
const THEME_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** Names the package's own files and folders use. */
const RESERVED = new Set(['base', 'package', 'themes', 'index', 'readme', 'license']);

/** Every theme, in the order the pickers list them: by `order`, then by name. */
export function listThemes() {
  if (!existsSync(themesDir)) return [];
  const themes = [];
  for (const id of readdirSync(themesDir).sort()) {
    const metaFile = path.join(themesDir, id, 'theme.json');
    if (!existsSync(metaFile)) continue;
    if (!THEME_ID.test(id) || RESERVED.has(id)) throw new Error(`Not a theme id: "${id}"`);
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
    if (meta.id !== undefined && meta.id !== id) {
      throw new Error(`src/themes/${id}/theme.json names itself "${meta.id}"`);
    }
    themes.push({ order: 1000, tags: [], fonts: [], ...meta, id });
  }
  return themes.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trimEnd() + '\n' : '');

/** The contract: default properties and the rules every component shares. */
export const baseTokens = () => read(path.join(baseDir, '_tokens.css'));
/** One component's structure, or nothing while it has none. */
export const baseComponent = (name) => read(path.join(baseDir, `${name}.css`));
/** A theme's properties and the rules that are not about one component. */
export const themeTokens = (id) => read(path.join(themesDir, id, 'theme.css'));
/** A theme's own rules for one component, or nothing. */
export const themeComponent = (id, name) => read(path.join(themesDir, id, `${name}.css`));

/** The components a theme has rules of its own for. */
export function themeOverrides(id, components) {
  return components.filter(({ name }) => existsSync(path.join(themesDir, id, `${name}.css`)));
}

/** A theme's files that are not `theme.css`, `theme.json` or named after a component. */
export function strayThemeFiles(id, components) {
  const known = new Set(components.map(({ name }) => `${name}.css`));
  return readdirSync(path.join(themesDir, id)).filter(
    (file) => file !== 'theme.css' && file !== 'theme.json' && !known.has(file),
  );
}

/**
 * The cascade layer every rule of the package is in. A project's own rules, which are in no
 * layer or in one it declares later, win over a theme whatever their selectors and wherever
 * they are loaded: that is what makes a theme one to build on. One layer, not one per part:
 * the contract, the structure and a theme's own rules still sort among themselves by
 * specificity and order, as they are written to.
 */
export const LAYER = 'empty-tortilla';

/** A file of rules as it is published: in the layer. The sources are written without it. */
export const layered = (css) => (css ? `@layer ${LAYER} {\n${css.trimEnd()}\n}\n` : css);

const banner = (theme, coreVersion, version) =>
  `/*! @empty-tortilla/css-themes ${version} | ${theme.name} | for @empty-tortilla/core ${coreVersion} | MIT */\n`;

/**
 * A whole theme as one stylesheet: the contract, the theme's properties, then every
 * component (structure, then the theme's own rules for it), dependencies first.
 */
export function singleFile(theme, components, { coreVersion, version }) {
  const parts = [baseTokens(), `/* ── ${theme.name} ── */\n${themeTokens(theme.id)}`];
  for (const { name } of components) {
    const structure = baseComponent(name);
    const own = themeComponent(theme.id, name);
    if (!structure && !own) continue;
    parts.push(`/* ── ${name} ── */\n${structure}${own}`);
  }
  return banner(theme, coreVersion, version) + layered(parts.join('\n'));
}

/**
 * The files one component's entry brings in, relative to the theme's folder and in cascade
 * order: the contract, the theme, then each component it composes and itself.
 */
export function entryFiles(theme, component, components) {
  const overridden = new Set(themeOverrides(theme.id, components).map(({ name }) => name));
  const files = ['../base/_tokens.css', './_theme.css'];
  for (const name of [...component.needs, component.name]) {
    if (baseComponent(name)) files.push(`../base/${name}.css`);
    if (overridden.has(name)) files.push(`./_${name}.css`);
  }
  return files;
}

/** A colour property's two values: `light-dark(a, b)` split, anything else twice. */
function schemes(value) {
  const match = value.match(/^light-dark\((.*)\)$/s);
  if (!match) return { light: value, dark: value };
  // Split on the comma that is not inside parentheses.
  let depth = 0;
  for (let i = 0; i < match[1].length; i += 1) {
    const char = match[1][i];
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (char === ',' && depth === 0) {
      return { light: match[1].slice(0, i).trim(), dark: match[1].slice(i + 1).trim() };
    }
  }
  return { light: value, dark: value };
}

/** The selector every list of properties is declared under (see src/base/_tokens.css). */
export const TOKENS_SELECTOR = ':where(:root, [data-et-scope])';

/** The custom properties a stylesheet declares under that selector, last one wins. */
function declared(css, into = new Map()) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = /(?:^|})\s*:where\(\s*:root\s*,\s*\[data-et-scope\]\s*\)\s*\{([^}]*)\}/g;
  for (const block of stripped.matchAll(blocks)) {
    for (const [, name, value] of block[1].matchAll(/(--et-[\w-]+)\s*:\s*([^;]+);/g)) {
      into.set(name, value.replace(/\s+/g, ' ').trim());
    }
  }
  return into;
}

/**
 * A few of a theme's properties as plain values, for the cards that list themes: what each
 * resolves to on a light page and a dark one. `var()` is followed; anything a browser would
 * have to compute (`color-mix`) is left as it is written, which a browser reads all the same.
 */
export function swatches(theme) {
  const properties = declared(themeTokens(theme.id), declared(baseTokens()));
  const resolve = (name, scheme, depth = 0) => {
    const value = properties.get(name);
    if (value === undefined || depth > 8) return undefined;
    return schemes(value)[scheme].replace(/var\((--et-[\w-]+)\)/g, (whole, inner) => {
      return resolve(inner, scheme, depth + 1) ?? whole;
    });
  };
  const pick = (scheme) => ({
    bg: resolve('--et-bg', scheme),
    surface: resolve('--et-surface', scheme),
    fg: resolve('--et-fg', scheme),
    muted: resolve('--et-muted', scheme),
    line: resolve('--et-line', scheme),
    accent: resolve('--et-accent', scheme),
    onAccent: resolve('--et-on-accent', scheme),
    danger: resolve('--et-danger', scheme),
    warning: resolve('--et-warning', scheme),
    success: resolve('--et-success', scheme),
    info: resolve('--et-info', scheme),
  });
  return {
    light: pick('light'),
    dark: pick('dark'),
    radius: resolve('--et-radius', 'light'),
    font: resolve('--et-font', 'light'),
    fontHeading: resolve('--et-font-heading', 'light'),
  };
}

/** What `themes.json` says about each theme. */
export function manifest(themes) {
  return themes.map((theme) => ({
    id: theme.id,
    name: theme.name,
    summary: theme.summary ?? '',
    inspiredBy: theme.inspiredBy ?? '',
    group: theme.group ?? '',
    tags: theme.tags,
    fonts: theme.fonts,
    fontNote: theme.fontNote ?? '',
    swatches: swatches(theme),
  }));
}
