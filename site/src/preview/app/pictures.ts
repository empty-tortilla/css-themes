// The app's pictures. There is no photograph on the page: every picture is drawn here, as an
// SVG the page hands to a component as a `data:` address.

const url = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

const round = (value: number) => Math.round(value * 10) / 10;

/** A wheel, laced with that many spokes, each crossing that many others. */
function wheel(cx: number, cy: number, r: number, spokes: number, cross: number, rim: string) {
  const hub = r * 0.14;
  const lines: string[] = [];
  for (let index = 0; index < spokes; index += 1) {
    const at = (index / spokes) * Math.PI * 2;
    // A crossed spoke leaves the hub at one angle and meets the rim further round, one way or
    // the other by turns: radial (no cross) goes straight out.
    const turn = ((cross * 4 * Math.PI) / spokes) * (index % 2 ? 1 : -1);
    const x1 = cx + Math.cos(at) * hub;
    const y1 = cy + Math.sin(at) * hub;
    const x2 = cx + Math.cos(at + turn) * r * 0.86;
    const y2 = cy + Math.sin(at + turn) * r * 0.86;
    lines.push(`M${round(x1)} ${round(y1)}L${round(x2)} ${round(y2)}`);
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#24211f" stroke-width="${round(r * 0.1)}"/>
    <circle cx="${cx}" cy="${cy}" r="${round(r * 0.88)}" fill="none" stroke="${rim}" stroke-width="${round(r * 0.05)}"/>
    <path d="${lines.join('')}" stroke="#c9ccd1" stroke-width="${round(Math.max(1, r * 0.012))}" fill="none"/>
    <circle cx="${cx}" cy="${cy}" r="${round(hub)}" fill="#8b9097"/>
    <circle cx="${cx}" cy="${cy}" r="${round(hub * 0.4)}" fill="#3a3d42"/>`;
}

/** A wheel on its own, for the handbook's builds. */
export function wheelPicture(spokes: number, cross: number, rim: string, ground: string) {
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="640" height="640">
    <rect width="320" height="320" fill="${ground}"/>
    ${wheel(160, 160, 128, spokes, cross, rim)}
  </svg>`);
}

/** A wheel in the truing stand: the step of the handbook's slideshow says what is marked. */
export function truingPicture(step: number) {
  const grounds = [
    ['#264653', '#2a9d8f'],
    ['#3d405b', '#81b29a'],
    ['#5f0f40', '#9a031e'],
    ['#22333b', '#5e503f'],
  ][step];
  const marks = [
    // The wobble, where the calliper touches.
    '<path d="M566 102a112 112 0 0 1 50 56" stroke="#ffd166" stroke-width="12" fill="none" stroke-linecap="round"/>',
    // The spokes to turn, on the far side of the wobble.
    '<path d="M590 214L520 200M594 172L520 196" stroke="#ffd166" stroke-width="6" stroke-linecap="round"/>',
    // A hop: the rim's high spot, measured from the axle.
    '<path d="M660 120v-28M646 106h28" stroke="#ffd166" stroke-width="8" stroke-linecap="round"/><circle cx="520" cy="200" r="118" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="8 10"/>',
    // The same note all round.
    '<path d="M650 170q16 -16 32 0t32 0M650 206q16 -16 32 0t32 0" stroke="#ffd166" stroke-width="6" fill="none" stroke-linecap="round"/>',
  ][step];
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${grounds[0]}"/><stop offset="1" stop-color="${grounds[1]}"/></linearGradient></defs>
    <rect width="800" height="400" fill="url(#g)"/>
    <path d="M470 400V320h100v80M520 320V78" stroke="#1b1b1b" stroke-width="16" fill="none"/>
    <path d="M520 78h104v16H520z" fill="#1b1b1b"/>
    ${wheel(520, 200, 108, 32, 3, '#d9dde2')}
    <path d="M616 86v44" stroke="#1b1b1b" stroke-width="10"/>
    <circle cx="616" cy="134" r="7" fill="#e76f51"/>
    ${marks}
  </svg>`);
}

/** The workshop's front, for the picture at the top of the booking page. */
export function shopfront() {
  const bikes = [190, 330]
    .map(
      (x) => `<g stroke="#1b1b1b" stroke-width="6" fill="none">
        <circle cx="${x}" cy="300" r="44"/><circle cx="${x + 110}" cy="300" r="44"/>
        <path d="M${x} 300l40-70h50l20 70M${x + 40} 230l-8-20h-16M${x + 90} 230l6-18h18M${x + 55} 300l35-70"/>
      </g>`,
    )
    .join('');
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 400" width="1920" height="800">
    <rect width="960" height="400" fill="#bcd4e6"/>
    <rect y="350" width="960" height="50" fill="#8d8f93"/>
    <rect x="60" y="40" width="840" height="310" fill="#e9d8a6"/>
    <rect x="60" y="40" width="840" height="64" fill="#1f5a43"/>
    <text x="480" y="84" text-anchor="middle" font-family="sans-serif" font-size="34" font-weight="700" letter-spacing="6" fill="#f4f1de">TRUING STAND</text>
    <rect x="110" y="140" width="420" height="160" fill="#5c7a89"/>
    <rect x="600" y="140" width="130" height="210" fill="#7f5539"/>
    <circle cx="710" cy="250" r="6" fill="#e9d8a6"/>
    <rect x="770" y="140" width="90" height="120" fill="#5c7a89"/>
    ${bikes}
  </svg>`);
}

/** A signature, as one that was stored would come back: an image in the pad's own ink. */
export function signature(ink: string) {
  const strokes = [
    'M38 112 C52 40 84 34 76 96 S104 132 126 84 S150 58 162 100 S188 124 206 92 S232 66 246 100 S292 118 352 82',
    'M226 60 L262 52',
  ];
  return url(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 160" width="400" height="160" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${strokes.map((d) => `<path d="${d}"/>`).join('')}</svg>`,
  );
}
