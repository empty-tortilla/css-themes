// Workshop: the day's bookings, the stands by bay, what the bench takes next, who is on
// shift, and closing the till.
import { $, esc, give, toast, type Component } from './kit';
import { bookingsOn, isoDay, jobs, staff, stands, type Person, type Stand } from './data';
import { openTorque } from './tools';

const person = (who: Person) => `
  <div class="app-person">
    <empty-tortilla-status indicator status="${who.status}" status-label="${esc(who.statusLabel)}">
      <empty-tortilla-avatar data-size="sm" name="${esc(who.name)}"></empty-tortilla-avatar>
    </empty-tortilla-status>
    <div class="app-lines app-who">
      <span>${esc(who.name)}</span>
      <empty-tortilla-text variant="caption">${esc(who.role)}, ${esc(who.statusLabel.toLowerCase())}</empty-tortilla-text>
    </div>
    <empty-tortilla-text variant="caption">${esc(who.hours)}</empty-tortilla-text>
  </div>`;

function showStand(view: HTMLElement, stand: Stand) {
  $('#app-stand-name', view).setAttribute('label', `${stand.name}, up to ${stand.holds} kg`);
  const state = $('#app-stand-state', view);
  state.setAttribute('label', stand.state);
  if (stand.tone) state.setAttribute('data-tone', stand.tone);
  else state.removeAttribute('data-tone');
  give($('#app-stand-facts', view), {
    items: [
      { term: 'Bike', description: stand.bike },
      { term: 'On since', description: stand.since },
      { term: 'Mechanic', description: stand.mechanic },
      { term: 'Work', description: stand.work },
      { term: 'Price', description: stand.price },
    ],
  });
  for (const action of view.querySelectorAll<Component>('[data-stand-action]')) {
    action.toggleAttribute('disabled', stand.price === '$0.00');
    action.dataset.stand = stand.name;
  }
}

export function setupWorkshop(view: HTMLElement) {
  const onShift = staff.filter((who) => who.status !== 'offline');
  $('#app-shift-faces', view).innerHTML = onShift
    .map((who) => `<empty-tortilla-avatar name="${esc(who.name)}"></empty-tortilla-avatar>`)
    .join('');

  // ── Bookings. The scheduler says where a booking was dropped; moving it is the page's.
  const bookings = $('#app-bookings', view);
  give(bookings, { events: bookingsOn() });

  // Another day, from the month beside it: the scheduler goes there, and says what it holds.
  const days = $('#app-days', view);
  const toToday = $('#app-back-to-today', view);
  const today = isoDay();
  const year = new Date().getFullYear();
  give(days, {
    value: today,
    minDate: today,
    disabledDates: [`${year}-12-25`, `${year}-12-26`, `${year + 1}-01-01`],
  });
  const showDay = (day: string) => {
    const events = bookingsOn(day);
    bookings.date = day;
    bookings.events = events;
    const when =
      day === today
        ? "Today's bookings"
        : `Bookings for ${new Date(`${day}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`;
    $('#app-bookings-title', view).setAttribute('label', when);
    bookings.setAttribute('label', when);
    const booked = events.filter((event) => event.id !== 'lunch').length;
    $('#app-bookings-count', view).setAttribute(
      'label',
      day === today ? '11 bikes booked' : `${booked} ${booked === 1 ? 'booking' : 'bookings'}`,
    );
    toToday.toggleAttribute('disabled', day === today);
  };
  days.addEventListener('emptyTortillaCalendarChange', (event) => {
    const day = (event as CustomEvent<string | null>).detail;
    if (typeof day === 'string') showDay(day);
  });
  toToday.addEventListener('click', () => {
    days.value = today;
    showDay(today);
  });
  bookings.addEventListener('emptyTortillaSchedulerEventMove', (event) => {
    const { detail } = event as CustomEvent<{
      event: { id: string; title: string };
      start: string;
      end: string;
    }>;
    bookings.events = (bookings.events as { id: string }[]).map((booking) =>
      booking.id === detail.event.id
        ? { ...booking, start: detail.start, end: detail.end }
        : booking,
    );
    toast({
      heading: `${detail.event.title} moved`,
      description: 'The customer is told by text.',
    });
  });

  // ── Stands: a tree of bays; the stand that is picked is described beside it.
  const bays = [...new Set(stands.map((stand) => stand.bay))];
  const tree = $('#app-stands', view);
  tree.setAttribute('default-expanded', 'Front bay');
  tree.setAttribute('default-selected', 'stand-3');
  tree.innerHTML = bays
    .map(
      (bay) => `<empty-tortilla-tree-item value="${bay}" label="${bay}">
        <empty-tortilla-icon slot="icon" icon="lucide:warehouse" size="16"></empty-tortilla-icon>
        ${stands
          .filter((stand) => stand.bay === bay)
          .map(
            (
              stand,
            ) => `<empty-tortilla-tree-item value="${stand.id}" label="${esc(stand.name)}, ${esc(stand.state.toLowerCase())}">
              <empty-tortilla-icon slot="icon" icon="lucide:bike" size="16"></empty-tortilla-icon>
            </empty-tortilla-tree-item>`,
          )
          .join('')}
      </empty-tortilla-tree-item>`,
    )
    .join('');
  tree.addEventListener('emptyTortillaTreeChange', (event) => {
    const picked = stands.find(
      (stand) => stand.id === (event as CustomEvent<string | null>).detail,
    );
    if (picked) showStand(view, picked);
  });
  showStand(
    view,
    stands.find((stand) => stand.id === 'stand-3')!,
  );
  $('[data-torque]', view).addEventListener('click', () => void openTorque());

  // ── What the bench takes next: the open jobs, in the order the counter has put them.
  const queue = $('#app-queue', view);
  const waiting = jobs.filter((job) => job.stage === 'open');
  queue.innerHTML = waiting
    .map(
      (
        job,
      ) => `<empty-tortilla-reorder-item value="${job.id}" label="Job ${job.id}, ${esc(job.bike.toLowerCase())}">
        <div class="app-lines">
          <span>#${job.id} · ${esc(job.bike)}</span>
          <empty-tortilla-text variant="caption">${esc(job.work)}, ${esc(job.mechanic)}</empty-tortilla-text>
        </div>
      </empty-tortilla-reorder-item>`,
    )
    .join('');
  const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
  queue.addEventListener('emptyTortillaReorderChange', (event) => {
    const { value, to } = (event as CustomEvent<{ value: string; to: number }>).detail;
    toast({
      heading: `Job ${value} is ${PLACES[to] ?? `number ${to + 1}`} in line`,
      description: to === 0 ? 'It goes on the next stand that comes free.' : undefined,
    });
  });

  for (const action of view.querySelectorAll<Component>('[data-stand-action]')) {
    action.addEventListener('click', () => {
      toast(
        action.dataset.standAction === 'bill'
          ? {
              variant: 'success',
              heading: `The bill for ${action.dataset.stand} is sent`,
              description: 'By text, with a link to pay before collection.',
            }
          : {
              heading: `Pick a free stand for the bike on ${action.dataset.stand}`,
              description: 'Stand 8 and Stand 10 are free.',
            },
      );
    });
  }

  // ── Who is on shift, by station.
  $('#app-shifts', view).innerHTML = (['Bench', 'Counter', 'Wheels'] as const)
    .map((station) => {
      const people = staff.filter((who) => who.station === station);
      const here = people.filter((who) => who.status !== 'offline').length;
      return `<empty-tortilla-accordion-item value="${station}" trigger-text="${station}: ${here} on shift">
        <div slot="content" class="app-people">${people.map(person).join('')}</div>
      </empty-tortilla-accordion-item>`;
    })
    .join('');

  // ── Closing the till, a step at a time.
  const stepper = $('#app-till', view);
  const back = $('#app-till-back', view);
  const next = $('#app-till-next', view);
  let step = 1;
  const last = 3;
  const show = () => {
    stepper.step = step;
    $('#app-till-progress', view).setAttribute('value', String(step));
    $('#app-till-badge', view).setAttribute('label', `Step ${step + 1} of ${last + 1}`);
    back.toggleAttribute('disabled', step === 0);
    next.setAttribute('label', step === last ? 'Print the report' : 'Next step');
  };
  stepper.addEventListener('emptyTortillaStepperChange', (event) => {
    step = (event as CustomEvent<number>).detail;
    show();
  });
  back.addEventListener('click', () => {
    step = Math.max(0, step - 1);
    show();
  });
  next.addEventListener('click', () => {
    if (step === last) {
      $('#app-till-progress', view).setAttribute('value', String(last + 1));
      toast({
        variant: 'success',
        heading: 'The till balances',
        description: 'The report is printing at the counter.',
      });
      return;
    }
    step += 1;
    show();
  });
}
