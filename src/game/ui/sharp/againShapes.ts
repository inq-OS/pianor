import type { AskedAgain } from '../../../core/learn/askedAgain';
import { C } from '../pixel/palette';
import { ellipse, line, pt, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * Why a learning run is asked again, as a picture on the run's pill (ft_1_32 rule 22, d338): the beats as short ticks and the
 * keys as dots over them, as on the beat lane, green on their beat and orange off it. `AX-3 provisional:` the pictures.
 */

/** The picture's height, and the row of beats in it. */
const HEIGHT = 10;
const BEAT = { first: 2.5, step: 6, count: 5, dotY: 3.2, r: 1.8, top: 6.4, foot: 9.4 } as const;
/** Where each of the five keys comes, in beats: uneven, some late and some early about the beat; rushed, each further ahead of it. */
export const AGAIN_KEYS = { uneven: [0, 1.35, 2, 2.65, 4], rushed: [0, 0.85, 1.6, 2.25, 2.85] } as const;

const beatX = (beat: number): number => BEAT.first + beat * BEAT.step;

function onBeats(keys: readonly number[]): SharpIcon {
  const parts: SharpPart[] = Array.from({ length: BEAT.count }, (_, i) => line([pt(beatX(i), BEAT.top), pt(beatX(i), BEAT.foot)], 0.9, C.brownDark));
  keys.forEach((at, i) => parts.push(ellipse(beatX(at), BEAT.dotY, BEAT.r, BEAT.r, { fill: at === i ? C.leafDark : C.orangeDark })));
  return { width: beatX(BEAT.count - 1) + BEAT.first, height: HEIGHT, parts };
}

/** The picture of a cause; null for too many slips, which is a count in the marks' own font (`slipsMark`). */
export function againShape(cause: AskedAgain): SharpIcon | null {
  if (cause.kind === 'slips') return null;
  if (cause.kind === 'names') {
    // a note with its name beside it, struck through: names shown do not count, and are off now
    return {
      width: 15, height: HEIGHT,
      parts: [
        ellipse(4, 7.6, 2.5, 1.9, { fill: C.brownDark }), line([pt(6, 7.2), pt(6, 0.9)], 0.9, C.brownDark, 'butt'),
        text('C', 10.6, 2.6, 5, C.brownDark), line([pt(1.6, 9.4), pt(13.4, 0.8)], 1.1, C.red),
      ],
    };
  }
  return onBeats(AGAIN_KEYS[cause.kind]);
}
