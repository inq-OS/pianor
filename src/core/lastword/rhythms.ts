/** The rhythms a song of "The last word" is sung in (ft_1_85 rule 2), from the plainest: each states the note values it asks. Pure. */
import type { Rhythm } from './song.ts';

const e = 240, q = 480, h = 960, dotted = 1440;
const four = { num: 4, den: 4 }, three = { num: 3, den: 4 };

export const RHYTHMS: readonly Rhythm[] = [
  { id: 'walk', values: ['quarter', 'half'], meter: four, lines: [[q, q, q, q, q, q, h], [h, q, q, q, q, h]], order: [0, 0, 1, 0] },
  { id: 'waltz', values: ['quarter', 'half', 'dottedHalf'], meter: three, lines: [[q, q, q, h, q, q, q, q, dotted], [h, q, h, q, q, q, q, dotted]], order: [0, 1, 0, 1] },
  { id: 'run', values: ['eighth', 'quarter', 'half'], meter: four, lines: [[q, e, e, q, q, q, q, h]], order: [0] },
  { id: 'rock', values: ['eighth', 'quarter', 'half'], meter: four, lines: [[q, e, e, q, e, e, q, q, h]], order: [0] },
  { id: 'skip', values: ['eighth', 'quarter', 'half'], meter: four, lines: [[e, e, q, e, e, q, q, q, h]], order: [0] },
];
