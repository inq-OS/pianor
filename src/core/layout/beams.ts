/**
 * Which notes of one staff are beamed together, and how (core_09.AC40, d332). Pure: the staff layout turns the plan into
 * glyphs. The rules follow common engraving (d332):
 *
 * - Eighths, dotted eighths and sixteenths (single notes or chords) are beamed in runs inside one beam group of the meter
 *   (`beamTicks`: a quarter in x/4 and 2/2, three eighths in 3/8, 6/8, 9/8 and 12/8, d332; 3+2 in 5/8 and 2+2+3 in 7/8, core_09.AC99), with no rest or longer note
 *   between them; a run of one keeps its flags.
 * - In 4/4 and 2/2 the four plain eighths of a half bar are one run (`eighthBeamTicks`), as printed music has them; a beat
 *   with any other length, a triplet or a rest in it stays a group of its own.
 * - One stem direction for the whole run: up when the mean of all its heads is below the middle line, down otherwise
 *   (the rule the beamed pair had before).
 * - A sixteenth carries a second beam and a thirty-second a third (core_09.AC76): each joined to a note beside it in the
 *   run with as many beams, otherwise a short partial beam that points into the beat (right from a note on a division of
 *   the beat one level up, left from one after it, right from the run's first note, left from its last).
 * - A triplet (core_09.AC50, d163) is beamed by its written value (an eighth triplet as eighths) and is a group of its own:
 *   its notes join no note outside it, so an eighth triplet in one beat is one run.
 */
import { PPQ } from '../chart/time.ts';

/** One chord (or single note) of a staff, in time order: its tick, length and the staff positions of its heads. */
export interface BeamInput {
  tick: number;
  /** The played length, in ticks: where the next note starts. */
  dur: number;
  positions: readonly number[];
  /** The written length when it differs from `dur` (a triplet's member, core_09.AC50): it decides beams and flags. */
  written?: number;
  /** The tuplet it belongs to (any id), so the notes of one tuplet are a group of their own. */
  tuplet?: number;
}

/** A second (or, with `level` 3, third) beam between two neighbouring members of a run, or a partial one on one member pointing left or right. */
export type SecondaryBeam = ({ from: number; to: number } | { at: number; toward: 'left' | 'right' }) & { level?: 3 };

export interface BeamRun {
  /** Indices into the inputs, in time order; at least two. */
  members: number[];
  up: boolean;
  secondary: SecondaryBeam[];
}

/** The beams a written length carries: one on an eighth (dotted or double-dotted), two on a sixteenth (dotted too), three on a thirty-second. */
const beamsOf = (dur: number): number =>
  dur === PPQ / 2 || dur === (3 * PPQ) / 4 || dur === (7 * PPQ) / 8 ? 1 : dur === PPQ / 4 || dur === (3 * PPQ) / 8 ? 2 : dur === PPQ / 8 ? 3 : 0;
const beamable = (dur: number) => beamsOf(dur) > 0;
const writtenOf = (input: BeamInput) => input.written ?? input.dur;

/**
 * The beamed runs of one staff. `barOf(tick)` gives the bar a tick is in as its start tick and the tick its beats count
 * from (a pick-up bar counts back from its end, so its notes fall on the beats they are played on).
 */
/** Where a note's bar counts its beats from, and its own beam group when its meter differs from the piece's first (core_09.AC78). */
export interface BeamBar {
  index: number;
  beatOrigin: number;
  beatTicks?: number;
  /** Where the bar's groups start from `beatOrigin` when they are of unlike length (5/8, 7/8, core_09.AC99). */
  starts?: readonly number[] | undefined;
  /** The half bar whose four plain eighths are one run, in ticks (`eighthBeamTicks`); undefined where eighths stay in their beat. */
  eighthTicks?: number | undefined;
}

/** The beam group `offset` ticks into a bar lies in, and where that group starts. */
function groupAt(offset: number, bar: BeamBar, beatTicks: number): { index: number; start: number } {
  if (bar.starts) {
    const index = Math.max(0, bar.starts.filter((s) => s <= offset).length - 1);
    return { index, start: bar.starts[index]! };
  }
  const group = bar.beatTicks ?? beatTicks, index = Math.floor(offset / group);
  return { index, start: index * group };
}

export function planBeams(inputs: readonly BeamInput[], beatTicks: number, barOf: (tick: number) => BeamBar): BeamRun[] {
  const runs: number[][] = [];
  let run: number[] = [];
  let key = '';
  const close = () => {
    if (run.length > 1) runs.push(run);
    run = [];
    key = '';
  };
  inputs.forEach((input, i) => {
    if (!beamable(input.written ?? input.dur)) {
      close();
      return;
    }
    const bar = barOf(input.tick);
    const beat = groupAt(input.tick - bar.beatOrigin, bar, beatTicks).index;
    const endBeat = groupAt(input.tick + input.dur - 1 - bar.beatOrigin, bar, beatTicks).index;
    const here = `${bar.index}/${beat}/${input.tuplet ?? ''}`;
    const previous = run.length > 0 ? inputs[run[run.length - 1]!]! : null;
    const joins = previous !== null && here === key && previous.tick + previous.dur === input.tick && endBeat === beat;
    if (!joins) close();
    if (endBeat !== beat) return; // a note that runs over the beat stands alone, flagged
    run.push(i);
    key = here;
  });
  close();
  return joinEighths(runs, inputs, barOf).map((members) => {
    const heads = members.flatMap((m) => inputs[m]!.positions);
    const up = heads.reduce((sum, p) => sum + p, 0) / heads.length < 4;
    return { members, up, secondary: secondaryBeams(members, inputs, beatTicks, barOf) };
  });
}

/** Two beats of a pair of plain eighths each that fill one half bar become one run of four (core_09.AC40). */
function joinEighths(runs: readonly number[][], inputs: readonly BeamInput[], barOf: (tick: number) => BeamBar): number[][] {
  const pairAt = (run: readonly number[] | undefined): number | null =>
    run?.length === 2 && run.every((m) => inputs[m]!.dur === PPQ / 2 && inputs[m]!.written === undefined) ? inputs[run[0]!]!.tick : null;
  const out: number[][] = [];
  for (let i = 0; i < runs.length; i++) {
    const at = pairAt(runs[i]), next = pairAt(runs[i + 1]);
    const bar = at === null ? undefined : barOf(at);
    const half = bar?.eighthTicks;
    const joins = half !== undefined && (at! - bar!.beatOrigin) % half === 0 && next === at! + half / 2 && barOf(next).index === bar!.index;
    out.push(joins ? [...runs[i]!, ...runs[++i]!] : runs[i]!);
  }
  return out;
}

function secondaryBeams(members: readonly number[], inputs: readonly BeamInput[], beatTicks: number, barOf: (tick: number) => BeamBar): SecondaryBeam[] {
  return [...beamsAt(2, members, inputs, beatTicks, barOf), ...beamsAt(3, members, inputs, beatTicks, barOf).map((b) => ({ ...b, level: 3 as const }))];
}

/** The beams of one level (2: the second, 3: the third) of a run. */
function beamsAt(level: 2 | 3, members: readonly number[], inputs: readonly BeamInput[], beatTicks: number, barOf: (tick: number) => BeamBar): SecondaryBeam[] {
  const hasSecondBeam = (dur: number) => beamsOf(dur) >= level;
  const out: SecondaryBeam[] = [];
  members.forEach((m, k) => {
    if (!hasSecondBeam(writtenOf(inputs[m]!))) return;
    const next = members[k + 1];
    if (next !== undefined && hasSecondBeam(writtenOf(inputs[next]!))) out.push({ from: m, to: next });
    const prev = members[k - 1];
    const joinedBefore = prev !== undefined && hasSecondBeam(writtenOf(inputs[prev]!));
    const joinedAfter = next !== undefined && hasSecondBeam(writtenOf(inputs[next]!));
    if (joinedBefore || joinedAfter) return;
    const bar = barOf(inputs[m]!.tick);
    const at = inputs[m]!.tick - bar.beatOrigin, offset = at - groupAt(at, bar, beatTicks).start;
    const toward = k === 0 ? 'right' : k === members.length - 1 ? 'left' : offset % (PPQ / 2 ** (level - 1)) === 0 ? 'right' : 'left';
    out.push({ at: m, toward });
  });
  return out;
}

/** The notes that are drawn while a note they are beamed to is `hidden`, so their beam is not: each shows its own flags instead, or a dotted eighth would read as a dotted quarter. */
export function beamsApart(beams: readonly { readonly notes: readonly number[] }[], hidden: ReadonlySet<number>): ReadonlySet<number> {
  return new Set(beams.filter((b) => b.notes.some((n) => hidden.has(n))).flatMap((b) => b.notes.filter((n) => !hidden.has(n))));
}
