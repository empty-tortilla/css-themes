// The demo site: an app built from the library (site/preview/app.html), framed, in the theme
// chosen in the header. The stylesheets are linked in demo/index.html.
import { coreVersion } from 'virtual:catalogue';
import './chrome';
import {
  chooseTheme,
  currentTheme,
  follow,
  frameUrl,
  neighbour,
  onThemeChoice,
} from './theme-choice';
import { onThemeChange } from './page';
import '@empty-tortilla/core/components/empty-tortilla-button.js';
import { afterCredit } from './credit';

const frame = document.getElementById('demo-frame') as HTMLIFrameElement;
const stage = document.getElementById('demo-stage')!;
const name = document.getElementById('theme-name')!;
const credit = document.getElementById('theme-credit')!;
const open = document.getElementById('open-frame') as HTMLElement & { href?: string };

function describe() {
  const theme = currentTheme();
  name.textContent = theme.name;
  credit.textContent = [
    theme.summary,
    theme.inspiredBy ? `After ${afterCredit(theme.inspiredBy)}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  open.href = frameUrl('app.html');
  document.title = `${theme.name} · Demo site · empty-tortilla CSS themes`;
}
describe();
onThemeChoice(describe);
onThemeChange(describe);

// The frame is told of a new theme or scheme and swaps its stylesheet in place: the page of
// the app that is open, and whatever was typed into it, stay.
follow(frame, 'app.html', () => ({}));

document.getElementById('theme-prev')!.addEventListener('emptyTortillaButtonClick', () => {
  chooseTheme(neighbour(-1).id);
});
document.getElementById('theme-next')!.addEventListener('emptyTortillaButtonClick', () => {
  chooseTheme(neighbour(1).id);
});
// The arrow keys step through the themes while focus is on the bar's own controls.
document.querySelector('.theme-step')!.addEventListener('keydown', (event) => {
  const key = (event as KeyboardEvent).key;
  if (key === 'ArrowLeft') chooseTheme(neighbour(-1).id);
  else if (key === 'ArrowRight') chooseTheme(neighbour(1).id);
});

// ── Width: the app at a phone's or a tablet's width, to see a theme's small screens.
const widths = document.getElementById('demo-width')!;
widths.addEventListener('emptyTortillaToggleGroupChange', (event) => {
  const [next] = (event as CustomEvent<string[]>).detail;
  if (next !== 'desktop' && next !== 'tablet' && next !== 'phone') {
    event.preventDefault();
    return;
  }
  stage.dataset.width = next;
});

// ── Tab into the frame and focus is in another document: the stage wears the ring.
let tabbing = false;
addEventListener('keydown', (event) => {
  tabbing = event.key === 'Tab';
});
addEventListener('keyup', () => {
  tabbing = false;
});
addEventListener('blur', () => {
  stage.classList.toggle('has-focus', tabbing && document.activeElement === frame);
  tabbing = false;
});
addEventListener('focus', () => stage.classList.remove('has-focus'));

document.querySelector('.foot span')?.append(` For @empty-tortilla/core ${coreVersion}`);
