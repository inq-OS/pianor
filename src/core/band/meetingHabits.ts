/**
 * The habits of the band's musicians (ft_1_82 rule 20) where they play one of its tunes together in a scene: what fits a written tune,
 * its beat and the company. The tune is first heard as it is written, for the student reads and learns it; then whoever has it alone
 * puts something under it, in the later rounds it touches its long notes, and at the end of a line the one with the
 * second part fills the tune's held note. Pure.
 */
import { isCompound, meterAt, pickupTicks, pulseTicks, tickToMs, MS_PER_SECOND } from '../chart';
import { pitchClass } from '../chart/pitch.ts';
import type { CharacterId } from '../contracts';
import type { Random } from '../random';
import { VOICE_SAMPLES, type VoiceInstrument, type VoiceNote } from '../sound/sceneVoices';
import { HABIT_RULES, tongued, turned, UNDER, underTune, type FigureNote, type Habit, type Round } from '../voices';
import { chordSpans } from './fit.ts';
import type { MeetingPart } from './meeting.ts';
import type { Job } from './tune.ts';

/** `AX-3 provisional:` how often a line's end is filled and a round's tune touched, how long the tune's last note stands alone first, how loud a filling is beside its player's part, how far from a recorded note an instrument goes, and how far over its part a call leaps. */
const TOGETHER_HABITS = { fills: 0.75, touches: 0.6, alone: 0.5, level: 0.8, reach: 3, leap: 12 } as const;

export interface StretchPlay {
  readonly job: Job;
  readonly habits: readonly Habit[];
  readonly character: CharacterId;
  readonly instrument: VoiceInstrument;
  readonly notes: readonly VoiceNote[];
}

/** A chord by its pitch classes, the root first, in seconds. */
interface SpanS { readonly from: number; readonly to: number; readonly tones: readonly number[] }

interface Harmony {
  readonly chords: readonly SpanS[];
  /** The pitch classes of the tune and its chords. */
  readonly scale: ReadonlySet<number>;
  /** When the first whole bar begins, after a pick-up: beats are counted from there. */
  readonly downbeat: number;
  /** The beat the foot taps, and the short notes it is made of. */
  readonly pulse: { readonly seconds: number; readonly parts: 2 | 3 };
}

export interface StretchNow extends Harmony {
  /** The tune is heard for the first time: it stays as written. */
  readonly first: boolean;
  /** It has gone round before. */
  readonly again: boolean;
  readonly seconds: number;
}

/** The tick the first whole bar begins on. */
const firstWholeBar = ({ bars, meterMap, ppq }: MeetingPart['chart']): number => bars[pickupTicks(bars, meterMap, ppq) > 0 ? 1 : 0]!.startTick;

/** The chords written for the tune, along its time; none where they cannot be read: then nothing is added that needs one. */
export function chordsOf(parts: readonly MeetingPart[]): Harmony {
  const { chart } = parts.find(({ job }) => job === 'tune') ?? parts[0]!;
  const seconds = (tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq) / MS_PER_SECOND;
  const meter = meterAt(chart.meterMap, 0);
  const chords = (chart.chords === undefined ? null : chordSpans(chart, chart.chords))?.map(({ chord, from, to }) => ({ from: seconds(from), to: seconds(to), tones: chord.tones })) ?? [];
  return {
    chords,
    scale: new Set([...chords.flatMap(({ tones }) => tones), ...chart.notes.map((n) => pitchClass(n.midi))]),
    downbeat: seconds(firstWholeBar(chart)),
    pulse: { seconds: seconds(pulseTicks(meter)) - seconds(0), parts: isCompound(meter) ? 3 : 2 },
  };
}

/** The keys the instrument has. */
const keysOf = (instrument: VoiceInstrument): number[] => {
  const recorded = VOICE_SAMPLES[instrument], low = Math.min(...recorded) - TOGETHER_HABITS.reach;
  return Array.from({ length: Math.max(...recorded) + TOGETHER_HABITS.reach - low + 1 }, (_, i) => low + i);
};
const voiced = (notes: readonly FigureNote[]): VoiceNote[] => notes.map((n) => ({ ...n, slide: n.slide ?? 0 }));

/** Some bars of the tune as those who play them do, each with what of its habits has room there. */
export function dressStretch(plays: readonly StretchPlay[], now: StretchNow, random: Random): Omit<StretchPlay, 'job' | 'habits'>[] {
  const lead = plays.find(({ job }) => job === 'tune');
  const filler = plays.find(({ job }) => job === 'second');
  const fill = lead && filler && now.again && random.chance(TOGETHER_HABITS.fills) ? filling(lead, filler, now, random) : null;
  const notesOf = (play: StretchPlay) => (play === lead && !now.first ? ledBy(lead, plays.length === 1, now, random) : play === filler ? fill ?? play.notes : play.notes);
  return plays.map((play) => ({ character: play.character, instrument: play.instrument, notes: notesOf(play) }));
}

/** The tune: touched in the later rounds, and alone with something under it. */
function ledBy({ habits, instrument, notes }: StretchPlay, alone: boolean, now: StretchNow, random: Random): readonly VoiceNote[] {
  const keys = keysOf(instrument), scale = keys.filter((m) => now.scale.has(pitchClass(m)));
  const round = ({ tones }: Pick<SpanS, 'tones'>, beats: readonly number[]): Round => {
    const held = keys.filter((m) => tones.includes(pitchClass(m)));
    return { habits, talk: 1, scale, held, plain: held, bass: tones[0] ?? 0, seconds: now.seconds, beats, borrowed: false, whole: true };
  };
  let line: FigureNote[] = [...notes];
  if (now.again && random.chance(TOGETHER_HABITS.touches)) {
    if (habits.includes('turn')) line = turned(line, line, round({ tones: [] }, []), random);
    if (habits.includes('tongue')) line = tongued(line);
    if (habits.includes('bend')) line = line.map((n) => (!n.slur && n.length >= HABIT_RULES.bend.least ? { ...n, slide: HABIT_RULES.bend.by } : n));
  }
  const habit = alone ? UNDER.find((h) => habits.includes(h)) : undefined;
  if (habit === undefined) return voiced(line);
  const { seconds: beat } = now.pulse, on = ((now.downbeat % beat) + beat) % beat;
  const beats = Array.from({ length: Math.ceil(now.seconds / beat) }, (_, i) => on + i * beat).filter((at) => at < now.seconds);
  // chord by chord, for what fits under one rubs against the next; a note held over a change is cut there
  const added = now.chords.flatMap((chord) => {
    const over = line.filter((n) => n.at >= chord.from - 0.001 && n.at < chord.to - 0.001).map((n, i) => ({ ...n, length: Math.min(n.length, chord.to - n.at), slur: i > 0 && n.slur }));
    return over.length === 0 ? [] : underTune(habit, over, round(chord, beats), random);
  });
  return voiced([...line, ...added]);
}

/** The second part with the tune's last held note filled in its player's own way: a call, a run or the tune's own end once more; null where there is no room or it has no such way. */
function filling(lead: StretchPlay, { habits, instrument, notes }: StretchPlay, now: StretchNow, random: Random): VoiceNote[] | null {
  const { seconds: pulse, parts } = now.pulse, unit = pulse / parts;
  const last = lead.notes.at(-1)!;
  const start = last.at + Math.ceil(TOGETHER_HABITS.alone / pulse - 0.001) * pulse;
  const units = Math.round((now.seconds - start) / unit);
  const tones = now.chords.find((c) => start >= c.from - 0.001 && start < c.to - 0.001)?.tones;
  // one chord to the end of the line, for a filling is of one
  if (!tones || units < parts || !now.chords.some((c) => start >= c.from - 0.001 && c.to >= now.seconds - 0.001)) return null;
  const held = keysOf(instrument).filter((m) => tones.includes(pitchClass(m)));
  const before = notes.filter((n) => n.at < start - 0.001), from = before.at(-1)?.midi ?? last.midi;
  const steps = habits.includes('call') ? call(held, units, parts, from, random) : habits.includes('run') ? run(held, units, unit, from, last.midi) : habits.includes('echo') ? echo(held, units, lead.notes) : null;
  if (!steps) return null;
  const level = (notes.reduce((sum, n) => sum + n.level, 0) / notes.length) * TOGETHER_HABITS.level;
  return [
    ...before.map((n) => ({ ...n, length: Math.min(n.length, start - n.at - 0.03) })),
    ...steps.map(({ on, long, midi, slur = false }, i) => ({ at: start + on * unit, length: long * unit * (i === steps.length - 1 ? 0.9 : slur || steps[i + 1]?.slur ? 1 : 0.85), midi, level, slur, slide: 0 })),
  ];
}

/** A note of a filling, in the short notes of the beat from where it begins. */
interface Step { readonly on: number; readonly long: number; readonly midi: number; readonly slur?: boolean }

/** A falling third or fourth over the second part's own note and near it, once to a beat, twice at most. */
function call(held: readonly number[], units: number, parts: number, from: number, random: Random): Step[] | null {
  const falls = held.flatMap((high) => held.filter((low) => high - low >= 3 && high - low <= 5 && low >= from && high - from <= TOGETHER_HABITS.leap).map((low) => [high, low] as const));
  if (falls.length === 0) return null;
  const [high, low] = random.pick(falls);
  return Array.from({ length: Math.min(2, Math.floor(units / parts)) }, (_, i) => [{ on: i * parts, long: 1, midi: high }, { on: i * parts + 1, long: parts - 1, midi: low }]).flat();
}

/** Down through the chord from the second part's own note, four or five notes, or up where there is no room below, but not over the tune. */
function run(held: readonly number[], units: number, unit: number, from: number, tune: number): Step[] | null {
  const long = unit > 0.26 ? 0.5 : 1, room = Math.min(5, Math.floor(units / long));
  const down = held.filter((m) => m < from).reverse(), way = down.length >= 4 ? down : held.filter((m) => m > from && m < tune);
  if (room < 4 || way.length < 4) return null;
  const run = way.slice(0, room);
  return run.map((midi, i) => ({ on: i * long, long: i === run.length - 1 ? units - i * long : long, midi, slur: i > 0 }));
}

/** The tune's last two or three notes again, where they lie on this chord or pass to it by step. */
function echo(held: readonly number[], units: number, tune: readonly VoiceNote[]): Step[] | null {
  for (const count of [3, 2]) {
    const again = tune.slice(-count), end = again.at(-1)!.midi, low = held[0]!, high = held.at(-1)!;
    const move = [0, -12, 12].find((by) => again.every((n) => n.midi + by >= low && n.midi + by <= high));
    // the tune's note is still held: nothing a half step from it
    const fits = move !== undefined && held.includes(end + move) && again.every((n) => ![1, 11].includes(pitchClass(n.midi - end))) && again.every((n, i) => held.includes(n.midi + move) || (i < count - 1 && Math.abs(again[i + 1]!.midi - n.midi) <= 2));
    if (again.length < count || units < count || !fits || new Set(again.map((n) => n.midi)).size < 2) continue;
    return again.map((n, i) => ({ on: i, long: i === count - 1 ? units - i : 1, midi: n.midi + move! }));
  }
  return null;
}
