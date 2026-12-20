// The Markdown the guides are written in (docs/guides/*.md), turned into the HTML the site
// shows. Not all of Markdown: what the guides use, which is what GitHub and npm also render
// the same way.
//
//   # Title, ## Section, ### Sub-section
//   paragraphs, **bold**, *italic*, `code`, [links](url)
//   - lists and 1. numbered lists (one level; a line indented under an item continues it)
//   ```lang file-name        a block of code; the word after the language is its caption
//   > a note
//   | tables | with | a header row |
//
// A link to another guide (`./vite.md`) becomes that guide's page (`?g=vite`).

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Inline Markdown. Code spans are taken out first, so nothing inside them is read as markup. */
function inline(text) {
  const codes = [];
  let out = text.replace(/`([^`]+)`/g, (_whole, code) => {
    codes.push(`<code>${escape(code)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  out = escape(out)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_whole, label, href) => {
      const guide = /^\.\/([a-z0-9-]+)\.md(#[\w-]+)?$/.exec(href);
      if (guide)
        return `<a href="?g=${guide[1]}${guide[2] ?? ''}" data-guide="${guide[1]}">${label}</a>`;
      const external = /^https?:\/\//.test(href);
      return `<a href="${href}"${external ? ' rel="noopener"' : ''}>${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return out.replace(/\u0000(\d+)\u0000/g, (_whole, index) => codes[Number(index)]);
}

/**
 * A guide: its title (the first `# ` line), its sections (for a page's own contents), and its
 * HTML. A block of code becomes `<pre data-lang data-file>` with its text escaped and nothing
 * else: the page dresses it (site/src/guides.ts).
 */
export function renderGuide(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  const sections = [];
  let title = '';
  let i = 0;

  const isBlockStart = (line) =>
    /^(#{1,3} |```|> |\| |[-*] |\d+\. )/.test(line) || line.trim() === '';

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') {
      i += 1;
    } else if (line.startsWith('```')) {
      const [lang = '', ...rest] = line.slice(3).trim().split(/\s+/);
      const body = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
      i += 1;
      html.push(
        `<pre data-lang="${escape(lang)}" data-file="${escape(rest.join(' '))}">${escape(body.join('\n'))}</pre>`,
      );
    } else if (/^#{1,3} /.test(line)) {
      const level = line.indexOf(' ');
      const text = line.slice(level + 1).trim();
      if (level === 1) {
        title ||= text.replace(/`/g, '');
        html.push(`<h1>${inline(text)}</h1>`);
      } else {
        const id = slug(text);
        if (level === 2) sections.push({ id, title: text.replace(/`/g, '') });
        html.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      }
      i += 1;
    } else if (line.startsWith('> ')) {
      const body = [];
      while (i < lines.length && lines[i].startsWith('>'))
        body.push(lines[i++].replace(/^> ?/, ''));
      html.push(`<div class="guide-note"><p>${inline(body.join(' '))}</p></div>`);
    } else if (line.startsWith('| ')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        rows.push(
          lines[i++]
            .replace(/^\||\|$/g, '')
            .split(/(?<!\\)\|/)
            .map((cell) => cell.trim().replace(/\\\|/g, '|')),
        );
      }
      const [head, , ...body] = rows;
      html.push(
        `<table><thead><tr>${head.map((cell) => `<th scope="col">${inline(cell)}</th>`).join('')}</tr></thead><tbody>${body
          .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`,
      );
    } else if (/^([-*] |\d+\. )/.test(line)) {
      const ordered = /^\d/.test(line);
      const items = [];
      while (i < lines.length && (/^([-*] |\d+\. )/.test(lines[i]) || /^ {2,}\S/.test(lines[i]))) {
        if (/^ {2,}\S/.test(lines[i])) items[items.length - 1] += ` ${lines[i].trim()}`;
        else items.push(lines[i].replace(/^([-*] |\d+\. )/, ''));
        i += 1;
      }
      const tag = ordered ? 'ol' : 'ul';
      html.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`);
    } else {
      const body = [];
      while (i < lines.length && !isBlockStart(lines[i])) body.push(lines[i++].trim());
      html.push(`<p>${inline(body.join(' '))}</p>`);
    }
  }
  return { title, sections, html: html.join('\n') };
}
