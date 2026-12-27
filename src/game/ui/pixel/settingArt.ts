import type { PlaySettings } from '../../../core/judge/playSettings';
import { barNumbersToShow, type BarNumberMode } from '../../../core/layout/barNumbers';
import type { DurationMark } from '../../../core/layout/durationHelp';
import type { StaffSettings } from '../../../core/layout/staffSettings';
import type { LetterCaseChoice } from '../../../core/text/language';
import { createBitmap, type Bitmap } from './bitmap';
import { CAP_HEIGHT, casedText, renderText } from './font';
import { nameIcon } from './iconId';
import type { LearnHands } from '../../../core/learn/plan';
import type { NotePalette } from '../../../core/layout/noteColours';
import { C, NOTE_PALETTE_ART } from './palette';

/**
 * The pictures on the settings buttons: each choice drawn the way the student sees it while playing,
 * mostly a scrap of the staff paper with its notes, so a button needs no word. Original, drawn for this project; the previews
 * chosen from are in the project's art folder. Every picture is SYMBOL_WIDTH x SYMBOL_HEIGHT.
 */
export const SYMBOL_WIDTH = 34;
export const SYMBOL_HEIGHT = 22;

type Canvas = { width: number; height: number; pixels: Uint8Array };

const INK = C.ink;
/** The picture named `setting.<setting>.<choice>` (`iconId.ts`): a sharp screen draws its sharp picture of that name (d338). */
const named = (b: Bitmap, ...key: readonly (string | number | boolean)[]): Bitmap => nameIcon(b, ['setting', ...key].join('.'));
const put = (b: Canvas, x: number, y: number, c: number) => {
  if (x >= 0 && y >= 0 && x < b.width && y < b.height) b.pixels[y * b.width + x] = c;
};
const hline = (b: Canvas, x0: number, x1: number, y: number, c: number = INK) => {
  for (let x = x0; x <= x1; x++) put(b, x, y, c);
};
const vline = (b: Canvas, x: number, y0: number, y1: number, c: number = INK) => {
  for (let y = y0; y <= y1; y++) put(b, x, y, c);
};
const paper = (): Canvas => {
  const b = createBitmap(SYMBOL_WIDTH, SYMBOL_HEIGHT);
  b.pixels.fill(C.cream);
  return b;
};
/** `lines` staff lines from row `top`, `gap` rows apart, from x0 to x1. */
const staff = (b: Canvas, top: number, { x0 = 1, x1 = SYMBOL_WIDTH - 2, lines = 5, gap = 3 } = {}) => {
  for (let i = 0; i < lines; i++) hline(b, x0, x1, top + gap * i);
};
/** A filled note head centred near (x, y) with its stem up on the right, as on the practice staff. */
const note = (b: Canvas, x: number, y: number, c: number = INK, stem = 7) => {
  for (const [dx, dy] of [[0, -1], [1, -1], [2, -1], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1]] as const) put(b, x + dx, y + dy, c);
  vline(b, x + 2, y - stem, y - 1, c);
};
/** Digits 3 x 5, for the scores. */
const DIGITS: Readonly<Record<string, readonly string[]>> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'], '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '##.'],
};
const digits = (b: Canvas, x: number, y: number, value: string, c: number = INK) => {
  [...value].forEach((ch, i) => DIGITS[ch]!.forEach((row, dy) => [...row].forEach((bit, dx) => { if (bit === '#') put(b, x + i * 4 + dx, y + dy, c); })));
};

/** Tempo's timing view: three notes after they were played, plain (off), in the score colours, or with their scores. */
export function scoreSymbol(view: PlaySettings['scoreView']): Bitmap {
  const b = paper();
  const top = view === 'number' ? 8 : 6;
  staff(b, top);
  // green is on time, gold mistimed, red missed: the colours of `scoreColour`
  const colours = view === 'colour' ? [C.leaf, C.gold, C.red] : [INK, INK, INK];
  const scores = ['9', '6', '0'];
  [6, 15, 24].forEach((x, i) => {
    note(b, x, top + 9 - 3 * i, colours[i]);
    if (view === 'number') digits(b, x, 0, scores[i]!);
  });
  return named(b, 'score', view);
}

/** The palette of the played notes (ft_0_05.AC5): four notes, right, right after a wrong key, off the beat and wrong. */
export function notePaletteSymbol(palette: NotePalette): Bitmap {
  const b = paper();
  staff(b, 6);
  const { right, retried, mistimed, wrong } = NOTE_PALETTE_ART[palette];
  [right, retried, mistimed, wrong].forEach((colour, i) => note(b, 4 + 8 * i, 15 - 3 * (i % 2), colour));
  return named(b, 'noteColours', palette);
}

/** Space between the two staves of a two-hand piece: the grand staff with its brace, close together or far apart. */
export function staffGapSymbol(gap: 'short' | 'wide'): Bitmap {
  const b = paper();
  const middle = 11;
  const apart = gap === 'short' ? 4 : 12;
  const upper = middle - Math.floor(apart / 2) - 9;
  const lower = middle + Math.ceil(apart / 2) - 1;
  staff(b, upper, { x0: 5, gap: 2 });
  staff(b, lower, { x0: 5, gap: 2 });
  vline(b, 4, upper, lower + 8);
  for (let y = upper; y <= lower + 8; y++) put(b, 2 + (Math.abs(y - middle) < 2 ? -1 : y === upper || y === lower + 8 ? 1 : 0), y, INK);
  return named(b, 'staffGap', gap);
}

/**
 * Lines of music on the screen: one staff, two, three or four (each scrap thinner, so they stay apart) with their count
 * written at the right end, or all: a page of them with a two-headed arrow its height in blue at that end, as auto bars has one the line's width.
 */
export function linesSymbol(lines: StaffSettings['lines']): Bitmap {
  const b = paper();
  const thin = { x0: 2, x1: SYMBOL_WIDTH - 3, gap: 2 };
  // each scrap starts with its line's bar line, so stacked scraps read as separate lines, not one block of lines
  const scrap = (top: number, count: number, x1 = thin.x1) => {
    staff(b, top, { ...thin, x1, lines: count });
    vline(b, thin.x0, top, top + thin.gap * (count - 1));
  };
  // a count is also written at the right end, where All has its arrow: three and four thin scraps alone look alike
  const counted = (tops: number[], count: number) => {
    tops.forEach((top) => scrap(top, count, SYMBOL_WIDTH - 9));
    digits(b, SYMBOL_WIDTH - 6, Math.floor((SYMBOL_HEIGHT - 5) / 2), String(tops.length));
  };
  if (lines === 1) counted([7], 5);
  else if (lines === 2) counted([1, 12], 5);
  else if (lines === 3) counted([1, 9, 17], 3);
  else if (lines === 4) counted([1, 7, 13, 19], 2);
  else {
    [0, 7, 14].forEach((top) => scrap(top, 4, SYMBOL_WIDTH - 9));
    const x = SYMBOL_WIDTH - 4, top = 1, bottom = SYMBOL_HEIGHT - 2;
    vline(b, x, top, bottom, C.blue);
    for (const d of [1, 2]) {
      for (const y of [top + d, bottom - d]) {
        put(b, x - d, y, C.blue);
        put(b, x + d, y, C.blue);
      }
    }
  }
  return named(b, 'lines', lines);
}

/**
 * When the practice sheet glides on (ft_0_16 rule 11): a window of thin staff scraps with the line played in blue. "hidden"
 * has it at the window's foot with a blue arrow down beside it (the sheet moves once it goes out of sight); a number has
 * it at the top with that many lines under it and the number at the right.
 */
export function followSymbol(follow: 'hidden' | 1 | 2 | 3): Bitmap {
  const b = paper();
  const x1 = SYMBOL_WIDTH - 9;
  const scrap = (top: number, c: number) => {
    for (const dy of [0, 2]) hline(b, 2, x1, top + dy, c);
    vline(b, 2, top, top + 2, c);
  };
  if (follow === 'hidden') {
    [2, 7, 12].forEach((top) => scrap(top, INK));
    scrap(17, C.blue);
    const x = SYMBOL_WIDTH - 4;
    vline(b, x, 4, 19, C.blue);
    for (const d of [1, 2]) {
      put(b, x - d, 19 - d, C.blue);
      put(b, x + d, 19 - d, C.blue);
    }
    return named(b, 'follow', follow);
  }
  scrap(2, C.blue);
  for (let k = 1; k <= follow; k++) scrap(2 + 5 * k, INK);
  digits(b, SYMBOL_WIDTH - 6, Math.floor((SYMBOL_HEIGHT - 5) / 2), String(follow));
  return named(b, 'follow', follow);
}

/**
 * The note duration helper of one hand (ft_1_11): two small staves, the right hand above and the left hand below, each with a
 * half note and a rest. The button's hand shows its choice as in play: A a ghost head on the second beat, B the light band to
 * where the note stops, A+B both. Off is the plain notes.
 */
export function durationSymbol(mark: DurationMark, forHand: 'RH' | 'LH'): Bitmap {
  const b = paper();
  for (const [hand, top] of [['RH', 1], ['LH', 12]] as const) {
    staff(b, top, { lines: 3, gap: 4 });
    const y = top + 2; // the half note sits in the first space
    const help = hand === forHand ? mark : 'off';
    if (help === 'band' || help === 'both') for (let row = y - 1; row <= y + 1; row++) hline(b, 8, 23, row, C.blueLight);
    if (help === 'ghost' || help === 'both') for (const [dx, dy] of [[1, -1], [2, -1], [0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [2, 1]] as const) put(b, 15 + dx, y + dy, C.blue);
    for (const [dx, dy] of [[1, -1], [2, -1], [0, 0], [3, 0], [1, 1], [2, 1]] as const) put(b, 4 + dx, y + dy, INK);
    vline(b, 7, hand === 'RH' ? 0 : y - 6, y - 1);
    // a quarter rest on beat 3
    for (const [dx, dy] of [[0, 0], [1, 1], [0, 2], [1, 3], [0, 4]] as const) put(b, 26 + dx, top + 1 + dy, INK);
  }
  return named(b, 'duration', forHand, mark);
}

/** A bar line from row `top` down a staff of `gap` 3. */
const barLine = (b: Canvas, x: number, top: number) => vline(b, x, top, top + 12);

/**
 * The bars a learning step adds (ft_1_32 rule 2): a staff with one bar of notes, or two, a bar line after the step's notes
 * and the bars still to come left empty.
 */
export function learnStepSymbol(bars: 1 | 2): Bitmap {
  const b = paper();
  const top = 5;
  staff(b, top);
  barLine(b, 1, top);
  barLine(b, SYMBOL_WIDTH - 2, top);
  barLine(b, 12, top);
  barLine(b, 22, top);
  // the step's notes: bar 1, and with two also bar 2
  note(b, 4, top + 9);
  note(b, 8, top + 6);
  if (bars === 2) {
    note(b, 15, top + 9);
    note(b, 19, top + 6);
  }
  return named(b, 'learnStep', bars);
}

/** A small ring over a note head at (x, y), as the practice staff marks a note missed again (ft_1_32 rule 6). */
const ring = (b: Canvas, x: number, y: number, c: number) => {
  for (const [dx, dy] of [[0, -2], [1, -2], [-1, -1], [2, -1], [-1, 0], [2, 0], [0, 1], [1, 1]] as const) put(b, x + dx, y + dy, c);
};

/** The rings over missed notes (ft_1_32 rule 6): two notes, one with a red ring over it, or none. */
export function markersSymbol(on: boolean): Bitmap {
  const b = paper();
  const top = 7;
  staff(b, top);
  note(b, 10, top + 9);
  note(b, 22, top + 6);
  if (on) ring(b, 23, top - 5, C.red);
  return named(b, 'markers', on);
}

/** The miss a ring comes at (1 to 5): that many red crosses, the misses, then the ring over a note. */
export function markersFromSymbol(misses: number): Bitmap {
  const b = paper();
  const top = 9;
  staff(b, top, { x0: 22 });
  note(b, 26, top + 9);
  ring(b, 27, top - 5, C.red);
  for (let i = 0; i < misses; i++) {
    const x = 2 + (i % 3) * 6, y = i < 3 ? 4 : 12;
    for (let d = 0; d < 4; d++) {
      put(b, x + d, y + d, C.red);
      put(b, x + 3 - d, y + d, C.red);
    }
  }
  return named(b, 'markersFrom', misses);
}

/**
 * A two-hand piece learned (ft_1_32 rule 13): the grand staff with three chords of both hands, played together; or hands
 * apart, the right hand alone, then the left hand alone, then both.
 */
/**
 * How the hands come in while a piece is learned (ft_1_32 rule 13): a grand staff with three columns of notes, the right
 * hand's on the upper staff, the left's on the lower, both on both; bar lines between the columns for hands apart by the line,
 * double bar lines for hands apart by the whole piece. `AX-3 provisional:` the pictures.
 */
export function learnHandsSymbol(mode: LearnHands): Bitmap {
  const b = paper();
  const upper = 1, lower = 12;
  staff(b, upper, { x0: 5, gap: 2 });
  staff(b, lower, { x0: 5, gap: 2 });
  vline(b, 4, upper, lower + 8);
  const { columns, bars } = LEARN_HANDS_PICTURE[mode];
  columns.forEach((hands, i) => {
    const x = 9 + 9 * i;
    if (hands !== 'LH') note(b, x, upper + 5, INK, 4);
    if (hands !== 'RH') note(b, x, lower + 5, INK, 4);
  });
  for (const x of [13, 22]) for (let k = 0; k < bars; k++) vline(b, x + 2 * k, upper, lower + 8);
  return named(b, 'learnHands', mode);
}

/** The columns of the hands picture and the bar lines between them (0, 1 single, 2 double), shared with the sharp picture. */
export const LEARN_HANDS_PICTURE: Readonly<Record<LearnHands, { columns: readonly ('both' | 'RH' | 'LH')[]; bars: 0 | 1 | 2 }>> = {
  together: { columns: ['both', 'both', 'both'], bars: 0 },
  bar: { columns: ['RH', 'LH', 'both'], bars: 0 },
  line: { columns: ['RH', 'LH', 'both'], bars: 1 },
  piece: { columns: ['RH', 'LH', 'both'], bars: 2 },
  RH: { columns: ['RH', 'RH', 'RH'], bars: 0 },
  LH: { columns: ['LH', 'LH', 'LH'], bars: 0 },
};

/** Letters 3 x 5 for the note naming picture. */
const LETTERS: Readonly<Record<'B' | 'H', readonly string[]>> = {
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
};

/** The letter naming (ft_0_17.AC4): the note on the middle line of the treble staff, named under it as B or H, letters drawn twice as large. */
export function namingSymbol(naming: 'B' | 'H'): Bitmap {
  const b = paper();
  const top = 2;
  staff(b, top, { gap: 2 });
  note(b, 10, top + 4, INK, 5);
  LETTERS[naming].forEach((row, dy) => [...row].forEach((bit, dx) => {
    if (bit !== '#') return;
    for (const [ex, ey] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) put(b, 20 + dx * 2 + ex, 11 + dy * 2 + ey, C.blue);
  }));
  return named(b, 'naming', naming);
}

/** The go-on and start-over pictures are larger than a setting's, alone on the screen for a young reader. */
export const RESUME_WIDTH = 50;
export const RESUME_HEIGHT = 30;

/** Fills the cells of `rows` (strings of `#`) from (x, y) in `c`, with a cream cell round each so staff lines stop at it. */
const shape = (b: Canvas, x: number, y: number, rows: readonly string[], c: number) => {
  rows.forEach((row, dy) => [...row].forEach((bit, dx) => {
    if (bit !== '#') return;
    for (const [ex, ey] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (rows[dy + ey]?.[dx + ex] !== '#') put(b, x + dx + ex, y + dy + ey, C.cream);
  }));
  rows.forEach((row, dy) => [...row].forEach((bit, dx) => { if (bit === '#') put(b, x + dx, y + dy, c); }));
};

/** A thick arrow pointing right, 16 x 11: go on. */
const ARROW_ON = [
  '..........#.....', '..........##....', '..........###...', '..........####..', '###############.', '################', '###############.', '..........####..', '..........###...', '..........##....', '..........#.....',
];

/**
 * An arrow that leaves the final bar line, arches over the music and comes down at its start, 45 x 12, both corners
 * rounded alike, and its head, 8 x 4: start over. Its left leg stops at row 8; the head takes over below.
 */
const ARROW_BACK_WIDTH = 45;
const ARROW_BACK = [
  '..' + '#'.repeat(ARROW_BACK_WIDTH - 4) + '..',
  '.' + '#'.repeat(ARROW_BACK_WIDTH - 2) + '.',
  '###' + '.'.repeat(ARROW_BACK_WIDTH - 6) + '###',
  ...Array.from({ length: 5 }, () => '##' + '.'.repeat(ARROW_BACK_WIDTH - 4) + '##'),
  '##' + '.'.repeat(ARROW_BACK_WIDTH - 4) + '##',
  ...Array.from({ length: 3 }, () => '.'.repeat(ARROW_BACK_WIDTH - 2) + '##'),
];
const ARROW_BACK_HEAD = ['########', '.######.', '..####..', '...##...'];

/**
 * Reopening a half-learned piece (ft_1_32.AC16, d285): two pictures a young reader tells apart at a glance. Go on: the
 * learned bar's notes in gold, a red bookmark where the learning stopped and a thick arrow onward into the next bar. Start
 * over: every note still in ink and an arrow from the end of the music arching back down onto its first note. Named
 * `resume.<choice>` (`iconId.ts`): a sharp screen draws the sharp picture (d338).
 */
export function resumeSymbol(choice: 'continue' | 'over'): Bitmap {
  const b = createBitmap(RESUME_WIDTH, RESUME_HEIGHT);
  b.pixels.fill(C.cream);
  const top = 12;
  const middle = 25;
  staff(b, top, { x1: RESUME_WIDTH - 2 });
  for (const x of [1, middle, RESUME_WIDTH - 2]) barLine(b, x, top);
  const learned = choice === 'continue' ? C.gold : INK;
  note(b, 5, top + 9, learned);
  note(b, 11, top + 6, learned);
  note(b, 17, top + 3, learned);
  if (choice === 'continue') {
    // the bookmark stuck in at the bar line where the learning stopped, its tail notched
    for (let y = 0; y <= 15; y++) hline(b, middle - 2, middle + 2, y, C.red);
    put(b, middle, 15, C.cream);
    put(b, middle, 14, C.cream);
    put(b, middle - 1, 15, C.cream);
    put(b, middle + 1, 15, C.cream);
    vline(b, middle + 2, 0, 13, C.redDark);
    shape(b, middle + 5, top + 1, ARROW_ON, C.blue);
    return nameIcon(b, 'resume.continue');
  }
  note(b, 30, top + 6);
  note(b, 36, top + 9);
  note(b, 42, top + 6);
  // the right leg comes up out of the final bar line; the left one ends in the head over the first note
  const right = RESUME_WIDTH - 2;
  shape(b, right + 1 - ARROW_BACK_WIDTH, 0, ARROW_BACK, C.blue);
  shape(b, 1, 9, ARROW_BACK_HEAD, C.blue);
  barLine(b, right, top);
  hline(b, right - 3, right, top);
  return nameIcon(b, 'resume.over');
}

/** A finger number at (x, y) on a cream patch, so the staff lines do not run through it. */
const finger = (b: Canvas, x: number, y: number, digit: string) => {
  for (let dy = -1; dy <= 5; dy++) hline(b, x - 1, x + 3, y + dy, C.cream);
  digits(b, x, y, digit, C.blue);
};

/**
 * Finger numbers on the staff: two chords of two notes, each finger beside its head and level with it, as on the practice
 * staff; none, the top note's finger only, or every note's.
 */
export function fingersSymbol(shown: 'off' | 'top' | 'all'): Bitmap {
  const b = paper();
  staff(b, 4);
  const chords: readonly [number, number, number, string, string][] = [[5, 16, 10, '1', '5'], [20, 13, 7, '1', '3']];
  for (const [x, low, high, lowFinger, highFinger] of chords) {
    note(b, x, low, INK, low - high + 7);
    note(b, x, high);
    if (shown !== 'off') finger(b, x + 5, high - 2, highFinger);
    if (shown === 'all') finger(b, x + 5, low - 2, lowFinger);
  }
  return named(b, 'fingers', shown);
}

/** Small letters 3 x 5, for the note names under a chord. */
const SMALL_LETTERS: Readonly<Record<'C' | 'E' | 'G', readonly string[]>> = {
  C: ['###', '#..', '#..', '#..', '###'],
  E: ['###', '#..', '##.', '#..', '###'],
  G: ['###', '#..', '#.#', '#.#', '###'],
};
const letters = (b: Canvas, x: number, y: number, word: string) => {
  [...word].forEach((ch, i) => SMALL_LETTERS[ch as 'C'].forEach((row, dy) => [...row].forEach((bit, dx) => { if (bit === '#') put(b, x + i * 4 + dx, y + dy, C.blue); })));
};

/**
 * What the hint label under a chord says (core_09.AC59): a C major chord on a scrap of staff, under it its notes (CEG), its
 * name (C), or both, the name on a second line under the notes, as on the practice staff.
 */
export function chordLabelsSymbol(shown: 'notes' | 'name' | 'both'): Bitmap {
  const b = paper();
  // a scrap of staff and a chord of three heads on its lines, so two name lines fit under it
  staff(b, 2, { lines: 3 });
  for (const y of [8, 5, 2]) note(b, 15, y, INK, 0);
  if (shown !== 'name') letters(b, 11, 11, 'CEG');
  if (shown === 'name') letters(b, 15, 11, 'C');
  if (shown === 'both') letters(b, 15, 17, 'C');
  return named(b, 'chordLabels', shown);
}

/** Bar numbers: five bars of a staff, and over a bar's start the numbers the setting shows (none, 1, 1 to 5, 1 3 5, 1 5). */
export function barNumbersSymbol(mode: BarNumberMode): Bitmap {
  const b = paper();
  const top = 10, width = 6, bars = 5;
  staff(b, top, { x0: 1, x1: 1 + width * bars, gap: 2 });
  for (let i = 0; i <= bars; i++) vline(b, 1 + width * i, top, top + 8);
  for (const { index, number } of barNumbersToShow(mode, bars)) digits(b, 2 + width * index, 3, String(number), C.blue);
  return named(b, 'barNumbers', mode);
}

/**
 * The live tempo of a learning run (ft_1_32 rule 18): the practice screen's top bar over a scrap of staff, with the tempo
 * written small at its right end when on, empty when off.
 */
export function liveTempoSymbol(on: boolean): Bitmap {
  const b = paper();
  for (let y = 0; y < 8; y++) hline(b, 0, SYMBOL_WIDTH - 1, y, C.panel);
  if (on) digits(b, 24, 1, '90', C.cream);
  staff(b, 10, { gap: 3, lines: 4 });
  note(b, 8, 16);
  note(b, 20, 13);
  return named(b, 'liveTempo', on);
}

/** A red cross over a box from (x0, y0), `size` wide: the thing under it is off. */
const struck = (b: Canvas, x0: number, y0: number, size: number) => {
  for (let d = 0; d < size; d++) {
    put(b, x0 + d, y0 + d, C.red);
    put(b, x0 + size - 1 - d, y0 + d, C.red);
  }
};

/**
 * Where the beat lane runs (core_13 rule 2): a grand staff with the row of dots above it or between its staves, a beat dot
 * bigger every few, the one the wave is on lifted; off, the row between the staves struck out in red.
 */
export function beatLaneSymbol(place: 'above' | 'between' | 'off'): Bitmap {
  const b = paper();
  const thin = { x0: 2, x1: SYMBOL_WIDTH - 3, gap: 2, lines: 4 };
  staff(b, 4, thin);
  staff(b, 15, thin);
  // the dots as in play: grey, a beat dot bigger and darker, the one under the wave lifted; off, the row struck out
  const y = place === 'above' ? 1 : 12;
  for (let x = 3; x <= SYMBOL_WIDTH - 4; x += 2) {
    const beat = (x - 3) % 8 === 0;
    const wave = place !== 'off' && x === 19;
    const colour = beat || wave ? INK : C.dim;
    const top = y - (wave ? 1 : 0);
    put(b, x, top, colour);
    if (beat || wave) {
      put(b, x + 1, top, colour);
      put(b, x, top + 1, colour);
      put(b, x + 1, top + 1, colour);
    }
  }
  if (place === 'off') for (let x = 1; x <= SYMBOL_WIDTH - 2; x++) put(b, x, y + (x % 4 < 2 ? 0 : 1), C.red);
  return named(b, 'beatLane', place);
}

/** The click at the student's pace in learning (core_13 rule 6): a loudspeaker with sound waves going out; off, struck through with no waves. */
export function paceClickSymbol(on: boolean): Bitmap {
  const b = paper();
  // the loudspeaker: a small box and its cone
  for (let y = 9; y <= 13; y++) hline(b, 8, 10, y);
  for (let x = 11; x <= 15; x++) vline(b, x, 11 - (x - 10), 11 + (x - 10));
  if (on) {
    for (const r of [3, 6, 9]) for (let y = -r; y <= r; y++) put(b, 17 + r - Math.round(Math.abs(y) / 2), 11 + y, C.blue);
  } else struck(b, 6, 3, 17);
  return named(b, 'paceClick', on);
}

/** A kind of dot of a tuned beat lane (core_13 rule 10): the dotted line, the click's beats, the top staff's notes, the bottom staff's. */

/**
 * Bars on a line (ft_0_16 rule 2): a scrap of staff cut into its bars. Two or four bars carry their number over them in
 * blue; auto has a two-headed arrow the line's width over its bars, as many as the line holds. AX-3 provisional: the arrow.
 */
export function barsSymbol(bars: StaffSettings['barsPerLine']): Bitmap {
  const b = paper();
  const top = 10, left = 1, right = SYMBOL_WIDTH - 2;
  staff(b, top, { x0: left, x1: right, gap: 2 });
  const count = bars === 'auto' ? 3 : bars;
  for (let i = 0; i <= count; i++) vline(b, left + Math.round(((right - left) * i) / count), top, top + 8);
  if (bars !== 'auto') {
    digits(b, Math.floor(SYMBOL_WIDTH / 2) - 1, 2, String(bars), C.blue);
    return named(b, 'bars', bars);
  }
  const y = 4;
  hline(b, left, right, y, C.blue);
  for (const d of [1, 2]) {
    for (const x of [left + d, right - d]) {
      put(b, x, y - d, C.blue);
      put(b, x, y + d, C.blue);
    }
  }
  return named(b, 'bars', bars);
}

/**
 * A scrap of the piano keyboard (ft_Y_06): seven white keys with their black keys, the awaited white key lit gold when `lit`.
 * `left` is where it starts, so a picture can put the misses before it.
 */
const keys = (b: Canvas, left: number, lit: boolean) => {
  const top = 3, bottom = SYMBOL_HEIGHT - 3, key = 4, count = Math.floor((SYMBOL_WIDTH - 1 - left) / key);
  const litKey = Math.floor(count / 2);
  for (let k = 0; k < count; k++) {
    const x0 = left + k * key;
    for (let y = top; y <= bottom; y++) for (let x = x0 + 1; x < x0 + key; x++) put(b, x, y, lit && k === litKey ? C.gold : C.white);
    vline(b, x0, top, bottom);
  }
  vline(b, left + count * key, top, bottom);
  hline(b, left, left + count * key, top);
  hline(b, left, left + count * key, bottom);
  // the black keys, two then three, as on the piano
  for (let k = 1; k < count; k++) {
    if (k % 7 === 3 || k % 7 === 0) continue;
    const x = left + k * key;
    for (let y = top; y <= top + 9; y++) for (let dx = -1; dx <= 1; dx++) put(b, x + dx, y, INK);
  }
};

/** Key lights (ft_Y_06): a scrap of the keyboard, the next key lit gold when on, every key plain when off. */
export function keyLightsSymbol(on: boolean): Bitmap {
  const b = paper();
  keys(b, 1, on);
  return named(b, 'keyLights', on);
}

/** The miss a key lights at (0 to 3): that many red crosses, the misses, then the keyboard with the key lit; none at once. */
export function keyLightsAfterSymbol(misses: number): Bitmap {
  const b = paper();
  const left = misses === 0 ? 1 : 13;
  keys(b, left, true);
  for (let i = 0; i < misses; i++) {
    const x = 2 + (i % 2) * 5, y = 3 + Math.floor(i / 2) * 7;
    for (let d = 0; d < 4; d++) {
      put(b, x + d, y + d, C.red);
      put(b, x + 3 - d, y + d, C.red);
    }
  }
  return named(b, 'keyLightsAfter', misses);
}

/**
 * How loud the place sounds are (ft_1_40): a gull over a wave, and beside them one to three sound arcs of one size, more
 * as it is louder; off, no arcs and struck out. AX-3 provisional: the picture.
 */
/** How loud the music is (ft_1_41): a pair of beamed notes, and one to three sound arcs as the place sounds'; off, struck out. AX-3 provisional: the picture. */
/** How loud the sound effects are (ft_1_42): a small bell, and one to three sound arcs as the music's; off, struck out. AX-3 provisional: the picture. */
export function effectsSymbol(volume: 0 | 1 | 2 | 3): Bitmap {
  const b = paper();
  // the bell: a handle, a dome widening to its lip, and the clapper under it
  const bell = ['.....##.....', '....####....', '...######...', '..########..', '..########..', '..########..', '.##########.', '.##########.', '############', '.....##.....'];
  bell.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '#') put(b, 3 + x, 5 + y, INK); }));
  for (let i = 0; i < volume; i++) {
    for (let y = -5; y <= 5; y++) for (let w = 0; w < 2; w++) put(b, 20 + i * 4 + 2 - Math.round((y * y) / 12) + w, 11 + y, C.blue);
  }
  if (volume === 0) struck(b, 6, 3, 17);
  return named(b, 'effects', volume);
}

export function musicSymbol(volume: 0 | 1 | 2 | 3): Bitmap {
  const b = paper();
  // two note heads, their stems and the beam joining them
  for (const [x, y] of [[4, 15], [13, 13]] as const) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 1; dx++) if (!(Math.abs(dy) === 1 && (dx === -2 || dx === 1))) put(b, x + dx, y + dy, INK);
    for (let sy = y - 10; sy <= y; sy++) put(b, x + 1, sy, INK);
  }
  for (let x = 5; x <= 14; x++) for (let t = 0; t < 2; t++) put(b, x, 5 - Math.round((x - 5) * 2 / 9) + t, INK);
  for (let i = 0; i < volume; i++) {
    for (let y = -5; y <= 5; y++) for (let w = 0; w < 2; w++) put(b, 20 + i * 4 + 2 - Math.round((y * y) / 12) + w, 11 + y, C.blue);
  }
  if (volume === 0) struck(b, 6, 3, 17);
  return named(b, 'music', volume);
}

export function ambienceSymbol(volume: 0 | 1 | 2 | 3): Bitmap {
  const b = paper();
  // the gull: two bent wings meeting at its body, two pixels thick
  const gull = ['.##.......##.', '#..##...##..#', '....##.##....', '......#......'];
  gull.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '#') put(b, 2 + x, 4 + y, INK); }));
  // the wave along the foot, two rows thick
  for (let x = 1; x <= 17; x++) {
    const y = 15 + Math.round(Math.sin(((x - 1) / 16) * 2 * Math.PI) * 2);
    put(b, x, y, C.blue);
    put(b, x, y + 1, C.blue);
  }
  // the sound: arcs of one size side by side, two pixels thick so they count at a glance, one for each step
  for (let i = 0; i < volume; i++) {
    for (let y = -5; y <= 5; y++) for (let w = 0; w < 2; w++) put(b, 20 + i * 4 + 2 - Math.round((y * y) / 12) + w, 11 + y, C.blue);
  }
  if (volume === 0) struck(b, 6, 3, 17);
  return named(b, 'ambience', volume);
}

/** How the characters' words are written (ft_0_18.AC8): two letters as the speech bubbles draw them, twice as large. */
export function lettersSymbol(letterCase: LetterCaseChoice): Bitmap {
  const b = paper();
  const letters = renderText(casedText('Aa', letterCase), { color: INK });
  const x0 = Math.round((SYMBOL_WIDTH - 2 * letters.width) / 2), y0 = (SYMBOL_HEIGHT - 2 * CAP_HEIGHT) / 2;
  for (let y = 0; y < CAP_HEIGHT; y++) for (let x = 0; x < letters.width; x++) {
    if (letters.pixels[y * letters.width + x] !== INK) continue;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) put(b, x0 + 2 * x + dx, y0 + 2 * y + dy, INK);
  }
  return named(b, 'letters', letterCase);
}
