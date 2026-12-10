// # wall   . floor   (space) chasm   ~ water   = bridge bud   % thorns   D sun door
// P start  E exit    m memory shard

export type Color = 'white' | 'blue' | 'green' | 'red';

export interface Level {
  name: string;
  colors: Color[];
  orbs: number;
  hint: string;
  rows: string[];
}

export const LEVELS: Level[] = [
  {
    name: 'Cold Water',
    colors: ['white', 'blue'],
    orbs: 0,
    hint: 'Blue light freezes water.',
    rows: [
      '#########',
      '#..~~~..#',
      '#P.~~~.E#',
      '#..~~~m.#',
      '#########',
    ],
  },
  {
    name: 'Roots and Rime',
    colors: ['blue', 'green'],
    orbs: 0,
    hint: 'Green light grows bridges. Switch while standing on rock.',
    rows: [
      '#########',
      '#P.~~.  #',
      '####.#==#',
      '#   .~~.#',
      '# m==..E#',
      '#########',
    ],
  },
  {
    name: 'Leave a Light',
    colors: ['blue', 'green'],
    orbs: 1,
    hint: 'You cannot change colour on the ice. Let an orb hold it frozen.',
    rows: [
      '##########',
      '#P.~~==.E#',
      '##########',
    ],
  },
  {
    name: 'Light on Ice',
    colors: ['blue', 'red'],
    orbs: 1,
    hint: 'An orb can rest on the ice itself.',
    rows: [
      '#########',
      '#P.~%~.E#',
      '#########',
    ],
  },
  {
    name: 'Sun Door',
    colors: ['blue', 'green', 'red'],
    orbs: 1,
    hint: 'The sun door wakes under red and green light together.',
    rows: [
      '###########',
      '#P..~~....#',
      '#########.#',
      '#E..D.....#',
      '###########',
    ],
  },
  {
    name: 'Heart of the Cave',
    colors: ['blue', 'green', 'red'],
    orbs: 2,
    hint: 'Two orbs, three colours. Take one back when you need it again.',
    rows: [
      '##########',
      '#P.~%~.. #',
      '#######=##',
      '#E.D.%=..#',
      '######m###',
      '##########',
    ],
  },
];
