// Does a theme reach anything that is not the library's?
//
//   node scripts/audit-scope.mjs                 → every theme
//   node scripts/audit-scope.mjs brutal graphite → these themes
//
// A theme is added to pages that have a look of their own and other libraries on them. So
// every rule finds its elements by something of the library's, and nothing else:
//
//   - `data-empty-tortilla-component-name`, on what a component renders;
//   - an `empty-tortilla-…` tag;
//   - an attribute of the package's own (`data-et-…`) or a class of its own (`et-…`).
//
// A selector is anchored when the element it styles is one of these, or is inside one: the
// name, tag, attribute or class is on the element itself or on an ancestor of it, in every
// alternative of a `:where()` or an `:is()`. So `:where(.card, [data-et-page])` is not, and
// neither is an element that only comes after one of the library's (`+`, `~`) or only has
// one in it (`:has()`). The root is the one exception, twice: it may always be given `--et-*`
// properties (and the two a build that rewrites `light-dark()` keeps its answer in) and
// nothing else; and the root of a page that asked (`:root:has(> [data-et-page])`) is styled
// as that page is, which is how the window gets the theme's scrollbar.
//
// What a stylesheet names for the whole page is the package's too: `@keyframes`, containers,
// counters and anchors start with `et-` (`--et-` for a dashed name), and there is no
// `@font-face`, no `@property` and no other rule that registers a name.
//
// Custom properties are inherited by whatever a page puts inside a component, so they are
// named for the package as well: `--et-*` for the contract, `--_et-*` for what a stylesheet
// keeps to itself. (`--empty-tortilla-*` are the library's own.)
//
// Each theme is read as it is published, in one file, with its nesting written out.
import { transform } from 'lightningcss';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { listComponents, listThemes, readCore, singleFile } from './lib/themes.mjs';

const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
const themes = listThemes().filter((theme) => !wanted.length || wanted.includes(theme.id));
const core = readCore();
const components = listComponents(core.docs);

const OWN_TAG = /^empty-tortilla-[a-z0-9-]+$/;
/** A compound that can only match something of the library's or of the package's. */
function compoundAnchored(nodes) {
  return nodes.some((node) => {
    if (node.type === 'attribute') {
      return (
        node.attribute === 'data-empty-tortilla-component-name' ||
        node.attribute.startsWith('data-et-')
      );
    }
    if (node.type === 'tag') return OWN_TAG.test(node.value);
    if (node.type === 'class') return node.value.startsWith('et-');
    if (node.type === 'pseudo' && /^:(where|is)$/.test(node.value) && node.nodes?.length) {
      return node.nodes.every(anchored);
    }
    // The root of a page that asked: `:root:has(> [data-et-page])`, for the window's scrollbar.
    if (node.type === 'pseudo' && node.value === ':has' && node.nodes?.length) {
      return (
        nodes.some((other) => other.type === 'pseudo' && other.value === ':root') &&
        node.nodes.every((inner) => inner.nodes.some(asked))
      );
    }
    return false;
  });
}
/** An attribute of the package's own that a page adds to ask for something. */
const asked = (node) => node.type === 'attribute' && node.attribute.startsWith('data-et-');
/** Is the element a complex selector styles one of the library's, or inside one? */
function anchored(selector) {
  // Read from the element styled, leftwards. Across a space or `>` the next compound is an
  // ancestor of it; across `+` or `~` it is only something before it, until the next step up.
  const compounds = [{ nodes: [], around: true }];
  for (const node of [...selector.nodes].reverse()) {
    if (node.type === 'combinator') {
      compounds.push({ nodes: [], around: !/[+~]/.test(node.value) });
    } else {
      compounds.at(-1).nodes.push(node);
    }
  }
  return compounds.some(({ nodes, around }) => around && compoundAnchored(nodes));
}
const ROOT = /^(:where\()?\s*:root(\s*,\s*\[data-et-scope\])?\s*\)?$/;
/** The names a declaration gives to something the whole page can see. */
const NAMING =
  /^(container-name|anchor-name|anchor-scope|view-transition-name|counter-reset|counter-increment|counter-set|timeline-scope|scroll-timeline-name|view-timeline-name)$/;
/** The rules a theme is written with. Anything else names or registers something. */
const AT_RULES = new Set([
  'media',
  'supports',
  'container',
  'layer',
  'keyframes',
  'starting-style',
  'font-face',
  'property',
]);
const KEYWORDS = new Set([
  'none',
  'auto',
  'normal',
  'all',
  'initial',
  'inherit',
  'unset',
  'revert',
]);

let problems = 0;
let selectors = 0;
for (const theme of themes) {
  const found = new Map();
  const say = (problem) => found.set(problem, (found.get(problem) ?? 0) + 1);
  const css = singleFile(theme, components, { coreVersion: core.version, version: '0.0.0' });
  // Nesting written out, so every selector is whole. (The lowering names two properties of
  // its own for `light-dark()`: they are the tool's, not the theme's.)
  const flat = transform({
    filename: `${theme.id}.css`,
    code: Buffer.from(css),
    targets: { chrome: 100 << 16 },
  }).code.toString();
  const ast = postcss.parse(flat);

  ast.walkAtRules((at) => {
    const name = at.name.replace(/^-(webkit|moz)-/, '');
    if (name === 'keyframes' && !at.params.startsWith('et-')) {
      say(`@keyframes ${at.params}: a name for the whole page starts with et-`);
    }
    if (name === 'font-face') say('@font-face: a theme never loads a font');
    if (name === 'property') say(`@property ${at.params}: registered for the whole page`);
    if (name === 'layer' && at.params !== 'empty-tortilla') say(`@layer ${at.params}`);
    if (!AT_RULES.has(name)) say(`@${at.name} ${at.params}`.trim() + ': not a rule a theme writes');
  });
  ast.walkDecls(/^--/, (decl) => {
    if (/^--(et-|_et-|empty-tortilla-)/.test(decl.prop)) return;
    // The lowering this audit does itself, and the answer the tokens keep for it on the root.
    if (/^--lightningcss-(light|dark)$/.test(decl.prop)) return;
    say(`${decl.prop}: a custom property is named --et-… or, kept to one stylesheet, --_et-…`);
  });
  ast.walkDecls((decl) => {
    if (!NAMING.test(decl.prop)) return;
    for (const name of decl.value.split(/[\s,]+/)) {
      if (!name || KEYWORDS.has(name) || /^-?\d/.test(name)) continue;
      if (!/^(--)?et-/.test(name))
        say(`${decl.prop}: ${name}: a name for the whole page starts with et-`);
    }
  });
  ast.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    selectorParser((list) => {
      list.each((selector) => {
        selectors += 1;
        if (anchored(selector)) return;
        const text = String(selector).trim().replace(/\s+/g, ' ');
        if (ROOT.test(text)) {
          const other = rule.nodes.filter(
            (node) =>
              node.type === 'decl' &&
              !node.prop.startsWith('--et-') &&
              !node.prop.startsWith('--lightningcss-'),
          );
          for (const decl of other)
            say(`${text} sets ${decl.prop}: the root is given --et-* properties only`);
          return;
        }
        say(
          `${text.length > 110 ? `${text.slice(0, 110)}…` : text}: reaches elements that are not the library's`,
        );
      });
    }).processSync(rule.selector);
  });

  if (found.size) {
    console.log(theme.id);
    for (const [problem, count] of found) {
      console.log(`  ${problem}${count > 1 ? ` (${count} times)` : ''}`);
      problems += 1;
    }
  }
}
console.log(
  `${themes.length} themes, ${selectors} selectors read: ${problems} reach past the library's own elements or names.`,
);
if (problems) process.exitCode = 1;
