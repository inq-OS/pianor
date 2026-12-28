/**
 * The hands ladder's things (core_22 rule 18): which hands play, how they move against each other, the notes one hand
 * presses at once and its voices. The motions are core_08's (rule 2), read once here for the estimator and the finder.
 * Pure: a chart in, things out.
 */
import { diatonicIndex, type Chart, type ChartNote } from '../chart/index.ts';
import { tieLinks } from '../chart/ties.ts';

/** Every thing the hands ladder names, the keys its levels' rules and the finder share. */
export const HANDS_THINGS = [
  'right hand',
  'left hand',
  'hands by turns',
  'hands parallel',
  'hands over held',
  'hands contrary',
  'hands two rhythms',
  'two at once',
  'three at once',
  'four at once',
  'two voices',
] as const;
export type HandsThing = (typeof HANDS_THINGS)[number];

const MOTION_THING: Readonly<Record<HandMotion, HandsThing>> = {
  parallel: 'hands parallel',
  overHeld: 'hands over held',
  contrary: 'hands contrary',
  twoRhythms: 'hands two rhythms',
};
const AT_ONCE: readonly (HandsThing | null)[] = [null, null, 'two at once', 'three at once'];

/** One thing of the hands ladder at a note (index into `chart.notes`) and its bar. */
export interface HandsFound {
  readonly thing: HandsThing;
  readonly note: number;
  readonly bar: number;
}

/** The keys a hand presses: of two voices that strike one key at one moment, the note held longest (`held`, in ticks). */
export function oneToAKey(struck: readonly ChartNote[], handOf: (track: string) => string, held = (n: ChartNote): number => n.dur): ChartNote[] {
  const keyOf = (n: ChartNote) => `${handOf(n.track)}|${n.tick}|${n.midi}`;
  const byKey = new Map<string, ChartNote>();
  for (const n of struck) {
    const other = byKey.get(keyOf(n));
    if (!other || held(n) > held(other)) byKey.set(keyOf(n), n);
  }
  return struck.filter((n) => byKey.get(keyOf(n)) === n);
}

/**
 * What a passage holds of the hands ladder, at the note that holds each: the hand of every pressed note ("right hand",
 * "left hand", by the track's hand or else its clef); a hand pressing when the other is silent and the moment before was
 * the other's ("hands by turns"); each motion of core_08 rule 2 ("hands parallel", "hands over held", "hands contrary",
 * "hands two rhythms"), where a hand that strikes its own note again while the other moves (oblique motion) counts as
 * holding it; the keys one hand presses at once ("two at once", "three at once", "four at once" for four or
 * more); a second voice in one hand in a bar ("two voices", at the notes of its higher voices).
 */
export function handsThings(chart: Chart): HandsFound[] {
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const handOf = (track: string) => play.get(track)!.hand ?? track;
  const notes = chart.notes.filter((n) => play.has(n.track));
  const continued = new Set([...tieLinks(chart, new Set(play.keys())).continuations].map((i) => chart.notes[i]!));
  const struck = notes.filter((n) => !continued.has(n));
  const pressed = oneToAKey(struck, handOf);
  const indexOf = new Map(chart.notes.map((n, i) => [n, i]));
  const found: HandsFound[] = [];
  const add = (thing: HandsThing, n: ChartNote) => found.push({ thing, note: indexOf.get(n)!, bar: n.bar });

  const groups = new Map<string, Map<number, ChartNote[]>>();
  for (const n of pressed) {
    const track = play.get(n.track)!;
    add((track.hand ?? (track.clef === 'bass' ? 'LH' : 'RH')) === 'LH' ? 'left hand' : 'right hand', n);
    const byTick = groups.get(handOf(n.track)) ?? new Map<number, ChartNote[]>();
    byTick.set(n.tick, [...(byTick.get(n.tick) ?? []), n]);
    groups.set(handOf(n.track), byTick);
  }
  for (const byTick of groups.values()) {
    for (const group of byTick.values()) {
      const thing = group.length >= 4 ? 'four at once' : AT_ONCE[group.length];
      if (thing) for (const n of group) add(thing, n);
    }
  }
  byTurns(notes, groups, handOf, add);
  twoVoices(struck, handOf, add);
  // one hand striking its note again while the other moves is the held note's level, not contrary motion
  handMotion(notes, pressed, groups, handOf, (n, kind, oblique) => add(kind === 'contrary' && oblique ? 'hands over held' : MOTION_THING[kind], n));
  return found;
}

/** A hand pressing while the other is silent, right after a moment of the other hand alone. */
function byTurns(notes: readonly ChartNote[], groups: ReadonlyMap<string, ReadonlyMap<number, ChartNote[]>>, handOf: (track: string) => string, add: (thing: HandsThing, n: ChartNote) => void): void {
  if (groups.size < 2) return;
  const moments = new Map<number, Set<string>>();
  for (const [hand, byTick] of groups) for (const tick of byTick.keys()) moments.set(tick, (moments.get(tick) ?? new Set()).add(hand));
  const ticks = [...moments.keys()].sort((a, b) => a - b);
  ticks.forEach((tick, i) => {
    const hands = moments.get(tick)!;
    const before = i > 0 ? moments.get(ticks[i - 1]!)! : null;
    if (hands.size !== 1 || !before || before.size !== 1) return;
    const [hand] = [...hands];
    if (before.has(hand!)) return;
    if (notes.some((m) => handOf(m.track) !== hand && m.tick <= tick && tick < m.tick + m.dur)) return;
    for (const n of groups.get(hand!)!.get(tick)!) add('hands by turns', n);
  });
}

/** The notes of a hand's higher voices in a bar where it plays two voices or more. */
function twoVoices(struck: readonly ChartNote[], handOf: (track: string) => string, add: (thing: HandsThing, n: ChartNote) => void): void {
  const voices = new Map<string, Set<number>>();
  for (const n of struck) {
    const key = `${handOf(n.track)}|${n.bar}`;
    voices.set(key, (voices.get(key) ?? new Set()).add(n.voice));
  }
  for (const n of struck) {
    const inBar = voices.get(`${handOf(n.track)}|${n.bar}`)!;
    if (inBar.size > 1 && n.voice !== Math.min(...inBar)) add('two voices', n);
  }
}

/** How a press moves against the other hand (program-difficulty 4.4, core_08 rule 2). */
export type HandMotion = 'parallel' | 'overHeld' | 'contrary' | 'twoRhythms';

/**
 * How each press moves against the other hand (the estimator's `handsParallel` and the three after it, and the hands ladder's motions): `count` is called
 * once for every press made while another hand sounds; `oblique` marks a contrary press where one hand stays on its note. `notes` are every note played (a tied-on note still sounds),
 * `pressed` the keys pressed, `groups` those by hand and moment. O(n^2) over the notes, as the rest: a sorted sweep
 * before long imports (the TODO in core_08).
 */
export function handMotion(
  notes: readonly ChartNote[],
  pressed: readonly ChartNote[],
  groups: ReadonlyMap<string, ReadonlyMap<number, ChartNote[]>>,
  handOf: (track: string) => string,
  count: (n: ChartNote, kind: HandMotion, oblique: boolean) => void,
): void {
  const othersSound = (hand: string, tick: number) => notes.some((m) => handOf(m.track) !== hand && m.tick <= tick && tick < m.tick + m.dur);
  const otherStarting = (hand: string, tick: number) => [...groups.keys()].find((h) => h !== hand && groups.get(h)!.has(tick));
  // the direction a hand moves into each of its moments: +1 up, -1 down, 0 the same, null for its first
  const direction = new Map<string, Map<number, number | null>>();
  for (const [hand, byTick] of groups) {
    const ticks = [...byTick.keys()].sort((a, b) => a - b);
    const height = (tick: number) => byTick.get(tick)!.reduce((sum, n) => sum + diatonicIndex(n.spelling), 0) / byTick.get(tick)!.length;
    direction.set(hand, new Map(ticks.map((t, i) => [t, i === 0 ? null : Math.sign(height(t) - height(ticks[i - 1]!))])));
  }
  // a bar has two rhythms when each of two hands starts a note there while another hand holds one
  const startsOverHeld = new Map<number, Set<string>>();
  for (const n of pressed) {
    const hand = handOf(n.track);
    if (othersSound(hand, n.tick) && otherStarting(hand, n.tick) === undefined) startsOverHeld.set(n.bar, (startsOverHeld.get(n.bar) ?? new Set()).add(hand));
  }
  for (const n of pressed) {
    const hand = handOf(n.track);
    if (!othersSound(hand, n.tick)) continue;
    if ((startsOverHeld.get(n.bar)?.size ?? 0) >= 2) count(n, 'twoRhythms', false);
    else {
      const other = otherStarting(hand, n.tick);
      if (other === undefined) count(n, 'overHeld', false);
      else {
        const mine = direction.get(hand)!.get(n.tick)!;
        const theirs = direction.get(other)!.get(n.tick)!;
        count(n, mine === null || theirs === null || mine === theirs ? 'parallel' : 'contrary', mine === 0 || theirs === 0);
      }
    }
  }
}

const TOGETHER: ReadonlySet<HandsThing> = new Set(Object.values(MOTION_THING));
/** Whether both hands play at the same time somewhere in the chart: not a hand alone, nor the hands only by turns. */
export const playsTogether = (chart: Chart): boolean => handsThings(chart).some(({ thing }) => TOGETHER.has(thing));
