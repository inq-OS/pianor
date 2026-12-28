import { blit, createBitmap, fromAscii, type Bitmap } from './bitmap';
import { iconNameOf, keepColours, nameIcon, nameIcons } from './iconId';
import type { NotePalette } from '../../../core/layout/noteColours';
import { C, NOTE_PALETTE_ART } from './palette';

/**
 * The pictures on the practice screen's buttons: an hourglass or a running note for Wait and Tempo, a metronome for
 * the click, A, an arrow and B for a section, a note (with its name once names are on) and a hand with numbered fingers for the
 * hints; for the editor's toolbar (d088) a floppy disk for Save and an arrow into or out of a tray for Import and
 * Export; a loop for start over and the trainers' new round, an ear with a loop for the ear trainer's repeat, stairs for the note trainer's step, and undo, redo, a bin, play, stop, backspace and a tick for the piece maker and the name box. Original, drawn for this project (the Kenney pack page refused the download, and these are a few pixels each). Each fits inside a 14 pixel bar button with its frame (10 rows at most).
 */
export type ToolIconId = keyof typeof TOOL_ICONS;

const LEGEND = { k: C.ink, w: C.white, g: C.gold, G: C.goldDark, s: C.skin } as const;

/** Letters 3 x 5 for the section and the note name. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ['.w.', 'w.w', 'www', 'w.w', 'w.w'],
  B: ['ww.', 'w.w', 'ww.', 'w.w', 'ww.'],
  C: ['www', 'w..', 'w..', 'w..', 'www'],
};
const DIGITS: Readonly<Record<string, readonly string[]>> = {
  '1': ['.k.', 'kk.', '.k.', '.k.', 'kkk'],
  '2': ['kk.', '..k', '.k.', 'k..', 'kkk'],
  '3': ['kk.', '..k', '.k.', '..k', 'kk.'],
  '4': ['k.k', 'k.k', 'kkk', '..k', '..k'],
  '5': ['kkk', 'k..', 'kk.', '..k', 'kk.'],
  '6': ['.kk', 'k..', 'kkk', 'k.k', 'kkk'],
  '7': ['kkk', '..k', '.k.', '.k.', '.k.'],
  '8': ['kkk', 'k.k', 'kkk', 'k.k', 'kkk'],
  '9': ['kkk', 'k.k', 'kkk', '..k', 'kk.'],
  '0': ['kkk', 'k.k', 'k.k', 'k.k', 'kkk'],
};

const art = (rows: readonly string[]) => fromAscii(rows, LEGEND);

/** An arrow that turns back to the left: undo. Redo is its mirror. */
const UNDO = ['..w.......', '.ww.......', 'wwwwwwww..', '.ww.....w.', '..w......w', '.........w', '........w.', '....wwww..'];
const mirror = (rows: readonly string[]) => rows.map((r) => [...r].reverse().join(''));

/** A right hand from the back, 10 x 10, its thumb at the left. */
const HAND = ['...w.w.w..', '...w.w.w.w', '...w.w.w.w', '.w.w.w.w.w', '.w.wwwwwww', '.wwwwwwwww', '..wwwwwwww', '...wwwwwww', '...wwwwww.', '...wwwwww.'];

/** A quarter note in white, 5 x 10: the stem on the right of the head. */
const NOTE = ['....w', '....w', '....w', '....w', '....w', '....w', '....w', '.wwww', 'wwwww', '.www.'];

/** A loop with an arrow: start over. */
const REPEAT = ['..wwwwwww....', '.w.......w...', 'w.........w..', 'w.........w..', 'w.......wwwww', 'w........www.', '.w........w..', '..wwwww......'];

/** The running note of Tempo, its note gold: the first note played starts it (core_01.AC10). */
const TEMPO = ['....w.........', '....w.........', '....w.....w...', '....w.....ww..', '....w.wwwwwww.', '....w.....ww..', '....w.....w...', '.wwww.........', 'wwwww.........', '.www..........'];

/** The loop of start over with a 2 inside: back to the start after two bars with nothing played (core_01.AC11). */
function autoReset(): Bitmap {
  const b = createBitmap(13, 8);
  blit(b, art(REPEAT), 0, 0);
  blit(b, fromAscii(['ww.', '..w', '.w.', 'w..', 'www'], LEGEND), 3, 2);
  return b;
}

function section(): Bitmap {
  const b = createBitmap(18, 9);
  const at = (rows: readonly string[], x: number, y: number) => blit(b, art(rows), x, y);
  at(LETTERS.A!, 0, 2);
  at(Array.from({ length: 9 }, () => 'w'), 4, 0);
  at(['....w.', 'wwwwww', '....w.'], 6, 3);
  at(Array.from({ length: 9 }, () => 'w'), 13, 0);
  at(LETTERS.B!, 15, 2);
  return b;
}

function sectionShort(): Bitmap {
  const b = createBitmap(13, 5);
  blit(b, art(LETTERS.A!), 0, 0);
  blit(b, art(['....w.', 'wwwwww', '....w.']), 4, 1);
  blit(b, art(LETTERS.B!), 10, 0);
  return b;
}

function noteWithName(): Bitmap {
  const b = createBitmap(10, 10);
  blit(b, art(NOTE), 0, 0);
  blit(b, art(LETTERS.C!), 7, 5);
  return b;
}

function fingers(): Bitmap {
  const rows = ['.kkk.kkk.kkk.', 'ksssksssksssk', 'ksssksssksssk', 'ksssksssksssk', 'ksssksssksssk', 'ksssksssksssk', 'ksssksssksssk', 'ksssksssksssk', 'ksssssssssssk', '.kkkkkkkkkkk.'];
  const b = createBitmap(13, 10);
  blit(b, art(rows), 0, 0);
  ['1', '2', '3'].forEach((d, i) => blit(b, art(DIGITS[d]!), 1 + i * 4, 2));
  return b;
}

/** Book order: the digits 1, 2 and 3 in a row. */
function orderBook(): Bitmap {
  const b = createBitmap(11, 5);
  ['1', '2', '3'].forEach((d, i) => blit(b, recolorInk(art(DIGITS[d]!)), i * 4, 0));
  return b;
}

/** The digits are drawn in ink; a tool picture is drawn in white (the buttons tint it). */
function recolorInk(b: Bitmap): Bitmap {
  const out = createBitmap(b.width, b.height);
  for (let i = 0; i < b.pixels.length; i++) out.pixels[i] = b.pixels[i] === C.ink ? C.white : b.pixels[i]!;
  return out;
}

/** The four colours of a note palette as patches on a slip of paper, never tinted. */
function patches(palette: NotePalette): Bitmap {
  const { right, retried, mistimed, wrong } = NOTE_PALETTE_ART[palette];
  const edge = 'p'.repeat(13);
  return keepColours(fromAscii([edge, ...Array<string>(3).fill('paaaaapbbbbbp'), edge, edge, ...Array<string>(3).fill('pcccccpdddddp'), edge], { p: C.cream, a: right, b: retried, c: mistimed, d: wrong }));
}

const PAGE_DOWN = ['...www...', '...www...', '...www...', 'wwwwwwwww', '.wwwwwww.', '..wwwww..', '...www...', '....w....'];

/**
 * Named `tool.<id>` (`iconId.ts`): a sharp screen draws the sharp icon of that name (d338). A new picture goes here and
 * nowhere else: `ToolIconId` is read off this list.
 */
export const TOOL_ICONS = nameIcons('tool', {
  /** The bubble's staff and learning choices (d323): a ring round a note (the mistake marker), both hands, two staves close and far apart, bar numbers, the timing view's colours and points. */
  markers: art(['..wwww....', '.w....w...', 'w..ww..w..', 'w.wwww.w..', 'w..ww..w..', '.w....w...', '..wwww....']),
  /** The teacher's homework (ft_1_55.AC17): the helper's note, a sheet with its corner turned and a tick on it. */
  homework: art(['wwwwww...', 'w....ww..', 'w....www.', 'w.......w', 'w.....g.w', 'w.g..gg.w', 'w.gggg..w', 'w..gg...w', 'w.......w', 'wwwwwwwww']),
  /** A medal's ribbon, drawn over a medal chip so the chip reads as the medal itself (ft_1_67 rule 5). */
  ribbon: art(['ww...ww', 'ww...ww', '.ww.ww.', '..www..']),
  handsBoth: art(['.w.ww..ww.w.', '.wwww..wwww.', '.wwww..wwww.', '..ww....ww..']),
  gapShort: art(['wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww']),
  gapWide: art(['wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', '..........', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww']),
  barNumbers: art(['.w..ww.', 'ww.w..w', '.w...w.', '.w..w..', 'www.www']),
  scoreColour: fromAscii(['lll.w.ggg', 'lll.w.ggg', 'lll.w.ggg'], { ...LEGEND, l: C.leafLight }),
  /** The palettes of the played notes (ft_0_05.AC5): four patches, right and right after a wrong key over off the beat and wrong. */
  'notes.standard': patches('standard'), 'notes.redGreen': patches('redGreen'), 'notes.blueYellow': patches('blueYellow'), 'notes.lightDark': patches('lightDark'),
  scoreNumber: art(['.www.', 'w...w', '.wwww', '....w', '.www.']),
  /** The settings book's Sound page (ft_1_40): a loudspeaker with two sound arcs going out. */
  sound: art(['....w.....', '...ww...w.', 'wwwww..w.w', 'wwwww.w..w', 'wwwww.w..w', 'wwwww.w..w', 'wwwww..w.w', '...ww...w.', '....w.....']),
  /** More (ft_1_20, d282): the bubble's own shape, a ring of eight dots round a centre, so the picture matches what opens. */
  more: art(['....ww....', '.ww....ww.', '.ww....ww.', '..........', 'ww..ww..ww', 'ww..ww..ww', '..........', '.ww....ww.', '.ww....ww.', '....ww....']),
  /** The bubble's centre: close it without doing anything. */
  /** The staff alone, as big as the screen (ft_0_09 rule 1): the usual full-screen sign, four corner arrows pointing outward. */
  /** The staff's page buttons (ft_0_16 rule 9): an arrow up to the page before, down to the next page. */
  pageUp: art(PAGE_DOWN.slice().reverse()),
  pageDown: art(PAGE_DOWN),
  focus: art(['www....www', 'ww......ww', 'w.w....w.w', '...w..w...', '..........', '..........', '...w..w...', 'w.w....w.w', 'ww......ww', 'www....www']),
  /** The way back from the focus (ft_0_09 rule 1), the faint sign in the paper's corner: four corner arrows pointing inward. */
  focusOut: art(['w........w', '.w.w..w.w.', '..ww..ww..', '.www..www.', '..........', '..........', '.www..www.', '..ww..ww..', '.w.w..w.w.', 'w........w']),
  /** The staff played notes go on: five lines. */
  staff: art(['wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww']),
  /** The short tap: an eighth note, what a short tap can write. */
  shortTap: art(['...w...', '...ww..', '...w.w.', '...w..w', '...w...', '.www...', 'wwww...', '.ww....']),
  /** The cursor follows the pointer (ft_1_02d.AC34): the mouse's arrow with the cursor's ring trailing it. */
  pointerFollow: art(['w.........', 'ww........', 'w.w.......', 'w..w......', 'w...w.....', 'w..ww..ww.', 'ww..w.w..w', '.....w...w', '.......ww.']),
  /** The cursor stays where a click or a key put it: the mouse's arrow alone. */
  pointerStill: art(['w.....', 'ww....', 'w.w...', 'w..w..', 'w...w.', 'w..ww.', 'ww..w.']),
  /** What the wheel changes on a note (ft_1_02d.AC60): a mouse with its wheel, and arrows up and down, or to the sides. */
  wheelPitch: art(['.wwwww.......', 'w.....w...w..', 'w..w..w..www.', 'w..w..w.wwwww', 'w..w..w......', 'w.....w......', 'w.....w.wwwww', 'w.....w..www.', 'w.....w...w..', '.wwwww.......']),
  wheelLength: art(['.wwwww.........', 'w.....w........', 'w..w..w........', 'w..w..w..w...w.', 'w..w..w.ww...ww', 'w.....w.wwwwwww', 'w.....w.ww...ww', 'w.....w..w...w.', 'w.....w........', '.wwwww.........']),
  /** Empty bars put in (ft_1_02d.AC63): a bar of one line's staff with a plus in it. */
  insertBars: art(['wwwwwwwwwww', 'w.........w', 'w....w....w', 'w....w....w', 'w..wwwww..w', 'w....w....w', 'w....w....w', 'w.........w', 'wwwwwwwwwww']),
  /** A second beside a note (ft_1_02d.AC64): a note and a plus; the note an outline and the new one full, above it or below it. */
  noteBeside: art(['....w......', '....w......', '....w...w..', '....w...w..', '....w.wwwww', '....w...w..', '.wwww...w..', 'wwwww......', '.www.......']),
  /** Every note like this one picked (ft_1_02g.AC3): three equal heads in a dashed frame. */
  pickAlike: art(['ww.www.www.ww', 'w...........w', '.............', 'w.ww.ww.ww..w', 'w.ww.ww.ww..w', '.............', 'w...........w', 'ww.www.www.ww']),
  /** The picked bars in the next hands (ft_1_02g.AC2): two staves, one full, one hollow. */
  pickHands: art(['wwwwwwwwwwwww', 'wwwwwwwwwwwww', 'wwwwwwwwwwwww', '.............', '.............', 'wwwwwwwwwwwww', 'w...........w', 'wwwwwwwwwwwww']),
  /** What is picked an eighth (one arrow) or a beat (two) earlier or later, and to the other hand (ft_1_02g.AC7, AC8). */
  moveEarlier: art(['...w.....', '..ww.....', '.wwwwwwww', 'wwwwwwwww', '.wwwwwwww', '..ww.....', '...w.....']),
  moveLater: art(['.....w...', '.....ww..', 'wwwwwwww.', 'wwwwwwwww', 'wwwwwwww.', '.....ww..', '.....w...']),
  beatEarlier: art(['...w...w...', '..ww..ww...', '.www.wwwwww', 'wwwwwwwwwww', '.www.wwwwww', '..ww..ww...', '...w...w...']),
  beatLater: art(['...w...w...', '...ww..ww..', 'wwwwww.www.', 'wwwwwwwwwww', 'wwwwww.www.', '...ww..ww..', '...w...w...']),
  otherHand: art(['..w......', '.www..w..', 'wwwww.w..', '..w...w..', '..w...w..', '..w.wwwww', '..w..www.', '......w..']),
  /** A passage at half or twice its lengths (ft_1_02g.AC11): two arrows pointing in, or out, at a bar line. */
  halfLengths: art(['......w......', '..w...w...w..', '..ww..w..ww..', 'wwwww.w.wwwww', '..ww..w..ww..', '..w...w...w..', '......w......']),
  twiceLengths: art(['......w......', '..w...w...w..', '.ww...w...ww.', 'wwwww.w.wwwww', '.ww...w...ww.', '..w...w...w..', '......w......']),
  /** Signs as in the key (AC12): a sharp and a flat before a note. */
  asInKey: art(['.w.w..w......', 'wwwww.w......', '.w.w..www....', '.w.w..w.w.ww.', 'wwwww.ww.wwww', '.w.w..w...ww.']),
  /** The rest of a hand picked (AC13): heads in a frame open on the right. */
  pickRest: art(['wwww...w.....', 'w......ww....', 'w......www...', 'w.ww.wwwwwwww', 'w.ww.wwwwwwww', 'w......www...', 'w......ww....', 'wwww...w.....']),
  secondAbove: art(['......www..', '.....wwwww.', '.www..www..', 'w...w......', '.www.......']),
  secondBelow: art(['......www..', '.....w...w.', '.www..www..', 'wwwww......', '.www.......']),
  /** The key and the time from a bar on (core_09.AC109): a bar line, and after it a sharp or a 4 over a 4. */
  keyFrom: art(['w........', 'w...w.w..', 'w..wwwww.', 'w...w.w..', 'w...w.w..', 'w...w.w..', 'w..wwwww.', 'w...w.w..', 'w........']),
  timeFrom: art(['w..w..w', 'w..w..w', 'w..wwww', 'w.....w', 'w......', 'w..w..w', 'w..w..w', 'w..wwww', 'w.....w']),
  /** One grace note fewer: the grace note and a minus. */
  graceRemove: art(['....w......', '....ww.....', '....w.w....', '....w......', '....w.wwwww', '....w......', '.wwww......', 'wwwww......', '.www.......']),
  /** The ornament signs (core_09.AC106), as the staff prints them. */
  trill: art(['..w........', '.www.......', '..w.w.ww.w.', '..w.ww..w.w', '..w.w......', '..w.w......', '...ww......']),
  upperMordent: art(['...........', '..w...w...w', '.w.w.w.w.w.', 'w...w...w..', '...........']),
  lowerMordent: art(['.....w.....', '.....w.....', '.....w.....', '..w..ww...w', '.w.w.w.w.w.', 'w...ww..w..', '.....w.....', '.....w.....', '.....w.....']),
  turn: art(['...........', '.ww....www.', 'w..w..w...w', 'w...ww..w.w', '.www....ww.']),
  /** How strong the reading helps stand (ft_1_02d.AC61): a note and its name, the letter's stroke thick, thin or in dots. */
  helpFull: art(['....w......', '....w......', '....w......', '....w..www.', '....w.wwwww', '....w.ww...', '.wwww.ww...', 'wwwww.wwwww', '.www...www.']),
  helpSoft: art(['....w......', '....w......', '....w......', '....w..www.', '....w.w...w', '....w.w....', '.wwww.w....', 'wwwww.w...w', '.www...www.']),
  helpFaint: art(['....w......', '....w......', '....w......', '....w...w..', '....w.w...w', '....w......', '.wwww.w....', 'wwwww.....w', '.www....w..']),
  /** The time panel: a 4 over a 4. */
  timePanel: art(['w..w', 'w..w', 'wwww', '...w', '....', 'w..w', 'w..w', 'wwww', '...w']),
  close: art(['w.....w', '.w...w.', '..w.w..', '...w...', '..w.w..', '.w...w.', 'w.....w']),
  // an hourglass: the game waits for the player
  wait: art(['wwwwwww', '.w.w.w.', '..w.w..', '...w...', '..w.w..', '.w.w.w.', 'wwwwwww']),
  // a note running forward
  tempo: art(TEMPO),
  // the running note under a fermata: the tempo runs, and waits for the player (core_01.AC12)
  follow: art(['....w..ggggg..', '....w.g.....g.', '....w.g..g..g.', '....w.........', '....w.....w...', '....w.....ww..', '....w.wwwwwww.', '.wwww.....ww..', 'wwwww.....w...', '.www..........']),
  // the same, the note gold: the first note played starts the piece, no count-in (core_01.AC10)
  tempoFirstNote: art(TEMPO.map((row) => [...row].map((c, x) => (c === 'w' && x <= 4 ? 'g' : c)).join(''))),
  autoReset: autoReset(),
  clickSound: fromAscii(['....kk.......', '...kgkk.k....', '...kgkkkk..w.', '..kggkgk.w..w', '..kgkggk.w..w', '.kgkgggk.w..w', '.kkggggk.w..w', 'kgggggggk..w.', 'kGGGGGGGk....', 'kkkkkkkkk....'], LEGEND),
  click: fromAscii(['....kk...', '...kgkk.k', '...kgkkkk', '..kggkgk.', '..kgkggk.', '.kgkgggk.', '.kkggggk.', 'kgggggggk', 'kGGGGGGGk', 'kkkkkkkkk'], LEGEND),
  section: section(),
  /** The piece maker's edit tools (pictures instead of words): undo, redo, delete. */
  undo: art(UNDO),
  redo: art(mirror(UNDO)),
  trash: art(['..wwww..', 'wwwwwwww', '........', '.wwwwww.', '.w.ww.w.', '.w.ww.w.', '.w.ww.w.', '.wwwwww.']),
  /** Try it (play the piece yourself) and Stop (the piece maker's Listen while it plays). */
  play: art(['w....', 'ww...', 'www..', 'wwww.', 'wwwww', 'wwww.', 'www..', 'ww...', 'w....']),
  /** On to the next one (the colour row's next tune, ft_1_61): play's triangle against a bar, so it never reads as play. */
  skip: art(['w.....w', 'ww....w', 'www...w', 'wwww..w', 'wwwww.w', 'wwww..w', 'www...w', 'ww....w', 'w.....w']),
  stop: art(['wwwwwww', 'wwwwwww', 'wwwwwww', 'wwwwwww', 'wwwwwww', 'wwwwwww', 'wwwwwww']),
  /** The name box's delete (a key with a cross, pointing left) and done (a tick). */
  backspace: art(['...wwwwwwwww', '..w........w', '.w..w...w..w', 'w....w.w...w', 'w.....w....w', 'w....w.w...w', '.w..w...w..w', '..w........w', '...wwwwwwwww']),
  tick: art(['.........w', '........ww', '.......ww.', 'w.....ww..', 'ww...ww...', '.ww.ww....', '..www.....', '...w......']),
  /** The book's orders (ft_1_12.AC11): as listed (1 2 3), by stars, by deadline (an hourglass), by title (A to Z), by the last play (a clock). By level it is the steps. */
  orderBook: orderBook(),
  orderAchieved: fromAscii(['....k....', '...kgk...', 'kkkkgkkkk', 'kgggggggk', '.kgggggk.', '..kgggk..', '.kggkggk.', '.kgk.kgk.', '.kk...kk.'], LEGEND),
  orderDeadline: art(['wwwwwww', 'w.....w', '.w...w.', '..w.w..', '...w...', '..w.w..', '.w.g.w.', 'wgggggw', 'wwwwwww']),
  orderTitle: art(['.w...www', 'w.w....w', 'www...w.', 'w.w..w..', 'w.w..www']),
  orderRecent: art(['..wwwww..', '.w.....w.', 'w...w...w', 'w...w...w', 'w...www.w', 'w.......w', '.w.....w.', '..wwwww..']),
  /** The bookmark of every piece in the book (ft_1_12.AC10): an open book, a line of writing on each page. */
  /** The Drafts bookmark (ft_0_11 rule 5): a written page with a gold seal at its foot, still to be signed. */
  draftSeal: fromAscii(['wwwwwww..', 'w.....w..', 'w.www.w..', 'w.....w..', 'w.www.w..', 'w....ggg.', 'w...ggGgg', 'wwwwgGGGg', '....ggGgg', '.....ggg.'], LEGEND),
  bookOpen: art(['.ww.....ww.', 'w..ww.ww..w', 'w....w....w', 'w.ww.w.ww.w', 'w....w....w', 'w.ww.w.ww.w', 'w....w....w', 'wwwwwwwwwww']),
  /** The characters' pieces' bookmark (ft_1_12.AC10): a head, dark hair over a face. */
  head: fromAscii(['...kkkk...', '.kkkkkkkk.', 'kkkkkkkkkk', 'kksssssskk', 'kssksskssk', 'kssssssssk', 'kssskksssk', '.kssssssk.', '..kkkkkk..'], LEGEND),
  /** The teacher's young-player page (ft_1_61): a child holding up a red and a gold note bubble. */
  young: fromAscii(['...kkkk...', '..knnnnk..', 'rrknssnkgg', 'rrksssskgg', '.w.kkkk.w.', '..wwwwww..', '...wwww...', '...wwww...', '...w..w...'], { ...LEGEND, n: C.brown, r: C.red, g: C.gold }),
  /** The teacher's pieces' bookmark (ft_1_12.AC10): a small white mortarboard with its gold tassel, to fit a ribbon. */
  teacherHat: fromAscii(['.....ww.....', '...wwwwww...', '.wwwwwwwwww.', 'wwwwwwwwwwwg', '..wwwwwww..g', '..wwwwwww..g', '..wwwwwww.gg', '...........g'], LEGEND),
  /** The order button itself: an arrow up beside an arrow down. */
  /** The book's composer filter (ft_1_12.AC15): a quill. TODO(painter, R2) in ft_1_12. */
  composer: art(['.......www', '......wwww', '.....www.w', '....www.w.', '...www.w..', '..wwwww...', '.ww.......', 'w.........']),
  /** The book's style filter (core_05.AC6): a label on its string. TODO(painter, R2) in core_05. */
  style: art(['...wwwwwww', '..wwwwwwww', '.wwwwwwwww', 'ww..wwwwww', 'ww..wwwwww', '.wwwwwwwww', '..wwwwwwww', '...wwwwwww']),
  order: art(['.w.....', 'www..w.', 'wwww.w.', '.w...w.', '.w...w.', '.w.wwww', '.w..ww.', '.w...w.']),
  /** A piece card's choices (ft_1_12.AC18): three dots. */
  cardMore: art(['ww.ww.ww', 'ww.ww.ww']),
  /** Put a piece into a workset (ft_1_65 rule 4): a bookmark with a plus on it. */
  toWorkset: art(['wwwwwww', 'w.....w', 'w..w..w', 'w.www.w', 'w..w..w', 'w.....w', 'w..w..w', 'w.w.w.w', 'ww...ww']),
  /** Take a piece out of the open workset (ft_1_65 rule 5): the same bookmark with a minus, so it reads as out of this workset, not hidden. */
  fromWorkset: art(['wwwwwww', 'w.....w', 'w.....w', 'w.www.w', 'w.www.w', 'w.....w', 'w..w..w', 'w.w.w.w', 'ww...ww']),
  /** The workset choices on a card (ft_1_65 rule 4): the numerals 1, 2 and 3. */
  workset1: art(['..w..', '.ww..', 'w.w..', '..w..', '..w..', '..w..', 'wwwww']),
  workset2: art(['.www.', 'w...w', '....w', '...w.', '..w..', '.w...', 'wwwww']),
  workset3: art(['wwww.', '....w', '....w', '.www.', '....w', '....w', 'wwww.']),
  /** Put a piece first in the book (ft_1_12.AC13): an arrow up to a bar. */
  pin: art(['wwwwwww', '.......', '...w...', '..www..', '.wwwww.', '...w...', '...w...']),
  /** The piece list: three cards stacked (the score screens' way back to the pieces, ft_1_12). */
  // a wrench, its open jaw at the top right: the admin pages from a player's settings (ft_1_07.AC17)
  wrench: art(['......w...', '.....ww..w', '.....wwwww', '....wwwww.', '...www....', '..www.....', '.www......', 'www.......', 'ww........']),
  pieces: art(['wwwwwwwww', 'w.......w', 'wwwwwwwww', '.........', 'wwwwwwwww', 'w.......w', 'wwwwwwwww', '.........', 'wwwwwwwww']),
  /** The piece book's song bookmark (ft_1_36 rule 13): a bookmark with a note on it; the painter's picture replaces it. */
  songs: art(['wwwwwwwww', 'w....ww.w', 'w....w.ww', 'w....w..w', 'w..www..w', 'w.wwww..w', 'w..ww...w', 'w.......w', 'w..w.w..w', 'ww.....ww']),
  /** A song page's fold sign (ft_1_36 rule 10), an open angle so it is not taken for play: pointing right while its rows are folded away, down while they show. */
  folded: art(['ww...', '.ww..', '..ww.', '...ww', '..ww.', '.ww..', 'ww...']),
  unfolded: art(['ww...ww', '.ww.ww.', '..www..', '...w...']),
  /** Two white piano keys with their black one, and a lightbulb beside: the key light off and on (ft_Y_06). */
  keyLight: fromAscii(['wwkkkww..www.', 'wwkkkww.w...w', 'wwkkkww.w...w', 'wwkkkww.w...w', 'wwkkkww..www.', 'wwkkkww......', 'www.www..www.', 'www.www...w..', 'www.www......', 'www.www......'], LEGEND),
  keyLightOn: fromAscii(['wwkkkww..ggg.', 'wwkkkww.ggggg', 'wwkkkww.ggggg', 'wwkkkww.ggggg', 'wwkkkww..ggg.', 'wwkkkww......', 'www.www..www.', 'www.www...w..', 'www.www......', 'www.www......'], LEGEND),
  /** A box with an arrow out of its corner: this button leaves the game for a page in the browser. */
  external: art(['....www', '.....ww', 'ww..w.w', 'w..w..w', 'w.....w', 'w.....w', 'wwwwwww']),
  /** The marks of a link (a curled arrow: the piece again) and a blank (a dashed outline: not written yet) on a song page's row. */
  link: art(['..www..', '.w...w.', 'w.....w', 'w...w.w', '.....ww', '...wwww', '.......']),
  blank: art(['ww.w.ww', 'w.....w', '.......', 'w.....w', '.......', 'w.....w', 'ww.w.ww']),
  // making a song (ft_1_36 rule 12): add a row, name it, move it
  add: art(['...w...', '...w...', '...w...', 'wwwwwww', '...w...', '...w...', '...w...']),
  /** Practice's tempo a step slower and faster (the strip's - and +): strokes two pixels thick, so they read as well as the percent between them. */
  slower: art(['wwwwwwwwww', 'wwwwwwwwww']),
  faster: art(['....ww....', '....ww....', '....ww....', '....ww....', 'wwwwwwwwww', 'wwwwwwwwww', '....ww....', '....ww....', '....ww....', '....ww....']),
  rename: art(['.....ww', '....w.w', '...w.w.', '..w.w..', '.w.w...', 'ww.....', 'www....']),
  move: art(['...w...', '..www..', '.w.w.w.', '...w...', '.w.w.w.', '..www..', '...w...']),
  /** A row's meter (slot 4 of the song page's bubble): a 3 over a 4, as a time signature. */
  /** Write a part in the piece maker (slot 5 and a blank row's button): a note with a pen across its stem, unlike Name's pencil. */
  write: art(['...w....ww', '...w...ww.', '...w..ww..', '...w.ww...', '...www....', '.wwww.....', 'wwwww.....', '.www......']),
  meter: art(['www', '..w', '.ww', '..w', 'www', 'w.w', 'w.w', 'www', '..w', '..w']),
  /** A song's chords and backing track (ft_1_81): a guitar; the screens show the sharp one of `practiceIcons.ts`. */
  guitar: art(['.......www', '.......ww.', '......w...', '.....w....', '.wwww.....', 'wwwww.....', 'ww..www...', 'ww..www...', 'wwwwww....', '.wwww.....']),
  /** The song's band under the student (ft_1_81): the guitar of its backing, sounding. */
  band: art(['.......www....', '.......ww.....', '......w.......', '.....w......w.', '.wwww....w...w', 'wwwww.....w..w', 'ww..www...w..w', 'ww..www...w..w', 'wwwwww...w...w', '.wwww.......w.']),
  /** The band goes after the student's note (ft_1_83). */
  bandFollows: art(['.......www.........g', '.......ww..........g', '......w............g', '.....w......w......g', '.wwww.......ww.....g', 'wwwww......www.....g', 'ww..www.....ww.....g', 'ww..www.....w...gggg', 'wwwwww.........ggggg', '.wwww...........ggg.']),
  /** The band goes by the student's chords (ft_1_83). */
  bandChords: art(['.......www.........g', '.......ww..........g', '......w.........gggg', '.....w......w...gggg', '.wwww.......ww.....g', 'wwwww......www..gggg', 'ww..www.....ww..gggg', 'ww..www.....w......g', 'wwwwww..........gggg', '.wwww...........gggg']),
  /** The backing's chords on the piano (ft_1_81): three white keys and their black ones. */
  pianoKeys: art(['wwwwwwwwwww', 'w.ww.w.ww.w', 'w.ww.w.ww.w', 'w.ww.w.ww.w', 'w.ww.w.ww.w', 'w...w.w...w', 'w...w.w...w', 'w...w.w...w', 'wwwwwwwwwww']),
  /** Swing: two beamed eighths, the first long, the second short. */
  swing: art(['..wwwwwwww', '..wwwwwwww', '..w......w', '..w......w', '..w......w', 'www....www', 'www....www', '..........', 'wwwwww.www', 'wwwwww.www']),
  /** The ways a backing is played (ft_1_81), each as its bar looks: low dots are the bass, high ones the chord, left to right in time. */
  feelHeld: art(['wwwwwwwwwwww', '............', 'wwwwwwwwwwww', '............', '............', 'wwwwwwwwwwww', '............', 'gggggggggggg', 'gggggggggggg']),
  feelTurns: art(['....ww....ww', '....ww....ww', '............', '....ww....ww', '............', '....ww....ww', '............', 'gg....gg....', 'gg....gg....']),
  feelBroken: art(['.........ww.', '.........ww.', '......ww....', '......ww....', '............', '...ww.......', '...ww.......', 'gg..........', 'gg..........']),
  feelPompe: art(['w..ww.w..ww.', 'w..ww.w..ww.', '............', 'w..ww.w..ww.', '............', 'w..ww.w..ww.', '............', 'gg....gg....', 'gg....gg....']),
  feelStyle: art(['ww.w.ww.w.ww', 'ww.w.ww.w.ww', 'ww...ww...ww', '............', '............', '............', '............', 'ggg.ggg.ggg.', 'ggg.ggg.ggg.']),
  feelWalk: art(['...ww....ww.', '...ww....ww.', '............', '.........gg.', '......gggg..', '......gg....', '...gg.......', 'gggg........', 'gg..........']),
  // a saxophone: the neck and mouthpiece, the long body, the bell turned up
  saxophone: art(['.www......', 'ww.ww.....', '....w.....', '....ww....', '....gw..ww', '....ww.www', '....gw.ww.', '....wwwww.', '....wwwww.', '.....www..']),
  /** A chord in two halves (ft_1_81): a bar's box with a line down its middle. */
  halves: art(['wwwwwwwwwwwww', 'w.....w.....w', 'w.....w.....w', 'w.....w.....w', 'w.....w.....w', 'w.....w.....w', 'w.....w.....w', 'wwwwwwwwwwwww']),
  /** The song's chord names over the staff (ft_1_81 rule 19): a C7 over staff lines. */
  chordLine: art(['.wwww.wwwww', 'w.........w', 'w........w.', 'w........w.', 'w.......w..', '.wwww...w..', '...........', 'wwwwwwwwwww', '...........', 'wwwwwwwwwww']),
  /** How loud the band is (ft_1_81 rule 21): rising bars on a line, one more with each step. */
  volume1: art(['............', '............', '............', '............', '............', '............', '............', '............', 'w...........', 'wwwwwwwwwwww']),
  volume2: art(['............', '............', '............', '............', '............', '............', '...w........', '...w........', 'w..w........', 'wwwwwwwwwwww']),
  volume3: art(['............', '............', '............', '............', '.....w......', '.....w......', '...w.w......', '...w.w......', 'w..w.w......', 'wwwwwwwwwwww']),
  volume4: art(['............', '............', '........w...', '........w...', '.....w..w...', '.....w..w...', '...w.w..w...', '...w.w..w...', 'w..w.w..w...', 'wwwwwwwwwwww']),
  volume5: art(['...........w', '...........w', '........w..w', '........w..w', '.....w..w..w', '.....w..w..w', '...w.w..w..w', '...w.w..w..w', 'w..w.w..w..w', 'wwwwwwwwwwww']),
  softer1: art(['............', '............', 'wwwww.......', '............', '............', '............', '............', '............', 'w...........', 'w..w.w..w..w']),
  softer2: art(['............', '............', 'wwwww.......', '............', '............', '............', '...w........', '...w........', 'w..w........', 'w..w.w..w..w']),
  softer3: art(['............', '............', 'wwwww.......', '............', '.....w......', '.....w......', '...w.w......', '...w.w......', 'w..w.w......', 'w..w.w..w..w']),
  softer4: art(['............', '............', 'wwwww...w...', '........w...', '.....w..w...', '.....w..w...', '...w.w..w...', '...w.w..w...', 'w..w.w..w...', 'w..w.w..w..w']),
  softer5: art(['...........w', '...........w', 'wwwww...w..w', '........w..w', '.....w..w..w', '.....w..w..w', '...w.w..w..w', '...w.w..w..w', 'w..w.w..w..w', 'w..w.w..w..w']),
  louder1: art(['..w.........', '..w.........', 'wwwww.......', '..w.........', '..w.........', '............', '............', '............', 'w...........', 'w..w.w..w..w']),
  louder2: art(['..w.........', '..w.........', 'wwwww.......', '..w.........', '..w.........', '............', '...w........', '...w........', 'w..w........', 'w..w.w..w..w']),
  louder3: art(['..w.........', '..w.........', 'wwwww.......', '..w.........', '..w..w......', '.....w......', '...w.w......', '...w.w......', 'w..w.w......', 'w..w.w..w..w']),
  louder4: art(['..w.........', '..w.........', 'wwwww...w...', '..w.....w...', '..w..w..w...', '.....w..w...', '...w.w..w...', '...w.w..w...', 'w..w.w..w...', 'w..w.w..w..w']),
  louder5: art(['..w........w', '..w........w', 'wwwww...w..w', '..w.....w..w', '..w..w..w..w', '.....w..w..w', '...w.w..w..w', '...w.w..w..w', 'w..w.w..w..w', 'w..w.w..w..w']),
  /** Trading bars (ft_1_81): one way in gold, the answer back in white. */
  trade: art(['.......g....', '........gg..', 'gggggggggggg', '........gg..', '.......g....', '....w.......', '..ww........', 'wwwwwwwwwwww', '..ww........', '....w.......']),
  /** Start over (practice, the score's Play again, a trainer's new round): a loop with an arrow. */
  repeat: art(REPEAT),
  /**
   * The ear trainer's Repeat (the sound comes again by itself after a quiet while): an ear with a small loop beside it, so it
   * is told from Listen's ear and from the loop of start over. Original, a few pixels.
   */
  listenRepeat: art([
    '.wwwww.......',
    'ww...ww..ww..',
    'w.....w.w..w.',
    'w....w..w.www',
    'ww...w..w..w.',
    '.ww..w...w...',
    '..ww.w.......',
    '....ww.......',
  ]),
  /** A trainer's step: stairs, beside the step's number or name (the strip's `ToolbarItem.value`). */
  steps: art(['.......www', '.......www', '....wwwwww', '....wwwwww', '.wwwwwwwww', '.wwwwwwwww']),
  noteNames: art(NOTE),
  noteNamesOn: noteWithName(),
  /** The note drill (ft_1_51): a card with a note head on it, a second card behind it. */
  drill: art(['...wwwwww', '...w....w', 'wwwwww..w', 'w....w..w', 'w....w..w', 'w.ww.w..w', 'w.ww.wwww', 'w....w...', 'wwwwww...']),
  fingers: fingers(),
  // a floppy disk: the shutter at the top, the label below
  // an exclamation mark: something went wrong (the top area's red sign). a plain bar and dot
  alert: art(['.www.', '.www.', '.www.', '.www.', '.www.', '.www.', '.....', '.www.', '.www.']),
  save: art(['wwwwwwwww.', 'w.w...w.ww', 'w.w...w..w', 'w.wwwww..w', 'w........w', 'w.wwwwww.w', 'w.w....w.w', 'w.w....w.w', 'w.w....w.w', 'wwwwwwwwww']),
  // an arrow coming down into a tray: a file comes in
  importFile: art(['....w....', '....w....', '....w....', '..wwwww..', 'w..www..w', 'w...w...w', 'w.......w', 'w.......w', 'wwwwwwwww']),
  // an arrow going up out of a tray: a file goes out
  exportFile: art(['....w....', '...www...', '..wwwww..', '....w....', '....w....', 'w...w...w', 'w.......w', 'w.......w', 'wwwwwwwww']),
  /** The piece maker's bar tools: copy the bar (two sheets), paste it at the end (a clipboard). */
  copy: art(['wwwwww...', 'w....w...', 'w..wwwwww', 'w..w....w', 'w..w....w', 'wwww....w', '...w....w', '...w....w', '...wwwwww']),
  paste: art(['..wwww..', 'wwwwwwww', 'w......w', 'w.wwww.w', 'w......w', 'w.wwww.w', 'w......w', 'w.www..w', 'w......w', 'wwwwwwww']),
  /** The tie tools: a tie over two notes; a tie from a note to the pointer (pick the note it goes to); ties along three notes (all). */
  tie: art(['...wwwww...', '..w.....w..', '...........', '.www....www', 'wwww...wwww', 'www....www.']),
  tiePick: art(['...wwwww...', '..w.....w..', '...........', '.www...w...', 'wwww...ww..', 'www....www.', '.......ww..', '.......w.w.']),
  tieAll: art(['...wwwww..wwwww...', '..w.....ww.....w..', '..................', '.www....www....www', 'wwww...wwww...wwww', 'www....www....www.']),
  /** The slur tools (core_09.AC30): a curve over two notes; the same curve with a pointer under its end note (pick the note it goes to). */
  slur: art(['..wwwwwww..', '.w.......w.', '...........', '.ww.....ww.', '.ww.....ww.']),
  slurPick: art(['..wwwwwww..', '.w.......w.', '...........', '.ww.....ww.', '.ww.....ww.', '.......ww..', '.......w.w.']),
  /** The pre-note (grace note, core_09.AC35): a small note with a slash through its stem before a quarter note. Original, a few pixels. */
  grace: art(['.........w', '...w.....w', '..ww.....w', '..w......w', '.ww......w', 'w.w......w', 'www......w', '.w....wwww', '.....wwwww', '......www.']),
  /** The circle of fifths (ft_1_28): a ring round a sharp sign: the keys and their signs. */
  circle: art(['...wwwww...', '..w.....w..', '.w..w.w..w.', 'w..wwwww..w', 'w...w.w...w', 'w..wwwww..w', 'w...w.w...w', '.w.......w.', '..w.....w..', '...wwwww...']),
  /** Analyse (ft_1_12): a magnifying glass over a played line. */
  analyse: art(['..wwww....', '.w....w...', 'w......w..', 'w.w..w.w..', 'w..ww..w..', 'w......w..', '.w....w...', '..wwwwww..', '.......ww.', '........ww']),
  /** The tempo's percent: a gauge with its needle, beside the number (BPM in the tooltip). */
  speed: art(['..www..', '.w...w.', 'w...w.w', 'w..w..w', 'wwwwwww']),
  // a learning run's live readings in the foot strip (ft_1_32.AC17, d312), their words in the tooltip: the spread of the
  // gaps between notes (arrows apart), the wobble of the beat (a wave). Drawn here: no pack has these.
  spread: art(['.w...w.', 'ww...ww', 'wwwwwww', 'ww...ww', '.w...w.']),
  wobble: art(['.w...w...w.', 'w.w.w.w.w.w', '...w...w...']),
  /** The shape trainer's scale: five note heads climbing. */
  scale: art(['............ww', '............ww', '.........ww...', '.........ww...', '......ww......', '...ww.ww......', '...ww.........', 'ww............', 'ww............']),
  /** The shape trainer's triad: three heads stacked on one stem. */
  triad: art(['....w', '....w', '.wwww', 'www.w', '....w', '.wwww', 'www.w', '....w', '.wwww', 'www..']),
  /** A section from A to B, short enough for a plate of the bubble (18 across): the letters and an arrow, no bar lines. */
  sectionShort: sectionShort(),
  /** The shape trainer's hands, seen from above, palm down: the right hand's thumb on the left. */
  handRight: art(['...w.w.w..', '...w.w.w.w', '...w.w.w.w', '.w.w.w.w.w', '.w.wwwwwww', '.wwwwwwwww', '..wwwwwwww', '...wwwwwww', '...wwwwww.', '...wwwwww.']),
  handLeft: art(mirror(['...w.w.w..', '...w.w.w.w', '...w.w.w.w', '.w.w.w.w.w', '.w.wwwwwww', '.wwwwwwwww', '..wwwwwwww', '...wwwwwww', '...wwwwww.', '...wwwwww.'])),
  /** Both hands as big as one (ft_0_15 rule 6): the left hand and the right side by side. */
  handsPair: art(HAND.map((r, i) => `${mirror(HAND)[i]}${r}`)),
  /** Report a bug: a beetle (after the Kenney 1-Bit Pack's beetle, CC0). */
  bug: art(['.w......w.', 'w........w', 'ww......ww', 'www.ww.www', '.ww.ww.ww.', '...wwww...', '..w.ww.w..', '.w..ww..w.', '...w..w...', '...w..w...']),
  /** The bug reports kept: the beetle at the head of a list, so it is not taken for the beetle that writes a new one (ft_1_16). */
  bugList: art(['.w......w........', 'w........w..wwwww', 'ww......ww.......', 'www.ww.www.......', '.ww.ww.ww...wwwww', '...wwww..........', '..w.ww.w.........', '.w..ww..w...wwwww', '...w..w..........', '...w..w..........']),
  /** Played from memory (ft_1_39): the eye crossed out. TODO(painter, R2) in ft_1_39. */
  eyeShut: art(['w..wwww...', '.w....ww..', 'w.w.w...w.', 'w..w.w...w', 'w...w.w..w', '.ww..w.w..', '...www..w.']),
  /** How something looks is wrong (ft_1_16): an eye. */
  eye: art(['...wwww...', '.ww....ww.', 'w...ww...w', 'w..wwww..w', 'w...ww...w', '.ww....ww.', '...wwww...']),
  /** The settings' Learning page: a book (after the Kenney 1-Bit Pack's book, CC0). */
  learn: art(['wwwwwwwwww', '.wwwwwwwww', 'w.w.....ww', '.ww.www.ww', '.ww.....ww', '.wwwwwwwww', '.wwwwwwwww', '..wwwwwwww', 'w.wwwwwwww', '.wwwwwwwww']),
  // four bars rising, the last one gold: the stats pane of the latest plays (ft_1_12)
  // touch (ft_1_60): three dots under a slur, portato as written
  // the touches as written under three notes: portato dots under a slur, staccato dots, legato a slur, and plain notes for none
  touch: art(['..w...w...w.', '..w...w...w.', '..w...w...w.', 'www.www.www.', 'www.www.www.', '............', '.w...w...w..', 'w..........w', '.wwwwwwwwww.']),
  touchStaccato: art(['..w...w...w.', '..w...w...w.', '..w...w...w.', 'www.www.www.', 'www.www.www.', '............', '.w...w...w..', '............', '............']),
  touchLegato: art(['..w...w...w.', '..w...w...w.', '..w...w...w.', 'www.www.www.', 'www.www.www.', '............', '............', 'w..........w', '.wwwwwwwwww.']),
  touchOff: art(['..w...w...w.', '..w...w...w.', '..w...w...w.', 'www.www.www.', 'www.www.www.']),
  /** A hold bar filling from the left, a tick standing out of it where to let go: the touch's live fill (ft_1_60 rule 7). */
  touchFill: art(['........w...', 'wwwwwwwwwwww', 'wwwww...w..w', 'wwwww...w..w', 'wwwwwwwwwwww', '........w...']),
  statsPane: art(['.........gg', '.........gg', '......ww.gg', '......ww.gg', '...ww.ww.gg', '...ww.ww.gg', 'ww.ww.ww.gg', 'ww.ww.ww.gg', 'wwwwwwwwwww']),
  // a line graph over a gold dotted line held a row clear of the axis, as the learning stats draw the runs over the piece's own tempo (ft_1_32.AC9)
  learnGraph: art(['w..........', 'w.........w', 'w........w.', 'w...w...w..', 'w..w.w.w...', 'w.w...w....', 'ww.........', 'wg.g.g.g.g.', 'w..........', 'wwwwwwwwwww']),
});

/** Digits 3 x 5, and the signs a setting's value is written with: `valueIcon`. */
const VALUE_GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['www', 'w.w', 'w.w', 'w.w', 'www'], '1': ['.w.', 'ww.', '.w.', '.w.', 'www'], '2': ['ww.', '..w', '.w.', 'w..', 'www'],
  '3': ['ww.', '..w', '.w.', '..w', 'ww.'], '4': ['w.w', 'w.w', 'www', '..w', '..w'], '5': ['www', 'w..', 'ww.', '..w', 'ww.'],
  '6': ['.ww', 'w..', 'www', 'w.w', 'www'], '7': ['www', '..w', '.w.', '.w.', '.w.'], '8': ['www', 'w.w', 'www', 'w.w', 'www'], '9': ['www', 'w.w', 'www', '..w', 'ww.'],
  '-': ['...', '...', 'www', '...', '...'], x: ['w.w', 'w.w', '.w.', 'w.w', 'w.w'], v: ['..w', '..w', 'w.w', '.ww', '.w.'], '#': ['w.w', 'www', 'w.w', 'www', 'w.w'], A: LETTERS['A']!,
  // the tempo of a take (ft_1_02f.AC12)
  '100': ['.w..www.www', 'ww..w.w.w.w', '.w..w.w.w.w', '.w..w.w.w.w', 'www.www.www'], '75': ['www.www', '..w.w..', '.w..ww.', '.w....w', '.w..ww.'], '50': ['www.www', 'w...w.w', 'ww..w.w', '..w.w.w', 'ww..www'],
};

/** The glyphs `valueIcon` writes. */
export const VALUE_GLYPH_IDS: readonly string[] = Object.keys(VALUE_GLYPHS);

/**
 * A setting's picture with its current value written under it (d282): one plate of a group of settings in the bubble shows
 * which setting it is and what it is set to, a press moves it to the next value. `value` is one of `VALUE_GLYPHS`.
 * Named `<icon>.value.<glyph>` after a named icon (`iconId.ts`), so a sharp screen draws its sharp picture (d338).
 */
export function valueIcon(icon: Bitmap, value: string): Bitmap {
  const glyph = VALUE_GLYPHS[value];
  if (!glyph) return icon;
  const out = createBitmap(Math.max(icon.width, glyph[0]!.length), icon.height + 1 + glyph.length);
  blit(out, icon, Math.floor((out.width - icon.width) / 2), 0);
  blit(out, fromAscii(glyph, LEGEND), Math.floor((out.width - glyph[0]!.length) / 2), icon.height + 1);
  const name = iconNameOf(icon);
  return name && !name.recolour ? nameIcon(out, `${name.id}.value.${value}`) : out;
}

/**
 * The bars marked last, once more (core_03 rule 12): the loop of start over with the bars' numbers under it ("5-8"). Named
 * `tool.barsAgain.<bars>`, so a sharp screen writes the numbers (`barsAgainPicture`); the pixels alone are the loop. TODO(painter, R2) in core_03.
 */
export function barsAgainIcon(bars: string): Bitmap {
  const out = createBitmap(18, 14);
  blit(out, TOOL_ICONS.repeat, 3, 0);
  return nameIcon(out, `tool.barsAgain.${bars}`);
}

/**
 * `icon` struck through from its foot at the left to its head at the right in `colour` (the click off: a metronome struck
 * through, ft_1_35 rule 5), one pixel wide.
 */
export function struckThrough(icon: Bitmap, colour: number = C.red): Bitmap {
  const out = createBitmap(icon.width, icon.height);
  out.pixels.set(icon.pixels);
  const steps = Math.max(icon.width, icon.height);
  for (let i = 0; i < steps; i++) {
    const x = Math.round((i * (icon.width - 1)) / (steps - 1));
    const y = Math.round(icon.height - 1 - (i * (icon.height - 1)) / (steps - 1));
    out.pixels[y * icon.width + x] = colour;
  }
  return out;
}
