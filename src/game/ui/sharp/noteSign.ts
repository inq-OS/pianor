import { staffPosition, type Clef, type Spelling } from '../../../core/chart/pitch';
import { C } from '../pixel/palette';
import { clefParts } from './pianoNavShapes';
import { ellipse, line, pt, rect, type SharpIcon } from './shapes';

/** The box of a note's sign, in layout cells: as high as the strip has room for. */
export const NOTE_SIGN = { w: 26, h: 16 } as const;
const PAD = 1.6;
/** The staff space of a note on or near its staff; one far off makes the whole staff smaller. */
const SPACE = 2;

/** One note on a small staff with its clef and sign and no name, so the student reads it (core_22 rule 23). */
export function noteSign(spelling: Spelling, clef: Clef): SharpIcon {
  const { w, h } = NOTE_SIGN, ink = C.ink;
  // half spaces from the bottom line up; the head takes one on each side
  const at = staffPosition(spelling, clef);
  const low = Math.min(-2, at - 1), high = Math.max(10, at + 1);
  const space = Math.min(SPACE, (2 * (h - 2 * PAD)) / (high - low));
  const bottom = h / 2 + ((high + low) / 4) * space;
  const y = (position: number) => bottom - (position * space) / 2;
  const x = w - 6, r = space / 2;
  const row = (position: number, from: number, to: number) => line([pt(from, y(position)), pt(to, y(position))], 0.3, ink, 'butt');
  const ledgers = [...Array.from({ length: 11 }, (_, i) => -2 - 2 * i).filter((p) => p >= at), ...Array.from({ length: 11 }, (_, i) => 10 + 2 * i).filter((p) => p <= at)];
  const sx = x - r * 1.35 - 2.4;
  const sign = spelling.alter > 0
    ? [-0.6, 0.6].flatMap((d) => [line([pt(sx + d, y(at) - 2.2), pt(sx + d, y(at) + 2.2)], 0.35, ink, 'butt'), line([pt(sx - 1.4, y(at) + d * 1.3 + 0.35), pt(sx + 1.4, y(at) + d * 1.3 - 0.35)], 0.6, ink, 'butt')])
    : [];
  return {
    width: w, height: h,
    parts: [
      rect(0, 0, w, h, ink, 1.6), rect(0.5, 0.5, w - 1, h - 1, C.cream, 1.3),
      ...[0, 2, 4, 6, 8].map((p) => row(p, 2, w - 2)), ...clefParts(clef, 2.6, y(8), space), ...ledgers.map((p) => row(p, x - 2.6, x + 2.6)),
      ...sign, ellipse(x, y(at), r * 1.35, r, { fill: ink }),
    ],
  };
}
