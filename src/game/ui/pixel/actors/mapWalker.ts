import type { Look, Ramp } from './figureModel';
import { INK } from './figureModel';

/**
 * The small walking figure for the map: about 13 blocks (25 fine pixels) tall, drawn by hand on MI2's grid as the 1991
 * game draws a far figure (a big head, a coat in one colour, dark boots), because the large figure at that size loses its
 * pixels. A person is told by the hat and the coat: both keep their colours and their outline, the rest is a hint.
 * Rows of letters, one letter a block; `COLOUR` says what each letter takes from the person's `Look`.
 */
export type WalkerView = 'side' | 'toward' | 'away';

/** Blocks: nine wide with the body's middle in column 4; one row over the head for a hat's crown. */
const WIDE = 9;
const HIGH = 13;
/** The steps of one walk: a foot forward, passing, the other forward, passing. */
export const WALKER_FRAMES = 4;

export interface WalkerFrame {
  readonly w: number;
  readonly h: number;
  /** RGBA, one pixel a block. */
  readonly rgba: Uint8Array;
}

const COLOUR: Readonly<Record<string, readonly [keyof Look['ramps'], number]>> = {
  H: ['accent', 2], h: ['accent', 1], i: ['accent', 3],
  R: ['hair', 2], r: ['hair', 1], W: ['hair', 3], w: ['hair', 2],
  S: ['skin', 3], s: ['skin', 2], d: ['skin', 1],
  C: ['top', 2], c: ['top', 1], l: ['top', 3], k: ['top', 0],
  A: ['accent', 2], a: ['accent', 1],
  T: ['bottom', 2], t: ['bottom', 0], B: ['feet', 2], b: ['feet', 0],
  Z: ['trim', 1],
};

const HEAD: Readonly<Record<WalkerView, readonly string[]>> = {
  side: ['...RRR...', '..RRRSS..', '..RRSeS..', '..RsSSSS.', '...dSS...'],
  toward: ['...RRR...', '..RRRRR..', '..ReSeR..', '..sSSSs..', '...dSd...'],
  away: ['...RRR...', '..RRRRR..', '..RRRRR..', '..rRRRr..', '...ddd...'],
};

/** A hat's three rows: the crown over the head, the crown, the band or brim. */
const HATS: Readonly<Record<Exclude<Look['headwear'], 'none'>, Readonly<Record<WalkerView, readonly string[]>>>> = {
  beanie: { side: ['...iH....', '..iHHHh..', '..hhhhh..'], toward: ['...HiH...', '..HHiHh..', '..hhhhh..'], away: ['...HiH...', '..HHHHh..', '..hhhhh..'] },
  stocking: { side: ['...iHH...', '.HHHHHH..', 'hH.hhhh..'], toward: ['...HiH...', '.HHHHHH..', 'h..hhhh..'], away: ['...HiH...', '..HHHHHH.', '..hhhhHh.'] },
  brimhat: { side: ['...iHH...', '...hhh...', '.iHHHHHi.'], toward: ['...HiH...', '...hhh...', '.HHiiHHh.'], away: ['...HiH...', '...hhh...', '.HHHHHHh.'] },
  cap: { side: ['...lCC...', '..CCCCC..', '..ZZZBBB.'], toward: ['...ClC...', '..CCCCC..', '..BBBBB..'], away: ['...ClC...', '..CCCCC..', '..ZZZZZ..'] },
  papercap: { side: ['..lll....', '..llllC..', '..CCCCC..'], toward: ['...lll...', '..llllC..', '..CCCCC..'], away: ['...lll...', '..llllC..', '..CCCCC..'] },
};

/** The coat, four rows: the arms swing against the legs. */
const COAT: Readonly<Record<WalkerView, readonly (readonly string[])[]>> = {
  side: [
    ['..cCCl...', '.CcCCl...', 'SCcCCl...', '..kCCC...'],
    ['..cCCl...', '..cCcl...', '..cCcl...', '..kCSC...'],
    ['..cCCl...', '..cCClC..', '..cCCClS.', '..kCCC...'],
    ['..cCCl...', '..cCcl...', '..cCcl...', '..kCSC...'],
  ],
  toward: [
    ['..CCACl..', '.cCCACCl.', '.cCCACC.S', '.SkCACl..'],
    ['..CCACl..', '.cCCACCl.', '.ckCACkl.', '.SkCACCS.'],
    ['..CCACl..', '.cCCACCl.', 'S.CCACCl.', '..kCACkS.'],
    ['..CCACl..', '.cCCACCl.', '.ckCACkl.', '.SkCACCS.'],
  ],
  away: [
    ['..cCCCl..', '.cCCCCCl.', 's.CCCCCl.', '..kCcCkS.'],
    ['..cCCCl..', '.cCCCCCl.', '.ckCcCkl.', '.skCcCCS.'],
    ['..cCCCl..', '.cCCCCCl.', '.cCCCCC.S', '.skCcCk..'],
    ['..cCCCl..', '.cCCCCCl.', '.ckCcCkl.', '.skCcCCS.'],
  ],
};

/** The legs, three rows: the far leg, and the leg behind the body, are in shade. */
const LEGS: Readonly<Record<WalkerView, readonly (readonly string[])[]>> = {
  side: [
    ['..tTTT...', '.tt..TT..', '.bb..BBB.'],
    ['...tTT...', '..bbTT...', '....BBB..'],
    ['..TTTt...', '.TT..tt..', '.BB..bbb.'],
    ['...TTt...', '..BBtt...', '....bbb..'],
  ],
  toward: [
    ['..tt.TT..', '..bb.TT..', '.....BBB.'],
    ['..TT.TT..', '..TT.bb..', '.BBB.....'],
    ['..TT.tt..', '..TT.bb..', '.BBB.....'],
    ['..TT.TT..', '..bb.TT..', '.....BBB.'],
  ],
  away: [
    ['..TT.tt..', '..TT.bb..', '..BB.....'],
    ['..TT.TT..', '..bb.TT..', '.....BB..'],
    ['..tt.TT..', '..bb.TT..', '.....BB..'],
    ['..TT.TT..', '..TT.bb..', '..BB.....'],
  ],
};

type Rows = string[][];
const rowsOf = (rows: readonly string[]): Rows => rows.map((row) => [...row]);
/** Lays the letters of `over` that are not clear on `under`, from row `at` down. */
function lay(under: Rows, over: readonly string[], at: number): void {
  over.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.' && under[at + y]) under[at + y]![x] = c; }));
}

function headOf(k: Look, view: WalkerView): Rows {
  const head = rowsOf(['.........', ...HEAD[view]]);
  const bare = k.hair === 'bald' || k.hair === 'none';
  if (bare) head.forEach((row, y) => row.forEach((c, x) => { if (c === 'R' && (y < 3 || k.hair === 'none')) row[x] = view === 'away' ? 's' : 'S'; }));
  if (k.hair === 'long') lay(head, view === 'side' ? ['..R......', '..RR.....'] : view === 'away' ? ['..RRRRR..', '..RRRRR..'] : ['..R...R..', '..R...R..'], 4);
  if (k.hair === 'bun') lay(head, view === 'side' ? ['..RR.....', '.RR......'] : ['....R....'], 0);
  if (k.hair === 'bun' && view === 'away') lay(head, ['....W....', '....r....'], 2);
  if (k.beard === 'full') lay(head, view === 'side' ? ['..R.WWS..', '...wWW...'] : view === 'toward' ? ['..WWSWw..', '...WWw...'] : ['..w...w..'], 4);
  if (k.beard === 'moustache' && view !== 'away') lay(head, view === 'side' ? ['.....RR..'] : ['...RRR...'], 4);
  if (k.headwear !== 'none') {
    const hat = HATS[k.headwear][view];
    lay(head, ['ooooooooo', 'ooooooooo'], 0);
    lay(head, hat, 0);
    // the brow row keeps its skin and hair wherever the hat leaves it open
    head.forEach((row) => row.forEach((c, x) => { if (c === 'o') row[x] = '.'; }));
  }
  return head;
}

/** One person's rows of letters in a view and a step, top row first. */
function rowsFor(k: Look, view: WalkerView, step: number): Rows {
  const coat = rowsOf(COAT[view][step]!);
  const legs = rowsOf(LEGS[view][step]!);
  const open = k.top === 'jacket' || k.top === 'coat' || k.top === 'longcoat' || k.top === 'vest';
  if (!open) coat.forEach((row) => row.forEach((c, x) => { if (c === 'A') row[x] = 'C'; }));
  if ((k.build ?? 1) > 1.1) lay(coat, view === 'side' ? ['.........', '.....C...', '.....Cl..', '.....C...'] : ['.........', '.........', '..C...C..', '.........'], 0);
  if (k.top === 'coat' || k.top === 'longcoat') lay(legs, view === 'side' ? ['..kCCl...'] : view === 'away' ? ['..CCcCC..'] : ['..CkakC..'], 0);
  if (k.top === 'longcoat') lay(legs, view === 'side' ? ['..kCCCl..'] : view === 'away' ? ['.kCCcCCC.'] : ['.kCkakCC.'], 1);
  if (k.bottom !== 'trousers') lay(legs, view === 'side' ? ['..tTTT...', '..tTTTT..'] : ['..tTTTT..', '.tTTTTTT.'], 0);
  // a child is a block shorter in the coat and in the legs, under the same head
  if (k.child) {
    coat.splice(2, 1);
    legs.splice(k.bottom === 'trousers' ? 0 : 1, 1);
  }
  if (k.top === 'striped') coat.forEach((row, y) => { if (y % 2) row.forEach((c, x) => { if ('Cclk'.includes(c)) row[x] = 'Z'; }); });
  return [...headOf(k, view), ...coat, ...legs];
}

/** The four steps of a person walking on the map, one pixel a block, the feet on the last row; facing right from the side. */
export function walkerFrames(k: Look, view: WalkerView): WalkerFrame[] {
  return Array.from({ length: WALKER_FRAMES }, (_, step) => {
    const rows = rowsFor(k, view, step);
    const rgba = new Uint8Array(WIDE * HIGH * 4);
    const top = HIGH - rows.length;
    rows.forEach((row, y) => row.forEach((letter, x) => {
      if (letter === '.') return;
      const colour = letter === 'e' ? INK : toneOf(k, letter);
      rgba.set([(colour >> 16) & 255, (colour >> 8) & 255, colour & 255, 255], ((top + y) * WIDE + x) * 4);
    }));
    return { w: WIDE, h: HIGH, rgba };
  });
}

function toneOf(k: Look, letter: string): number {
  const [material, tone] = COLOUR[letter]!;
  return (k.ramps[material] as Ramp)[tone]!;
}
