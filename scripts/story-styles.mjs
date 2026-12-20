// Prints the <style> blocks of a component's story file in a checkout of the core repository
// (each once, with the story it belongs to). The `CSS — …` stories there are worked examples
// of styling every component by its parts: the place to look before writing a stylesheet.
//
//   node scripts/story-styles.mjs <path>/button.stories.ts           → every block
//   node scripts/story-styles.mjs <path>/button.stories.ts --list    → their names and sizes
//   node scripts/story-styles.mjs <path>/button.stories.ts 2         → the second block
//   node scripts/story-styles.mjs <path>/button.stories.ts CSSStyled → the block of that story
import fs from 'node:fs';
const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const seen = new Set();
const re = /<style>([\s\S]*?)<\/style>/g;
let m;
let n = 0;
let total = 0;
while ((m = re.exec(src))) {
  const css = m[1].replace(/^\n+|\s+$/g, '');
  if (seen.has(css)) continue;
  seen.add(css);
  const before = src.slice(0, m.index);
  const name = [...before.matchAll(/(?:export )?const (\w+)/g)].pop()?.[1];
  n++;
  total += css.length;
  if (process.argv[3] === '--list') {
    console.log(n, name, css.length);
    continue;
  }
  if (process.argv[3] && process.argv[3] !== String(n) && process.argv[3] !== name) continue;
  console.log(`/* ===== ${n}: ${name} ===== */\n${css}\n`);
}
console.error(`${n} blocks, ${total} chars`);
