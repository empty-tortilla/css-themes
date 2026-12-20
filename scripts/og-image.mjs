// Draws the picture a link to the site unfurls with (site/public/og-image.png, 1200 × 630):
// the headline, and a wall of theme specimens taken from the running site, so the picture is
// made of the themes as they are.
//
//   node scripts/og-image.mjs                      → fifteen themes spread across the groups
//   node scripts/og-image.mjs brutal bevel         → these first, the rest filled in
//
// It needs the dev server: `pnpm dev` in another terminal (http://localhost:5190), or
// SITE_ORIGIN=<address> for a site served elsewhere.
import path from 'node:path';
import { chromium } from 'playwright';
import { listThemes, root } from './lib/themes.mjs';
import { NumberWord } from './lib/number-word.mjs';

const origin = (process.env.SITE_ORIGIN ?? 'http://localhost:5190').replace(/\/$/, '');
const out = path.join(root, 'site/public/og-image.png');
const COLUMNS = 3;
const ROWS = 5;
const COUNT = COLUMNS * ROWS;

const themes = listThemes();
const asked = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const unknown = asked.filter((id) => !themes.some((theme) => theme.id === id));
if (unknown.length) {
  console.error(`No such theme: ${unknown.join(', ')}`);
  process.exit(1);
}
// The ones asked for, then the others at even steps through the list (it is sorted by
// group), so the wall shows every kind of theme whatever the number of themes. With fewer
// themes than places, they come round again in the other colour scheme.
const picked = [...asked];
const others = themes.map(({ id }) => id).filter((id) => !picked.includes(id));
const places = Math.min(COUNT - picked.length, others.length);
for (let i = 0; i < places; i += 1) picked.push(others[Math.floor((i * others.length) / places)]);
const wall = Array.from({ length: COUNT }, (_, index) => ({
  id: picked[index % picked.length],
  round: Math.floor(index / picked.length),
}));

// A specimen is 480 × 320 (site/preview/card.html) and is shown at SCALE. Each column sits
// a little lower or higher than the one before, so the wall does not read as a table.
const SCALE = 0.5;
const STEP_X = Math.round(480 * SCALE) + 14;
const STEP_Y = Math.round(320 * SCALE) + 14;
const DROP = [0, -70, -26];
const card = ({ id, round }, index) => {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  const dark = (column + row + round) % 3 === 1;
  return `<iframe src="${origin}/preview/card.html?theme=${id}&scheme=${dark ? 'dark' : 'light'}"
    style="left:${column * STEP_X}px;top:${row * STEP_Y + DROP[column]}px" tabindex="-1"></iframe>`;
};
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,300..800&display=swap" />
    <style>
      html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
      body { position: relative; background: #f3f2ec; color: #1e241f; font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
      .text { position: absolute; inset: 56px auto 56px 64px; width: 460px; display: flex; flex-direction: column; }
      .brand { display: flex; align-items: center; gap: 12px; font-size: 26px; font-weight: 700; letter-spacing: -0.01em; }
      .brand span { color: #5d645c; font-weight: 400; }
      h1 { margin: auto 0 20px; font-size: 76px; line-height: 0.98; letter-spacing: -0.035em; font-weight: 700; }
      p { margin: 0; color: #474e46; font-size: 25px; line-height: 1.3; }
      .fan { position: absolute; left: 586px; top: -96px; transform: rotate(-7deg); transform-origin: 0 411px; }
      iframe { position: absolute; width: 480px; height: 320px; border: 0; border-radius: 18px; transform: scale(${SCALE}); transform-origin: 0 0;
        box-shadow: 0 22px 44px rgb(30 36 31 / 0.2), 0 0 0 2px rgb(30 36 31 / 0.18); }
    </style>
  </head>
  <body>
    <div class="fan">${wall.map(card).join('')}</div>
    <div class="text">
      <div class="brand">
        <svg viewBox="4 4 56 56" width="38" height="38" aria-hidden="true">
          <path fill="#1e241f" d="M55.65 40.1A25 25 0 1 1 23.9 8.35L24.94 12.22A23 23 0 0 0 51.78 39.06Z" />
          <path fill="#e9b824" d="M23.9 8.35A25 25 0 0 0 55.65 40.1Z" />
        </svg>
        empty-tortilla <span>css themes</span>
      </div>
      <h1>${NumberWord(themes.length)} fillings for the tortilla</h1>
      <p>${themes.length} CSS themes for empty-tortilla's headless components. Light and dark, whole or by the slice.</p>
    </div>
  </body>
</html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  // Served from the site's own address: a browser stops drawing a frame from another origin
  // while it is out of view, and the specimens at the edge would never finish.
  const address = `${origin}/__og-image.html`;
  await page.route(address, (route) => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(address, { waitUntil: 'load' });
  // Each specimen says when its components have rendered; then its fonts, and the frames it
  // takes to draw them. A specimen caught before that is an empty card.
  const frames = page.frames().filter((frame) => frame !== page.mainFrame());
  await Promise.all(
    frames.map(async (frame) => {
      await frame.waitForSelector('html[data-ready]', { state: 'attached', timeout: 60_000 });
      await frame.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
    }),
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out });
  console.log(`${path.relative(root, out)}: ${picked.join(', ')}`);
} finally {
  await browser.close();
}
