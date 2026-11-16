/* The orders. Set 1 is the client's first doc, "Want / Have × Volume = mL" (10 questions).
   Each order: the drug, what the healer ordered (want), what the bottle holds (have, per vol mL),
   and her answer. The game works the answer out itself as well and warns if the two differ. */

export const SETS = [
  {
    n: 1,
    name: 'The Syrup Counter',
    topic: 'Want / Have × Volume',
    formula: ['Want', 'Have', 'Volume'],
    unit: 'mL',
    tool: 'cup',
    orders: [
      { drug: 'Amoxicillin', want: [250, 'mg'], have: [125, 'mg'], vol: 5, answer: 10 },
      { drug: 'Acetaminophen', want: [480, 'mg'], have: [160, 'mg'], vol: 5, answer: 15 },
      { drug: 'Cephalexin', want: [375, 'mg'], have: [250, 'mg'], vol: 5, answer: 7.5 },
      { drug: 'Ibuprofen', want: [150, 'mg'], have: [100, 'mg'], vol: 5, answer: 7.5 },
      { drug: 'Prednisolone', want: [18, 'mg'], have: [15, 'mg'], vol: 5, answer: 6 },
      { drug: 'Azithromycin', want: [300, 'mg'], have: [200, 'mg'], vol: 5, answer: 7.5 },
      { drug: 'Diphenhydramine', want: [37.5, 'mg'], have: [12.5, 'mg'], vol: 5, answer: 15 },
      { drug: 'Lactulose', want: [20, 'g'], have: [10, 'g'], vol: 15, answer: 30 },
      { drug: 'Furosemide', want: [30, 'mg'], have: [10, 'mg'], vol: 1, answer: 3 },
      { drug: 'Gabapentin', want: [450, 'mg'], have: [250, 'mg'], vol: 5, answer: 9 },
    ],
  },
  // the rest of her sets, shown on the title as the stations still to come
  { n: 2, name: 'The Conversion Cabinet', topic: 'g · mg · mcg, then mL', soon: true },
  { n: 3, name: 'The Weighing Scale', topic: 'lb → kg, mg/kg', soon: true },
  { n: 4, name: 'The IV Pump', topic: 'mL/hr', soon: true },
  { n: 5, name: 'The Clock Tower', topic: 'infusion & finish time', soon: true },
  { n: 6, name: 'The Drip Chamber', topic: 'gtt/min', soon: true },
  { n: 7, name: 'The Steady Drip', topic: 'mg/min → mL/hr', soon: true },
  { n: 8, name: 'The Critical Cauldron', topic: 'mcg/kg/min → mL/hr', soon: true },
];

/** Rounds like a nurse writes a dose: up to 2 decimals, no trailing zeros. */
export const tidy = (x) => String(Math.round(x * 100) / 100);

/** The worked steps for an order, in her doc's layout. */
export function steps(o) {
  const ratio = o.want[0] / o.have[0];
  return [
    `${tidy(o.want[0])} ${o.want[1]} ÷ ${tidy(o.have[0])} ${o.have[1]} × ${o.vol} mL`,
    `= ${tidy(ratio)} × ${o.vol}`,
    `= ${tidy(ratio * o.vol)} mL`,
  ];
}

for (const s of SETS)
  for (const o of s.orders ?? []) {
    const mine = Math.round((o.want[0] / o.have[0]) * o.vol * 100) / 100;
    if (mine !== o.answer) console.warn(`Set ${s.n}, ${o.drug}: her answer ${o.answer}, worked out ${mine}`);
  }
