/**
 * `mode` toward an old mode (core_19 rule 3): a plain major or minor phrase on its own home note in Lydian, Mixolydian, Dorian or
 * Phrygian. Unlike the minor, an old mode has no raised notes: every note is the scale's own, the seventh low before home too, and
 * it is told from the plain mode beside it by one degree alone. Pure.
 */
import type { ChartNote } from '../chart';
import { homeStep, keyAlters, keyAt, MODE_COLOURS, modeOf, OLD_MODES, type OldMode } from '../chart/key.ts';
import { isBlackKey, spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import type { KnownPhrase, Refusal } from './contract.ts';
import { notesIn } from './gate.ts';
import { homeless, linesOf, signsIn } from './modeParts.ts';
import { inKeyOf } from './move.ts';
import { handFor, rebuilt, refuse, tracksOf, type Changed } from './parts.ts';

/** The degree that tells each old mode from the plain mode with its third, in letters over the home note. */
export const TELLING_DEGREE: Readonly<Record<OldMode, number>> = { lydian: 3, mixolydian: 6, dorian: 5, phrygian: 1, locrian: 4 };
/** Degrees over the home note, in letters. */
const [HOME, THIRD, FIFTH, SIXTH, SEVENTH] = [0, 2, 4, 5, 6];
const TRITONE = 6;

/** The phrase in the old mode of the colour `arg`, or why it would not be heard as one. */
export function oldMode(phrase: KnownPhrase, arg: number): Changed | Refusal {
  const { chart, bars } = phrase, key = keyAt(chart.keyMap, chart.bars[bars.from]!.startTick);
  const name = (Object.keys(OLD_MODES) as OldMode[]).find((m) => MODE_COLOURS[m] === arg)!;
  const fifths = key.fifths - (arg - MODE_COLOURS[modeOf(key)]);
  const from = keyAlters(key.fifths), to = keyAlters(fifths), home = STEPS.indexOf(homeStep(key));
  const degree = (s: Spelling) => (STEPS.indexOf(s.step) - home + 7) % 7;
  const notes = notesIn(phrase), hand = handFor({ kind: 'key', arg: 0 }, phrase), tune = tracksOf(chart, hand);
  // a minor's raised sixth and seventh are the minor's own; any other note outside the key would stand as strange in the mode
  const raised = (s: Spelling) => key.mode === 'minor' && [SIXTH, SEVENTH].includes(degree(s)) && s.alter === from[s.step] + 1;
  const strange = notes.find((n) => n.spelling.alter !== from[n.spelling.step] && !raised(n.spelling));
  if (strange) return refuse('nothing-to-change', `bar ${strange.bar + 1}: a note outside its key`);
  const told = [THIRD, TELLING_DEGREE[name]].find((d) => !notes.some((n) => tune.has(n.track) && degree(n.spelling) === d));
  if (told !== undefined) return refuse('nothing-to-change', `the tune has no degree ${told + 1}, which tells the mode`);
  // the old modes lean toward another home at every turn: theirs must be heard, and where the phrase ends
  if (homeless(chart, notes, degree) || !notes.some((n) => n.bar === bars.to && degree(n.spelling) === HOME)) return refuse('nothing-to-change', 'the phrase does not come home in its last bar');
  // an end off the home chord lets the ear settle on the major key of the same signature
  const last = notes.filter((n) => tune.has(n.track)).reduce((a, b) => (b.tick > a.tick ? b : a));
  if (![HOME, THIRD, FIFTH].includes(degree(last.spelling))) return refuse('nothing-to-change', 'the tune ends on no note of its home chord');
  if (signsIn(chart, notes).some((p) => to[p.spelling.step] !== p.spelling.alter)) return refuse('nothing-to-change', 'a grace note or ornament has a note the mode writes otherwise');
  const moves = new Map(notes.flatMap((n) => (n.spelling.alter === to[n.spelling.step] ? [] : [[n, { ...n.spelling, alter: to[n.spelling.step] }] as const])));
  const midi = (n: ChartNote) => spellingToMidi(moves.get(n) ?? n.spelling);
  const clash = grinds(notes, midi) ?? leaps([...linesOf(chart, notes).values()], new Set(notes), midi);
  if (clash) return refuse('nothing-to-change', clash);
  const fingers = ![...moves].some(([n, s]) => (n.finger === 1 || n.finger === 5) && isBlackKey(spellingToMidi(s)));
  return inKeyOf(phrase, { hand, ...rebuilt(chart, moves, { move: ({ spelling }) => spelling, fingers }) }, fifths, name);
}

const apart = (a: number, b: number) => (((a - b) % 12) + 12) % 12;

/** Two notes that sound together a semitone or a tritone apart and did not: the tritone would call for another home. */
function grinds(notes: readonly ChartNote[], midi: (n: ChartNote) => number): string | null {
  for (const a of notes) {
    for (const b of notes) {
      if (a === b || a.tick >= b.tick + b.dur || b.tick >= a.tick + a.dur) continue;
      const now = apart(midi(a), midi(b)), before = apart(a.midi, b.midi);
      if (now !== before && [1, 11, TRITONE].includes(now)) return `bar ${a.bar + 1}: two notes a semitone or a tritone apart`;
    }
  }
  return null;
}

/** A leap of a tritone the line did not have. */
function leaps(lines: readonly (readonly ChartNote[])[], phrase: ReadonlySet<ChartNote>, midi: (n: ChartNote) => number): string | null {
  for (const line of lines) {
    for (const [i, n] of line.entries()) {
      const before = line[i - 1];
      if (!before || !phrase.has(n) || !phrase.has(before)) continue;
      if (Math.abs(midi(n) - midi(before)) === TRITONE && Math.abs(n.midi - before.midi) !== TRITONE) return `bar ${n.bar + 1}: a leap of a tritone`;
    }
  }
  return null;
}
