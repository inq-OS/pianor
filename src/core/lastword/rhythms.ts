/** The rhythms a song of "The last word" is sung in (ft_1_85 rule 2), from the plainest: each states the note values it asks. Pure. */
import type { Rhythm } from './song.ts';

const e = 240, q = 480, long = 720, h = 960, dotted = 1440;
const four = { num: 4, den: 4 }, three = { num: 3, den: 4 };

/**
 * How a song in quick notes or in three beats goes, by the kinds of its lines: 0 says, 1 answers, 2 runs on without a stop,
 * 3 comes to rest. The student has every second line, so the fullest ones are theirs, and theirs is the line in which the
 * beginning comes back.
 */
const FORM = [0, 2, 0, 3, 1, 0, 2, 3];

/**
 * The rhythms a song can have. One rhythm on every line was read as a stamp, so all but the first have the four kinds of
 * `FORM`. In quarters and halves on six keys the tune has to carry the song, and it does so best with lines of the same
 * length: other plans were tried and read worse (ft_1_85, "How good the songs are").
 */
export const RHYTHMS: readonly Rhythm[] = [
  { id: 'walk', values: ['quarter', 'half'], meter: four, lines: [[q, q, q, q, q, q, h], [h, q, q, q, q, h]], order: [0, 0, 1, 0] },
  {
    id: 'waltz', values: ['quarter', 'half', 'dottedHalf'], meter: three, order: FORM,
    lines: [[h, q, h, q, q, q, q, dotted], [q, q, q, dotted, q, q, q, dotted], [h, q, q, q, q, h, q, q, q, q], [h, q, q, q, q, dotted, dotted]],
  },
  {
    id: 'run', values: ['eighth', 'quarter', 'half'], meter: four, order: FORM,
    lines: [[q, e, e, q, q, q, q, h], [h, q, e, e, q, q, h], [q, e, e, q, q, q, e, e, q, q], [q, e, e, q, q, h, h]],
  },
  {
    id: 'rock', values: ['eighth', 'quarter', 'half'], meter: four, order: FORM,
    lines: [[q, e, e, q, e, e, q, q, h], [q, q, h, q, e, e, h], [h, q, e, e, q, e, e, q, q], [q, e, e, q, q, h, h]],
  },
  {
    id: 'skip', values: ['eighth', 'quarter', 'half'], meter: four, order: FORM,
    lines: [[e, e, q, q, q, q, q, h], [h, e, e, q, q, q, h], [e, e, q, e, e, q, q, q, q, q], [e, e, q, q, q, h, h]],
  },
  {
    id: 'dot', values: ['dottedQuarter', 'eighth', 'quarter', 'half'], meter: four, order: FORM,
    lines: [[long, e, q, q, q, q, h], [h, q, q, long, e, h], [long, e, q, q, q, q, q, q], [long, e, e, e, q, h, h]],
  },
  {
    id: 'turn', values: ['eighth', 'quarter', 'half', 'dottedHalf'], meter: three, order: FORM,
    lines: [[q, e, e, q, h, q, q, q, q, dotted], [h, q, dotted, q, e, e, q, dotted], [q, e, e, q, q, e, e, q, h, q, q, q, q], [q, e, e, q, h, q, dotted, dotted]],
  },
];
