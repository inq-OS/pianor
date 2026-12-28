/**
 * Made pieces for the auto-player's check (ft_1_57 testing tool 6, AC18): short pieces written for each musical element
 * alone and for each pair of elements, since the corpus holds only the combinations composers wrote. Each element is one
 * 4/4 bar in sixteenths (`L:1/16`) whose first voice starts and ends on c, so any two can follow each other with a tie between them.
 * A pair is made two ways: one element in each hand at once, and the first tied into the second in one hand.
 */
import type { Chart } from '../../src/core/chart';
import { compilePiece } from '../../src/core/piece/compile';

/** The elements, each a bar of 16 sixteenths in the right hand's octave, starting and ending on c. */
export const ELEMENTS: Readonly<Record<string, string>> = {
  quarters: 'c4 d4 e4 c4',
  eighths: 'c2 d2 e2 f2 g2 f2 e2 c2',
  sixteenths: 'cdef gfed cdef edcc',
  thirtyseconds: 'c/d/e/f/ g2 a4 g4 f2 c2',
  dotted: 'c3d e3f g3f e3c',
  doubleDotted: 'c7d e4 c4',
  triplets: '(3c2d2e2 f4 (3g2f2e2 c4',
  sixteenthTriplets: '(3cde f2 (3gfe d2 e4 c4',
  quintupletsSextuplets: '(5:4:5cdefg f4 (6:4:6gfedcd c4',
  mixedTriplets: '(3:2:2c4d2 e4 (3:2:2f2g4 c4',
  tieInBar: 'c4- c4 d4 c4',
  rests: 'c4 z4 d4 c4',
  chords: '[ce]4 [df]4 [eg]4 c4',
  partialTie: '[c-e]4 [cg]4 d4 c4',
  graces: '{b}c4 d4 {f}e4 c4',
  fastRepeats: 'cccc cccc dddd cccc',
  leaps: "c4 c'4 g4 c4",
  touchMarks: 'c2 .d2 !wedge!e2 !tenuto!f2 !tenuto!.g2 !^!e2 d2 c2',
  swells: '!p!!<(!c2 d2 e2 f2!<)! !f!!>(!e2 !sfz!d2 c4!>)!',
  twoVoices: 'c4 d4 e4 c4 & G8 G8',
  gracesInTwoVoices: '{b}c4 d4 {f}e4 c4 & G8 G8',
};

/** The left hand's copy of a bar: every note two octaves down (c to C,), so it sits in the bass clef. */
export function lowered(bar: string): string {
  // c (C5) to C, (C3); c' to C; G (G4) to G,, (G2): letters inside a grace or chord too, a rest (z) and a sign's name (!wedge!) stay
  return bar.replace(/![^!]*!|([a-gA-G])('*)/g, (all, letter: string | undefined, up: string) => {
    if (letter === undefined) return all;
    if (letter === letter.toUpperCase()) return `${letter},,`;
    return up.length > 0 ? `${letter.toUpperCase()}${"'".repeat(up.length - 1)}` : `${letter.toUpperCase()},`;
  });
}

/** `bar` with its last note tied into the next bar (the last c; a bar of one voice). */
function tiedOut(bar: string): string {
  const at = bar.lastIndexOf('c');
  return `${bar.slice(0, at + 1)}${bar.slice(at + 1).replace(/^(\d*)/, '$1-')}`;
}

export interface MadePiece {
  id: string;
  abc: string;
  hands: ('RH' | 'LH')[];
}

const head = (hands: readonly string[]) => ['X:1', 'M:4/4', 'L:1/16', 'Q:1/4=90', 'K:C', ...(hands.length === 2 ? ['V:RH clef=treble', 'V:LH clef=bass'] : [])];
const END = 'c16 |]';

/** Every made piece: each element alone in each hand, and each ordered pair in both hands at once and tied in one hand. */
export function madePieces(): MadePiece[] {
  const names = Object.keys(ELEMENTS);
  const out: MadePiece[] = [];
  for (const a of names) {
    const bar = ELEMENTS[a]!;
    out.push({ id: `made ${a} RH`, abc: [...head(['RH']), `${bar} | ${bar} | ${END}`].join('\n'), hands: ['RH'] });
    out.push({ id: `made ${a} LH`, abc: [...head(['LH']), 'V:LH clef=bass', 'V:LH', `${lowered(bar)} | ${lowered(bar)} | ${lowered(END)}`].join('\n'), hands: ['LH'] });
    for (const b of names) {
      const other = ELEMENTS[b]!;
      out.push({ id: `made ${a} over ${b}`, abc: [...head(['RH', 'LH']), 'V:RH', `${bar} | ${bar} | ${END}`, 'V:LH', `${lowered(other)} | ${lowered(other)} | ${lowered(END)}`].join('\n'), hands: ['RH', 'LH'] });
      // a grace cannot come between a tie's two notes (the compiler says so), and a tie stays in its voice: those pairs are not tied
      if (!other.startsWith('{') && !bar.includes('&')) out.push({ id: `made ${a} tied into ${b}`, abc: [...head(['RH']), `${tiedOut(bar)} | ${other} | ${END}`].join('\n'), hands: ['RH'] });
    }
  }
  return out;
}

/** A made piece compiled as the game compiles a piece, or the compiler's reasons. */
export function compileMade(piece: MadePiece): { chart: Chart } | { reason: string } {
  const meta = JSON.stringify({ id: 'made', title: 'Made', level: 1, status: 'draft', hands: piece.hands, phrases: [], styles: [], tags: [], source: 'auto-player check', license: 'NaN', generator: { kind: 'manual' } });
  const { chart, diagnostics } = compilePiece({ abc: piece.abc, meta });
  return chart ? { chart } : { reason: diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).slice(0, 2).join('; ') };
}
