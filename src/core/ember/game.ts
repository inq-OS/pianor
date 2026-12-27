/**
 * "Pass the ember" (ft_1_87): a tune goes round the fire in time, two bars the student's and then one of somebody else's.
 * With every round the turns move on by a bar, so in three rounds the student has played all of it twice; a clean round goes faster, and at the end all play the
 * last bar three times together. Whose bar it is, how fast it goes, how the ember glows and what counts is decided here. Pure.
 */
import { buildBars, PPQ, ticksPerBar, type Chart, type ChartNote } from '../chart/index.ts';
import { tuneInSteps, type BoatNote, type RoundTune, type TuneRequest } from '../boatround/index.ts';
import { midiOf, spellingOf } from '../lastword/index.ts';
import type { Random } from '../random.ts';

/** How much the student is told. */
export interface EmberStep {
  readonly id: string;
  /** The bars of the others are written too, or only the student's own. */
  readonly page: 'whole' | 'own';
  /** The ember lies over the bar that sounds. */
  readonly ember: boolean;
}

/** From the easiest: the whole page and the ember over it, the student's bars only, and no ember: they keep the place by ear. The names are kept in the round log. */
export const EMBER_STEPS: readonly EmberStep[] = [
  { id: 'whole', page: 'whole', ember: true },
  { id: 'own', page: 'own', ember: true },
  { id: 'by-ear', page: 'own', ember: false },
];

/**
 * `AX-3 provisional:` the rounds (a multiple of three, so the student plays every bar as often), the last bar's
 * turns together at the end, the coins of all of them that move on, the first pace, what a clean round adds, the glow at
 * first, at most and at least.
 */
export const EMBER_RULES = { rounds: 6, together: 3, toMoveOn: 5, pace: 60, faster: 1.08, glow: { first: 2, most: 5, least: 1 } } as const;

/** The name of its rounds in the round log (core_24 rule 6). */
export const EMBER = 'pass-the-ember';

const METER = { num: 4, den: 4 } as const;
const EIGHTH = PPQ / 2;
export const EMBER_BAR = ticksPerBar(METER);
export const EMBER_BARS = 8;

/** The step to ask now, from the rounds kept: the first, and one further after each that counted; a lost one never goes back. */
export function emberStepAfter(rounds: readonly { readonly kind: string; readonly step: string; readonly counted: boolean }[]): EmberStep {
  let at = 0;
  for (const round of rounds) {
    if (round.kind !== EMBER) continue;
    const asked = EMBER_STEPS.findIndex((s) => s.id === round.step);
    if (asked >= 0) at = Math.max(at, Math.min(EMBER_STEPS.length - 1, round.counted ? asked + 1 : asked));
  }
  return EMBER_STEPS[at]!;
}

/** Every third bar is somebody else's: the student plays two of three, and the third is time to read on. */
const TURN = 3;
export const isStudents = (bar: number, round: number): boolean => (bar + round) % TURN !== 0;
/** Which of the characters by the fire plays a bar that is not the student's: by turns. */
export const whoPlays = (bar: number, round: number, characters: number): number => Math.floor((bar + round) / TURN + round) % characters;

/** Whether the page shows a bar as the student's while bar `sounds` of a round sounds: those behind it are already the next round's, so what lies ahead is always read as it will be. */
export const shownAsStudents = (bar: number, sounds: number, round: number): boolean => isStudents(bar, bar < sounds && round + 1 < EMBER_RULES.rounds ? round + 1 : round);

export interface PageNote { readonly tick: number; readonly dur: number; readonly step: number; readonly bar: number }

/** The page: the tune's notes in order. */
export function pageNotes(tune: RoundTune): PageNote[] {
  let tick = 0;
  return tune.phrases.flatMap((phrase) => phrase.steps.map((step, i) => {
    const note = { tick, dur: phrase.lengths[i]! * EIGHTH, step, bar: Math.floor(tick / EMBER_BAR) };
    tick += note.dur;
    return note;
  }));
}

function chartOf(notes: readonly PageNote[], bars: number, bpm: number): Chart {
  const written: ChartNote[] = notes.map(({ tick, dur, step }) => ({ tick, dur, midi: midiOf(step), spelling: spellingOf(step), track: 'RH', voice: 1, bar: Math.floor(tick / EMBER_BAR) }));
  const midis = written.map((n) => n.midi);
  return {
    schemaVersion: 2, id: EMBER, contentVersion: 1, title: 'Pass the ember', level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm }], meterMap: [{ tick: 0, ...METER }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: 'RH', role: 'play', hand: 'RH', clef: 'treble' }],
    notes: written, rests: [], bars: buildBars([{ tick: 0, ...METER }], bars), phrases: [{ name: 'round', startBar: 0, endBar: bars - 1 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** The whole page as the staff shows it. */
export const emberPage = (tune: RoundTune, bpm: number): Chart => chartOf(pageNotes(tune), EMBER_BARS, bpm);

/** The notes of the page, by their places in it, that the student plays in a round. */
export const studentNotes = (tune: RoundTune, round: number): number[] => pageNotes(tune).flatMap((n, i) => (isStudents(n.bar, round) ? [i] : []));

/** The round as the judge hears it: the student's bars only. */
export function studentRound(tune: RoundTune, round: number, bpm: number): Chart {
  const page = pageNotes(tune);
  return chartOf(studentNotes(tune, round).map((i) => page[i]!), EMBER_BARS, bpm);
}

/** What the others play in a round. */
export const othersRound = (tune: RoundTune, round: number): BoatNote[] => pageNotes(tune).filter((n) => !isStudents(n.bar, round)).map(({ tick, dur, step }) => ({ tick, end: tick + dur, midi: midiOf(step) }));

/** The last bar over and over: the student's page at the end, and the others with it an octave lower. */
export function togetherChart(tune: RoundTune, bpm: number): Chart {
  const from = (EMBER_BARS - 1) * EMBER_BAR, last = pageNotes(tune).filter((n) => n.tick >= from);
  return chartOf(Array.from({ length: EMBER_RULES.together }, (_, k) => last.map((n) => ({ ...n, tick: n.tick - from + k * EMBER_BAR, bar: k }))).flat(), EMBER_RULES.together, bpm);
}
export const togetherOthers = (tune: RoundTune, bpm: number): BoatNote[] => togetherChart(tune, bpm).notes.map((n) => ({ tick: n.tick, end: n.tick + n.dur, midi: n.midi - 12 }));

/** The pace of the next round: a clean one goes faster, one with more than one bar amiss goes back as much, never under the first pace. */
export const paceAfter = (bpm: number, amiss: number): number => (amiss === 0 ? bpm * EMBER_RULES.faster : amiss > 1 ? Math.max(EMBER_RULES.pace, bpm / EMBER_RULES.faster) : bpm);

/** The ember after a bar of the student's: a clean one feeds it, one with something amiss dims it, but it never goes out. */
export const glowAfter = (glow: number, clean: boolean): number => Math.min(EMBER_RULES.glow.most, Math.max(EMBER_RULES.glow.least, glow + (clean ? 1 : -1)));

/** The coins there are: one a round, and one for the end together. */
export const EMBER_COINS = EMBER_RULES.rounds + 1;

/** What the round log keeps: the rounds played, those with nothing amiss, the wrong keys. */
export function emberRoundOf(step: EmberStep, clean: readonly boolean[], wrong: number, left: boolean): { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: true } {
  const right = clean.filter(Boolean).length;
  return { kind: EMBER, step: step.id, of: clean.length, right, wrong, counted: !left && right >= EMBER_RULES.toMoveOn, ...(left ? { left: true as const } : {}) };
}

/**
 * Whether a tune suits the game: its last bar is worth playing three times over (three notes at least that do not all lie on
 * one key), and no note fills a bar, for the staff draws that one in the bar's middle, where a beginner reads a late start.
 */
export function suitsEmber(tune: RoundTune): boolean {
  if (pageNotes(tune).some((n) => n.dur >= EMBER_BAR)) return false;
  const last = pageNotes(tune).filter((n) => n.bar === EMBER_BARS - 1).map((n) => n.step);
  return last.length >= 3 && new Set(last).size > 1;
}

/** How many tunes are made at most until one suits. */
const TRIES = 4;

/** The tune of the game: one of the boat round's (its phrases stand on the same chords, so a bar may follow from any seat) that suits. */
export function* emberTuneInSteps(ask: TuneRequest, random: Random): Generator<undefined, RoundTune> {
  let tune = yield* tuneInSteps(ask, random);
  for (let i = 1; i < TRIES && !suitsEmber(tune); i++) tune = yield* tuneInSteps(ask, random);
  return tune;
}
