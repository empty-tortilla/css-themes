// Today: the jobs, by where they are, with what can be done to one or to several.
import { $, $$, esc, give, go, hush, ready, toast, type Component } from './kit';
import { jobs, money, services, STATUSES, type Job } from './data';

// How much of a job the table shows goes by the room there is: a phone keeps what names a
// job and where it stands (and nothing to sort by: a column is as narrow as what is in it),
// and each wider screen adds to that. A table that showed everything everywhere would wrap
// its cells into towers under a theme with wide controls.
const WIDTHS = ['(width <= 40rem)', '(width <= 64rem)', '(width < 80rem)'].map((query) =>
  matchMedia(query),
);
const room = () => {
  const tier = WIDTHS.findIndex((width) => width.matches);
  return tier < 0 ? WIDTHS.length : tier;
};
const columns = () => {
  const tier = room();
  return [
    { key: 'id', header: 'Job', type: 'number', sortable: tier > 0 },
    { key: 'bike', header: 'Bike', hidden: tier < 1 },
    { key: 'work', header: 'Work', sortable: false, hidden: tier < 1 },
    { key: 'mechanic', header: 'Mechanic', hidden: tier < 3 },
    { key: 'arrived', header: 'Came in', sortable: false, hidden: tier < 3 },
    { key: 'price', header: 'Price', type: 'number', hidden: tier < 2 },
    { key: 'status', header: 'Status', sortable: tier > 0 },
    { key: 'actions', header: 'Actions', sortable: false },
  ];
};

/** What a row's menu offers next, by the tab the job is under. */
const NEXT: Record<string, { label: string; icon: string; status: string }> = {
  open: { label: 'Put on the stand', icon: 'lucide:wrench', status: 'On the stand' },
  bench: { label: 'Mark as ready', icon: 'lucide:check', status: 'Ready to collect' },
  'Ready to collect': {
    label: 'Mark as collected',
    icon: 'lucide:credit-card',
    status: 'Collected',
  },
};

// A cell's component is made once and handed back on every render of the table: the table
// keeps a node it is given again, so an open menu stays open.
const cells = new Map<string, HTMLElement>();
function cell(key: string, make: () => string): HTMLElement {
  let node = cells.get(key);
  if (!node) {
    const template = document.createElement('template');
    template.innerHTML = make().trim();
    node = template.content.firstElementChild as HTMLElement;
    cells.set(key, node);
  }
  return node;
}

const badge = (job: Job) =>
  cell(`badge:${job.id}:${job.status}`, () => {
    const tone = STATUSES[job.status].tone;
    return `<empty-tortilla-badge ${tone ? `data-tone="${tone}"` : ''} label="${esc(job.status)}"></empty-tortilla-badge>`;
  });

const item = (value: string, icon: string, label: string, attrs = '') =>
  `<empty-tortilla-menu-item value="${value}" ${attrs}>
    <empty-tortilla-icon slot="icon" icon="${icon}" size="16"></empty-tortilla-icon>${label}
  </empty-tortilla-menu-item>`;

const menu = (job: Job) =>
  cell(`menu:${job.id}:${job.status}`, () => {
    const next = NEXT[job.status] ?? NEXT[job.stage];
    const live = job.stage !== 'done';
    return `<empty-tortilla-dropdown-menu data-job="${job.id}" menu-label="Job ${job.id}" placement="bottom-end" strategy="fixed">
      <empty-tortilla-button slot="trigger" data-variant="ghost" data-size="sm" aria-label="Actions for job ${job.id}">
        <empty-tortilla-icon slot="start-icon" icon="lucide:ellipsis" size="16"></empty-tortilla-icon>
      </empty-tortilla-button>
      ${next ? item('next', next.icon, next.label) : ''}
      ${item('print', 'lucide:printer', 'Print the ticket')}
      ${live ? `<empty-tortilla-separator decorative="false"></empty-tortilla-separator>${item('cancel', 'lucide:trash-2', 'Cancel the job', 'data-variant="danger"')}` : ''}
    </empty-tortilla-dropdown-menu>`;
  });

/** On a phone the bike a job is for has no column: it is written under the number. */
const withBike = (job: Job) =>
  cell(
    `bike:${job.id}`,
    () => `<div class="app-lines">
      <span>#${job.id}</span>
      <empty-tortilla-text variant="caption">${esc(job.bike)}</empty-tortilla-text>
    </div>`,
  );

function renderCell(value: unknown, column: { key: string }, row: Record<string, unknown>) {
  const job = row as Job;
  if (column.key === 'status') return badge(job);
  if (column.key === 'actions') return menu(job);
  if (column.key === 'price') return money.format(job.price);
  if (column.key === 'id') return room() > 0 ? `#${job.id}` : withBike(job);
  return String(value ?? '');
}

/** The header of the menus' column names it for a screen reader only. */
function renderHeaderCell(column: { key: string; header?: string }) {
  if (column.key !== 'actions') return column.header ?? column.key;
  const hidden = document.createElement('span');
  hidden.className = 'et-visually-hidden';
  hidden.textContent = 'Actions';
  return hidden;
}

function setStatus(ids: number[], status: string) {
  for (const job of jobs) {
    if (!ids.includes(job.id)) continue;
    if (status === 'Ready to collect' && job.stage !== 'done') bill(job.price);
    job.status = status;
    job.stage = STATUSES[status].stage;
  }
  refreshJobs();
}

/** A job that is ready is billed: the day's figure rolls. */
function bill(amount: number) {
  const billed = document.getElementById('app-billed') as Component | null;
  if (billed) billed.value = Math.round(Number(billed.value) + amount);
}

/** Whether the tables show only the jobs of whoever is signed in. */
let onlyMine = false;
const ME = 'Lupita';

/** The tables and every count of jobs on the page, from the jobs as they are now. */
export function refreshJobs() {
  for (const table of $$('empty-tortilla-data-table[data-jobs]')) {
    const rows = jobs.filter(
      (job) => job.stage === table.dataset.jobs && (!onlyMine || job.mechanic === ME),
    );
    give(table, { data: rows, selectedKeys: [] });
    // With no rows the table steps aside for an empty state. (Slotted into the table as its
    // `empty`, the empty state also showed, as a stray cell, while there were rows.)
    table.hidden = rows.length === 0;
    const empty = table.nextElementSibling as HTMLElement;
    empty.hidden = rows.length > 0;
    empty.dataset.heading ??= empty.getAttribute('heading') ?? '';
    empty.setAttribute('heading', onlyMine ? 'None of yours here' : empty.dataset.heading);
  }
  for (const count of $$('empty-tortilla-badge[data-count]')) {
    const stage = count.dataset.count;
    count.setAttribute('label', String(jobs.filter((job) => job.stage === stage).length));
  }
  select([]);
}

export function orderTubes() {
  toast({
    variant: 'success',
    heading: 'Forty inner tubes ordered',
    description: 'The wholesaler brings them on Thursday morning.',
  });
}

/** The bar of actions stands for the rows that are selected, in the tab that is open. */
let selected: number[] = [];
function select(ids: number[]) {
  selected = ids;
  const bar = document.getElementById('app-action-bar');
  if (!bar) return;
  // On a phone the bar comes up where the toasts are.
  if (ids.length > 0) hush();
  bar.setAttribute('count', String(ids.length));
  document.getElementById('app-bulk')!.hidden = ids.length === 0;
}

export function setupToday(view: HTMLElement) {
  const tables = $$('empty-tortilla-data-table[data-jobs]', view);
  for (const table of tables) {
    give(table, { columns: columns(), renderCell, renderHeaderCell });
    table.addEventListener('emptyTortillaDataTableSelectionChange', (event) => {
      select((event as CustomEvent<{ selectedKeys: string[] }>).detail.selectedKeys.map(Number));
    });
    // A row's menu: its events bubble up to the table.
    table.addEventListener('emptyTortillaDropdownMenuSelect', (event) => {
      const id = Number(
        (event.target as HTMLElement).closest<HTMLElement>('[data-job]')?.dataset.job,
      );
      const job = jobs.find((candidate) => candidate.id === id);
      if (!job) return;
      const action = (event as CustomEvent<{ value: string }>).detail.value;
      if (action === 'print') {
        toast({
          heading: `Ticket ${id} sent to the printer`,
          description: 'It prints at the counter, ready to tie to the bike.',
        });
      } else if (action === 'cancel') {
        setStatus([id], 'Cancelled');
        toast({
          variant: 'warning',
          heading: `Job ${id} cancelled`,
          description: 'The owner is told by text.',
        });
      } else {
        const next = NEXT[job.status] ?? NEXT[job.stage];
        setStatus([id], next.status);
        toast({
          variant: 'success',
          heading: `Job ${id}: ${next.status.toLowerCase()}`,
          description: job.work,
        });
      }
    });
  }
  for (const width of WIDTHS) {
    width.addEventListener('change', () => {
      for (const table of tables) give(table, { columns: columns() });
    });
  }

  // Another tab is another table: what was selected in the one left is let go.
  $('#app-job-tabs', view).addEventListener('emptyTortillaTabsChange', () => {
    for (const table of tables) table.selectedKeys = [];
    select([]);
  });

  const bar = $('#app-action-bar', view);
  bar.addEventListener('emptyTortillaActionBarDismiss', () => {
    for (const table of tables) table.selectedKeys = [];
    select([]);
  });
  bar.addEventListener('click', (event) => {
    const action = (event.target as HTMLElement).closest<HTMLElement>('[data-bulk]')?.dataset.bulk;
    if (!action || selected.length === 0) return;
    const count = selected.length;
    const many = count === 1 ? 'job' : 'jobs';
    if (action === 'print') {
      toast({ heading: `${count} ${count === 1 ? 'ticket' : 'tickets'} sent to the printer` });
      for (const table of tables) table.selectedKeys = [];
      select([]);
    } else if (action === 'ready') {
      setStatus(selected, 'Ready to collect');
      toast({ variant: 'success', heading: `${count} ${many} marked as ready` });
    } else {
      setStatus(selected, 'Cancelled');
      toast({ variant: 'warning', heading: `${count} ${many} cancelled` });
    }
  });

  // The bench's log says what was clicked; which event is the current one is the page's.
  const log = $('#app-bench-log', view);
  log.addEventListener('emptyTortillaTimelineItemClick', (event) => {
    for (const entry of $$('empty-tortilla-timeline-item', log))
      entry.selected = entry === event.target;
  });

  $('#app-only-mine', view).addEventListener('emptyTortillaToggleChange', (event) => {
    onlyMine = (event as CustomEvent<boolean>).detail;
    refreshJobs();
  });
  $('[data-print-board]', view).addEventListener('click', () => {
    toast({
      heading: 'The board is printing',
      description: 'Every open job, by stand, at the counter.',
    });
  });

  // The clock on the overhaul: it runs while someone works on it, and each step of the
  // checklist that is done is a lap.
  const watch = $('#app-stopwatch', view);
  const run = $('[data-clock="run"]', view);
  const checklist = $('#app-checklist', view);
  const label = (running: boolean) => {
    run.setAttribute('label', running ? 'Pause' : 'Start');
    $('empty-tortilla-icon', run).setAttribute('icon', running ? 'lucide:pause' : 'lucide:play');
  };
  watch.addEventListener('emptyTortillaStopwatchChange', (event) =>
    label((event as CustomEvent<boolean>).detail),
  );
  $('[data-clock="run"]', view).addEventListener('click', () => {
    void (watch.running ? watch.pause() : watch.start());
  });
  $('[data-clock="step"]', view).addEventListener('click', async () => {
    const done = Math.min(Number(checklist.getAttribute('value')) + 1, 12);
    checklist.setAttribute('value', String(done));
    if (watch.running) await watch.lap();
    if (done === 12) {
      await watch.pause();
      toast({ variant: 'success', heading: 'The checklist on job 422 is done' });
    }
  });
  $('[data-clock="reset"]', view).addEventListener('click', () => void watch.reset());

  // The time left until the job is promised: half past five, or, if that is less than an hour
  // and a half away, a couple of hours from whenever the page opens.
  let promised = new Date();
  promised.setHours(17, 30, 0, 0);
  if (promised.getTime() - Date.now() < 90 * 60_000) {
    promised = new Date(Date.now() + 120 * 60_000);
    promised.setMinutes(Math.ceil(promised.getMinutes() / 15) * 15, 0, 0);
  }
  $('#app-promised-at', view).setAttribute(
    'label',
    `Promised for ${promised.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`,
  );
  const timer = $('#app-promised', view);
  timer.setAttribute('datetime', promised.toISOString());
  void ready(timer).then(() => timer.start());

  for (const button of $$('[data-order-tubes]', view)) button.addEventListener('click', orderTubes);
  $('[data-count-again]', view).addEventListener('click', () => {
    for (const time of $$('empty-tortilla-card empty-tortilla-relative-time', view)) {
      time.setAttribute('datetime', new Date().toISOString());
    }
    toast({ heading: 'Stock counted', description: 'Nothing has moved since the last count.' });
  });
  $('[data-go="services"]', view).addEventListener('click', () => {
    const puncture = services.find((service) => service.id === 'puncture');
    if (puncture) puncture.paused = true;
    go('services');
    toast({
      variant: 'warning',
      heading: 'Puncture repair paused',
      description: 'Switch it back on from its card.',
    });
  });

  refreshJobs();
}
