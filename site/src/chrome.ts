// What the header and the footer of every page are built from, and what runs them: the
// Light/Dark setting, the version picker (src/page.ts) and the theme picker
// (src/theme-choice.ts).
import '@empty-tortilla/core/components/empty-tortilla-skip-nav.js';
import '@empty-tortilla/core/components/empty-tortilla-link.js';
import '@empty-tortilla/core/components/empty-tortilla-toggle-group.js';
import '@empty-tortilla/core/components/empty-tortilla-toggle-group-item.js';
import '@empty-tortilla/core/components/empty-tortilla-select.js';
import '@empty-tortilla/core/components/empty-tortilla-icon.js';
import './icons';
import './page';
import './theme-choice';

/** The mark an external link wears: the icon, and the words a screen reader says instead. */
export const EXTERNAL_MARK =
  '<span slot="end-icon" class="external-mark"><empty-tortilla-icon icon="lucide:external-link" size="14"></empty-tortilla-icon><span class="visually-hidden"> (opens in a new tab)</span></span>';

export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Inline markdown-lite: backticks become <code>, everything else is escaped. */
export const inlineCode = (text = '') =>
  escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n+/g, ' ');

// The page says when it has settled (its fonts are in and its elements have rendered), for
// the script that takes pictures of it: scripts/shot.mjs waits for `data-ready`.
Promise.all([document.fonts?.ready, new Promise((done) => addEventListener('load', done))]).then(
  () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        document.documentElement.dataset.ready = 'true';
      }),
    ),
);
