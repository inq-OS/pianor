import type { Chart, ChartNote } from '../chart';
import { clefsOf, tickToMs, withoutBarSigns } from '../chart';
import { keyAt } from '../chart/key';
import { diatonicIndex, ledgerLinePositions, spellingToMidi, staffPosition, type Spelling } from '../chart/pitch';
import { Random } from '../random';
import { inKey, KEYBOARD, keyNote, lineOf, tooShort } from '../variation';
import { fourBars, melodyAlone, melodyTracks, noteMark, type Bars } from './fourBars';
import { isGap, isMix, isSign, MEND_STEPS, START_MEND, type GapStep, type MendStep } from './mendProgress';
import { mixCount } from './mixQuest';
import type { QuestStatus } from './pieceMap';
import type { LearnProgress } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';
import { servesSign } from './signQuest';

/**
 * Learn's Mend side quest, "notes fell off" (ft_1_68 rule 6): four bars of the piece sound whole while notes are missing on the
 * staff; the student plays the missing ones, each right key writes its note back, and the mended bars are played as written.
 * Pure: which steps a piece can serve, each round, and where the quest stands. What was heard is the one right answer.
 */

/** `AX-3 provisional:` a quest has at least this many steps, so a piece that serves only one has none. */
const LEAST_STEPS = 2;
/** `AX-3 provisional:` the fewest and most notes of a whole missing bar (fewer is the step before), its fewest different keys, and its shortest note (ms). */
const BAR_NOTES = { least: 3, most: 5, keys: 2, shortestMs: 350 } as const;
/** `AX-3 provisional:` a missing note needs at most this many ledger lines, so finding its key is no puzzle of its own. */
const GAP_LEDGER = 3;
/** How far the two other fallen notes are from the missing one, in letters: a fourth to a seventh, or a second or a third. */
const AWAY: Readonly<Partial<Record<GapStep, { readonly least: number; readonly most: number; readonly apart: number }>>> = {
  far: { least: 3, most: 6, apart: 2 },
  near: { least: 1, most: 2, apart: 1 },
};
/** `AX-3 provisional:` a fallen note lies at most this many letters outside what the hand plays in the piece, and on this many ledger lines. */
const FALLEN_REACH = 2;
const FALLEN_LEDGER = 2;

/** One place to mend: the four bars it is asked in, the missing notes in order, and the two other notes that can fall beside one. */
interface Gap {
  readonly bars: Bars;
  readonly places: readonly Bars[];
  readonly missing: readonly ChartNote[];
  readonly others: readonly (readonly [Spelling, Spelling])[];
}

/** A round as the screen plays it. */
export interface MendRound {
  readonly step: GapStep;
  /** The bars of the piece on the staff. */
  readonly bars: Bars;
  /** Those bars as written, one hand's staff: what sounds, whole, and what stands but for the missing notes. */
  readonly written: Chart;
  /** The missing notes, by their index in `written`, in the order they are asked. */
  readonly missing: readonly number[];
  /** The fallen notes to choose from, in the order they lie: the missing one and two others; none where only the ear tells. */
  readonly fallen: readonly Spelling[];
  /** The bars of `written` played at the end: those that had a note missing. */
  readonly play: Bars;
  /** The gap's own mark, so the next round takes another (`MendProgress.last`). */
  readonly gap: string;
}

/** Each chart's gaps, found once: a chart never changes. */
const found = new WeakMap<Chart, Readonly<Record<GapStep, readonly Gap[]>>>();

/** Every gap of `chart` for each step, over every four bars of the piece. */
function gapsOf(chart: Chart): Readonly<Record<GapStep, readonly Gap[]>> {
  const known = found.get(chart);
  if (known) return known;
  const gaps: Record<GapStep, Gap[]> = { far: [], near: [], heard: [], two: [], bar: [] };
  for (const { bars, places } of fourBars(chart)) {
    const line = handLine(chart, bars);
    // a silent bar, or a hand that rests through one, is no phrase to follow
    if (!places.every((p) => line.some(({ note }) => inBars(note, p)))) continue;
    // after one plain note on another key: the ear has a sound to start from, and what is written there is not the answer
    const loose = line.filter((at, i) => i > 0 && line[i - 1]!.single && at.note.midi !== line[i - 1]!.note.midi && canFall(chart, at)).map(({ note }) => note);
    // with nothing to choose from, the same key again right after would tell it
    const unsaid = loose.filter((n) => line[line.findIndex(({ note }) => note === n) + 1]?.note.midi !== n.midi);
    const gap = (missing: readonly ChartNote[], others: Gap['others'] = []): Gap => ({ bars, places, missing, others });
    for (const note of loose) {
      for (const step of ['far', 'near'] as const) {
        const others = othersFor(chart, note, AWAY[step]!);
        if (others.length > 0) gaps[step].push(gap([note], others));
      }
    }
    for (const note of unsaid) gaps.heard.push(gap([note]));
    const placeOf = (note: ChartNote) => places.findIndex((p) => note.bar <= p.to);
    // two in one bar or in bars side by side, so what is played at the end stays short
    unsaid.forEach((a, i) => unsaid.slice(i + 1).filter((b) => placeOf(b) - placeOf(a) <= 1).forEach((b) => gaps.two.push(gap([a, b]))));
    // a note stands before it, for the ear to start from
    for (const place of places) if (line[0]!.note.bar < place.from && wholeFalls(chart, line, place) && !stoodElsewhere(line, place, places)) gaps.bar.push(gap(line.map((l) => l.note).filter((n) => inBars(n, place))));
  }
  found.set(chart, gaps);
  return gaps;
}

type Line = ReturnType<typeof lineOf>;
const inBars = (n: { readonly bar: number }, { from, to }: Bars) => n.bar >= from && n.bar <= to;

/** The melody of the hand that has it in these bars: one hand sounds, so the ear has one line to follow. */
function handLine(chart: Chart, bars: Bars): Line {
  return lineOf({ chart, bars }, melodyTracks(chart, bars));
}

/** Whether a note stands plainly: alone in its hand as long as it lasts, the key's own, near its staff, with no tie, grace or ornament on it. */
function plain(chart: Chart, { note, single }: Line[number]): boolean {
  const at = (s: { track: string; tick: number }) => s.track === note.track && s.tick === note.tick;
  const tiedOn = chart.notes.some((o) => o.tieNext && o.track === note.track && o.midi === note.midi && o.tick + o.dur === note.tick);
  const covered = chart.notes.some((o) => o !== note && o.track === note.track && o.tick < note.tick + note.dur && note.tick < o.tick + o.dur);
  const near = ledgerLinePositions(staffPosition(note.spelling, clefsOf(chart)(note.track, note.tick))).length <= GAP_LEDGER;
  return single && !covered && near && !note.tieNext && !tiedOn && inKey(chart, note) && ![...(chart.graces ?? []), ...(chart.ornaments ?? [])].some(at);
}

/** Whether one note can fall off by itself: plain, long enough to be heard, in no tuplet, and no sharp or flat of its bar read from it. */
function canFall(chart: Chart, at: Line[number]): boolean {
  const { note } = at;
  const inTuplet = (chart.tuplets ?? []).some((t) => t.track === note.track && note.tick >= t.startTick && note.tick <= t.endTick);
  const otherSign = chart.notes.some((o) => o.bar === note.bar && o.track === note.track && o.spelling.step === note.spelling.step && o.spelling.alter !== note.spelling.alter);
  return plain(chart, at) && !tooShort(chart, note) && !inTuplet && !otherSign;
}

/** Whether a whole bar can fall off: a few plain notes on more than one key, slow enough to follow, none tied over its bar lines. */
function wholeFalls(chart: Chart, line: Line, place: Bars): boolean {
  const its = line.filter(({ note }) => inBars(note, place));
  const track = its[0]?.note.track;
  // every note of the hand's staff there is one of the line, so nothing is left standing in the empty bar
  const all = chart.notes.filter((n) => n.track === track && inBars(n, place));
  return its.length >= BAR_NOTES.least && its.length <= BAR_NOTES.most && all.length === its.length && new Set(its.map((l) => l.note.midi)).size >= BAR_NOTES.keys
    && its.every((l) => plain(chart, l) && lengthMs(chart, l.note) >= BAR_NOTES.shortestMs);
}

const lengthMs = (chart: Chart, { tick, dur }: ChartNote) => tickToMs(chart.tempoMap, tick + dur, chart.ppq) - tickToMs(chart.tempoMap, tick, chart.ppq);

/** Whether the same bar stands elsewhere among the four, to be copied and not heard. */
function stoodElsewhere(line: Line, place: Bars, places: readonly Bars[]): boolean {
  const content = (p: Bars) => {
    const its = line.map((l) => l.note).filter((n) => inBars(n, p));
    return its.map((n) => `${n.tick - its[0]!.tick}:${n.midi}`).join();
  };
  return places.some((p) => p !== place && content(p) === content(place));
}

/**
 * The pairs of notes of the key that can lie beside a missing one: each as far from it as the step asks, and from each other,
 * near what the hand plays in the piece, never the same letter in another octave (the seven letters `most` keeps out), nor one its
 * bar writes with another sign or name.
 */
function othersFor(chart: Chart, note: ChartNote, away: NonNullable<(typeof AWAY)[GapStep]>): [Spelling, Spelling][] {
  const { fifths } = keyAt(chart.keyMap, note.tick);
  const own = diatonicIndex(note.spelling);
  const played = chart.notes.filter((n) => n.track === note.track).map((n) => diatonicIndex(n.spelling));
  const low = Math.min(...played) - FALLEN_REACH, high = Math.max(...played) + FALLEN_REACH;
  const clef = clefsOf(chart)(note.track, note.tick);
  const open: number[] = [];
  for (let i = Math.max(low, own - away.most); i <= Math.min(high, own + away.most); i++) {
    const spelling = keyNote(fifths, i), midi = spellingToMidi(spelling);
    const clash = chart.notes.some((n) => n.bar === note.bar && n.track === note.track && (diatonicIndex(n.spelling) === i) !== (n.midi === midi));
    const readable = !clash && ledgerLinePositions(staffPosition(spelling, clef)).length <= FALLEN_LEDGER;
    if (Math.abs(i - own) >= away.least && readable && midi >= KEYBOARD.low && midi <= KEYBOARD.high) open.push(i);
  }
  return open.flatMap((a, i) => open.slice(i + 1).filter((b) => b - a >= away.apart).map((b): [Spelling, Spelling] => [keyNote(fifths, a), keyNote(fifths, b)]));
}

const markOf = (gap: Gap) => gap.missing.map(noteMark).join('+');

/** The four bars of `chart` that have a gap for `step`. */
export function gapBars(chart: Chart, step: GapStep): Bars[] {
  return [...new Map(gapsOf(chart)[step].map(({ bars }) => [bars.from, bars])).values()];
}

/** What a gap asks: its keys in order. */
const answerOf = (gap: Gap) => gap.missing.map((n) => n.midi).join('+');

/**
 * The steps `chart` can serve, in order: each of the missing notes with at least `mendChoices` different answers, so none is learned by heart; each of the mixed-up bars
 * with a phrase to mix, which can lie in many orders; each of the wrong signature with enough pages (`servesSign`).
 */
export function mendSteps(chart: Chart): MendStep[] {
  const gaps = gapsOf(chart);
  return MEND_STEPS.filter((step) => isMix(step) ? mixCount(chart, step) > 0 : isSign(step) ? servesSign(chart, step) : new Set(gaps[step].map(answerOf)).size >= SIDE_QUEST_RULES.mendChoices);
}

/** Whether the Mend quest appears on `chart`: it serves two steps or more. */
export function mendQuestFits(chart: Chart): boolean {
  return mendSteps(chart).length >= LEAST_STEPS;
}

/** Whether the notes and the empty places are lit as they sound in `step`: the first `mendLitSteps` of the piece's steps with missing notes. */
export function mendLit(steps: readonly MendStep[], step: GapStep): boolean {
  return steps.filter(isGap).indexOf(step) < SIDE_QUEST_RULES.mendLitSteps;
}

/**
 * A round of `step` on `chart`, the same for the same seed; never the gap of the round before (`last`) while there is another.
 * Whether the missing note is the lowest, the middle or the highest of the three fallen ones is drawn first, evenly, and they
 * lie in any order, so neither tells which it is. `within`: only these four bars. Null when the piece serves no gap of the step.
 */
export function mendRound(chart: Chart, step: GapStep, seed: string, { last, within }: { readonly last?: string | undefined; readonly within?: readonly Bars[] } = {}): MendRound | null {
  const all = gapsOf(chart)[step].filter(({ bars }) => !within || within.some((b) => b.from === bars.from && b.to === bars.to));
  const others = all.filter((g) => markOf(g) !== last);
  const open = others.length > 0 ? others : all;
  if (open.length === 0) return null;
  const random = new Random(`mend-round#${chart.id}#${step}#${seed}`);
  const mark = random.pick([...new Set(open.map(markOf))]);
  const gap = random.pick(open.filter((g) => markOf(g) === mark));
  const { bars, places, missing } = gap, { from } = bars;
  const startTick = chart.bars[from]!.startTick;
  const written = melodyAlone(chart, bars);
  const at = new Set(missing.map(noteMark));
  const index = written.notes.flatMap((n, i) => (at.has(noteMark({ ...n, tick: n.tick + startTick })) ? [i] : [])).sort((a, b) => written.notes[a]!.tick - written.notes[b]!.tick);
  const asked = places.filter((p) => missing.some((n) => inBars(n, p)));
  return {
    step, bars, written, missing: index, fallen: fallenOf(gap, random),
    play: { from: asked[0]!.from - from, to: asked.at(-1)!.to - from }, gap: mark,
  };
}

/** The three fallen notes in the order they lie, or none. */
function fallenOf({ missing, others }: Gap, random: Random): Spelling[] {
  if (others.length === 0) return [];
  const own = missing[0]!.spelling, rank = (pair: readonly Spelling[]) => pair.filter((s) => diatonicIndex(s) < diatonicIndex(own)).length;
  const at = random.pick([...new Set(others.map(rank))].sort((a, b) => a - b));
  return random.shuffle([own, ...random.pick(others.filter((pair) => rank(pair) === at))]);
}

/** One fallen note as a chart of one bar, for a small staff of its own: the piece's clef and signature, the missing note's length. */
export function fallenChart({ written, missing }: Pick<MendRound, 'written' | 'missing'>, spelling: Spelling): Chart {
  const note = written.notes[missing[0]!]!, meter = written.meterMap[0]!;
  const end = Math.max(note.dur, written.bars.at(-1)!.endTick - written.bars.at(-1)!.startTick);
  const midi = spellingToMidi(spelling);
  return {
    ...withoutBarSigns(written), tempoMap: [written.tempoMap[0]!], meterMap: [{ ...meter, tick: 0 }], keyMap: [{ ...keyAt(written.keyMap, note.tick), tick: 0 }],
    notes: [{ tick: 0, dur: note.dur, midi, spelling, track: note.track, voice: 1, bar: 0 }], rests: [],
    bars: [{ index: 0, startTick: 0, endTick: end }], phrases: [{ name: 'fallen', startBar: 0, endBar: 0 }],
    repeats: undefined, roadMap: undefined, slurs: undefined, tuplets: undefined, graces: undefined, ornaments: undefined, directions: undefined,
    tracks: written.tracks.map((t) => ({ ...t, clef: clefsOf(written)(t.id, note.tick) })), clefChanges: undefined, range: { low: midi, high: midi },
  };
}

/** The Mend quest as the map shows it (rules 1 and 6): won once kept in the learning progress, and its steps cleared of the piece's. */
export function mendQuestStatus(chart: Chart, kept: LearnProgress): QuestStatus {
  const steps = mendSteps(chart), { cleared } = kept.mend ?? START_MEND;
  const done = steps.filter((s) => cleared.includes(s)).length;
  return { won: kept.quests?.mend !== undefined || (steps.length >= LEAST_STEPS && done === steps.length), numbers: [{ kind: 'count', done, of: steps.length }] };
}
