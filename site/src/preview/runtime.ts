// What every frame under preview/ does: put one theme on the page, pin the colour scheme, load
// the theme's fonts, and load each component the first time its tag appears.
//
// A frame is a page of its own on purpose. A theme styles every empty-tortilla component on
// the page it is linked from, and the site around the frame is built from those components
// too: in a frame the theme has a document to itself, as it would in an app.
//
//   ?theme=<id>            the theme (the first one when missing or unknown)
//   ?scheme=light|dark     pins `color-scheme`; anything else follows the operating system
import { themes, type Theme } from 'virtual:catalogue';
import loaders from 'virtual:component-loaders';
import { registerIcons } from '@empty-tortilla/core/icons';

const base = import.meta.env.BASE_URL;
const params = new URLSearchParams(location.search);
const root = document.documentElement;

export let theme: Theme =
  themes.find(({ id }) => id === params.get('theme')) ??
  themes.find(({ id }) => id === __DEFAULT_THEME__) ??
  themes[0];
export const scheme =
  params.get('scheme') === 'light' || params.get('scheme') === 'dark'
    ? (params.get('scheme') as 'light' | 'dark')
    : 'system';

// ── The theme: one stylesheet, the whole theme, as a page would link it. The inline script
// in the frame's <head> wrote the <link> while the page was being parsed, so the first paint
// already has it; an id it could not have known was wrong is put right here.
const stylesheet = document.getElementById('et-theme') as HTMLLinkElement;
const wanted = `${base}themes/${theme.id}.css`;
if (new URL(stylesheet.href).pathname !== wanted) stylesheet.href = wanted;
const themeLoaded = new Promise<void>((resolve) => {
  if (stylesheet.sheet) return resolve();
  stylesheet.addEventListener('load', () => resolve());
  stylesheet.addEventListener('error', () => resolve());
});

// While developing: a stylesheet of this frame's theme was saved, and the frame takes the
// theme again in place, so a dialog that was open to be looked at is still open. (The dev
// server says which theme changed: a frame in another theme does nothing.)
if (import.meta.hot) {
  import.meta.hot.on('et:theme-changed', (changed: { theme: string }) => {
    if (changed.theme === theme.id)
      stylesheet.href = `${base}themes/${theme.id}.css?t=${Date.now()}`;
  });
}

// A theme names its fonts and never loads them: that is the page's business. Here the page
// is this frame.
function loadFonts() {
  for (const stale of document.head.querySelectorAll('link[data-theme-font]')) stale.remove();
  for (const href of theme.fonts) {
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = href;
    font.dataset.themeFont = '';
    document.head.append(font);
  }
}
loadFonts();
root.dataset.etTheme = theme.id;

// The page that holds this frame can change the theme and the scheme without loading the
// frame again: the stylesheet is swapped in place, and whatever is open stays open.
addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.data?.type !== 'et-preview-set') return;
  const next = themes.find(({ id }) => id === event.data.theme);
  if (next && next !== theme) {
    theme = next;
    stylesheet.href = `${base}themes/${theme.id}.css`;
    root.dataset.etTheme = theme.id;
    loadFonts();
  }
  const wanted = event.data.scheme;
  root.style.colorScheme = wanted === 'light' || wanted === 'dark' ? wanted : '';
});

// ── Components: each tag's module is imported when the tag first shows up, whether it was
// in the markup or a script added it later.
const requested = new Set<string>();
const pending = new Set<Promise<unknown>>();
function request(element: Element) {
  const tag = element.localName;
  if (!tag.startsWith('empty-tortilla-') || requested.has(tag)) return;
  requested.add(tag);
  const load = loaders[tag]?.();
  if (!load) return;
  pending.add(load);
  void load.finally(() => pending.delete(load));
}
export function upgrade(scope: ParentNode = document) {
  if (scope instanceof Element) request(scope);
  for (const element of scope.querySelectorAll('*')) request(element);
}
new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) if (node instanceof Element) upgrade(node);
  }
}).observe(root, { childList: true, subtree: true });
upgrade();

// ── Icons: every Lucide icon (ISC) that a demo or the demo app names, and no other: the
// build reads the names out of their text (vite.config.ts), as an app registers the handful
// it draws.
const icons = import('virtual:preview-icons').then((set) => {
  registerIcons(set.default as Parameters<typeof registerIcons>[0]);
});

/**
 * Resolves when the frame has settled: the theme and its fonts are in, every component on
 * the page has rendered. A screenshot waits for it, and so does the size the frame reports.
 */
export async function settled(): Promise<void> {
  await Promise.all([themeLoaded, icons.catch(() => undefined)]);
  // Components render other components: wait until no import is in flight and no tag is
  // still to render, a few frames in a row.
  let quiet = 0;
  const started = performance.now();
  while (quiet < 3 && performance.now() - started < 8000) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const waiting =
      pending.size > 0 ||
      [...document.querySelectorAll('*')].some(
        (element) =>
          element.localName.startsWith('empty-tortilla-') &&
          !element.classList.contains('hydrated'),
      );
    quiet = waiting ? 0 : quiet + 1;
  }
  await document.fonts?.ready;
}

/** Tells the page that holds this frame how tall its content is, now and whenever it changes. */
export function reportSize() {
  if (parent === window) return;
  const send = () => {
    parent.postMessage(
      { type: 'et-preview-size', height: Math.ceil(root.getBoundingClientRect().height) },
      location.origin,
    );
  };
  new ResizeObserver(send).observe(root);
  send();
}

/** Marks the frame as ready: for the script that takes screenshots, and for the page around it. */
export function markReady() {
  root.dataset.ready = 'true';
  if (parent !== window) parent.postMessage({ type: 'et-preview-ready' }, location.origin);
}
