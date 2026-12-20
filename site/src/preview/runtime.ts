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
let stylesheet = document.getElementById('et-theme') as HTMLLinkElement;
const wanted = `${base}themes/${theme.id}.css`;
if (new URL(stylesheet.href).pathname !== wanted) stylesheet.href = wanted;
const themeLoaded = new Promise<void>((resolve) => {
  if (stylesheet.sheet) return resolve();
  stylesheet.addEventListener('load', () => resolve());
  stylesheet.addEventListener('error', () => resolve());
});

// A theme names its fonts and never loads them: that is the page's business. Here the page
// is this frame. While one theme takes over from another the fonts of both are linked: the
// one still on the page keeps its faces until it goes.
function loadFonts(...wearing: Theme[]) {
  const hrefs = new Set(wearing.flatMap(({ fonts }) => fonts));
  for (const link of document.head.querySelectorAll('link[data-theme-font]')) {
    if (!hrefs.delete(link.getAttribute('href') ?? '')) link.remove();
  }
  for (const href of hrefs) {
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = href;
    font.dataset.themeFont = '';
    document.head.append(font);
  }
}
loadFonts(theme);
root.dataset.etTheme = theme.id;

// Another stylesheet (another theme, or this one saved again) is fetched beside the one on
// the page and takes its place only once it is in. Giving the one <link> another href drops
// its rules at once: the page would stand bare until the new file arrived.
let worn = theme; // The theme whose stylesheet is on the page; `theme` may still be on its way.
let arriving: HTMLLinkElement | undefined;
const restyled = new Set<() => void>();

/** Runs `listener` each time another stylesheet has taken the theme's place. */
export function onRestyle(listener: () => void) {
  restyled.add(listener);
}

/** Whether a <link>'s stylesheet is in and styling the page. (Where the sheet is there from
    the moment it is asked for, its rules cannot be read until it is whole.) */
function styling(link: HTMLLinkElement) {
  try {
    return Boolean(link.sheet?.cssRules);
  } catch {
    return false;
  }
}

function wear(next: Theme, href = `${base}themes/${next.id}.css`) {
  // One asked for before this and not in yet is no longer wanted.
  arriving?.remove();
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  arriving = link;
  theme = next;
  loadFonts(worn, next);
  const take = () => {
    if (arriving !== link) return;
    arriving = undefined;
    stylesheet.remove();
    link.id = stylesheet.id;
    stylesheet = link;
    worn = next;
    root.dataset.etTheme = next.id;
    loadFonts(next);
    for (const listener of restyled) listener();
  };
  link.addEventListener('load', take);
  // It styles the page from the moment it is in, and `load` says so a task later: a frame
  // drawn in between would wear both themes. So it is looked for before each frame too.
  const watch = () => {
    if (arriving !== link) return;
    if (styling(link)) take();
    else requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
  // It could not be fetched: the page keeps the theme it has.
  link.addEventListener('error', () => {
    if (arriving !== link) return;
    arriving = undefined;
    link.remove();
    theme = worn;
    loadFonts(worn);
  });
  stylesheet.after(link);
}

// While developing: a stylesheet of this frame's theme was saved, and the frame takes the
// theme again in place, so a dialog that was open to be looked at is still open. (The dev
// server says which theme changed: a frame in another theme does nothing.)
if (import.meta.hot) {
  import.meta.hot.on('et:theme-changed', (changed: { theme: string }) => {
    if (changed.theme === theme.id) wear(theme, `${base}themes/${theme.id}.css?t=${Date.now()}`);
  });
}

// The page that holds this frame can change the theme and the scheme without loading the
// frame again: the stylesheet is swapped in place, and whatever is open stays open.
addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.data?.type !== 'et-preview-set') return;
  const next = themes.find(({ id }) => id === event.data.theme);
  if (next && next !== theme) wear(next);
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
