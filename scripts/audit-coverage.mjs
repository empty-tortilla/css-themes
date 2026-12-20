// Is every element of the library styled, and shown?
//
//   node scripts/audit-coverage.mjs            → fails on a component with no stylesheet in
//                                                src/base or no demo in site/demos
//   node scripts/audit-coverage.mjs --parts    → also lists the documented `data-part`s a
//                                                component's stylesheet never names
//
// The list of components and of their parts is the library's own (`docs.json` of
// @empty-tortilla/core), so a component added there shows up here as missing.
//
// A part that is never named is not an error: plenty of parts are wrappers that need no rule,
// and some are styled through the component they belong to. The list is for reading, when a
// component looks unfinished.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { baseComponent, listComponents, readCore, root } from './lib/themes.mjs';

const withParts = process.argv.includes('--parts');
const core = readCore();
const components = listComponents(core.docs);
const docs = new Map(core.docs.components.map((component) => [component.tag, component]));

const noStylesheet = [];
const noDemo = [];
const unnamed = [];
let parts = 0;
let named = 0;

for (const component of components) {
  const css = baseComponent(component.name);
  if (!css) noStylesheet.push(component.name);
  const demo = path.join(root, 'site/demos', `${component.name}.html`);
  if (!existsSync(demo)) noDemo.push(component.name);
  else {
    const html = readFileSync(demo, 'utf8');
    // A demo that never writes the tag shows something else.
    if (!html.includes(`<${component.tag}`)) {
      noDemo.push(`${component.name} (its demo never uses <${component.tag}>)`);
    }
    // The theme is all a demo wears: no class props, no inline styles on components.
    const dressed = html.match(/<empty-tortilla-[a-z-]+[^>]*\s(?:[a-z-]+-class|style)=/);
    if (dressed)
      noDemo.push(
        `${component.name} (its demo styles a component by hand: ${dressed[0].slice(0, 60)}…)`,
      );
  }
  if (!css) continue;
  // Parts the component documents; a stylesheet names one as [data-part='x'] (or ~=, ^=, $=).
  const own = docs.get(component.tag)?.parts ?? [];
  const missing = [];
  for (const { name } of own) {
    parts += 1;
    const pattern = new RegExp(
      `\\[data-part[~^$*]?=['"]?[^'"\\]]*${name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}`,
    );
    if (pattern.test(css)) named += 1;
    else missing.push(name);
  }
  if (missing.length) unnamed.push({ name: component.name, missing, total: own.length });
}

const styled = components.length - noStylesheet.length;
console.log(`${styled} of ${components.length} components have a stylesheet in src/base.`);
console.log(
  `${components.length - noDemo.length} of ${components.length} have a demo in site/demos.`,
);
console.log(`${named} of ${parts} documented parts are named by a stylesheet.`);

if (withParts && unnamed.length) {
  console.log('\nParts no rule names (wrappers need none; read the rest):');
  for (const { name, missing, total } of unnamed) {
    console.log(`  ${name} (${missing.length}/${total}): ${missing.join(', ')}`);
  }
}
if (noStylesheet.length) console.error(`\nNo stylesheet: ${noStylesheet.join(', ')}`);
if (noDemo.length) console.error(`\nNo demo: ${noDemo.join(', ')}`);
if (noStylesheet.length || noDemo.length) process.exitCode = 1;
