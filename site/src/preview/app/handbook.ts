// Handbook: how the workshop does things. The contents follow the reader down the page.
import { $, $$, esc, give } from './kit';
import { truingPicture, wheelPicture } from './pictures';
import { openTorque, startTour } from './tools';

const BUILDS = [
  {
    title: 'Road, lighter riders',
    spokes: 24,
    cross: 0,
    rim: '#b3261e',
    ground: '#f3e9dc',
    text: 'Twenty-four at the front, laced radial; twenty-eight two-cross at the back. Under 75 kg, on roads with few potholes.',
  },
  {
    title: 'Road, everyone else',
    spokes: 32,
    cross: 3,
    rim: '#2c3e50',
    ground: '#e8eef1',
    text: 'Thirty-two, three-cross. The wheel we build most.',
  },
  {
    title: 'Touring',
    spokes: 36,
    cross: 3,
    rim: '#1f5a43',
    ground: '#edf2e6',
    text: 'Thirty-six, three-cross, both wheels, on a rim with eyelets. For panniers, a tent, and roads nobody has mended.',
  },
  {
    title: 'Cargo bikes',
    spokes: 36,
    cross: 4,
    rim: '#8e5b2d',
    ground: '#f6ecdf',
    text: "Thirty-six, with the thickest spokes we stock. Ask what goes in the box: two children are not a week's shopping.",
  },
  {
    title: "Kids' bikes",
    spokes: 20,
    cross: 1,
    rim: '#d35400',
    ground: '#fdf0e1',
    text: 'Twenty, one-cross. They get dropped more than they get ridden.',
  },
  {
    title: 'Track and fixed gear',
    spokes: 28,
    cross: 2,
    rim: '#34495e',
    ground: '#eceff4',
    text: 'Twenty-eight, two-cross at the back, where the legs push and brake. The front can go radial.',
  },
];

// What each bolt is done up to, and what goes on its thread first.
const TORQUE: [part: string, thread: string, nm: string][] = [
  ['Stem bolts', 'Carbon paste', '5'],
  ['Seatpost clamp, carbon', 'Carbon paste', '5.5'],
  ['Disc rotor bolts', 'Threadlock', '6'],
  ['Brake calliper', 'Threadlock', '8'],
  ['Crank arm bolts', 'Grease', '13'],
  ['Pedals', 'Grease', '35'],
  ['Cassette lockring', 'Grease', '40'],
];

const CODE = `<!-- Truing Stand's booking button: it opens the booking page over the site. -->
<script src="https://truingstand.example/book.js" defer></script>
<div data-truing-stand-booking data-language="en"></div>`;

export function setupHandbook(view: HTMLElement) {
  $('[data-tour]', view).addEventListener('click', () => void startTour());
  $('[data-torque]', view).addEventListener('click', () => void openTorque());

  // The slideshow's pictures, and the builds', drawn here.
  for (const slide of $$('[data-step]', view)) {
    slide.setAttribute('src', truingPicture(Number(slide.dataset.step)));
    slide.setAttribute('alt', 'A wheel in the truing stand, the calliper beside its rim');
  }
  $('#app-builds', view).innerHTML = BUILDS.map(
    (build) => `<empty-tortilla-card>
      <div class="app-stack">
        <empty-tortilla-aspect-ratio ratio="1">
          <empty-tortilla-image
            src="${wheelPicture(build.spokes, build.cross, build.rim, build.ground)}"
            alt="A wheel of ${build.spokes} spokes, ${build.cross ? `${build.cross}-cross` : 'radial'}"
            show-skeleton
          ></empty-tortilla-image>
        </empty-tortilla-aspect-ratio>
        <strong>${esc(build.title)}</strong>
        <p class="app-text">${esc(build.text)}</p>
      </div>
    </empty-tortilla-card>`,
  ).join('');

  give($('#app-widget-code', view), { code: CODE });

  // A table row only survives the parser inside a table or a template: the rows are parsed in
  // one and put in the table's frame.
  const end = 'style="text-align: end"';
  const rows = document.createElement('template');
  rows.innerHTML = `<thead slot="header"><tr><th scope="col">Part</th><th scope="col">On the thread</th><th scope="col" ${end}>Nm</th></tr></thead>
    <tbody>${TORQUE.map(([part, thread, nm]) => `<tr><th scope="row">${part}</th><td>${thread}</td><td ${end}>${nm}</td></tr>`).join('')}</tbody>`;
  $('#app-torque-table', view).append(rows.content);

  // The contents stay in view under the bar while the article scrolls, where they stand
  // beside it; over the article, on a narrow page, they stay where they are.
  const pin = $('#app-toc-pin', view);
  const toc = $('#app-toc', view);
  const beside = matchMedia('(width >= 62rem)');
  const place = () => {
    const under = Math.ceil($('.app-top').getBoundingClientRect().height) + 16;
    give(pin, { offset: under, disabled: !beside.matches });
    give(toc, { scrollOffset: under + 8 });
  };
  beside.addEventListener('change', place);
  place();
}
