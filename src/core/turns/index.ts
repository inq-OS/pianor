/**
 * A game of rounds in time (`TurnsView`): one page a round, some of its notes the student's and the rest somebody else's, the
 * next round on the beat after the one before. "Pass the ember" (ft_1_87) and "a tune in two halves" (ft_1_88) are such games: they say whose note
 * it is, what the others sound and what a coin is; the clock, the judge and the screen are the same. Pure.
 */
import { buildBars, PPQ, ticksPerBar, type Chart, type ChartNote, type ChartRest } from '../chart/index.ts';
import type { BoatNote, RoundTune } from '../boatround/index.ts';
import { midiOf, OCTAVE, spellingOf } from '../lastword/index.ts';

const METER = { num: 4, den: 4 } as const;
export const TURN_BAR = ticksPerBar(METER);
const EIGHTH = PPQ / 2;

/** A note of a page: when, how long, which white key counted from C4, in which bar; `left`: for the left hand, on the bass staff. */
export interface PageNote { readonly tick: number; readonly dur: number; readonly step: number; readonly bar: number; readonly left?: true }

/** A written rest: shown while the student has its `part`, or always where it has none. */
export interface TurnRest { readonly tick: number; readonly dur: number; readonly part?: number; readonly left?: true }

/** One round. */
export interface TurnRound {
  /** Rounds with the same name share one page. */
  readonly page: string;
  readonly notes: readonly PageNote[];
  readonly bars: number;
  /** Written rests, where a part is read with its rests: all the page has. */
  readonly rests?: readonly TurnRest[];
  /** The part the student has: its rests are shown. */
  readonly part?: number;
  /** Whose note it is: null the student's, else which of the others. */
  whose(note: number): number | null;
  /** What the others sound, and who of them (by tick) is heard. */
  readonly others: readonly BoatNote[];
  whoSounds(bar: number): number | null;
  /** How strongly they play. */
  readonly loud: number;
}

export interface TurnGame {
  readonly kind: string;
  readonly step: string;
  readonly rounds: readonly TurnRound[];
  /** The bars of one coin. */
  readonly coinBars: number;
  /** The coins that move on to the next step. */
  readonly toMoveOn: number;
  readonly pace: number;
  /** The place on the page is shown: the note looked for, and the beats before the student comes in. */
  readonly guided: boolean;
  /** The notes of the others are written too. */
  readonly whole: boolean;
  /** The ember lies over the bar that sounds. */
  readonly ember: boolean;
  /** How long ahead the note looked for is lit: from the bar before its own, or only a beat, where the student counts rests. */
  readonly lead: 'bar' | 'beat';
}

/** A tune of phrases, however it was made. */
export type TurnTune = Pick<RoundTune, 'phrases'>;

/** A tune's notes in order. */
export function pageNotes(tune: TurnTune): PageNote[] {
  let tick = 0;
  return tune.phrases.flatMap((phrase) => phrase.steps.map((step, i) => {
    const note = { tick, dur: phrase.lengths[i]! * EIGHTH, step, bar: Math.floor(tick / TURN_BAR) };
    tick += note.dur;
    return note;
  }));
}

export { OCTAVE };

/** Notes given to the left hand: an octave lower, on the bass staff. */
export const inLeftHand = (notes: readonly PageNote[]): PageNote[] => notes.map((n) => ({ ...n, step: n.step - OCTAVE, left: true }));

const RIGHT = { id: 'RH', role: 'play', hand: 'RH', clef: 'treble' } as const, LEFT = { id: 'LH', role: 'play', hand: 'LH', clef: 'bass' } as const;
const trackOf = ({ left }: { readonly left?: true }) => (left ? LEFT : RIGHT);

/** The others let go this much early (ticks), so the student's note on the same key right after is not let go with it. */
export const LETS_GO = 40;

/** Notes as the others play them, `down` white keys lower. */
export const soundOf = (notes: readonly PageNote[], down = 0): BoatNote[] => notes.map(({ tick, dur, step }) => ({ tick, end: tick + dur - LETS_GO, midi: midiOf(step - down) }));

export function chartOf(id: string, { notes, bars, rests = [] }: Pick<TurnRound, 'notes' | 'bars' | 'rests'>, bpm: number): Chart {
  const written: ChartNote[] = notes.map((n) => ({ tick: n.tick, dur: n.dur, midi: midiOf(n.step), spelling: spellingOf(n.step), track: trackOf(n).id, voice: 1, bar: n.bar }));
  const silent: ChartRest[] = rests.map((rest) => ({ tick: rest.tick, dur: rest.dur, track: trackOf(rest).id, voice: 1, bar: Math.floor(rest.tick / TURN_BAR) }));
  const midis = written.map((n) => n.midi);
  return {
    schemaVersion: 2, id, contentVersion: 1, title: id, level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm }], meterMap: [{ tick: 0, ...METER }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [RIGHT, LEFT].filter((track) => written.some((n) => n.track === track.id)),
    notes: written, rests: silent, bars: buildBars([{ tick: 0, ...METER }], bars), phrases: [{ name: 'round', startBar: 0, endBar: bars - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** Whether a rest of a round's page is shown: one of the student's part, or of no part. */
export const restShown = (rest: TurnRest, round: TurnRound): boolean => rest.part === undefined || rest.part === round.part;

/** The whole page of a round as the staff shows it. */
export const pageOf = (game: TurnGame, round: number, bpm: number): Chart => chartOf(game.kind, game.rounds[round]!, bpm);

/** The places on the page of the student's notes in a round. */
export const studentNotes = (game: TurnGame, round: number): number[] => {
  const { notes, whose } = game.rounds[round]!;
  return notes.flatMap((_, i) => (whose(i) === null ? [i] : []));
};

/** The round as the judge hears it: the student's notes only. */
export function studentRound(game: TurnGame, round: number, bpm: number): Chart {
  const { notes, bars } = game.rounds[round]!;
  return chartOf(game.kind, { notes: studentNotes(game, round).map((i) => notes[i]!), bars }, bpm);
}

/** Whether the student plays anything in a bar of a round. */
export const playsIn = (game: TurnGame, round: number, bar: number): boolean => studentNotes(game, round).some((i) => game.rounds[round]!.notes[i]!.bar === bar);

/** The round a bar of the page is shown as while bar `sounds` sounds: those gone by are the next round's where it has the same page, but the last one still shows how it went. */
export function shownRound(game: TurnGame, round: number, bar: number, sounds: number): number {
  const next = game.rounds[round + 1];
  return bar < sounds - 1 && next?.page === game.rounds[round]!.page ? round + 1 : round;
}

/** Whose faces the page of a round shows: over each bar who of the others has it, as the bar is shown; or at the `start` of the page who plays all through the round, for then no bar is theirs alone. Null: nobody's. */
export interface Faces { readonly start: number | null; readonly bars: readonly (number | null)[] }
export function facesOver(game: TurnGame, round: number, sounds: number): Faces {
  const { bars, whoSounds } = game.rounds[round]!, all = Array.from({ length: bars }, (_, bar) => bar), first = whoSounds(0);
  if (all.every((bar) => whoSounds(bar) === first)) return { start: first, bars: all.map(() => null) };
  return { start: null, bars: all.map((bar) => game.rounds[shownRound(game, round, bar, sounds)]!.whoSounds(bar)) };
}

/** The round whose page is on the sheet: the next one's a bar early, when the last bar is not the student's, so it can be read before it is played. */
export function pageRound(game: TurnGame, round: number, sounds: number): number {
  const { page, bars } = game.rounds[round]!, next = game.rounds[round + 1];
  return next && next.page !== page && sounds === bars - 1 && !playsIn(game, round, sounds) ? round + 1 : round;
}

/**
 * The bar of the page the ember lies over: the one that sounds, or, over a page that is only shown ahead, its first, where the
 * student is counted in. null: that first bar is somebody else's, so it waits beside the page and nobody comes in a bar early.
 */
export function emberBar(game: TurnGame, round: number, sounds: number): number | null {
  const shown = pageRound(game, round, sounds);
  if (shown === round) return sounds;
  return playsIn(game, shown, 0) ? 0 : null;
}

/** The coins of a round: one for so many bars, held where nothing was amiss in them. */
export const coinsOf = ({ rounds, coinBars }: TurnGame, round: number, amiss: ReadonlySet<number>): boolean[] =>
  Array.from({ length: Math.ceil(rounds[round]!.bars / coinBars) }, (_, k) => !Array.from({ length: coinBars }, (_bar, b) => k * coinBars + b).some((bar) => amiss.has(bar)));

/** All the coins there are. */
export const allCoins = (game: TurnGame): number => game.rounds.reduce((sum, { bars }) => sum + Math.ceil(bars / game.coinBars), 0);

/** `AX-3 provisional:` what a clean round adds to the pace. */
export const FASTER = 1.08;

/** The pace of the next round: a clean one goes faster, one with more than one bar amiss goes back as much, never under the first pace. */
export const paceAfter = (bpm: number, amiss: number, first: number): number => (amiss === 0 ? bpm * FASTER : amiss > 1 ? Math.max(first, bpm / FASTER) : bpm);

/** What the round log keeps: the coins played for, those held, the wrong keys. */
export function turnsRoundOf(game: TurnGame, clean: readonly boolean[], wrong: number, left: boolean): { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: true } {
  const right = clean.filter(Boolean).length;
  return { kind: game.kind, step: game.step, of: clean.length, right, wrong, counted: !left && right >= game.toMoveOn, ...(left ? { left: true as const } : {}) };
}
