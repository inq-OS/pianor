/**
 * "A tune in two halves" (ft_1_88): one tune shared note by note between two parts, as two players of one panpipe share it.
 * One character knows the first half: the student learns it with its rests, carries it to the character who knows the other
 * half, and the two parts make the tune whole; then they change parts, and at last the student plays all of it. How rounds
 * follow each other is in `core/turns`; what a half is, which one the student holds and what counts is decided here. Pure.
 */
import { PPQ } from '../chart/index.ts';
import type { HalfHeld } from './held.ts';
import { inLeftHand, OCTAVE, pageNotes, soundOf, TURN_BAR, type PageNote, type TurnGame, type TurnRest, type TurnRound, type TurnTune } from '../turns/index.ts';

export interface HalvesStep {
  readonly id: string;
  /** The parts change at every half bar, or at every beat a note begins on. */
  readonly every: 'half-bar' | 'beat';
  /** Where the halves meet, the other's notes are written too. */
  readonly whole: boolean;
  /** The other half is the left hand's, from the bass staff, and at last the student plays both alone. */
  readonly hands?: 2;
}

/** From the easiest. The names are kept in the round log. */
export const HALVES_STEPS: readonly HalvesStep[] = [
  { id: 'half-bars', every: 'half-bar', whole: true },
  { id: 'beats', every: 'beat', whole: true },
  { id: 'own-part', every: 'beat', whole: false },
  { id: 'two-hands', every: 'half-bar', whole: true, hands: 2 },
];

/** `AX-3 provisional:` bars of a coin, the coins that hold a half (of 8) and that make the tune whole (of 12), the first pace, how strongly the other plays. */
export const HALVES_RULES = { coinBars: 2, holds: 5, toMoveOn: 8, pace: 60, loud: { with: 56, other: 74 } } as const;
const BARS = 8;

/** The names of its two kinds of round in the round log (core_24 rule 6). */
export const FIRST_HALF = 'first-half', TWO_HALVES = 'two-halves';

/** Which half each note belongs to: 0, the first character's, or 1. Eighths on one beat stay together. */
export function halvesOf(notes: readonly PageNote[], step: HalvesStep): (0 | 1)[] {
  const place = (n: PageNote) => Math.floor(n.tick / (step.every === 'beat' ? PPQ : TURN_BAR / 2));
  const places = [...new Set(notes.map(place))].sort((a, b) => a - b);
  // a half note takes two beats and still is one turn: the parts change with the notes, not with the clock
  return notes.map((n) => ((step.every === 'beat' ? places.indexOf(place(n)) : place(n)) % 2) as 0 | 1);
}

/** The rests between the notes of one half, bar by bar, each as long as it may be written: a half rest only on the first or third beat. */
export function restsOf(notes: readonly PageNote[], bars: number): { tick: number; dur: number }[] {
  const rests: { tick: number; dur: number }[] = [], half = TURN_BAR / 2;
  for (let bar = 0; bar < bars; bar++) {
    const from = bar * TURN_BAR, inBar = notes.filter((n) => n.bar === bar);
    let at = from;
    const silent = (until: number) => {
      if (at === from && until === from + TURN_BAR) rests.push({ tick: at, dur: TURN_BAR });
      else for (let dur; at < until; at += dur) rests.push({ tick: at, dur: (dur = (at - from) % half === 0 && until - at >= half ? half : PPQ) });
    };
    for (const note of inBar) { silent(note.tick); at = note.tick + note.dur; }
    silent(from + TURN_BAR);
  }
  return rests;
}

const NOBODY = { others: [], whoSounds: () => null, loud: 0 } as const;

/** The first half, with the character who knows it: twice through from its own page, the character with the student an octave lower, then the student alone. */
export function firstHalfGame(tune: TurnTune, step: HalvesStep): TurnGame {
  const all = pageNotes(tune), halves = halvesOf(all, step), notes = all.filter((_, i) => halves[i] === 0);
  const page = { page: 'half', notes, bars: BARS, rests: restsOf(notes, BARS).map((rest) => ({ ...rest, part: 0 })), part: 0, whose: () => null } as const;
  return {
    kind: FIRST_HALF, step: step.id, coinBars: HALVES_RULES.coinBars, toMoveOn: HALVES_RULES.holds, pace: HALVES_RULES.pace, guided: true, whole: true, ember: false, lead: 'beat',
    rounds: [{ ...page, others: soundOf(notes, OCTAVE), whoSounds: () => 0, loud: HALVES_RULES.loud.with }, { ...page, ...NOBODY }],
  };
}

/**
 * Both halves, with the character who knows the other: the student has the first half, then the other one, then all of it with
 * the character an octave lower. In two hands the other half is the left hand's, both staves have their rests, and the whole is the student's alone.
 */
export function twoHalvesGame(tune: TurnTune, step: HalvesStep): TurnGame {
  const all = pageNotes(tune), halves = halvesOf(all, step), two = step.hands === 2;
  const notes = two ? all.map((n, i) => (halves[i] === 1 ? inLeftHand([n])[0]! : n)) : all;
  // a part read alone has its rests, and so has a hand
  const rests: TurnRest[] = step.whole && !two ? [] : [0, 1].flatMap((part) => restsOf(notes.filter((_, i) => halves[i] === part), BARS).map((rest) => ({ ...rest, ...(two ? part === 1 && { left: true as const } : { part }) })));
  const part = (mine: 0 | 1): TurnRound => ({
    page: 'tune', notes, bars: BARS, rests, part: mine, whose: (i) => (halves[i] === mine ? null : 0),
    others: soundOf(notes.filter((_, i) => halves[i] !== mine)), whoSounds: () => 0, loud: HALVES_RULES.loud.other,
  });
  const together = { page: 'tune', notes, bars: BARS, rests, whose: () => null } as const;
  return {
    kind: TWO_HALVES, step: step.id, coinBars: HALVES_RULES.coinBars, toMoveOn: HALVES_RULES.toMoveOn, pace: HALVES_RULES.pace, guided: true, whole: step.whole, ember: false, lead: 'beat',
    rounds: [part(0), part(1), two ? { ...together, ...NOBODY } : { ...together, others: soundOf(notes, OCTAVE), whoSounds: () => 0, loud: HALVES_RULES.loud.with }],
  };
}

/** A tune as the round log keeps it (`asked`), so the half learned with one character is met again with the other: phrases of `key:length`. */
export const tuneText = (tune: TurnTune): string => tune.phrases.map(({ steps, lengths }) => steps.map((s, i) => `${s}:${lengths[i]!}`).join(' ')).join('|');
/** The tune of a kept text; null when it is none. */
export function tuneOfText(text: string): TurnTune | null {
  const phrases = text.split('|').map((phrase) => {
    const notes = phrase.split(' ').map((n) => n.split(':').map(Number));
    return { steps: notes.map((n) => n[0] ?? NaN), lengths: notes.map((n) => n[1] ?? NaN) };
  });
  const fits = phrases.length * 2 === BARS && phrases.every((p) => p.steps.every(Number.isInteger) && p.lengths.every((l) => Number.isInteger(l) && l > 0) && p.lengths.reduce((a, b) => a + b, 0) === (2 * TURN_BAR) / (PPQ / 2));
  return fits ? { phrases } : null;
}

type Kept = { readonly kind: string; readonly step: string; readonly counted: boolean; readonly left?: true; readonly by?: string; readonly asked?: string };

/** The half the student carries: whose it is, the tune and its step. */
export interface HeldHalf { readonly by: string; readonly tune: TurnTune; readonly text: string; readonly step: HalvesStep }

/** Who has the other half of the tunes each of them knows: two and two shared them. */
export const OTHER_HALF: Readonly<Record<string, string>> = { puuvaim: 'fisherman', fisherman: 'puuvaim', fiddler: 'traveller', traveller: 'fiddler' };

/**
 * The halves carried now, from the rounds kept, one at most from each two who share their tunes: the last one learned from
 * either, until that tune was made whole with enough coins; a game lost or left keeps it.
 */
export function heldHalves(rounds: readonly Kept[]): HeldHalf[] {
  const held = new Map<string, HeldHalf>();
  for (const { kind, counted, by, asked, step: id } of rounds) {
    if (!counted || asked === undefined) continue;
    if (kind === TWO_HALVES) for (const [pair, { text }] of held) if (text === asked) held.delete(pair);
    if (kind !== FIRST_HALF || by === undefined) continue;
    const tune = tuneOfText(asked), step = HALVES_STEPS.find((s) => s.id === id);
    if (tune && step) held.set([by, OTHER_HALF[by] ?? ''].sort().join('|'), { by, tune, text: asked, step });
  }
  return [...held.values()];
}

/** The half `character` gave or has the other of. */
export const heldWith = (rounds: readonly Kept[], character: string): HeldHalf | null => heldHalves(rounds).find(({ by }) => by === character || OTHER_HALF[by] === character) ?? null;

/** How many tunes the student has made whole with enough coins. */
export const wholeTunes = (rounds: readonly Kept[]): number => rounds.filter((r) => r.kind === TWO_HALVES && r.counted).length;

/** The step to ask now: the first, and one further after each tune made whole with enough coins; no round moves back. The one for `twoHands` waits until the student plays by turns in both. */
export function halvesStepAfter(rounds: readonly Kept[], twoHands = false): HalvesStep {
  const done = rounds.filter((r) => r.kind === TWO_HALVES && r.counted).map((r) => HALVES_STEPS.findIndex((s) => s.id === r.step));
  const steps = HALVES_STEPS.filter((s) => twoHands || s.hands === undefined);
  return steps[Math.min(steps.length - 1, Math.max(-1, ...done) + 1)]!;
}

/** The half carried now as `character` sees it. */
export const halfHeldFor = (rounds: readonly Kept[], character: string): HalfHeld => {
  const held = heldWith(rounds, character);
  return held === null ? 'none' : held.by === character ? 'mine' : 'other';
};
