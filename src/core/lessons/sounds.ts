/**
 * How Kiur plays a lesson's notes (ft_1_39 slice 4): each strike's beat, how long its keys stay down and how hard they are
 * struck, by its length, its slur and its signs, and bars written once and played twice both times. Pure: no DOM, no engine.
 */
import { ARTICULATION_PLAYBACK, markedVelocity } from '../chart/articulations';
import { DYNAMIC_LOUDNESS } from '../chart/dynamics';
import type { LessonItem } from './lesson';
import { hasSign, headOf, isJoined, isLoudness, type StaffSign } from './phrase';
import { beatsOf, strikesOf } from './strikes';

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

/** What is heard of an item. */
export type Heard = Pick<LessonItem, 'answer' | 'chords' | 'ties' | 'slurs' | 'signs' | 'beats' | 'path'>;
/** An item's answer as far as its first `count` notes. */
export const playedSoFar = (item: Heard, count: number): Heard => ({
  ...item, answer: item.answer.slice(0, count),
  ...(item.chords ? { chords: strikesOf(item.answer.length, item.chords).map((strike) => strike.filter((i) => i < count).length).filter((n) => n > 0) } : {}),
});

/** How Kiur plays an item's answer, strike by strike, in beats from its start, and the beat it is over: as its lengths, slurs and signs say. */
export function soundsOf(item: Heard): { sounds: LessonSound[]; beats: number } {
  const { answer, chords, ties, signs = [], beats } = item;
  const strikes = strikesOf(answer.length, chords), plain = beatsOf(strikes, ties), base = signs.some(([, sign]) => sign === 'accent') ? UNDER_ACCENTS : PLAIN;
  let at = 0;
  const sounds = strikes.map((strike, i): LessonSound => {
    const head = headOf(item, strike[0]!), heads = strike.map((note) => headOf(item, note)), has = (sign: StaffSign) => heads.some((h) => hasSign(item, h, sign));
    const from = at, length = (beats?.[item.path ? head : i] ?? plain[i]!) * (has('fermata') ? FERMATA_FACTOR : 1);
    at += length;
    const loud = signs.flatMap(([h, sign]) => (h <= Math.max(...heads) && isLoudness(sign) ? [sign] : [])).at(-1);
    const next = strikes[i + 1], again = next?.some((n) => strike.some((own) => answer[own] === answer[n])) ?? true;
    const hold = has('staccato') ? length * ARTICULATION_PLAYBACK.staccatoShare : isJoined(item, head) && !again ? length : length - LET_GO;
    return { notes: strike, from, to: from + hold, velocity: markedVelocity(loud ? Math.min(LOUDEST, Math.round(PLAIN * DYNAMIC_LOUDNESS[loud])) : base, has('accent') ? ['accent'] : undefined) };
  });
  return { sounds, beats: at };
}
