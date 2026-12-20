import fs from 'node:fs';
import path from 'node:path';
import { transform } from 'lightningcss';
import { defineConfig, type Plugin } from 'vite';
import {
  listComponents,
  listThemes,
  manifest,
  readCore,
  root as repoRoot,
  singleFile,
  // @ts-expect-error The build's own module, plain JavaScript: scripts/lib/themes.mjs.
} from '../scripts/lib/themes.mjs';
// @ts-expect-error Plain JavaScript too: scripts/lib/markdown.mjs.
import { renderGuide } from '../scripts/lib/markdown.mjs';
// @ts-expect-error Plain JavaScript too: scripts/lib/number-word.mjs.
import { numberWord, NumberWord } from '../scripts/lib/number-word.mjs';

const siteRoot = import.meta.dirname;
const withSlash = (value: string) => value.replace(/\/?$/, '/');
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));

/**
 * The version the site shows: the package's. SITE_VERSION overrides it, for a snapshot built
 * under another name (`scripts/build-pages.mjs --snapshot=<version>`).
 */
const version: string = process.env.SITE_VERSION ?? pkg.version;

/**
 * The site is served from the root of its own domain. SITE_BASE moves it: to a snapshot's
 * `v/<version>/` (scripts/build-pages.mjs sets it), or under `/<repo>/` for a copy published
 * without a domain.
 */
const base = withSlash(process.env.SITE_BASE || '/');
/**
 * Where the latest site and its `versions.json` live. The latest site is built there, so the
 * two are the same; a release's snapshot is built with base `<root>v/<version>/` and
 * SITE_ROOT=<root>, and that difference is what makes a build a snapshot.
 */
const rootBase = withSlash(process.env.SITE_ROOT ?? base);
const snapshot = rootBase !== base;

/** The public URL of the latest site, with a trailing slash. */
const siteUrl = withSlash(process.env.SITE_URL || 'https://css-themes.empty-tortilla.com/');

// Browsers with native `light-dark()` and nesting (the same floor as scripts/build.mjs).
const CSS_TARGETS = {
  chrome: 123 << 16,
  edge: 123 << 16,
  firefox: 120 << 16,
  safari: (17 << 16) | (5 << 8),
};

interface CatalogueComponent {
  name: string;
  tag: string;
  category: string;
  folder: string;
  needs: string[];
  parts: string[];
  docs: string;
}
interface ElementEntry {
  /** The component's name as its attribute has it: `text-field`. */
  id: string;
  /** How a person reads it: `Text Field`. */
  name: string;
  tag: string;
}
interface ComponentEntry extends ElementEntry {
  children: ElementEntry[];
}

const titleCase = (name: string) =>
  name
    .split('-')
    .map((word) =>
      word === 'otp' ? 'OTP' : word === 'ui' ? 'UI' : word[0].toUpperCase() + word.slice(1),
    )
    .join(' ');

/**
 * Everything the site knows about the components comes from the core package's `docs.json`
 * (the shipped set, with its parts) and everything about the themes from src/themes.
 */
function readCatalogue() {
  const core = readCore();
  const components = listComponents(core.docs) as CatalogueComponent[];
  const themes = listThemes();
  if (!themes.some((theme: { id: string }) => theme.id === DEFAULT_THEME)) {
    throw new Error(
      `The site's default theme, "${DEFAULT_THEME}", is not a theme in src/themes: name one that is (DEFAULT_THEME in site/vite.config.ts).`,
    );
  }

  // Folder → the component named after it, plus the sub-elements that live beside it.
  const folders = new Map<
    string,
    { category: string; primary?: ElementEntry; rest: ElementEntry[] }
  >();
  for (const component of components) {
    const entry: ElementEntry = {
      id: component.name,
      name: titleCase(component.name),
      tag: component.tag,
    };
    const key = `${component.category}/${component.folder}`;
    const bucket = folders.get(key) ?? { category: component.category, rest: [] };
    if (component.name === component.folder) bucket.primary = entry;
    else bucket.rest.push(entry);
    folders.set(key, bucket);
  }
  const groups = new Map<string, ComponentEntry[]>();
  for (const { category, primary, rest } of folders.values()) {
    const sorted = rest.sort((a, b) => a.name.localeCompare(b.name));
    const [head, ...children] = primary ? [primary, ...sorted] : sorted;
    const list = groups.get(category) ?? [];
    list.push({ ...head, children });
    groups.set(category, list);
  }
  const order = ['display', 'form', 'interactive', 'navigation', 'overlay', 'feedback', 'layout'];
  const index = order
    .filter((category) => groups.has(category))
    .map((category) => ({
      category: titleCase(category),
      components: groups.get(category)!.sort((a, b) => a.name.localeCompare(b.name)),
    }));

  // One small file per element, loaded by the showcase on demand.
  const docsByTag = new Map(
    (core.docs.components as { tag: string; parts: { name: string; docs: string }[] }[]).map(
      (component) => [component.tag, component],
    ),
  );
  const data = new Map(
    components.map((component) => [
      component.name,
      {
        id: component.name,
        tag: component.tag,
        docs: component.docs,
        needs: component.needs,
        parts: docsByTag.get(component.tag)!.parts.map(({ name, docs }) => ({ name, docs })),
      },
    ]),
  );

  return {
    coreVersion: core.version as string,
    components,
    themes,
    index,
    data,
    manifest: manifest(themes),
  };
}

const demosDir = path.join(siteRoot, 'demos');
const demoFile = (name: string) => path.join(demosDir, `${name}.html`);

/**
 * The themes, the catalogue and the demos, as the pages find them:
 *
 *   themes/<id>.css               a whole theme (the package's `<id>.min.css`)
 *   themes.json                   the list the pickers are filled from
 *   components/data/<name>.json   one element's parts and what it composes
 *   demos/<name>.html             the markup the showcase renders for it
 *
 * A build writes them as files; the dev server answers from the sources, so an edit to a
 * stylesheet or a demo shows on the next load.
 */
function cataloguePlugin(): Plugin {
  const VIRTUAL_ID = 'virtual:catalogue';
  const RESOLVED_ID = '\0' + VIRTUAL_ID;
  const LOADERS_ID = 'virtual:component-loaders';
  const RESOLVED_LOADERS_ID = '\0' + LOADERS_ID;
  const ICONS_ID = 'virtual:preview-icons';
  const RESOLVED_ICONS_ID = '\0' + ICONS_ID;
  let catalogue: ReturnType<typeof readCatalogue>;
  const themesJson = () =>
    JSON.stringify({ version, core: catalogue.coreVersion, themes: catalogue.manifest });
  const themeCss = (id: string) => {
    const theme = catalogue.themes.find((candidate: { id: string }) => candidate.id === id);
    if (!theme) return undefined;
    return singleFile(theme, catalogue.components, {
      coreVersion: catalogue.coreVersion,
      version,
    }) as string;
  };

  return {
    name: 'site-catalogue',
    buildStart() {
      catalogue = readCatalogue();
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      if (id === LOADERS_ID) return RESOLVED_LOADERS_ID;
      if (id === ICONS_ID) return RESOLVED_ICONS_ID;
    },
    load(id) {
      // Every tag's own module, each behind an import of its own: a frame loads the ones its
      // markup names, as an app that imports per component would.
      if (id === RESOLVED_LOADERS_ID) {
        const lines = catalogue.components.map(
          ({ tag }) =>
            `  ${JSON.stringify(tag)}: () => import(${JSON.stringify(`@empty-tortilla/core/components/${tag}.js`)}),`,
        );
        return `export default {\n${lines.join('\n')}\n};`;
      }
      // The icons a frame can be asked for, out of the whole Lucide set (2,300 icons, most of
      // a megabyte): the ones a demo, the demo app or a component's own module names. Read
      // from the text, so an icon has to be written whole (`lucide:flame`) to be found.
      if (id === RESOLVED_ICONS_ID) {
        const set = JSON.parse(
          fs.readFileSync(
            path.join(repoRoot, 'node_modules/@iconify-json/lucide/icons.json'),
            'utf8',
          ),
        );
        const named = new Set<string>();
        const walk = (dir: string, files: RegExp, watch: boolean) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const file = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(file, files, watch);
            else if (files.test(entry.name)) {
              if (watch) this.addWatchFile(file);
              for (const [, name] of fs
                .readFileSync(file, 'utf8')
                .matchAll(/lucide:([a-z0-9-]+)/g)) {
                named.add(name);
              }
            }
          }
        };
        walk(demosDir, /\.html$/, true);
        walk(path.join(siteRoot, 'preview'), /\.html$/, true);
        walk(path.join(siteRoot, 'src/preview'), /\.ts$/, true);
        walk(
          path.join(repoRoot, 'node_modules/@empty-tortilla/core/dist/components'),
          /\.js$/,
          false,
        );
        const icons: Record<string, unknown> = {};
        const aliases: Record<string, unknown> = {};
        for (const name of [...named].sort()) {
          const alias = set.aliases?.[name];
          if (alias) {
            aliases[name] = alias;
            icons[alias.parent] = set.icons[alias.parent];
          } else if (set.icons[name]) icons[name] = set.icons[name];
        }
        return `export default ${JSON.stringify({ prefix: set.prefix, icons, aliases, width: set.width, height: set.height })};`;
      }
      if (id !== RESOLVED_ID) return;
      const demos = catalogue.components
        .filter((component) => fs.existsSync(demoFile(component.name)))
        .map((component) => component.name);
      return [
        `export const groups = ${JSON.stringify(catalogue.index)};`,
        `export const themes = ${JSON.stringify(catalogue.manifest)};`,
        `export const coreVersion = ${JSON.stringify(catalogue.coreVersion)};`,
        `export const demos = ${JSON.stringify(demos)};`,
      ].join('\n');
    },
    generateBundle() {
      for (const theme of catalogue.themes) {
        const css = themeCss(theme.id)!;
        const { code } = transform({
          filename: `${theme.id}.css`,
          code: Buffer.from(css),
          minify: true,
          targets: CSS_TARGETS,
        });
        this.emitFile({ type: 'asset', fileName: `themes/${theme.id}.css`, source: code });
      }
      this.emitFile({ type: 'asset', fileName: 'themes.json', source: themesJson() });
      for (const [name, entry] of catalogue.data) {
        this.emitFile({
          type: 'asset',
          fileName: `components/data/${name}.json`,
          source: JSON.stringify(entry),
        });
        if (fs.existsSync(demoFile(name))) {
          this.emitFile({
            type: 'asset',
            fileName: `demos/${name}.html`,
            source: fs.readFileSync(demoFile(name)),
          });
        }
      }
    },
    configureServer(server) {
      // The sources are outside the site's own folder: watch them, and reload on a change.
      const sources = [path.join(repoRoot, 'src'), demosDir];
      const themesDir = path.join(repoRoot, 'src/themes');
      server.watcher.add(sources);
      server.watcher.on('all', (event, file) => {
        if (!sources.some((dir) => file.startsWith(dir + path.sep))) return;
        // A file caught half-written (a theme.json that is still empty) must not stop the
        // server: the catalogue stays as it was until the file can be read.
        try {
          catalogue = readCatalogue();
        } catch (error) {
          server.config.logger.warn(
            `The themes could not be read yet: ${(error as Error).message}`,
          );
          return;
        }
        for (const id of [RESOLVED_ID, RESOLVED_ICONS_ID]) {
          const module = server.moduleGraph.getModuleById(id);
          if (module) server.moduleGraph.invalidateModule(module);
        }
        // A stylesheet of one theme concerns the frames that wear that theme, and they take
        // it in place (src/preview/runtime.ts): a frame in another theme, and whatever is
        // open in it, is left alone. Everything else (a shared stylesheet, a demo, a theme
        // added, removed or described anew in its theme.json) reloads every page.
        const [id, ...rest] = path.relative(themesDir, file).split(path.sep);
        const stylesheet = id !== '..' && rest.length === 1 && rest[0].endsWith('.css');
        if (stylesheet && event === 'change') {
          server.ws.send({ type: 'custom', event: 'et:theme-changed', data: { theme: id } });
        } else {
          server.ws.send({ type: 'full-reload' });
        }
      });
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0]);
        if (!url.startsWith(base)) return next();
        const rest = url.slice(base.length);
        const send = (type: string, body: string | Buffer) => {
          res.setHeader('Content-Type', type);
          res.setHeader('Cache-Control', 'no-store');
          res.end(body);
        };
        let match: RegExpMatchArray | null;
        if ((match = rest.match(/^themes\/([a-z0-9-]+)\.css$/))) {
          const css = themeCss(match[1]);
          return css === undefined ? next() : send('text/css; charset=utf-8', css);
        }
        if (rest === 'themes.json') return send('application/json', themesJson());
        if ((match = rest.match(/^components\/data\/([a-z0-9-]+)\.json$/))) {
          const entry = catalogue.data.get(match[1]);
          return entry ? send('application/json', JSON.stringify(entry)) : next();
        }
        if ((match = rest.match(/^demos\/([a-z0-9-]+)\.html$/))) {
          const file = demoFile(match[1]);
          if (!fs.existsSync(file)) {
            res.statusCode = 404;
            return send('text/plain; charset=utf-8', 'No demo.');
          }
          return send('text/html; charset=utf-8', fs.readFileSync(file));
        }
        next();
      });
    },
  };
}

/**
 * The pages share their <head>, header and footer: `<!-- @include header main=content -->` in
 * a page is replaced with site/partials/header.html. In a partial, `{{root}}` is the way from
 * the page to the site root (`./` or `../`), `{{name}}` an argument of the include, and the
 * header link whose `data-nav` names the page is marked as the current one.
 */
function partialsPlugin(): Plugin {
  const partials = path.join(siteRoot, 'partials');
  return {
    name: 'site-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const depth = context.path.split('/').filter(Boolean).length - 1;
        const rootPath = depth > 0 ? '../'.repeat(depth) : './';
        const page = depth > 0 ? context.path.split('/').filter(Boolean)[0] : 'home';
        const included = html.replace(
          /<!-- @include (\w+)((?: \w+=[\w-]+)*) -->/g,
          (_whole, name, rest) => {
            const args = Object.fromEntries(
              String(rest)
                .trim()
                .split(' ')
                .filter(Boolean)
                .map((pair) => pair.split('=')),
            );
            return fs
              .readFileSync(path.join(partials, `${name}.html`), 'utf8')
              .replaceAll('{{root}}', rootPath)
              .replace(/\{\{(\w+)\}\}/g, (_match, key) => args[key] ?? '')
              .replace(`data-nav="${page}"`, `data-nav="${page}" aria-current="page"`)
              .trimEnd();
          },
        );
        return fillCounts(included);
      },
    },
    configureServer(server) {
      server.watcher.add(partials);
      server.watcher.on('change', (file) => {
        if (file.startsWith(partials + path.sep)) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/**
 * The guides: docs/guides/*.md, the files a reader of the repository opens, rendered for the
 * site's guides page. docs/guides/guides.json lists them in groups, in order.
 */
function guidesPlugin(): Plugin {
  const VIRTUAL_ID = 'virtual:guides';
  const RESOLVED_ID = '\0' + VIRTUAL_ID;
  const dir = path.join(repoRoot, 'docs/guides');
  return {
    name: 'site-guides',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const listed = JSON.parse(fs.readFileSync(path.join(dir, 'guides.json'), 'utf8')) as {
        group: string;
        guides: string[];
      }[];
      const groups = listed.map(({ group, guides }) => ({
        group,
        guides: guides.map((guide) => {
          const file = path.join(dir, `${guide}.md`);
          this.addWatchFile(file);
          return { id: guide, ...renderGuide(fs.readFileSync(file, 'utf8')) };
        }),
      }));
      return `export default ${JSON.stringify(groups)};`;
    },
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on('all', (_event, file) => {
        if (!file.startsWith(dir + path.sep)) return;
        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/**
 * The theme a reader sees before they have chosen one: in the header's picker, in the landing
 * page's hero, and in a frame under preview/ opened with no theme in its address. It is said
 * here and nowhere else: `__DEFAULT_THEME__` in the scripts, `%DEFAULT_THEME%` in the HTML.
 */
const DEFAULT_THEME = 'purr';

/** Pages listed in the sitemap, relative to the site URL. */
const sitemapPages = ['', 'components/', 'demo/', 'guides/'];

/**
 * Fills `%SITE_URL%` in the HTML entry points and emits robots.txt and sitemap.xml, so the
 * absolute URLs follow wherever the site is deployed. A snapshot is an old copy of pages the
 * latest site has: it is kept out of search results, and its canonical URLs are the latest
 * pages'. The frames under preview/ are parts of pages, never results of their own.
 */
/**
 * How many themes there are, in a page's own words: `%THEMES%` is the figure, `%Themes%` the
 * word with a capital ("Sixty"), `%themes%` the word. Counted when the page is made, so a
 * headline never has to be corrected by hand when a theme is added.
 */
let themeCount = 0;
function fillCounts(html: string): string {
  if (!/%themes%/i.test(html)) return html;
  try {
    themeCount = listThemes().length;
  } catch {
    // A theme caught half-written: the count from the last time it could be read.
  }
  return html
    .replaceAll('%THEMES%', String(themeCount))
    .replaceAll('%Themes%', NumberWord(themeCount))
    .replaceAll('%themes%', numberWord(themeCount));
}

function seoPlugin(): Plugin {
  return {
    name: 'site-seo',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, context) => ({
        html: fillCounts(
          html.replaceAll('%SITE_URL%', siteUrl).replaceAll('%DEFAULT_THEME%', DEFAULT_THEME),
        ),
        tags:
          snapshot && !context.path.includes('/preview/')
            ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }]
            : [],
      }),
    },
    generateBundle() {
      if (snapshot) return;
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /preview/\n\nSitemap: ${siteUrl}sitemap.xml\n`,
      });
      const urls = sitemapPages.map((p) => `  <url><loc>${siteUrl}${p}</loc></url>`).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
    },
  };
}

export default defineConfig({
  root: siteRoot,
  base,
  // What src/versions.ts knows about this build (declared in src/env.d.ts).
  define: {
    __SITE_VERSION__: JSON.stringify(version),
    __SITE_ROOT__: JSON.stringify(rootBase),
    __DEFAULT_THEME__: JSON.stringify(DEFAULT_THEME),
  },
  plugins: [partialsPlugin(), cataloguePlugin(), guidesPlugin(), seoPlugin()],
  build: {
    outDir: path.join(siteRoot, 'dist'),
    emptyOutDir: true,
    // Below these the minifier rewrites `light-dark()` into variables switched by
    // `prefers-color-scheme`, which the Light and Dark settings could not reach.
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    rollupOptions: {
      input: Object.fromEntries(
        [
          ['main', 'index.html'],
          ['components', 'components/index.html'],
          ['demo', 'demo/index.html'],
          ['guides', 'guides/index.html'],
          ['preview-component', 'preview/component.html'],
          ['preview-app', 'preview/app.html'],
          ['preview-card', 'preview/card.html'],
        ]
          .filter(([, file]) => fs.existsSync(path.join(siteRoot, file)))
          .map(([name, file]) => [name, path.join(siteRoot, file)]),
      ),
    },
  },
  server: { port: 5190, strictPort: true, fs: { allow: [repoRoot] } },
  preview: { port: 5190, strictPort: true },
});
