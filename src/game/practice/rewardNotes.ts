import { meterSign } from '../../core/layout/meterSign';
import type { Medal } from '../../core/learn/progress';
import { blit, createBitmap, fromAscii, type Bitmap } from '../ui/pixel/bitmap';
import { C } from '../ui/pixel/palette';
import { DIGITS } from '../ui/staff/glyphs';

/**
 * The clef prize of a piece in the piece book (ft_1_32.AC21, d287): a small pixel treble clef in its medal's colours once the
 * piece is learned, or an empty placeholder (its outline in the faint ink of things still to earn).
 * AX-3 provisional: drawn for this project, 10 rows high (TODO(painter, R2) in ft_1_32).
 */

/** d: the outline; f: the fill along it. */
const CLEF = [
  '...dd.', '..dfd.', '..dfd.', '...d..', '..dd..', '.dfd..', 'dffddd', 'dfdfdd', '.dfd.d', '..ddd.',
];

/** A medal's two colours, the fill and the outline; `todo` is a piece not learned yet. */
const COLOURS: Record<Medal | 'todo', { f: number; d: number }> = {
  gold: { f: C.gold, d: C.goldDark },
  silver: { f: C.silver, d: C.silverDark },
  bronze: { f: C.orangeDark, d: C.brownDark },
  todo: { f: C.clear, d: C.lock },
};

export const CLEF_PRIZE_ROWS = CLEF.length;

/** A medal as a round chip, 7 by 7, its place written on it (gold 1, silver 2, bronze 3) so it reads where a plate inks a picture in one colour. */
const CHIP = ['.fffff.', 'fffffff', 'fffffff', 'fffffff', 'fffffff', 'fffffff', '.fffff.'];
const PLACE: Record<Medal, readonly string[]> = {
  gold: ['.k.', 'kk.', '.k.', '.k.', 'kkk'],
  silver: ['kk.', '..k', '.k.', 'k..', 'kkk'],
  bronze: ['kk.', '..k', '.k.', '..k', 'kk.'],
};

/** The chip of `medal`: its fill in the medal's colour, its place in ink (`tinted` inks it in the plate's outline colour). */
export function medalChip(medal: Medal): Bitmap {
  const rows = CHIP.map((row, y) => [...row].map((cell, x) => PLACE[medal][y - 1]?.[x - 2] === 'k' ? 'k' : cell).join(''));
  return fromAscii(rows, { '.': C.clear, f: COLOURS[medal].f, k: C.ink });
}

/**
 * A setting's picture with a medal chip under it (ft_1_67 rule 5, the lowest medal that counts): as `valueIcon` writes a
 * number under a picture, a press of the plate moves it to the next medal. AX-3 provisional.
 */
export function medalValueIcon(icon: Bitmap, medal: Medal): Bitmap {
  const chip = medalChip(medal);
  const out = createBitmap(Math.max(icon.width, chip.width), icon.height + 1 + chip.height);
  blit(out, icon, Math.floor((out.width - icon.width) / 2), 0);
  blit(out, chip, Math.floor((out.width - chip.width) / 2), icon.height + 1);
  return out;
}

/** The clef of a piece learned with `medal`, or the placeholder of one not learned yet (null). */
export function clefPrize(medal: Medal | null): Bitmap {
  return fromAscii(CLEF, { '.': C.clear, ...COLOURS[medal ?? 'todo'] });
}

/** The time signature's sign (`meterSign`) without its outline, 10 rows with it as the clef: the half circle, the full one, and the cut's column. */
const METER = {
  half: ['..####..', '.##...#.', '##......', '##......', '##......', '##......', '.##...#.', '..####..'],
  circle: ['..####..', '.##..##.', '##....##', '##....##', '##....##', '##....##', '.##..##.', '..####..'],
} as const;
const METER_CUT_COLUMN = 4;

/**
 * The time signature prize of a piece (ft_1_64 rule 9): its sign, the C of the old notation or the circle of a bar of three, in
 * its medal's fill with the dark outline round it, or only the outline before it is won (null). As tall as the clef; the gems
 * of the beats are left to the large one. TODO(painter, R2) in ft_1_32.
 */
export function signaturePrize(num: number, den: number, medal: Medal | null): Bitmap {
  const sign = meterSign(num, den);
  const inner = METER[sign.shape].map((row) => [...row].map((ch, x) => (sign.cut && x === METER_CUT_COLUMN ? '#' : ch)).join(''));
  const grid = ['', ...inner, ''].map((row) => `.${row.padEnd(8, '.')}.`);
  const filled = (x: number, y: number) => grid[y]?.[x] === '#';
  const rows = grid.map((row, y) => [...row].map((ch, x) => {
    if (ch === '#') return 'f';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (filled(x + dx, y + dy)) return 'd';
    return '.';
  }).join(''));
  return fromAscii(rows, { '.': C.clear, ...COLOURS[medal ?? 'todo'] });
}

/** The metronome mark's quarter note: a stem up the head's right, the head at the foot; 7 rows, its foot on the number's. */
const QUARTER = ['..#', '..#', '..#', '..#', '..#', '###', '##.'];
/** An earned mark with no medal (a target below bronze, ft_1_35): the book's dark ink. */
const PLAIN = { f: C.umberDark, d: C.ink };

/**
 * The metronome mark prize of a piece (ft_1_35 rule 13): ♩ = N in the staff's 3 by 5 pixel digits, the quarter's stem rising
 * over the number, each cell in its medal's fill with the dark outline round it once won (`won`; plain ink for a mark won with
 * no medal), only the outline before (`medal` null, `won` false). 9 rows high. TODO(painter, R2) in ft_1_32.
 */
export function metronomePrize(bpm: number, medal: Medal | null, won: boolean): Bitmap {
  const text = String(bpm);
  const number = [0, 1, 2, 3, 4].map((r) => [...text].map((ch) => DIGITS[ch]?.[r] ?? '...').join('.'));
  const equals = ['...', '...', '...', '###', '...', '###', '...'];
  const inner = QUARTER.map((note, r) => `${note}.${equals[r]}.${r < 2 ? '.'.repeat(number[0]!.length) : number[r - 2]}`).map((row) => `.${row}.`);
  const width = inner[0]!.length;
  const grid = ['.'.repeat(width), ...inner, '.'.repeat(width)];
  const filled = (x: number, y: number) => grid[y]?.[x] === '#';
  const rows = grid.map((row, y) => [...row].map((ch, x) => {
    if (ch === '#') return 'f';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (filled(x + dx, y + dy)) return 'd';
    return '.';
  }).join(''));
  const colours = medal ? COLOURS[medal] : won ? PLAIN : COLOURS.todo;
  return fromAscii(rows, { '.': C.clear, ...colours });
}

/** The final double barline: a thin line, a gap, a thick line; 10 rows as the clef. */
const BARLINE = ['.........', ...Array.from({ length: 8 }, () => '..#.###..'), '........'].map((r) => r.padEnd(9, '.'));

/**
 * The final double barline prize of a piece (ft_1_67 rule 8): its two lines in the stage's medal with the dark outline round
 * them once won, only the outline before (`medal` null). TODO(painter, R2) in ft_1_32.
 */
export function barlinePrize(medal: Medal | null): Bitmap {
  const filled = (x: number, y: number) => BARLINE[y]?.[x] === '#';
  const rows = BARLINE.map((row, y) => [...row].map((ch, x) => {
    if (ch === '#') return 'f';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (filled(x + dx, y + dy)) return 'd';
    return '.';
  }).join(''));
  return fromAscii(rows, { '.': C.clear, ...COLOURS[medal ?? 'todo'] });
}

/** The Touch quest's portato sign: three notes (two of them over dots and a slur read as a face), a dot under each, a slur under all; 10 rows as the clef. d: the stems, dots and slur; f: the heads. */
const TOUCH = [
  '...d...d...d', '...d...d...d', '...d...d...d', '.ddd.ddd.ddd', 'dffddffddffd', '.dd..dd..dd.', '............', '.dd..dd..dd.', 'd..........d', '.dddddddddd.',
];

/**
 * The Touch quest's prize on a piece's card (ft_1_68 rule 3): the portato sign, its notes in the best counted run's medal with
 * the dark outline round them once the quest is won, only its outline before. TODO(painter, R2) in ft_1_32.
 */
export function touchPrize(won: boolean, medal: Medal | null): Bitmap {
  return fromAscii(TOUCH, { '.': C.clear, ...(won ? COLOURS[medal ?? 'bronze'] : COLOURS.todo) });
}

/** The First sight quest's eye: lids round a round iris; 10 rows as the clef. d: the lids' line; f: the iris. */
const EYE = [
  '...........', '...........', '....ddd....', '..dd...dd..', '.d..fff..d.', 'd..fffff..d', '.d..fff..d.', '..dd...dd..', '....ddd....', '...........',
];

/**
 * The First sight quest's prize on a piece's card (ft_1_68 rule 2): an eye, in the book's dark ink with a blue iris once the
 * quest is won (it has no medal), only its outline before. TODO(painter, R2) in ft_1_32.
 */
export function eyePrize(won: boolean): Bitmap {
  return fromAscii(EYE, { '.': C.clear, ...(won ? { d: C.ink, f: C.blue } : COLOURS.todo) });
}

/** The Ear quest's fox: its head from the front, the eyes closed to listen; 10 rows as the clef. d: the line and the eyes; f: the fur. */
const FOX = [
  'd.........d', 'dd.......dd', 'dfd.....dfd', 'dffdddddffd', 'dfffffffffd', 'dfddfffddfd', '.dfffffffd.', '..dfffffd..', '...dfdfd...', '....ddd....',
];

/**
 * The Ear quest's prize on a piece's card (ft_1_68 rule 4), "Fox ear" to the student: a listening fox, orange in the book's dark ink
 * once the quest is won (it has no medal), only its outline before. TODO(painter, R2) in ft_1_32.
 */
export function foxPrize(won: boolean): Bitmap {
  return fromAscii(FOX, { '.': C.clear, ...(won ? { d: C.ink, f: C.orange } : COLOURS.todo) });
}

/** The Mend quest's note put back: a head and its stem between the two halves of the line it fell from; 10 rows as the clef. d: the line; f: the head. */
const MEND = ['d.d.d.d.d', '......n..', 'd.....n.d', '......n..', 'd.....n.d', '...nnnn..', 'd.nfffn.d', '..nfffn..', 'd..nnn..d', '.........', 'd.d.d.d.d'];

/**
 * The Mend quest's prize on a piece's card (ft_1_68 rule 6): the empty box of a missing note, faint; once the quest is won in the
 * book's dark ink with its note back in it, gold (it has no medal). TODO(painter, R2) in ft_1_32.
 */
export function mendPrize(won: boolean): Bitmap {
  return fromAscii(MEND, { '.': C.clear, ...(won ? { d: C.ink, n: C.ink, f: C.gold } : { ...COLOURS.todo, n: C.clear }) });
}
