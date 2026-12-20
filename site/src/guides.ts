// The guides page: docs/guides/*.md (rendered at build time, see vite.config.ts), one at a
// time, with the theme chosen in the header written into every snippet.
import groups, { type Guide } from 'virtual:guides';
import { coreVersion } from 'virtual:catalogue';
import { escapeHtml } from './chrome';
import { currentTheme, onThemeChoice } from './theme-choice';
import { highlight, snippet, type Language } from './code';

const guides = groups.flatMap((group) => group.guides);
const byId = new Map(guides.map((guide) => [guide.id, guide]));
const nav = document.getElementById('guides-nav')!;
const article = document.getElementById('guide')!;

const current = (): Guide =>
  byId.get(new URLSearchParams(location.search).get('g') ?? '') ?? guides[0];
/** A guide's address; the theme in the address, if any, is kept. */
function guideUrl(id: string, hash = ''): string {
  const query = new URLSearchParams(location.search);
  query.set('g', id);
  return `?${query}${hash}`;
}

// ── The list of guides.
for (const { group, guides: list } of groups) {
  const heading = document.createElement('h2');
  heading.textContent = group;
  const items = document.createElement('ul');
  for (const guide of list) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = guideUrl(guide.id);
    link.dataset.guide = guide.id;
    link.textContent = guide.title;
    item.append(link);
    items.append(item);
  }
  nav.append(heading, items);
}

const LANGUAGES: Record<string, Language> = {
  html: 'html',
  vue: 'html',
  svelte: 'html',
  astro: 'html',
  css: 'css',
  scss: 'css',
  js: 'js',
  ts: 'js',
  jsx: 'js',
  tsx: 'js',
  json: 'js',
  sh: 'sh',
  bash: 'sh',
  text: 'sh',
  '': 'sh',
};

/**
 * The guides are written with the house theme. In code, its id is replaced with the chosen
 * theme's: after a slash or a space, never inside `empty-tortilla`.
 */
const withTheme = (code: string, id: string) =>
  id === 'tortilla' ? code : code.replace(/(?<![-\w])tortilla(?![-\w])/g, id);

function show(moveFocus = false) {
  const guide = current();
  const theme = currentTheme();
  document.title = `${guide.title} · Guides · empty-tortilla CSS themes`;
  for (const link of nav.querySelectorAll<HTMLAnchorElement>('a')) {
    if (link.dataset.guide === guide.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.href = guideUrl(link.dataset.guide!);
  }

  const template = document.createElement('template');
  template.innerHTML = guide.html;
  // Each block of code becomes a captioned snippet with a copy button.
  for (const pre of template.content.querySelectorAll<HTMLElement>('pre[data-lang]')) {
    const lang = pre.dataset.lang ?? '';
    const file =
      pre.dataset.file ||
      { sh: 'Terminal', bash: 'Terminal' }[lang] ||
      lang.toUpperCase() ||
      'Text';
    const holder = document.createElement('div');
    holder.innerHTML = snippet(
      file,
      LANGUAGES[lang] ?? 'sh',
      withTheme(pre.textContent ?? '', theme.id),
    );
    pre.replaceWith(holder.firstElementChild!);
  }
  for (const link of template.content.querySelectorAll<HTMLAnchorElement>('a[data-guide]')) {
    link.href = guideUrl(link.dataset.guide!, new URL(link.href, location.href).hash);
  }

  // Which theme the snippets are for, and the fonts it names: a theme never loads a font.
  const about = document.createElement('div');
  about.className = 'guide-note';
  const fonts = theme.fonts.length
    ? `<p>${escapeHtml(theme.fontNote || 'It names fonts it does not load.')} Load them with this, in the page's <code>&lt;head&gt;</code>, or serve them yourself; without them the theme falls back to system fonts.</p>${snippet('index.html', 'html', theme.fonts.map((href) => `<link rel="stylesheet" href="${href}" />`).join('\n'))}`
    : '<p>It uses system fonts: there is nothing to load.</p>';
  about.innerHTML = `<p>The snippets on this page are written for <strong>${escapeHtml(theme.name)}</strong> (<code>${theme.id}</code>), the theme chosen in the header. Pick another there and they follow.</p>${fonts}`;
  const first = template.content.querySelector('h1');
  if (first) first.after(about);
  else template.content.prepend(about);

  article.replaceChildren(template.content);
  highlight(article);
  if (moveFocus) {
    article.querySelector('h1')?.setAttribute('tabindex', '-1');
    article.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

// ── Moving between guides keeps the page.
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-guide]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  history.pushState(null, '', link.href);
  show(true);
});
addEventListener('popstate', () => show(true));
onThemeChoice(() => show());

document.querySelector('.foot span')?.append(` For @empty-tortilla/core ${coreVersion}`);
show();
