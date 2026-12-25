/**
 * A ballad for one guitar alone (ft_1_82 rule 23): a tune of the tunebook that has its chords, played whole as somebody plays who
 * has nobody to keep time for. The thumb has the bass, the fingers the notes between, the tune lies on top. Pure.
 */
import { z } from 'zod';
import { ticksPerBar, pickupTicks, type Chart } from '../chart';
import { pitchClass } from '../chart/pitch.ts';
import type { CharacterId } from '../contracts';
import { Random } from '../random';
import type { VoiceInstrument, VoiceNote } from '../sound/sceneVoices';
import { struck } from '../voices';
import type { Touch } from './playing.ts';
import { chordSpans } from './fit.ts';
import type { MeetingTune, Stretch } from './meeting.ts';

export const BALLADS_SCHEMA_VERSION = 1;

/** In the file a note is its key, its start and its length, a chord its start, its length and its pitch classes from the root on, all times in quarter notes. */
const noteSchema = z.tuple([z.int(), z.number().min(0), z.number().positive()]).transform(([midi, at, len]) => ({ midi, at, len }));
const chordSchema = z.tuple([z.number().min(0), z.number().positive(), z.array(z.int().min(0).max(11)).min(3)]).transform(([at, len, tones]) => ({ at, len, tones }));
const balladSchema = z.strictObject({
  /** The tune's id in the tunebook. */
  tune: z.string().min(1),
  bpm: z.number().positive(),
  /** How long a bar is, and what comes before the first whole one. */
  bar: z.number().positive(),
  pickup: z.number().min(0),
  minor: z.boolean(),
  notes: z.array(noteSchema).min(8),
  chords: z.array(chordSchema).min(4),
});
const balladsSchema = z.strictObject({ schemaVersion: z.literal(BALLADS_SCHEMA_VERSION), id: z.string().min(1), ballads: z.array(balladSchema).min(1) });
export type BalladsFile = z.input<typeof balladsSchema>;
export type Ballad = z.output<typeof balladSchema>;
export const parseBallads = (json: unknown): z.output<typeof balladsSchema> => balladsSchema.parse(json);

/** The tune of a chart with the chords written for it; null for one without, or with chords that cannot be read. */
export function balladIn(tune: string, chart: Chart): BalladsFile['ballads'][number] | null {
  const spans = chart.chords === undefined ? null : chordSpans(chart, chart.chords);
  if (!spans) return null;
  const { ppq, meterMap, bars, tempoMap, keyMap } = chart, q = (tick: number) => Math.round((1000 * tick) / ppq) / 1000;
  return {
    tune, bpm: tempoMap[0]!.bpm, bar: q(ticksPerBar(meterMap[0]!, ppq)), pickup: q(pickupTicks(bars, meterMap, ppq)), minor: keyMap[0]!.mode === 'minor',
    notes: struck(chart).map((n) => [n.midi, q(n.tick), q(n.end - n.tick)]),
    chords: spans.map(({ chord, from, to }) => [q(from), q(to - from), [...chord.tones]]),
  };
}

/** `AX-3 provisional:` every number here. */
export const BALLAD_RULES = {
  /** Verses, and the bars picked before, between and after them (so many quarter notes at least). */
  verses: 2, before: 8, between: 6,
  /** How much slower than written, from the slowest player to the quickest, and the slowest it gets. */
  slower: [0.76, 1], slowest: 56,
  /** The lengths of the beat beside the usual one: where a line begins, in its middle, at its end, at the end of a verse, and as the last chord comes. */
  begins: 1.03, middle: 0.97, ends: 1.1, verse: 1.22, last: 1.4,
  /** Bars in a line. */
  line: 4,
  /** The keys of the thumb, of the fingers and of the tune. */
  thumb: { low: 40, high: 51 }, fingers: { low: 50, high: 66 }, tune: { low: 55, high: 77, middle: 66 },
  /** How loud each is, and the tune where the second verse opens up. */
  loud: { tune: 0.68, bass: 0.46, inner: 0.27, opens: 0.1 },
  /** By how much the softest and the firmest hand differ from that. */
  touch: [0.8, 1.2],
  /** Seconds: how far the hand is from a clock, how long after the thumb the tune comes, between the notes of the last chord, and how long that rings. */
  loose: 0.012, after: 0.018, roll: 0.16, rings: 6,
  /** A note held so many quarter notes is answered by the fingers, half a one after it is struck; they keep this far from a note of the tune struck between two eighths. */
  held: 2, clear: 0.3,
  /** Under a tune this high the hand is up the neck, so the bass is an open string or lies an octave higher. */
  upTheNeck: 69,
} as const;

/** The home notes whose chords lie well under the hand with open strings, in major and in minor. */
const EASY = { major: [7, 0, 2, 9, 4], minor: [4, 9, 2, 11] } as const;

interface Pluck { readonly at: number; readonly len: number; readonly midi: number; readonly level: number; readonly slide?: number; readonly after?: boolean }

const home = ({ chords }: Ballad): readonly number[] => chords.at(-1)!.tones;

/** By how many half steps the tune is moved, so that it lies in the guitar's best strings and in a key for them. */
export function guitarKey(ballad: Ballad): number {
  const midis = ballad.notes.map((n) => n.midi), low = Math.min(...midis), high = Math.max(...midis), mean = midis.reduce((a, b) => a + b, 0) / midis.length;
  const { tune } = BALLAD_RULES, easy: readonly number[] = EASY[ballad.minor ? 'minor' : 'major'], root = home(ballad)[0]!;
  const moves = Array.from({ length: 37 }, (_, i) => i - 18).filter((m) => low + m >= tune.low && high + m <= tune.high);
  const cost = (m: number) => Math.abs(mean + m - tune.middle) + (easy.includes(pitchClass(root + m)) ? 0 : 5);
  return moves.reduce((best, m) => (cost(m) < cost(best) ? m : best), moves[0] ?? 0);
}

const keysOf = (tones: readonly number[], low: number, high: number): number[] => Array.from({ length: Math.max(0, high - low + 1) }, (_, i) => low + i).filter((k) => tones.includes(pitchClass(k)));

type ChordAt = Ballad['chords'][number];
/** The strings that ring by themselves under any hand. */
const OPEN: readonly number[] = [40, 45, 50];

/** The bass of a chord under a tune whose lowest note is `lowest`. */
function bassOf({ tones }: Pick<ChordAt, 'tones'>, lowest: number): number {
  const { thumb, upTheNeck } = BALLAD_RULES, root = keysOf([tones[0]!], thumb.low, thumb.high)[0]!;
  return lowest >= upTheNeck && !OPEN.includes(root) && root + 12 < lowest - 12 ? root + 12 : root;
}

/** The note by which the thumb steps into the bass of the next chord, from the side it comes from; null where they are neighbours or the same already. */
function stepInto(from: number, to: number, scale: ReadonlySet<number>): number | null {
  if (Math.abs(to - from) < 3) return null;
  const way = to > from ? -1 : 1, near = [to + way, to + 2 * way].find((k) => scale.has(pitchClass(k)));
  return near !== undefined && near >= BALLAD_RULES.thumb.low ? near : null;
}

interface Under { readonly over: readonly Pluck[]; /** Eighth after eighth; else only a bass, and an answer where the tune holds. */ readonly flows: boolean; /** The end of a line: it breathes, and the thumb walks on. */ readonly breathes?: boolean; readonly next?: ChordAt | undefined; readonly scale: ReadonlySet<number> }

/** What the thumb and the fingers play under `over`, the tune's notes, while one chord lasts. */
function under(chord: ChordAt, { over, flows, breathes = false, next, scale }: Under): Pluck[] {
  const { thumb, fingers, loud, held, clear } = BALLAD_RULES, { at, len, tones } = chord, end = at + len;
  const sounding = (t: number) => over.find((n) => n.at <= t + 0.01 && n.at + n.len > t + 0.01), near = (t: number) => over.some((n) => Math.abs(n.at - t) < clear);
  const lowestIn = (from: number, to: number) => Math.min(fingers.high + 1, ...over.filter((n) => n.at < to && n.at + n.len > from).map((n) => n.midi));
  const bass = (c: ChordAt): number => { const own = over.filter((n) => n.at < c.at + c.len && n.at + n.len > c.at).map((n) => n.midi); return bassOf(c, own.length > 0 ? Math.min(...own) : 0); };
  const root = bass(chord), fifths = keysOf([tones[2]!], thumb.low, thumb.high + 3).filter((k) => k !== root);
  const fifth = fifths.find((k) => k < root) ?? fifths[0] ?? root;
  // a third low over the bass is thick: the fingers begin a fifth over it where that leaves them two strings
  const all = keysOf(tones, Math.max(fingers.low, root + 3), lowestIn(at, end) - 1), wide = all.filter((k) => k >= root + 7), inner = (wide.length > 1 ? wide : all).slice(-3);
  const [a, b, c] = [inner[0], inner[1] ?? inner[0], inner[2] ?? inner[0]];
  const eighths = Math.round(len * 2);
  // a chord of three quarters goes up and down once, one of four has the fifth in the bass on its third
  const way: readonly (number | 'bass' | 'fifth' | undefined)[] = eighths === 6 ? ['bass', a, b, c, b, a] : ['bass', a, b, c, 'fifth', b, c, b];
  const highest = (t: number) => sounding(t)?.midi ?? 0;
  const step = next ? stepInto(root, bass(next), scale) : null, walks = flows && breathes && eighths >= 4 && step !== null && (OPEN.includes(step) || highest(at + len - 1) < BALLAD_RULES.upTheNeck + 2) ? eighths - 2 : -1;
  return way.concat(way).slice(0, eighths).flatMap((finger, i): Pluck[] => {
    const t = at + i / 2, top = sounding(t), rubs = (k: number) => top !== undefined && Math.abs(top.midi - k) <= 2;
    if (i === walks && top && ![1, 11].includes(pitchClass(top.midi - step!))) return [{ at: t, len: end - t, midi: step!, level: loud.bass * 0.8 }];
    if (finger === 'bass') return [{ at: t, len: (walks > 0 ? walks / 2 : len), midi: root, level: loud.bass }];
    const answers = top === undefined || (t - top.at >= 0.5 && top.len >= held);
    if (!flows && !answers) {
      // one soft note early in the bar and a pinch in its middle keep the time
      if (eighths >= 6 && a !== undefined && !rubs(a) && i === [2, 3].find((k) => !near(at + k / 2))) return [{ at: t, len: end - t, midi: a, level: loud.inner * 0.9 }];
      return i === 4 && eighths >= 6 && !near(t) ? [...new Set([b, c])].flatMap((k) => (k === undefined || rubs(k) ? [] : [{ at: t, len: end - t, midi: k, level: loud.inner }])) : [];
    }
    if (finger === 'fifth') return [{ at: t, len: end - t, midi: fifth, level: loud.bass * 0.85 }];
    // the tune takes the finger's place where both come at once
    if (finger === undefined || near(t) || rubs(finger) || (breathes && i % 4 === 3)) return [];
    return [{ at: t, len: end - t, midi: finger, level: loud.inner * (i % 2 === 0 ? 1.1 : 1) }];
  });
}

/** The whole of it in quarter notes from the first bar picked, and how the time goes: the length of a quarter note at `t` beside the usual one. */
export function written(ballad: Ballad, move: number): { plucks: Pluck[]; bars: number; end: number; time: (t: number) => number } {
  const { verses, before, between, loud, line, begins, middle, ends, verse, last } = BALLAD_RULES, { bar, pickup } = ballad;
  const chords = ballad.chords.map((c) => ({ ...c, tones: c.tones.map((t) => pitchClass(t + move)) })), tonic = chords.at(-1)!.tones;
  const whole = Math.ceil((chords.at(-1)!.at + chords.at(-1)!.len - pickup) / bar - 0.01), first = Math.ceil(before / bar), rest = Math.ceil(between / bar);
  const scale = new Set([...chords.flatMap((c) => c.tones), ...ballad.notes.map((n) => pitchClass(n.midi + move))]);
  const plucks: Pluck[] = [], from = (v: number) => (first + v * (whole + rest)) * bar;
  /** The home chord picked from one bar to another, till the tune comes in. */
  const pick = (at: number, count: number, stop: number) => { for (let i = 0; i < count; i++) plucks.push(...under({ at: at + i * bar, len: bar, tones: tonic }, { over: [], flows: true, scale }).filter((n) => n.at < stop - 0.01).map((n) => ({ ...n, len: Math.min(n.len, stop - n.at) }))); };
  pick(0, first, from(0) - pickup);
  for (let v = 0; v < verses; v++) {
    const start = from(v) - pickup, half = start + pickup + Math.floor(whole / 2) * bar;
    const tune = ballad.notes.map((n, i, all): Pluck => {
      const at = start + n.at, up = i > 0 && n.midi - all[i - 1]!.midi >= 3 && n.len >= 1;
      return { at, len: n.len, midi: n.midi + move, level: loud.tune + (v > 0 && at >= half ? loud.opens : 0) + (n.len >= 2 ? 0.04 : n.at % 1 === 0 ? 0 : -0.07), after: true, ...(v > 0 && up ? { slide: 2 } : {}) };
    });
    const lastChord = chords.at(-1)!;
    // the last bar is filled up where the tune leaves it to the pick-up
    const spans = [...chords.slice(0, -1), { ...lastChord, len: pickup + whole * bar - lastChord.at }];
    const ahead = (c: ChordAt | undefined) => c && { ...c, at: c.at + start };
    plucks.push(...tune, ...spans.flatMap((c, i) => under({ ...c, at: c.at + start }, { over: tune, flows: v > 0, breathes: Math.floor((c.at - pickup) / bar + 0.01) % line === line - 1, next: ahead(spans[i + 1]), scale })));
    if (v < verses - 1) pick(from(v) + whole * bar, rest, from(v + 1) - pickup);
  }
  const close = from(verses - 1) + whole * bar;
  plucks.push(...under({ at: close, len: bar, tones: tonic }, { over: [], flows: true, breathes: true, scale }));
  const time = (t: number): number => {
    if (t >= close) return last;
    const v = Math.max(0, Math.min(verses - 1, Math.floor((t / bar - first) / (whole + rest)))), inVerse = (t - from(v)) / bar;
    if (inVerse < 0 || inVerse >= whole) return begins;
    if (inVerse >= whole - 1) return verse;
    const inLine = inVerse % line;
    return inLine < 1 ? begins : inLine >= line - 0.5 ? ends : middle;
  };
  return { plucks, bars: Math.round(close / bar) + 1, end: close + bar, time };
}

/** What one who plays alone is: who, on what, and with which nature. */
export interface Balladeer { readonly character: CharacterId; readonly instrument: VoiceInstrument; readonly touch?: Touch | undefined }

/** `ballad` as it is played alone, line by line: some bars picked, a verse with little under it, another that flows, and the home chord struck slowly. */
export function balladTune(ballad: Ballad, { character, instrument, touch: { pace, firm } = { pace: 0.5, firm: 0.5 } }: Balladeer, how: Pick<MeetingTune, 'row' | 'rest'> & { readonly level: number }): MeetingTune {
  const { slower, slowest, touch, loose, after, roll, rings, line, loud } = BALLAD_RULES, move = guitarKey(ballad), random = new Random(`ballad ${ballad.tune}`);
  const { plucks, bars, end, time } = written(ballad, move), { bar } = ballad;
  const quarter = 60 / Math.max(slowest, ballad.bpm * (slower[0] + (slower[1] - slower[0]) * pace)), hand = (touch[0] + (touch[1] - touch[0]) * firm) * how.level;
  // the time goes by eighths, each as long as its place in the line makes it
  const clock = [0];
  for (let i = 0; i < end * 2; i++) clock.push(clock[i]! + (quarter / 2) * time(i / 2));
  const seconds = (t: number): number => { const i = Math.min(clock.length - 2, Math.floor(t * 2)); return clock[i]! + (clock[i + 1]! - clock[i]!) * (t * 2 - i); };
  const notes = plucks.map((n): VoiceNote => {
    const at = Math.max(0, seconds(n.at) + (random.next() - 0.5) * 2 * loose + (n.after ? after : 0));
    return { at, length: Math.max(0.2, seconds(n.at + n.len) - at), midi: n.midi, level: Math.min(1, n.level * hand), slur: false, slide: n.slide ?? 0 };
  });
  const tonic = home(ballad).map((t) => pitchClass(t + move)), root = keysOf([tonic[0]!], 40, 51)[0]!, close = seconds(end);
  [root, ...keysOf(tonic, root + 5, BALLAD_RULES.fingers.high).slice(-4)].forEach((midi, i) => notes.push({ at: close + i * roll, length: rings, midi, level: (i === 0 ? loud.bass : loud.inner * 1.3) * hand, slur: false, slide: 0 }));
  notes.sort((x, y) => x.at - y.at);
  const cuts = [...Array.from({ length: Math.ceil(bars / line) }, (_, i) => (i === 0 ? 0 : seconds(i * line * bar) - 2 * loose)), close + rings];
  const stretches = cuts.slice(1).map((to, i): Stretch => {
    const from = cuts[i]!, own = notes.filter((n) => n.at >= from && n.at < to).map((n) => ({ ...n, at: n.at - from }));
    return { seconds: to - from, plays: own.length > 0 ? [{ character, instrument, notes: own }] : [] };
  });
  return { id: ballad.tune, own: true, leads: character, who: [character], stretches, ...(how.row === undefined ? {} : { row: how.row }), ...(how.rest === undefined ? {} : { rest: how.rest }) };
}
