// Code on the pages: an empty-tortilla-code-block in a captioned figure, highlighted from its
// own text, with a copy button that copies that text.
import '@empty-tortilla/core/components/empty-tortilla-code-block.js';
import '@empty-tortilla/core/components/empty-tortilla-copy-button.js';
import { highlightCss, highlightHtml, highlightScript } from './highlight';
import { escapeHtml } from './chrome';

export type Language = 'html' | 'js' | 'css' | 'sh';

/**
 * A snippet's markup. `file` is what the caption calls it (a file name, or what it is);
 * `note` an aside at the caption's other end (the command that installs what it needs).
 */
export function snippet(file: string, language: Language, code: string, note = ''): string {
  return `<figure class="snippet">
    <figcaption>
      <span class="snippet-file">${escapeHtml(file)}</span>
      ${note ? `<code class="snippet-install">${escapeHtml(note)}</code>` : ''}
    </figcaption>
    <empty-tortilla-code-block language="${language}" label="${escapeHtml(file)}"><span data-lang="${language}">${escapeHtml(code)}</span><empty-tortilla-copy-button slot="actions" data-copy-from="previous" label="Copy" copied-label="Copied" aria-label="Copy ${escapeHtml(file)}" outer-class="copy"></empty-tortilla-copy-button></empty-tortilla-code-block>
  </figure>`;
}

/**
 * Highlights every `[data-lang]` block under `scope` from its text and gives its copy button
 * that text.
 */
export function highlight(scope: ParentNode = document) {
  for (const block of scope.querySelectorAll<HTMLElement>('[data-lang]:not([data-highlighted])')) {
    const text = block.textContent ?? '';
    const copy = block.parentElement?.querySelector<HTMLElement & { value: string }>(
      '[data-copy-from="previous"]',
    );
    if (copy) copy.value = text;
    const lang = block.dataset.lang;
    block.innerHTML =
      lang === 'html'
        ? highlightHtml(text)
        : lang === 'css'
          ? highlightCss(text)
          : lang === 'sh'
            ? text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
            : highlightScript(text);
    block.dataset.highlighted = '';
  }
}
