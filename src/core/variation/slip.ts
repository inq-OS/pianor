/**
 * `slip` (core_19 rules 3 and 7): one note of the melody heard wrong, for the student to find against the staff. What makes a
 * slip fair is that it cannot be taken for another good note: here every note open to one is found and tested. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { keyAlters, keyAt, tonicStep } from '../chart/key.ts';
import { diatonicIndex, spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { MS_PER_MINUTE, meterAt, NOTE_TICKS, PPQ, pulseTicks } from '../chart/time.ts';
import { Random } from '../random.ts';
import type { Change, Hand, KnownPhrase, Refusal, SlipBy } from './contract.ts';
import { KEYBOARD } from './gate.ts';
import { handFor, inKey, keyNote, lineOf, rebuilt, refuse, tracksOf, type Changed } from './parts.ts';

/** AX-3 provisional: the shortest note a slip falls on: a quarter, long enough to be heard as wrong. */
export const SLIP_SHORTEST = NOTE_TICKS.quarter;
/** AX-3 provisional: the shortest a slipped note sounds at the piece's tempo, in milliseconds. */
export const SLIP_SHORTEST_MS = 250;
/** A step of the tune, in semitones at most. */
const STEP = 2;
/** Leaps no beginner's tune makes, in semitones: a tritone and a major seventh. */
const AWKWARD: ReadonlySet<number> = new Set([6, 11]);
/** Bars back within which a key just heard makes the same letter a semitone off sound wrong. */
const REMEMBERED_BARS = 2;

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

/** How far each kind of slip goes: keys of the scale (`scale`, `leap`), or semitones (`sign`). */
const SLIP_ARGS: Readonly<Record<SlipBy, readonly number[]>> = { scale: [1, -1, 2, -2], sign: [1, -1], leap: [2, -2] };
/** A leap, in semitones: a third at least, an octave at most. */
const LEAP = { least: 3, most: 12 } as const;

/** One slip a phrase is open to: the note as written, and the key heard in its place. */
export interface SlipChoice {
  readonly note: ChartNote;
  readonly heard: Spelling;
  /** Keys of the scale away (`by` scale or leap), or semitones (`by` sign). */
  readonly arg: number;
}

/** Every slip of the kind `by` that `phrase` is open to in `hand` (the melody's when left out), in the order of the tune (rule 7). */
export function slipChoices(phrase: KnownPhrase, by: SlipBy, hand: Hand = handFor({ kind: 'slip', arg: 1 }, phrase)): SlipChoice[] {
  const { chart } = phrase;
  const line = lineOf(phrase, tracksOf(chart, hand));
  const signs = [...(chart.graces ?? []), ...(chart.ornaments ?? [])];
  return line.flatMap(({ note, single }, i) => {
    if (i === 0 || !single || note.tieNext || tooShort(chart, note) || !onBeat(chart, note) || signs.some((s) => s.track === note.track && s.tick === note.tick)) return [];
    const at: Place = { phrase, note, before: line[i - 1]!.note, after: line[i + 1]?.note };
    return heardFor(chart, note, by).flatMap(({ spelling, arg }) => {
      const midi = spellingToMidi(spelling);
      const fair = midi >= KEYBOARD.low && midi <= KEYBOARD.high && !hidden(chart, note, midi) && (by === 'leap' ? otherLeap(at, midi) && fitsHarmony(chart, note, midi) : !fitsHarmony(chart, note, midi) && soundsWrong(at, midi, by));
      return fair ? [{ note, heard: spelling, arg }] : [];
    });
  });
}

/** `phrase` as it is heard with the slip `choice`. */
export function slipped(phrase: KnownPhrase, choice: SlipChoice): KnownPhrase {
  return { chart: rebuilt(phrase.chart, new Map([[choice.note, choice.heard]]), null).chart, bars: phrase.bars };
}

/** The change `slip`: one of the choices of its kind and argument, picked by the seed. */
export function slip(change: Extract<Change, { kind: 'slip' }>, phrase: KnownPhrase, seed: string): Changed | Refusal {
  const by = change.by ?? 'scale';
  const takes = SLIP_ARGS[by];
  if (!takes.includes(change.arg)) return refuse('bad-argument', `a slip by the ${by} takes ${takes.join(', ')}, not ${String(change.arg)}`);
  const hand = handFor(change, phrase);
  if (lineOf(phrase, tracksOf(phrase.chart, hand)).length === 0) return refuse('no-hand', `no ${hand} notes in bars ${phrase.bars.from + 1} to ${phrase.bars.to + 1}`);
  const open = slipChoices(phrase, by, hand).filter((c) => c.arg === change.arg);
  if (open.length === 0) return refuse('nothing-to-change', `no note of the ${hand} melody after the first to slip`);
  const { note, heard } = new Random(`variation#slip#${seed}`).pick(open);
  return { hand, ...rebuilt(phrase.chart, new Map([[note, heard]]), null) };
}

/** The keys a finger may strike instead: one or two keys of the scale away, or the same letter a semitone off, outside the key. */
function heardFor(chart: Chart, note: ChartNote, by: SlipBy): { spelling: Spelling; arg: number }[] {
  const key = keyAt(chart.keyMap, note.tick);
  if (by !== 'sign') return SLIP_ARGS[by].map((arg) => ({ arg, spelling: keyNote(key.fifths, diatonicIndex(note.spelling) + arg) }));
  if (!inKey(chart, note)) return [];
  const home = ownKeys(key);
  return SLIP_ARGS.sign
    .map((arg) => ({ arg, spelling: { ...note.spelling, alter: note.spelling.alter + arg } }))
    .filter(({ spelling }) => Math.abs(spelling.alter) <= 1 && !home.has(pitchClass(spellingToMidi(spelling))));
}

/** The pitch classes at home in a key: its scale, and in the minor its raised sixth and seventh too. */
function ownKeys(key: { fifths: number; mode: 'major' | 'minor' }): Set<number> {
  const alters = keyAlters(key.fifths);
  const own = new Set(STEPS.map((step) => pitchClass(spellingToMidi({ step, alter: alters[step], octave: 4 }))));
  if (key.mode === 'minor') {
    const step = tonicStep(key.fifths, key.mode);
    const tonic = spellingToMidi({ step, alter: alters[step], octave: 4 });
    own.add(pitchClass(tonic - 1)).add(pitchClass(tonic - 3));
  }
  return own;
}

/** Whether a note is at home in its key: one of `ownKeys`. */
export function atHome(chart: Chart, note: ChartNote): boolean {
  return ownKeys(keyAt(chart.keyMap, note.tick)).has(pitchClass(note.midi));
}

/** Whether a note is too short to be heard on its own as right or wrong. */
export function tooShort(chart: Chart, note: ChartNote): boolean {
  const bpm = chart.tempoMap.filter((t) => t.tick <= note.tick).at(-1)?.bpm ?? chart.tempoMap[0]!.bpm;
  return note.dur < SLIP_SHORTEST || (note.dur / PPQ) * (MS_PER_MINUTE / bpm) < SLIP_SHORTEST_MS;
}

/** The key is the written one, or sounds already, which would hide the slip. */
function hidden(chart: Chart, note: ChartNote, midi: number): boolean {
  return midi === note.midi || chart.notes.some((o) => o !== note && o.midi === midi && o.tick < note.tick + note.dur && note.tick < o.tick + o.dur);
}

/** A note of the tune in its phrase, with its neighbours in the melody. */
interface Place {
  readonly phrase: KnownPhrase;
  readonly note: ChartNote;
  readonly before: ChartNote;
  readonly after: ChartNote | undefined;
}

/**
 * The written note ends a leap, and the key heard ends another one the same way, with nothing in the sound to tell: no awkward
 * leap to it or on from it, not the key that comes next, the written key not sounding in the other hand, and not the phrase's ending.
 */
function otherLeap({ phrase, note, before, after }: Place, midi: number): boolean {
  const isLeap = (to: number) => Math.abs(to - before.midi) >= LEAP.least && Math.abs(to - before.midi) <= LEAP.most;
  if (after === undefined || after.midi === midi || [before.midi, after.midi].some((o) => AWKWARD.has(Math.abs(o - midi)))) return false;
  if (phrase.chart.notes.some((o) => o !== note && overlap(o, note) > 0 && pitchClass(o.midi) === pitchClass(note.midi))) return false;
  return isLeap(note.midi) && isLeap(midi) && Math.sign(note.midi - before.midi) === Math.sign(midi - before.midi);
}

/**
 * Whether a trained ear hears the key as wrong without the page (rule 7, from its boards): it must have something against it,
 * and must not pass as an ornament or a colour. Against it: it grinds by a semitone against a key that sounds with it, leaves
 * the phrase off its home note, or, outside the scale, makes a leap no such tune makes or contradicts the written key just heard.
 */
function soundsWrong(at: Place, midi: number, by: Exclude<SlipBy, 'leap'>): boolean {
  const { note, before, after } = at;
  const { chart } = at.phrase;
  if (midi === before.midi || midi === after?.midi) return false;
  const next = after && after.tick <= note.tick + note.dur ? after.midi : null;
  // a step into the next note settles it, as an appoggiatura or a passing note does
  if (next !== null && Math.abs(next - midi) <= (by === 'scale' ? STEP : 1)) return false;
  if (makesTriad(chart, note, midi) || darkNinth(chart, note, midi) || leadsOn(at, midi)) return false;
  if (clashes(chart, note, midi) || offHome(at, midi, by)) return true;
  if (by === 'scale') return false;
  // the other third over the bass is a change of colour, a semitone under the note before a turn round it, and a key between its neighbours a way through
  const between = next !== null && Math.sign(midi - before.midi) === Math.sign(next - midi) && Math.abs(next - before.midi) <= 2 * STEP;
  if (thirdOverBass(chart, note, midi) || midi === before.midi - 1 || between) return false;
  const leaps = (to: number) => AWKWARD.has(Math.abs(to - midi)) && !AWKWARD.has(Math.abs(to - note.midi));
  return leaps(before.midi) || (next !== null && leaps(next)) || letterHeard(at);
}

/** The notes sounding through at least half of `note`. */
const soundingWith = (chart: Chart, note: ChartNote): ChartNote[] =>
  chart.notes.filter((o) => o !== note && 2 * overlap(o, note) >= note.dur);

/** How long two notes sound together, in ticks; under 0 when they do not. */
const overlap = (a: ChartNote, b: ChartNote): number => Math.min(a.tick + a.dur, b.tick + b.dur) - Math.max(a.tick, b.tick);

/**
 * A semitone against a key that sounds with it: a semitone or a minor ninth above the other
 * key, or a semitone under it. A major seventh is a chord's own colour, and grinds only against the written key itself (the
 * tune doubled in the other hand).
 */
function clashes(chart: Chart, note: ChartNote, midi: number): boolean {
  const harsh = (m: number, o: ChartNote) => pitchClass(m - o.midi) === 1 && m > o.midi || o.midi - m === 1 || (pitchClass(m - o.midi) === 11 && pitchClass(o.midi) === pitchClass(note.midi));
  return soundingWith(chart, note).some((o) => harsh(midi, o));
}

/** The key and the two or more others that sound with it are a plain major or minor chord, from the key or not: a colour, never a mistake. */
function makesTriad(chart: Chart, note: ChartNote, midi: number): boolean {
  const heard = new Set([midi, ...soundingWith(chart, note).map((o) => o.midi)].map(pitchClass));
  return heard.size === 3 && [...heard].some((root) => [3, 4].some((third) => heard.has(pitchClass(root + third)) && heard.has(pitchClass(root + 7))));
}

/** In the minor, the sixth degree over the fifth in the bass: the ninth of the chord that leads home, a sound every such tune may have. */
function darkNinth(chart: Chart, note: ChartNote, midi: number): boolean {
  const key = keyAt(chart.keyMap, note.tick);
  if (key.mode !== 'minor') return false;
  const step = tonicStep(key.fifths, key.mode);
  const fifth = pitchClass(spellingToMidi({ step, alter: keyAlters(key.fifths)[step], octave: 4 }) + 7);
  const low = Math.min(...soundingWith(chart, note).map((o) => o.midi));
  return low < midi && pitchClass(low) === fifth && pitchClass(midi - fifth) === 1;
}

/** The bar's keys with this one are a seventh chord (its third with its fifth or seventh, no other key) that leads into the harmony the next bar begins with: a borrowed chord. */
function leadsOn({ phrase: { chart, bars }, note }: Place, midi: number): boolean {
  const [bar, next] = [chart.bars[note.bar]!, chart.bars[note.bar + 1]];
  if (!next || next.index > bars.to) return false;
  const heard = new Set(chart.notes.filter((o) => o !== note && o.bar === bar.index).map((o) => pitchClass(o.midi)).concat(pitchClass(midi)));
  const first = chart.notes.filter((o) => o.tick === next.startTick).map((o) => pitchClass(o.midi));
  return heard.size > 2 && first.length > 0 && [...heard].some((third) => {
    const root = pitchClass(third - 4), home = pitchClass(third + 1);
    return [...heard].every((pc) => [0, 4, 7, 10].includes(pitchClass(pc - root))) && first.includes(home) && first.every((pc) => [0, 3, 4, 7].includes(pitchClass(pc - home)));
  });
}

function thirdOverBass(chart: Chart, note: ChartNote, midi: number): boolean {
  const low = Math.min(...soundingWith(chart, note).map((o) => o.midi));
  return low < midi && [3, 4].includes(pitchClass(midi - low));
}

/** The written key was heard in the bars just before, so the same letter a semitone off contradicts it. */
function letterHeard({ phrase, note }: Place): boolean {
  return phrase.chart.notes.some((o) => o.bar >= Math.max(phrase.bars.from, note.bar - REMEMBERED_BARS) && o.tick < note.tick && pitchClass(o.midi) === pitchClass(note.midi));
}

/**
 * The phrase's last note, its home note as written and held for two beats or more, comes out elsewhere (`fitsHarmony` keeps
 * the home chord out): in the scale, over a home note in the other hand or else on the leading note alone, for any other key
 * of a tune with no bass is a question's ending.
 */
function offHome({ phrase, note, after }: Place, midi: number, by: Exclude<SlipBy, 'leap'>): boolean {
  const key = keyAt(phrase.chart.keyMap, note.tick);
  if (after !== undefined || note.dur < NOTE_TICKS.half || note.spelling.step !== tonicStep(key.fifths, key.mode) || !inKey(phrase.chart, note)) return false;
  return by === 'sign' || pitchClass(note.midi - midi) === 1 || soundingWith(phrase.chart, note).some((o) => pitchClass(o.midi) === pitchClass(note.midi));
}

/** The note starts on a beat. */
function onBeat(chart: Chart, note: ChartNote): boolean {
  const bar = chart.bars.find((b) => note.tick >= b.startTick && note.tick < b.endTick)!;
  return (note.tick - bar.startTick) % pulseTicks(meterAt(chart.meterMap, note.tick)) === 0;
}

/** The chords a tune in a key leans on, as semitones over each root: major, minor and diminished triads, and the dominant seventh. */
const CHORDS: readonly (readonly number[])[] = [[0, 4, 7], [0, 3, 7], [0, 3, 6], [0, 4, 7, 10]];

/**
 * Whether the heard key belongs to a harmony its bar or its half bar can stand for: of the chords in the key that hold most
 * of the other notes sounding there, any one has it. With nothing else sounding there is no harmony to go against.
 */
function fitsHarmony(chart: Chart, note: ChartNote, midi: number): boolean {
  const bar = chart.bars.find((b) => note.tick >= b.startTick && note.tick < b.endTick)!;
  const pulse = pulseTicks(meterAt(chart.meterMap, note.tick));
  const pulses = Math.round((bar.endTick - bar.startTick) / pulse);
  const half = (pulses / 2) * pulse;
  const from = bar.startTick + Math.floor((note.tick - bar.startTick) / half) * half;
  const spans = pulses >= 4 && pulses % 2 === 0 ? [[bar.startTick, bar.endTick], [from, from + half]] as const : [[bar.startTick, bar.endTick]] as const;
  const own = ownKeys(keyAt(chart.keyMap, note.tick));
  return spans.some(([start, end]) => {
    const weights = new Map<number, number>();
    for (const o of chart.notes) {
      const sounds = Math.min(o.tick + o.dur, end) - Math.max(o.tick, start);
      if (o !== note && sounds > 0) weights.set(pitchClass(o.midi), (weights.get(pitchClass(o.midi)) ?? 0) + sounds);
    }
    if (weights.size === 0) return false;
    const chords = Array.from({ length: 12 }, (_, root) => root).flatMap((root) => CHORDS.map((c) => c.map((s) => pitchClass(root + s)))).filter((c) => c.every((p) => own.has(p)));
    const held = chords.map((c) => c.reduce((sum, p) => sum + (weights.get(p) ?? 0), 0));
    const most = Math.max(...held);
    return chords.some((c, i) => held[i] === most && c.includes(pitchClass(midi)));
  });
}
