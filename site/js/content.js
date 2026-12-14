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
  // WhatsApp number in international form, digits only (e.g. '27821234567'). TO CONFIRM with the client.
  // Leave empty and every "Get a free quote" button opens an email; fill it in and they all open WhatsApp
  // with a quote message ready to send, and a WhatsApp line appears under Visit.
  whatsapp: '',
  whatsappText: "Hi Motor Max, I'd like a free quote for my car. Make and model: ",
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

// The team carousel. ALL PLACEHOLDERS: swap in real names, job titles and photos
// (portrait 4:5, at least 800x1000, into assets/team/) when the client sends them.
export const TEAM = [
  { name: '[Name Surname]', role: '[Owner]', photo: 'assets/team/placeholder-1.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
  { name: '[Name Surname]', role: '[Workshop manager]', photo: 'assets/team/placeholder-2.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
  { name: '[Name Surname]', role: '[Mercedes technician]', photo: 'assets/team/placeholder-3.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
  { name: '[Name Surname]', role: '[Auto electrician]', photo: 'assets/team/placeholder-4.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
  { name: '[Name Surname]', role: '[Service advisor]', photo: 'assets/team/placeholder-5.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
  { name: '[Name Surname]', role: '[Mechanic]', photo: 'assets/team/placeholder-6.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
  { name: '[Name Surname]', role: '[Apprentice mechanic]', photo: 'assets/team/placeholder-7.svg', bio: '[Short bio to confirm: years at Motor Max, what they specialise in]' },
];

// Makes Motor Max services, from the brand board in the workshop (photo, 4 Dec 2026), A to Z.
// Logos: current official marks as transparent PNGs in assets/makes/ (from the open car-logos-dataset),
// trimmed and set to one optical size on a 400x240 canvas so they sit evenly in the grid.
export const MAKES = [
  ['alfa-romeo', 'Alfa Romeo'], ['audi', 'Audi'], ['bmw', 'BMW'], ['chevrolet', 'Chevrolet'],
  ['citroen', 'Citroën'], ['fiat', 'Fiat'], ['honda', 'Honda'], ['hyundai', 'Hyundai'],
  ['isuzu', 'Isuzu'], ['land-rover', 'Land Rover'], ['mazda', 'Mazda'], ['mercedes-benz', 'Mercedes-Benz'],
  ['mitsubishi', 'Mitsubishi'], ['nissan', 'Nissan'], ['opel', 'Opel'], ['peugeot', 'Peugeot'],
  ['renault', 'Renault'], ['seat', 'SEAT'], ['smart', 'smart'], ['subaru', 'Subaru'],
  ['suzuki', 'Suzuki'], ['toyota', 'Toyota'], ['volkswagen', 'Volkswagen'], ['volvo', 'Volvo'],
];
