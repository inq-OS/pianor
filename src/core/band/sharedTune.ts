/**
 * Two characters who share a tune play it together (ft_1_95 rule 8): the one who sent it and the friend the student took it to, where
 * both stand in one place. The sender begins alone, the friend takes the tune over with the sender under it, then the other way
 * round; a tune written for two hands has a part for each from the start. Which pair, which tune and what the second plays. Pure.
 */
import { chordSpans, sounding } from './fit.ts';
import { roundsFor, stretchesOf, type MeetingPart, type MeetingTune } from './meeting.ts';
import type { Chart, ChartNote } from '../chart';
import { chordInKey } from '../backing/degree.ts';
import { midiToSpelling, pitchClass } from '../chart/pitch.ts';
import type { CharacterId } from '../contracts';
import type { WorldState } from '../island/worldState';
import { OCTAVE_MOVES, outOfReach } from './playing.ts';

/** `AX-3 provisional:` how loud they are, a little under a band of more; how far the second keeps under the tune at most, and what a note of it costs. */
export const SHARED_RULES = {
  level: 0.65, furthest: 21,
  /** What each distance from the tune costs, by the half steps within an octave: thirds and sixths nothing. */
  apart: { 3: 0, 4: 0, 8: 0, 9: 0, 7: 1, 6: 1, 5: 3, 0: 2.5 } as Readonly<Record<number, number>>,
  /** More than an octave under it, each half step it moves, staying where it was, the tune a step or a half step away for all of the chord (twice that a half step right over it), the note under the home note that does not rise to it, and a chord's seventh that does not step down. */
  wide: 1.5, moves: 0.25, stays: 0.5, against: 4, leaves: 6, hangs: 2,
} as const;

export interface SharedPair { readonly piece: string; readonly from: CharacterId; readonly to: CharacterId }

/** The tunes sent of which both the sender and the friend are `present`, none of `hidden`, those not heard for the longest first; `idOf` is what one is known by among the `heard`. Two friends who have the same one from the same sender play it turn about. */
export function sharedHere(world: Pick<WorldState, 'carried'>, present: readonly CharacterId[], { heard, hidden }: { readonly heard: readonly string[]; readonly hidden: readonly string[] }, idOf: (pair: SharedPair) => string): SharedPair[] {
  const pairs = (world.carried ?? [])
    .filter((c) => c.heardAt !== undefined && present.includes(c.from) && present.includes(c.to) && !hidden.includes(c.piece))
    .map(({ piece, from, to }) => ({ pair: { piece, from, to }, id: idOf({ piece, from, to }) }));
  return pairs.map(({ pair, id }) => {
    const friends = pairs.filter((p) => p.id === id), times = heard.filter((h) => h === id).length;
    return { pair, last: heard.lastIndexOf(id), turn: (friends.findIndex((p) => p.pair === pair) + friends.length - (times % friends.length)) % friends.length };
  }).sort((a, b) => a.last - b.last || a.turn - b.turn).map(({ pair }) => pair);
}

/** Of what the `band` would play here and what two who share a tune would, the one whose turn it is: a `fair` is the band's own, elsewhere the band has its turn after each shared tune (`isShared`, of the last `heard`). */
export function bandOrShared<T>(band: T | null, shared: () => T | null, { fair, heard, isShared }: { readonly fair: boolean; readonly heard: readonly string[]; readonly isShared: (id: string) => boolean }): T | null {
  const last = heard.at(-1);
  return fair || (band !== null && last !== undefined && isShared(last)) ? band : (shared() ?? band);
}

/** The tune and what goes under it: the two hands as they are written, or for one hand a second voice of the chords written for it. Null where there are neither. */
export function sharedParts(chart: Chart): { readonly tune: Chart; readonly second: Chart; readonly both: boolean } | null {
  const [upper, lower] = chart.tracks.map((t) => t.id).map((id) => ({ ...chart, notes: chart.notes.filter((n) => n.track === id) })).filter((c) => c.notes.length > 0);
  if (upper && lower) return { tune: upper, second: lower, both: true };
  const second = upper && secondUnder(upper);
  return second ? { tune: upper, second, both: false } : null;
}

/** A note to each chord, held under the tune: a third or a sixth from what the tune has there where it can be, the next one near the one before, none a half step from a note it sounds with; the note under the home note rises to it, onto the tune's own if need be. Null where the chords cannot be read or nothing fits, of the notes it may use (`sounds`). */
export function secondUnder(chart: Chart, sounds: (midi: number) => boolean = () => true): Chart | null {
  const spans = chart.chords === undefined ? null : chordSpans(chart, chart.chords), tune = sounding(chart);
  if (!spans) return null;
  const { apart, furthest, wide, moves, stays, against, leaves, hangs } = SHARED_RULES;
  const home = chordInKey(chart.keyMap[0]!, { degree: 1, alter: 0, suffix: '' }).tones[0]!, end = Math.max(...tune.map((n) => n.to));
  interface Way { readonly midis: readonly number[]; readonly cost: number }
  let ways: readonly Way[] = [{ midis: [], cost: 0 }];
  for (const [i, { chord, from, to }] of spans.entries()) {
    const seventh = spans[i - 1]?.chord.tones[3];
    const over = tune.filter((n) => n.from < to && n.to > from);
    const low = Math.min(...over.map((n) => n.midi)), first = over[0];
    if (!first) return null;
    const fits = Array.from({ length: furthest }, (_, k) => first.midi - k).flatMap((midi) => {
      const far = apart[pitchClass(first.midi - midi)];
      if (far === undefined || midi > low || !sounds(midi) || !chord.tones.includes(pitchClass(midi))) return [];
      const shared = (n: (typeof over)[number]) => Math.min(n.to, to) - Math.max(n.from, from);
      // a half step from a note of a beat or more is a wrong note; from a passing one it costs, as a whole step does
      if (over.some((n) => [1, 11].includes(pitchClass(n.midi - midi)) && shared(n) >= chart.ppq)) return [];
      const beside = over.filter((n) => [1, 2, 10, 11].includes(pitchClass(n.midi - midi))).reduce((sum, n) => sum + (n.midi - midi === 1 ? 2 : 1) * (shared(n) / (to - from)), 0);
      return [{ midi, cost: far + (first.midi - midi > 12 ? wide : 0) + against * beside }];
    });
    ways = fits.flatMap(({ midi, cost }): Way[] => {
      const best = ways.flatMap((w): Way[] => {
        const before = w.midis.at(-1), step = before === undefined ? 0 : midi - before;
        const leading = before !== undefined && pitchClass(home - before) === 1 && chord.tones.includes(home), rises = leading && step === 1;
        if (midi === low && !rises) return [];
        return [{ midis: [...w.midis, midi], cost: w.cost + cost + Math.abs(step) * moves + (before !== undefined && step === 0 ? stays : 0) + (leading && !rises ? leaves : 0) + (before !== undefined && pitchClass(before) === seventh && step !== 0 && step !== -1 && step !== -2 ? hangs : 0) }];
      }).sort((a, b) => a.cost - b.cost)[0];
      return best ? [best] : [];
    });
    if (ways.length === 0) return null;
  }
  const { midis } = [...ways].sort((a, b) => a.cost - b.cost)[0]!, like = chart.notes[0]!;
  const notes = spans.map(({ from, to }, i): ChartNote => ({ tick: from, dur: Math.min(to, end) - from, midi: midis[i]!, spelling: midiToSpelling(midis[i]!), track: like.track, voice: like.voice, bar: chart.bars.findIndex((b) => from < b.endTick) }));
  return { ...chart, notes };
}

/** Who plays, on what and how. */
export type SharedPlayer = Pick<MeetingPart, 'character' | 'instrument' | 'touch' | 'habits'>;

/** The octaves the tune and the part under it are moved by for two instruments: each in its own notes, and the second below the tune where there is room. */
function octavesFor(tune: Chart, second: Chart, lead: SharedPlayer, under: SharedPlayer): { readonly tune: number; readonly second: number; readonly cost: number } {
  const out = (chart: Chart, { instrument }: SharedPlayer, move: number) => outOfReach(instrument, chart.notes.map((n) => n.midi), move) / chart.notes.length;
  // a single note out of reach is worse than the second on top: it is no longer the instrument's own sound
  const far = (share: number) => (share > 0 ? 2 + share : 0);
  const ways = OCTAVE_MOVES.flatMap((a) => OCTAVE_MOVES.map((b) => ({ tune: a, second: b, cost: far(out(tune, lead, a)) + far(out(second, under, b)) + (b > a ? 1 : 0) + (Math.abs(a) + Math.abs(a - b)) / 120 })));
  return ways.reduce((best, way) => (way.cost < best.cost ? way : best));
}

/** `id` as `from` and `to` play it, in rounds: one hand's tune first by its sender alone, as it is written; then each has the tune in turn with the other under it. Null where there is nothing to play under it. */
export function sharedTune(id: string, chart: Chart, from: SharedPlayer, to: SharedPlayer): MeetingTune | null {
  const parts = sharedParts(chart);
  if (!parts) return null;
  const pair = (lead: SharedPlayer, under: SharedPlayer): readonly MeetingPart[] => {
    let { second } = parts, move = octavesFor(parts.tune, second, lead, under);
    // no octave fits them both: one made of the notes the other has just under the tune
    const own = parts.both || move.cost < 1 ? null : secondUnder(parts.tune, (midi) => outOfReach(under.instrument, [midi], 0) === 0);
    if (own) [second, move] = [own, { tune: 0, second: 0, cost: 0 }];
    // two hands are equals, each note of them written, so nothing is added to them
    const written = parts.both ? ({ habits: [], loudAs: 'tune' } as const) : {};
    return [{ ...lead, ...written, job: 'tune', chart: parts.tune, move: move.tune }, { ...under, ...written, job: 'second', chart: second, move: move.second }];
  };
  const sent = pair(from, to), brought = pair(to, from), alone = sent.slice(0, 1).map((part): MeetingPart => ({ ...part, habits: [] }));
  const rounds = [parts.both ? sent : alone, brought, sent].slice(0, roundsFor(chart));
  return { id, named: true, leads: from.character, who: [from.character, to.character], stretches: stretchesOf(id, rounds, [...sent, ...brought, ...alone], SHARED_RULES.level).flat() };
}
