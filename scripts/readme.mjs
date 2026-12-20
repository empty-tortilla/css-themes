// Writes the table of themes into README.md, between its two markers, from each theme's
// theme.json: the README never lists a theme that is not there, or misses one that is.
//
//   node scripts/readme.mjs            → rewrites README.md
//   node scripts/readme.mjs --check    → fails if README.md is not what it would write
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as prettier from 'prettier';
import { listThemes, root } from './lib/themes.mjs';

const GROUPS = ['House', 'Design systems', 'Desktops', 'Palettes', 'Movements'];
const SITE = 'https://css-themes.empty-tortilla.com/';
const START = '<!-- themes:start -->';
const END = '<!-- themes:end -->';

const file = path.join(root, 'README.md');
const before = readFileSync(file, 'utf8');
const from = before.indexOf(START);
const to = before.indexOf(END);
if (from < 0 || to < from) {
  console.error(`README.md has lost its markers: ${START} … ${END}`);
  process.exit(1);
}

const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const themes = listThemes();
const lines = [`${themes.length} themes. Each links to its page in the showcase.`, ''];
for (const group of GROUPS) {
  const members = themes.filter((theme) => theme.group === group);
  if (members.length === 0) continue;
  lines.push(
    `### ${group}`,
    '',
    '| Theme | Import | After | Looks like |',
    '| --- | --- | --- | --- |',
  );
  for (const theme of members) {
    lines.push(
      `| [${cell(theme.name)}](${SITE}components/?theme=${theme.id}) | \`${theme.id}\` | ${cell(theme.inspiredBy)} | ${cell(theme.summary)} |`,
    );
  }
  lines.push('');
}
// Through Prettier, as the rest of the repository is: the table comes out as `pnpm format`
// would leave it, so neither undoes the other.
const after = await prettier.format(
  `${before.slice(0, from + START.length)}\n\n${lines.join('\n')}\n${before.slice(to)}`,
  { ...(await prettier.resolveConfig(file)), filepath: file },
);

if (process.argv.includes('--check')) {
  if (after !== before) {
    console.error('README.md does not list the themes as they are: run `pnpm readme`.');
    process.exit(1);
  }
  console.log(`README.md lists the ${themes.length} themes as they are.`);
} else if (after !== before) {
  writeFileSync(file, after);
  console.log(`README.md: ${themes.length} themes listed.`);
} else {
  console.log('README.md is up to date.');
}
