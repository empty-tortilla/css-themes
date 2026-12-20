// Does the package import the way the guides say, in the tools people build with?
//
//   node scripts/test-consumers.mjs            → every consumer below
//   node scripts/test-consumers.mjs vite sass  → the ones whose name starts with these
//   node scripts/test-consumers.mjs --keep     → leaves the fixture on disk and says where
//
// The package is built and packed exactly as it is published (`npm pack` of dist/), unpacked
// into a throwaway project's node_modules, and imported there three components at a time
// (button, select, dialog) through each tool. For every tool the stylesheet that comes out is
// checked for the three things the guides promise:
//
//   whole     every file the three components need is in it;
//   once      no file is in it twice (the properties, and what two components share);
//   only      nothing else is: a component that was not asked for left no rule behind.
//
// `once` is where tools differ, and a guide that says a tool de-duplicates has to be true: each
// consumer below says what is expected of it, and the run fails when a tool does better or
// worse than its guide says (docs/guides/).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const require = createRequire(import.meta.url);
const PACKAGE = '@empty-tortilla/css-themes';

const args = process.argv.slice(2);
const keep = args.includes('--keep');
const wanted = args.filter((arg) => !arg.startsWith('--'));

// ── The package, as published.
execFileSync(process.execPath, ['scripts/build.mjs'], {
  cwd: root,
  stdio: ['ignore', 'ignore', 'inherit'],
});
const fixture = mkdtempSync(path.join(os.tmpdir(), 'et-consumers-'));
const installed = path.join(fixture, 'node_modules', PACKAGE);
mkdirSync(installed, { recursive: true });
const tarball = execFileSync('npm', ['pack', '--silent', '--pack-destination', fixture], {
  cwd: dist,
  encoding: 'utf8',
})
  .trim()
  .split('\n')
  .pop();
execFileSync('tar', ['-xzf', path.join(fixture, tarball), '-C', installed, '--strip-components=1']);
// A project whose own files are modules, like the ones the guides describe.
writeFileSync(
  path.join(fixture, 'package.json'),
  '{ "name": "consumer", "private": true, "type": "module" }\n',
);

// Tailwind is found from the stylesheet that imports it: the fixture borrows this project's.
// Its command is named by its own file: `node_modules/.bin/tailwindcss` is a name v3, here for
// the PostCSS guide's recipe (`tailwindcss-v3`), installs too.
const TAILWIND = path.join(root, 'node_modules/@tailwindcss/cli/dist/index.mjs');
symlinkSync(
  path.join(root, 'node_modules/tailwindcss'),
  path.join(fixture, 'node_modules/tailwindcss'),
  'dir',
);

const themes = JSON.parse(readFileSync(path.join(installed, 'themes.json'), 'utf8')).themes;
const components = JSON.parse(readFileSync(path.join(installed, 'components.json'), 'utf8'));
// The house theme, and the theme with the most rules of its own (its override files are what
// the house theme cannot test).
const overrides = (id) =>
  readdirSync(path.join(installed, id)).filter((file) => /^_(?!theme\.css)/.test(file)).length;
const richest = [...themes].sort((a, b) => overrides(b.id) - overrides(a.id))[0];
const themeIds = [...new Set(['tortilla', richest.id])].filter((id) =>
  existsSync(path.join(installed, id)),
);
const USED = ['button', 'select', 'dialog'];

/** The files with rules that an entry lists, as paths inside the package. */
function leavesOf(theme, component) {
  const entry = readFileSync(path.join(installed, theme, `${component}.css`), 'utf8');
  return [...entry.matchAll(/@import '([^']+)';/g)].map(([, file]) =>
    path.posix.normalize(`${theme}/${file}`),
  );
}
const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** A rule's opening line, as it survives a bundler: no quotes, no spaces. */
const squash = (css) => css.replace(/['"\s]/g, '');
const count = (text, mark) => text.split(mark).length - 1;

/**
 * The lines a stylesheet's own rules open with (`selector{`): the nested ones left out, and
 * the rules that hold nothing but nested rules too, since a tool that flattens nesting never
 * writes their selector alone.
 */
function openings(css) {
  const found = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    if (css[i] === '{') {
      if (depth === 0 && /^[^{}]*[;}]/.test(css.slice(i + 1, i + 400)))
        found.push(css.slice(start, i + 1));
      depth += 1;
    } else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) start = i + 1;
    } else if (css[i] === ';' && depth === 0) start = i + 1;
  }
  return found.filter((opening) => !opening.startsWith('@'));
}

/** The declarations a tool has no reason to rewrite: a custom property's name, and a property
    given one custom property whole (`gap:var(--et-space-2)`). */
const DECLARATION = /(?<=[;{])(--[a-z0-9-]+:|[a-z-]+:var\(--[a-z0-9-]+\)(?=[;}]))/g;
const declarations = (css) => [...new Set(css.match(DECLARATION) ?? [])];
/** How often a declaration is in a stylesheet, as a declaration (not inside a longer one). */
const declared = (text, declaration) => {
  let times = 0;
  for (let at = text.indexOf(declaration); at !== -1; at = text.indexOf(declaration, at + 1)) {
    if (at > 0 && (text[at - 1] === ';' || text[at - 1] === '{')) times += 1;
  }
  return times;
};

/**
 * How often a rule's opening is in what a tool wrote, counted where it is least nested. A
 * tool that lifts a nested `@media` or `@supports` out of a rule writes the selector again
 * inside it: that is the same rule, one level down, and not the file a second time.
 */
function occurrences(text, mark) {
  const depths = [];
  let depth = 0;
  let at = text.indexOf(mark);
  for (let i = 0; i < text.length && at !== -1; i += 1) {
    if (i === at) {
      depths.push(depth);
      at = text.indexOf(mark, at + 1);
    }
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') depth -= 1;
  }
  const shallowest = Math.min(...depths);
  return depths.filter((one) => one === shallowest).length;
}

/**
 * What the three promises mean for one theme: the files that have to be there, the line each
 * one opens its first rule with (and how often the files say it between them), and a line of
 * a component nobody asked for.
 */
function expectations(theme, used = USED) {
  const files = [...new Set(used.flatMap((component) => leavesOf(theme, component)))];
  const needed = new Set(files);
  const sources = files.map((file) =>
    squash(withoutComments(readFileSync(path.join(installed, file), 'utf8'))),
  );
  const all = sources.join('\n');
  // A file is known by what only it says: a few of its declarations, and a few of the lines
  // its rules open with (an at-rule's opening, `@media…{`, says little; a selector's says
  // which file this is). Several of each, because tools rewrite: one flattens nesting, one
  // lifts a nested `@media` out of its rule, one folds two rules with the same selector into
  // one. One mark can be fooled by that. Most of a file's marks cannot.
  const sharedBy = new Map();
  for (const component of used) {
    for (const file of leavesOf(theme, component))
      sharedBy.set(file, (sharedBy.get(file) ?? 0) + 1);
  }
  const marks = files.map((file, index) => {
    const only = (texts, times) => texts.filter((text) => times(all, text) === 1).slice(0, 6);
    const rules = only(openings(sources[index]), count);
    const said = only(declarations(sources[index]), declared);
    // The selector of its first rule, for a file with nothing of its own to be known by.
    const fallback = /^[^{}@]+(?=\{)/.exec(sources[index])?.[0];
    return { file, rules, said, fallback, shared: sharedBy.get(file) > 1 };
  });
  // A component the three do not need, with a stylesheet to be missing.
  const stranger = components.find(
    ({ name }) =>
      !needed.has(`base/${name}.css`) &&
      existsSync(path.join(installed, 'base', `${name}.css`)) &&
      !used.some((one) => name.startsWith(one) || one.startsWith(name)),
  );
  return {
    files,
    size: all.length,
    marks,
    stranger: stranger && squash(`[data-empty-tortilla-component-name='${stranger.name}']`),
    strangerName: stranger?.name,
  };
}

/** Checks one stylesheet a tool produced. Returns what is wrong with it, and whether it repeats. */
function inspect(css, theme, used = USED) {
  const expected = expectations(theme, used);
  const text = squash(withoutComments(css));
  const wrong = [];
  const repeated = [];
  for (const { file, rules, said, fallback, shared } of expected.marks) {
    const found = [
      ...rules.map((rule) => (text.includes(rule) ? occurrences(text, rule) : 0)),
      ...said.map((declaration) => declared(text, declaration)),
    ];
    const once = found.filter((times) => times === 1).length;
    const more = found.filter((times) => times > 1).length;
    // With none of its marks left, a file may still be there: a tool that folds a theme's
    // rule into the shared rule with the same selector rewrites the declarations of both
    // (`padding` and `padding-block` become one `padding`). Its selector then has to be.
    // (A file that is only a comment, as the house theme's `_theme.css` is, has nothing to
    // be missing.)
    if (once + more === 0 && fallback && !text.includes(fallback)) wrong.push(`${file} is missing`);
    // Only a file that two of the imports share can be there twice.
    else if (shared && more > once) repeated.push(file);
  }
  if (expected.stranger && text.includes(expected.stranger)) {
    wrong.push(`it has rules for ${expected.strangerName}, which was not imported`);
  }
  return {
    wrong,
    repeats: repeated.length > 0,
    repeated,
    bytes: text.length,
    expected: expected.size,
  };
}

// ── The consumers. Each writes its source into its own folder of the fixture, runs its tool
// and returns the CSS that came out. `once` is what its guide says about repeated files.
const spec = (theme, component, extension = '.css') =>
  `${PACKAGE}/${theme}/${component}${extension}`;
const cssEntry = (theme) => USED.map((c) => `@import '${spec(theme, c)}';`).join('\n') + '\n';
const jsEntry = (theme) => USED.map((c) => `import '${spec(theme, c, '.js')}';`).join('\n') + '\n';
const readCss = (dir) =>
  readdirSync(dir, { recursive: true })
    .filter((file) => String(file).endsWith('.css'))
    .map((file) => readFileSync(path.join(dir, String(file)), 'utf8'))
    .join('\n');

const consumers = [
  {
    name: 'browser: a <link> to one component, no build',
    once: true,
    async run(dir, theme) {
      // The browser follows the relative @imports itself. What is measured is what it ends up
      // with: every rule of every stylesheet it loaded, each stylesheet counted once per URL.
      const { chromium } = await import('playwright');
      const links = USED.map(
        (c) => `<link rel="stylesheet" href="/node_modules/${PACKAGE}/${theme}/${c}.css">`,
      ).join('');
      writeFileSync(
        path.join(dir, 'index.html'),
        `<!doctype html><html><head>${links}</head><body></body></html>`,
      );
      // Over HTTP, as a site would serve it: a page opened from a file may not read its rules.
      const { createServer } = await import('node:http');
      const types = { '.css': 'text/css', '.html': 'text/html' };
      const server = createServer((request, response) => {
        const asked = decodeURIComponent(new URL(request.url, 'http://x').pathname);
        const file = asked.startsWith('/node_modules/')
          ? path.join(fixture, asked)
          : path.join(dir, asked === '/' ? 'index.html' : asked);
        if (!file.startsWith(fixture) || !existsSync(file)) {
          response.writeHead(404).end();
          return;
        }
        response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'text/plain' });
        response.end(readFileSync(file));
      });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage();
        const requests = [];
        page.on('request', (request) => requests.push(request.url()));
        await page.goto(`http://127.0.0.1:${server.address().port}/`);
        // A file two entries list is fetched once.
        const twice = requests.filter((url, index) => requests.indexOf(url) !== index);
        if (twice.length)
          throw new Error(`fetched more than once: ${[...new Set(twice)].join(', ')}`);
        return await page.evaluate(() => {
          const seen = new Set();
          let css = '';
          const walk = (sheet) => {
            for (const rule of sheet.cssRules) {
              if (rule instanceof CSSImportRule) {
                // One URL is one request, and one set of rules to read, however often imported.
                if (rule.styleSheet && !seen.has(rule.href)) {
                  seen.add(rule.href);
                  walk(rule.styleSheet);
                }
              } else css += `${rule.cssText}\n`;
            }
          };
          for (const sheet of document.styleSheets) walk(sheet);
          return css;
        });
      } finally {
        await browser.close();
        server.close();
      }
    },
  },
  {
    name: 'vite: @import in a stylesheet',
    once: true,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'index.html'),
        '<!doctype html><script type="module" src="./main.js"></script>',
      );
      writeFileSync(path.join(dir, 'main.js'), "import './app.css';\n");
      writeFileSync(path.join(dir, 'app.css'), cssEntry(theme));
      const { build } = await import('vite');
      await build({
        root: dir,
        configFile: false,
        logLevel: 'silent',
        build: { outDir: path.join(dir, 'out'), minify: false, cssMinify: false },
      });
      return readCss(path.join(dir, 'out'));
    },
  },
  {
    name: 'vite: import in a script',
    once: true,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'index.html'),
        '<!doctype html><script type="module" src="./main.js"></script>',
      );
      writeFileSync(path.join(dir, 'main.js'), jsEntry(theme));
      const { build } = await import('vite');
      await build({
        root: dir,
        configFile: false,
        logLevel: 'silent',
        build: { outDir: path.join(dir, 'out'), minify: false, cssMinify: false },
      });
      return readCss(path.join(dir, 'out'));
    },
  },
  {
    name: 'vite: .css entries imported in a script',
    // To Vite each of these imports is a stylesheet of its own, with what it imports written
    // into it: a file two of them share is there once for each. The packaging guide says so,
    // and that a script imports the `.js` entries (the consumer above).
    once: false,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'index.html'),
        '<!doctype html><script type="module" src="./main.js"></script>',
      );
      writeFileSync(
        path.join(dir, 'main.js'),
        USED.map((c) => `import '${spec(theme, c, '.css')}';`).join('\n') + '\n',
      );
      const { build } = await import('vite');
      await build({
        root: dir,
        configFile: false,
        logLevel: 'silent',
        build: { outDir: path.join(dir, 'out'), minify: false, cssMinify: false },
      });
      return readCss(path.join(dir, 'out'));
    },
  },
  {
    name: 'vite: imports in two lazily loaded routes',
    once: true,
    async run(dir, theme) {
      // Two routes that share a component: its files go to one chunk, not to both.
      const [first, shared, last] = USED;
      writeFileSync(
        path.join(dir, 'index.html'),
        '<!doctype html><script type="module" src="./main.js"></script>',
      );
      writeFileSync(path.join(dir, 'main.js'), "import('./a.js');\nimport('./b.js');\n");
      writeFileSync(
        path.join(dir, 'a.js'),
        `import '${spec(theme, first, '.js')}';\nimport '${spec(theme, shared, '.js')}';\n`,
      );
      writeFileSync(
        path.join(dir, 'b.js'),
        `import '${spec(theme, shared, '.js')}';\nimport '${spec(theme, last, '.js')}';\n`,
      );
      const { build } = await import('vite');
      await build({
        root: dir,
        configFile: false,
        logLevel: 'silent',
        build: { outDir: path.join(dir, 'out'), minify: false, cssMinify: false },
      });
      return readCss(path.join(dir, 'out'));
    },
  },
  {
    name: 'vite: lowered for older browsers by build.cssTarget',
    whole: true,
    lowered: true,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'index.html'),
        '<!doctype html><script type="module" src="./main.js"></script>',
      );
      writeFileSync(path.join(dir, 'main.js'), "import './app.css';\n");
      writeFileSync(path.join(dir, 'app.css'), `@import '${PACKAGE}/${theme}.css';\n`);
      const { build } = await import('vite');
      await build({
        root: dir,
        configFile: false,
        logLevel: 'silent',
        build: {
          outDir: path.join(dir, 'out'),
          cssTarget: ['chrome100', 'firefox100', 'safari15'],
        },
      });
      const css = readCss(path.join(dir, 'out'));
      if (/light-dark\(/.test(css)) throw new Error('light-dark() is still in it');
      if (!css.includes('--et-accent')) throw new Error('the theme is not in it');
      return css;
    },
  },
  ...['@import in a stylesheet', 'import in a script'].map((how, index) => ({
    name: `webpack (css-loader): ${how}`,
    // css-loader writes a stylesheet out at every `@import` of it; scripts are modules, and a
    // module is there once. The webpack guide says to import from scripts.
    once: index === 1,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'main.js'),
        index === 0 ? "import './app.css';\n" : jsEntry(theme),
      );
      writeFileSync(path.join(dir, 'app.css'), cssEntry(theme));
      const webpack = require('webpack');
      const MiniCssExtractPlugin = require('mini-css-extract-plugin');
      const stats = await new Promise((resolve, reject) =>
        webpack(
          {
            mode: 'production',
            context: dir,
            entry: './main.js',
            output: { path: path.join(dir, 'out') },
            optimization: { minimize: false },
            module: {
              rules: [
                {
                  test: /\.css$/,
                  use: [MiniCssExtractPlugin.loader, require.resolve('css-loader')],
                },
              ],
            },
            plugins: [new MiniCssExtractPlugin()],
          },
          (error, result) => (error ? reject(error) : resolve(result)),
        ),
      );
      if (stats.hasErrors()) throw new Error(stats.toString({ all: false, errors: true }));
      return readCss(path.join(dir, 'out'));
    },
  })),
  {
    name: "webpack (css-loader): the imports the package's command prints",
    once: true,
    async run(dir, theme) {
      writeFileSync(path.join(dir, 'main.js'), "import './app.css';\n");
      writeFileSync(
        path.join(dir, 'app.css'),
        execFileSync(process.execPath, [path.join(installed, 'cli.js'), theme, ...USED], {
          encoding: 'utf8',
        }),
      );
      const webpack = require('webpack');
      const MiniCssExtractPlugin = require('mini-css-extract-plugin');
      const stats = await new Promise((resolve, reject) =>
        webpack(
          {
            mode: 'production',
            context: dir,
            entry: './main.js',
            output: { path: path.join(dir, 'out') },
            optimization: { minimize: false },
            module: {
              rules: [
                {
                  test: /\.css$/,
                  use: [MiniCssExtractPlugin.loader, require.resolve('css-loader')],
                },
              ],
            },
            plugins: [new MiniCssExtractPlugin()],
          },
          (error, result) => (error ? reject(error) : resolve(result)),
        ),
      );
      if (stats.hasErrors()) throw new Error(stats.toString({ all: false, errors: true }));
      return readCss(path.join(dir, 'out'));
    },
  },
  ...['@import in a stylesheet', 'import in a script'].map((how, index) => ({
    name: `esbuild: ${how}`,
    once: true,
    async run(dir, theme) {
      writeFileSync(path.join(dir, 'main.js'), jsEntry(theme));
      writeFileSync(path.join(dir, 'app.css'), cssEntry(theme));
      const esbuild = require('esbuild');
      await esbuild.build({
        absWorkingDir: dir,
        entryPoints: [index === 0 ? 'app.css' : 'main.js'],
        bundle: true,
        outdir: path.join(dir, 'out'),
        logLevel: 'silent',
      });
      return readCss(path.join(dir, 'out'));
    },
  })),
  {
    name: 'postcss-import: @import in a stylesheet',
    once: true,
    async run(dir, theme) {
      const file = path.join(dir, 'app.css');
      writeFileSync(file, cssEntry(theme));
      const postcss = require('postcss');
      const atImport = require('postcss-import');
      return (await postcss([atImport()]).process(readFileSync(file, 'utf8'), { from: file })).css;
    },
  },
  {
    name: 'postcss + tailwind v3: its reset in a layer under the theme, utilities over it',
    behaviour: true,
    async run(dir, theme) {
      // What the PostCSS guide gives for Tailwind v3, whose output is in no cascade layer:
      // left so, its reset would win over the theme (which is in one). The reset goes in a
      // layer named before the theme's; a utility in a class prop still wins over both.
      const file = path.join(dir, 'app.css');
      writeFileSync(
        file,
        `@layer tailwind-base, empty-tortilla;\n` +
          `@import 'tailwindcss-v3/base' layer(tailwind-base);\n` +
          `@import '${spec(theme, 'button')}';\n` +
          `@import 'tailwindcss-v3/components';\n@import 'tailwindcss-v3/utilities';\n`,
      );
      writeFileSync(path.join(dir, 'index.html'), '<p class="mt-8 w-full">Hola</p>\n');
      const postcss = require('postcss');
      const atImport = require('postcss-import');
      const tailwind = require('tailwindcss-v3');
      const { css } = await postcss([
        atImport({ path: [path.join(root, 'node_modules')] }),
        tailwind({ content: [path.join(dir, 'index.html')] }),
      ]).process(readFileSync(file, 'utf8'), { from: file });
      const { chromium } = await import('playwright');
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage();
        await page.setContent(
          `<!doctype html><html><head><style>${css}</style></head><body><empty-tortilla-button>` +
            `<button id="b" class="mt-8" data-empty-tortilla-component-name="button">x</button>` +
            `</empty-tortilla-button></body></html>`,
        );
        const got = await page.evaluate(() => {
          const style = getComputedStyle(document.getElementById('b'));
          return { padding: style.paddingLeft, margin: style.marginTop };
        });
        if (got.padding === '0px')
          throw new Error("Tailwind's reset took the padding off the theme's button");
        if (got.margin !== '32px')
          throw new Error(`the mt-8 utility lost to the theme (margin-top ${got.margin})`);
      } finally {
        await browser.close();
      }
    },
  },
  {
    name: 'sass: @use of the .scss entries, load path',
    once: true,
    async run(dir, theme) {
      const file = path.join(dir, 'app.scss');
      writeFileSync(file, USED.map((c) => `@use '${spec(theme, c, '')}';`).join('\n') + '\n');
      const sass = await import('sass');
      return sass.compile(file, { loadPaths: [path.join(fixture, 'node_modules')] }).css;
    },
  },
  {
    name: 'sass: @use of the .scss entries, pkg: importer',
    once: true,
    async run(dir, theme) {
      const file = path.join(dir, 'app.scss');
      // With its extension: a path without one could be the .scss entry or the .css one, and
      // the pkg: importer refuses to choose.
      writeFileSync(
        file,
        USED.map((c) => `@use 'pkg:${spec(theme, c, '.scss')}';`).join('\n') + '\n',
      );
      const sass = await import('sass');
      return sass.compile(file, { importers: [new sass.NodePackageImporter(fixture)] }).css;
    },
  },
  {
    name: 'sass: the whole theme',
    whole: true,
    once: true,
    async run(dir, theme) {
      const file = path.join(dir, 'app.scss');
      writeFileSync(file, `@use '${PACKAGE}/${theme}';\n`);
      const sass = await import('sass');
      return sass.compile(file, { loadPaths: [path.join(fixture, 'node_modules')] }).css;
    },
  },
  {
    name: 'vite + sass: @use in a .scss file',
    once: true,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'index.html'),
        '<!doctype html><script type="module" src="./main.js"></script>',
      );
      writeFileSync(path.join(dir, 'main.js'), "import './app.scss';\n");
      writeFileSync(
        path.join(dir, 'app.scss'),
        USED.map((c) => `@use '${spec(theme, c, '')}';`).join('\n') + '\n',
      );
      const { build } = await import('vite');
      await build({
        root: dir,
        configFile: false,
        logLevel: 'silent',
        build: { outDir: path.join(dir, 'out'), minify: false, cssMinify: false },
      });
      return readCss(path.join(dir, 'out'));
    },
  },
  {
    name: 'webpack + sass-loader: @use in a .scss file',
    once: true,
    async run(dir, theme) {
      writeFileSync(path.join(dir, 'main.js'), "import './app.scss';\n");
      writeFileSync(
        path.join(dir, 'app.scss'),
        USED.map((c) => `@use '${spec(theme, c, '')}';`).join('\n') + '\n',
      );
      const webpack = require('webpack');
      const MiniCssExtractPlugin = require('mini-css-extract-plugin');
      const stats = await new Promise((resolve, reject) =>
        webpack(
          {
            mode: 'production',
            context: dir,
            entry: './main.js',
            output: { path: path.join(dir, 'out') },
            optimization: { minimize: false },
            module: {
              rules: [
                {
                  test: /\.scss$/,
                  use: [
                    MiniCssExtractPlugin.loader,
                    require.resolve('css-loader'),
                    require.resolve('sass-loader'),
                  ],
                },
              ],
            },
            plugins: [new MiniCssExtractPlugin()],
          },
          (error, result) => (error ? reject(error) : resolve(result)),
        ),
      );
      if (stats.hasErrors()) throw new Error(stats.toString({ all: false, errors: true }));
      return readCss(path.join(dir, 'out'));
    },
  },
  {
    name: 'lightningcss: the whole theme, lowered for older browsers',
    whole: true,
    once: true,
    lowered: true,
    async run(dir, theme) {
      // What the "older browsers" guide does: nesting and light-dark() written out for
      // browsers from before both.
      const { transform } = await import('lightningcss');
      const { code } = transform({
        filename: `${theme}.css`,
        code: readFileSync(path.join(installed, `${theme}.css`)),
        targets: { chrome: 100 << 16, firefox: 100 << 16, safari: 15 << 16 },
      });
      const css = code.toString();
      if (/light-dark\(/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')))
        throw new Error('light-dark() is still in it');
      return css;
    },
  },
  {
    name: 'scheme: light until asked, data-et-scheme follows or pins, as written and lowered',
    behaviour: true,
    async run(dir, theme) {
      // What every guide promises. A theme is light on a page that says nothing, whatever the
      // system says: it never sets a colour scheme on a page by itself. `data-et-scheme` on
      // the root asks: `auto` follows the system, `light` and `dark` pin one; with
      // data-et-scope, on one part of a page. All of it also once a tool has written
      // light-dark() out for older browsers, where an inline color-scheme no longer does, and
      // where a build that was told nothing must still come out light and not colourless.
      const { transform } = await import('lightningcss');
      const written = readFileSync(path.join(installed, `${theme}.css`));
      const lowered = transform({
        filename: `${theme}.css`,
        code: written,
        targets: { chrome: 100 << 16, firefox: 100 << 16, safari: 15 << 16 },
      }).code;
      const { chromium } = await import('playwright');
      const browser = await chromium.launch();
      try {
        for (const [how, css] of [
          ['as written', written],
          ['lowered', lowered],
        ]) {
          const paper = async (system, root, part) => {
            const page = await browser.newPage({ colorScheme: system });
            await page.setContent(
              `<!doctype html><html${root ? ` data-et-scheme="${root}"` : ''}><head><style>${css}</style></head>` +
                `<body data-et-page><div id="part"${part === 'scope' ? ' data-et-scope' : part ? ` data-et-scope data-et-scheme="${part}"` : ''}>` +
                `<p id="inner" style="background: var(--et-bg)">x</p></div></body></html>`,
            );
            const colours = await page.evaluate(() => ({
              page: getComputedStyle(document.body).backgroundColor,
              part: getComputedStyle(document.getElementById('inner')).backgroundColor,
            }));
            await page.close();
            return colours;
          };
          const light = (await paper('light', 'auto')).page;
          const dark = (await paper('dark', 'auto')).page;
          if (light === dark)
            throw new Error(`${how}: the page is the same colour in both schemes`);
          const cases = [
            ['a light system, nothing asked', await paper('light'), light, light],
            ['a dark system, nothing asked', await paper('dark'), light, light],
            ['a light system, the root pinned dark', await paper('light', 'dark'), dark, dark],
            ['a dark system, the root pinned light', await paper('dark', 'light'), light, light],
            [
              'a light system followed, one part pinned dark',
              await paper('light', 'auto', 'dark'),
              light,
              dark,
            ],
            [
              'a dark system followed, one part pinned light',
              await paper('dark', 'auto', 'light'),
              dark,
              light,
            ],
            ['nothing asked, one part pinned dark', await paper('light', '', 'dark'), light, dark],
            [
              'a dark system, nothing asked, one part following it',
              await paper('dark', '', 'auto'),
              light,
              dark,
            ],
            // A scope that pins nothing is in the scheme of the page around it.
            [
              'a light system, the root pinned dark, a scope in it',
              await paper('light', 'dark', 'scope'),
              dark,
              dark,
            ],
            [
              'a dark system, the root pinned light, a scope in it',
              await paper('dark', 'light', 'scope'),
              light,
              light,
            ],
            [
              'a dark system followed, a scope in it',
              await paper('dark', 'auto', 'scope'),
              dark,
              dark,
            ],
            [
              'a dark system, nothing asked, a scope in it',
              await paper('dark', '', 'scope'),
              light,
              light,
            ],
          ];
          for (const [what, got, page, part] of cases) {
            if (got.page !== page || got.part !== part) {
              throw new Error(
                `${how}, ${what}: the page is ${got.page} (${page}), the part ${got.part} (${part})`,
              );
            }
          }
        }
      } finally {
        await browser.close();
      }
    },
  },
  {
    name: 'scope: a page the theme is added to is left as it was',
    behaviour: true,
    async run(dir, theme) {
      // What the README promises first: nothing in the package reaches an element that is
      // not the library's. A page of plain elements, with a component among them and with
      // the very attributes and classes the library puts on its own, is read without the
      // theme and with it: every property of every element that is not the component's, and
      // of what is drawn before, after and over it, is the same. In a light and a dark
      // system, as written and once a tool has lowered the stylesheet.
      const { transform } = await import('lightningcss');
      const written = readFileSync(path.join(installed, `${theme}.css`));
      const lowered = transform({
        filename: `${theme}.css`,
        code: written,
        targets: { chrome: 100 << 16, firefox: 100 << 16, safari: 15 << 16 },
      }).code;
      const own =
        '.shown[hidden] { display: block } .moving { transition: opacity 1s; animation: turn 2s infinite }' +
        ' @keyframes turn { to { rotate: 1turn } }';
      const body =
        '<h1>Heading</h1><h2>Second</h2><p>Text with <a href="#">a link</a>, <code>code</code>, <kbd>K</kbd>,' +
        ' <mark>a mark</mark> and <small>small print</small>.</p>' +
        '<button type="button">Button</button><button type="button" disabled>Disabled</button>' +
        '<input value="text" placeholder="hint"><input type="checkbox" checked><input type="radio">' +
        '<input type="range"><select><option>One</option></select><textarea>Text</textarea>' +
        '<progress value="0.4"></progress><meter value="0.4"></meter>' +
        '<table><caption>T</caption><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>' +
        '<ul><li>Item</li></ul><ol><li>Item</li></ol><hr><details open><summary>More</summary>More</details>' +
        '<fieldset><legend>Legend</legend><label>Label <input></label></fieldset>' +
        '<nav><a href="#" aria-current="page">Current</a></nav><pre><code class="token keyword">code</code></pre>' +
        // The attributes and classes the library uses on its own elements, on the page's.
        '<div class="shown" hidden>hidden, and shown again by the page</div>' +
        '<div class="hydrated" hidden>hidden</div><span data-part="label" data-state="open" hidden>hidden</span>' +
        '<div data-size="sm"><button type="button">Small</button><input></div>' +
        '<div data-size="lg"><button type="button">Large</button></div>' +
        '<div data-no-animation class="moving">moving <span class="moving">too</span></div>' +
        '<div class="hydrated et" data-part="content" data-state="open" data-variant="primary" data-tone="danger"' +
        ' data-orientation="vertical" role="tab" aria-selected="true" tabindex="0">attributes</div>' +
        '<dialog open>Dialog</dialog>' +
        // One of the library's, between the page's: nothing beside it or around it changes.
        // (It is taken out of the flow at a fixed size: a button that a theme makes taller
        // would move everything under it, and that is the theme styling the button.)
        '<section style="position: relative"><p>Before</p><empty-tortilla-button data-size="sm"' +
        ' style="position: absolute; top: 0; left: 0; width: 120px; height: 40px; overflow: hidden; contain: strict">' +
        '<button type="button" data-empty-tortilla-component-name="button">x</button>' +
        '</empty-tortilla-button><p>After</p></section>';
      const { chromium } = await import('playwright');
      const browser = await chromium.launch();
      try {
        const read = async (system, css) => {
          const page = await browser.newPage({ colorScheme: system });
          await page.setContent(
            // The same elements either way: the second <style> is empty without the theme.
            `<!doctype html><html lang="en"><head><style>${own}</style>` +
              `<style>${css}</style></head><body>${body}</body></html>`,
          );
          const got = await page.evaluate(() => {
            const out = {};
            const name = (element) =>
              element.tagName.toLowerCase() +
              [...element.attributes]
                .filter(({ name: attribute }) => attribute !== 'style')
                .map(({ name: attribute, value }) => `[${attribute}${value ? `=${value}` : ''}]`)
                .join('');
            [...document.querySelectorAll('*')].forEach((element, index) => {
              // The component is the theme's to style: its tag and what it renders.
              if (element.closest('empty-tortilla-button')) return;
              for (const pseudo of [
                '',
                '::before',
                '::after',
                '::selection',
                '::placeholder',
                '::marker',
                // A plain box keeps the scrollbar it had: the theme's is for the components
                // and for a page that asked.
                '::-webkit-scrollbar',
                '::-webkit-scrollbar-thumb',
                '::-webkit-scrollbar-track',
                '::-webkit-scrollbar-button',
              ]) {
                const style = getComputedStyle(element, pseudo || undefined);
                const values = {};
                for (const property of style) {
                  if (!property.startsWith('--'))
                    values[property] = style.getPropertyValue(property);
                }
                out[`${index} ${name(element)}${pseudo}`] = values;
              }
            });
            return out;
          });
          await page.close();
          return got;
        };
        for (const system of ['light', 'dark']) {
          const bare = await read(system, '');
          if (Object.keys(bare).length < 300) throw new Error('the page was not read');
          for (const [how, css] of [
            ['as written', written],
            ['lowered', lowered],
          ]) {
            const themed = await read(system, css);
            const moved = [];
            for (const [what, values] of Object.entries(bare)) {
              for (const [property, value] of Object.entries(values)) {
                if (themed[what]?.[property] !== value) {
                  moved.push(`${what} { ${property}: ${value} → ${themed[what]?.[property]} }`);
                }
              }
            }
            if (moved.length) {
              throw new Error(
                `${how}, a ${system} system: the theme changed ${moved.length} values of the page, ` +
                  `such as ${moved.slice(0, 4).join('; ')}`,
              );
            }
          }
        }
        // And the other way round: a page that asks with `data-et-page` gets the theme's
        // scrollbar on what scrolls in it and on its window, and so does what scrolls in a
        // component, asked or not.
        const bars = async (asked) => {
          const page = await browser.newPage();
          await page.setContent(
            `<!doctype html><html lang="en"><head><style>${written}</style></head>` +
              `<body${asked ? ' data-et-page' : ''}><div id="plain" style="overflow: scroll"></div>` +
              '<div data-empty-tortilla-component-name="listbox"><div id="inside" style="overflow: scroll">' +
              '</div></div></body></html>',
          );
          const got = await page.evaluate(() => {
            const width = (element) => getComputedStyle(element, '::-webkit-scrollbar').width;
            return {
              size: getComputedStyle(document.documentElement).getPropertyValue(
                '--et-scrollbar-size',
              ),
              window: width(document.documentElement),
              plain: width(document.querySelector('#plain')),
              listbox: width(document.querySelector('[data-empty-tortilla-component-name]')),
              inside: width(document.querySelector('#inside')),
            };
          });
          await page.close();
          return got;
        };
        const left = await bars(false);
        const asked = await bars(true);
        const thick = '10px';
        if (left.size.trim() !== '0.625rem')
          throw new Error(
            `--et-scrollbar-size is ${left.size}: every theme's bar is 0.625rem thick`,
          );
        if (left.window === thick || left.plain === thick)
          throw new Error(
            `a page that did not ask got the theme's scrollbar: ${JSON.stringify(left)}`,
          );
        if (left.listbox !== thick || left.inside !== thick)
          throw new Error(`a component's scrollbar is not the theme's: ${JSON.stringify(left)}`);
        if (asked.window !== thick || asked.plain !== thick)
          throw new Error(
            `data-et-page did not bring the theme's scrollbar: ${JSON.stringify(asked)}`,
          );
      } finally {
        await browser.close();
      }
    },
  },
  {
    name: 'layer: a rule of the page wins over the theme, and a reset in a layer does not',
    behaviour: true,
    async run(dir, theme) {
      // What "Making a theme yours" promises: every rule of the package is in one cascade
      // layer, so a rule of the page's own wins with the weakest selector there is and from
      // before the theme; a reset the page puts in a layer of its own, named first, stays
      // under the theme. As written and once a tool has lowered the stylesheet.
      const { transform } = await import('lightningcss');
      const written = readFileSync(path.join(installed, `${theme}.css`));
      const lowered = transform({
        filename: `${theme}.css`,
        code: written,
        targets: { chrome: 100 << 16, firefox: 100 << 16, safari: 15 << 16 },
      }).code;
      const { chromium } = await import('playwright');
      const browser = await chromium.launch();
      try {
        for (const [how, css] of [
          ['as written', written],
          ['lowered', lowered],
        ]) {
          const corner = async (before) => {
            const page = await browser.newPage();
            await page.setContent(
              `<!doctype html><html><head><style>${before}</style><style>${css}</style></head><body data-et-page>` +
                `<empty-tortilla-button><button id="b" data-empty-tortilla-component-name="button">x</button></empty-tortilla-button>` +
                `</body></html>`,
            );
            const got = await page.evaluate(() => ({
              corner: getComputedStyle(document.getElementById('b')).borderTopLeftRadius,
              padding: getComputedStyle(document.getElementById('b')).paddingLeft,
              page: getComputedStyle(document.body).backgroundColor,
            }));
            await page.close();
            return got;
          };
          const theirs = await corner('');
          if (theirs.padding === '0px')
            throw new Error(`${how}: the theme does not reach the button at all`);
          const mine = await corner(
            ':where(button) { border-top-left-radius: 37px; padding-left: 41px }' +
              ' :where(html) { --et-bg: rgb(1, 2, 3) }',
          );
          if (mine.corner !== '37px' || mine.padding !== '41px') {
            throw new Error(
              `${how}: a rule of the page lost to the theme (corner ${mine.corner}, padding ${mine.padding})`,
            );
          }
          if (mine.page !== 'rgb(1, 2, 3)')
            throw new Error(`${how}: a property set by the page lost to the theme (${mine.page})`);
          const reset = await corner(
            '@layer reset, empty-tortilla; @layer reset { button { border-top-left-radius: 37px; padding-left: 41px } }',
          );
          if (reset.corner !== theirs.corner || reset.padding !== theirs.padding) {
            throw new Error(
              `${how}: a reset in a layer named before the theme's still won (corner ${reset.corner}, padding ${reset.padding})`,
            );
          }
        }
      } finally {
        await browser.close();
      }
    },
  },
  {
    name: 'tailwind v4: @import … layer(components)',
    // Tailwind inlines every @import where it stands, so a file two entries list is written
    // twice. Its guide says so, and gives the way around it.
    once: false,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'app.css'),
        `@import 'tailwindcss';\n` +
          USED.map((c) => `@import '${spec(theme, c)}' layer(components);`).join('\n') +
          '\n',
      );
      execFileSync(process.execPath, [TAILWIND, '-i', 'app.css', '-o', 'out/app.css'], {
        cwd: dir,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      return readFileSync(path.join(dir, 'out/app.css'), 'utf8');
    },
  },
  {
    name: "tailwind v4: the imports the package's command prints",
    once: true,
    async run(dir, theme) {
      // What the Tailwind guide recommends: the package's own command prints the files the
      // components need, each once.
      const imports = execFileSync(
        process.execPath,
        [path.join(installed, 'cli.js'), theme, ...USED, '--layer', 'components'],
        { encoding: 'utf8' },
      );
      // And the theme's colours as Tailwind's own: `bg-et-accent` from `--et-accent`.
      writeFileSync(
        path.join(dir, 'app.css'),
        `@import 'tailwindcss';\n${imports}\n@theme inline {\n  --color-et-accent: var(--et-accent);\n}\n`,
      );
      writeFileSync(path.join(dir, 'index.html'), '<p class="bg-et-accent">Hola</p>\n');
      execFileSync(process.execPath, [TAILWIND, '-i', 'app.css', '-o', 'out/app.css'], {
        cwd: dir,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      const css = readFileSync(path.join(dir, 'out/app.css'), 'utf8');
      if (!/\.bg-et-accent\s*\{[^}]*var\(--et-accent\)/.test(css)) {
        throw new Error('@theme inline did not make a bg-et-accent utility from --et-accent');
      }
      if (!/@layer components\s*\{/.test(css))
        throw new Error('the theme is not in the components layer');
      return css;
    },
  },
  {
    name: 'typescript: the imports type-check',
    types: true,
    async run(dir, theme) {
      writeFileSync(
        path.join(dir, 'main.ts'),
        `${jsEntry(theme)}import '${PACKAGE}/${theme}/button';\nimport '${PACKAGE}/${theme}/select.css';\nimport '${PACKAGE}/${theme}.css';\nimport themes, { version, type Theme } from '${PACKAGE}';\nconst first: Theme = themes[0];\nexport const label: string = first.name + version;\n`,
      );
      writeFileSync(
        path.join(dir, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            module: 'esnext',
            moduleResolution: 'bundler',
            strict: true,
            noEmit: true,
            noUncheckedSideEffectImports: true,
            skipLibCheck: false,
            types: [],
          },
          files: ['main.ts'],
        }),
      );
      execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', dir], {
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
      });
      return null;
    },
  },
];

// ── The run.
let failed = 0;
const chosen = consumers.filter(
  (consumer) => wanted.length === 0 || wanted.some((start) => consumer.name.startsWith(start)),
);
for (const consumer of chosen) {
  for (const theme of themeIds) {
    const dir = path.join(fixture, `${consumer.name.replace(/[^a-z0-9]+/gi, '-')}-${theme}`);
    mkdirSync(dir, { recursive: true });
    const label = `${consumer.name} [${theme}]`;
    try {
      const css = await consumer.run(dir, theme);
      if (consumer.types || consumer.lowered || consumer.behaviour) {
        console.log(`ok    ${label}${css ? `: ${(css.length / 1024).toFixed(1)} kB` : ''}`);
        continue;
      }
      // The whole theme is measured against every component, not the three.
      const { wrong, repeats, repeated, bytes, expected } = inspect(
        css,
        theme,
        consumer.whole ? components.map(({ name }) => name) : USED,
      );
      const problems = wrong;
      if (repeats && consumer.once) {
        const some =
          repeated.slice(0, 4).join(', ') +
          (repeated.length > 4 ? `, and ${repeated.length - 4} more` : '');
        problems.push(`in it more than once: ${some}`);
      }
      if (!repeats && !consumer.once) {
        problems.push(
          'no file is repeated any more: the guide says this tool repeats them, update it',
        );
      }
      if (problems.length) {
        failed += 1;
        console.error(`FAIL  ${label}\n      ${problems.join('\n      ')}`);
      } else {
        const note = consumer.once ? '' : ' (repeats shared files, as its guide says)';
        console.log(
          `ok    ${label}: ${(bytes / 1024).toFixed(1)} kB for ${(expected / 1024).toFixed(1)} kB of rules${note}`,
        );
      }
    } catch (error) {
      failed += 1;
      const said = String(error.stderr || error.stdout || error.message)
        .trim()
        .split('\n')
        .slice(0, 12)
        .join('\n      ');
      console.error(`FAIL  ${label}\n      ${said}`);
    }
  }
}

if (keep) console.log(`\nThe fixture is at ${fixture}`);
else rmSync(fixture, { recursive: true, force: true });
console.log(
  `\n${chosen.length} consumers × ${themeIds.length} ${themeIds.length === 1 ? 'theme' : 'themes'}: ${failed} failed.`,
);
if (failed) process.exitCode = 1;
