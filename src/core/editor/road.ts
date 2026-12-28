/**
 * The signs that send the player around in the piece maker (core_09.AC118): D.C. or D.S., the segno, *Fine*, *To Coda* and the
 * coda. A piece has one way back or none. The D.C. or D.S. is not kept: it stands where it must, at the end of the piece or
 * right before the coda, and its words follow from the other signs. So every press leaves a way that can be played. Pure.
 */
import { atBarStart, inRoadOrder, isJump, roadProblem, type RoadMark } from '../chart/roadMap.ts';
import { MAX_BARS, type EditorPiece } from './model.ts';
import { lastBarOf, repeatsOf } from './repeats.ts';

/** The bars the signs stand at: the segno and the coda at the start of theirs, *Fine* and *To Coda* at the end. With none it is a plain D.C. */
export type EditorRoad = NonNullable<EditorPiece['road']>;
type RoadPlace = keyof EditorRoad;
/** What a press writes: the way back itself, or one of its signs. */
export type RoadChoice = 'back' | RoadPlace;

const PLACES: readonly RoadPlace[] = ['segno', 'fine', 'toCoda', 'coda'];

const without = (road: EditorRoad, ...places: RoadPlace[]): EditorRoad => {
  const out = { ...road };
  for (const p of places) delete out[p];
  return out;
};

/** The signs as the chart has them, in a piece of `bars` bars. */
function marksOf(road: EditorRoad, bars: number): RoadMark[] {
  const { segno, fine, coda } = road;
  const back = `${segno === undefined ? 'D.C.' : 'D.S.'}${fine !== undefined ? ' al Fine' : coda !== undefined ? ' al Coda' : ''}` as const;
  return inRoadOrder([
    ...PLACES.flatMap((sign) => (road[sign] === undefined ? [] : [{ sign, bar: road[sign] }])),
    { sign: back, bar: coda === undefined ? bars - 1 : coda - 1 },
  ]);
}

type RoadPiece = Pick<EditorPiece, 'road' | 'repeats' | 'bars'>;

/** The way back as it can be played: signs that lead nowhere, or that a repeat or an ending has been put round, are left out. */
export function roadOf(piece: RoadPiece): EditorRoad | undefined {
  const { road } = piece;
  if (!road) return undefined;
  const tries = [road, without(road, 'segno'), without(road, 'fine'), without(road, 'toCoda', 'coda'), without(road, 'segno', 'fine'), without(road, 'segno', 'toCoda', 'coda'), without(road, 'fine', 'toCoda', 'coda')];
  return tries.find((r) => roadProblem(marksOf(r, piece.bars), repeatsOf(piece), piece.bars) === undefined) ?? {};
}

/** The signs the ABC and the chart write. */
export function roadMarks(piece: RoadPiece): RoadMark[] {
  const road = roadOf(piece);
  return road ? marksOf(road, piece.bars) : [];
}

/** The piece with this way back; with none it has no field, as before. */
export function withRoad(piece: EditorPiece, road: EditorRoad | undefined): EditorPiece {
  const rest = { ...piece };
  delete rest.road;
  // in one order, so that a piece changed and changed back is the piece that was saved
  return road ? { ...rest, road: Object.fromEntries(PLACES.flatMap((p) => (road[p] === undefined ? [] : [[p, road[p]]]))) } : rest;
}

/** The way back of a chart's signs, or null when one stands inside its bar: the piece maker cannot write that yet (core_09.AC115). */
export function roadFromMarks(marks: readonly RoadMark[]): EditorRoad | null {
  if (marks.some((m) => m.upbeat !== undefined)) return null;
  return Object.fromEntries(PLACES.flatMap((sign) => marks.filter((m) => m.sign === sign).map((m) => [sign, m.bar])));
}

/** What a press on a choice does: the piece it makes, the signs that come and go, and whether the choice stands there now. */
export interface RoadEdit {
  piece: EditorPiece;
  added: RoadMark[];
  gone: RoadMark[];
  /** A D.C. or D.S. that stays where it is with other words. */
  reworded: RoadMark[];
  stands: boolean;
}

/**
 * Why a sign cannot stand at a bar: it would come after a sign it must come before (`order`), the coda has no two bars before it
 * (`early`), the way back would leave a repeat in the middle (`repeat`), it is in a first ending, which is not played again
 * (`ending`), the piece has no bar left for what comes after it (`room`), or it has a pick-up, whose beats only its last bar
 * leaves out: any other way back than to the start would join two parts of bars (`pickup`).
 */
export type NoRoad = 'order' | 'early' | 'repeat' | 'ending' | 'room' | 'pickup';

/** The last bar a sign needs: something is played after a *Fine*, and the bar with the D.C. and the coda after a *To Coda*. */
export const lastRoadBar = ({ segno = -1, fine = -2, toCoda = -3, coda = -1 }: EditorRoad): number => Math.max(segno, fine + 1, toCoda + 2, coda);

/** The *To Coda* or the coda put at a bar: with only one of the two yet, the other goes where it can stand. */
function withCoda(piece: EditorPiece, road: EditorRoad, choice: 'toCoda' | 'coda', bar: number): EditorRoad[] {
  const other = choice === 'coda' ? 'toCoda' : 'coda', base = { ...without(road, 'fine'), [choice]: bar };
  if (road[other] !== undefined && road.coda !== undefined) return [base];
  // the coda begins after the music there is; the To Coda stands as late as it can
  const after = Math.max(bar + 2, 1 + lastMusicBar(piece));
  const places = choice === 'coda' ? Array.from({ length: Math.max(0, bar - 1) }, (_, i) => bar - 2 - i) : [after, ...Array.from({ length: after - bar - 2 }, (_, i) => after - 1 - i)];
  return places.map((place) => ({ ...base, [other]: place }));
}

const lastMusicBar = (piece: EditorPiece): number =>
  Math.max(-1, ...piece.notes.map((n) => n.bar), ...(piece.rests ?? []).map((r) => r.bar), ...repeatsOf(piece).map(lastBarOf));

function whyNot(piece: EditorPiece, road: EditorRoad, choice: RoadChoice, bar: number): NoRoad {
  if (choice === 'coda' && bar < 2) return 'early';
  if (lastRoadBar(road) >= MAX_BARS) return 'room';
  const { segno = 0, fine = Infinity, toCoda = Infinity, coda = Infinity } = road;
  if (segno > Math.min(fine, toCoda, coda - 1) || (road.coda !== undefined && toCoda + 1 >= coda)) return 'order';
  return choice !== 'coda' && repeatsOf(piece).some(({ endings: e }) => e && bar >= e.first.startBar && bar <= e.first.endBar) ? 'ending' : 'repeat';
}

/**
 * A press on a choice at a bar (core_09.AC118). `back` writes a D.C., or takes every sign away where a piece has a way back. A
 * sign is put at the bar, moved there from where it stood, or taken away where it stands; the D.C. comes with the first one.
 * A piece ends at a *Fine* or in a coda, so one takes the other away, and *To Coda* and the coda come and go together. The
 * piece grows for a sign that needs bars after it, as for a note.
 */
export function roadAt(piece: EditorPiece, choice: RoadChoice, bar: number): RoadEdit | NoRoad {
  const now = roadOf(piece), stands = choice === 'back' ? now !== undefined : now?.[choice] === bar;
  if (piece.pickup && !stands && (choice === 'coda' || choice === 'toCoda' || (choice === 'segno' && bar > 0))) return 'pickup';
  const wanted = (): (EditorRoad | undefined)[] => {
    if (choice === 'back') return [now ? undefined : {}];
    if (stands) return [without(now!, ...(choice === 'coda' || choice === 'toCoda' ? ['toCoda', 'coda'] as const : [choice]))];
    if (choice === 'toCoda' || choice === 'coda') return withCoda(piece, now ?? {}, choice, bar);
    return [{ ...(choice === 'fine' ? without(now ?? {}, 'toCoda', 'coda') : now), [choice]: bar }];
  };
  const barsFor = (road: EditorRoad) => Math.max(piece.bars, lastRoadBar(road) + 1), all = wanted();
  const found = all.findIndex((road) => !road || (barsFor(road) <= MAX_BARS && roadProblem(marksOf(road, barsFor(road)), repeatsOf(piece), barsFor(road)) === undefined));
  if (found < 0) return whyNot(piece, all[0] ?? {}, choice, bar);
  const road = all[found], before = now ? marksOf(now, piece.bars) : [], after = road ? marksOf(road, barsFor(road)) : [];
  const same = (a: RoadMark, b: RoadMark) => a.sign === b.sign && a.bar === b.bar;
  const stays = (a: RoadMark, b: RoadMark) => isJump(a.sign) && isJump(b.sign) && a.bar === b.bar;
  return {
    piece: withRoad(piece, road), stands,
    added: after.filter((m) => !before.some((o) => same(m, o))),
    gone: before.filter((m) => !after.some((o) => same(m, o) || stays(m, o))),
    reworded: before.filter((m) => after.some((o) => !same(m, o) && stays(m, o))),
  };
}

/** Each sign at its new bar; one with none goes, and of the *To Coda* and the coda both. */
function movedRoad(road: EditorRoad, to: (bar: number, start: boolean) => number | null): EditorRoad {
  const out: EditorRoad = {};
  for (const p of PLACES) {
    const bar = road[p] === undefined ? null : to(road[p], atBarStart(p));
    if (bar !== null) out[p] = bar;
  }
  return out.toCoda === undefined || out.coda === undefined ? without(out, 'toCoda', 'coda') : out;
}

/** The signs once `count` bars were put in before bar `at`: each stays with its bar. */
export const roadWithBars = (road: EditorRoad, at: number, count: number): EditorRoad => movedRoad(road, (bar) => (bar >= at ? bar + count : bar));

/** The signs once bars `from` to `to` are taken out: a sign goes with its bar. */
export const roadWithoutBars = (road: EditorRoad, from: number, to: number): EditorRoad =>
  movedRoad(road, (bar) => (bar < from ? bar : bar > to ? bar - (to - from + 1) : null));

/** The signs once `count` bars stand in place of bars `from` to `to`: one on the first line or the last of the bars written over stays there, and with as many bars as before all stay. */
export function roadReplaced(road: EditorRoad, from: number, to: number, count: number): EditorRoad {
  const more = count - (to - from + 1);
  if (more === 0) return road;
  return movedRoad(road, (bar, start) => (bar < from || (start && bar === from) ? bar : bar > to || (!start && bar === to) ? bar + more : null));
}

/** The signs in another time: `at` gives the new place of an old bar's start or end; one that no longer stands at a bar line goes. */
export const roadRebarred = (road: EditorRoad, at: (bar: number, side: 'start' | 'end') => { bar: number; line: boolean }): EditorRoad =>
  movedRoad(road, (bar, start) => {
    const place = at(bar, start ? 'start' : 'end');
    return place.line ? place.bar : null;
  });
