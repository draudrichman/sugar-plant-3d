/* The recipes, as data: one drug each. Every fantasy ingredient stands for a side effect
 * (it goes into the dish) or a contraindication (it must never reach the table).
 * The demo has one recipe, written from the client's Ethambutol list; the full game
 * would author all 145 the same way. */

export const RECIPES = [
  {
    drug: 'Ethambutol',
    dish: 'Elf-Thambutol Christmas Roast',
    blurb: 'An antitubercular drug. Watch the eyes!',
    // side effects: each one is cooked into the roast at one of the prep steps
    sides: {
      plates: { name: 'Empty Christmas dinner plates', means: 'Loss of appetite' },
      stuffing: { name: 'Green stomach stuffing', means: 'Nausea and vomiting' },
      knot: { name: 'Knotted elf stomach', means: 'Abdominal pain' },
      glaze: { name: 'Red bumpy skin glaze', means: 'Rash and itching' },
      nerves: { name: 'Inflamed optic nerves', means: 'Optic neuritis' },
      gravy: { name: 'Red-green mixed gravy', means: 'Color vision impairment' },
      toes: { name: 'Swollen elf toes', means: 'Hyperuricemia and gout' },
      fingers: { name: 'Electric-blue elf fingers', means: 'Peripheral neuropathy' },
      ornaments: { name: 'Cloudy eyeball ornaments', means: 'Blurred vision or vision loss' },
    },
    // contraindications: they get caught and set aside, never cooked
    never: {
      eyeStuffing: { name: 'Damaged eyeball stuffing', means: 'Preexisting optic neuritis' },
      present: { name: 'Allergy Christmas present', means: 'Ethambutol hypersensitivity' },
      pudding: { name: 'Blindfolded eyeball pudding', means: 'Inability to report visual changes' },
    },
    // the prep steps, in order, and which ingredients each one uses
    steps: [
      { kind: 'chop', title: 'Chopping', items: ['stuffing', 'knot'] },
      { kind: 'stuff', title: 'Mixing', items: ['toes', 'fingers', 'nerves'], decoy: 'eyeStuffing' },
      { kind: 'roast', title: 'Roasting', items: ['glaze'] },
      { kind: 'plate', title: 'Plating', items: ['plates', 'gravy', 'ornaments'], decoy: 'present' },
      { kind: 'check', title: 'The Table Check' },
    ],
  },
]
