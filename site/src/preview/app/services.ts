// Services: what the workshop offers, as cards, by group and by page, and the dialog that
// edits one.
import { $, esc, give, openOver, ready, toast, type Component } from './kit';
import { GROUPS, money, services, TIMES, type Group, type Service } from './data';

const PER_PAGE = 6;
let group: Group | 'all' = 'all';
let page = 1;
/** The page's own parts, once the view is on the page. */
let view: HTMLElement | undefined;

const flag = (service: Service) =>
  service.paused
    ? '<empty-tortilla-badge data-variant="primary" data-tone="danger" label="Paused"></empty-tortilla-badge>'
    : service.staffPick
      ? '<empty-tortilla-badge data-tone="accent" label="Staff pick"></empty-tortilla-badge>'
      : '';

const card = (service: Service) => `
  <empty-tortilla-card data-service="${service.id}">
    <div slot="header" class="app-card-head">
      <h2>${esc(service.name)}</h2>
      <span>${money.format(service.price)}</span>
    </div>
    <div class="app-service">
      <div class="app-chips">
        <span class="app-slot" data-flag>${flag(service)}</span>
        <empty-tortilla-chip label="${GROUPS[service.group]}"></empty-tortilla-chip>
        ${service.tags
          .map(
            (tag) => `<empty-tortilla-chip ${tag.tone ? `data-tone="${tag.tone}"` : ''}>
              ${tag.icon ? `<empty-tortilla-icon icon="${tag.icon}" size="14"></empty-tortilla-icon>` : ''}
              ${esc(tag.label)}
            </empty-tortilla-chip>`,
          )
          .join('')}
      </div>
      <p class="app-text">${esc(service.description)}</p>
      <div class="app-rated">
        <empty-tortilla-rating data-size="sm" aria-label="Rated by customers" value="${service.rating}" readonly></empty-tortilla-rating>
        <empty-tortilla-text variant="caption">${service.reviews} reviews, ${TIMES[service.time].toLowerCase()} on the stand</empty-tortilla-text>
      </div>
    </div>
    <div slot="footer" class="app-service-foot">
      <empty-tortilla-switch label="Paused" ${service.paused ? 'checked' : ''}></empty-tortilla-switch>
      <empty-tortilla-button data-size="sm" data-edit label="Edit">
        <empty-tortilla-icon slot="start-icon" icon="lucide:pencil" size="16"></empty-tortilla-icon>
      </empty-tortilla-button>
    </div>
  </empty-tortilla-card>`;

/** The services of the group, the page of them that is open, and how many there are. */
function render() {
  if (!view) return;
  const shown = services.filter((service) => group === 'all' || service.group === group);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  page = Math.min(page, pages);
  const first = (page - 1) * PER_PAGE;
  $('#app-services', view).innerHTML = shown
    .slice(first, first + PER_PAGE)
    .map(card)
    .join('');
  $('#app-service-count', view).setAttribute(
    'label',
    `${first + 1} to ${Math.min(first + PER_PAGE, shown.length)} of ${shown.length} services`,
  );
  const pagination = $('#app-service-pages', view);
  pagination.setAttribute('total-pages', String(pages));
  pagination.setAttribute('page', String(page));
  pagination.hidden = pages === 1;
}

// ── The dialog. It is on the page whatever view is open: the command palette opens it too.
const dialog = $('#app-service-dialog');
const form = $('#app-service-form');
let editing: Service | undefined;

export async function openService(id?: string) {
  editing = services.find((service) => service.id === id);
  const service = editing;
  dialog.setAttribute('heading', service ? 'Edit the service' : 'Add a service');
  await ready(form);
  await form.setValues({
    name: service?.name ?? '',
    group: service?.group ?? (group === 'all' ? 'tuneups' : group),
    price: service?.price ?? 40,
    latest: service?.latest ?? '16:00',
    description: service?.description ?? '',
    time: service?.time ?? 1,
    includes: service?.includes ?? [],
    guarantee: service?.guarantee ?? '30',
  });
  await form.clearErrors();
  await openOver(dialog);
}

const list = (value: unknown) =>
  [value]
    .flat()
    .flatMap((entry) => String(entry ?? '').split(','))
    .filter(Boolean);

form.addEventListener('emptyTortillaFormSubmit', (event) => {
  const values = (event as CustomEvent<{ values: Record<string, unknown> }>).detail.values;
  const edited = {
    name: String(values.name).trim(),
    group: String(values.group) as Group,
    price: Number(values.price) || 0,
    latest: String(values.latest || '16:00'),
    description: String(values.description ?? '').trim(),
    time: Number(values.time) || 0,
    includes: list(values.includes),
    guarantee: String(values.guarantee ?? 'none'),
  };
  if (editing) Object.assign(editing, edited);
  else
    services.unshift({
      id: `service-${services.length}`,
      rating: 0,
      reviews: 0,
      tags: [{ label: 'New', tone: 'info' }],
      ...edited,
    });
  if (!editing) page = 1;
  render();
  void dialog.hide();
  toast({
    variant: 'success',
    heading: `${edited.name} saved`,
    description: 'Customers see it on the booking page now.',
  });
});
$('#app-service-save').addEventListener('click', () => void form.submit());

export function setupServices(scope: HTMLElement) {
  view = scope;
  const filter = $('#app-service-filter', scope);
  const narrow = $('#app-service-group', scope);
  // One choice in two controls: the group on a wide page, the select on a phone.
  const pick = (next: string) => {
    group = next as Group | 'all';
    page = 1;
    give(filter, { value: next });
    give(narrow, { value: next });
    render();
  };
  filter.addEventListener('emptyTortillaToggleGroupChange', (event) => {
    const [next] = (event as CustomEvent<string[]>).detail;
    // One group is always shown: the toggle group does not let go of its last choice.
    if (!next) return event.preventDefault();
    pick(next);
  });
  narrow.addEventListener('emptyTortillaSelectChange', (event) =>
    pick((event as CustomEvent<string>).detail),
  );
  $('#app-service-pages', scope).addEventListener('emptyTortillaPaginationChange', (event) => {
    page = (event as CustomEvent<number>).detail;
    render();
  });
  $('#app-add-service', scope).addEventListener('click', () => void openService());

  const cards = $('#app-services', scope);
  cards.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-edit]'))
      void openService(target.closest<HTMLElement>('[data-service]')?.dataset.service);
  });
  cards.addEventListener('emptyTortillaSwitchChange', (event) => {
    const host = (event.target as HTMLElement).closest<Component>('[data-service]');
    const service = services.find((candidate) => candidate.id === host?.dataset.service);
    if (!service || !host) return;
    service.paused = (event as CustomEvent<boolean>).detail;
    $('[data-flag]', host).innerHTML = flag(service);
    toast(
      service.paused
        ? {
            variant: 'warning',
            heading: `${service.name} is paused`,
            description: 'It is greyed out on the booking page.',
          }
        : { variant: 'success', heading: `${service.name} is back on the booking page` },
    );
  });

  render();
  return render;
}
