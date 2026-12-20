// What Truing Stand knows today: the jobs, the services, the workshop. An app would fetch these.

export type Stage = 'open' | 'bench' | 'done';
export type Tone = 'accent' | 'success' | 'warning' | 'danger' | 'info' | '';

export interface Job {
  [key: string]: unknown;
  id: number;
  bike: string;
  work: string;
  mechanic: string;
  arrived: string;
  price: number;
  /** What the badge says, and the tab the job is under. */
  status: string;
  stage: Stage;
}

/** A status, its badge's tone, and the tab it belongs to. */
export const STATUSES: Record<string, { tone: Tone; stage: Stage }> = {
  'Checked in': { tone: 'info', stage: 'open' },
  'Quote sent': { tone: 'warning', stage: 'open' },
  Approved: { tone: 'accent', stage: 'open' },
  'On the stand': { tone: 'warning', stage: 'bench' },
  'Part on order': { tone: 'warning', stage: 'bench' },
  'Test ride': { tone: 'accent', stage: 'bench' },
  'Ready to collect': { tone: 'success', stage: 'done' },
  Collected: { tone: '', stage: 'done' },
  Cancelled: { tone: 'danger', stage: 'done' },
};

const job = (
  id: number,
  bike: string,
  work: string,
  mechanic: string,
  arrived: string,
  price: number,
  status: string,
): Job => ({ id, bike, work, mechanic, arrived, price, status, stage: STATUSES[status].stage });

export const jobs: Job[] = [
  job(431, 'Cargo bike', 'Full service', 'Rosa', '2:38 pm', 145, 'Checked in'),
  job(430, 'Road bike', 'Tune-up, new chain', 'Toño', '2:30 pm', 95, 'Approved'),
  job(429, 'Mountain bike', 'Tune-up, fork service', 'Inés', '1:30 pm', 140, 'Quote sent'),
  job(428, 'Wheel only', 'Wheel true, two spokes', 'Memo', '1:05 pm', 40, 'Checked in'),
  job(427, 'City bike', 'Safety check, new tyres', 'Lupita', '12:40 pm', 85, 'Approved'),
  job(426, 'E-bike', 'E-bike service, brake pads', 'Inés', '11:55 am', 150, 'Quote sent'),
  job(425, 'Part only', 'Fork service', 'Memo', '11:30 am', 75, 'Checked in'),
  job(424, 'Folding bike', 'Puncture repair, both wheels', 'Toño', '10:50 am', 30, 'On the stand'),
  job(423, 'Blue road bike', 'Gear tune, new derailleur', 'Toño', '10:15 am', 110, 'Part on order'),
  job(422, 'Green city bike', 'Overhaul', 'Rosa', '9:05 am', 260, 'On the stand'),
  job(421, 'Gravel bike', 'Brake bleed, front and rear', 'Inés', 'Thu 4:40 pm', 90, 'Test ride'),
  job(420, 'Touring bike', 'Full service', 'Rosa', 'Thu 10:10 am', 145, 'Ready to collect'),
  job(
    419,
    "Kids' 20-inch",
    'Safety check, new brake pads',
    'Lupita',
    'Thu 9:30 am',
    40,
    'Ready to collect',
  ),
  job(418, 'Road bike', 'Puncture repair', 'Toño', 'Wed 5:20 pm', 15, 'Collected'),
  job(417, "Kids' 16-inch", 'Safety check', 'Lupita', 'Wed 3:15 pm', 20, 'Collected'),
  job(416, 'Mountain bike', 'Tubeless setup', 'Memo', 'Wed 11:40 am', 60, 'Collected'),
  job(415, 'E-bike', 'Brake pads, both wheels', 'Inés', 'Tue 4:05 pm', 50, 'Collected'),
  job(414, 'Wheel only', 'Wheel true', 'Memo', 'Tue 2:50 pm', 30, 'Cancelled'),
];

export const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export type Group = 'tuneups' | 'wheels' | 'brakes';

export interface Service {
  id: string;
  name: string;
  group: Group;
  price: number;
  description: string;
  /** 0 (30 min) to 4 (a day), as `TIMES` says. */
  time: number;
  rating: number;
  reviews: number;
  tags: { label: string; icon?: string; tone?: Tone }[];
  includes: string[];
  guarantee: string;
  /** The latest time in the day the job can start and still be done that day. */
  latest: string;
  staffPick?: boolean;
  paused?: boolean;
}

export const GROUPS: Record<Group, string> = {
  tuneups: 'Tune-ups',
  wheels: 'Wheels',
  brakes: 'Brakes',
};

const sameDay = { label: 'Same day', icon: 'lucide:timer', tone: 'success' as Tone };
const partsIn = { label: 'Parts included', icon: 'lucide:package-check', tone: 'success' as Tone };
const bookAhead = { label: 'Book ahead', icon: 'lucide:calendar-clock', tone: 'danger' as Tone };

export const services: Service[] = [
  {
    id: 'safety',
    name: 'Safety check',
    group: 'tuneups',
    price: 25,
    description:
      'Brakes, tyres, bolts and lights, checked and set. Nothing is replaced without a call.',
    time: 0,
    rating: 4,
    reviews: 208,
    tags: [sameDay],
    includes: ['sheet'],
    guarantee: 'none',
    latest: '17:00',
  },
  {
    id: 'tune-up',
    name: 'Tune-up',
    group: 'tuneups',
    price: 65,
    description:
      'Gears and brakes adjusted, wheels trued on the bike, the chain cleaned and oiled.',
    time: 1,
    rating: 5,
    reviews: 312,
    tags: [{ label: 'All bikes' }, sameDay],
    includes: ['ride', 'sheet'],
    guarantee: '30',
    latest: '15:00',
    staffPick: true,
  },
  {
    id: 'full',
    name: 'Full service',
    group: 'tuneups',
    price: 145,
    description:
      'Everything in the tune-up, with new cables, a deep clean and every bearing checked.',
    time: 3,
    rating: 5,
    reviews: 156,
    tags: [{ label: 'All bikes' }, partsIn],
    includes: ['wash', 'parts', 'ride', 'sheet'],
    guarantee: '90',
    latest: '11:00',
  },
  {
    id: 'overhaul',
    name: 'Overhaul',
    group: 'tuneups',
    price: 260,
    description:
      'Stripped to the frame, cleaned, every bearing greased or replaced, and built back up.',
    time: 4,
    rating: 5,
    reviews: 91,
    tags: [{ label: 'Weekdays', tone: 'info' }, bookAhead],
    includes: ['wash', 'parts', 'ride', 'sheet'],
    guarantee: 'year',
    latest: '09:00',
  },
  {
    id: 'ebike',
    name: 'E-bike service',
    group: 'tuneups',
    price: 120,
    description: "A tune-up, with the motor brought up to date and the battery's health read out.",
    time: 2,
    rating: 4,
    reviews: 48,
    tags: [{ label: 'E-bikes only', tone: 'info' }],
    includes: ['ride', 'sheet'],
    guarantee: '90',
    latest: '13:00',
    paused: true,
  },
  {
    id: 'kids',
    name: "Kids' bike check",
    group: 'tuneups',
    price: 20,
    description: 'Brakes a small hand can pull, the saddle at the right height, every bolt tight.',
    time: 0,
    rating: 4,
    reviews: 73,
    tags: [sameDay, { label: 'Up to 24 inches' }],
    includes: ['sheet'],
    guarantee: 'none',
    latest: '17:00',
  },
  {
    id: 'puncture',
    name: 'Puncture repair',
    group: 'wheels',
    price: 15,
    description:
      'A new inner tube fitted, and the tyre checked for the glass or thorn that did it.',
    time: 0,
    rating: 4,
    reviews: 241,
    tags: [sameDay, partsIn],
    includes: ['parts'],
    guarantee: 'none',
    latest: '17:30',
  },
  {
    id: 'true',
    name: 'Wheel true',
    group: 'wheels',
    price: 30,
    description: 'Spoke tension evened out on the stand until the rim runs straight and round.',
    time: 1,
    rating: 4,
    reviews: 134,
    tags: [{ label: 'Per wheel', tone: 'info' }],
    includes: [],
    guarantee: '30',
    latest: '16:00',
  },
  {
    id: 'tubeless',
    name: 'Tubeless setup',
    group: 'wheels',
    price: 60,
    description:
      'Rims taped, valves fitted, sealant in, and both tyres seated and checked for leaks.',
    time: 1,
    rating: 4,
    reviews: 119,
    tags: [partsIn],
    includes: ['parts'],
    guarantee: '30',
    latest: '15:00',
  },
  {
    id: 'build',
    name: 'Wheel build',
    group: 'wheels',
    price: 180,
    description:
      'Laced by hand from the hub out, then tensioned, trued and checked again after a ride.',
    time: 3,
    rating: 5,
    reviews: 64,
    tags: [{ label: 'Per wheel', tone: 'info' }, bookAhead],
    includes: ['ride'],
    guarantee: 'year',
    latest: '10:00',
    staffPick: true,
  },
  {
    id: 'pads',
    name: 'Brake pads',
    group: 'brakes',
    price: 35,
    description: 'Worn pads out, new ones bedded in, and the brake set so it bites where you like.',
    time: 0,
    rating: 5,
    reviews: 187,
    tags: [partsIn],
    includes: ['parts', 'ride'],
    guarantee: '30',
    latest: '17:00',
  },
  {
    id: 'bleed',
    name: 'Brake bleed',
    group: 'brakes',
    price: 45,
    description: 'Old fluid out, new fluid in, no air left in the line. The lever goes firm again.',
    time: 1,
    rating: 4,
    reviews: 98,
    tags: [{ label: 'Hydraulic only', tone: 'warning' }],
    includes: ['ride'],
    guarantee: '30',
    latest: '16:00',
  },
];

export const TIMES = ['30 min', '1 hour', '2 hours', 'Half a day', 'A day'];

export interface Stand {
  id: string;
  name: string;
  bay: string;
  /** What it holds, in kilograms. */
  holds: number;
  state: string;
  tone: Tone;
  bike: string;
  since: string;
  mechanic: string;
  work: string;
  price: string;
}

const stand = (
  id: string,
  name: string,
  bay: string,
  holds: number,
  state: string,
  tone: Tone,
  bike = 'Nothing on it',
  since = 'Free',
  mechanic = 'Nobody yet',
  work = 'No work yet',
  price = '$0.00',
): Stand => ({ id, name, bay, holds, state, tone, bike, since, mechanic, work, price });

export const stands: Stand[] = [
  stand(
    'stand-1',
    'Stand 1',
    'Front bay',
    25,
    'Being worked on',
    'success',
    'Folding bike',
    '10:50 am, by Toño',
    'Toño',
    'Puncture repair, both wheels',
    '$30.00',
  ),
  stand(
    'stand-2',
    'Stand 2',
    'Front bay',
    25,
    'Part on order',
    'warning',
    'Blue road bike',
    '10:15 am, by Toño',
    'Toño',
    'Gear tune, new derailleur',
    '$110.00',
  ),
  stand(
    'stand-3',
    'Stand 3',
    'Front bay',
    25,
    'Ready to bill',
    'accent',
    "Kids' 20-inch",
    'Thu 9:30 am, by Lupita',
    'Lupita',
    'Safety check, new brake pads',
    '$40.00',
  ),
  stand(
    'stand-4',
    'Stand 4',
    'Main bay',
    35,
    'Checking in',
    'info',
    'Cargo bike',
    '2:38 pm, by Rosa',
    'Rosa',
    'Full service',
    '$145.00',
  ),
  stand(
    'stand-5',
    'Stand 5',
    'Main bay',
    35,
    'Waiting on a reply',
    'warning',
    'E-bike',
    '11:55 am, by Inés',
    'Inés',
    'E-bike service, brake pads',
    '$150.00',
  ),
  stand(
    'stand-6',
    'Stand 6',
    'Main bay',
    35,
    'Being worked on',
    'success',
    'Green city bike',
    '9:05 am, by Rosa',
    'Rosa',
    'Overhaul',
    '$260.00',
  ),
  stand(
    'stand-7',
    'Stand 7',
    'Main bay',
    35,
    'Waiting on a reply',
    'warning',
    'Mountain bike',
    '1:30 pm, by Inés',
    'Inés',
    'Tune-up, fork service',
    '$140.00',
  ),
  stand('stand-8', 'Stand 8', 'Main bay', 35, 'Free', ''),
  stand(
    'stand-9',
    'Stand 9',
    'Back bay',
    60,
    'Booked for 4:30',
    'info',
    'Road bike, for a fit',
    'Booked for 4:30 pm',
    'Memo',
  ),
  stand('stand-10', 'Stand 10', 'Back bay', 25, 'Free', ''),
];

export interface Person {
  name: string;
  role: string;
  station: 'Bench' | 'Counter' | 'Wheels';
  hours: string;
  status: 'online' | 'away' | 'busy' | 'offline';
  statusLabel: string;
}

export const staff: Person[] = [
  {
    name: 'Rosa Medina',
    role: 'Head mechanic',
    station: 'Bench',
    hours: '8 am to close',
    status: 'busy',
    statusLabel: 'On the overhaul',
  },
  {
    name: 'Toño Rivas',
    role: 'Mechanic',
    station: 'Bench',
    hours: '9 am to close',
    status: 'online',
    statusLabel: 'On shift',
  },
  {
    name: 'Inés Carrillo',
    role: 'Mechanic',
    station: 'Bench',
    hours: '8 am to 4 pm',
    status: 'away',
    statusLabel: 'Out on a test ride',
  },
  {
    name: 'Lupita Reyes',
    role: 'Manager',
    station: 'Counter',
    hours: '9 am to close',
    status: 'online',
    statusLabel: 'On shift',
  },
  {
    name: 'Chayo Luna',
    role: 'Front desk',
    station: 'Counter',
    hours: '10 am to close',
    status: 'online',
    statusLabel: 'On shift',
  },
  {
    name: 'Beto Salas',
    role: 'Counter and parts',
    station: 'Counter',
    hours: '10 am to 3 pm',
    status: 'online',
    statusLabel: 'On shift',
  },
  {
    name: 'Memo Ortiz',
    role: 'Wheel builder',
    station: 'Wheels',
    hours: '11 am to close',
    status: 'online',
    statusLabel: 'On shift',
  },
  {
    name: 'Camila Soto',
    role: 'Apprentice',
    station: 'Wheels',
    hours: 'Off today',
    status: 'offline',
    statusLabel: 'Off today',
  },
];

/** A day as the scheduler and the calendar write it: `YYYY-MM-DD`, in local time. */
export const isoDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** That many days from today, at a time of day: `YYYY-MM-DDTHH:mm`. */
export const dayAt = (days: number, time: string) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${isoDay(date)}T${time}`;
};

/** The bookings of a day, as the scheduler wants them. Today's are the real ones; any other
 *  day gets a few of the usual kind, so the week looks lived in. */
export function bookingsOn(day = isoDay()) {
  const at = (time: string) => `${day}T${time}`;
  const lunch = {
    id: 'lunch',
    title: 'Lunch',
    subtitle: 'Everyone, in the back',
    start: at('12:30'),
    end: at('13:15'),
  };
  if (day !== isoDay()) {
    const usual = [
      { title: 'Two tune-ups', subtitle: 'Stand 8', start: '09:30', end: '11:00', cat: 4 },
      {
        title: 'Wheel build',
        subtitle: 'One rear wheel, with Memo',
        start: '10:00',
        end: '11:30',
        cat: 6,
      },
      {
        title: 'Brake bleed',
        subtitle: 'Front and rear, Stand 2',
        start: '11:00',
        end: '12:00',
        cat: 2,
      },
      { title: 'Full service', subtitle: 'A touring bike', start: '14:00', end: '16:00', cat: 5 },
      { title: 'Bike fit', subtitle: 'Stand 9, with Memo', start: '16:00', end: '17:30', cat: 8 },
      {
        title: 'E-bike service',
        subtitle: 'Battery out first',
        start: '15:00',
        end: '16:30',
        cat: 3,
      },
    ];
    const seed = Number(day.slice(-2));
    const picked = usual.filter((_, index) => (index + seed) % 3 !== 0);
    return [
      lunch,
      ...picked.map((booking, index) => ({
        id: `${day}-${index}`,
        title: booking.title,
        subtitle: booking.subtitle,
        start: at(booking.start),
        end: at(booking.end),
        color: `var(--et-cat-${booking.cat})`,
      })),
    ];
  }
  return [
    {
      id: 'count',
      title: 'Stock count',
      subtitle: 'Tubes, pads, cables',
      start: at('09:00'),
      end: at('10:00'),
      color: 'var(--et-cat-2)',
    },
    lunch,
    {
      id: 'dana',
      title: 'Dana, two bikes',
      subtitle: 'Tune-ups, Stand 8',
      start: at('10:00'),
      end: at('11:30'),
      color: 'var(--et-cat-4)',
    },
    {
      id: 'club',
      title: "Kids' club, 8 bikes",
      subtitle: 'Safety checks, at the front',
      start: at('15:00'),
      end: at('17:00'),
      color: 'var(--et-cat-5)',
    },
    {
      id: 'fit',
      title: 'Omar, bike fit',
      subtitle: 'Stand 9, with Memo',
      start: at('16:30'),
      end: at('18:00'),
      color: 'var(--et-cat-8)',
    },
    {
      id: 'build',
      title: 'Wheel build',
      subtitle: 'Two wheels, for Sofía',
      start: at('14:00'),
      end: at('15:30'),
      color: 'var(--et-cat-6)',
    },
  ];
}

// ── Customers: the people whose bikes are in, by first name, and what has been said.

export interface Message {
  from: 'them' | 'us';
  /** Who wrote it: the customer, or someone in the workshop. */
  who: string;
  text: string;
  /** Minutes ago. */
  ago: number;
}

export interface Customer {
  id: string;
  name: string;
  bike: string;
  /** The job the bike is under, when it has one. */
  job?: number;
  /** What the bike is in for, said the way the counter says it. */
  about: string;
  /** Ten digits; the field writes them as a phone number. */
  phone: string;
  /** Dollars of work that can be done without calling first. */
  limit: number;
  collect: string;
  /** The six digits texted to the customer once the bike is ready. */
  code: string;
  note: string;
  unread: number;
  messages: Message[];
  quote: {
    lines: { label: string; price: number }[];
    /** A respray's colour, as a hex. */
    colour?: string;
    signed: boolean;
  };
}

export const customers: Customer[] = [
  {
    id: 'sofia',
    name: 'Sofía',
    bike: 'Steel road frame',
    about: 'Wheel build and a respray, booked for 2 pm',
    phone: '5550142271',
    limit: 40,
    collect: dayAt(6, '11:00'),
    code: '',
    note: '@Memo Ortiz 32 spokes, three-cross, both wheels. She rides with a loaded rack.',
    unread: 2,
    messages: [
      {
        from: 'them',
        who: 'Sofía',
        text: 'Hi! Is the green on your colour card a dark green or more of a teal?',
        ago: 190,
      },
      {
        from: 'us',
        who: 'Memo',
        text: 'Dark, nearly a racing green. We can match any colour you send us, too.',
        ago: 172,
      },
      {
        from: 'them',
        who: 'Sofía',
        text: 'Then the dark one, please. And can the wheels be ready the same week?',
        ago: 31,
      },
      {
        from: 'them',
        who: 'Sofía',
        text: 'I can sign the quote when I drop the frame off.',
        ago: 29,
      },
    ],
    quote: {
      lines: [
        { label: 'Wheel build, two wheels', price: 360 },
        { label: 'Strip and respray the frame', price: 220 },
        { label: 'Fit the wheels, tyres and tubes', price: 25 },
      ],
      colour: '#1f5a43',
      signed: false,
    },
  },
  {
    id: 'omar',
    name: 'Omar',
    bike: 'Mountain bike',
    job: 429,
    about: 'Tune-up and a fork service',
    phone: '5550178834',
    limit: 25,
    collect: dayAt(1, '17:00'),
    code: '',
    note: '@Inés Carrillo The fork knocks on the way down. He would like the seals done if they are worn.',
    unread: 1,
    messages: [
      {
        from: 'us',
        who: 'Inés',
        text: 'Your quote is ready: $140 for the tune-up and the fork service.',
        ago: 64,
      },
      { from: 'them', who: 'Omar', text: 'Does that include new seals?', ago: 12 },
    ],
    quote: {
      lines: [
        { label: 'Tune-up', price: 65 },
        { label: 'Fork service, lowers', price: 75 },
      ],
      signed: false,
    },
  },
  {
    id: 'ruth',
    name: 'Ruth',
    bike: 'E-bike',
    job: 426,
    about: 'E-bike service and brake pads',
    phone: '5550193310',
    limit: 50,
    collect: dayAt(1, '10:00'),
    code: '',
    note: 'Battery is in the cabinet by the door.',
    unread: 1,
    messages: [
      {
        from: 'us',
        who: 'Inés',
        text: 'The quote is $150, pads included. We keep the battery in a fire cabinet overnight.',
        ago: 140,
      },
      {
        from: 'them',
        who: 'Ruth',
        text: 'Is it safe to leave it with you until tomorrow?',
        ago: 20,
      },
    ],
    quote: {
      lines: [
        { label: 'E-bike service', price: 120 },
        { label: 'Brake pads, both wheels', price: 30 },
      ],
      signed: false,
    },
  },
  {
    id: 'dana',
    name: 'Dana',
    bike: 'Road bike',
    job: 430,
    about: 'Tune-up and a new chain',
    phone: '5550126648',
    limit: 30,
    collect: dayAt(0, '17:30'),
    code: '',
    note: '@Toño Rivas The back brake squeals: pads are fine to fit, she said yes.',
    unread: 0,
    messages: [
      {
        from: 'them',
        who: 'Dana',
        text: 'Could you look at the back brake too? It squeals.',
        ago: 300,
      },
      {
        from: 'us',
        who: 'Toño',
        text: 'Will do. Pads are $30 fitted, if it needs them.',
        ago: 290,
      },
      { from: 'them', who: 'Dana', text: 'Go ahead.', ago: 285 },
    ],
    quote: {
      lines: [
        { label: 'Tune-up', price: 65 },
        { label: 'Chain, 11-speed, fitted', price: 30 },
      ],
      signed: true,
    },
  },
  {
    id: 'nadia',
    name: 'Nadia',
    bike: 'Green city bike',
    job: 422,
    about: 'Overhaul, running a day late',
    phone: '5550161907',
    limit: 60,
    collect: dayAt(1, '10:00'),
    code: '',
    note: '@Rosa Medina The bottom bracket was seized: she knows, and it is in the price.',
    unread: 0,
    messages: [
      {
        from: 'us',
        who: 'Rosa',
        text: 'Sorry, the overhaul is running late: the bottom bracket was seized. Ready tomorrow at 10?',
        ago: 95,
      },
      { from: 'them', who: 'Nadia', text: 'Tomorrow is fine. Thanks for telling me.', ago: 80 },
    ],
    quote: {
      lines: [
        { label: 'Overhaul', price: 230 },
        { label: 'Bottom bracket, threaded', price: 30 },
      ],
      signed: true,
    },
  },
  {
    id: 'teo',
    name: 'Teo',
    bike: 'Touring bike',
    job: 420,
    about: 'Full service, ready to collect',
    phone: '5550150482',
    limit: 40,
    collect: dayAt(0, '18:00'),
    code: '482915',
    note: '',
    unread: 0,
    messages: [
      {
        from: 'us',
        who: 'Rosa',
        text: 'Your touring bike is ready. Show the code we just texted you at the counter.',
        ago: 50,
      },
      { from: 'them', who: 'Teo', text: 'Great, I will come by after work.', ago: 44 },
    ],
    quote: {
      lines: [{ label: 'Full service', price: 145 }],
      signed: true,
    },
  },
];

// ── Parts: what is on the shelves.

export interface Part {
  [key: string]: unknown;
  id: string;
  name: string;
  /** The group, then what it is within it: the path the cascader picks. */
  path: string[];
  shelf: string;
  stock: number;
  /** At or under this many, it is running low. */
  low: number;
  price: number;
}

/** The groups a part can be in, for the table's column and the filters. */
export const PART_GROUPS: Record<string, string> = {
  drivetrain: 'Drivetrain',
  brakes: 'Brakes',
  wheels: 'Wheels',
  cables: 'Cables',
  bearings: 'Bearings',
  lights: 'Lights',
};

const part = (
  id: string,
  name: string,
  path: string,
  shelf: string,
  stock: number,
  low: number,
  price: number,
): Part => ({ id, name, path: path.split('/'), shelf, stock, low, price });

export const parts: Part[] = [
  part('chain-11', 'Chain, 11-speed', 'drivetrain/chains/11', 'A2', 6, 3, 32),
  part('chain-12', 'Chain, 12-speed', 'drivetrain/chains/12', 'A2', 4, 3, 45),
  part('cassette', 'Cassette, 11 to 32', 'drivetrain/cassettes', 'A3', 2, 2, 58),
  part('pads-disc', 'Brake pads, disc, a pair', 'brakes/pads/disc', 'B1', 11, 4, 18),
  part('pads-rim', 'Brake pads, rim, a pair', 'brakes/pads/rim', 'B1', 9, 4, 12),
  part('oil', 'Mineral oil, 100 ml', 'brakes/fluid', 'B2', 5, 2, 9),
  part('tube-700', 'Inner tube, 700c', 'wheels/tubes/700', 'C1', 3, 8, 7),
  part('tube-29', 'Inner tube, 29-inch', 'wheels/tubes/29', 'C1', 12, 6, 8),
  part('tyre-city', 'Tyre, 700 by 32, city', 'wheels/tyres', 'C2', 7, 4, 34),
  part('spokes', 'Spokes, 2 mm, a box of 36', 'wheels/spokes', 'C3', 2, 1, 40),
  part('sealant', 'Tubeless sealant, a litre', 'wheels/sealant', 'C3', 2, 1, 28),
  part('cable-gear', 'Gear cable', 'cables/gear', 'D1', 25, 10, 4),
  part('cable-brake', 'Brake cable', 'cables/brake', 'D1', 8, 10, 5),
  part('bb', 'Bottom bracket, threaded', 'bearings', 'D2', 3, 2, 26),
  part('light', 'Front light, USB', 'lights', 'E1', 6, 3, 25),
];

/** What has come in and gone out, newest first, a page at a time. */
export const MOVES = [
  ['In', 'Forty inner tubes, 29-inch', 'From the wholesaler', 'Today, 9:10 am'],
  ['Out', 'Chain, 11-speed', 'Job 430, Dana', 'Today, 2:31 pm'],
  ['Out', 'Brake pads, disc, two pairs', 'Job 426, Ruth', 'Today, 1:55 pm'],
  ['Out', 'Bottom bracket, threaded', 'Job 422, Nadia', 'Today, 11:20 am'],
  ['Out', 'Inner tube, 700c', 'Job 424', 'Today, 10:58 am'],
  ['In', 'Two cassettes, 11 to 32', 'From the wholesaler', 'Yesterday, 4:00 pm'],
  ['Out', 'Tubeless sealant, a cup', 'Job 416', 'Yesterday, 11:40 am'],
  ['Out', 'Gear cable, three', 'Jobs 417 and 418', 'Yesterday, 3:15 pm'],
  ['In', 'Spokes, a box of 36', 'From the wholesaler', 'Tuesday, 9:30 am'],
  ['Out', 'Brake pads, rim, a pair', 'Job 419', 'Tuesday, 9:50 am'],
  ['Out', 'Tyre, 700 by 32, two', 'Job 427', 'Tuesday, 12:45 pm'],
  ['In', 'Six front lights', 'From the wholesaler', 'Monday, 10:00 am'],
].map(([way, what, where, when]) => ({ way, what, where, when }));

/** What can go on the counter's display, where customers see it. */
export const DISPLAY = [
  ['light', 'Front light, USB'],
  ['rear-light', 'Rear light, USB'],
  ['bell', 'Bell'],
  ['bottle', 'Bottle cage'],
  ['lock', 'D-lock'],
  ['tube', 'Inner tube, 700c'],
  ['levers', 'Tyre levers'],
  ['tool', 'Multi-tool'],
  ['kit', 'Puncture kit'],
  ['pump', 'Mini pump'],
  ['oil', 'Chain oil'],
  ['guards', 'Mudguards (too big for the counter)'],
];
