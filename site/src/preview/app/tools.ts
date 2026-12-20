// What any page can open: the tour of the bar, the torque chart, and the lock on the screen.
import { $, $$, hush, ready, toast } from './kit';

const phone = matchMedia('(max-width: 40rem)');

// ── The tour. Its steps point at the bar, and on a phone some of the bar is elsewhere: the
// sections are behind a button, a new job is the button in the corner.
const TARGETS: Record<string, () => [string, string?]> = {
  sections: () =>
    phone.matches ? ['#app-open-nav', 'bottom-start'] : ['#app-sidebar nav', 'right-start'],
  palette: () => ['#app-open-palette', 'bottom-end'],
  bell: () => ['.app-bell', 'bottom-end'],
  'new-job': () =>
    phone.matches ? ['#app-new-job-phone', 'top-end'] : ['#app-new-job', 'bottom-end'],
};

export async function startTour() {
  const tour = $('#app-tour');
  for (const step of $$('empty-tortilla-tour-step', tour)) {
    const [target, placement] = TARGETS[step.dataset.target!]();
    step.setAttribute('target', target);
    if (placement) step.setAttribute('placement', placement);
  }
  hush();
  scrollTo({ top: 0 });
  await (await ready(tour)).start(0);
}
$('#app-tour').addEventListener('emptyTortillaTourFinish', () => {
  toast({ heading: 'That is the bar', description: 'The handbook has the rest.' });
});

// ── The torque chart: a window that stays open over the page, in the corner under the bar.
const torque = $('#app-torque');
const knob = $('#app-torque-knob');

export async function openTorque() {
  await ready(torque);
  const width = Math.min(300, innerWidth - 32);
  const top = $('.app-top').getBoundingClientRect().bottom + 12;
  await torque.resizeTo(width, Math.min(420, innerHeight - top - 16));
  await torque.moveTo(innerWidth - width - 16, top);
  await torque.show();
}
$('#app-torque-part').addEventListener('emptyTortillaSelectChange', (event) => {
  knob.value = Number((event as CustomEvent<string>).detail);
});
$('[data-torque-close]').addEventListener('click', () => void torque.hide());

// ── The lock on the counter's screen. The page under it is inert, and the keyboard stays in
// the box until a PIN opens it.
const lock = $('#app-lock');
const trap = $('#app-lock-trap');
const pin = $('#app-pin');
const shell = $('.app-shell');

export async function lockScreen() {
  hush();
  lock.hidden = false;
  shell.inert = true;
  await ready(trap);
  trap.active = true;
  await (await ready(pin)).setFocus();
}

function unlock() {
  if (String(pin.value ?? '') !== '2468') {
    pin.invalid = true;
    pin.errorText = 'That is not a PIN of anyone on shift.';
    return;
  }
  trap.active = false;
  lock.hidden = true;
  shell.inert = false;
  pin.value = '';
  pin.invalid = false;
  pin.errorText = undefined;
}
$('#app-unlock').addEventListener('click', unlock);
pin.addEventListener('emptyTortillaPasswordInputSubmit', unlock);
