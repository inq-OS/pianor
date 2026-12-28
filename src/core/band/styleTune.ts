/**
 * A tune in a style (ft_1_94 rule 9) as somebody of the island plays it in the evening: with another's guitar or harp under it, or
 * alone on a guitar, whose thumb keeps the rhythm. The ground is the backing's own (`figures.ts`), so a style sounds the same
 * here as on the student's own track. Pure, and the same for the same tune.
 */
import { z } from 'zod';
import { chordInKey } from '../backing/degree.ts';
import { FIGURE_NAMES, FIGURES, bassHits, chordHits, stepsPerBar } from '../backing/figures.ts';
import { roundOf, type Round } from '../backing/round.ts';
import { backingTrackSchema, playedBars, type BackingTrack, type PlayedBar } from '../backing/track.ts';
import { pitchClass } from '../chart/pitch.ts';
import { pulsesPerBar } from '../chart/time.ts';
import { MS_PER_SECOND } from '../chart';
import type { CharacterId } from '../contracts';
import { Random } from '../random';
import { VOICE_SAMPLES, ringsOn, type VoiceInstrument, type VoiceNote } from '../sound/sceneVoices';
import type { MeetingTune, Stretch } from './meeting.ts';

/** In the file a note is its key, its start and its length, in quarter notes from its part's beginning. */
const noteSchema = z.tuple([z.int(), z.number().min(0), z.number().positive()]).transform(([midi, at, len]) => ({ midi, at, len }));
/** A part's chords as a progression, and the tune over them; no notes where only the rhythm is played. */
const partSchema = z.strictObject({ bars: z.string().min(1), notes: z.array(noteSchema) });
const styleTuneSchema = z.strictObject({
  id: z.string().min(1), title: z.string().min(1), style: z.enum(FIGURE_NAMES), fifths: z.int().min(-7).max(7), mode: z.enum(['major', 'minor']), bpm: z.number().positive(),
  form: z.array(z.string()).min(1), parts: z.record(z.string(), partSchema),
});
export const styleTunesSchema = z.strictObject({ schemaVersion: z.literal(1), source: z.string().min(1), license: z.string().min(1), tunes: z.array(styleTuneSchema).min(1) });
export type StyleTune = z.output<typeof styleTuneSchema>;
export const parseStyleTunes = (json: unknown): readonly StyleTune[] => styleTunesSchema.parse(json).tunes;

/** `AX-3 provisional:` every number here. */
const RULES = {
  /** How loud: the tune on a bar's first beat, on a beat, between beats; the ground beside its written loudness, and its chords beside its bass; the thumb and the soft strings of one alone. */
  tune: { bar: 0.6, beat: 0.54, between: 0.47 }, ground: 0.6, chords: 0.7, alone: { bass: 0.42, inner: 0.24 },
  /** Bars in a stretch. */
  stretch: 4,
  /** Seconds: how far a hand is from a clock, a plucked string rings on, the last chord is spread and rings; quick notes shorter than `quick` are joined. */
  loose: 0.01, ringsOn: 0.12, roll: 0.07, last: 4, quick: 0.42,
  /** A blown note not joined to the next gives up this share for a breath. */
  held: 0.93,
  /** How far from its recorded notes an instrument is still itself, in half steps. */
  reach: 5,
  /** How much louder or softer than another a stroke comes, at most; and how many half steps under the tune the soft strings keep. */
  uneven: 0.12, under: 3,
  /** How loud each bar of a stretch is: a phrase swells to its third bar. */
  swell: [0.94, 1, 1.08, 1],
  /** Quarter notes a stroke of a ground rings at most: the hand must be off for the next, and the last beat of a waltz is short. */
  grip: 1.2,
  /** One alone has no neighbour to fill the bar, so its light strokes come nearer to the hard ones: the share of their distance left. */
  even: 0.55,
  /** The keys of a guitar's thumb and of its inner strings when it plays alone; where the tune is at `far` or higher, a hand cannot hold a low fret with it. */
  thumb: { low: 40 }, inner: { low: 52, high: 64 }, far: 70,
} as const;

/** Quarter notes nearer than this are one moment, and strokes of one string within so many seconds one stroke. */
const NEAR = 0.01;
const SAME_STROKE_S = 0.05;
/** Seconds a hand takes over all the strings of one stroke, at most. */
const STROKE_S = 0.08;
/** Bar lines reached by adding and by multiplying differ in their last digits. */
const SAME_MOMENT_S = 0.001;
const MIDI_MAX = 127;

export interface StylePlayer { readonly character: CharacterId; readonly instrument: VoiceInstrument }

const midisOf = (tune: StyleTune): number[] => Object.values(tune.parts).flatMap((p) => p.notes.map((n) => n.midi));

/** By how many half steps `instrument` moves the tune, by whole octaves and as little as it can; null where it has no room for it. */
function moveFor(tune: StyleTune, instrument: VoiceInstrument): number | null {
  const samples = VOICE_SAMPLES[instrument], midis = midisOf(tune);
  const [low, high] = [samples[0] - RULES.reach, samples.at(-1)! + RULES.reach];
  return [0, 12, -12].find((m) => Math.min(...midis) + m >= low && Math.max(...midis) + m <= high) ?? null;
}

/** Whether an instrument can have the tune over somebody's ground. */
export const canLead = (tune: StyleTune, instrument: VoiceInstrument): boolean => moveFor(tune, instrument) !== null;
/** Whether it can play the chords and the bass under another: strings that ring; an accordion's chords would blur its neighbour's tune. */
export const canGround = (instrument: VoiceInstrument): boolean => ringsOn(instrument);
/** Whether one can play it with nobody else: a guitar's thumb and fingers, where the style leaves the tune the room. */
export const canAlone = (tune: StyleTune, instrument: VoiceInstrument): boolean => instrument === 'nylon' && canLead(tune, instrument) && (tune.style === 'rumba' || tune.style === 'bossa');

/** The tune as a backing track, each part a section. */
export function trackOf(tune: StyleTune): BackingTrack {
  const { sound } = FIGURES[tune.style], names = Object.keys(tune.parts), name = (part: string) => 'ABCDEF'[names.indexOf(part)]!;
  return backingTrackSchema.parse({
    schemaVersion: 1, fifths: tune.fifths, mode: tune.mode, meter: FIGURES[tune.style].meter, bpm: tune.bpm, feel: tune.style, swing: false, sound: 'guitar', guitar: sound === 'jazz' ? 'jazz' : 'nylon',
    sections: names.map((part) => ({ name: name(part), bars: tune.parts[part]!.bars })), form: tune.form.map(name),
  });
}

/** `midi` moved by octaves until no lower than `low`. */
const raised = (midi: number, low: number): number => midi + 12 * Math.max(0, Math.ceil((low - midi) / 12));

/** What a ground is made from: the track, its round in the backing's own strokes, and how loud a stroke comes out. */
interface Ground { readonly tune: StyleTune; readonly bars: readonly PlayedBar[]; readonly round: Round; readonly track: BackingTrack; readonly loud: (level: number, at: number) => number }

/** A guitar's low strings, which ring with no finger on them. */
const OPEN = [40, 45, 50, 55];
const steady = { slur: false, slide: 0 } as const;

/** The backing's own strokes and bass, the bass brought up to where the instrument has it; `only` the bars asked for. */
function strokes({ round, track, loud }: Pick<Ground, 'round' | 'track' | 'loud'>, low: number, { only = () => true, even = 1 }: { readonly only?: (bar: number) => boolean; readonly even?: number } = {}): VoiceNote[] {
  const heard = new Map<number, number>();
  return [...round.notes].sort((a, b) => a.startMs - b.startMs).flatMap((n): VoiceNote[] => {
    const midi = raised(n.midi, low), at = n.startMs / MS_PER_SECOND, last = heard.get(midi);
    // a bass brought up may be a string the chord has already
    if ((last !== undefined && at - last < SAME_STROKE_S) || !only(Math.floor(n.startMs / round.barMs + 1e-4))) return [];
    heard.set(midi, at);
    return [{ midi, at, length: Math.min((n.endMs - n.startMs) / MS_PER_SECOND, (RULES.grip * 60) / track.bpm), level: loud((n.velocity / MIDI_MAX) ** even * RULES.ground * (n.part === 'bass' ? 1 : RULES.chords), at), ...steady }];
  });
}

/** What a guitar can hold of `notes`: below its open third string there are three strings, so of four such notes in one stroke one within the chord goes. */
function fretted(notes: readonly VoiceNote[]): VoiceNote[] {
  const strokes: VoiceNote[][] = [];
  for (const n of [...notes].sort((a, b) => a.at - b.at)) {
    if (strokes.length > 0 && n.at - strokes.at(-1)![0]!.at < STROKE_S) strokes.at(-1)!.push(n);
    else strokes.push([n]);
  }
  return strokes.flatMap((stroke) => {
    const low = stroke.filter((n) => n.midi < OPEN.at(-1)!).sort((a, b) => a.midi - b.midi), gone = low.slice(2, -1);
    return stroke.filter((n) => !gone.includes(n));
  });
}

/** One round of `track` under others, by whoever keeps the rhythm on `instrument`, with nothing leading: `level` of a musician's loudness. */
export function rhythmGround(track: BackingTrack, round: Round, instrument: VoiceInstrument, level: number): VoiceNote[] {
  const notes = strokes({ round, track, loud: (n) => Math.min(1, n * level) }, Math.max(RULES.thumb.low, lowest(instrument)));
  return instrument === 'nylon' ? fretted(notes) : notes;
}

/** One guitar under its own tune: the thumb has the style's bass, two soft strings below the tune its strokes wherever the tune strikes nothing. */
function thumbAndFingers({ tune, bars, round, track, loud }: Ground, melody: readonly Sung[], sings: (bar: number) => boolean): VoiceNote[] {
  const figure = FIGURES[tune.style], steps = stepsPerBar(figure), bar = round.barMs / MS_PER_SECOND, step = bar / steps, quarters = (bar * tune.bpm) / 60;
  const basses = bassHits(figure, steps), hits = chordHits(figure, steps);
  /** What the tune has from `at` on, for `len` quarter notes. */
  const over = (at: number, len = 0) => melody.filter((n) => n.at <= Math.max(at, at + len - 2 * NEAR) + NEAR && n.at + n.len > at + NEAR).map((n) => n.midi);
  return bars.flatMap((b, i): VoiceNote[] => {
    if (!sings(i)) return [];
    const thumb = (tone: number, now: number, len: number) => {
      const key = thumbKey(tone);
      if (OPEN.includes(key) || over(now, len).every((m) => m < RULES.far)) return key;
      // its own octave on an open string, or another open string of the chord
      return OPEN.find((o) => o === key + 12) ?? OPEN.find((o) => o > OPEN[0]! && tones.includes(pitchClass(o))) ?? key;
    };
    const { tones } = chordInKey(track, b.chords[0]!.chord);
    const bass = basses.map((h): VoiceNote => ({ midi: thumb(tones[h.sign === 'f' ? 2 : 0]!, (i + h.step / steps) * quarters, (h.length / steps) * quarters), at: i * bar + h.step * step, length: h.length * step, level: loud(RULES.alone.bass, i * bar), ...steady }));
    return bass.concat(hits.flatMap((h) => {
      const now = (i + h.step / steps) * quarters;
      if (melody.some((n) => Math.abs(n.at - now) < NEAR)) return [];
      return keysOf(tones, RULES.inner.low, Math.min(RULES.inner.high, ...over(now).map((m) => m - RULES.under))).slice(-2).map((midi): VoiceNote => ({ midi, at: i * bar + h.step * step, length: step + RULES.ringsOn, level: loud(RULES.alone.inner, i * bar), ...steady }));
    }));
  });
}

/** A note of the tune in the whole form, in quarter notes from its beginning. */
interface Sung { readonly midi: number; readonly at: number; readonly len: number }

/** `tune` played by `lead` over the `ground` of another, or by `lead` alone; null where they cannot. */
export function styleTune(tune: StyleTune, { lead, ground }: { readonly lead: StylePlayer; readonly ground?: StylePlayer | undefined }, how: Pick<MeetingTune, 'row' | 'rest'> & { readonly level: number }): MeetingTune | null {
  const move = moveFor(tune, lead.instrument);
  if (move === null || (ground ? !canGround(ground.instrument) : !canAlone(tune, lead.instrument))) return null;
  const track = trackOf(tune), round = roundOf(track), bars = playedBars(track), random = new Random(`style ${tune.id}`);
  const bar = round.barMs / MS_PER_SECOND, quarter = 60 / tune.bpm, quarters = bar / quarter, pulse = quarters / pulsesPerBar(track.meter), plucks = ringsOn(lead.instrument);
  const loud = (level: number, at: number) => Math.min(1, level * how.level * RULES.swell[Math.floor(at / bar + NEAR) % RULES.stretch]! * (1 + (random.next() - 0.5) * RULES.uneven));

  const melody = tune.form.flatMap((part, turn): Sung[] => {
    const from = bars.findIndex((b) => b.turn === turn) * quarters;
    return tune.parts[part]!.notes.map((n) => ({ midi: n.midi + move, at: from + n.at, len: n.len }));
  });
  const sung = melody.map((n, i): VoiceNote => {
    const before = melody[i - 1], beat = n.at % quarters < NEAR ? 'bar' : n.at % pulse < NEAR ? 'beat' : 'between', length = n.len * quarter;
    const slur = !plucks && before !== undefined && beat === 'between' && length < RULES.quick && before.midi !== n.midi && n.at - before.at - before.len < NEAR;
    return { midi: n.midi, at: n.at * quarter + random.next() * RULES.loose, length: plucks ? length + RULES.ringsOn : slur ? length : length * RULES.held, level: loud(RULES.tune[beat], n.at * quarter), slur, slide: 0 };
  });

  const made: Ground = { tune, bars, round, track, loud }, sings = (i: number) => tune.parts[tune.form[bars[i]!.turn]!]!.notes.length > 0;
  const low = Math.max(RULES.thumb.low, lowest((ground ?? lead).instrument)), end = bars.length * bar;
  const { tones } = chordInKey(track, bars.at(-1)!.chords.at(-1)!.chord), root = raised(thumbKey(tones[0]!), low);
  const close = [root, ...keysOf(tones, root + 5, root + 19).slice(0, 4)].map((midi, i): VoiceNote => ({ midi, at: end + i * RULES.roll, length: RULES.last - i * RULES.roll, level: loud(i === 0 ? RULES.alone.bass : RULES.alone.inner, end), ...steady }));
  // a blown or bowed tune holds its last note over that chord
  if (!plucks) sung.push({ midi: melody.at(-1)!.midi, at: end, length: RULES.last * RULES.held, level: loud(RULES.tune.between, end), ...steady });
  const held = (notes: VoiceNote[]) => ((ground ?? lead).instrument === 'nylon' ? fretted(notes) : notes);
  const under = [...(ground ? held(strokes(made, low)) : [...held(strokes(made, low, { only: (i) => !sings(i), even: RULES.even })), ...thumbAndFingers(made, melody, sings)]), ...close];
  const playing = ground ? [{ ...lead, notes: sung }, { ...ground, notes: under }] : [{ ...lead, notes: [...sung, ...under].sort((a, b) => a.at - b.at) }];

  const cuts = [...Array.from({ length: Math.ceil(bars.length / RULES.stretch) }, (_, i) => i * RULES.stretch * bar), end + RULES.last];
  const stretches = cuts.slice(1).map((to, i): Stretch => ({
    seconds: to - cuts[i]!,
    plays: playing.flatMap(({ character, instrument, notes }) => {
      const own = notes.filter((n) => n.at >= cuts[i]! - SAME_MOMENT_S && n.at < to - SAME_MOMENT_S).map((n) => ({ ...n, at: Math.max(0, n.at - cuts[i]!) }));
      return own.length > 0 ? [{ character, instrument, notes: own }] : [];
    }),
  }));
  return { id: tune.id, leads: lead.character, who: playing.map((p) => p.character), stretches, ...(ground ? {} : { own: true }), ...(how.row === undefined ? {} : { row: how.row }), ...(how.rest === undefined ? {} : { rest: how.rest }) };
}

const thumbKey = (pc: number): number => RULES.thumb.low + pitchClass(pc - RULES.thumb.low);
const keysOf = (tones: readonly number[], low: number, high: number): number[] => Array.from({ length: Math.max(0, high - low + 1) }, (_, i) => low + i).filter((k) => tones.includes(pitchClass(k)));
/** The lowest key an instrument is still itself on. */
const lowest = (instrument: VoiceInstrument): number => VOICE_SAMPLES[instrument][0] - RULES.reach;
