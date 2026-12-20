// Small highlighters for the code the site shows, written for that code only.
//
// highlightCss: the demo's stylesheet, shown next to the components it styles. It knows three
// places a piece of text can be: a prelude (selector or at-rule, before `{`), a declaration
// (`property: value`, inside a rule), or a comment. Every colour value gets a swatch beside
// it, so each `light-dark()` pair shows its light and its dark colour. The output is one
// `<span class="ln">` per line; no highlighted span crosses a line break, so a line never
// closes a span it did not open.
//
// highlightHtml: markup snippets. Tags, attribute names and values, and the three attributes
// of the styling contract marked in the colour of their card.
//
// highlightScript: the framework snippets — JavaScript and TypeScript with JSX, and the single-
// file components of Vue and Svelte. Markup is markup wherever it sits: a JSX element, a
// `<template>`, an Angular `template:` string.

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** `text` in a span of class `t-<kind>`, one span per line so none crosses a break. */
const wrap = (kind: string, text: string) =>
  text
    .split('\n')
    .map((part) => (part ? `<span class="t-${kind}">${escape(part)}</span>` : ''))
    .join('\n');

// A value: strings, colours, custom properties, function names, numbers with their unit.
const VALUE =
  /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(#[0-9a-fA-F]{3,8}\b)|(--[\w-]+)|([a-zA-Z][\w-]*)(?=\()|(-?(?:\d+\.?\d*|\.\d+)(?:[a-z%]+)?)|(!important)/g;

function value(text: string): string {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(VALUE)) {
    out += escape(text.slice(last, m.index));
    const [token, string, hex, custom, fn, number, important] = m;
    if (string) out += wrap('string', string);
    else if (hex)
      out += `<span class="swatch" style="--swatch: ${hex}"></span>${wrap('number', hex)}`;
    else if (custom) out += wrap('property', custom);
    else if (fn) out += wrap('func', fn);
    else if (number) out += wrap('number', number);
    else if (important) out += wrap('func', important);
    else out += escape(token);
    last = m.index + token.length;
  }
  return out + escape(text.slice(last));
}

// A selector: attribute selectors, pseudo-classes, classes, element names.
const SELECTOR = /(\[[^\]]*\])|(::?[\w-]+)|(\.[\w-]+)|([a-zA-Z][\w-]*)/g;

function selector(text: string): string {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(SELECTOR)) {
    out += escape(text.slice(last, m.index));
    const [token, attr, pseudo, cls, tag] = m;
    if (attr) {
      // [name='value']: the name like a property, the value like a string.
      const parts = /^\[([\w-]+)(?:([~|^$*]?=)(.*))?\]$/.exec(attr);
      out += parts
        ? `[${wrap('property', parts[1])}${parts[2] ? escape(parts[2]) + wrap('string', parts[3]) : ''}]`
        : escape(attr);
    } else if (pseudo) out += wrap('func', pseudo);
    else if (cls) out += wrap('selector', cls);
    else if (tag) out += wrap('tag', tag);
    last = m.index + token.length;
  }
  return out + escape(text.slice(last));
}

/** Before `{`: an at-rule (`@media …`, `@keyframes name`) or a selector list. */
function prelude(text: string): string {
  const at = /^(\s*)(@[\w-]+)([\s\S]*)$/.exec(text);
  if (!at) return selector(text);
  const [, space, name, rest] = at;
  return (
    escape(space) + wrap('func', name) + (name === '@keyframes' ? selector(rest) : value(rest))
  );
}

/** Inside a rule: `property: value`, split at the first colon. */
function declaration(text: string): string {
  const colon = text.indexOf(':');
  if (colon < 0) return escape(text);
  const head = text.slice(0, colon);
  const name = head.trimStart();
  const indent = head.slice(0, head.length - name.length);
  return escape(indent) + wrap('property', name) + ':' + value(text.slice(colon + 1));
}

// At-rules whose block holds rules rather than declarations.
const GROUPING = /^\s*@(media|supports|container|layer|keyframes|scope|document)\b/;

export function highlightCss(css: string): string {
  // Comments and strings are whole tokens, so a `;` or `{` inside them is never structure.
  const tokens =
    css.match(/\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[{};]|[^{};'"/]+|\//g) ?? [];
  const blocks: ('rules' | 'declarations')[] = [];
  let out = '';
  // Text since the last `{`, `}` or `;`, with any comments inside it, rendered once its end
  // says what it was.
  let pending: { comment: boolean; text: string }[] = [];

  const flush = (render: (text: string) => string) => {
    for (const piece of pending)
      out += piece.comment ? wrap('comment', piece.text) : render(piece.text);
    pending = [];
  };
  // Pieces that are not comments are joined, so a split string or selector stays whole.
  const push = (text: string, comment = false) => {
    const tail = pending.at(-1);
    if (!comment && tail && !tail.comment) tail.text += text;
    else pending.push({ comment, text });
  };
  const inDeclarations = () => blocks.at(-1) === 'declarations';

  for (const token of tokens) {
    if (token.startsWith('/*')) push(token, true);
    else if (token === '{') {
      const head = pending
        .filter((p) => !p.comment)
        .map((p) => p.text)
        .join('');
      flush(prelude);
      out += '<span class="t-punct">{</span>';
      blocks.push(GROUPING.test(head) ? 'rules' : 'declarations');
    } else if (token === ';') {
      flush(inDeclarations() ? declaration : prelude);
      out += '<span class="t-punct">;</span>';
    } else if (token === '}') {
      flush(inDeclarations() ? declaration : prelude);
      out += '<span class="t-punct">}</span>';
      blocks.pop();
    } else push(token);
  }
  flush((text) => escape(text));

  return out
    .split('\n')
    .map((line) => `<span class="ln">${line}</span>`)
    .join('\n');
}

// The styling contract, by attribute: each is marked in the colour of its card.
const CONTRACT: Record<string, string> = {
  'data-part': 'part',
  'data-state': 'state',
  'data-empty-tortilla-component-name': 'name',
};

const ATTRIBUTE = /(\s+)([\w:-]+)(?:(=)("[^"]*"|'[^']*'))?/g;

function tag(source: string): string {
  const m = /^(<\/?)([\w-]+)([\s\S]*?)(\/?>)$/.exec(source);
  if (!m) return escape(source);
  const [, open, name, attributes, close] = m;
  let out = wrap('punct', open) + wrap('tag', name);
  let last = 0;
  for (const a of attributes.matchAll(ATTRIBUTE)) {
    out += escape(attributes.slice(last, a.index));
    const [whole, space, attr, equals, val] = a;
    const body = wrap('property', attr) + (equals ? escape(equals) + wrap('string', val) : '');
    const mark = CONTRACT[attr];
    out += escape(space) + (mark ? `<mark class="m-${mark}">${body}</mark>` : body);
    last = a.index + whole.length;
  }
  return out + escape(attributes.slice(last)) + wrap('punct', close);
}

export function highlightHtml(html: string): string {
  return (html.match(/<[^>]*>|[^<]+/g) ?? [])
    .map((t) => (t.startsWith('<') ? tag(t) : escape(t)))
    .join('');
}

// ── Script: JS/TS, JSX and single-file components.

const KEYWORDS = new Set(
  'import from export default function return const let var class new await async type interface extends implements true false null undefined this'.split(
    ' ',
  ),
);

/** A markup tag starting at `src[i]` (`<Name …>`, `</Name>`), or -1 when `<` is not one. */
function markupEnd(src: string, i: number): number {
  if (!/^<\/?[A-Za-z]/.test(src.slice(i, i + 3))) return -1;
  let depth = 0;
  let quote = '';
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return j + 1;
  }
  return -1;
}

/** One opening or closing tag: name, attributes (`@x`, `:x`, `(x)`, `on:x`), values. */
function markupTag(tag: string): string {
  const m = /^(<\/?)([A-Za-z][\w.:-]*)([\s\S]*?)(\/?>)$/.exec(tag);
  if (!m) return escape(tag);
  const [, open, name, rest, close] = m;
  let out = wrap('punct', open) + wrap('tag', name);
  let i = 0;
  while (i < rest.length) {
    const ws = /^\s+/.exec(rest.slice(i));
    if (ws) {
      out += escape(ws[0]);
      i += ws[0].length;
      continue;
    }
    const attr = /^[@:]?[\w:.()[\]-]+/.exec(rest.slice(i));
    if (!attr) {
      out += escape(rest[i]);
      i++;
      continue;
    }
    out += wrap('property', attr[0]);
    i += attr[0].length;
    if (rest[i] !== '=') continue;
    out += escape('=');
    i++;
    const value = /^("[^"]*"|'[^']*')/.exec(rest.slice(i));
    if (value) {
      out += wrap('string', value[0]);
      i += value[0].length;
    } else if (rest[i] === '{') {
      // A JSX / Svelte expression: balanced braces, highlighted as script.
      let depth = 0;
      let j = i;
      for (; j < rest.length; j++) {
        if (rest[j] === '{') depth++;
        else if (rest[j] === '}' && --depth === 0) break;
      }
      out += wrap('punct', '{') + highlightScript(rest.slice(i + 1, j)) + wrap('punct', '}');
      i = j + 1;
    }
  }
  return out + wrap('punct', close);
}

/** Text inside a template literal: markup where there is markup, the rest as a string. */
function templateText(text: string): string {
  let out = '';
  let last = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '<') continue;
    const end = markupEnd(text, i);
    if (end < 0) continue;
    out += wrap('string', text.slice(last, i)) + markupTag(text.slice(i, end));
    last = i = end;
    i--;
  }
  return out + wrap('string', text.slice(last));
}

const SCRIPT_TOKEN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:[^`\\]|\\.)*`)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(@[A-Za-z]\w*)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\d+(?:\.\d+)?)/g;

/** Script with no markup in it. */
function scriptText(src: string): string {
  let out = '';
  let last = 0;
  for (const m of src.matchAll(SCRIPT_TOKEN)) {
    const [token, comment, template, string, decorator, call, word, number] = m;
    out += escape(src.slice(last, m.index));
    if (comment) out += wrap('comment', comment);
    else if (template)
      out += wrap('string', '`') + templateText(template.slice(1, -1)) + wrap('string', '`');
    else if (string) out += wrap('string', string);
    else if (decorator) out += wrap('func', decorator);
    else if (call) out += KEYWORDS.has(call) ? wrap('keyword', call) : wrap('func', call);
    else if (word)
      out += KEYWORDS.has(word)
        ? wrap('keyword', word)
        : /^[A-Z]/.test(word)
          ? wrap('tag', word)
          : escape(word);
    else if (number) out += wrap('number', number);
    else out += escape(token);
    last = m.index + token.length;
  }
  return out + escape(src.slice(last));
}

/**
 * JS/TS with JSX, or a Vue / Svelte single-file component. Markup is found by its shape (`<`
 * then a name, up to the `>` that closes it outside any `{…}`); everything between is script.
 */
export function highlightScript(src: string): string {
  let out = '';
  let last = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    // Skip strings and comments, so a `<` inside one is not taken for markup.
    if (c === '"' || c === "'" || c === '`') {
      const close = src.indexOf(c, i + 1);
      if (close > 0) i = close;
      continue;
    }
    if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) {
      const close = src[i + 1] === '/' ? src.indexOf('\n', i) : src.indexOf('*/', i) + 1;
      if (close > 0) i = close;
      continue;
    }
    if (c !== '<') continue;
    const end = markupEnd(src, i);
    if (end < 0) continue;
    out += scriptText(src.slice(last, i)) + markupTag(src.slice(i, end));
    last = end;
    i = end - 1;
  }
  return out + scriptText(src.slice(last));
}
