// preview/component.html: one component's demo under one theme, or several on one sheet.
//
//   ?c=<component>          the component, as its attribute names it (`text-field`)
//   ?c=<a>,<b>,<c>          a contact sheet: each demo in a column of its own, to look at a
//                           theme across many components in one picture
//   ?c=@<set>               a named sheet (SHEETS below): `@core`, `@forms`, …
//
// A demo is a fragment of HTML in site/demos/<component>.html: the tags as a page would
// write them, no classes on them, and no styles but the theme's. A demo may end with a
// <script type="module"> for what markup cannot say (rows for a table, opening a dialog).
import { markReady, reportSize, settled, theme } from './runtime';

const base = import.meta.env.BASE_URL;
const stage = document.getElementById('stage')!;
const asked = new URLSearchParams(location.search).get('c') ?? '';

/** Sheets by name. `@core` is what a theme has to get right before anything else; together
    the sheets show every component (an item is shown by the demo of what it is an item of). */
const SHEETS: Record<string, string[]> = {
  core: [
    'button',
    'text-field',
    'select',
    'checkbox',
    'radio-group',
    'switch',
    'slider',
    'tabs',
    'badge',
    'alert',
    'card',
    'menu',
  ],
  forms: [
    'text-field',
    'textarea',
    'select',
    'combobox',
    'number-field',
    'date-picker',
    'checkbox-group',
    'radio-group',
    'switch',
    'slider',
    'rating',
    'file-upload',
  ],
  pickers: [
    'autocomplete',
    'cascader',
    'color-picker',
    'date-time-picker',
    'time-picker',
    'calendar',
    'listbox',
    'tag-input',
    'mention',
    'transfer',
  ],
  inputs: [
    'editable',
    'input-group',
    'input-mask',
    'input-otp',
    'password-input',
    'knob',
    'toggle',
    'toggle-group',
    'fieldset',
    'form',
    'field',
    'label',
    'chat-composer',
    'rich-text',
    'signature-pad',
    'image-cropper',
  ],
  overlays: [
    'popover',
    'tooltip',
    'dialog',
    'alert-dialog',
    'dropdown-menu',
    'context-menu',
    'toast',
    'sheet',
    'popconfirm',
    'command-palette',
    'floating-panel',
    'tour',
    'collapsible',
  ],
  data: [
    'data-table',
    'pagination',
    'calendar',
    'progress',
    'statistic',
    'timeline',
    'tree',
    'descriptions',
    'avatar',
    'chip',
    'skeleton',
    'spinner',
  ],
  display: [
    'avatar-group',
    'background-image',
    'carousel',
    'code-block',
    'empty-state',
    'figure',
    'image',
    'kbd',
    'link',
    'mark',
    'marquee',
    'overflow-list',
    'scheduler',
    'scroll-area',
    'separator',
    'spoiler',
    'status',
    'text',
    'watermark',
    'icon',
    'data-table-primitive',
  ],
  nav: [
    'tabs',
    'breadcrumb',
    'accordion',
    'stepper',
    'sidebar',
    'navigation-menu',
    'menubar',
    'toolbar',
    'button-group',
    'split-button',
    'copy-button',
    'fab',
    'reorder',
    'table-of-contents',
    'skip-nav',
  ],
  feedback: [
    'action-bar',
    'block-ui',
    'chat-scroller',
    'infinite-scroll',
    'meter',
    'pull-to-refresh',
    'toast-provider',
    'relative-time',
    'rolling-number',
    'stopwatch',
    'timer',
    'affix',
    'aspect-ratio',
    'bleed',
    'masonry',
    'resizable-group',
    'focus-trap',
  ],
};
const names = (asked.startsWith('@') ? (SHEETS[asked.slice(1)] ?? []) : asked.split(',')).filter(
  (name) => /^[a-z0-9-]+$/.test(name),
);

/** A demo's nodes and its scripts, apart: a script parsed from a string never runs. */
async function load(name: string) {
  const response = await fetch(`${base}demos/${name}.html`);
  if (!response.ok) return null;
  const template = document.createElement('template');
  template.innerHTML = await response.text();
  const scripts = [...template.content.querySelectorAll('script')];
  for (const script of scripts) script.remove();
  return { content: template.content, scripts };
}
/** Makes each script again, in place, so it runs. */
function run(scripts: HTMLScriptElement[], into: Element) {
  for (const script of scripts) {
    const live = document.createElement('script');
    for (const { name: attribute, value } of script.attributes) live.setAttribute(attribute, value);
    live.textContent = script.textContent;
    into.append(live);
  }
}

async function show() {
  if (names.length === 0) {
    stage.textContent = 'No component named.';
    return;
  }
  if (names.length === 1) {
    const demo = await load(names[0]);
    if (!demo) {
      stage.innerHTML = '<p class="demo-missing">This component has no demo yet.</p>';
      return;
    }
    stage.replaceChildren(demo.content);
    run(demo.scripts, stage);
    return;
  }
  // A sheet. The demos are fetched together and placed in the order they were asked for.
  stage.classList.add('sheet');
  const demos = await Promise.all(names.map(load));
  names.forEach((name, i) => {
    const demo = demos[i];
    const item = document.createElement('section');
    item.className = 'sheet-item';
    const heading = document.createElement('h2');
    heading.className = 'sheet-name';
    heading.textContent = name;
    item.append(heading);
    if (demo) item.append(demo.content);
    else item.insertAdjacentHTML('beforeend', '<p class="demo-missing">No demo yet.</p>');
    stage.append(item);
    if (demo) run(demo.scripts, item);
  });
}

document.title = `${names.join(', ')} · ${theme.name}`;
await show();
reportSize();
await settled();
markReady();
