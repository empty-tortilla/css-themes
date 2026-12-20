// Takes a picture of a component's demo (or of any page of the site) under a theme, so a
// stylesheet can be looked at without opening a browser.
//
//   node scripts/shot.mjs button                         → shots/button--tortilla--light.png
//   node scripts/shot.mjs button --theme graphite --scheme dark
//   node scripts/shot.mjs button select dialog           → one picture each
//   node scripts/shot.mjs button,select,tabs --width 1500 → one picture of the three, side by side
//   node scripts/shot.mjs @core --width 1500             → a named sheet: @core @forms @pickers
//                                                          @inputs @overlays @data @display @nav
//                                                          @feedback (every component is on one)
//   node scripts/shot.mjs --page preview/app.html        → any page, by its path on the site
//   node scripts/shot.mjs button --width 420 --out /tmp/x.png
//   node scripts/shot.mjs button --hover "[data-empty-tortilla-component-name='button']"
//   node scripts/shot.mjs button --click "empty-tortilla-select button" --wait 300
//   node scripts/shot.mjs button --focus "button"        → focused with the keyboard (Tab ring)
//
// It needs the dev server: `pnpm dev` in another terminal (http://localhost:5190), or
// SITE_ORIGIN=<address> for a site served elsewhere.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const origin = (process.env.SITE_ORIGIN ?? 'http://localhost:5190').replace(/\/$/, '');

const options = { theme: 'tortilla', scheme: 'light', width: 900, height: 600, wait: 0 };
const names = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (!arg.startsWith('--')) names.push(arg);
  else if (arg === '--full') options.full = true;
  else options[arg.slice(2)] = args[(i += 1)];
}
if (names.length === 0 && !options.page) {
  console.error('Name a component (its attribute name, e.g. text-field) or pass --page <path>.');
  process.exit(1);
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: Number(options.width), height: Number(options.height) },
    deviceScaleFactor: Number(options.scale ?? 1),
    colorScheme: options.scheme === 'dark' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  const targets = options.page
    ? [{ name: path.basename(options.page).replace(/\W+/g, '-'), path: options.page }]
    : names.map((name) => ({
        // `@core` and `a,b,c` are sheets of several demos (site/src/preview/component.ts).
        name: name.replace(/^@/, 'sheet-').replace(/[^\w-]+/g, '+'),
        path: `preview/component.html?c=${encodeURIComponent(name)}`,
      }));
  for (const target of targets) {
    const url = new URL(`${origin}/${target.path}`);
    url.searchParams.set('theme', options.theme);
    url.searchParams.set('scheme', options.scheme);
    const file = options.out
      ? path.resolve(options.out)
      : path.join(root, 'shots', `${target.name}--${options.theme}--${options.scheme}.png`);
    mkdirSync(path.dirname(file), { recursive: true });
    // The dev server reloads a page when a file it is made of is saved, and someone may be
    // saving one: a picture taken across a reload is of half a page. It is taken again.
    for (let attempt = 1; ; attempt += 1) {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      try {
        await page.goto(url.href, { waitUntil: 'load' });
      } catch (error) {
        console.error(`Could not open ${url.href}: is the dev server running (pnpm dev)?`);
        throw error;
      }
      const ready = await page.waitForSelector('html[data-ready]', { timeout: 45000 }).then(
        () => true,
        () => false,
      );
      const loaded = await page.evaluate(() => performance.timeOrigin).catch(() => 0);
      let whole = ready;
      try {
        if (options.hover) await page.hover(options.hover);
        if (options.focus) {
          // Focus from the keyboard, so :focus-visible matches.
          await page.keyboard.press('Tab');
          await page.focus(options.focus);
        }
        if (options.click) await page.click(options.click);
        if (options.press) await page.keyboard.press(options.press);
        await page.waitForTimeout(150 + Number(options.wait));
        // The whole demo, however tall, unless something was opened: an open layer is placed
        // against the viewport.
        const fullPage = options.full ?? !(options.click || options.press || options.viewport);
        if (fullPage) {
          // A layer that is open when the page loads is placed against the viewport too: in a
          // short one it flips above its trigger or lands on its neighbour, which it does not
          // do on the site, where the frame is as tall as its content. So is this one.
          const height = await page.evaluate(() => document.documentElement.scrollHeight);
          if (height > Number(options.height)) {
            await page.setViewportSize({
              width: Number(options.width),
              height: Math.min(height, 16000),
            });
            await page.waitForTimeout(250);
          }
        }
        await page.screenshot({ path: file, fullPage });
        // Still the document that was loaded, and still saying it is ready?
        const after = await page
          .evaluate(() => [
            performance.timeOrigin,
            document.documentElement.hasAttribute('data-ready'),
          ])
          .catch(() => [0, false]);
        whole &&= after[0] === loaded && after[1];
      } catch (error) {
        if (attempt === 3) throw error;
        whole = false;
      }
      if (whole || attempt === 3) {
        if (!whole) {
          console.warn(
            ready
              ? `${target.name}: the page was reloaded while its picture was taken, three times`
              : `${target.name}: the page never said it was ready`,
          );
        }
        console.log(file);
        for (const error of errors) console.warn(`  console: ${error}`);
        await page.close();
        break;
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
}
