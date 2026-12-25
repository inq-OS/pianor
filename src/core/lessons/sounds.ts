/**
 * How Kiur plays a lesson's notes (ft_1_39 slice 4): each strike's beat, how long its keys stay down and how hard they are
 * struck, by its length, its slur and its signs, how fast by the words over it, and bars written once and played twice both times. Pure: no DOM, no engine.
 */
import { ARTICULATION_PLAYBACK, markedVelocity } from '../chart/articulations';
import { DYNAMIC_LOUDNESS } from '../chart/dynamics';
import { LOUDNESS_RULES } from '../chart/loudness';
import { PPQ } from '../chart/time';
import { bpmAt, tempoMapWith } from '../chart/words';
import type { LessonItem } from './lesson';
import { voiceLengths } from './form';
import { isPedalled, withSimile, wordPlay } from './along';
import { ornamentOf } from './ornament';
import { hasSign, headOf, isJoined, isLoudness, isPortato, isStrong, tempoOf, type StaffSign } from './phrase';
import { beatsInBar, beatsOf, startsOf, strikesOf } from './strikes';

/** Notes of the answer that sound together: from which beat, until its key comes up, and how hard the key is struck. */
export interface LessonSound {
  readonly notes: readonly number[];
  readonly from: number;
  readonly to: number;
  readonly velocity: number;
}
/** Kiur's notes: a comfortable mezzo-forte, and softer where some are to stand out. */
const PLAIN = 90, UNDER_ACCENTS = 74, LOUDEST = 127;
/** A key comes up this much of a beat before the next one, but not under a slur. */
const LET_GO = 1 / 14;
/** `AX-3 provisional:` a note under a fermata is held twice its length. */
export const FERMATA_FACTOR = 2;
/** `AX-3 provisional:` how far a hairpin goes, as a share of playback's own loudness, where no sign says where to. */
const HAIRPIN_REACH = 0.4;
/** How long Kiur takes over a quarter (ms) where no word says how fast. `AX-3 provisional:` */
export const BEAT_MS = 700;
/** The pace a phrase goes at where no word names one (quarters a minute): each of its lengths is told against it. */
const PLAIN_BPM = 60_000 / BEAT_MS;

/** What is heard of an item. */
export type Heard = Pick<LessonItem, 'answer' | 'chords' | 'ties' | 'slurs' | 'signs' | 'beats' | 'path' | 'hairpins' | 'words' | 'measure' | 'lengths' | 'given' | 'pedals' | 'lower'>;
/** An item's answer as far as its first `count` notes. */
export const playedSoFar = (item: Heard, count: number): Heard => ({
  ...item, answer: item.answer.slice(0, count),
  // the pace goes by the bars of the whole staff, not of what was played
  ...(item.words && !item.beats ? { beats: beatsOf(strikesOf(item.answer.length, item.chords), item.ties) } : {}),
  ...(item.chords ? { chords: strikesOf(item.answer.length, item.chords).map((strike) => strike.filter((i) => i < count).length).filter((n) => n > 0) } : {}),
});

/** How loud each of the first `count` notes on the staff is, as a share of playback's own: a sign holds to the next one, a hairpin goes there step by step, a sudden accent is its own note's alone. */
function levelsOf({ signs = [], hairpins = [] }: Pick<Heard, 'signs' | 'hairpins'>, count: number): number[] {
  const marks = new Map(signs.flatMap(([at, sign]): [number, number][] => (isLoudness(sign) ? [[at, DYNAMIC_LOUDNESS[sign]]] : sign === 'fp' ? [[at, DYNAMIC_LOUDNESS.p]] : [])));
  const goalOf = ([, to, kind]: NonNullable<Heard['hairpins']>[number], from: number): number => {
    const way = kind === 'crescendo' ? 1 : -1, written = marks.get(to + 1);
    return written !== undefined && (written - from) * way > 0 ? written : Math.max(DYNAMIC_LOUDNESS.pp, Math.min(DYNAMIC_LOUDNESS.ff, from + way * HAIRPIN_REACH));
  };
  const levels: number[] = [];
  for (let at = 0; at < count; at++) {
    const pin = hairpins.find(([from, to]) => from < at && at <= to), low = pin ? levels[pin[0]]! : 1;
    levels.push(marks.get(at) ?? (pin ? low + ((goalOf(pin, low) - low) * (at - pin[0])) / (pin[1] - pin[0]) : levels[at - 1] ?? 1));
  }
  const own = new Map(signs.flatMap(([at, sign]): [number, (level: number) => number][] => (sign === 'fp' ? [[at, () => DYNAMIC_LOUDNESS.f]] : sign === 'sf' || sign === 'sfz' ? [[at, (level) => level + LOUDNESS_RULES.sudden]] : [])));
  return levels.map((level, at) => own.get(at)?.(level) ?? level);
}

/** How many times its written length a note lasts that begins at a beat of the staff: by the words over the notes up to it, *rit.* step by step (`chart/words.ts`). */
function paceOf({ words, measure }: Pick<Heard, 'words' | 'measure'>, starts: readonly number[], end: number): (beat: number) => number {
  if (!words) return () => 1;
  const inBar = beatsInBar(measure) * PPQ, tickOf = (at: number) => starts[at]! * PPQ;
  const bars = Array.from({ length: Math.ceil((end * PPQ) / inBar) }, (_, index) => ({ index, startTick: index * inBar, endTick: (index + 1) * inBar }));
  const named = words.flatMap(([at, text]) => { const bpm = tempoOf(text); return bpm === undefined ? [] : [{ tick: tickOf(at), bpm }]; });
  const map = tempoMapWith([...(named[0]?.tick === 0 ? [] : [{ tick: 0, bpm: PLAIN_BPM }]), ...named], words.map(([at, text]) => ({ kind: 'words', track: '', startTick: tickOf(at), text })), bars);
  return (beat) => PLAIN_BPM / bpmAt(map, beat * PPQ);
}

/** How Kiur plays an item's answer, strike by strike, in beats from its start, and the beat it is over: as its lengths, slurs and signs say. */
export function soundsOf(asWritten: Heard): { sounds: LessonSound[]; beats: number } {
  const item = withSimile(asWritten, 1 + Math.max(...asWritten.answer.map((_, i) => headOf(asWritten, i))));
  const { answer, chords, ties, signs = [], beats, lengths } = item;
  const strikes = strikesOf(answer.length, chords), plain = beatsOf(strikes, ties), written = beats ?? plain;
  // a loudness written is played as loud as it says; where notes are only to stand out, the others make room
  const base = !signs.some(([, sign]) => isLoudness(sign) || sign === 'fp') && signs.some(([, sign]) => isStrong(sign)) ? UNDER_ACCENTS : PLAIN;
  const levels = levelsOf(item, 1 + Math.max(...answer.map((_, i) => headOf(item, i))));
  const starts = startsOf(written), pace = paceOf(item, starts, written.reduce((sum, n) => sum + n, 0));
  let at = 0;
  const sounds = strikes.map((strike, i): LessonSound => {
    const head = headOf(item, strike[0]!), heads = strike.map((note) => headOf(item, note)), has = (sign: StaffSign) => heads.some((h) => hasSign(item, h, sign));
    const said = wordPlay(item.words ?? [], head), from = at, own = item.path ? head : i, length = (lengths?.[i] ?? beats?.[own] ?? plain[i]!) * (has('fermata') ? FERMATA_FACTOR : 1) * pace(starts[own] ?? 0) * said.slow;
    at += length;
    const next = strikes[i + 1], again = next?.some((n) => strike.some((own) => answer[own] === answer[n])) ?? true;
    const signed = isPortato(item, head) ? length * ARTICULATION_PLAYBACK.portatoShare : has('staccato') ? length * ARTICULATION_PLAYBACK.staccatoShare : has('staccatissimo') ? length * ARTICULATION_PLAYBACK.staccatissimoShare : isJoined(item, head) && !again ? length : null;
    const hold = signed ?? (said.hold !== null && !(said.hold === 1 && again) ? length * said.hold : length - Math.min(LET_GO, length / 4));
    return { notes: strike, from, to: from + hold, velocity: markedVelocity(Math.min(LOUDEST, Math.round(base * levels[Math.max(...heads)]! * said.loud)), has('marcato') ? ['marcato'] : has('accent') ? ['accent'] : undefined) };
  });
  // the keys of a rolled chord stay down until all of it is over
  const rolled = (sound: LessonSound): LessonSound => { const chord = lengths ? ornamentOf(item, sound.notes[0]!) : null; return chord?.sign === 'rolled' ? { ...sound, to: (sounds.find((s) => s.notes.includes(chord.to)) ?? sounds.at(-1)!).to } : sound; };
  // the pedal holds the notes under it on until it comes up or the way goes back, or until the same key is struck again
  const headAt = (sound: LessonSound) => headOf(item, sound.notes[0]!), ringing = (sound: LessonSound, i: number): LessonSound => {
    const pedal = item.pedals?.find(([from, to]) => isPedalled({ pedals: [[from, to]] }, headAt(sound)));
    if (!pedal) return sound;
    const next = sounds.slice(i + 1).find((later, l) => headAt(later) > pedal[1] || headAt(later) < headAt(sounds[i + l]!) || later.notes.some((n) => sound.notes.some((own) => answer[own] === answer[n])));
    return { ...sound, to: next?.from ?? at };
  };
  // of two voices each note sounds until its own voice goes on
  const voiced = item.lower && !item.path ? voiceLengths(answer.length, { beats: written, lower: item.lower, ...(chords ? { chords } : {}) }) : null;
  const apart = (sound: LessonSound, i: number): LessonSound[] => (voiced ? sound.notes.map((note) => ({ ...sound, notes: [note], to: sound.from + voiced[note]! - Math.min(LET_GO, written[i]! / 4) })) : [sound]);
  return { sounds: sounds.map(rolled).map(ringing).flatMap(apart), beats: at };
}
