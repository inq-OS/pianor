/**
 * The tune rules of a change (core_19 rule 6): what the first boards refused or found weak, made into checks, as core_21
 * rule 15 did for made pairs. `widen` draws only among steps whose widened note passes every check; `octave` is refused
 * when most of the hand lands on ledger lines. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { keyAlters, keyAt, tonicStep } from '../chart/key.ts';
import { ledgerLinePositions, spellingToMidi, staffPosition } from '../chart/pitch.ts';
import { phrasesOf } from '../phrases/index.ts';
import { meterAt, PPQ, pulseTicks } from '../chart/time.ts';

/** A semitone interval class a moved note may not make with a neighbour or against the other hand: the tritone; and against the other hand also the minor second and major seventh. */
const TRITONE = 6;
const HARSH = new Set([1, TRITONE, 11]);
/** The widest move from the widened note to the next one: a major third (a leap is followed by a step or a skip back). */
export const AFTER_LEAP = 4;
/** A run: at least this many notes, each a step from the one before, each an eighth or shorter. */
export const RUN_NOTES = 4;
const RUN_NOTE_TICKS = PPQ / 2;
/** AX-3 provisional (TODO(R2) in core_19): an octave is refused when at least this share of the moved notes newly needs a ledger line. */
export const OCTAVE_LEDGER_SHARE = 1 / 2;

const pitchClass = (semitones: number) => ((semitones % 12) + 12) % 12;
const isStep = (a: ChartNote, b: ChartNote) => Math.abs(b.midi - a.midi) >= 1 && Math.abs(b.midi - a.midi) <= 2;

export type TuneProblem = 'tritone' | 'repeats-neighbour' | 'leap-after-leap' | 'clash' | 'run' | 'copied-figure' | 'cadence';

/**
 * Why widening `line[i]` to `midi` would spoil the tune, or null: a tritone or a repeated note with a neighbour; a leap not
 * followed by a skip or step back the other way (a step where the plain bar moved only by steps); a new harsh clash with
 * the other hand while the note sounds; a note inside a fast run; a note of a cadence, plain or made
 * (`inCadence`); or a figure, of its beat or of its bar, that has a copy elsewhere in the piece (a sequence, an
 * echo, an imitation), which would change in one copy only.
 */
export function tuneProblem(chart: Chart, line: readonly ChartNote[], i: number, midi: number, otherHand: readonly ChartNote[]): TuneProblem | null {
  const before = line[i - 1]!;
  const after = line[i + 1]!;
  const note = line[i]!;
  if (Math.abs(midi - before.midi) === TRITONE || Math.abs(after.midi - midi) === TRITONE) return 'tritone';
  if (midi === before.midi || midi === after.midi) return 'repeats-neighbour';
  if (!fillsTheGap(line, i, midi)) return 'leap-after-leap';
  const sounding = otherHand.filter((o) => o.tick < note.tick + note.dur && note.tick < o.tick + o.dur);
  const harsh = (m: number) => sounding.some((o) => HARSH.has(pitchClass(m - o.midi)));
  if (harsh(midi) && !harsh(note.midi)) return 'clash';
  if (inRun(line, i)) return 'run';
  if (inCadence(chart, line, i, midi)) return 'cadence';
  if (hasCopy(chart, note)) return 'copied-figure';
  return null;
}

/** After the widened leap the line turns back, by a skip at most; by a step where the plain bar moved only by steps. */
function fillsTheGap(line: readonly ChartNote[], i: number, midi: number): boolean {
  const before = line[i - 1]!;
  const after = line[i + 1]!;
  const back = after.midi - midi;
  if (Math.sign(back) === Math.sign(midi - before.midi) || Math.abs(back) > AFTER_LEAP) return false;
  const bar = line.filter((n) => n.bar === line[i]!.bar);
  const stepwise = bar.length >= 3 && bar.every((n, k) => k === 0 || isStep(bar[k - 1]!, n));
  return !stepwise || Math.abs(back) <= 2;
}

/**
 * A note of a cadence, which a widening must not touch or make: the plain note is the last of a phrase (core_18's cuts) or a
 * leading note that rises home; or the widened note would become a leading note rising home, or land on the home note in
 * its phrase's last two bars, before the phrase arrives there.
 */
function inCadence(chart: Chart, line: readonly ChartNote[], i: number, midi: number): boolean {
  const note = line[i]!;
  const phrases = phrasesOf(chart, chart.id);
  if (phrases.some((p) => p.bars.to === note.bar) && !line.some((n) => n.bar === note.bar && n.tick > note.tick)) return true;
  const key = keyAt(chart.keyMap, note.tick);
  const step = tonicStep(key.fifths, key.mode);
  const home = pitchClass(spellingToMidi({ step, alter: keyAlters(key.fifths)[step], octave: 4 }));
  const nextHome = pitchClass(line[i + 1]!.midi) === home;
  if (nextHome && (pitchClass(note.midi + 1) === home || pitchClass(midi + 1) === home)) return true;
  const phrase = phrases.find((p) => p.bars.from <= note.bar && note.bar <= p.bars.to);
  // a piece the phrase rules do not cut is one phrase
  const end = phrase?.bars.to ?? chart.bars.length - 1;
  return pitchClass(midi) === home && note.bar >= end - 1;
}

function inRun(line: readonly ChartNote[], i: number): boolean {
  const fast = (n: ChartNote) => n.dur <= RUN_NOTE_TICKS;
  if (!fast(line[i]!)) return false;
  let first = i;
  while (first > 0 && fast(line[first - 1]!) && isStep(line[first - 1]!, line[first]!)) first--;
  let last = i;
  while (last < line.length - 1 && fast(line[last + 1]!) && isStep(line[last]!, line[last + 1]!)) last++;
  return last - first + 1 >= RUN_NOTES;
}

/** The figure a note's beat holds in its track's first voice: its rhythm in the beat and the moves between its notes. */
function figureAt(chart: Chart, track: string, tick: number): string | null {
  const meter = meterAt(chart.meterMap, tick);
  const bar = chart.bars.find((b) => tick >= b.startTick && tick < b.endTick);
  if (!bar) return null;
  const pulse = pulseTicks(meter);
  const start = bar.startTick + Math.floor((tick - bar.startTick) / pulse) * pulse;
  const notes = topLine(chart.notes.filter((n) => n.track === track && n.voice === 1 && n.tick >= start && n.tick < start + pulse));
  if (notes.length < 2) return null;
  return notes.map((n, k) => `${n.tick - start}/${n.dur}/${k === 0 ? '' : n.midi - notes[k - 1]!.midi}`).join(' ');
}

/** The highest note of each onset, in time order. */
export function topLine(notes: readonly ChartNote[]): ChartNote[] {
  const byTick = new Map<number, ChartNote>();
  for (const n of notes) if (!byTick.has(n.tick) || byTick.get(n.tick)!.midi < n.midi) byTick.set(n.tick, n);
  return [...byTick.values()].sort((a, b) => a.tick - b.tick);
}

/** The figure of a whole bar in a track's first voice, as `figureAt` reads a beat. */
export function barFigure(chart: Chart, track: string, bar: { startTick: number; endTick: number }): string | null {
  const notes = topLine(chart.notes.filter((n) => n.track === track && n.voice === 1 && n.tick >= bar.startTick && n.tick < bar.endTick));
  if (notes.length < 2) return null;
  return notes.map((n, k) => `${n.tick - bar.startTick}/${n.dur}/${k === 0 ? '' : n.midi - notes[k - 1]!.midi}`).join(' ');
}

/** Whether the figure of the note's beat or of its bar (two notes or more) comes again, the same or moved to other keys, in any play track. */
function hasCopy(chart: Chart, note: ChartNote): boolean {
  const own = chart.bars.find((b) => note.tick >= b.startTick && note.tick < b.endTick)!;
  const pulse = pulseTicks(meterAt(chart.meterMap, note.tick));
  const ownBeat = own.startTick + Math.floor((note.tick - own.startTick) / pulse) * pulse;
  const beatFigure = figureAt(chart, note.track, note.tick);
  const ownBar = barFigure(chart, note.track, own);
  for (const track of chart.tracks.filter((t) => t.role === 'play')) {
    for (const bar of chart.bars) {
      if (ownBar && !(track.id === note.track && bar === own) && barFigure(chart, track.id, bar) === ownBar) return true;
      if (!beatFigure) continue;
      const beat = pulseTicks(meterAt(chart.meterMap, bar.startTick));
      for (let start = bar.startTick; start < bar.endTick; start += beat) {
        if (track.id === note.track && start === ownBeat) continue;
        if (figureAt(chart, track.id, start) === beatFigure) return true;
      }
    }
  }
  return false;
}

/** Whether most of an octave's moved notes now need a ledger line they did not need before. */
export function mostlyOnLedgers(chart: Chart, moved: ReadonlyMap<ChartNote, { step: ChartNote['spelling']['step']; alter: number; octave: number }>): boolean {
  const clefOf = new Map(chart.tracks.map((t) => [t.id, t.clef]));
  let newly = 0;
  for (const [n, to] of moved) {
    const clef = clefOf.get(n.track) ?? 'treble';
    const lines = (s: { step: ChartNote['spelling']['step']; alter: number; octave: number }) => ledgerLinePositions(staffPosition(s, clef)).length;
    if (lines(to) > 0 && lines(n.spelling) === 0) newly++;
  }
  return moved.size > 0 && newly / moved.size >= OCTAVE_LEDGER_SHARE;
}
