// Builds the package into dist/, which is what gets published (`publishConfig.directory`): the
// paths below are the paths an import names, with nothing in between.
//
//   <theme>.css               the whole theme, one file, for a <link> or one import
//   <theme>.min.css           the same, minified
//   <theme>/<component>.css   one component: `@import`s of everything it needs, in order
//   <theme>/<component>.scss  the same list as Sass `@use`s
//   <theme>/<component>.js    the same list as JavaScript imports, for a bundler's module graph
//   <theme>/tokens.css        the custom properties and the page defaults alone
//   themes.json, index.js     what there is: ids, names, credits, fonts, a few colours
//   cli.js                    `npx @empty-tortilla/css-themes <theme> <component…>`: the files
//                             a set of components needs, each named once
//
// The entries list the files that hold the rules, and those are shared:
//
//   base/_tokens.css          the contract every theme builds on
//   base/<component>.css      a component's structure, the same under every theme
//   <theme>/_theme.css        the theme's properties
//   <theme>/_<component>.css  the theme's own rules for a component, where it has any
//
// An entry never holds a rule and a file with rules never imports, so a stylesheet that
// imports two entries gets each shared file once (every CSS bundler drops a repeated import),
// and so does a script that imports two `.js` entries (a module is evaluated once).
//
// Every rule is published in one cascade layer, `empty-tortilla` (lib/themes.mjs: `layered`),
// so a project's own rules win over a theme whatever their selectors. The sources are written
// without it: the layer is put round each file of rules here.
//
//   node scripts/build.mjs            → dist/
//   node scripts/build.mjs --check    → builds nothing, fails on what a build would refuse
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { transform } from 'lightningcss';
import {
  baseComponent,
  baseTokens,
  entryFiles,
  layered,
  listComponents,
  listThemes,
  manifest,
  readCore,
  root,
  singleFile,
  strayThemeFiles,
  themeComponent,
  themeOverrides,
  themeTokens,
} from './lib/themes.mjs';

const dist = path.join(root, 'dist');
const check = process.argv.includes('--check');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

// Browsers with native `light-dark()` and nesting: the minifier leaves both as written.
export const TARGETS = {
  chrome: 123 << 16,
  edge: 123 << 16,
  firefox: 120 << 16,
  safari: (17 << 16) | (5 << 8),
};

/** Parses a stylesheet, so a typo fails the build with its file and line, and minifies it. */
function minify(css, filename) {
  const { code, warnings } = transform({
    filename,
    code: Buffer.from(css),
    minify: true,
    targets: TARGETS,
    errorRecovery: false,
  });
  for (const warning of warnings) console.warn(`warning: ${filename}: ${warning.message}`);
  return code.toString();
}

const problems = [];
const core = readCore();
const components = listComponents(core.docs);
const themes = listThemes();
if (themes.length === 0) problems.push('There is no theme in src/themes.');

const out = (file, content) => {
  if (check) return;
  const target = path.join(dist, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
};

/** A file with rules is parsed where it is written, so an error names the source file. */
function verified(css, source) {
  if (!css) return css;
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/@import\b/.test(bare)) {
    problems.push(`${source} has an @import: a file with rules never imports`);
  }
  if (/@layer\b/.test(bare)) {
    problems.push(
      `${source} has an @layer: the build puts every file of rules in the package's one layer`,
    );
  }
  try {
    minify(css, source);
  } catch (error) {
    problems.push(`${source}: ${error.message}${error.loc ? ` (line ${error.loc.line})` : ''}`);
  }
  return css;
}

if (!check) rmSync(dist, { recursive: true, force: true });

// ── The shared files.
out('base/_tokens.css', layered(verified(baseTokens(), 'src/base/_tokens.css')));

// What holds for every tag of the library is on one list of them, in the tokens: a tag can
// only be named. The list is the components', no more and no fewer.
{
  const listed = new Set(
    [...baseTokens().matchAll(/^\s+(empty-tortilla-[a-z0-9-]+),$/gm)].map(([, tag]) => tag),
  );
  const tags = new Set(components.map(({ tag }) => tag));
  const missing = [...tags].filter((tag) => !listed.has(tag));
  const extra = [...listed].filter((tag) => !tags.has(tag));
  if (missing.length || extra.length) {
    problems.push(
      `src/base/_tokens.css: its list of the library's tags is not the components' (` +
        [
          missing.length && `missing ${missing.join(', ')}`,
          extra.length && `not a component: ${extra.join(', ')}`,
        ]
          .filter(Boolean)
          .join('; ') +
        ')',
    );
  }
}
const unstyled = [];
for (const { name } of components) {
  const css = verified(baseComponent(name), `src/base/${name}.css`);
  if (css) out(`base/${name}.css`, layered(css));
  else unstyled.push(name);
}

// ── Each theme.
const header = (theme, what) =>
  `/* @empty-tortilla/css-themes ${pkg.version}: ${theme.name}, ${what}. */\n`;
let bytes = 0;
for (const theme of themes) {
  for (const file of strayThemeFiles(theme.id, components)) {
    problems.push(
      `src/themes/${theme.id}/${file} is not theme.css, theme.json or named after a component`,
    );
  }
  const tokens = themeTokens(theme.id);
  // Properties set on a bare `:root` would win over a scope's, and never reach one.
  if (/(^|[},])\s*:root\s*\{[^}]*--et-/.test(tokens.replace(/\/\*[\s\S]*?\*\//g, ''))) {
    problems.push(
      `src/themes/${theme.id}/theme.css sets --et-* properties on \`:root\`: the selector is \`:where(:root, [data-et-scope])\``,
    );
  }
  out(`${theme.id}/_theme.css`, layered(verified(tokens, `src/themes/${theme.id}/theme.css`)));
  for (const { name } of themeOverrides(theme.id, components)) {
    out(
      `${theme.id}/_${name}.css`,
      layered(verified(themeComponent(theme.id, name), `src/themes/${theme.id}/${name}.css`)),
    );
  }

  const tokenFiles = ['../base/_tokens.css', './_theme.css'];
  out(
    `${theme.id}/tokens.css`,
    header(theme, 'custom properties and page defaults') +
      tokenFiles.map((file) => `@import '${file}';`).join('\n') +
      '\n',
  );
  for (const component of components) {
    const files = entryFiles(theme, component, components);
    out(
      `${theme.id}/${component.name}.css`,
      header(theme, component.tag) + files.map((file) => `@import '${file}';`).join('\n') + '\n',
    );
    out(
      `${theme.id}/${component.name}.js`,
      header(theme, component.tag) + files.map((file) => `import '${file}';`).join('\n') + '\n',
    );
    // For a build that is Sass and nothing else: Sass leaves a CSS `@import` where it is, but
    // it loads a stylesheet it is told to `@use`, once however many entries name it. The file
    // names are spelled out, so `./button.css` is never taken for this entry itself.
    out(
      `${theme.id}/${component.name}.scss`,
      `// @empty-tortilla/css-themes ${pkg.version}: ${theme.name}, ${component.tag}.\n` +
        files.map((file) => `@use '${file}' as *;`).join('\n') +
        '\n',
    );
  }

  const whole = singleFile(theme, components, { coreVersion: core.version, version: pkg.version });
  out(`${theme.id}.css`, whole);
  try {
    const small = minify(whole, `${theme.id}.css`);
    bytes += small.length;
    out(`${theme.id}.min.css`, small);
  } catch (error) {
    problems.push(`${theme.id}.css: ${error.message}`);
  }
}

// ── What there is.
const list = manifest(themes);
out(
  'themes.json',
  `${JSON.stringify({ version: pkg.version, core: core.version, themes: list }, null, 2)}\n`,
);
out(
  'components.json',
  `${JSON.stringify(
    components.map(({ name, tag, category, needs }) => ({ name, tag, category, needs })),
    null,
    2,
  )}\n`,
);
out(
  'index.js',
  `// What the package holds. Importing this brings no stylesheet in.\nexport const version = ${JSON.stringify(pkg.version)};\nexport const themes = ${JSON.stringify(list, null, 2)};\nexport default themes;\n`,
);
out(
  'index.d.ts',
  `export interface ThemeColours {
  bg: string;
  surface: string;
  fg: string;
  muted: string;
  line: string;
  accent: string;
  onAccent: string;
  danger: string;
  warning: string;
  success: string;
  info: string;
}
export interface Theme {
  /** The folder and file name: \`<id>.css\`, \`<id>/button.css\`. */
  id: string;
  name: string;
  summary: string;
  /** What the theme takes after. A credit, not an endorsement. */
  inspiredBy: string;
  group: string;
  tags: string[];
  /** Stylesheets that load the fonts the theme names. A theme never loads a font itself. */
  fonts: string[];
  fontNote: string;
  swatches: { light: ThemeColours; dark: ThemeColours; radius: string; font: string; fontHeading: string };
}
export declare const version: string;
export declare const themes: Theme[];
export default themes;
`,
);
out(
  'side-effect.d.ts',
  '// A stylesheet entry: importing it adds CSS and exports nothing.\nexport {};\n',
);

// The published package.json: the root one without what only the repository needs. The
// paths an import names are the paths of the files, so resolvers that read `exports` and
// tools that only look on disk (Sass, postcss-import) agree.
const published = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  license: pkg.license,
  repository: pkg.repository,
  homepage: pkg.homepage,
  bugs: pkg.bugs,
  keywords: pkg.keywords,
  type: 'module',
  main: './index.js',
  types: './index.d.ts',
  bin: { 'empty-tortilla-css-themes': './cli.js' },
  exports: {
    '.': { types: './index.d.ts', default: './index.js' },
    './themes.json': './themes.json',
    './components.json': './components.json',
    './package.json': './package.json',
    // `types`, so that TypeScript finds `import '…/button.css'` when it is asked to check
    // imports made for their side effect (`noUncheckedSideEffectImports`, as Angular does).
    './*.css': { types: './side-effect.d.ts', default: './*.css' },
    './*.scss': './*.scss',
    './*.js': { types: './side-effect.d.ts', default: './*.js' },
    // A path with no extension is the stylesheet to a tool that asks for one (Sass asks with
    // the `sass` condition, CSS tools with `style`) and the script entry to everything else.
    './*': {
      sass: './*.scss',
      style: './*.css',
      types: './side-effect.d.ts',
      default: './*.js',
    },
  },
  // Every stylesheet and every entry is there for its side effect: without this a bundler
  // may drop `import '@empty-tortilla/css-themes/<theme>/button.js'` as unused.
  sideEffects: ['**/*.css', './*/*.js'],
  peerDependencies: pkg.peerDependencies,
  peerDependenciesMeta: pkg.peerDependenciesMeta,
  publishConfig: { access: 'public' },
};
out('package.json', `${JSON.stringify(published, null, 2)}\n`);
// The command that prints a set of components' imports, each shared file once (src/cli.js).
out('cli.js', readFileSync(path.join(root, 'src/cli.js'), 'utf8'));
if (!check) {
  for (const file of ['README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md']) {
    try {
      cpSync(path.join(root, file), path.join(dist, file));
    } catch {
      problems.push(`${file} is missing`);
    }
  }
}

if (unstyled.length) {
  console.warn(
    `warning: ${unstyled.length} of ${components.length} components have no stylesheet in src/base: ${unstyled.join(', ')}`,
  );
}
if (problems.length) {
  for (const problem of problems) console.error(`error: ${problem}`);
  process.exitCode = 1;
} else {
  console.log(
    check
      ? `${themes.length} themes, ${components.length - unstyled.length} of ${components.length} components: nothing to refuse.`
      : `dist/: ${themes.length} themes × ${components.length} components for @empty-tortilla/core ${core.version} (minified, all themes: ${(bytes / 1024).toFixed(0)} kB)`,
  );
}
