// The demo app (site/preview/app.html): a bike workshop's back office, built from the library's
// components and nothing else. The markup is in the page, one <template> per view; this file
// is the app's script: which view is open, what the shell's controls do, and the two forms
// that open over any view. Each view's own wiring is in ./app/<view>.ts.
import { registerIcons } from '@empty-tortilla/core/icons';
import icons from 'virtual:preview-icons';
import { markReady, settled } from './runtime';
import { $, $$, give, go, openOver, ready, stamp, toast } from './app/kit';
import { jobs, money, services, STATUSES } from './app/data';
import { orderTubes, refreshJobs, setupToday } from './app/today';
import { openService, setupServices } from './app/services';
import { setupWorkshop } from './app/workshop';
import { setupSettings } from './app/settings';
import { countUnread, setupCustomers } from './app/customers';
import { openPart, setupParts } from './app/parts';
import { setupHandbook } from './app/handbook';
import { lockScreen, openTorque, startTour } from './app/tools';

// The icons, before any component is defined. (The runtime registers the same set once it
// has fetched it, which on this page is after the shell's forty icons have rendered and
// each has warned that its name is unknown.)
registerIcons(icons as Parameters<typeof registerIcons>[0]);

// ── Views. A view is made from its <template> the first time it is opened, wired before it
// is on the page, and only hidden after that: what was typed into it stays.
const VIEWS: Record<string, (view: HTMLElement) => void | (() => void)> = {
  today: setupToday,
  customers: setupCustomers,
  services: setupServices,
  workshop: setupWorkshop,
  parts: setupParts,
  handbook: setupHandbook,
  settings: setupSettings,
};
const content = document.getElementById('app-content')!;
const open = new Map<string, { view: HTMLElement; title: string; revisit?: () => void }>();

function show(name: string) {
  if (!(name in VIEWS)) name = 'today';
  let entry = open.get(name);
  if (entry) {
    entry.revisit?.();
  } else {
    const template = $(`template[data-view="${name}"]`) as HTMLTemplateElement;
    const view = document.createElement('div');
    view.append(document.importNode(template.content, true));
    stamp(view);
    const revisit = VIEWS[name](view) ?? undefined;
    content.append(view);
    entry = { view, title: template.dataset.title ?? name, revisit };
    open.set(name, entry);
  }
  for (const [key, { view }] of open) view.hidden = key !== name;
  for (const link of $$('a[data-nav]')) {
    if (link.dataset.nav === name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  $('#app-crumb').setAttribute('label', entry.title);
  document.title = `${entry.title} · Truing Stand`;
  scrollTo({ top: 0 });
}
const current = () => location.hash.slice(1);
addEventListener('hashchange', () => show(current()));

// ── The shell.
// Between a phone and a desktop the sidebar is a rail; on a phone it is a sheet instead.
const sidebar = $('#app-sidebar');
const tablet = matchMedia('(max-width: 64rem)');
if (tablet.matches) sidebar.setAttribute('default-collapsed', '');
tablet.addEventListener('change', () => give(sidebar, { collapsed: tablet.matches }));

const sections = $('#app-nav-sheet');
$('#app-open-nav').addEventListener('click', () => void openOver(sections));
sections.addEventListener('click', (event) => {
  if ((event.target as HTMLElement).closest('a[data-nav]')) void sections.hide();
});

// Whatever closes what is open over the page: a Cancel, a Stay open.
for (const closer of $$('[data-close]')) {
  closer.addEventListener('click', () => {
    void closer
      .closest<HTMLElement & { hide(): Promise<void> }>(
        'empty-tortilla-dialog, empty-tortilla-sheet, empty-tortilla-alert-dialog',
      )
      ?.hide();
  });
}

// The command palette: its button, its shortcut (which it publishes as the reader's platform
// writes it), and the search field, which hands over what was typed.
const palette = $('#app-palette');
const search = $('#app-search');
void ready(palette).then(() => {
  if (palette.dataset.shortcut)
    $('#app-palette-keys').setAttribute('label', palette.dataset.shortcut);
});
$('#app-open-palette').addEventListener('click', () => void openOver(palette));
search.addEventListener('emptyTortillaTextFieldSubmit', (event) => {
  palette.inputValue = (event as CustomEvent<string>).detail;
  search.value = '';
  void openOver(palette);
});
palette.addEventListener('emptyTortillaCommandPaletteSelect', (event) => {
  const [command, argument] = (event as CustomEvent<{ value: string }>).detail.value.split(':');
  if (command === 'new-job') void openJob('bike');
  else if (command === 'go') go(argument);
  else if (command === 'tubes') orderTubes();
  else if (command === 'edit') {
    go('services');
    void openService(argument);
  } else if (command === 'part') {
    go('parts');
    void openPart();
  } else if (command === 'torque') void openTorque();
  else if (command === 'tour') void startTour();
  else if (command === 'lock') void lockScreen();
});

$('[data-account]').addEventListener('emptyTortillaDropdownMenuSelect', (event) => {
  const { value } = (event as CustomEvent<{ value: string }>).detail;
  if (value === 'settings') go('settings');
  else if (value === 'lock') void lockScreen();
  else if (value === 'tour') void startTour();
  else if (value === 'shift') {
    toast({
      heading: 'Shift ended at 2:45 pm',
      description: 'Five hours and forty-five minutes, with one break.',
    });
  } else {
    toast({
      heading: 'This is a demo',
      description: 'Signing out would take you to the sign-in page.',
    });
  }
});

// ── A new job: a sheet with a form, from the bar's button, its menu, or the palette.
const sheet = $('#app-job-sheet');
const job = $('#app-job-form');
const KINDS: Record<string, string> = { wheel: 'Wheel only', part: 'Part only' };
give($('#app-job-services'), {
  options: services.map((service) => ({
    value: service.id,
    label: `${service.name}, ${money.format(service.price)}`,
    disabled: service.paused,
  })),
});

async function openJob(kind: string) {
  await ready(job);
  await job.setValues({ kind });
  forBike(kind);
  await openOver(sheet);
}
/** A wheel or a part brought in on its own has no bike to pick. */
function forBike(kind: string | null) {
  $('[name="bike"]', job).toggleAttribute('disabled', kind !== 'bike');
}
job.addEventListener('emptyTortillaRadioGroupChange', (event) => {
  forBike((event as CustomEvent<string | null>).detail);
});
$('#app-new-job').addEventListener('emptyTortillaSplitButtonClick', () => void openJob('bike'));
$('#app-new-job').addEventListener('emptyTortillaSplitButtonSelect', (event) => {
  void openJob((event as CustomEvent<{ value: string }>).detail.value);
});
$('#app-new-job-phone').addEventListener('emptyTortillaFabClick', () => void openJob('bike'));
$('#app-job-send').addEventListener('click', () => void job.submit());

job.addEventListener('emptyTortillaFormSubmit', (event) => {
  const values = (event as CustomEvent<{ values: Record<string, unknown> }>).detail.values;
  const picked = [values.services].flat().flatMap((entry) => String(entry ?? '').split(','));
  const booked = services.filter((service) => picked.includes(service.id));
  const count = Number(values.count) || 1;
  const id = Math.max(...jobs.map((candidate) => candidate.id)) + 1;
  const arrived = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  jobs.unshift({
    id,
    bike: KINDS[String(values.kind)] ?? String(values.bike),
    work: booked.map((service) => service.name).join(', '),
    mechanic: 'Lupita',
    arrived: arrived.toLowerCase(),
    price: booked.reduce((sum, service) => sum + service.price, 0) * count,
    status: 'Checked in',
    stage: STATUSES['Checked in'].stage,
  });
  refreshJobs();
  void sheet.hide();
  void job.reset();
  toast({
    variant: 'success',
    heading: `Job ${id} checked in`,
    description: values.rush
      ? 'A rush job: it is at the front of the line.'
      : 'It is under Open jobs.',
  });
});

// ── Start: the view the address names, then the page says it is ready.
stamp(document);
show(current());
refreshJobs();
countUnread();
await settled();
markReady();
