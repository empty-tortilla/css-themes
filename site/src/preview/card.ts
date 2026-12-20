// A theme's specimen: the small framed page a gallery card wears (site/preview/card.html).
// Its markup is in the page; this starts the runtime that loads the components in it, and
// keeps the specimen whole in its frame.
import { markReady, settled } from './runtime';

const spec = document.querySelector<HTMLElement>('.spec')!;
const sheet = document.getElementById('et-theme') as HTMLLinkElement | null;

/** A theme with tall controls would run out of the frame: it is shown whole, a little
    smaller. (`zoom` gives it the room it then needs sideways too, unlike a transform.) */
function fit() {
  spec.style.removeProperty('zoom');
  const room = document.documentElement.clientHeight;
  const tall = spec.scrollHeight;
  if (tall > room) spec.style.setProperty('zoom', String(Math.max(0.6, room / tall)));
}

await settled();
fit();
void document.fonts.ready.then(fit);
// The gallery never changes a specimen's theme, but the scheme and the fonts can move it.
sheet?.addEventListener('load', fit);
addEventListener('message', (event) => {
  if (event.origin === location.origin && event.data?.type === 'et-preview-set') {
    requestAnimationFrame(fit);
  }
});
markReady();
