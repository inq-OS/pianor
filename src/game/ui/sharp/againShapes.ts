import type { AskedAgain } from '../../../core/learn/askedAgain';
import { C } from '../pixel/palette';
import { anyKeyMark } from './lampShapes';
import { ellipse, line, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * Why a learning run is asked again, as a picture (ft_1_32 rule 22, d338). The pace: a ruler with a tick for each
 * beat and the keys as dots over it, as on the beat lane, green on their beat and orange off it; no line from a dot to its
 * tick, which would read as a note's stem. Uneven bunches and gapes, rushed is over with the last beats empty. `AX-3 provisional:` the pictures.
 */

const HEIGHT = 10;
const BEAT = { first: 2.2, step: 7, count: 4, dotY: 2.6, r: 1.75, top: 6.1, foot: 9 } as const;
/** Where each key comes, in beats: uneven, one late and one early; rushed, each further ahead of its beat. */
export const AGAIN_KEYS = { uneven: [0, 1.34, 1.86, 3], rushed: [0, 0.76, 1.4, 1.93] } as const;
/** Up to this many slips are drawn one by one; more are a number and one cross. */
const DRAWN = 3;

const beatX = (beat: number): number => BEAT.first + beat * BEAT.step;

function onBeats(keys: readonly number[]): SharpIcon {
  const parts: SharpPart[] = keys.map((_, i) => line([pt(beatX(i), BEAT.top), pt(beatX(i), BEAT.foot)], 1, C.brownDark));
  parts.push(line([pt(beatX(0), BEAT.foot), pt(beatX(BEAT.count - 1), BEAT.foot)], 1, C.brownDark));
  keys.forEach((at, i) => parts.push(ellipse(beatX(at), BEAT.dotY, BEAT.r, BEAT.r, { fill: at === i ? C.leafDark : C.orangeDark })));
  return { width: beatX(BEAT.count - 1) + BEAT.first, height: HEIGHT, parts };
}

/** `n` slips from `x` on: a cross each, or their number and one cross; and where they end. */
function crosses(n: number, x: number, colour: number): { parts: SharpPart[]; end: number } {
  const parts: SharpPart[] = [];
  let at = x;
  if (n > DRAWN) {
    const wide = String(n).length * 3.9;
    parts.push(text(String(n), at + wide / 2, 2.6, 4.8, colour));
    at += wide + 0.6;
  }
  for (let i = 0; i < (n > DRAWN ? 1 : n); i++, at += 5.4) {
    parts.push(line([pt(at + 0.7, 3.1), pt(at + 4.5, 6.9)], 1.3, colour), line([pt(at + 4.5, 3.1), pt(at + 0.7, 6.9)], 1.3, colour));
  }
  return { parts, end: at };
}

/** The picture of a cause. Too many slips: a box with the crosses the run may have, and those over it outside. */
export function againShape(cause: AskedAgain): SharpIcon {
  if (cause.kind === 'uneven' || cause.kind === 'rushed') return onBeats(AGAIN_KEYS[cause.kind]);
  if (cause.kind === 'names') {
    // a note, and beside it its name struck through: names shown do not count, and are off now
    return {
      width: 16, height: HEIGHT,
      parts: [
        ellipse(3.4, 7.7, 2.7, 2, { fill: C.brownDark }), line([pt(5.6, 7.3), pt(5.6, 0.6)], 0.9, C.brownDark, 'butt'),
        text('C', 11.6, 1.6, 6.8, C.brownDark), line([pt(7.9, 8.6), pt(15.4, 1.4)], 0.9, C.red),
      ],
    };
  }
  const inside = crosses(cause.allowed, 1.7, C.brownDark);
  const edge = Math.max(inside.end, 6) + 1.2;
  const over = crosses(cause.slips - cause.allowed, edge + 1.6, C.red);
  const frame = [rect(0, 0.6, edge, 8.8, C.brownDark, 1.6), rect(0.9, 1.5, edge - 1.8, 7, C.white, 0.9)];
  return { width: over.end, height: HEIGHT, parts: [...frame, ...inside.parts, ...over.parts] };
}

/** The metronome of `countStartShape` after the keys, and the room of one of its numbers. */
const COUNT = { gap: 2.6, clickW: 7, step: 7.6, cap: 6.4 } as const;

/**
 * A Tempo start waits for any key, which starts the count and is no note of the piece (core_01 rule 8): the keys with an arrow
 * down on them, then a metronome and the `beats` it will count, so they are not read as finger numbers. `AX-3 provisional:` the picture.
 */
export function countStartShape(beats: number): SharpIcon {
  const keys = anyKeyMark(HEIGHT), click = keys.width + COUNT.gap, from = click + COUNT.clickW + 1;
  const numbers = Array.from({ length: beats }, (_, i) => text(String(i + 1), from + (i + 0.5) * COUNT.step, (HEIGHT - COUNT.cap) / 2 + 0.6, COUNT.cap, C.blueDark));
  return { width: from + beats * COUNT.step, height: HEIGHT, parts: [...keys.parts, ...metronome(click, COUNT.clickW), ...numbers] };
}

/** A metronome `w` wide from `x` on: the case and its swung hand. */
function metronome(x: number, w: number): SharpPart[] {
  const mid = x + w / 2;
  return [
    polygon([pt(mid - w * 0.2, 0.4), pt(mid + w * 0.2, 0.4), pt(x + w, HEIGHT - 0.3), pt(x, HEIGHT - 0.3)], C.brownDark),
    line([pt(mid, HEIGHT - 2.6), pt(mid + w * 0.24, 2.2)], 0.9, C.white),
    rect(x + w * 0.2, HEIGHT - 2.4, w * 0.6, 0.9, C.white),
  ];
}
