/**
 * A second voice under the tune another character plays (ft_1_82 rule 12): slower than the tune, a third or a
 * sixth from it where it can, moving by step, its long notes the chord's. How it goes along is as old as singing in twos;
 * here the smoothest way through the notes that fit is found. Above the tune it would draw the ear to itself, so where there is
 * no room below nobody joins. Pure.
 */
import { pitchClass } from '../chart/index.ts';
import { sceneScale, type FigureNote, type FigureRequest } from './figure.ts';

export interface SecondRequest extends Pick<FigureRequest, 'chord' | 'chords' | 'range' | 'rings'> {
  readonly manner: Pick<FigureRequest['manner'], 'pace' | 'firm'>;
  /** The tune it goes along with, without what strings play under it; and all that sounds of the other, in seconds from the same start. */
  readonly melody: readonly Pick<FigureNote, 'at' | 'length' | 'midi'>[];
  readonly sounding: readonly Pick<FigureNote, 'at' | 'length' | 'midi'>[];
  /** The seconds there are. */
  readonly seconds: number;
}

/** `AX-3 provisional:` all of it. A pair is a dial's two ends. */
export const SECOND_RULES = {
  /** It listens for this share of the phrase before it comes in, */
  listens: 0.2,
  /** and moves no sooner than after this many seconds, by `pace`: slower than the tune, so the tune stays the tune. */
  moves: [1.1, 0.6],
  /** Its loudness by `firm`, beside the 0.34 to 0.6 of a tune. */
  level: [0.2, 0.34],
  /** What each distance from the tune costs, in half steps within an octave; one not named is not played. */
  apart: new Map([[3, 0], [4, 0], [8, 0], [9, 0], [7, 1.2], [5, 1.6], [0, 2]]),
  /** The furthest it keeps from the tune, and what an octave more than a sixth costs. */
  furthest: 21,
  wide: 0.5,
  /** A note so long is the chord's; a shorter one from outside it costs this. */
  long: 1.2,
  outside: 0.8,
  /** The same note again says little; a leap over this many half steps is not made. */
  again: 2,
  leap: 7,
  /** Two notes a half step apart rub when they sound together this long. */
  rub: 0.3,
  /** A second, a seventh or a tritone from a later note of the tune, sounding together so long, costs this. */
  against: 1,
  /** And back to the note before the last is a seesaw. */
  back: 1.2,
  /** What a leap costs for each half step, going along from fifth to fifth or octave to octave, and each second it stays longer than it likes. */
  leaping: 0.25,
  hollow: 3,
  waits: 3,
  /** While the tune holds a note it may move at the half or the quarters of it. */
  parts: 4,
  /** With fewer notes than this it is no voice. */
  fewest: 2,
  /** How long a string rings on. */
  ring: 2.4,
} as const;

const between = ([from, to]: readonly [number, number], dial: number): number => from + (to - from) * dial;

/** A moment the second voice may move at: with a note of the tune, or in the middle of one it holds long; and the tune's note then. */
interface Moment {
  readonly at: number;
  readonly tune: number;
}

/** A note of the second voice: at which moment it begins, and the cheapest way there from the start. */
interface Place {
  readonly on: number;
  readonly midi: number;
  readonly cost: number;
  readonly from: Place | null;
}

/** The second voice to a tune over its chord, or null where none fits: then the tune is played alone. */
export function makeSecond(request: SecondRequest): FigureNote[] | null {
  const { melody, seconds, manner, rings } = request;
  if (melody.length === 0) return null;
  const moments = momentsOf(request);
  const scale = sceneScale(request);
  const places: Place[] = [];
  for (let at = way(moments, scale, request); at; at = at.from) places.unshift(at);
  if (places.length < SECOND_RULES.fewest) return null;
  const level = between(SECOND_RULES.level, manner.firm);
  const end = endOf(request);
  return places.map(({ on, midi }, i) => {
    const at = moments[on]!.at, before = places[i - 1];
    const length = (places[i + 1] ? moments[places[i + 1]!.on]!.at : end) - at;
    // a string rings on until its own line goes on by step, or a note of the tune would rub against it or lie below it
    const own = places.slice(i + 1).filter((p) => Math.abs(p.midi - midi) <= 2).map((p) => moments[p.on]!.at);
    const theirs = [...request.sounding.filter((n) => besides(n.midi, midi)), ...melody.filter((n) => n.midi <= midi)].filter((n) => n.at > at).map((n) => n.at);
    const free = Math.min(seconds, ...own, ...theirs) - at;
    return { at, length: rings ? Math.max(length, Math.min(free, SECOND_RULES.ring)) : length, midi, level, slur: !rings && before !== undefined && before.midi !== midi };
  });
}

/** Whether two notes lie a half step apart, in any octave. */
const besides = (a: number, b: number): boolean => [1, 11].includes(pitchClass(a - b));

/** When the tune's last note is over, or the time is. */
const endOf = ({ melody, seconds }: SecondRequest): number => Math.min(seconds, Math.max(...melody.map((n) => n.at + n.length)));

function momentsOf(request: SecondRequest): Moment[] {
  const { melody, manner } = request;
  const every = between(SECOND_RULES.moves, manner.pace);
  return melody.flatMap(({ at, midi }, i) => {
    const held = (melody[i + 1]?.at ?? endOf(request)) - at;
    const parts = Math.max(1, Math.floor(held / every / 2) * 2);
    return Array.from({ length: Math.min(parts, SECOND_RULES.parts) }, (_, k) => ({ at: at + (held * k) / Math.min(parts, SECOND_RULES.parts), tune: midi }));
  });
}

/** What `midi` costs under the tune, begun at a moment and held till `until`; Infinity where it does not fit. */
function cost(midi: number, { at, tune }: Moment, until: number, { melody, sounding, chord }: SecondRequest): number {
  const { apart, furthest, wide, long, outside, rub } = SECOND_RULES;
  const far = tune - midi;
  const distance = apart.get(pitchClass(far));
  if (distance === undefined || far < 3 || far > furthest) return Infinity;
  if (sounding.some((n) => besides(n.midi, midi) && Math.min(n.at + n.length, until) - Math.max(n.at, at) > rub)) return Infinity;
  // the tune never crosses it while it is held
  if (melody.some((n) => n.at > at && n.at < until && n.midi <= midi)) return Infinity;
  const against = melody.filter((n) => n.at > at && [2, 6, 10].includes(pitchClass(n.midi - midi))).map((n) => Math.min(n.at + n.length, until) - n.at).filter((time) => time > rub);
  if (against.some((time) => time >= long)) return Infinity;
  const inChord = chord.notes.some((n) => pitchClass(n - midi) === 0);
  // nor may it rub against the chord the piano keeps sounding
  const clear = !chord.notes.some((n) => besides(n, midi));
  if (until - at >= long && !(inChord && clear)) return Infinity;
  return distance + against.length * SECOND_RULES.against + (far > 12 ? wide : 0) + (inChord ? 0 : outside + (clear ? 0 : outside));
}

/** What going from one note to the next costs, both of them with the tune's; Infinity where it is not done. */
function going(from: number, to: number, tuneFrom: number, tuneTo: number): number {
  const step = Math.abs(to - from);
  if (step > SECOND_RULES.leap) return Infinity;
  // two voices that go together from one fifth or octave to the next sound like one
  const apart = pitchClass(to - tuneTo);
  const hollow = step > 0 && tuneFrom !== tuneTo && apart === pitchClass(from - tuneFrom) && [0, 5, 7].includes(apart);
  return (step === 0 ? SECOND_RULES.again : step <= 2 ? 0 : step * SECOND_RULES.leaping) + (hollow ? SECOND_RULES.hollow : 0);
}

/** The cheapest way along under the tune: with which of its notes to move, and where to. One way is kept to each note, so a seesaw is weighed against the best way there only. Null where none fits. */
function way(moments: readonly Moment[], scale: readonly number[], request: SecondRequest): Place | null {
  const { manner } = request;
  const { listens, moves, waits } = SECOND_RULES;
  const every = between(moves, manner.pace);
  const waiting = (time: number) => Math.max(0, time - every) * waits;
  const from = request.melody.at(-1)!.at * listens;
  const places: Place[] = [];
  for (const [on, { at, tune }] of moments.entries()) {
    if (at < from) continue;
    // what each note so far costs when it is held till now is the same wherever the line goes next
    const held = places.flatMap((before) => {
      const last = moments[before.on]!, time = at - last.at;
      const so = time < every ? Infinity : before.cost + cost(before.midi, last, at, request);
      return so < Infinity ? [{ before, last, time, so }] : [];
    });
    for (const midi of scale) {
      let best: Place | null = { on, midi, cost: waiting(at - from), from: null };
      for (const { before, last, time, so } of held) {
        const all = so + going(before.midi, midi, last.tune, tune) + (before.from?.midi === midi ? SECOND_RULES.back : 0) + waiting(time);
        if (all < best.cost) best = { on, midi, cost: all, from: before };
      }
      places.push(best);
    }
  }
  const end = endOf(request);
  const ends = places.map((p) => ({ ...p, cost: p.cost + cost(p.midi, moments[p.on]!, end, request) + waiting(end - moments[p.on]!.at) })).filter((p) => p.cost < Infinity && request.chord.notes.some((n) => pitchClass(n - p.midi) === 0));
  return ends.sort((a, b) => a.cost - b.cost)[0] ?? null;
}
