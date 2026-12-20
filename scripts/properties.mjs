// What can a theme set that the contract does not list?
//
//   node scripts/properties.mjs                  → every component's own properties
//   node scripts/properties.mjs slider dialog    → these components'
//   node scripts/properties.mjs --json
//
// The contract (src/base/_tokens.css) holds the properties whole families share. A component
// that needs a value of its own reads it with a fallback at the place of use
// (`var(--et-slider-length, 12rem)`), so the only list of those is the stylesheets
// themselves: this reads them out, with the fallback each one has.
import { baseComponent, baseTokens, listComponents, readCore } from './lib/themes.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const only = args.filter((arg) => !arg.startsWith('--'));
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const contract = new Set(
  [...stripComments(baseTokens()).matchAll(/(--et-[\w-]+)\s*:/g)].map((match) => match[1]),
);

/** `var(--et-x, fallback)` uses in a stylesheet: name → the fallbacks it is read with. */
function ownProperties(css) {
  const found = new Map();
  const source = stripComments(css);
  const opener = /var\(\s*(--et-[\w-]+)\s*,/g;
  for (let match; (match = opener.exec(source));) {
    // The fallback runs to the parenthesis that closes this var().
    let depth = 1;
    let index = opener.lastIndex;
    while (index < source.length && depth > 0) {
      if (source[index] === '(') depth += 1;
      else if (source[index] === ')') depth -= 1;
      index += 1;
    }
    const fallback = source
      .slice(opener.lastIndex, index - 1)
      .replace(/\s+/g, ' ')
      .trim();
    if (contract.has(match[1])) continue;
    if (!found.has(match[1])) found.set(match[1], new Set());
    found.get(match[1]).add(fallback);
  }
  return found;
}

const components = listComponents(readCore().docs).filter(
  ({ name }) => only.length === 0 || only.includes(name),
);
const result = {};
for (const { name } of [...components].sort((a, b) => a.name.localeCompare(b.name))) {
  const found = ownProperties(baseComponent(name));
  if (found.size) {
    result[name] = Object.fromEntries(
      [...found]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([property, fallbacks]) => [property, [...fallbacks]]),
    );
  }
}

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  for (const [name, properties] of Object.entries(result)) {
    console.log(`${name}.css`);
    for (const [property, fallbacks] of Object.entries(properties)) {
      console.log(`  ${property}: ${fallbacks.join('  |  ')}`);
    }
  }
  const count = Object.values(result).reduce(
    (sum, properties) => sum + Object.keys(properties).length,
    0,
  );
  console.log(
    `\n${count} properties in ${Object.keys(result).length} components, beside the ${contract.size} of the contract.`,
  );
}
