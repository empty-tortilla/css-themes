// The stylesheets are linked in components/index.html.
import { groups, demos, coreVersion, type ElementEntry } from 'virtual:catalogue';
import { EXTERNAL_MARK, escapeHtml as escape, inlineCode as inline } from './chrome';
import { fillTable } from './page';
import {
  currentTheme,
  follow,
  frameUrl,
  onThemeChoice,
  neighbour,
  chooseTheme,
} from './theme-choice';
import { categoryIcon } from './categories';
import { highlight, snippet } from './code';

// The page is built from the library: catalogue, element page, tables, code.
import '@empty-tortilla/core/components/empty-tortilla-collapsible.js';
import '@empty-tortilla/core/components/empty-tortilla-accordion.js';
import '@empty-tortilla/core/components/empty-tortilla-accordion-item.js';
import '@empty-tortilla/core/components/empty-tortilla-text-field.js';
import '@empty-tortilla/core/components/empty-tortilla-badge.js';
import '@empty-tortilla/core/components/empty-tortilla-breadcrumb.js';
import '@empty-tortilla/core/components/empty-tortilla-breadcrumb-item.js';
import '@empty-tortilla/core/components/empty-tortilla-data-table-primitive.js';
import '@empty-tortilla/core/components/empty-tortilla-button.js';
import '@empty-tortilla/core/components/empty-tortilla-tabs.js';
import '@empty-tortilla/core/components/empty-tortilla-tab-panel.js';
import { afterCredit } from './credit';

type LinkEl = HTMLElement & { href?: string; current?: string };

interface ElementData {
  id: string;
  tag: string;
  docs: string;
  /** The components this one renders inside itself: its stylesheet brings theirs. */
  needs: string[];
  parts: { name: string; docs: string }[];
}

const base = import.meta.env.BASE_URL;
const PACKAGE = '@empty-tortilla/css-themes';
const withDemo = new Set(demos);

// ── Every element in catalogue order: primaries with their sub-elements right after.
const elements: ElementEntry[] = groups.flatMap((g) =>
  g.components.flatMap((c) => [c, ...c.children]),
);
const byTag = new Map(elements.map((e) => [e.tag, e]));

// The address names an element as empty-tortilla.com's own showcase does (`?c=<tag>`), so a
// link there becomes a link here by changing the host.
function currentTag(): string {
  const wanted = new URLSearchParams(location.search).get('c');
  return wanted && byTag.has(wanted) ? wanted : elements[0].tag;
}
/** The address of an element's page; the theme in the address, if any, is kept. */
function pageUrl(tag: string): string {
  const query = new URLSearchParams(location.search);
  query.set('c', tag);
  return `?${query}`;
}

// ── Sidebar: one accordion section per category, one open at a time (the current
// component's to start with), so the catalogue fits on screen. A category's trigger is not a
// heading: the catalogue comes before the element's <h1>, and headings ahead of it would
// break the outline.
type AccordionItem = HTMLElement & { open: boolean };
const nav = document.getElementById('catalogue-nav')!;
const sections = document.createElement('empty-tortilla-accordion');
sections.className = 'catalogue-groups';
const sectionOf = new Map<string, AccordionItem>();
const categoryItems: { item: AccordionItem; category: string }[] = [];
for (const group of groups) {
  const item = document.createElement('empty-tortilla-accordion-item') as AccordionItem;
  item.setAttribute('value', group.category);
  const trigger = document.createElement('span');
  trigger.slot = 'trigger';
  trigger.className = 'group';
  const count = document.createElement('span');
  count.className = 'group-count';
  count.textContent = String(group.components.length);
  trigger.append(categoryIcon(group.category), group.category, count);
  const chevron = document.createElement('span');
  chevron.slot = 'trigger-icon';
  chevron.className = 'group-chevron';
  chevron.setAttribute('aria-hidden', 'true');
  const content = document.createElement('div');
  content.slot = 'content';
  const list = document.createElement('ul');
  list.setAttribute('aria-label', `${group.category} components`);
  for (const comp of group.components) {
    list.append(navItem(comp));
    sectionOf.set(comp.tag, item);
    for (const child of comp.children) {
      list.append(navItem(child, true));
      sectionOf.set(child.tag, item);
    }
  }
  content.append(list);
  item.append(trigger, chevron, content);
  sections.append(item);
  categoryItems.push({ item, category: group.category });
}
nav.append(sections);

/** Opens the current element's category; with `only`, closes every other one. */
function openCurrentCategory(only: boolean) {
  const current = sectionOf.get(currentTag());
  for (const { item } of categoryItems) {
    if (item === current) item.open = true;
    else if (only) item.open = false;
  }
}
function navItem(entry: ElementEntry, isChild = false): HTMLLIElement {
  const item = document.createElement('li');
  if (isChild) item.className = 'child';
  const link = document.createElement('empty-tortilla-link');
  link.setAttribute('href', pageUrl(entry.tag));
  link.setAttribute('label', entry.name);
  link.dataset.tag = entry.tag;
  link.dataset.search = `${entry.name} ${entry.tag}`.toLowerCase();
  item.append(link);
  return item;
}

const filter = document.getElementById('filter') as HTMLElement & { value?: string };
const filterStatus = document.getElementById('filter-status') as HTMLElement & { label?: string };
function applyFilter() {
  const q = (filter.value ?? '').trim().toLowerCase();
  let hits = 0;
  for (const item of nav.querySelectorAll<HTMLLIElement>('li')) {
    const hit = !q || (item.firstElementChild as HTMLElement).dataset.search!.includes(q);
    item.hidden = !hit;
    if (hit) hits += 1;
  }
  // Filtering opens every category with a match and hides the rest; clearing the filter goes
  // back to the current element's category alone.
  sections.toggleAttribute('multiple', !!q);
  for (const { item } of categoryItems) {
    const any = !!item.querySelector('li:not([hidden])');
    item.hidden = !any;
    if (q) item.open = any;
  }
  if (!q) openCurrentCategory(true);
  // Said as well as shown: the list shrinking is silent to a screen reader, and an empty
  // list looks like a broken one.
  filterStatus.label = !q
    ? ''
    : hits === 0
      ? 'No components match.'
      : `${hits} ${hits === 1 ? 'component' : 'components'}`;
  filterStatus.classList.toggle('is-empty', !q);
}
filter.addEventListener('emptyTortillaTextFieldInput', (event) => {
  filter.value = (event as CustomEvent<string>).detail;
  applyFilter();
});

// The catalogue is a sidebar on wide screens and a collapsed disclosure on narrow ones.
const catalogue = document.getElementById('catalogue') as HTMLElement & { open: boolean };
const wide = matchMedia('(min-width: 900px)');
const syncCatalogue = () => {
  catalogue.open = wide.matches;
};
syncCatalogue();
wide.addEventListener('change', syncCatalogue);

/** Brings the current component into view inside the catalogue, and only there. */
function revealCurrent() {
  const link = nav.querySelector<HTMLElement>('a[aria-current="page"]');
  if (!link || !catalogue.open) return;
  const linkBox = link.getBoundingClientRect();
  const box = nav.getBoundingClientRect();
  if (linkBox.top >= box.top && linkBox.bottom <= box.bottom) return;
  nav.scrollTop += linkBox.top - box.top - nav.clientHeight / 2;
}
for (const name of ['emptyTortillaCollapsibleOpen', 'emptyTortillaCollapsibleClose'])
  catalogue.addEventListener(name, () => requestAnimationFrame(revealCurrent));

// ── What the page loads for an element.
async function loadElement(id: string): Promise<ElementData> {
  const r = await fetch(`${base}components/data/${id}.json`);
  if (!r.ok) throw new Error(`No data for ${id}`);
  return r.json();
}
const demoSources = new Map<string, Promise<string>>();
function loadDemo(id: string): Promise<string> {
  if (!withDemo.has(id)) return Promise.resolve('');
  let source = demoSources.get(id);
  if (!source) {
    source = fetch(`${base}demos/${id}.html`)
      .then((r) => (r.ok ? r.text() : ''))
      .catch(() => '');
    demoSources.set(id, source);
  }
  return source;
}

// ── Rendering.
const main = document.getElementById('element')!;

/** The first paragraph of the Stencil doc comment, minus the leading "`tag` —". */
function summary(docs: string): string {
  const first = (docs.split(/\n\s*\n/)[0] ?? '').replace(/^`[^`]+`\s*[—-]+\s*/, '');
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** The three ways to bring one component's stylesheet in, for the theme being viewed. */
function useSnippets(entry: ElementEntry, data: ElementData | null): string {
  const theme = currentTheme();
  const path = `${PACKAGE}/${theme.id}`;
  const needs = data?.needs ?? [];
  const brings = needs.length
    ? `<p class="use-note">It brings the stylesheets of what the element is built from: ${needs
        .map((name) => `<code>${escape(name)}</code>`)
        .join(', ')}.</p>`
    : '';
  return `
    <empty-tortilla-tabs default-value="css" outer-class="code-tabs use-tabs">
      <button slot="tabs" data-tab-id="css">In a stylesheet</button>
      <button slot="tabs" data-tab-id="js">In a script</button>
      <button slot="tabs" data-tab-id="all">The whole theme</button>
      <empty-tortilla-tab-panel tab-id="css">
        ${snippet('Your stylesheet', 'css', `@import '${path}/${entry.id}.css';`, `npm install ${PACKAGE}`)}
        <p class="use-note">One line in your app's own stylesheet for each element you use. ${needs.length ? '' : 'Nothing else is needed for this one.'}</p>
        ${brings}
      </empty-tortilla-tab-panel>
      <empty-tortilla-tab-panel tab-id="js">
        ${snippet('Your script', 'js', `import '@empty-tortilla/core/components/${entry.tag}.js';\nimport '${path}/${entry.id}.js';`, `npm install ${PACKAGE}`)}
        <p class="use-note">Beside the element's own import, where a bundler handles CSS. Each shared file is loaded once, however many elements import it.</p>
        ${brings}
      </empty-tortilla-tab-panel>
      <empty-tortilla-tab-panel tab-id="all">
        ${snippet('Your page', 'html', `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/${PACKAGE}@${__SITE_VERSION__}/${theme.id}.min.css" />`)}
        <p class="use-note">Every element in one file, with no build step. Or <code>@import '${PACKAGE}/${theme.id}.css'</code> from a stylesheet.</p>
      </empty-tortilla-tab-panel>
    </empty-tortilla-tabs>`;
}

/** Points the frame, the links and the snippets at the current theme. */
let refresh: (() => void) | undefined;
onThemeChoice(() => refresh?.());

// ── Tab into the demo frame and focus is in another document: nothing out here matches
// `:focus`. The page loses focus at that moment with the frame as its active element; the
// stage around the frame then wears the ring until focus comes back.
let tabbing = false;
addEventListener('keydown', (event) => {
  tabbing = event.key === 'Tab';
});
addEventListener('keyup', () => {
  tabbing = false;
});
addEventListener('blur', () => {
  const inFrame = tabbing && document.activeElement?.id === 'story-frame';
  document.getElementById('story-stage')?.classList.toggle('has-focus', inFrame);
  tabbing = false;
});
addEventListener('focus', () => {
  document.getElementById('story-stage')?.classList.remove('has-focus');
});

/**
 * Shows one element. `moveFocus` is for in-page navigation: the link that was activated may
 * be gone (the pager) or hidden (the closed catalogue), so focus goes to the new heading,
 * which also announces it, as a page load would.
 */
async function render(tag: string, moveFocus = false) {
  const entry = byTag.get(tag)!;
  const position = elements.indexOf(entry);
  const prev = elements[position - 1];
  const next = elements[position + 1];

  document.title = `${entry.name} · empty-tortilla CSS themes`;
  for (const link of nav.querySelectorAll<LinkEl>('empty-tortilla-link')) {
    link.current = link.dataset.tag === tag ? 'page' : undefined;
  }
  openCurrentCategory(true);
  requestAnimationFrame(revealCurrent);

  main.innerHTML = '<p class="loading">Loading…</p>';
  const [data, markup] = await Promise.all([
    loadElement(entry.id).catch(() => null),
    loadDemo(entry.id),
  ]);
  if (currentTag() !== tag) return; // navigated on while loading

  const apiUrl = `https://empty-tortilla.com/components/?c=${entry.tag}`;
  const partsId = 'api-parts';
  const partRows = (data?.parts ?? [])
    .map((p) => `<tr><td><code>${escape(p.name)}</code></td><td>${inline(p.docs)}</td></tr>`)
    .join('');

  main.innerHTML = `
    <header class="element-head">
      <empty-tortilla-breadcrumb class="crumb">
        <empty-tortilla-breadcrumb-item href="../#themes" label="Themes"></empty-tortilla-breadcrumb-item>
        <empty-tortilla-breadcrumb-item href="./" label="Components"></empty-tortilla-breadcrumb-item>
        <empty-tortilla-breadcrumb-item current label="${escape(entry.name)}"></empty-tortilla-breadcrumb-item>
      </empty-tortilla-breadcrumb>
      <h1 tabindex="-1">${escape(entry.name)}</h1>
      <p class="tag">
        <empty-tortilla-badge outer-class="tag-chip" label="&lt;${entry.tag}&gt;"></empty-tortilla-badge>
      </p>
      <p class="summary">${data ? inline(summary(data.docs)) : 'No description available.'}</p>
    </header>

    <section class="story" aria-labelledby="story-title">
      <div class="story-bar">
        <h2 id="story-title">Live demo</h2>
        <div class="theme-step" role="group" aria-label="Theme">
          <empty-tortilla-button id="theme-prev" outer-class="step" aria-label="Previous theme"><span slot="start-icon" class="step-icon" aria-hidden="true"><empty-tortilla-icon icon="lucide:chevron-left" size="16"></empty-tortilla-icon></span></empty-tortilla-button>
          <span id="theme-name" class="theme-name"></span>
          <empty-tortilla-button id="theme-next" outer-class="step" aria-label="Next theme"><span slot="start-icon" class="step-icon" aria-hidden="true"><empty-tortilla-icon icon="lucide:chevron-right" size="16"></empty-tortilla-icon></span></empty-tortilla-button>
        </div>
        <empty-tortilla-link id="open-frame" external outer-class="cta" href="#">
          Open alone${EXTERNAL_MARK}
        </empty-tortilla-link>
      </div>
      <div id="story-stage" class="story-stage">
        <iframe
          id="story-frame"
          class="story-frame"
          title="${escape(entry.name)} demo"
          data-autosize
        ></iframe>
      </div>
      <p class="story-note">
        <span id="theme-credit"></span>
        Nothing in the demo carries a class: the theme's stylesheet does all of it. Props, events
        and slots are on
        <empty-tortilla-link external href="${apiUrl}" label="empty-tortilla.com">${EXTERNAL_MARK}</empty-tortilla-link>
      </p>
    </section>

    <section class="api use" aria-labelledby="use-title">
      <h2 id="use-title">Use it</h2>
      <div id="use-snippets"></div>
    </section>

    ${
      markup
        ? `<section class="api" aria-labelledby="markup-title">
      <h2 id="markup-title">The demo's markup</h2>
      ${snippet(`${entry.id}.html`, 'html', markup.trim())}
    </section>`
        : ''
    }

    ${
      partRows
        ? `<section class="api" aria-labelledby="${partsId}-title">
      <h2 id="${partsId}-title">
        Parts
        <empty-tortilla-badge outer-class="category-count" label="${data!.parts.length}"></empty-tortilla-badge>
      </h2>
      <p class="use-note">What a stylesheet can select inside <code>[data-empty-tortilla-component-name='${entry.id}']</code>, as <code>[data-part='…']</code>.</p>
      <empty-tortilla-data-table-primitive data-api-table="${partsId}" label="Parts"></empty-tortilla-data-table-primitive>
    </section>`
        : ''
    }

    <nav class="pager" aria-label="Neighbouring components">
      ${prev ? `<empty-tortilla-link class="pager-prev" href="${pageUrl(prev.tag)}" rel="prev"><span>Previous</span>${escape(prev.name)}</empty-tortilla-link>` : '<span></span>'}
      ${next ? `<empty-tortilla-link class="pager-next" href="${pageUrl(next.tag)}" rel="next"><span>Next</span>${escape(next.name)}</empty-tortilla-link>` : ''}
    </nav>
  `;

  const partsTable = main.querySelector<HTMLElement>('[data-api-table]');
  if (partsTable) {
    fillTable(
      partsTable,
      `<thead slot="header"><tr><th scope="col">data-part</th><th scope="col">Description</th></tr></thead><tbody>${partRows}</tbody>`,
    );
  }

  const frame = main.querySelector<HTMLIFrameElement>('#story-frame')!;
  const open = main.querySelector<LinkEl>('#open-frame')!;
  const name = main.querySelector<HTMLElement>('#theme-name')!;
  const credit = main.querySelector<HTMLElement>('#theme-credit')!;
  const snippets = main.querySelector<HTMLElement>('#use-snippets')!;
  refresh = () => {
    const theme = currentTheme();
    name.textContent = theme.name;
    credit.textContent = theme.inspiredBy
      ? `${theme.name}: after ${afterCredit(theme.inspiredBy)}. `
      : '';
    open.href = frameUrl('component.html', { c: entry.id });
    snippets.innerHTML = useSnippets(entry, data);
    highlight(snippets);
  };
  refresh();
  highlight(main);
  // The frame follows the theme and the scheme by itself from here (see theme-choice.ts).
  follow(frame, 'component.html', () => ({ c: entry.id }));
  main.querySelector('#theme-prev')!.addEventListener('emptyTortillaButtonClick', () => {
    chooseTheme(neighbour(-1).id);
  });
  main.querySelector('#theme-next')!.addEventListener('emptyTortillaButtonClick', () => {
    chooseTheme(neighbour(1).id);
  });

  if (moveFocus) main.querySelector('h1')?.focus({ preventScroll: true });
}

// ── On a wide screen the element scrolls in its own pane, whose scrollbar's room is kept
// (scrollbar-gutter). Its width lets the stylesheet hang that room past the column, so the
// cards line up with the header.
const measureScrollbar = () => {
  const style = getComputedStyle(main);
  const width =
    main.offsetWidth -
    main.clientWidth -
    parseFloat(style.borderLeftWidth) -
    parseFloat(style.borderRightWidth);
  document.documentElement.style.setProperty('--pane-scrollbar', `${Math.max(width, 0)}px`);
};
new ResizeObserver(measureScrollbar).observe(main);

// ── In-page navigation keeps the sidebar and filter state.
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href*="c=empty-tortilla-"]');
  if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  // The address keeps the theme it has now, whatever the link was written with.
  const tag = new URL(link.href).searchParams.get('c') ?? '';
  history.pushState(null, '', pageUrl(tag));
  if (wide.matches) main.scrollTo({ top: 0 });
  else {
    catalogue.open = false;
    main.scrollIntoView({ block: 'start' });
  }
  render(currentTag(), true);
});
addEventListener('popstate', () => render(currentTag(), true));

// The footer says which library version these themes are written for.
document.querySelector('.foot span')?.append(` For @empty-tortilla/core ${coreVersion}`);

render(currentTag());
