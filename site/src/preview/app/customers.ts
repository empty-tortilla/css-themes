// Customers: the list, and the one picked: what was said, how to reach them, their quote.
import { $, $$, esc, give, ready, toast } from './kit';
import { customers, jobs, money, staff, STATUSES, type Customer, type Message } from './data';
import { refreshJobs } from './today';
import { signature } from './pictures';

let view: HTMLElement | undefined;
let picked = customers[0];

/** The count on the sidebar's Customers: messages nobody has read yet. */
export function countUnread() {
  const unread = customers.reduce((sum, customer) => sum + customer.unread, 0);
  for (const badge of $$('empty-tortilla-badge[data-unread]')) {
    badge.setAttribute('label', String(unread));
    badge.hidden = unread === 0;
  }
}

/** Who on shift a note can be addressed to. */
const ON_SHIFT = staff
  .filter((who) => who.status !== 'offline')
  .map((who) => ({ value: who.name, label: who.name, description: who.role }));

const REPLIES: Record<string, (customer: Customer) => string> = {
  ready: (customer) =>
    `Hi ${customer.name}, your ${customer.bike.toLowerCase()} is ready. We are open until 6.`,
  quote: (customer) =>
    `Hi ${customer.name}, the quote is waiting for your yes: you can sign it from the link.`,
  part: (customer) =>
    `Hi ${customer.name}, a part is on order. It comes on Thursday morning, and the bike is ready that afternoon.`,
  late: (customer) =>
    `Hi ${customer.name}, sorry: your bike is running a day late. Is tomorrow at the same time all right?`,
};

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

/** A message in the log: the layout is on an element inside the item, which the log lays out. */
const message = (said: Message, state = '') => `<li>
  <div class="app-message" data-from="${said.from}">
    <strong>${esc(said.who)}</strong>
    <p class="app-text">${esc(said.text)}</p>
    <span class="app-row" data-state>${
      state ||
      `<empty-tortilla-relative-time datetime="${ago(said.ago)}" unit-style="short"></empty-tortilla-relative-time>`
    }</span>
  </div>
</li>`;

const option = (customer: Customer) => `<empty-tortilla-listbox-option
    value="${customer.id}" label="${esc(customer.name)}, ${esc(customer.bike)}">
    <span><span class="app-option">
      <empty-tortilla-avatar data-size="sm" name="${esc(customer.name)}"></empty-tortilla-avatar>
      <span class="app-lines app-grow">
        <span>${esc(customer.name)}</span>
        <empty-tortilla-text variant="caption">${esc(customer.bike)}</empty-tortilla-text>
      </span>
      <span class="app-slot" data-unread-of="${customer.id}"></span>
    </span></span>
  </empty-tortilla-listbox-option>`;

function markUnread(customer: Customer) {
  const slot = view?.querySelector(`[data-unread-of="${customer.id}"]`);
  if (slot) {
    slot.innerHTML = customer.unread
      ? `<empty-tortilla-badge data-tone="accent" label="${customer.unread}" aria-label="${customer.unread} unread"></empty-tortilla-badge>`
      : '';
  }
  countUnread();
}

/** The quote: what it is for, and whether the customer has said yes. */
async function showQuote(scope: HTMLElement, customer: Customer) {
  const { lines, colour, signed } = customer.quote;
  const total = lines.reduce((sum, line) => sum + line.price, 0);
  $('#app-quote-title', scope).textContent = customer.job
    ? `Quote for job ${customer.job}`
    : `Quote for ${customer.name}`;
  $('#app-quote-total', scope).textContent = money.format(total);
  give($('#app-quote-lines', scope), {
    items: lines.map((line) => ({ term: line.label, description: money.format(line.price) })),
  });
  const respray = $('#app-quote-colour', scope);
  respray.hidden = !colour;
  if (colour) give($('#app-respray', scope), { value: colour });
  $('#app-quote-mark', scope).setAttribute('text', signed ? 'APPROVED' : 'DRAFT');

  const pad = await ready($('#app-quote-sign', scope));
  const approve = $('#app-quote-approve', scope);
  const send = $('#app-quote-send', scope);
  if (signed) {
    // A quote said yes to keeps the signature it was signed with: an image, in the pad's ink.
    const canvas = pad.querySelector('canvas');
    pad.value = signature(canvas ? getComputedStyle(canvas).color : 'currentColor');
    pad.readonly = true;
  } else {
    pad.readonly = false;
    await pad.clear();
  }
  approve.setAttribute('label', signed ? 'Approved' : 'Approve the quote');
  approve.toggleAttribute('disabled', true);
  send.hidden = signed;
}

function show(customer: Customer) {
  if (!view) return;
  const scope = view;
  picked = customer;
  const job = jobs.find((candidate) => candidate.id === customer.job);

  $('#app-who-face', scope).setAttribute('name', customer.name);
  $('#app-who-name', scope).textContent = customer.name;
  $('#app-who-about', scope).setAttribute('label', `${customer.bike}: ${customer.about}`);
  const status = $('#app-who-status', scope);
  const label = job?.status ?? 'Booked';
  const tone = job ? STATUSES[job.status].tone : 'info';
  status.setAttribute('label', label);
  if (tone) status.setAttribute('data-tone', tone);
  else status.removeAttribute('data-tone');
  $('#app-thread', scope).setAttribute('aria-label', customer.name);

  // Messages.
  $('#app-chat-log', scope).innerHTML = customer.messages.map((said) => message(said)).join('');
  void ready($('#app-chat', scope)).then((chat) => chat.scrollToBottom({ behavior: 'auto' }));
  $('#app-composer', scope).setAttribute('placeholder', `Write to ${customer.name}`);
  customer.unread = 0;
  markUnread(customer);

  // Details.
  give($('#app-who-edit-name', scope), { value: customer.name });
  give($('#app-who-edit-bike', scope), { value: customer.bike });
  give($('#app-who-phone', scope), { value: customer.phone });
  give($('#app-who-collect', scope), { value: customer.collect });
  ($('#app-who-limit', scope) as unknown as HTMLInputElement).value = String(customer.limit);
  give($('#app-who-note', scope), { value: customer.note });
  const code = $('#app-who-code', scope);
  const collectable = job?.status === 'Ready to collect';
  give(code, {
    value: '',
    disabled: !collectable,
    invalid: false,
    errorText: undefined,
    helperText: collectable
      ? `Ask for the six digits we texted when the bike was ready. (${customer.name}'s, in this demo: ${customer.code}.)`
      : 'Texted to the customer once the bike is ready to collect.',
  });

  void showQuote(scope, customer);
}

export function setupCustomers(scope: HTMLElement) {
  view = scope;
  const list = $('#app-customers', scope);
  list.innerHTML = customers.map(option).join('');
  for (const customer of customers) markUnread(customer);
  give(list, { value: picked.id });
  list.addEventListener('emptyTortillaListboxChange', (event) => {
    const id = (event as CustomEvent<string | string[]>).detail;
    const customer = customers.find((candidate) => candidate.id === id);
    if (customer) show(customer);
  });

  // Find one by name or by bike: the list follows.
  const find = $('#app-find-customer', scope);
  const named = (customer: Customer) => `${customer.name}, ${customer.bike.toLowerCase()}`;
  void ready(find).then(() => {
    find.suggestions = customers.map(named);
  });
  find.addEventListener('emptyTortillaAutocompleteChange', (event) => {
    const customer = customers.find(
      (candidate) => named(candidate) === (event as CustomEvent<string>).detail,
    );
    if (!customer) return;
    list.value = customer.id;
    show(customer);
  });

  // On a phone the list is over the customer, not beside it.
  const group = $('#app-inbox', scope);
  const phone = matchMedia('(max-width: 40rem)');
  const lay = () => group.setAttribute('orientation', phone.matches ? 'vertical' : 'horizontal');
  phone.addEventListener('change', lay);
  lay();

  // A pull on the list (or its button) asks for new messages: one comes in.
  const refresh = $('#app-customers-refresh', scope);
  refresh.addEventListener('emptyTortillaPullToRefreshRefresh', () => {
    setTimeout(() => {
      const dana = customers.find((customer) => customer.id === 'dana')!;
      dana.messages.push({
        from: 'them',
        who: 'Dana',
        text: 'Is it ready yet? I can come at 5.',
        ago: 0,
      });
      if (picked === dana) show(dana);
      else {
        dana.unread += 1;
        markUnread(dana);
      }
      refresh.refreshing = false;
    }, 900);
  });

  // ── Messages. What is sent shows at once, and says so once it has gone.
  const composer = $('#app-composer', scope);
  const log = $('#app-chat-log', scope);
  composer.addEventListener('emptyTortillaChatComposerSubmit', (event) => {
    const { text, files } = (event as CustomEvent<{ text: string; files: File[] }>).detail;
    const said: Message = { from: 'us', who: 'Lupita', text: text.trim(), ago: 0 };
    if (!said.text && files.length === 0) return;
    if (!said.text) said.text = files.length === 1 ? 'A photo' : `${files.length} photos`;
    picked.messages.push(said);
    log.insertAdjacentHTML(
      'beforeend',
      message(
        said,
        '<empty-tortilla-spinner size="0.875rem" loading-label="Sending"></empty-tortilla-spinner><empty-tortilla-text variant="caption">Sending</empty-tortilla-text>',
      ),
    );
    void composer.clear();
    const sent = log.lastElementChild?.querySelector('[data-state]');
    setTimeout(() => {
      if (sent)
        sent.innerHTML =
          '<empty-tortilla-text variant="caption">Sent, just now</empty-tortilla-text>';
    }, 800);
  });
  const replies = $('#app-replies', scope);
  replies.addEventListener('emptyTortillaMenuSelect', (event) => {
    const value = (event as CustomEvent<{ value: string }>).detail.value;
    void $('#app-replies-pop', scope).hide();
    void composer.insertText(REPLIES[value](picked));
  });

  // ── Details. Each change is kept as it is made.
  give($('#app-who-note', scope), { options: ON_SHIFT });
  $('#app-who-edit-name', scope).addEventListener('emptyTortillaEditableChange', (event) => {
    picked.name = (event as CustomEvent<string>).detail.trim() || picked.name;
    $('#app-who-name', scope).textContent = picked.name;
    toast({ variant: 'success', heading: `Saved as ${picked.name}` });
  });
  $('#app-who-edit-bike', scope).addEventListener('emptyTortillaEditableChange', (event) => {
    picked.bike = (event as CustomEvent<string>).detail.trim() || picked.bike;
    $('#app-who-about', scope).setAttribute('label', `${picked.bike}: ${picked.about}`);
  });
  $('#app-who-phone', scope).addEventListener('emptyTortillaInputMaskComplete', () => {
    toast({
      heading: `${picked.name}'s phone is saved`,
      description: 'Texts about the job go there.',
    });
  });
  $('#app-who-code', scope).addEventListener('emptyTortillaInputOtpComplete', (event) => {
    const code = $('#app-who-code', scope);
    if ((event as CustomEvent<string>).detail !== picked.code) {
      give(code, {
        invalid: true,
        errorText: 'That is not the code we sent. Ask them to read it again.',
      });
      return;
    }
    const job = jobs.find((candidate) => candidate.id === picked.job);
    if (job) {
      job.status = 'Collected';
      job.stage = STATUSES.Collected.stage;
      refreshJobs();
    }
    toast({
      variant: 'success',
      heading: `The code matches: hand the bike to ${picked.name}`,
      description: job ? `Job ${job.id} is collected.` : undefined,
    });
    show(picked);
  });

  // ── The quote. Signed at the counter, then approved; or sent by text to be signed there.
  const pad = $('#app-quote-sign', scope);
  const approve = $('#app-quote-approve', scope);
  pad.addEventListener('emptyTortillaSignaturePadChange', (event) => {
    if (!picked.quote.signed)
      approve.toggleAttribute('disabled', !(event as CustomEvent<string>).detail);
  });
  pad.addEventListener('emptyTortillaSignaturePadClear', () =>
    approve.toggleAttribute('disabled', true),
  );
  approve.addEventListener('click', () => {
    if (picked.quote.signed) return;
    picked.quote.signed = true;
    const job = jobs.find((candidate) => candidate.id === picked.job);
    if (job && job.status === 'Quote sent') {
      job.status = 'Approved';
      refreshJobs();
    }
    toast({
      variant: 'success',
      heading: `${picked.name} said yes to the quote`,
      description: 'The work can start.',
    });
    void showQuote(scope, picked);
    show(picked);
  });
  $('#app-quote-send', scope).addEventListener('emptyTortillaPopconfirmConfirm', () => {
    toast({
      heading: `The quote is on its way to ${picked.name}`,
      description: 'By text, with a link to say yes.',
    });
  });
  $('#app-respray', scope).addEventListener('emptyTortillaColorPickerChange', (event) => {
    picked.quote.colour = (event as CustomEvent<string>).detail;
  });

  show(picked);
}
