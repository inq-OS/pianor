/**
 * The First sight generators (ft_1_49 rules 1 and 6): a reading line in any key, from chosen rhythm cells, reaching for a
 * chosen interval, with chromatic neighbour notes; and both hands, one bar each and then together. Like the other
 * generators they hold no melody: every note comes from seeded random numbers and the level's data, and a caller runs
 * the result through the same linter as a written piece.
 */
import type { Spelling } from '../chart';
import type { Random } from '../random';
import { BadRequest, Rejected, type Draft, type Hand, type Setup, type Slot } from './model';
import { allowedBeats, beatsPerBar, cellBar, composeBar, composeCadence, handNotes, homeDegree, inKey, NoFit, spellInKey, tonicPitchClass, walkTo, type Rhythm, type RhythmCell } from './theory';

/** The tempo a generator writes; a caller sets the passage's own. */
const BPM = 66;

export interface LineOptions {
  /** The widest move, in steps of the scale (1 a second, 2 a third, 4 a fifth, 7 an octave); the line reaches for it. */
  widest?: number;
  /** Build every bar but the last from these cells only; each must be heard at least twice. */
  cells?: readonly RhythmCell[];
  /** Put chromatic neighbour notes in: a note a half step beside the note it leaves and comes back to. */
  chromatic?: boolean;
}

/**
 * The notes a hand reads in the key: its position, or every note of the key on its side of middle C in the level's range
 * when the line needs more than five (`wide`) or the position lacks the key's tonic (so the line can still end at home).
 */
function keyNotes(level: Setup['level'], hand: Hand, fifths: number, wide: boolean): number[] {
  const position = handNotes(level, hand, 'position', fifths);
  if (!wide && position.some((m) => m % 12 === tonicPitchClass(fifths))) return position;
  const register = handNotes(level, hand, 'register', fifths);
  return register.length >= position.length ? register : position;
}

const noteCount = (rhythm: readonly Rhythm[]) => rhythm.filter((r) => !r.rest).length;
const handName = (hand: Hand) => (hand === 'RH' ? 'right' : 'left');

function pitched(rhythm: readonly Rhythm[], degrees: readonly number[], notes: readonly number[]): Slot[] {
  let k = 0;
  return rhythm.map((r) => (r.rest ? { midi: null, beats: r.beats } : { midi: notes[degrees[k++]!]!, beats: r.beats }));
}

function fillBars(rhythm: readonly Rhythm[][], degrees: readonly number[], notes: readonly number[]): Slot[][] {
  let at = 0;
  return rhythm.map((bar) => {
    const slots = pitched(bar, degrees.slice(at, at + noteCount(bar)), notes);
    at += noteCount(bar);
    return slots;
  });
}

/** One phrase for a short passage, two halves for four bars or more. */
function phrasesOf(bars: number): Draft['phrases'] {
  if (bars < 4) return [{ name: 'Line', bars: [1, bars] }];
  const half = Math.ceil(bars / 2);
  return [{ name: 'Look', bars: [1, half] }, { name: 'Home', bars: [half + 1, bars] }];
}

/** The bars' rhythms: from the cells when given (the last bar a cadence), else the generators' usual bars. */
function lineRhythm(random: Random, setup: Setup, cells: readonly RhythmCell[] | undefined): Rhythm[][] {
  const beats = beatsPerBar(setup.meter);
  const allowed = allowedBeats(setup.level, beats);
  const bars: Rhythm[][] = [];
  try {
    for (let b = 0; b < setup.bars - 1; b++) bars.push(cells ? cellBar(random, beats, cells) : composeBar(random, beats, allowed, { rests: setup.level.rests && b < setup.bars - 2 }));
  } catch (e) {
    if (e instanceof NoFit) throw new Rejected(e.message);
    throw e;
  }
  bars.push(composeCadence(random, beats, allowed));
  return bars;
}

/** How often each cell starts a run of the rhythm, read back from the bars (a cell is a run of whole lengths). */
function cellUses(bars: readonly Rhythm[][], cells: readonly RhythmCell[]): number[] {
  const uses = cells.map(() => 0);
  for (const bar of bars.slice(0, -1)) {
    let i = 0;
    while (i < bar.length) {
      const k = cells.findIndex((c) => c.rhythm.every((r, j) => bar[i + j]?.beats === r.beats && bar[i + j]?.rest === r.rest));
      if (k < 0) break;
      uses[k]!++;
      i += cells[k]!.rhythm.length;
    }
  }
  return uses;
}

/**
 * Chromatic neighbours: where a line leaves a note by a whole step and comes straight back, the note between moves a
 * half step towards it and keeps its letter (D C D becomes D C# D, G A G becomes G Ab G). At most two, chosen at random.
 */
function addChromatic(random: Random, bars: Slot[][], fifths: number, level: Setup['level']): number {
  const notes = bars.flat().filter((s) => s.midi !== null);
  const candidates: number[] = [];
  for (let i = 1; i + 1 < notes.length; i++) {
    const [before, here, after] = [notes[i - 1]!.midi!, notes[i]!.midi!, notes[i + 1]!.midi!];
    if (before === after && Math.abs(here - before) === 2) candidates.push(i);
  }
  let added = 0;
  for (const i of random.shuffle(candidates).slice(0, 2)) {
    const slot = notes[i]!;
    const before = notes[i - 1]!.midi!;
    const moved = before + Math.sign(slot.midi! - before);
    const written = spellInKey(slot.midi!, fifths);
    const spelling: Spelling = { ...written, alter: written.alter + (moved - slot.midi!) };
    if (Math.abs(spelling.alter) > 1 || inKey(moved, fifths) || moved < level.range.low || moved > level.range.high) continue;
    slot.midi = moved;
    slot.spelling = spelling;
    added++;
  }
  return added;
}

/**
 * A reading line for one hand (ft_1_49 rule 6): the hand's position in the key of `setup.fifths` (every note of the key on
 * the hand's side when the widest move needs more than five notes), bars from the rhythm cells or the usual rhythms, a
 * melody that reaches for the widest move asked and ends at home, and chromatic neighbours when asked.
 */
export function readingLine(setup: Setup, random: Random, options: LineOptions): Draft {
  const { level, hand } = setup;
  const fifths = setup.fifths ?? 0;
  if (options.widest !== undefined && options.widest > level.maxLeapSteps) {
    throw new BadRequest(`level ${level.level} allows moves of at most ${level.maxLeapSteps} steps, not ${options.widest}`);
  }
  const wide = (options.widest ?? 0) >= 4;
  const notes = keyNotes(level, hand, fifths, wide);
  if (notes.length < 3) throw new BadRequest(`level ${level.level} gives the ${hand} fewer than three notes in this key`);
  const rhythm = lineRhythm(random, setup, options.cells);
  if (options.cells) {
    const uses = cellUses(rhythm, options.cells);
    if (uses.some((n) => n < 2)) throw new Rejected('a rhythm cell is heard less than twice');
  }
  const count = rhythm.reduce((sum, bar) => sum + noteCount(bar), 0);
  const maxLeap = Math.min(options.widest ?? level.maxLeapSteps, notes.length - 1);
  let degrees: number[];
  try {
    degrees = walkTo(random, { size: notes.length, count, maxLeap, end: homeDegree(notes, fifths), repeat: options.chromatic ? 0.8 : 0.6, style: options.widest !== undefined && options.widest >= 2 ? 'leaps' : 'random' });
  } catch (e) {
    if (e instanceof NoFit) throw new Rejected(e.message);
    throw e;
  }
  if (options.widest !== undefined && options.widest >= 2) {
    const widest = degrees.slice(1).filter((d, i) => Math.abs(d - degrees[i]!) === maxLeap).length;
    if (widest < 2) throw new Rejected(`the widest move is heard ${widest} times`);
  }
  if (new Set(degrees).size < Math.min(notes.length, 3)) throw new Rejected('too few different notes for reading');
  const bars = fillBars(rhythm, degrees, notes);
  if (options.chromatic && addChromatic(random, bars, fifths, level) === 0) throw new Rejected('no place for a chromatic neighbour');
  return {
    title: 'First Sight',
    comment: `A line to read at first sight. Generated, level ${level.level}, ${handName(hand)} hand.`,
    meter: setup.meter, bpm: BPM, fifths,
    voices: [{ hand, bars }],
    phrases: phrasesOf(setup.bars),
    tags: ['generated', 'first-sight', ...(options.cells ? ['rhythm-cells'] : []), ...(options.widest !== undefined ? ['intervals'] : []), ...(options.chromatic ? ['chromatic'] : [])],
  };
}

/** The left hand's places (indexes of `lh`) in the chord, I or V of the key; the root first when the hand has it. */
function chordPlaces(lh: readonly number[], fifths: number, chord: 'I' | 'V'): number[] {
  const root = (tonicPitchClass(fifths) + (chord === 'V' ? 7 : 0)) % 12;
  const tones = [root, (root + 4) % 12, (root + 7) % 12];
  const places = lh.map((m, i) => ({ m, i })).filter(({ m }) => tones.includes(m % 12)).map(({ i }) => i);
  return [...places.filter((i) => lh[i]! % 12 === root), ...places.filter((i) => lh[i]! % 12 !== root)];
}

/** The chord place nearest `from` within `maxLeap` steps (the root on a tie), or undefined when none is near. */
function nearPlace(places: readonly number[], from: number | undefined, maxLeap: number): number | undefined {
  if (from === undefined) return places[0];
  const near = places.filter((i) => Math.abs(i - from) <= maxLeap);
  return near.sort((a, b) => Math.abs(a - from) - Math.abs(b - from) || places.indexOf(a) - places.indexOf(b))[0];
}

/** The pitch classes of the V chord that are not in I: a melody note on them wants V under it. */
function wantsDominant(midi: number, fifths: number): boolean {
  const tonic = tonicPitchClass(fifths);
  return [(tonic + 11) % 12, (tonic + 2) % 12].includes(midi % 12);
}

/**
 * Both staves (ft_1_49 rule 6): the hands in turn, one bar each (the other hand resting), for the first half; then
 * together, a right-hand tune over a left hand that holds the chord's lowest note (I or V of the key) for a bar or plays
 * it in halves, ending at home.
 */
export function handsInTurnThenTogether(setup: Setup, random: Random): Draft {
  const { level, meter, bars } = setup;
  if (!(level.hands.includes('RH') && level.hands.includes('LH'))) throw new BadRequest(`level ${level.level} does not use both hands`);
  if (bars < 2) throw new BadRequest('both staves need at least two bars');
  const fifths = setup.fifths ?? 0;
  const rh = keyNotes(level, 'RH', fifths, false);
  const lh = keyNotes(level, 'LH', fifths, false);
  if (rh.length < 3 || lh.length < 3) throw new BadRequest(`level ${level.level} gives a hand fewer than three notes in this key`);
  const beats = beatsPerBar(meter);
  const allowed = allowedBeats(level, beats);
  const maxLeap = level.maxLeapSteps;
  const rest = (): Slot[] => [{ midi: null, beats }];
  const walk = (size: number, count: number, end: number | 'any', from?: number) => {
    const ends = end === 'any' ? random.shuffle(Array.from({ length: size }, (_, i) => i)) : [end];
    for (const e of ends) {
      try {
        return walkTo(random, { size, count, maxLeap, end: e, ...(from === undefined ? {} : { from }), repeat: 0.5 });
      } catch (err) {
        if (!(err instanceof NoFit)) throw err;
      }
    }
    throw new Rejected('no melody for this bar');
  };

  const inTurn = Math.floor(bars / 2);
  const rhBars: Slot[][] = [];
  const lhBars: Slot[][] = [];
  const last: Record<Hand, number | undefined> = { RH: undefined, LH: undefined };
  for (let b = 0; b < inTurn; b++) {
    const hand: Hand = b % 2 === 0 ? 'RH' : 'LH';
    const notes = hand === 'RH' ? rh : lh;
    const rhythm = composeBar(random, beats, allowed, { rests: false, halfWeight: 1.2, wholeWeight: 0 });
    const degrees = walk(notes.length, noteCount(rhythm), 'any', last[hand]);
    last[hand] = degrees.at(-1);
    (hand === 'RH' ? rhBars : lhBars).push(pitched(rhythm, degrees, notes));
    (hand === 'RH' ? lhBars : rhBars).push(rest());
  }

  const together = bars - inTurn;
  const rhythm: Rhythm[][] = [];
  for (let b = 0; b < together - 1; b++) rhythm.push(composeBar(random, beats, allowed, { rests: false, halfWeight: 1.5, wholeWeight: 0 }));
  rhythm.push(composeCadence(random, beats, allowed));
  const count = rhythm.reduce((sum, bar) => sum + noteCount(bar), 0);
  const tune = fillBars(rhythm, walk(rh.length, count, homeDegree(rh, fifths), last.RH), rh);
  rhBars.push(...tune);

  // the left hand: a held note a bar, or two halves where the level has half notes and the bar is four beats
  const halves = beats === 4 && level.noteValues.includes('half') && random.chance(0.5);
  const held = level.noteValues.includes(beats === 4 ? 'whole' : beats === 3 ? 'dottedHalf' : 'half');
  if (!held && !halves) throw new BadRequest(`level ${level.level} has no note to hold a bar of ${beats} beats`);
  let from = last.LH;
  tune.forEach((bar, b) => {
    const first = bar.find((s) => s.midi !== null)?.midi ?? undefined;
    const lastBar = b === tune.length - 1;
    const chord = !lastBar && first !== undefined && wantsDominant(first, fifths) ? 'V' : 'I';
    const places = chordPlaces(lh, fifths, chord);
    // the last bar holds the key's root, the home a cadence needs
    const place = lastBar ? places.find((i) => lh[i]! % 12 === tonicPitchClass(fifths) && (from === undefined || Math.abs(i - from) <= maxLeap)) : nearPlace(places, from, maxLeap);
    if (place === undefined) throw new Rejected('the left hand cannot reach the chord');
    if (halves && !lastBar) {
      const second = nearPlace(places.filter((i) => i !== place), place, maxLeap) ?? place;
      lhBars.push([{ midi: lh[place]!, beats: 2 }, { midi: lh[second]!, beats: 2 }]);
      from = second;
    } else {
      lhBars.push([{ midi: lh[place]!, beats }]);
      from = place;
    }
  });

  return {
    title: 'First Sight',
    comment: `Both staves at first sight: the hands in turn, then together. Generated, level ${level.level}.`,
    meter, bpm: BPM, fifths,
    voices: [{ hand: 'RH', bars: rhBars }, { hand: 'LH', bars: lhBars }],
    phrases: phrasesOf(bars),
    tags: ['generated', 'first-sight', 'two-hands', halves ? 'halves' : 'held'],
  };
}
