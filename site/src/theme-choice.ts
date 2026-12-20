// The theme being looked at: one choice for the whole site, made with the picker in the
// header. It is kept in the address (`?theme=<id>`, so a link shows what its sender saw) and
// in storage (so the next page opens on it too).
//
// Nothing on these pages wears the theme: the site has its own look, and a theme would
// restyle the very components the site is built from. Themes are shown in frames
// (site/preview/*), each a page of its own, and this module says which theme and which
// colour scheme a frame is to show.
import { themes, type Theme } from 'virtual:catalogue';
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import { onThemeChange, themeSetting } from './page';

const STORAGE_KEY = 'empty-tortilla-css-theme';
const base = import.meta.env.BASE_URL;
const byId = new Map(themes.map((theme) => [theme.id, theme]));

function fromAddress(): Theme | undefined {
  return byId.get(new URLSearchParams(location.search).get('theme') ?? '');
}
function stored(): Theme | undefined {
  try {
    return byId.get(localStorage.getItem(STORAGE_KEY) ?? '');
  } catch {
    return undefined;
  }
}

// Asked for in the address, chosen before, or the site's default (site/vite.config.ts).
let current: Theme = fromAddress() ?? stored() ?? byId.get(__DEFAULT_THEME__) ?? themes[0];
const listeners = new Set<(theme: Theme) => void>();

export const allThemes = themes;
export const currentTheme = (): Theme => current;

/** Runs `listener` whenever another theme is chosen. */
export function onThemeChoice(listener: (theme: Theme) => void) {
  listeners.add(listener);
}

/** The theme `step` places after the current one, around the ends. */
export function neighbour(step: number): Theme {
  const index = themes.indexOf(current);
  return themes[(index + step + themes.length) % themes.length];
}

// ── The picker: an empty-tortilla-select in the header, the themes in their groups.
const picker = document.getElementById('css-theme') as (HTMLElement & { value?: string }) | null;
function fillPicker() {
  if (!picker) return;
  const groups = new Map<string, Theme[]>();
  for (const theme of themes) {
    const list = groups.get(theme.group) ?? [];
    list.push(theme);
    groups.set(theme.group, list);
  }
  for (const [label, list] of groups) {
    const group = document.createElement('optgroup');
    group.label = label || 'Themes';
    for (const theme of list) {
      const option = document.createElement('option');
      option.value = theme.id;
      option.textContent = theme.name;
      option.selected = theme.id === current.id;
      group.append(option);
    }
    picker.append(group);
  }
  picker.value = current.id;
}

/** Chooses a theme. The address keeps it, without a new history entry: Back leaves the page. */
export function chooseTheme(id: string) {
  const next = byId.get(id);
  if (!next || next === current) return;
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next.id);
  } catch {
    // Not persisted: the choice still holds for this page.
  }
  const url = new URL(location.href);
  url.searchParams.set('theme', next.id);
  history.replaceState(history.state, '', url);
  if (picker) picker.value = next.id;
  for (const listener of listeners) listener(next);
}

picker?.addEventListener('emptyTortillaSelectChange', (event) => {
  chooseTheme((event as CustomEvent<string>).detail);
});
fillPicker();
// A theme named in the address is the reader's choice from here on.
if (fromAddress()) {
  try {
    localStorage.setItem(STORAGE_KEY, current.id);
  } catch {
    // Not persisted.
  }
}
// Another tab chose a theme: follow it only where the address does not name one.
addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY || fromAddress()) return;
  const next = stored();
  if (next) chooseTheme(next.id);
});

// ── Frames.

/** The address of a frame under preview/, in the current theme and colour scheme. */
export function frameUrl(
  page: string,
  params: Record<string, string> = {},
  theme = current,
): string {
  const query = new URLSearchParams({ ...params, theme: theme.id, scheme: themeSetting() });
  return `${base}preview/${page}?${query}`;
}

/** A theme's whole stylesheet, as the site serves it. */
export const stylesheetUrl = (theme = current) => `${base}themes/${theme.id}.css`;

/**
 * Keeps a frame on the current theme and colour scheme. The first time it is given an
 * address; after that the frame is told (it swaps its stylesheet in place), so what the
 * reader had open or typed in it stays as it was.
 */
export function follow(
  frame: HTMLIFrameElement,
  page: string,
  params: () => Record<string, string>,
) {
  let shown = '';
  const show = () => {
    const key = JSON.stringify(params());
    if (key !== shown || !frame.contentWindow || !frame.dataset.live) {
      shown = key;
      delete frame.dataset.live;
      frame.src = frameUrl(page, params());
      return;
    }
    frame.contentWindow.postMessage(
      { type: 'et-preview-set', theme: current.id, scheme: themeSetting() },
      location.origin,
    );
  };
  addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
    if (event.data?.type === 'et-preview-ready') frame.dataset.live = 'true';
    if (event.data?.type === 'et-preview-size' && frame.dataset.autosize !== undefined) {
      frame.style.blockSize = `${Math.max(Number(event.data.height) || 0, 120)}px`;
    }
  });
  onThemeChoice(show);
  onThemeChange(show);
  show();
  return show;
}
