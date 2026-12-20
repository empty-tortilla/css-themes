// Parts: what is on the shelves, what is on order, and what is on the counter's display.
import { $, $$, esc, give, openOver, ready, toast } from './kit';
import { DISPLAY, MOVES, money, PART_GROUPS, parts, type Part } from './data';
import { orderTubes } from './today';

let view: HTMLElement | undefined;
let group = 'all';
let lowOnly = false;
let byShelf = false;
/** The order going to the wholesaler: a part, and how many. */
const order = new Map<string, number>([
  ['tube-700', 40],
  ['cable-brake', 10],
]);

const isLow = (part: Part) => part.stock <= part.low;
const WORDS =
  'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  );
const words = (count: number) => WORDS[count] ?? String(count);
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const groupOf = (part: Part) => PART_GROUPS[part.path[0]] ?? part.path[0];

const FILTERS = [['all', 'All'], ...Object.entries(PART_GROUPS), ['low', 'Running low']];

// ── The shelves: a table, its columns written as tags, and what a right-click offers.
// A cell's component is made once: the table keeps a node it is given again.
const cells = new Map<string, HTMLElement>();
function cell(key: string, markup: string) {
  let node = cells.get(key);
  if (!node) {
    const template = document.createElement('template');
    template.innerHTML = markup.trim();
    node = template.content.firstElementChild as HTMLElement;
    cells.set(key, node);
  }
  return node;
}

function renderCell(value: unknown, column: { key: string }, row: Record<string, unknown>) {
  const part = row as Part;
  if (column.key === 'name')
    return cell(`name:${part.id}`, `<span data-part-id="${part.id}">${esc(part.name)}</span>`);
  if (column.key === 'price') return money.format(part.price);
  if (column.key === 'stock' && isLow(part))
    return cell(
      `low:${part.id}:${part.stock}`,
      `<empty-tortilla-badge data-tone="warning" label="${part.stock}, low"></empty-tortilla-badge>`,
    );
  return String(value ?? '');
}

function renderStock() {
  if (!view) return;
  const shown = parts
    .filter((part) => group === 'all' || (group === 'low' ? isLow(part) : part.path[0] === group))
    .filter((part) => !lowOnly || isLow(part))
    .map((part) => ({ ...part, group: groupOf(part) }))
    .sort((a, b) => (byShelf ? a.shelf.localeCompare(b.shelf) : 0) || a.name.localeCompare(b.name));
  give($('#app-parts', view), { data: shown });
  const low = parts.filter(isLow).length;
  $('#app-parts-summary', view).setAttribute(
    'label',
    `${capital(words(parts.length))} kinds of part on eleven shelves. ${capital(words(low))} ${low === 1 ? 'is' : 'are'} running low.`,
  );
}

// ── The order: a table whose columns are tags in the page, and its total under it.
function renderOrder() {
  if (!view) return;
  const lines = [...order].map(([id, count]) => {
    const part = parts.find((candidate) => candidate.id === id)!;
    return {
      id,
      name: part.name,
      shelf: part.shelf,
      count,
      each: money.format(part.price),
      line: money.format(part.price * count),
      total: part.price * count,
    };
  });
  give($('#app-order', view), { data: lines });
  const sum = lines.reduce((total, line) => total + line.total, 0);
  $('#app-order-total', view).setAttribute(
    'label',
    `${capital(words(lines.length))} ${lines.length === 1 ? 'line' : 'lines'}: ${money.format(sum)}, before the delivery charge.`,
  );
  $('#app-order-count', view).setAttribute('label', String(order.size));
}

function addToOrder(part: Part) {
  const count = Math.max(part.low * 2 - part.stock, 1);
  order.set(part.id, (order.get(part.id) ?? 0) + count);
  renderOrder();
  return count;
}

// ── The moves: older ones come a page at a time, and while a page comes its rows are grey.
const PAGE = 4;
let shown = 0;
const move = (entry: (typeof MOVES)[number]) => `<li class="app-move">
  <empty-tortilla-badge ${entry.way === 'In' ? 'data-tone="success"' : ''} label="${entry.way}"></empty-tortilla-badge>
  <span class="app-lines app-grow"><span>${esc(entry.what)}</span><empty-tortilla-text variant="caption">${esc(entry.where)}</empty-tortilla-text></span>
  <empty-tortilla-text variant="caption">${esc(entry.when)}</empty-tortilla-text>
</li>`;
const waiting = `<li class="app-move" data-waiting>
  <empty-tortilla-skeleton variant="rect" width="2.5rem" height="1.25rem"></empty-tortilla-skeleton>
  <span class="app-lines app-grow"><empty-tortilla-skeleton variant="text" width="60%"></empty-tortilla-skeleton><empty-tortilla-skeleton variant="text" width="35%"></empty-tortilla-skeleton></span>
</li>`;

function loadMoves(scroll: HTMLElement & Record<string, unknown>, list: HTMLElement) {
  scroll.loading = true;
  list.insertAdjacentHTML('beforeend', waiting.repeat(PAGE));
  setTimeout(() => {
    for (const row of [...list.querySelectorAll('[data-waiting]')]) row.remove();
    list.insertAdjacentHTML(
      'beforeend',
      MOVES.slice(shown, shown + PAGE)
        .map(move)
        .join(''),
    );
    shown += PAGE;
    scroll.loading = false;
    scroll.done = shown >= MOVES.length;
  }, 700);
}

// ── Adding a part: a dialog on the page, so the palette can open it from anywhere.
const dialog = $('#app-part-dialog');
const form = $('#app-part-form');

export async function openPart() {
  await ready(form);
  await form.reset();
  await openOver(dialog);
}
$('#app-part-save').addEventListener('click', () => void form.submit());
form.addEventListener('emptyTortillaFormSubmit', (event) => {
  const values = (event as CustomEvent<{ values: Record<string, unknown> }>).detail.values;
  const path = [values.path]
    .flat()
    .flatMap((entry) => String(entry ?? '').split(','))
    .filter(Boolean);
  const name = String(values.name).trim();
  parts.unshift({
    id: `part-${parts.length}`,
    name,
    path,
    shelf: String(values.shelf),
    stock: Number(values.stock) || 0,
    low: 2,
    price: Number(values.price) || 0,
  });
  renderStock();
  void dialog.hide();
  toast({ variant: 'success', heading: `${name} is on shelf ${values.shelf}` });
});

export function setupParts(scope: HTMLElement) {
  view = scope;

  // The groups: one is shown at a time.
  const groups = $('#app-part-groups', scope);
  groups.innerHTML = FILTERS.map(
    ([value, label]) =>
      `<empty-tortilla-toggle manual data-size="sm" data-value="${value}" ${value === group ? 'pressed' : ''}>${label}</empty-tortilla-toggle>`,
  ).join('');
  groups.addEventListener('emptyTortillaToggleChange', (event) => {
    group = (event.target as HTMLElement).dataset.value ?? 'all';
    for (const toggle of $$('empty-tortilla-toggle', groups))
      toggle.pressed = toggle.dataset.value === group;
    renderStock();
  });

  // The table: on a phone it keeps the part, the count and the price.
  const table = $('#app-parts', scope);
  const orderTable = $('#app-order', scope);
  const narrow = matchMedia('(width <= 40rem)');
  const fold = () => {
    give(table, {
      columns: [
        { key: 'name', header: 'Part' },
        { key: 'group', header: 'Group', hidden: narrow.matches },
        { key: 'shelf', header: 'Shelf', hidden: narrow.matches },
        { key: 'stock', header: 'In stock', type: 'number' },
        { key: 'price', header: 'Price', type: 'number' },
      ],
      renderCell,
    });
    for (const key of ['shelf', 'each'])
      $(`empty-tortilla-data-table-column[col-key="${key}"]`, orderTable).toggleAttribute(
        'col-hidden',
        narrow.matches,
      );
  };
  narrow.addEventListener('change', fold);
  fold();
  renderStock();

  // A right-click, or a long press, on a row: the part it is on.
  const menu = $('#app-part-menu', scope);
  let target: Part | undefined;
  const aim = (event: Event) => {
    const id = (event.target as HTMLElement)
      .closest('tr')
      ?.querySelector<HTMLElement>('[data-part-id]')?.dataset.partId;
    target = parts.find((part) => part.id === id);
  };
  table.addEventListener('contextmenu', aim, true);
  table.addEventListener('pointerdown', aim, true);
  menu.addEventListener('emptyTortillaContextMenuOpen', () => {
    if (!target) void menu.hide();
  });
  menu.addEventListener('emptyTortillaContextMenuSelect', (event) => {
    if (!target) return;
    const action = (event as CustomEvent<{ value: string }>).detail.value;
    if (action === 'order') {
      const count = addToOrder(target);
      toast({
        heading: `${target.name}: ${words(count)} on the order`,
        description: 'It goes to the wholesaler at 5 pm.',
      });
    } else if (action === 'count') {
      toast({
        heading: `${target.name}: ${target.stock} on shelf ${target.shelf}`,
        description: 'The same as the till says.',
      });
    } else {
      toast({ heading: `A label for shelf ${target.shelf} is printing`, description: target.name });
    }
  });

  // The menus of the view, and the order's own button.
  const orderLow = () => {
    const added = parts.filter((part) => isLow(part) && !order.has(part.id));
    for (const part of added) addToOrder(part);
    toast(
      added.length
        ? {
            heading: `${capital(words(added.length))} more ${added.length === 1 ? 'part' : 'parts'} on the order`,
            description: added.map((part) => part.name).join(', '),
          }
        : { heading: 'Everything that is low is on the order already' },
    );
  };
  $('#app-parts-menu', scope).addEventListener('emptyTortillaMenubarSelect', (event) => {
    const value = (event as CustomEvent<{ value: string }>).detail.value;
    if (value === 'add') void openPart();
    else if (value === 'count')
      toast({ heading: 'Counting sheets are printing', description: 'One for each shelf.' });
    else if (value === 'labels') toast({ heading: 'Eleven shelf labels are printing' });
    else if (value === 'low') orderLow();
    else if (value === 'tubes') orderTubes();
    else if (value === 'by-name' || value === 'by-shelf') {
      byShelf = value === 'by-shelf';
      renderStock();
    } else if (value === 'low-only') {
      lowOnly = !lowOnly;
      renderStock();
    }
  });
  $('[data-order-low]', scope).addEventListener('click', orderLow);
  $('[data-add-part]', scope).addEventListener('click', () => void openPart());
  renderOrder();

  // The moves.
  const moves = $('#app-moves', scope);
  const list = $('#app-moves-list', scope);
  list.innerHTML = MOVES.slice(0, PAGE).map(move).join('');
  shown = PAGE;
  moves.addEventListener('emptyTortillaInfiniteScrollLoadMore', () => loadMoves(moves, list));

  // The counter's display: what is on it is the transfer's value.
  const display = $('#app-display', scope);
  display.innerHTML = DISPLAY.map(
    ([value, label]) =>
      `<empty-tortilla-listbox-option value="${value}" ${value === 'guards' ? 'disabled' : ''}>${esc(label)}</empty-tortilla-listbox-option>`,
  ).join('');
  const room = 6;
  const say = (on: string[]) =>
    $('#app-display-count', scope).setAttribute(
      'label',
      on.length > room
        ? `${capital(words(on.length))} things: ${words(on.length - room)} more than the display holds.`
        : `${capital(words(on.length))} of the ${words(room)} places taken.`,
    );
  const initial = ['light', 'bell', 'tube', 'kit'];
  give(display, { value: initial });
  say(initial);
  display.addEventListener('emptyTortillaTransferChange', (event) => {
    say((event as CustomEvent<string[]>).detail);
  });
}
