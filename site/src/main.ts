// The stylesheets are linked in index.html.
import { groups, themes, coreVersion, type Theme } from 'virtual:catalogue';
import './chrome';
import { onThemeChange, themeSetting } from './page';
import {
  chooseTheme,
  currentTheme,
  follow,
  frameUrl,
  neighbour,
  onThemeChoice,
} from './theme-choice';
import { highlight, snippet } from './code';

import '@empty-tortilla/core/components/empty-tortilla-card.js';
import '@empty-tortilla/core/components/empty-tortilla-badge.js';
import '@empty-tortilla/core/components/empty-tortilla-tabs.js';
import '@empty-tortilla/core/components/empty-tortilla-tab-panel.js';
import '@empty-tortilla/core/components/empty-tortilla-text-field.js';
import '@empty-tortilla/core/components/empty-tortilla-button.js';
import { afterCredit } from './credit';

const base = import.meta.env.BASE_URL;
const PACKAGE = '@empty-tortilla/css-themes';

// ── The numbers in the hero are counted, not written.
const elementCount = groups.reduce(
  (sum, group) => sum + group.components.reduce((n, c) => n + 1 + c.children.length, 0),
  0,
);
const themeFact = document.getElementById('fact-themes')!;
themeFact.textContent = String(themes.length);
if (themes.length === 1) themeFact.nextSibling!.textContent = ' theme';
document.getElementById('fact-components')!.textContent = String(elementCount);
document.querySelector('.foot span')?.append(` For @empty-tortilla/core ${coreVersion}`);

// ── The hero: the theme chosen in the header, live. The demo app is drawn at a desktop's
// width (a tablet's where the picture is small) and scaled to the room it has, so the whole
// screen is seen and every theme at the same zoom. It is a picture to look at: the frame takes
// no pointer and no Tab stop, and the picture as a whole is a link to the demo site.
const heroPreview = document.getElementById('hero-preview') as HTMLAnchorElement;
const heroFrame = document.getElementById('hero-frame') as HTMLIFrameElement;
const heroName = document.getElementById('hero-theme-name')!;
const heroCount = document.getElementById('hero-theme-count')!;
const heroAbout = document.getElementById('hero-theme-about')!;

function describeHero() {
  const theme = currentTheme();
  heroName.textContent = theme.name;
  heroCount.textContent = `${themes.indexOf(theme) + 1} of ${themes.length}`;
  heroAbout.textContent = [
    theme.summary,
    theme.inspiredBy ? `After ${afterCredit(theme.inspiredBy)}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  heroPreview.setAttribute('aria-label', `Open the demo site in ${theme.name}`);
  heroPreview.href = `${base}demo/?theme=${theme.id}`;
  // The theme's own page colours, under the frame until it has drawn.
  heroPreview.style.setProperty('--spec-light', theme.swatches.light.bg);
  heroPreview.style.setProperty('--spec-dark', theme.swatches.dark.bg);
}
describeHero();
onThemeChoice(describeHero);

new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (!width) return;
  const drawn = width < 460 ? 880 : 1120;
  heroPreview.style.setProperty('--drawn', String(drawn));
  heroPreview.style.setProperty('--scale', String(width / drawn));
}).observe(heroPreview);

// The app is the heaviest thing on the page: it is asked for once the page itself has loaded.
const startHero = () => follow(heroFrame, 'app.html', () => ({}));
if (document.readyState === 'complete') startHero();
else addEventListener('load', startHero, { once: true });

document.getElementById('hero-prev')!.addEventListener('emptyTortillaButtonClick', () => {
  chooseTheme(neighbour(-1).id);
});
document.getElementById('hero-next')!.addEventListener('emptyTortillaButtonClick', () => {
  chooseTheme(neighbour(1).id);
});
// The arrow keys step through the themes while focus is on the stepper.
document.querySelector('.hero-theme .theme-step')!.addEventListener('keydown', (event) => {
  const key = (event as KeyboardEvent).key;
  if (key === 'ArrowLeft') chooseTheme(neighbour(-1).id);
  else if (key === 'ArrowRight') chooseTheme(neighbour(1).id);
});

// ── The gallery: one card per theme. Each wears a specimen, a small framed page drawn in
// that theme. A frame is loaded when its card comes near the window and not before, so the
// page opens with a handful of frames and not one for every theme.
const grid = document.getElementById('theme-grid')!;
const COLOURS = ['bg', 'surface', 'fg', 'muted', 'line', 'accent', 'danger', 'success'] as const;

interface Card {
  theme: Theme;
  item: HTMLLIElement;
  card: HTMLElement;
  frame: HTMLIFrameElement;
  search: string;
}
const cards: Card[] = themes.map((theme) => {
  const item = document.createElement('li');
  const card = document.createElement('empty-tortilla-card');
  card.className = 'theme-card';
  card.setAttribute('aria-labelledby', `theme-${theme.id}`);

  const specimen = document.createElement('div');
  specimen.slot = 'header';
  specimen.className = 'specimen';
  specimen.style.setProperty('--spec-light', theme.swatches.light.bg);
  specimen.style.setProperty('--spec-dark', theme.swatches.dark.bg);
  const frame = document.createElement('iframe');
  frame.title = `${theme.name} specimen`;
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  specimen.append(frame);

  const title = document.createElement('h3');
  title.id = `theme-${theme.id}`;
  title.textContent = theme.name;
  const group = document.createElement('small');
  group.textContent = theme.group;
  title.append(group);

  const summary = document.createElement('p');
  summary.className = 'theme-summary';
  summary.textContent = theme.summary;

  const swatches = document.createElement('div');
  swatches.className = 'swatches';
  swatches.setAttribute('aria-hidden', 'true');
  for (const scheme of ['light', 'dark'] as const) {
    for (const key of COLOURS) {
      const swatch = document.createElement('span');
      swatch.style.setProperty('--c', theme.swatches[scheme][key]);
      swatch.title = `${scheme} ${key}`;
      swatches.append(swatch);
    }
  }

  const credit = document.createElement('p');
  credit.className = 'theme-credit';
  credit.textContent = theme.inspiredBy ? `After ${afterCredit(theme.inspiredBy)}.` : '';

  const footer = document.createElement('div');
  footer.slot = 'footer';
  footer.className = 'theme-links';
  const components = document.createElement('empty-tortilla-link');
  components.setAttribute('href', `${base}components/?theme=${theme.id}`);
  components.setAttribute('label', 'Components');
  components.setAttribute('aria-label', `${theme.name}: every component`);
  const demo = document.createElement('empty-tortilla-link');
  demo.setAttribute('href', `${base}demo/?theme=${theme.id}`);
  demo.setAttribute('label', 'Demo site');
  demo.setAttribute('aria-label', `${theme.name}: the demo site`);
  const use = document.createElement('empty-tortilla-button');
  use.className = 'theme-use';
  use.setAttribute('outer-class', 'copy');
  use.setAttribute('label', 'Use');
  use.setAttribute('aria-label', `Show how to use ${theme.name}`);
  use.addEventListener('emptyTortillaButtonClick', () => {
    chooseTheme(theme.id);
    document.getElementById('use')?.scrollIntoView();
  });
  footer.append(components, demo, use);

  card.append(specimen, title, summary, swatches, credit, footer);
  item.append(card);
  grid.append(item);
  return {
    theme,
    item,
    card,
    frame,
    search: [theme.name, theme.id, theme.group, theme.inspiredBy, theme.summary, ...theme.tags]
      .join(' ')
      .toLowerCase(),
  };
});

const specimenUrl = (theme: Theme) => frameUrl('card.html', {}, theme);
const near = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const card = cards.find(({ item }) => item === entry.target);
      if (card && !card.frame.src) card.frame.src = specimenUrl(card.theme);
      near.unobserve(entry.target);
    }
  },
  { rootMargin: '600px 0px' },
);
for (const { item } of cards) near.observe(item);
// The scheme changed: the frames that are loaded are told, the rest will load in it.
onThemeChange(() => {
  for (const { frame, theme } of cards) {
    if (!frame.src) continue;
    frame.contentWindow?.postMessage(
      { type: 'et-preview-set', theme: theme.id, scheme: themeSetting() },
      location.origin,
    );
  }
});

function markCurrent() {
  for (const { card, theme } of cards)
    card.toggleAttribute('data-current', theme === currentTheme());
}

// ── Filtering: a kind of theme (the toggle group) and words (the search field).
const kinds = document.getElementById('gallery-groups') as HTMLElement & { value?: string };
const search = document.getElementById('gallery-search') as HTMLElement & { value?: string };
const count = document.getElementById('gallery-count')!;
const empty = document.getElementById('gallery-empty')!;
const kindNames = [...new Set(themes.map((theme) => theme.group))];
for (const [value, label] of [['all', 'All'], ...kindNames.map((name) => [name, name])]) {
  const item = document.createElement('empty-tortilla-toggle-group-item');
  item.setAttribute('value', value);
  item.textContent = label;
  kinds.append(item);
}
let kind = 'all';
let words = '';
function applyFilter() {
  let shown = 0;
  for (const { item, theme, search: text } of cards) {
    const hit = (kind === 'all' || theme.group === kind) && (!words || text.includes(words));
    item.hidden = !hit;
    if (hit) shown += 1;
  }
  empty.hidden = shown > 0;
  const all = `${cards.length} ${cards.length === 1 ? 'theme' : 'themes'}`;
  count.textContent = shown === cards.length ? all : `${shown} of ${all}`;
}
kinds.addEventListener('emptyTortillaToggleGroupChange', (event) => {
  const [next] = (event as CustomEvent<string[]>).detail;
  if (!next) {
    event.preventDefault();
    return;
  }
  kind = next;
  applyFilter();
});
search.addEventListener('emptyTortillaTextFieldInput', (event) => {
  words = (event as CustomEvent<string>).detail.trim().toLowerCase();
  applyFilter();
});
applyFilter();

// ── "Whole, or by the slice": the snippets name the theme chosen in the header.
function writeSnippets() {
  const { id, name, fonts } = currentTheme();
  const fontLinks = fonts.map((href) => `<link rel="stylesheet" href="${href}" />\n`).join('');
  const set = (target: string, html: string) => {
    document.getElementById(target)!.innerHTML = html;
  };
  set(
    'use-css',
    snippet(
      'app.css',
      'css',
      `/* ${name}: only what these three need. */\n@import '${PACKAGE}/${id}/button.css';\n@import '${PACKAGE}/${id}/select.css';\n@import '${PACKAGE}/${id}/dialog.css';`,
      `npm install ${PACKAGE}`,
    ),
  );
  set(
    'use-js',
    snippet(
      'main.js',
      'js',
      `import '@empty-tortilla/core/components/empty-tortilla-button.js';\nimport '${PACKAGE}/${id}/button.js';\n\nimport '@empty-tortilla/core/components/empty-tortilla-select.js';\nimport '${PACKAGE}/${id}/select.js';`,
      `npm install ${PACKAGE}`,
    ),
  );
  set(
    'use-whole',
    snippet(
      'app.css',
      'css',
      `/* ${name}: every component, one file. */\n@import '${PACKAGE}/${id}.css';`,
      `npm install ${PACKAGE}`,
    ),
  );
  set(
    'use-cdn',
    snippet(
      'index.html',
      'html',
      `${fontLinks}<link\n  rel="stylesheet"\n  href="https://cdn.jsdelivr.net/npm/${PACKAGE}@${__SITE_VERSION__}/${id}.min.css"\n/>`,
    ),
  );
  set(
    'how-tokens',
    snippet(
      'app.css',
      'css',
      `@import '${PACKAGE}/${id}.css';\n\n/* ${name}, with your accent and squarer corners. */\n:root {\n  --et-accent: light-dark(#7a3cff, #b79bff);\n  --et-radius: 2px;\n}\n\n/* Or only inside one region: <section class="checkout" data-et-scope>. */\n.checkout {\n  --et-accent: light-dark(#b3261e, #ff8a7a);\n}`,
    ),
  );
  highlight(document);
}
writeSnippets();
markCurrent();
onThemeChoice(() => {
  writeSnippets();
  markCurrent();
});
