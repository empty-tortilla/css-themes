// Can every theme be read, in its light and its dark scheme?
//
//   node scripts/audit-contrast.mjs                 → every theme
//   node scripts/audit-contrast.mjs brutal graphite → these themes
//   node scripts/audit-contrast.mjs --all           → every ratio, not only the failures
//
// The pairs are the ones src/base/_tokens.css promises at its top, and the text-on-fill pairs
// of each family of control (a button's label on a button, a selected tab on its tab). The
// colours are read from a browser: a theme's properties are put on an empty page, the scheme
// is pinned, and each colour is painted on a canvas over what would be under it, so
// `light-dark()`, `color-mix()`, `oklch()` and a translucent fill are all measured as they
// would be seen. A value that is not a colour (a gradient on a button) cannot be measured
// and is listed as skipped: look at that one.
//
// Ratios are WCAG 2.x: 4.5:1 for text, 3:1 for the shapes a control is recognised by.
//
// A shape is sometimes drawn by something a property's colour does not say: the bevel around
// a sunken checkbox, the hard shadow under a brutal switch. A theme says so in theme.json,
//   "contrastNotes": { "check-checked-bg on bg": "A white box in a two-pixel sunken bevel…" }
// and the pair is listed as explained instead of failed. Only for shapes: text is never excused.
import { chromium } from 'playwright';
import { baseTokens, listThemes, themeTokens } from './lib/themes.mjs';

const TEXT = 4.5;
const SHAPE = 3;
const TONES = ['accent', 'danger', 'success', 'warning', 'info'];

/** [what is read, what it is on, the ratio it needs]. A third name is what the fill is over. */
const PAIRS = [];
for (const fg of ['fg', 'fg-muted', 'fg-subtle']) {
  for (const bg of ['bg', 'surface', 'subtle', 'muted']) PAIRS.push([fg, bg, TEXT]);
}
PAIRS.push(['fg', 'emphasis', TEXT], ['fg-muted', 'emphasis', TEXT]);
for (const tone of TONES) {
  PAIRS.push(
    [`on-${tone}`, tone, TEXT],
    [`${tone}-fg`, 'bg', TEXT],
    [`${tone}-fg`, 'surface', TEXT],
    [`${tone}-fg`, `${tone}-soft`, TEXT],
    [tone, 'bg', SHAPE],
    [tone, 'surface', SHAPE],
  );
}
PAIRS.push(
  ['ring', 'bg', SHAPE],
  ['ring', 'surface', SHAPE],
  ['line-strong', 'bg', SHAPE],
  ['line-strong', 'surface', SHAPE],
  // ── The families: a label on its own fill. A fill that lets the page through (`transparent`,
  // a tint) is painted over what it sits on.
  ['button-fg', 'button-bg', TEXT],
  ['button-primary-fg', 'button-primary-bg', TEXT],
  ['button-soft-fg', 'button-soft-bg', TEXT],
  ['button-danger-fg', 'button-danger-bg', TEXT],
  ['button-ghost-fg', 'bg', TEXT],
  ['icon-button-fg', 'icon-button-bg', SHAPE],
  ['toggle-on-fg', 'toggle-on-bg', TEXT],
  ['field-fg', 'field-bg', TEXT],
  ['field-placeholder', 'field-bg', TEXT],
  ['field-adornment-fg', 'field-bg', TEXT],
  ['label-fg', 'bg', TEXT],
  ['label-fg', 'surface', TEXT],
  ['helper-fg', 'bg', TEXT],
  ['error-fg', 'bg', TEXT],
  ['error-fg', 'surface', TEXT],
  ['required-fg', 'bg', SHAPE],
  ['link-fg', 'bg', TEXT],
  ['link-fg', 'surface', TEXT],
  ['card-fg', 'card-bg', TEXT],
  ['popup-fg', 'popup-bg', TEXT],
  ['modal-fg', 'modal-bg', TEXT],
  ['description-fg', 'modal-bg', TEXT],
  ['tooltip-fg', 'tooltip-bg', TEXT],
  ['item-fg', 'popup-bg', TEXT],
  ['item-hover-fg', 'item-hover-bg', TEXT, 'popup-bg'],
  ['item-active-fg', 'item-active-bg', TEXT, 'popup-bg'],
  ['item-selected-fg', 'item-selected-bg', TEXT, 'popup-bg'],
  ['item-selected-active-fg', 'item-selected-active-bg', TEXT, 'popup-bg'],
  ['group-label-fg', 'popup-bg', TEXT],
  ['tab-fg', 'tabs-list-bg', TEXT],
  ['tab-hover-fg', 'tab-hover-bg', TEXT, 'tabs-list-bg'],
  ['tab-selected-fg', 'tab-selected-bg', TEXT, 'tabs-list-bg'],
  ['badge-fg', 'badge-bg', TEXT],
  ['chip-fg', 'chip-bg', TEXT],
  ['kbd-fg', 'kbd-bg', TEXT],
  ['code-fg', 'code-bg', TEXT],
  ['avatar-fg', 'avatar-bg', TEXT],
  ['table-header-fg', 'table-header-bg', TEXT, 'table-bg'],
  ['fg', 'table-stripe-bg', TEXT, 'table-bg'],
  ['fg', 'table-row-selected-bg', TEXT, 'table-bg'],
  ['day-selected-fg', 'day-selected-bg', TEXT],
  ['day-today-fg', 'popup-bg', TEXT],
  ['fg', 'day-range-bg', TEXT, 'popup-bg'],
  ['check-checked-fg', 'check-checked-bg', SHAPE],
  ['check-checked-bg', 'bg', SHAPE],
  ['switch-checked-bg', 'bg', SHAPE],
  ['fill-bg', 'track-bg', SHAPE, 'bg'],
);

const args = process.argv.slice(2);
const all = args.includes('--all');
const only = args.filter((arg) => !arg.startsWith('--'));
const themes = listThemes().filter((theme) => only.length === 0 || only.includes(theme.id));
if (only.length && themes.length !== only.length) {
  const known = new Set(themes.map(({ id }) => id));
  console.error(`No such theme: ${only.filter((id) => !known.has(id)).join(', ')}`);
  process.exit(1);
}

/** Runs in the page: every pair, measured. */
function measure(pairs) {
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const style = getComputedStyle(root);

  /** A property as the browser would paint it, or null when it is not a colour. */
  const colour = (name) => {
    const written = style.getPropertyValue(`--et-${name}`).trim();
    if (!written) return undefined;
    if (!CSS.supports('color', written)) return null;
    const probe = document.createElement('span');
    probe.style.color = `var(--et-${name})`;
    document.body.append(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    return computed;
  };
  /** The colours, bottom first, as one opaque pixel. Under them all: the scheme's canvas. */
  const paint = (layers) => {
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = getComputedStyle(root).colorScheme.includes('dark') ? '#000' : '#fff';
    context.fillRect(0, 0, 1, 1);
    for (const layer of layers) {
      context.fillStyle = layer;
      context.fillRect(0, 0, 1, 1);
    }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((channel) => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const page = colour('bg');
  return pairs.map(([fg, bg, needs, under]) => {
    const colours = { fg: colour(fg), bg: colour(bg), under: under ? colour(under) : undefined };
    const missing = [fg, bg, under].filter(
      (name) => name && colours[name === fg ? 'fg' : name === bg ? 'bg' : 'under'] === undefined,
    );
    if (missing.length) return { fg, bg, needs, missing };
    if (colours.fg === null || colours.bg === null || colours.under === null) {
      return { fg, bg, needs, skipped: true };
    }
    // What the fill sits on: the page, then what it is said to be over, then itself.
    const ground = [page, colours.under, colours.bg].filter(Boolean);
    const back = paint(ground);
    const front = paint([...ground, colours.fg]);
    const [hi, lo] = [luminance(front), luminance(back)].sort((a, b) => b - a);
    return { fg, bg, needs, ratio: (hi + 0.05) / (lo + 0.05) };
  });
}

const browser = await chromium.launch();
let failures = 0;
let skipped = 0;
let measured = 0;
let explained = 0;
try {
  const page = await browser.newPage();
  for (const theme of themes) {
    const lines = [];
    const notes = theme.contrastNotes ?? {};
    const known = new Set(PAIRS.map(([fg, bg]) => `${fg} on ${bg}`));
    for (const [what, why] of Object.entries(notes)) {
      const pair = PAIRS.find(([fg, bg]) => `${fg} on ${bg}` === what);
      if (!known.has(what)) lines.push(`  theme.json explains "${what}", which is not a pair`);
      else if (pair[2] !== SHAPE)
        lines.push(`  theme.json explains "${what}": text is never excused`);
      else if (typeof why !== 'string' || why.trim().length < 30) {
        lines.push(`  theme.json explains "${what}" in too few words: say what draws the shape`);
      } else continue;
      failures += 1;
    }
    const used = new Set();
    for (const scheme of ['light', 'dark']) {
      await page.setContent(
        `<!doctype html><html style="color-scheme: ${scheme}"><head><style>${baseTokens()}\n${themeTokens(theme.id)}</style></head><body></body></html>`,
      );
      for (const result of await page.evaluate(measure, PAIRS)) {
        const what = `${result.fg} on ${result.bg}`;
        if (result.missing) {
          lines.push(
            `  ${scheme.padEnd(5)} ${what}: --et-${result.missing.join(', --et-')} is not set`,
          );
          failures += 1;
        } else if (result.skipped) {
          skipped += 1;
          if (all) lines.push(`  ${scheme.padEnd(5)} ${what}: not a plain colour, skipped`);
        } else {
          measured += 1;
          // A hundredth of slack: 4.4999 from rounding in the canvas is 4.5.
          const short = result.ratio + 0.005 < result.needs;
          const excused = short && result.needs === SHAPE && typeof notes[what] === 'string';
          const fails = short && !excused;
          if (fails) failures += 1;
          if (excused) {
            explained += 1;
            used.add(what);
          }
          if (fails || all) {
            const tail = fails
              ? ` (needs ${result.needs})`
              : excused
                ? ` (explained: ${notes[what]})`
                : '';
            lines.push(`  ${scheme.padEnd(5)} ${what}: ${result.ratio.toFixed(2)}${tail}`);
          }
        }
      }
    }
    // An explanation nothing needs any more is a pair that would fail unseen the day it does.
    for (const what of Object.keys(notes)) {
      if (known.has(what) && !used.has(what)) {
        lines.push(
          `  theme.json explains "${what}", which is not short in either scheme: take it out`,
        );
        failures += 1;
      }
    }
    if (lines.length) console.log(`${theme.id}\n${lines.join('\n')}`);
  }
} finally {
  await browser.close();
}
console.log(
  `${themes.length} themes, ${measured} pairs measured${skipped ? `, ${skipped} skipped (not plain colours)` : ''}${explained ? `, ${explained} explained in theme.json` : ''}: ${failures} ${failures === 1 ? 'failure' : 'failures'}.`,
);
if (failures) process.exitCode = 1;
