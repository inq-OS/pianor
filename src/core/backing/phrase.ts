/**
 * The game's four bars when it trades with the player (ft_1_81 slice 2): a tune made over the chords of those bars. Its
 * rhythms are bars met in real beginner music and its moves are as frequent as the books' (core_21, `ExactChain`), held to the
 * harmony: a note on a strong beat or a long one is the chord's, a note off the chord is a step between two others, and the
 * end rests on a note of the chord that is not home, so it asks for an answer. Pure: one seed gives one phrase.
 */
import { STEPS, pitchClass, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { keyAlters } from '../chart/key.ts';
import { PPQ, pulseTicks, ticksPerBar } from '../chart/time.ts';
import type { Random } from '../random.ts';
import { ExactChain, MOVE_LIMIT, cellWeight, dullProblem, leapGoesOn, marksOf, type ChainModel, type Length, type MoveCounts, type RhythmCell } from '../templates/index.ts';
import type { Cell } from '../solo/cells.ts';
import { chordInKey, type BackingKey, type DegreeChord } from './degree.ts';
import { chordSpellings } from './fittingNotes.ts';
import type { BackingBar, BackingTrack } from './track.ts';

/** Trading fours: each side has four bars. */
export const TRADE_BARS = 4;

/** What phrases are made of: rhythms the student reads, how often one move of a tune follows another, and the widest move in letters. */
export interface PhraseContent {
  readonly cells: readonly RhythmCell[];
  readonly moves: MoveCounts;
  readonly widest: number;
  /** A saxophone's riffs and closes in lengths the student reads (`riffTrade.ts`). */
  readonly riffs?: readonly Cell[];
}

export interface PhraseNote {
  readonly tick: number;
  readonly dur: number;
  readonly spelling: Spelling;
  readonly midi: number;
}

type Meter = BackingTrack['meter'];

/** `AX-3 provisional:` middle C to the G over the treble staff: over the band's chords and under the ledger lines. */
const LOW = 4 * 7;
const HIGH = 5 * 7 + 4;
const PLACES = HIGH - LOW + 1;
/** `AX-3 provisional:` rhythms drawn and tunes to each, of which the best kept motif is chosen; the third bar takes the first one's rhythm this often. */
const RHYTHMS = 5;
const TUNES = 5;
const ECHO_SHARE = 0.65;
/** How much likelier a chord's note is on a weak place, and how much a note repeated, or gone back to at once, is held back. */
const CHORD_WEIGHT = 2;
const REPEAT_WEIGHT = 0.35;
const RETURN_WEIGHT = 0.5;
/** `AX-3 provisional:` steps one way in a row before a tune reads as a scale (a reviewer's reading of the first phrases). */
const LONGEST_RUN = 7;
/** The widest move where the student's own is too narrow for the chords: an octave. */
const WIDEST = 7;

/** The rhythms that can be traded in a meter: whole bars without triplets; 2/2 is written as 4/4 is. */
export function tradeCells(cells: readonly RhythmCell[], meter: Meter): RhythmCell[] {
  const same = (m: Meter) => (m.num === meter.num && m.den === meter.den) || (meter.num === 2 && meter.den === 2 && m.num === 4 && m.den === 4);
  return cells.filter((c) => same(c.meter) && !marksOf(c).has('triplet') && c.lengths.some((l) => !l.rest) && c.lengths.every((l) => l.ticks % (PPQ / 4) === 0));
}

const strikes = (lengths: readonly Length[]) => lengths.filter((l) => !l.rest).length;

/** Whether a bar can close a phrase: few notes, and the last one rests for half the bar or into a rest. */
function closes(lengths: readonly Length[], bar: number): boolean {
  const from = lengths.map((l) => !l.rest).lastIndexOf(true);
  const rest = lengths.slice(from).reduce((sum, l) => sum + l.ticks, 0);
  return strikes(lengths) <= 4 && !lengths[0]!.rest && rest >= bar / 2;
}

interface Slot {
  readonly tick: number;
  readonly dur: number;
  readonly bar: number;
  /** The midi of each place at this moment, by letters from `LOW`, and which are the chord's. */
  readonly midis: readonly number[];
  readonly own: readonly boolean[];
  readonly spelled: readonly Spelling[];
  readonly strong: boolean;
}

/** The scale at a moment: the key's letters with the chord's own notes put in, as the staff shows the notes that fit. */
function scaleAt(key: BackingKey, chord: DegreeChord): Pick<Slot, 'midis' | 'own' | 'spelled'> {
  const signature = keyAlters(key.fifths);
  const own = new Map(chordSpellings(key, chord).map((s) => [s.step, s.alter]));
  const spelled = Array.from({ length: PLACES }, (_, i): Spelling => {
    const step = STEPS[(LOW + i) % 7]!;
    return { step, alter: own.get(step) ?? signature[step], octave: Math.floor((LOW + i) / 7) };
  });
  return { spelled, midis: spelled.map(spellingToMidi), own: spelled.map((s) => own.has(s.step)) };
}

/** The chord sounding at a tick of the bars. */
export function chordAtTick(bars: readonly BackingBar[], meter: Meter, tick: number): DegreeChord {
  const full = ticksPerBar(meter, PPQ);
  const bar = bars[Math.min(bars.length - 1, Math.max(0, Math.floor(tick / full)))]!;
  let left = (tick - Math.floor(tick / full) * full) / pulseTicks(meter);
  return (bar.find((c) => (left -= c.beats) < 0) ?? bar.at(-1)!).chord;
}

/** The rhythm of the four bars: the third echoes the first, the last closes. `opening` is the first bar's when given. */
function rhythms(content: readonly RhythmCell[], bar: number, random: Random, opening: readonly Length[] | null): (readonly Length[])[] {
  const inside = content.filter((c) => strikes(c.lengths) > 1);
  const ends = content.filter((c) => closes(c.lengths, bar));
  const draw = (cells: readonly RhythmCell[]) => random.weighted((cells.length > 0 ? cells : content).map((c) => [c.lengths, cellWeight(c)] as const));
  const first = opening ?? draw(inside);
  const second = draw(inside);
  // a close goes by how often it was met: the busiest one is no rest
  const last = ends.length > 0 ? random.weighted(ends.map((c) => [c.lengths, c.from.pieces] as const)) : draw(content);
  return [first, second, random.chance(ECHO_SHARE) ? first : draw(inside), last];
}

function slotsOf(key: BackingKey, meter: Meter, bars: readonly BackingBar[], rhythm: readonly (readonly Length[])[]): Slot[] {
  const full = ticksPerBar(meter, PPQ);
  const beat = pulseTicks(meter);
  return rhythm.flatMap((lengths, bar) => {
    let at = 0;
    return lengths.flatMap((l) => {
      const into = at;
      at += l.ticks;
      if (l.rest) return [];
      const tick = bar * full + into;
      const chord = chordAtTick(bars, meter, tick);
      const enters = into === 0 || (into % beat === 0 && chordAtTick(bars, meter, tick - 1) !== chord);
      const middle = full % (2 * beat) === 0 && into === full / 2;
      return [{ tick, dur: l.ticks, bar, ...scaleAt(key, chord), strong: enters || middle || l.ticks > beat }];
    });
  });
}

const NO_MOVE = 2 * MOVE_LIMIT + 1;

/** The tunes over the slots, as places from `LOW`. A state is the last place, the move to it in semitones and whether it was struck twice. */
function chainOf(slots: readonly Slot[], home: number, content: PhraseContent): ChainModel<number> {
  const stateOf = (place: number, move: number, twice: boolean) => (place * (NO_MOVE + 1) + move) * 2 + (twice ? 1 : 0);
  const centre = (PLACES - 1) / 2;
  return {
    length: slots.length,
    accept: () => true,
    each(at, state, visit) {
      const slot = slots[at]!;
      const last = at === slots.length - 1;
      const before = slots[at - 1];
      const twice = state % 2 === 1;
      const move = Math.floor(state / 2) % (NO_MOVE + 1);
      const from = Math.floor(state / 2 / (NO_MOVE + 1));
      for (let to = 0; to < PLACES; to++) {
        const own = slot.own[to]!;
        const choice = () => to;
        if ((slot.strong || last || !before) && !own) continue;
        if (last && pitchClass(slot.midis[to]!) === home) continue;
        if (!before) {
          // the tune starts near the middle of its range
          visit(1 / (1 + Math.abs(to - centre)), stateOf(to, NO_MOVE, false), 1, choice);
          continue;
        }
        const letters = to - from;
        const semitones = slot.midis[to]! - before.midis[from]!;
        const wide = Math.abs(letters);
        if (wide > content.widest || Math.abs(semitones) > MOVE_LIMIT) continue;
        if (letters === 0 && (semitones !== 0 || twice)) continue;
        // one letter is one step of a scale: never the gap under a raised seventh
        if (wide === 1 && (Math.abs(semitones) > 2 || semitones === 0)) continue;
        // a note off the chord is reached and left by step, and a leap spans a chord's notes, never a tritone
        const stepped = wide === 1;
        if (!stepped && (!own || !before.own[from]! || Math.abs(semitones) === 6)) continue;
        if (move !== NO_MOVE && !leapGoesOn(move - MOVE_LIMIT, semitones)) continue;
        const row = content.moves[move === NO_MOVE ? NO_MOVE : move] ?? [];
        const likely = (row[semitones + MOVE_LIMIT] ?? 0) + 1;
        visit(likely * (own ? CHORD_WEIGHT : 1) * (letters === 0 ? REPEAT_WEIGHT : semitones + move - MOVE_LIMIT === 0 ? RETURN_WEIGHT : 1), stateOf(to, semitones + MOVE_LIMIT, letters === 0), 1, choice);
      }
    },
  };
}

/** How much of a tune comes back: bars of one rhythm that take the same steps, the first note moved or not. */
function motif(slots: readonly Slot[], places: readonly number[]): number {
  const bars = Array.from({ length: TRADE_BARS }, (_, bar) => {
    const own = slots.flatMap((s, i) => (s.bar === bar ? [i] : []));
    return { rhythm: own.map((i) => slots[i]!.tick - slots[own[0]!]!.tick).join(), steps: own.map((i) => places[i]! - places[own[0]!]!) };
  });
  let score = 0;
  bars.forEach((b, i) => bars.slice(0, i).forEach((a) => {
    if (a.rhythm !== b.rhythm || b.steps.length < 2) return;
    // the same way up and down counts too, the same steps more
    if (a.steps.join() === b.steps.join()) score += 3;
    else if (b.steps.every((s, k) => k === 0 || Math.sign(s - b.steps[k - 1]!) === Math.sign(a.steps[k]! - a.steps[k - 1]!))) score += 1;
  }));
  return score;
}

/** The most steps one after the other the same way: past an octave of them a tune is only a scale. */
function longestRun(places: readonly number[]): number {
  let run = 0, longest = 0;
  places.forEach((p, i) => {
    const way = i > 0 ? p - places[i - 1]! : 0;
    run = Math.abs(way) !== 1 ? 0 : i > 1 && places[i - 1]! - places[i - 2]! === way ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return longest;
}

/**
 * Four bars of tune over `bars`, or null where no rhythm of the content is in the meter. `opening` is the rhythm of the
 * student's own first bar, when the game takes it up.
 */
export function makePhrase(track: BackingKey & { readonly meter: Meter }, bars: readonly BackingBar[], content: PhraseContent, random: Random, opening: readonly Length[] | null = null): PhraseNote[] | null {
  const cells = tradeCells(content.cells, track.meter);
  if (cells.length === 0) return null;
  const home = chordInKey(track, { degree: 1, alter: 0, suffix: '' }).tones[0]!;
  const full = ticksPerBar(track.meter, PPQ);
  let best: { score: number; notes: PhraseNote[] } | null = null;
  for (let i = 0; i < RHYTHMS; i++) {
    const slots = slotsOf(track, track.meter, bars, rhythms(cells, full, random, opening));
    // one chain for a rhythm's tunes: its sums are worked out once
    let chain = new ExactChain(chainOf(slots, home, content));
    if (!(chain.mass(0, 0) > 0)) chain = new ExactChain(chainOf(slots, home, { ...content, widest: WIDEST }));
    for (let k = 0; k < TUNES; k++) {
      const drawn = chain.sample(random, 0);
      if (!drawn) break;
      const notes = slots.map((s, n): PhraseNote => ({ tick: s.tick, dur: s.dur, spelling: s.spelled[drawn[n]!]!, midi: s.midis[drawn[n]!]! }));
      const perBar = Array.from({ length: TRADE_BARS }, (_, bar) => notes.filter((n) => Math.floor(n.tick / full) === bar).map((n) => n.midi));
      const rocks = perBar.filter((b) => b.length > 2 && new Set(b).size < 3).length;
      const score = motif(slots, drawn) - 2 * rocks - (dullProblem(perBar, PLACES) || longestRun(drawn) > LONGEST_RUN ? 10 : 0) + random.next();
      if (!best || score > best.score) best = { score, notes };
    }
  }
  return best?.notes ?? null;
}

