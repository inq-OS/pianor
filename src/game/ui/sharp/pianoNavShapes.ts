import { pianoPicture } from '../../../core/layout/pianoPicture';
import { END_WHITES, pianoEndsOf, type EndKeys } from '../../../core/navigation/pianoNavigation';
import { C } from '../pixel/palette';
import { BASS_CLEF_BALL, BASS_CLEF_DOTS, BASS_CLEF_STROKE, TREBLE_CLEF_STROKE } from '../staff/glyphs';
import { ellipse, line, polygon, pt, rect, type SharpIcon, type SharpPart } from './shapes';

/**
 * The marks of the piano navigation (ft_1_90 rule 5), the application layer (d338): the small staff that says which key a
 * thing stands on, and the two end keys with what they do.
 */

/** One staff space of a tag, and the tag's box, in layout cells. */
const S = 2.4;
export const NAV_TAG = { w: 25, h: 22 } as const;
/** A tag on a line of a list (a talk's choices): smaller, so one stands on each line. */
export const NAV_SMALL = 0.62;
export const NAV_TAG_SMALL = { w: NAV_TAG.w * NAV_SMALL, h: NAV_TAG.h * NAV_SMALL } as const;
/** The staff's top line from the tag's top: room for C5 to the note under middle C's ledger line. */
const TOP = 5.5;
const BOTTOM = TOP + 4 * S;
/** The box of an end key's sign. */
export const END_SIGN = { w: 31, h: 15 } as const;

type Clef = 'treble' | 'bass';

/** Where the head of a white key's note stands in its tag, and how large it is (half its height). */
export function navHead(midi: number, clef: Clef = 'treble'): { x: number; y: number; r: number } {
  const step = Math.floor(midi / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][midi % 12]!;
  // the bottom line: E4 (MIDI 64, step 37), in the bass G2 (MIDI 43, step 25)
  return { x: 17, y: BOTTOM - ((step - (clef === 'treble' ? 37 : 25)) * S) / 2, r: S / 2 };
}

/**
 * A white key's note on its staff with the clef, lit in gold while its key is down; without its head when that is drawn as a
 * coloured bubble. `pressed`: a thing chosen by its note twice carries two dots, as many of them full as it was pressed.
 */
export function navTag(midi: number, lit: boolean, bubble = false, pressed: number | null = null, clef: Clef = 'treble'): SharpIcon {
  const dots = pressed === null ? [] : [0, 1].map((i) => ellipse(NAV_TAG.w - 7.2 + i * 3.4, 3.3, 1.2, 1.2, i < pressed ? { fill: C.ink } : { stroke: C.ink, width: 0.4 }));
  const { x, y, r } = navHead(midi, clef), ink = C.ink;
  const lines = [0, 1, 2, 3, 4].map((i) => line([pt(2, TOP + i * S), pt(NAV_TAG.w - 2, TOP + i * S)], 0.28, ink, 'butt'));
  const ledgers: SharpPart[] = [];
  const ledger = (at: number) => ledgers.push(line([pt(x - 3.1, at), pt(x + 3.1, at)], 0.32, ink, 'butt'));
  for (let at = BOTTOM + S; at <= y + 0.01; at += S) ledger(at);
  for (let at = TOP - S; at >= y - 0.01; at -= S) ledger(at);
  // the stem goes down from the middle line up, as on the game's staff
  const up = y > TOP + 2 * S + 0.01;
  const stem = line([pt(up ? x + r * 1.25 : x - r * 1.25, y), pt(up ? x + r * 1.25 : x - r * 1.25, y + (up ? -1 : 1) * 2.9 * S)], 0.4, ink, 'butt');
  return {
    width: NAV_TAG.w, height: NAV_TAG.h,
    parts: [
      rect(0, 0, NAV_TAG.w, NAV_TAG.h, C.ink, 2), rect(0.5, 0.5, NAV_TAG.w - 1, NAV_TAG.h - 1, lit ? C.gold : C.umberDark, 1.7),
      rect(1.2, 1.2, NAV_TAG.w - 2.4, NAV_TAG.h - 2.4, lit ? C.goldLight : C.cream, 1.2),
      ...lines, ...dots, ...clefParts(clef, 2.6, TOP, S), ...ledgers, ...(bubble ? [] : [stem, ellipse(x, y, r * 1.35, r, { fill: ink })]),
    ],
  };
}

/** A clef on a small staff whose top line is at `top`, `space` between its lines, from `left`. */
export function clefParts(clef: Clef, left: number, top: number, space: number): SharpPart[] {
  const at = (p: { readonly x: number; readonly y: number }, up: number) => pt(left + p.x * space, top + (p.y - up) * space);
  const fine = space / S;
  if (clef === 'treble') return [line(TREBLE_CLEF_STROKE.map((p) => at(p, 1.5)), 0.62 * fine, C.ink)];
  const ball = at(BASS_CLEF_BALL, 0);
  return [
    line(BASS_CLEF_STROKE.map((p) => at(p, 0)), 0.75 * fine, C.ink), ellipse(ball.x, ball.y, BASS_CLEF_BALL.r * space, BASS_CLEF_BALL.r * space, { fill: C.ink }),
    ...BASS_CLEF_DOTS.map((p) => at(p, 0)).map(({ x, y }) => ellipse(x, y, 0.45 * fine, 0.45 * fine, { fill: C.ink })),
  ];
}

/** What an end key does now: bring the notes up, go back, put them away, go on with the play that waits, skip the question, or turn to the next notes (`page` of `pages`). */
export type EndSign = { readonly does: 'open' } | { readonly does: 'back' } | { readonly does: 'away' } | { readonly does: 'on' } | { readonly does: 'skip' } | { readonly does: 'next'; readonly page: number; readonly pages: number };

/** Between the two ends of the piano, when both are shown. */
const GAP = 2;

/**
 * The `keys` in gold on a piece of the piano, and beside it what they do, for the corner `end`. Keys at one end of the piano
 * are shown on that end, large, keys at both on a short piece of each; any others on the whole piano, where only their places can be told.
 */
export function endSign(end: 'low' | 'high', sign: EndSign, ends: EndKeys, keys: readonly number[]): SharpIcon {
  const { w, h } = END_SIGN, wide = 14.4, top = 2.4, box = { x: end === 'low' ? 2.4 : w - 2.4 - wide, y: top, w: wide, h: h - 2 * top };
  const cx = end === 'low' ? w - 7.4 : 7.4, cy = h / 2;
  return { width: w, height: h, parts: [rect(0, 0, w, h, C.ink, 2), rect(0.6, 0.6, w - 1.2, h - 1.2, C.umberDark, 1.6), ...keysShown(ends, keys, box), ...does(sign, cx, cy)] };
}

function keysShown(ends: EndKeys, keys: readonly number[], box: { x: number; y: number; w: number; h: number }): SharpPart[] {
  const within = (midi: number, [from, to]: readonly [number, number]) => midi >= from && midi <= to;
  const piece = ([from, to]: readonly [number, number], at: typeof box): SharpPart[] => pianoPicture(from, to, at).map(({ midi, white, rect: r }) => (white
    ? rect(r.x + 0.2, r.y, r.w - 0.4, r.h, keys.includes(midi) ? C.gold : C.white, 0.5)
    : rect(r.x, r.y, r.w, r.h, keys.includes(midi) ? C.gold : C.ink, 0.3)));
  const { low, high } = pianoEndsOf(ends);
  for (const end of [low, high]) if (keys.every((midi) => within(midi, end))) return piece(end, box);
  // as few keys of each end as hold the gold ones, so they are large
  for (let count = 2; count <= END_WHITES; count++) {
    const short = pianoEndsOf(ends, count), w = (box.w - GAP) / 2;
    if (keys.every((midi) => within(midi, short.low) || within(midi, short.high))) return [...piece(short.low, { ...box, w }), ...piece(short.high, { ...box, x: box.x + w + GAP, w })];
  }
  const all = pianoPicture(ends.low, ends.high, box), mark = 1.6;
  return [
    rect(box.x, box.y, box.w, box.h, C.white, 0.5),
    // the octaves, a line at each C
    ...all.filter(({ midi }) => midi % 12 === 0 && midi > ends.low).map(({ rect: r }) => line([pt(r.x, box.y), pt(r.x, box.y + box.h)], 0.25, C.ink, 'butt')),
    ...all.filter(({ midi }) => keys.includes(midi)).map(({ rect: r }) => rect(Math.max(box.x, Math.min(box.x + box.w - mark, r.x + r.w / 2 - mark / 2)), box.y, mark, box.h, C.goldDark, 0.3)),
  ];
}

function does(sign: EndSign, cx: number, cy: number): SharpPart[] {
  if (sign.does === 'back') return [polygon([pt(cx - 4.6, cy), pt(cx, cy - 3.8), pt(cx, cy + 3.8)], C.cream), rect(cx - 0.4, cy - 1.3, 4.6, 2.6, C.cream)];
  if (sign.does === 'on') return [polygon([pt(cx - 3, cy - 4.2), pt(cx + 4.2, cy), pt(cx - 3, cy + 4.2)], C.cream)];
  if (sign.does === 'skip') return [...[-5, -0.8].map((x) => polygon([pt(cx + x, cy - 3.8), pt(cx + x + 4.2, cy), pt(cx + x, cy + 3.8)], C.cream)), rect(cx + 3.6, cy - 3.8, 1.6, 7.6, C.cream)];
  if (sign.does === 'away') return [[-1, 1], [1, 1]].map(([a, b]) => line([pt(cx - 3.2 * a!, cy - 3.2 * b!), pt(cx + 3.2 * a!, cy + 3.2 * b!)], 1.8, C.cream));
  // the small staff with a note: what comes up
  if (sign.does === 'open') return [rect(cx - 5, cy - 4.2, 10, 8.4, C.cream, 1), ...[-2, 0, 2].map((d) => line([pt(cx - 4, cy + d), pt(cx + 4, cy + d)], 0.3, C.ink, 'butt')), ellipse(cx, cy + 1, 1.5, 1.1, { fill: C.ink }), line([pt(cx + 1.3, cy + 1), pt(cx + 1.3, cy - 3)], 0.4, C.ink, 'butt')];
  // a dot a page, the one shown in gold
  const gap = Math.min(3, 11 / sign.pages);
  return Array.from({ length: sign.pages }, (_, i) => ellipse(cx + (i - (sign.pages - 1) / 2) * gap, cy, gap * 0.36, gap * 0.36, { fill: i === sign.page ? C.gold : C.cream }));
}
