#!/usr/bin/env node
// Prints the imports for a set of components, each shared file once.
//
//   npx @empty-tortilla/css-themes <theme> <component…> [--layer <name>] [--as css|scss|js]
//   npx @empty-tortilla/css-themes tortilla button select dialog --layer components
//   npx @empty-tortilla/css-themes --list            the themes
//   npx @empty-tortilla/css-themes --list <theme>    the components
//
// `<theme>/<component>.css` already imports what a component needs. Most tools load a file
// that two of those entries share once; a few write it out each time it is imported (Tailwind
// CSS, and webpack's css-loader for `@import` in a stylesheet). For those, paste what this
// prints instead: the same files, in the same order, each named once.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const NAME = '@empty-tortilla/css-themes';
const read = (file) => JSON.parse(readFileSync(path.join(here, file), 'utf8'));
const themes = read('themes.json').themes;
const components = read('components.json');

const args = process.argv.slice(2);
const names = [];
const options = { as: 'css', layer: '' };
let list = false;
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--list') list = true;
  else if (arg === '--layer' || arg === '--as') options[arg.slice(2)] = args[(i += 1)] ?? '';
  else if (arg === '--help' || arg === '-h') names.length = 0;
  else if (arg.startsWith('--')) fail(`Unknown option: ${arg}`);
  else names.push(arg);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const [themeId, ...wanted] = names;
if (list && !themeId) {
  for (const theme of themes) console.log(`${theme.id.padEnd(16)} ${theme.name}: ${theme.summary}`);
  process.exit(0);
}
if (!themeId) {
  console.log(
    `Usage: npx ${NAME} <theme> <component…> [--layer <name>] [--as css|scss|js]\n       npx ${NAME} --list [<theme>]`,
  );
  process.exit(0);
}
if (!themes.some((theme) => theme.id === themeId)) {
  fail(`No theme named "${themeId}". \`npx ${NAME} --list\` shows them.`);
}
if (list) {
  for (const component of components) console.log(component.name);
  process.exit(0);
}
if (wanted.length === 0) fail('Name the components: their tags without "empty-tortilla-".');
if (!['css', 'scss', 'js'].includes(options.as)) fail('--as is css, scss or js.');
if (options.layer && options.as !== 'css') fail('--layer goes with --as css.');

const byName = new Map(components.map((component) => [component.name, component]));
const order = new Map(components.map((component, index) => [component.name, index]));
const needed = new Set();
for (const asked of wanted) {
  const name = asked.replace(/^empty-tortilla-/, '');
  const component = byName.get(name);
  if (!component)
    fail(`No component named "${asked}". \`npx ${NAME} --list ${themeId}\` shows them.`);
  for (const dependency of component.needs) needed.add(dependency);
  needed.add(name);
}

// The files an entry lists: the properties, then each component's structure and, where the
// theme has any, its own rules for it. Dependencies first, as in the package's own entries.
const files = ['base/_tokens.css', `${themeId}/_theme.css`];
for (const name of [...needed].sort((a, b) => order.get(a) - order.get(b))) {
  if (existsSync(path.join(here, 'base', `${name}.css`))) files.push(`base/${name}.css`);
  if (existsSync(path.join(here, themeId, `_${name}.css`))) files.push(`${themeId}/_${name}.css`);
}

const layer = options.layer ? ` layer(${options.layer})` : '';
for (const file of files) {
  if (options.as === 'js') console.log(`import '${NAME}/${file}';`);
  else if (options.as === 'scss') console.log(`@use '${NAME}/${file}' as *;`);
  else console.log(`@import '${NAME}/${file}'${layer};`);
}
