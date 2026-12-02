// All site copy lives here. Facts are taken from motormaxcc.co.za (30 Nov 2026).
// Anything in [brackets] is a placeholder still to confirm with the client.

export const SITE = {
  name: 'Motor Max Car Clinic',
  phone: '041 585 1116',
  phoneHref: 'tel:+27415851116',
  email: 'info@motormaxcc.co.za',
  emailHref: 'mailto:info@motormaxcc.co.za?subject=Enquiry%20about%20Motor%20Max%20from%20website',
  address: ['11 Rink Street', 'Central, Gqeberha'],
  mapQuery: '11 Rink Street, Port Elizabeth, South Africa',
  facebook: 'https://www.facebook.com/MotorMaxCC',
  hours: '[Trading hours to confirm]',
};

// The walk-around. Each angle carries the services Motor Max does in that part of the car.
export const STATIONS = [
  {
    label: 'Front',
    title: 'Under the bonnet.',
    items: ['Engine and head overhauls', 'Timing chains and belts', 'Turbo overhauls and repairs', 'Diagnostics'],
  },
  {
    label: 'Side',
    title: 'Where <span class="red">it</span> meets the road.', // "it" in Motor Max red
    items: ['Brake systems', 'Services and suspensions'],
  },
  {
    label: 'Rear',
    title: 'Power to the wheels.',
    items: ['Gearbox repairs and clutches', 'Mercedes automatic gearbox repairs'],
  },
  {
    label: 'Above',
    title: 'Every wire, every warning light.',
    items: [
      'ABS, airbags and engine management lights',
      'Auto electrical, starter motors and alternators',
      'Car remote keys',
      'Aircon repairs',
    ],
  },
];

// Verbatim from the live site, in its order.
export const SERVICES = [
  'Automotive repairs to all makes and models',
  'Diagnostics',
  'Services and suspensions',
  'Brake systems',
  'Engine and head overhauls',
  'Gearbox repairs and clutches',
  'Timing chains and belts',
  'ABS, airbags and engine management lights',
  'Auto electrical, starter motors and alternators',
  'Turbo overhauls and repairs',
  'Car remote keys',
  'Aircon repairs',
  'Mercedes automatic gearbox repairs',
];
