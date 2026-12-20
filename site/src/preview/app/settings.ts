// Settings: the workshop's form, the one thing here that cannot be undone lightly, and what
// customers see of the workshop: the booking page's picture and the email with a quote.
import { $, give, openOver, toast } from './kit';
import { shopfront } from './pictures';

const EMAIL = `<p>Hello {name},</p>
<p>Here is the quote for <strong>{work}</strong>: <strong>{total}</strong>, parts and labour.</p>
<ul><li>Say yes from the link, or reply to this email.</li><li>Nothing is done before you say yes.</li></ul>
<p>Truing Stand, 42 Mill Lane</p>`;

const NEIGHBOURHOODS = [
  { value: 'old-town', label: 'Old Town', group: 'Central' },
  { value: 'market', label: 'Market Square', group: 'Central' },
  { value: 'station', label: 'Station Quarter', group: 'Central' },
  { value: 'canal', label: 'Canal Side', group: 'Central' },
  { value: 'riverside', label: 'Riverside', group: 'East side' },
  { value: 'mill-hill', label: 'Mill Hill', group: 'East side' },
  { value: 'north-park', label: 'North Park', group: 'West side' },
];

export function setupSettings(view: HTMLElement) {
  give($('#app-neighbourhood', view), { options: NEIGHBOURHOODS, value: 'old-town' });

  // The badge in the card's header says whether what is on screen is what is saved.
  const form = $('#app-settings-form', view);
  const state = $('#app-settings-state', view);
  const mark = (dirty: boolean) => {
    state.setAttribute('label', dirty ? 'Unsaved changes' : 'Saved');
    state.setAttribute('data-tone', dirty ? 'warning' : 'success');
  };
  form.addEventListener('emptyTortillaFormChange', (event) => {
    mark((event as CustomEvent<{ dirty: boolean }>).detail.dirty);
  });
  // While it saves, the form is locked: what is on screen is what is being sent.
  const block = $('#app-settings-block', view);
  form.addEventListener('emptyTortillaFormSubmit', () => {
    block.blocked = true;
    setTimeout(() => {
      block.blocked = false;
      mark(false);
      toast({
        variant: 'success',
        heading: 'Settings saved',
        description: 'Receipts and the booking page follow at once.',
      });
    }, 900);
  });
  form.addEventListener('reset', () => mark(false));

  const dialog = $('#app-close-dialog');
  $('#app-close-season', view).addEventListener('click', () => void openOver(dialog));

  // The booking page: its picture, cropped here, and the email that goes with a quote.
  const cover = $('#app-cover', view);
  cover.setAttribute('src', shopfront());
  cover.addEventListener('emptyTortillaImageCropperChange', () => {
    toast({
      heading: 'The booking page shows the new crop',
      description: 'From the next visit on.',
    });
  });
  const email = $('#app-quote-email', view);
  const saved = $('#app-email-state', view);
  give(email, { value: EMAIL });
  email.addEventListener('emptyTortillaRichTextInput', () => {
    saved.setAttribute('label', 'Not saved');
    saved.setAttribute('data-tone', 'warning');
  });
  $('#app-email-save', view).addEventListener('click', () => {
    saved.setAttribute('label', 'Saved');
    saved.removeAttribute('data-tone');
    toast({
      variant: 'success',
      heading: 'The email is saved',
      description: 'The next quote goes with it.',
    });
  });
}

// The dialog is on the page, not in the view: what confirms it is wired once.
$('#app-close-confirm').addEventListener('click', () => {
  void $('#app-close-dialog').hide();
  toast({
    variant: 'warning',
    heading: 'Truing Stand is closed for the season',
    description: $('#app-close-tell').checked
      ? 'Two customers are being told by email.'
      : 'Nobody has been told: the bookings are only cancelled.',
    actionLabel: 'Open again',
    onAction: () => toast({ variant: 'success', heading: 'Truing Stand is open again' }),
  });
});
