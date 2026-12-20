// What every page shares: the Light/Dark setting and the version picker in the header, the
// header's height, and filling a table shell with rows.

// The version picker (and a snapshot's notice) is its own module; it only has to be loaded.
import './versions';

// ── Theme: System, Light or Dark. The setting pins `color-scheme` on the root, which is
// all the stylesheets read (every colour is a `light-dark()` pair); `data-theme` says which
// of the two is showing. The inline script in each page's <head> does the same before
// first paint, from the same key, so this module only has to keep up with changes.
export type ThemeSetting = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'empty-tortilla-theme';
const root = document.documentElement;
const systemDark = matchMedia('(prefers-color-scheme: dark)');
// The Theme setting is an empty-tortilla-toggle-group (single): a radio group, so one option
// is always chosen, and pressing the chosen one again changes nothing.
const control = document.getElementById('theme') as (HTMLElement & { value?: string }) | null;
const listeners = new Set<() => void>();

const isSetting = (value: unknown): value is ThemeSetting =>
  value === 'system' || value === 'light' || value === 'dark';

// Without `light-dark()` the stylesheets only have the light page, and the control is hidden.
const themable = CSS.supports('color', 'light-dark(#000, #fff)');

/** The stored choice. Storage can throw (blocked cookies, a sandboxed frame): System then. */
function stored(): ThemeSetting {
  if (!themable) return 'light';
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isSetting(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

let setting = stored();

function apply() {
  const dark = setting === 'dark' || (setting === 'system' && systemDark.matches);
  root.style.colorScheme = setting === 'system' ? 'light dark' : setting;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.themeSetting = setting;
  if (control) control.value = setting;
}

function change(next: ThemeSetting) {
  if (next === setting) return;
  setting = next;
  apply();
  for (const listener of listeners) listener();
}

control?.addEventListener('emptyTortillaToggleGroupChange', (event) => {
  const [next] = (event as CustomEvent<string[]>).detail;
  if (!isSetting(next)) {
    // Not a setting (a single group never sends an empty selection): the choice stays.
    event.preventDefault();
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Not persisted: the choice still holds for this page.
  }
  change(next);
});
// System keeps following the operating system while the page is open.
systemDark.addEventListener('change', apply);
// The other page, open in another tab, changed the setting.
addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) change(stored());
});
// Back/forward can restore this page as it was before the other one changed the setting.
addEventListener('pageshow', (event) => {
  if (event.persisted) change(stored());
});
apply();

export const themeSetting = (): ThemeSetting => setting;

/** Runs `listener` whenever the setting changes, from this page or another tab. */
export function onThemeChange(listener: () => void) {
  listeners.add(listener);
}

// ── The header is one row while the wordmark, the links and the Theme setting all fit on it.
// When they do not, the links move to a second row and the Theme setting stays on the first,
// beside the wordmark — never the Theme setting wrapping on its own. Decided from the items'
// own widths, so it follows the text (fonts, translations) rather than a fixed screen width.
const top = document.querySelector<HTMLElement>('.top');
const topNav = top?.querySelector<HTMLElement>('nav');
if (top && topNav) {
  const fitHeader = () => {
    const style = getComputedStyle(top);
    const room =
      top.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd);
    const gap = parseFloat(style.columnGap) || 0;
    const links = [...topNav.children] as HTMLElement[];
    const linkGap = parseFloat(getComputedStyle(topNav).columnGap) || 0;
    const navWidth =
      links.reduce((sum, link) => sum + link.getBoundingClientRect().width, 0) +
      linkGap * Math.max(links.length - 1, 0);
    const others = ([...top.children] as HTMLElement[])
      .filter((child) => child !== topNav)
      .reduce((sum, child) => sum + child.getBoundingClientRect().width, 0);
    const items = top.children.length;
    top.toggleAttribute('data-stacked', others + navWidth + gap * (items - 1) > room + 0.5);
  };
  new ResizeObserver(fitHeader).observe(top);
  for (const link of topNav.children) new ResizeObserver(fitHeader).observe(link);
  document.fonts?.ready.then(fitHeader);
  fitHeader();
}

// ── The header and the footer are sticky. Their heights, which change when they wrap, are
// `--header-height` and `--footer-height` on the root: anchors and focused elements stop
// between them (scroll-padding), and the showcase's sidebar fits between them.
for (const [selector, property] of [
  ['.top', '--header-height'],
  ['.foot', '--footer-height'],
] as const) {
  const bar = document.querySelector<HTMLElement>(selector);
  if (!bar) continue;
  new ResizeObserver(() => {
    root.style.setProperty(property, `${bar.offsetHeight}px`);
  }).observe(bar);
}

// ── Table rows are only parsed inside a table or a <template>: written inside a custom
// element's tag they lose their <tr>/<td>. So a table shell is filled from a template's
// content (or a string parsed in one), moved into the light DOM where the primitive slots it.
export function fillTable(table: HTMLElement, rows: DocumentFragment | string) {
  let fragment = rows;
  if (typeof fragment === 'string') {
    const template = document.createElement('template');
    template.innerHTML = fragment;
    fragment = template.content;
  }
  table.append(fragment.cloneNode(true));
}
