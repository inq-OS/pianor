/**
 * The habits of a player (ft_1_82 rule 20): what the hands of someone who plays this instrument in this style do round a tune, a fiddler's
 * open string under it, a clarinet's run down the chord, a guitarist's thumb. The tune is made first and stays what it is; a habit
 * only adds to it, softer, so the tune is always the one heard. Which character has which is data (`content/music/voices.json`). Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import type { Random } from '../random.ts';
import type { FigureNote } from './figure.ts';
import type { Habit } from './habitNames.ts';

/** `AX-3 provisional:` all of it, by the blind boards (ft_1_82). Seconds, half steps and shares of the tune's loudness. */
export const HABIT_RULES = {
  /** How often a habit is heard where it could be, from one of few words to one of many. */
  often: [0.4, 0.85],
  /** The tune's last note is heard this long before anything goes on from it. */
  alone: 0.9,
  /** Two notes a half step apart rub when they sound together this long. */
  rub: 0.15,
  /** A note so long is the chord's. */
  long: 1.2,
  drone: { strings: [55, 62, 69, 76], under: 3, furthest: 17, level: 0.42 },
  turn: { least: 0.45, grace: 0.09, most: 2 },
  thirds: { rests: 0.6, level: 0.6, apart: [3, 4, 8, 9] },
  /** A chord beneath a held note: so far apart at least, so long, so loud. */
  beats: { apart: 0.34, waits: 1.1, most: 6 },
  dance: { length: 0.2, level: 0.42 },
  vamp: { length: 0.15, level: 0.38 },
  bend: { least: 0.6, by: 1 },
  slide: { least: 0.6, most: 2 },
  call: { high: 0.15, low: 0.3, every: 0.58, level: 0.7 },
  run: { step: [0.16, 0.24], notes: [4, 6], ends: 0.7, level: 0.72 },
  echo: { notes: 3, level: 0.5, quicker: 0.8, ends: 0.6 },
  tongue: { least: 0.7, stroke: 0.14, now: 0.5 },
  roll: { spread: 0.07, level: 0.5, sweep: [0.13, 0.2], most: 9, broken: [0.38, 0.5], slowly: 0.45, past: 12 },
  thumb: { apart: 0.5, level: 0.55, finger: 0.4 },
} as const;

/** The tune a habit is laid round, and where it stands. */
export interface Round {
  readonly habits: readonly Habit[];
  /** `manner.talk`: one of many words adds more. */
  readonly talk: number;
  /** The scale over the chord, the lowest note first; those of it that can be held; and of these the root, the third and the fifth, of which chords and runs are made. */
  readonly scale: readonly number[];
  readonly held: readonly number[];
  readonly plain: readonly number[];
  /** The chord's bass, in any octave. */
  readonly bass: number;
  readonly seconds: number;
  /** When each beat of the phrase falls, the first at 0, on to the end of the time there is. */
  readonly beats: readonly number[];
  /** The tune is somebody else's and played as it is: nothing is put into it, only under and after it. */
  readonly borrowed: boolean;
  /** Thirds go along from the beginning, not only toward the end. */
  readonly whole?: boolean;
}

const between = ([a, b]: readonly [number, number], share: number) => a + (b - a) * share;
const endOf = (n: FigureNote) => n.at + n.length;
/** Whether two notes lie a half step apart, in any octave. */
const besides = (a: number, b: number) => [1, 11].includes(pitchClass(a - b));

/** `added` without what would rub against the tune: a note is let go when one of the tune's a half step from it comes, and not begun under one. */
function clearOf(tune: readonly FigureNote[], added: readonly FigureNote[]): FigureNote[] {
  let before = true;
  return added.flatMap((n) => {
    const slur = n.slur && before;
    const against = tune.filter((t) => besides(t.midi, n.midi) && t.at < endOf(n) && endOf(t) > n.at);
    const until = Math.min(endOf(n), ...against.map((t) => t.at + HABIT_RULES.rub));
    before = !against.some((t) => t.at <= n.at && endOf(t) - n.at > HABIT_RULES.rub) && until - n.at >= 0.1;
    return before ? [{ ...n, length: until - n.at, slur }] : [];
  });
}

/** The beats inside a note after its beginning, no closer than `apart`, the last one early enough to be over with the note. */
function beatsIn(n: FigureNote, beats: readonly number[], apart: number): number[] {
  const inside: number[] = [];
  for (const at of beats) if (at - (inside.at(-1) ?? n.at) >= apart && endOf(n) - at >= apart / 2) inside.push(at);
  return inside;
}

/** The tune on a blown or bowed instrument with its player's habits. The tune's own notes come first, in their order; what sounds with them follows. */
export function dressed(melody: readonly FigureNote[], round: Round, random: Random): FigureNote[] {
  const has = (habit: Habit) => round.habits.includes(habit);
  const does = (habit: Habit) => has(habit) && random.chance(between(HABIT_RULES.often, round.talk));
  let line = [...melody];
  if (does('call')) line = called(line, round, random);
  if (does('run')) line = run(line, round, random);
  if (does('echo')) line = echoed(line, melody, round);
  if (!round.borrowed) {
    line = line.map((n) => (!n.slur && n.length >= HABIT_RULES.bend.least && does('bend') ? { ...n, slide: HABIT_RULES.bend.by } : n));
    if (does('turn')) line = turned(line, melody, round, random);
    // a signal given in every phrase is no signal
    if (does('tongue') && random.chance(HABIT_RULES.tongue.now)) line = tongued(line);
  }
  // two at most: the tune in two voices, or the dance under it, not both at once
  const inThirds = does('thirds');
  const under = (habit: Under) => underTune(habit, line, round, random);
  return [
    ...line,
    ...(inThirds ? under('thirds') : []),
    ...(does('drone') ? under('drone') : []),
    ...(!inThirds && does('dance') ? under('dance') : []),
    ...(does('vamp') ? under('vamp') : []),
  ];
}

/** The habits heard under a tune. */
export const UNDER = ['thirds', 'drone', 'dance', 'vamp'] as const;
export type Under = (typeof UNDER)[number];

/** What such a habit puts under `line`, a tune or a part of one over one chord; `random` is only asked where thirds begin. */
export function underTune(habit: Under, line: readonly FigureNote[], round: Round, random: Random): FigureNote[] {
  const added = { thirds: () => thirds(line, round, random), drone: () => drone(line, round), dance: () => dance(line, round), vamp: () => vamp(line, round) }[habit]();
  return clearOf(line, added);
}

/** The tune with its last note cut short at `at`, and `then` after it. */
const goingOn = (line: readonly FigureNote[], at: number, then: readonly FigureNote[]): FigureNote[] => [...line.slice(0, -1), { ...line.at(-1)!, length: at - line.at(-1)!.at }, ...then];

/** A bird's call after the tune: a falling third or fourth of the chord, high, two or three times, each softer. */
function called(line: FigureNote[], { plain, seconds }: Round, random: Random): FigureNote[] {
  const { high, low, every, level } = HABIT_RULES.call;
  const last = line.at(-1)!;
  const falls = plain.flatMap((from) => plain.filter((to) => from - to >= 3 && from - to <= 5 && to >= last.midi).map((to) => [from, to] as const));
  const room = Math.floor((seconds - last.at - HABIT_RULES.alone) / every);
  if (falls.length === 0 || room < 2) return line;
  const [from, to] = random.pick(falls), times = Math.min(room, random.chance(0.5) ? 2 : 3);
  const start = seconds - times * every;
  return goingOn(line, start - 0.05, Array.from({ length: times }, (_, i) => {
    const at = start + i * every, loud = last.level * level * 0.85 ** i;
    return [{ at, length: high, midi: from, level: loud, slur: false }, { at: at + high + 0.02, length: low, midi: to, level: loud * 0.85, slur: false }];
  }).flat());
}

/** Down through the chord from the tune's last note, or up, and the note it comes to is held. */
function run(line: FigureNote[], { plain, seconds }: Round, random: Random): FigureNote[] {
  const { step, notes, ends, level } = HABIT_RULES.run;
  const last = line.at(-1)!;
  const below = plain.filter((m) => m < last.midi).reverse(), above = plain.filter((m) => m > last.midi);
  const way = random.chance(0.7) && below.length >= notes[0] ? below : above.length >= notes[0] ? above : below;
  const quick = between(step, random.next()), room = seconds - last.at - HABIT_RULES.alone - ends;
  const count = Math.min(way.length, Math.floor(room / quick) + 1, random.chance(0.5) ? notes[0] : notes[1]);
  if (count < notes[0]) return line;
  // the tune's note is held as long as the one the run comes to
  const start = last.at + Math.max(HABIT_RULES.alone, (seconds - last.at - (count - 1) * quick) / 2);
  return goingOn(line, start, way.slice(0, count).map((midi, i) => {
    const at = start + i * quick;
    return { at, length: i < count - 1 ? quick : seconds - at, midi, level: last.level * level, slur: true };
  }));
}

/** The tune's last notes once more, soft, as from the other shore. */
function echoed(line: FigureNote[], melody: readonly FigureNote[], { seconds }: Round): FigureNote[] {
  const { notes, level, quicker, ends } = HABIT_RULES.echo;
  const last = line.at(-1)!;
  for (let count = notes; count >= 2; count--) {
    const again = melody.slice(-count), takes = (last.at - again[0]!.at) * quicker;
    const start = last.at + Math.max(HABIT_RULES.alone, (seconds - last.at - takes) / 2);
    if (new Set(again.map((n) => n.midi)).size < 2 || start + takes + ends > seconds) continue;
    return goingOn(line, start - 0.06, again.map((n, i) => {
      const at = start + (n.at - again[0]!.at) * quicker;
      return { at, length: i < count - 1 ? n.length * quicker : seconds - at, midi: n.midi, level: n.level * level, slur: i > 0 && n.slur };
    }));
  }
  return line;
}

/** One or two of the tune's longer notes with a quick touch of the note above. */
export function turned(line: FigureNote[], melody: readonly FigureNote[], { scale }: Round, random: Random): FigureNote[] {
  const { least, grace, most } = HABIT_RULES.turn;
  let left: number = most;
  return line.flatMap((n, i) => {
    const above = scale.find((m) => m > n.midi);
    if (i === 0 || i >= melody.length || left === 0 || n.length < least || above === undefined || !random.chance(0.5)) return [n];
    left--;
    return [{ ...n, length: grace }, { ...n, at: n.at + grace, length: grace, midi: above, level: n.level * 0.8, slur: true }, { ...n, at: n.at + 2 * grace, length: n.length - 2 * grace, slur: true }];
  });
}

/** The first long note struck three times, as a signal is. */
export function tongued(line: FigureNote[]): FigureNote[] {
  const { least, stroke } = HABIT_RULES.tongue;
  const on = line.findIndex((n) => n.length >= least);
  return line.flatMap((n, i) => (i !== on ? [n] : [0, 1, 2].map((k) => ({ ...n, at: n.at + k * stroke, length: k < 2 ? stroke * 0.8 : n.length - 2 * stroke, level: n.level * (k < 2 ? 0.8 : 1), slur: k === 0 && n.slur }))));
}

/** The end of the tune in two voices: a third below it, or a sixth. */
function thirds(line: readonly FigureNote[], { scale, held, whole }: Round, random: Random): FigureNote[] {
  const from = whole ? 0 : random.int(0, Math.floor(line.length / 2));
  let before = { on: -1, midi: 0 };
  return line.flatMap((n, i) => {
    if (i < from) return [];
    // under a tune's resting note a third from outside the chord would turn it into another
    const fits = n.length >= (whole ? HABIT_RULES.thirds.rests : HABIT_RULES.long) || (whole && i === line.length - 1) ? held : scale;
    const by = HABIT_RULES.thirds.apart.find((d) => fits.includes(n.midi - d));
    if (by === undefined) return [];
    const midi = n.midi - by, slur = n.slur && before.on === i - 1 && before.midi !== midi;
    before = { on: i, midi };
    return [{ ...n, midi, level: n.level * HABIT_RULES.thirds.level, slur }];
  });
}

/** An open string under as much of the tune as it fits, from there to the end, bowed anew with each new bow of the tune. */
function drone(line: readonly FigureNote[], { held }: Round): FigureNote[] {
  const { strings, under, furthest, level } = HABIT_RULES.drone;
  const from = (string: number) => line.reduce((after, n, i) => (n.midi - string < under || n.midi - string > furthest ? i + 1 : after), 0);
  // the string that goes along longest, the higher one of two
  const string = strings.filter((s) => held.includes(s)).sort((a, b) => from(a) - from(b) || b - a)[0];
  if (string === undefined) return [];
  const along = line.slice(from(string));
  return along.flatMap((n, i) => {
    if (i > 0 && n.slur) return [];
    const next = along.findIndex((later, j) => j > i && !later.slur);
    const end = next < 0 ? endOf(along.at(-1)!) : endOf(along[next - 1]!);
    return [{ at: n.at, length: end - n.at, midi: string, level: n.level * level, slur: false }];
  });
}

/** Under the tune's held notes a dance goes on: a low note and two chords. */
function dance(line: readonly FigureNote[], { plain, bass, beats }: Round): FigureNote[] {
  const { apart, waits, most } = HABIT_RULES.beats;
  const { length, level } = HABIT_RULES.dance;
  return line.filter((n) => n.length >= waits).flatMap((n) => {
    const below = plain.filter((m) => n.midi - m >= 3);
    const low = below.find((m) => pitchClass(m - bass) === 0) ?? below[0];
    const chord = below.filter((m) => m !== low).slice(-2);
    if (low === undefined || chord.length === 0) return [];
    // whole rounds of three where they fit, so that it does not break off on the low note
    const times = beatsIn(n, beats, apart).slice(0, most);
    const kept = times.length % 3 === 1 ? times.slice(0, -1) : times;
    return kept.flatMap((at, i) => (i % 3 === 0 ? [low] : chord).map((midi) => ({ at, length, midi, level: n.level * level, slur: false })));
  });
}

/** Between the beats of a held note the tongue lets the chord beside it breathe through. */
function vamp(line: readonly FigureNote[], { plain, beats }: Round): FigureNote[] {
  const { apart, waits, most } = HABIT_RULES.beats;
  const { length, level } = HABIT_RULES.vamp;
  return line.filter((n) => n.length >= waits).flatMap((n) => {
    const chord = plain.filter((m) => m < n.midi).slice(-2);
    return beatsIn(n, beats, apart).slice(0, most).flatMap((at, i) => chord.map((midi) => ({ at, length, midi, level: n.level * level * (i % 2 === 0 ? 1 : 0.7), slur: false })));
  });
}

/** What a harp plays round a tune that rings: long notes rolled up from below, and at the longest one a sweep up through the chord, past the tune, or the chord broken slowly under it. */
export function rolled(tune: readonly FigureNote[], { plain, bass, seconds }: Round, random: Random): FigureNote[] {
  const { spread, level, sweep, most, broken, slowly, past } = HABIT_RULES.roll;
  const waits = tune.map((n, i) => (tune[i + 1]?.at ?? seconds) - n.at);
  const longest = waits.indexOf(Math.max(...waits));
  const lowest = Math.min(...tune.map((n) => n.midi));
  const roots = plain.filter((m) => pitchClass(m - bass) === 0 && lowest - m >= 3);
  return clearOf(tune, tune.flatMap((n, i) => {
    const added: FigureNote[] = [];
    const below = plain.filter((m) => n.midi - m >= 3 && m >= (roots[0] ?? 0));
    const ring = { length: 2.8, level: n.level * level, slur: false };
    if (i === 0) added.push(...[below[0], below.find((m) => m - below[0]! >= 5)].filter((m) => m !== undefined).map((midi) => ({ ...ring, at: 0, midi })));
    else if (waits[i]! >= HABIT_RULES.long) added.push(...below.slice(-3).map((midi, k, all) => ({ ...ring, at: Math.max(0, n.at - (all.length - k) * spread), midi })));
    if (i === longest && waits[i]! >= 1.5) {
      const slow = random.chance(slowly), step = between(slow ? broken : sweep, random.next()), start = n.at + Math.min(0.7, waits[i]! / 3);
      const up = plain.filter((m) => m >= (below[0] ?? n.midi) && m !== n.midi && m < n.midi + (slow ? 0 : past)).slice(0, Math.min(most, Math.floor((waits[i]! - (start - n.at)) / step)));
      // it dies away toward the top
      added.push(...up.map((midi, k) => ({ ...ring, at: start + k * step, midi, level: ring.level * (1 - (0.5 * k) / most) })));
    }
    return added;
  })).map((n) => ({ ...n, length: Math.min(n.length, seconds - n.at) }));
}

/** What a guitarist's hand plays under a tune: the thumb to and fro between two low strings on the beat, and a finger between while the tune waits. */
export function thumbed(tune: readonly FigureNote[], { plain, bass, seconds, beats }: Round): FigureNote[] {
  const { apart, level, finger } = HABIT_RULES.thumb;
  const lowest = Math.min(...tune.map((n) => n.midi));
  const below = plain.filter((m) => lowest - m >= 3);
  const root = below.find((m) => pitchClass(m - bass) === 0) ?? below[0];
  if (root === undefined) return [];
  // the fifth beside it, above or below; else the next of the chord
  const other = below.filter((m) => m !== root && pitchClass(m - bass) === 7).sort((a, b) => Math.abs(a - root) - Math.abs(b - root))[0] ?? below.find((m) => m > root) ?? root;
  const fingers = below.filter((m) => m !== root && m !== other);
  const on: number[] = [];
  for (const at of beats) if (on.length === 0 || at - on.at(-1)! >= apart) on.push(at);
  const times = on.filter((at) => seconds - at >= apart);
  let turn = 0;
  return clearOf(tune, times.flatMap((at, i) => {
    const now = tune.filter((n) => n.at <= at + 0.01).at(-1)!;
    const next = times[i + 1] ?? seconds, half = (at + next) / 2;
    const waiting = tune.every((n) => Math.abs(n.at - half) > 0.15) && (tune.find((n) => n.at > half)?.at ?? seconds) - now.at >= HABIT_RULES.long;
    const thumb = { at, length: Math.min(seconds, times[i + 2] ?? seconds) - at, midi: i % 2 === 0 ? root : other, level: now.level * level, slur: false };
    return waiting && fingers.length > 0 ? [thumb, { at: half, length: Math.min(1.6, seconds - half), midi: fingers[turn++ % fingers.length]!, level: now.level * finger, slur: false }] : [thumb];
  }));
}

/** Now and then a long note reached from below is slid up to on its string. */
export function slid(tune: readonly FigureNote[], { talk }: Round, random: Random): FigureNote[] {
  const { least, most } = HABIT_RULES.slide;
  return tune.map((n, i) => {
    const up = i === 0 ? 0 : n.midi - tune[i - 1]!.midi;
    return up > 0 && n.length >= least && random.chance(between(HABIT_RULES.often, talk)) ? { ...n, slide: Math.min(most, up) } : n;
  });
}
