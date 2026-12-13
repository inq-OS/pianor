/**
 * Importer faults kept as real cases (ft_Y_04, rule "Every importer fix brings the case that broke"): each is a picture
 * of the real print and the reading Audiveris made of it, trimmed, in `tests/fixtures/musicxml/real/`, with what the
 * print says. CI checks the stored reading through the importer (`realCases.test.ts`); the maintainer's computer reads
 * the picture again with Audiveris and checks the same truth (`real-cases-cli.ts`).
 */
import type { Chart } from '../../src/core/chart/index.ts';
import type { ScoreMarks } from '../../src/core/import/musicxml.ts';
import { guessedDots, heldFor, lostMeasures, unprintedKeys } from '../corpus/bookImport.ts';

export const REAL_CASE_DIR = 'tests/fixtures/musicxml/real';

/**
 * One hand's bar as printed: `C5/8 E5/8 G5/4` (eighths and quarters; `/16`, `/2`, `/2.` and so on), a chord `A4+C5/4`,
 * a rest `r/4` (where the hand is silent; compared as silence). Spelled with `b` and `#`. An empty bar is silent.
 */
export type HandBar = string;

export interface RealCase {
  readonly id: string;
  /** The print it comes from, its licence, and the fault the reader made there. */
  readonly source: string;
  readonly license: string;
  readonly fault: string;
  /**
   * What the importer must make of the reading: held with a reason containing `held`, or these printed bars (by
   * printed number, from 1) note for note in each hand named.
   */
  readonly held?: string;
  readonly bars?: Readonly<Record<number, { readonly rh?: HandBar; readonly lh?: HandBar }>>;
  /**
   * The printed bar numbers of the trimmed reading's measures, in order (the stored reading leaves bars out); -1 for a
   * measure the print does not have (one the reader made up).
   */
  readonly excerptBars: readonly number[];
  /** The printed number of the picture's first bar, when it is not 1 (0: the picture opens with a pick-up). */
  readonly pictureFirstBar?: number;
  /**
   * Which movement of the picture's reading is the number, from 1 (default 1): a whole page read as it is in a book
   * import holds the numbers before it too, and a small crop reads worse than the whole page.
   */
  readonly movement?: number;
}

export const REAL_CASES: readonly RealCase[] = [
  {
    id: 'czerny-599-49-8va',
    source: 'Czerny Op. 599 No. 49, typeset edition, IMSLP 856415, page 31',
    license: 'CC0-1.0',
    fault: 'an 8va line from bar 9 continues as "(8)" to bar 15; Audiveris writes the sign without a stop, so the later bars came out an octave low',
    held: 'an 8va sign',
    excerptBars: [9, 14, 15, 16],
  },
  {
    id: 'beyer-101-54-lost-clef',
    source: 'Beyer Op. 101 No. 54, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 41',
    license: 'Public domain',
    fault: 'the left hand changes to the bass clef at bar 5 and the reading has no clef there, so it comes out 21 semitones high, over the right hand, and passed every other check',
    held: 'a clef change the reader lost',
    bars: {
      1: { rh: 'C5/2', lh: 'r/8 C4/8 E4/8 G4/8' },
      4: { rh: 'D5/2', lh: 'r/8 G3/8 B3/8 D4/8' },
    },
    excerptBars: [1, 4, 5, 6],
  },
  {
    id: 'beyer-101-66-false-rest-dot',
    source: 'Beyer Op. 101 No. 66, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 49',
    license: 'Public domain',
    fault: 'the closing eighth rests of bar 20, before the repeat sign, read dotted in both hands, so the bar ran a sixteenth past its 6/8',
    bars: {
      19: { rh: 'A4/8 D5/8 C5/8 B4/8 A4/8 B4/8', lh: 'C3/8 F3/8 A3/8 C3/8 F3/8 G3/8' },
      20: { rh: 'C5/4. C5/8 r/8 r/8', lh: 'C3/8 E3/8 G3/8 C3/8 r/8 r/8' },
    },
    excerptBars: [19, 20],
  },
  {
    id: 'beyer-101-67-false-rest-dot',
    source: 'Beyer Op. 101 No. 67, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 49',
    license: 'Public domain',
    fault: 'the last bar, printed short (three eighths, the opening pick-up being the fourth), has its closing right-hand rest read dotted, so the right hand ran past the left',
    bars: {
      17: { rh: 'E4+C5/4 r/8', lh: 'C4/8 C3/8 C4/8' },
    },
    excerptBars: [17],
    pictureFirstBar: 0,
  },
  {
    id: 'beyer-101-64-late-part',
    source: 'Beyer Op. 101 No. 64, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, pages 47 and 48 (the picture is the two crops one above the other)',
    license: 'Public domain',
    fault: 'the right-hand exercise line at the top of the next page was read as a one-staff part holding measures 17 to 25 only, and laid over the number\'s first bars; in bar 2 the right hand\'s dotted quarter was read with a 6:4 time modification that took its dot away, and the left hand lost its dot',
    bars: {
      1: { rh: 'B5/4 D6/4 D6/4 E6/4', lh: 'B4/4 D5/4 D5/4 E5/4' },
      2: { rh: 'D6/4 B5/4 G5/4. A5/8', lh: 'D5/4 B4/4 G4/4. A4/8' },
      17: { rh: 'B4/4 C5/4 D5/4 C5/4', lh: '' },
      18: { rh: 'B4/4 C5/4 D5/4 C5/4', lh: '' },
    },
    excerptBars: [1, 2, 16, 17, 18],
    pictureFirstBar: 0,
  },
  {
    id: 'beyer-101-51-page-turn-meter',
    source: 'Beyer Op. 101 No. 51, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, pages 40 and 41 (the picture is the two crops one above the other)',
    license: 'Public domain',
    fault: 'the reader writes the 4/4 restated at the top of page 41 (bar 5), which looked like a new number beginning; the index has nothing at that page\'s top (the book cut is checked in tools/corpus/bookImport.test.ts)',
    bars: {
      1: { rh: 'E5/8 F5/8 G5/8 E5/8 C5/8 D5/8 E5/8 C5/8', lh: 'C4/2 E4/2' },
      4: { rh: 'B4/8 C5/8 D5/8 B4/8 C5/2', lh: 'G4/2 E4/8 D4/8 C4/8 G4/8' },
      5: { rh: 'F5/4 D5/4 E5/2', lh: 'B3/8 G4/8 B3/8 G4/8 C4/8 G4/8 C4/8 G4/8' },
    },
    excerptBars: [1, 4, 5, 6],
  },
  {
    id: 'beyer-101-57-false-meter',
    source: 'Beyer Op. 101 No. 57, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 42',
    license: 'Public domain',
    fault: 'the reader wrote a 4/4 at bar 9 (a new system) that the print does not have, in a number in 3/4, which looked like a new number beginning (the book cut is checked in tools/corpus/bookImport.test.ts)',
    bars: {
      8: { rh: 'G4/2.', lh: 'G3/8 B3/8 D4/8 B3/8 G3/4' },
    },
    excerptBars: [1, 8, 9, 10],
  },
  {
    id: 'beyer-101-55-dot-or-rest',
    source: 'Beyer Op. 101 No. 55, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 42',
    license: 'Public domain',
    fault: 'bar 1\'s E lost its dot (bar 2 a dot and a left-hand voice start too); the next note stands over the left hand\'s last eighth, but a lost eighth rest would stand there too (as in Czerny Op. 599 No. 71 bar 10), so the number must be held, not mended',
    held: 'where a hand has no note or rest',
    excerptBars: [1, 2],
  },
  {
    id: 'beyer-101-50-lost-dot',
    source: 'Beyer Op. 101 No. 50, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 40 (the reading is of the whole page)',
    license: 'Public domain',
    fault: 'bar 8\'s dotted half lost its dot, so every key and onset is right and the scorer called all 20 bars right, yet the note is a quarter short (a lost quarter rest would look the same): the hold is right, and the book report now counts note lengths',
    held: 'where a hand has no note or rest',
    bars: {
      7: { rh: 'D5/8 E5/8 G5/8 F5/8 E5/8 D5/8', lh: 'B3/4 D4/4 G4/4' },
      9: { rh: 'D5/8 E5/8 G5/8 F5/8 E5/8 D5/8', lh: 'B3/4 D4/4 G4/4' },
    },
    excerptBars: [1, 7, 8, 9],
  },
  {
    id: 'beyer-101-56-unprinted-key',
    source: 'Beyer Op. 101 No. 56, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 42 (the reading is of the whole page)',
    license: 'Public domain',
    fault: 'the print has no key signature, and the reading puts one flat on the second system (bar 8), so every B from there came out B flat; held only by luck for other faults before',
    held: 'a key the print does not show',
    bars: {
      1: { rh: 'G4/8 D5/8 A4/8 D5/8 B4/8 D5/8', lh: 'G3/2.' },
      2: { rh: 'C5/8 D5/8 B4/8 D5/8 A4/8 D5/8', lh: 'D4/2.' },
    },
    excerptBars: [1, 2, 8, 9],
  },
  {
    id: 'beyer-101-58-closing-pickup',
    source: 'Beyer Op. 101 No. 58, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 43 (the reading is of the whole page)',
    license: 'Public domain',
    fault: 'none in the reading: the last bar has three beats, the one-beat pick-up being the fourth, and the hold took the missing beat for a lost note in both hands because it compared it with a whole bar less the pick-up (tools/corpus/bookImport.test.ts checks it is no longer held)',
    bars: {
      0: { rh: 'G4/4', lh: 'B3/4' },
      1: { rh: 'A4/4 G4/4 C5/4 B4/4', lh: 'C4/4 B3/4 E4/4 D4/4' },
      12: { rh: 'A4/4 A4/4 G4/4', lh: 'D4/4. C4/8 B3/4' },
    },
    excerptBars: [0, 1, 12],
    pictureFirstBar: 0,
  },
  {
    id: 'beyer-101-70-lost-measure',
    source: 'Beyer Op. 101 No. 70, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 50 (the reading is of the whole page)',
    license: 'Public domain',
    fault: 'the print has 8 bars on one system; Audiveris dropped most whole notes and left a measure out, numbering on, so neither the measure numbers nor the two readings showed it; the measures\' widths fall 76 tenths short of the system\'s width',
    held: 'the reader lost a measure',
    bars: {
      1: { rh: 'G4+B4/4 A4+C5/4 B4+D5/4 A4+C5/4' },
    },
    excerptBars: [1, 2, 3, 4, 5, 6, 7],
  },
  {
    id: 'beyer-101-100-false-meter',
    source: 'Beyer Op. 101 No. 100, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 69 (the reading is of the chunk\'s pages, made on the maintainer\'s computer)',
    license: 'Public domain',
    fault: 'a 4/4 the print does not have at bar 9 of a number in 3/8, with the left hand\'s first eighth read dotted, so the bars after it hold 1.75 quarters: the book import took it for another number starting there and cut nothing (tools/corpus/bookImport.test.ts checks the cut); its first bar is misread too',
    held: 'longer than the meter',
    excerptBars: [1, 9, 10],
  },
  {
    id: 'beyer-101-86-lost-8va',
    source: 'Beyer Op. 101 No. 86 (Prima, the pupil\'s part of the duet), C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 61 (the reading is of this crop, made on the maintainer\'s computer)',
    license: 'Public domain',
    fault: 'an 8va line runs over the right hand on every system and Audiveris writes no octave-shift for it at all, so the right hand came out an octave low, on the left hand\'s keys, and the 8va hold had no sign to see',
    held: 'an 8va line the reader lost',
    bars: {
      1: { lh: 'C5/1' },
      3: { lh: 'G5/2 F5/2' },
    },
    excerptBars: [1, 2, 3, 4],
  },
  {
    id: 'beyer-101-84-lost-clef',
    source: 'Beyer Op. 101 No. 84, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 59 (the reading is of this crop, made on the maintainer\'s computer)',
    license: 'Public domain',
    fault: 'the left hand goes to the treble clef for bar 12 and back to the bass at its end; the return is lost, so bars 13 to 17 came out 21 semitones high over the right hand, yet only 17 above the treble bar before, under the old twelfth-jump check',
    held: 'a clef change the reader lost',
    bars: {
      12: { rh: 'r/4 r/8 E5+G5/8 D5+F5/8 C5+E5/8', lh: 'E4+G4/8 D4+F4/8 C4+E4/8 r/4 r/8' },
    },
    excerptBars: [1, 12, 13, 14],
  },
  {
    id: 'beyer-101-80-courtesy-key',
    source: 'Beyer Op. 101 No. 80, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 56 (the picture and the reading are of the whole page)',
    license: 'Public domain',
    fault: 'the courtesy key printed at the end of the first system (to one sharp, after the repeat sign) became a measure of its own with a quarter rest, so the number had 25 bars for 24; the second courtesy key was left out of the widths, its system 40 tenths short, which alone is no lost measure',
    held: 'a courtesy key became a bar',
    bars: {
      8: { rh: 'D5/2 r/4', lh: 'D3/4 F#3+A3/4 F#3+A3/4' },
    },
    excerptBars: [1, 2, 3, 4, 5, 6, 7, 8, -1, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24],
  },
  {
    id: 'beyer-101-scale-staff-key',
    source: 'Beyer Op. 101, the E major scale between Nos 81 and 82, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 57 (the picture and the reading are of the whole page)',
    license: 'Public domain',
    fault: 'the scale has four sharps on both staves; Audiveris gave the left hand two (a key for staff 2 only), so its D sharps and G sharps came out D and G; Nos 82 and 83 showed the same on the maintainer\'s computer',
    held: 'a key the print does not show',
    excerptBars: [1, 8, 9, 10],
  },
  {
    id: 'beyer-101-67-repeat-pickup',
    source: 'Beyer Op. 101 No. 67, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 49 (the reading is of the whole page)',
    license: 'Public domain',
    fault: 'bar 8 closes the first section with a repeat sign and holds three eighths, the pick-up after the sign being the fourth; the hold took its missing eighth in both hands for lost notes (tools/corpus/bookImport.test.ts checks it); this reading also misreads bar 8\'s last left-hand note and makes up a 3/4 at bar 9, so it stays held',
    held: 'where a hand has no note or rest',
    bars: {
      0: { rh: 'G4/8', lh: 'r/8' },
      1: { rh: 'E4+C5/8 G4/8 E4+C5/8 F4+D5/8', lh: 'C4/2' },
    },
    excerptBars: [0, 1, 8, 9],
    pictureFirstBar: 0,
  },
  {
    id: 'czerny-599-59-lost-rest',
    source: 'Czerny Op. 599 No. 59, typeset edition, IMSLP 856415, page 38 (the picture is the whole page, No. 58 above it)',
    license: 'CC0-1.0',
    fault: 'the right hand\'s closing eighth rest in bar 2 is lost; nothing may take a dot there, as the chord before it stands over the left hand\'s ninth note, where it was read',
    bars: {
      2: { rh: 'B4+D5/4 B4+G5/8 r/8', lh: 'G3/32 A3/32 B3/32 C4/32 D4/32 C4/32 B3/32 A3/32 G3/32 D4/32 B3/32 D4/32 G3/32 D4/32 B3/32 D4/32' },
    },
    excerptBars: [1, 2, 3],
    movement: 2,
  },
  {
    id: 'beyer-101-60-split-staves',
    source: 'Beyer Op. 101 No. 60, C. F. Peters (rev. Ruthardt), IMSLP 81208 scan, page 44',
    license: 'Public domain',
    fault: 'the second system (bars 9-16) was read as two one-staff parts beside a piano part of rests',
    bars: {
      8: { rh: 'A4/4 r/4 r/4', lh: 'E4/4 C4/8 B3/8 A3/4' },
      9: { rh: 'C5/8 E5/8 G5/4 E5/4', lh: '' },
      11: { rh: 'D5/8 E5/8 F5/4 D5/4', lh: 'F4/8 E4/8 D4/4 F4/4' },
      12: { rh: 'E5/8 D5/8 C5/4 G5/4', lh: 'G4/8 F4/8 E4/2' },
      17: { rh: 'A4/8 C5/8 E5/4 C5/4', lh: '' },
    },
    excerptBars: [8, 9, 11, 12, 17],
  },
  {
    id: 'gurlitt-82-19-dot-as-note',
    source: 'Gurlitt Op. 82 No. 19, Kalmus reprint, IMSLP 520318 scan, page 5 (read with pages 2-6 in the cloud job)',
    license: 'Public domain',
    fault: 'the left hand\'s dotted halves on C4 and G4 were read as two halves a step apart: the dot, in the space beside the note head, taken for a second note head, so the bar came out a quarter short with a D4 (or A4) that is not printed',
    bars: {
      7: { rh: 'r/4 C5+E5/4 D5+F5/4', lh: 'C4/2.' },
      9: { rh: 'r/4 C5+E5/4 C5+E5/4', lh: 'C4/2.' },
      10: { rh: 'r/4 C5+E5/4 C5+E5/4', lh: 'C4/2.' },
      12: { rh: 'r/4 D5+F5/4 C5+E5/4', lh: 'C4/2.' },
      13: { rh: 'r/4 B4+D5/4 B4+D5/4', lh: 'G4/2.' },
    },
    excerptBars: [1, 7, 9, 10, 12, 13],
  },
  {
    id: 'gurlitt-82-26-finger-as-note',
    source: 'Gurlitt Op. 82 No. 26, Kalmus reprint, IMSLP 520318 scan, page 7 (read with pages 7-11 in the cloud job)',
    license: 'Public domain',
    fault: 'fingering digits under the left hand\'s notes (the 4 under D3 in bar 1, the 3 under E3 in bar 4) were read as note heads on the end of the stem, an F2 sounding with each',
    bars: {
      1: { rh: 'C5/2 D5/2', lh: 'C3/2 D3/2' },
      4: { rh: 'E5/2 F5/2', lh: 'E3/2 F3/2' },
    },
    excerptBars: [1, 2, 3, 4],
  },
  {
    id: 'gurlitt-82-27-split-run',
    source: 'Gurlitt Op. 82 No. 27, Kalmus reprint, IMSLP 520318 scan, page 7 (read with pages 7-11; No. 26 stands before it on the page)',
    license: 'Public domain',
    fault: 'the four quarters of bars 3 and 5 were read as two voices, the second starting with the second quarter, so two notes sounded together and the bar ended a quarter early; the bar is timed again from where the notes stand (ft_Y_04.AC68)',
    bars: {
      1: { rh: '', lh: 'C3/4 D3/4 E3/4 F3/4' },
      2: { rh: '', lh: 'G3/4 F3/4 E3/4 D3/4' },
      3: { rh: 'C5/4 D5/4 E5/4 F5/4', lh: 'C3/4 r/4 r/2' },
      4: { rh: 'G5/4 E5/4 D5/4 C5/4', lh: '' },
      5: { rh: 'D5/4 r/4 r/2', lh: 'G3/4 A3/4 B3/4 C4/4' },
      6: { rh: '', lh: 'D4/4 C4/4 B3/4 A3/4' },
    },
    excerptBars: [1, 2, 3, 4, 5, 6],
    pictureFirstBar: -15,
  },
  {
    id: 'gurlitt-82-65-dot-or-rest',
    source: 'Gurlitt Op. 82 No. 65, Kalmus reprint, IMSLP 520318 scan, page 22 (read with pages 22-26; No. 64 stands before it on the page)',
    license: 'Public domain',
    fault: 'bar 5 lost the quarter rest between the left hand\'s half and quarter; a lost dot on the half would leave the same gap, and the importer puts the dot back (ft_Y_04.AC68), which is wrong here, so the number must be held; bar 4, read right, stays as read',
    held: 'a dot put back by guess at bar 2',
    bars: {
      4: { rh: 'D4+E4/8 D4+E4/8 D4+E4/8 D4+E4/8 C#4+E4/8 C#4+E4/8 C#4+E4/8 C#4+E4/8', lh: 'A2/2 A1/2' },
    },
    excerptBars: [4, 5],
    pictureFirstBar: -11,
  },
];

const PPQ = 480;

function ticksOf(len: string): number {
  const dotted = len.endsWith('.');
  const base = (PPQ * 4) / Number(dotted ? len.slice(0, -1) : len);
  return dotted ? base * 1.5 : base;
}

/** The stretches of a bar of `length` ticks that `spans` (start, end) leave silent, as `at r ticks`. */
function silences(spans: readonly (readonly [number, number])[], length: number): string[] {
  const out: string[] = [];
  let reached = 0;
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (from > reached) out.push(`${reached} r ${from - reached}`);
    reached = Math.max(reached, to);
  }
  if (length > reached) out.push(`${reached} r ${length - reached}`);
  return out;
}

const byStart = (a: string, b: string): number => Number(a.split(' ')[0]) - Number(b.split(' ')[0]);

/** A hand's printed bar's length in ticks. */
export function printedLength(bar: HandBar): number {
  return bar.split(/\s+/).filter(Boolean).reduce((sum, token) => sum + ticksOf(token.split('/')[1] ?? '4'), 0);
}

/**
 * A hand's printed bar as onset ticks from the bar start with the sorted names sounding there and their length, and
 * where the hand is silent (`r`, rests side by side as one stretch: a rest the reader lost and left as a gap is still
 * silence) up to `length` (the bar's own length when it is left out; an empty bar is silent throughout).
 */
export function expectedOnsets(bar: HandBar, length = printedLength(bar)): string[] {
  const out: string[] = [];
  const spans: [number, number][] = [];
  let at = 0;
  for (const token of bar.split(/\s+/).filter(Boolean)) {
    const [what, len] = token.split('/');
    if (!what || !len) throw new Error(`"${token}" is not note/length`);
    const ticks = ticksOf(len);
    if (what !== 'r') {
      out.push(`${at} ${what.split('+').sort().join('+')} ${ticks}`);
      spans.push([at, at + ticks]);
    }
    at += ticks;
  }
  return [...out, ...silences(spans, length)].sort(byStart);
}

const nameOf = (s: { step: string; alter: number; octave: number }): string => `${s.step}${s.alter < 0 ? 'b'.repeat(-s.alter) : '#'.repeat(s.alter)}${s.octave}`;

/** What a read chart holds in one hand's bar (bar index from 0; the hand is the track id, rh or lh), in the same form. */
export function readOnsets(chart: Chart, barIndex: number, hand: string): string[] {
  const bar = chart.bars[barIndex];
  if (!bar) return ['(no such bar)'];
  const groups = new Map<string, string[]>();
  const spans: [number, number][] = [];
  for (const n of chart.notes) {
    if (n.track !== hand || n.tick < bar.startTick || n.tick >= bar.endTick) continue;
    const key = `${n.tick - bar.startTick} ${n.dur}`;
    groups.set(key, [...(groups.get(key) ?? []), nameOf(n.spelling)]);
    spans.push([n.tick - bar.startTick, n.tick - bar.startTick + n.dur]);
  }
  // a note tied in from the bar before sounds here too
  for (const n of chart.notes) if (n.track === hand && n.tick < bar.startTick && n.tick + n.dur > bar.startTick) spans.push([0, n.tick + n.dur - bar.startTick]);
  const notes = [...groups.entries()].map(([key, names]) => {
    const [at, dur] = key.split(' ');
    return `${at} ${names.sort().join('+')} ${dur}`;
  });
  return [...notes, ...silences(spans, bar.endTick - bar.startTick)].sort(byStart);
}

/**
 * The problems left when a case's truth is held against a reading: none means the importer gets the print right.
 * `barIndexOf` turns a printed bar number into the reading's bar index (the stored excerpt leaves bars out).
 */
export function checkCase(c: RealCase, chart: Chart, marks: ScoreMarks, barIndexOf: (printed: number) => number): string[] {
  const problems: string[] = [];
  if (c.held !== undefined) {
    // a trimmed excerpt skips measure numbers by design, so only a system short of its width counts as a lost measure
    const why = heldFor(chart, '', lostMeasures({ bars: [0, chart.bars.length - 1] }, { shortSystems: marks.shortSystems ?? [], systemStarts: marks.systemStarts, courtesyBars: marks.courtesyBars ?? [] }), (marks.octaveShifts ?? []).map((b) => b + 1), unprintedKeys({ bars: [0, chart.bars.length - 1], chart }, marks), marks.sectionEnds, guessedDots({ bars: [0, chart.bars.length - 1] }, marks));
    if (!why?.includes(c.held)) problems.push(`not held for "${c.held}" (${why ?? 'it would be written'})`);
  }
  for (const [printed, hands] of Object.entries(c.bars ?? {})) {
    // the bar's length first: a false or lost dot or rest makes it longer or shorter than printed
    const index = barIndexOf(Number(printed));
    const read = chart.bars[index];
    const length = Math.max(0, ...[hands.rh, hands.lh].map((h) => (h ? printedLength(h) : 0)));
    // a closing bar printed short (the pick-up's other half) is laid as a whole bar in a whole number's chart, with
    // silence after what is printed: it is held against the print up to the print's length
    const closing = read !== undefined && index === chart.bars.length - 1 && length > 0 && read.endTick - read.startTick > length && !chart.notes.some((n) => n.tick >= read.startTick && n.tick < read.endTick && n.tick + n.dur > read.startTick + length);
    if (read && length > 0 && !closing && read.endTick - read.startTick !== length) problems.push(`bar ${printed}: print ${length} ticks long, read ${read.endTick - read.startTick}`);
    for (const hand of ['rh', 'lh'] as const) {
      const truth = hands[hand];
      if (truth === undefined) continue;
      const want = expectedOnsets(truth, truth.trim() === '' && read ? read.endTick - read.startTick : undefined);
      const got = readOnsets(chart, index, hand).flatMap((x) => {
        const [at, what, dur] = x.split(' ');
        if (!closing || what !== 'r') return [x];
        const cut = Math.min(Number(at) + Number(dur), length) - Number(at);
        return cut > 0 ? [`${at} r ${cut}`] : [];
      });
      if (want.join(', ') !== got.join(', ')) problems.push(`bar ${printed} ${hand}: print [${want.join(', ')}], read [${got.join(', ')}]`);
    }
  }
  return problems;
}
