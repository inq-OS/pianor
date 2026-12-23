/**
 * Hidden controls on the by-ear board (core_21 rule 32, outside review point 6): three phrases found in the old books,
 * which should sound fine, and three made pairs broken on purpose (a cadence that does not close, a wide leap out and
 * back, a rhythm shifted off the beat), which should be refused. They sit among the made pairs under the same kind of
 * name, written the same way, ordered by level as the made pairs are; only the board's key, kept away from the page, says
 * which they are. A board counts only when every control is marked right, and the reviewer's hit rate is kept.
 */
import { z } from 'zod';
import type { Chart, ChartNote, Spelling } from '../../src/core/chart/index.ts';
import { diatonicIndex, spellingToMidi, STEPS } from '../../src/core/chart/pitch.ts';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { Random } from '../../src/core/random.ts';
import { dullProblem, MADE_BPM, standsStill, tuneProblems } from '../../src/core/templates/index.ts';

export const CONTROL_KINDS = ['found', 'cadence', 'leap', 'meter'] as const;
export type ControlKind = (typeof CONTROL_KINDS)[number];
/** What a control should be marked: a found phrase is not refused, a broken one is. */
export const CONTROL_EXPECTS: Readonly<Record<ControlKind, 'fine' | 'refuse'>> = { found: 'fine', cadence: 'refuse', leap: 'refuse', meter: 'refuse' };
/** `AX-3 provisional:` three found and three broken controls a board (TODO(R2) in core_21). */
export const FOUND_CONTROLS = 3;
export const BROKEN_KINDS: readonly ControlKind[] = ['cadence', 'leap', 'meter'];
/** The controls a board holds; one with fewer does not count. */
export const CONTROLS_A_BOARD = FOUND_CONTROLS + BROKEN_KINDS.length;
/** `AX-3 provisional:` the broken leap goes this many letters up (a tenth), or down where that leaves the keyboard's top. */
export const LEAP_STEPS = 9;
const LEAP_TOP = 84;
/** The ladders whose levels are wide leaps (the reviewer is told never to flag them there): a leap control is not drawn from them. */
export const LEAP_EXCUSED: readonly string[] = ['intervals'];

/** One tune on the board before it is written: its chart, the hand that plays the tune, the level it shows, where it came from. */
export interface BoardEntry {
  chart: Chart;
  hand: 'RH' | 'LH';
  ladder: string;
  level: number;
  adds: string;
  from: string;
  control: ControlKind | null;
}

const ORDER = 'FCGDAEB';
/** The alteration a step has in the key signature of `fifths`. */
function keyAlter(step: Spelling['step'], fifths: number): number {
  const at = ORDER.indexOf(step);
  if (fifths > 0) return at < fifths ? 1 : 0;
  if (fifths < 0) return at >= 7 + fifths ? -1 : 0;
  return 0;
}

/** A note moved `steps` letters up (down where negative), spelled as the key signature has it. */
export function moveInKey(note: ChartNote, steps: number, fifths: number): ChartNote {
  const index = diatonicIndex(note.spelling) + steps;
  const step = STEPS[((index % 7) + 7) % 7]!;
  const spelling: Spelling = { step, octave: Math.floor(index / 7), alter: keyAlter(step, fifths) };
  return { ...note, spelling, midi: spellingToMidi(spelling) };
}

const isTrack = (chart: Chart, hand: 'RH' | 'LH') => new Set(chart.tracks.filter((t) => t.role === 'play' && t.hand === hand).map((t) => t.id));
const fifthsOf = (chart: Chart) => chart.keyMap[0]?.fifths ?? 0;
const barOf = (chart: Chart, tick: number) => Math.max(0, chart.bars.filter((b) => b.startTick <= tick).length - 1);

/** The chart's notes with the tune's notes (sorted by time) replaced. */
function withTune(chart: Chart, hand: 'RH' | 'LH', change: (tune: ChartNote[]) => ChartNote[] | null): Chart | null {
  const ids = isTrack(chart, hand);
  const tune = chart.notes.filter((n) => ids.has(n.track)).sort((a, b) => a.tick - b.tick);
  if (tune.length < 3 || new Set(tune.map((n) => n.tick)).size !== tune.length) return null;
  const changed = change(tune);
  if (!changed) return null;
  const notes = [...chart.notes.filter((n) => !ids.has(n.track)), ...changed.map((n) => ({ ...n, bar: barOf(chart, n.tick) }))].sort((a, b) => a.tick - b.tick || b.midi - a.midi);
  const midis = notes.map((n) => n.midi);
  return { ...chart, notes, range: { low: Math.min(...midis), high: Math.max(...midis) } };
}

/** A cadence that does not close: the tune's last note a letter up, off the home note. */
export function breakCadence(chart: Chart, hand: 'RH' | 'LH'): Chart | null {
  return withTune(chart, hand, (tune) => tune.map((n, i) => (i === tune.length - 1 ? moveInKey(n, 1, fifthsOf(chart)) : n)));
}

/** A wide leap out and back: one note in the middle of the tune a tenth away. */
export function breakLeap(chart: Chart, hand: 'RH' | 'LH', random: Random): Chart | null {
  return withTune(chart, hand, (tune) => {
    const at = random.int(Math.floor(tune.length / 3), Math.max(Math.floor(tune.length / 3), Math.floor((2 * tune.length) / 3) - 1));
    const up = moveInKey(tune[at]!, LEAP_STEPS, fifthsOf(chart));
    const moved = up.midi <= LEAP_TOP ? up : moveInKey(tune[at]!, -LEAP_STEPS, fifthsOf(chart));
    return tune.map((n, i) => (i === at ? { ...moved, tieNext: undefined } : i === at - 1 ? { ...n, tieNext: undefined } : n));
  });
}

/** A rhythm that ignores the meter: every note after the first half a beat late, the first held over, the last cut short. */
export function breakMeter(chart: Chart, hand: 'RH' | 'LH'): Chart | null {
  const shift = chart.ppq / 2;
  const moved = withTune(chart, hand, (tune) => {
    if (tune[tune.length - 1]!.dur <= shift || tune.some((n) => n.tieNext)) return null;
    const late = tune.map((n, i) => (i === 0 ? { ...n, dur: n.dur + shift } : i === tune.length - 1 ? { ...n, tick: n.tick + shift, dur: n.dur - shift } : { ...n, tick: n.tick + shift }));
    return late.flatMap((n) => tiedAtBars(chart, n));
  });
  return withRests(chart, hand, shift, moved);
}

/** A note cut at each bar line it crosses, the pieces tied, as it is written. */
function tiedAtBars(chart: Chart, note: ChartNote): ChartNote[] {
  const end = note.tick + note.dur;
  const line = chart.bars.find((b) => b.startTick > note.tick && b.startTick < end)?.startTick;
  if (line === undefined) return [note];
  return [{ ...note, dur: line - note.tick, tieNext: true }, ...tiedAtBars(chart, { ...note, tick: line, dur: end - line })];
}

/** The tune's rests after its first note moved with it; a rest at the very end cut short. */
function withRests(chart: Chart, hand: 'RH' | 'LH', shift: number, moved: Chart | null): Chart | null {
  if (!moved) return null;
  const ids = isTrack(chart, hand);
  const first = Math.min(...chart.notes.filter((n) => ids.has(n.track)).map((n) => n.tick));
  const end = chart.bars[chart.bars.length - 1]!.endTick;
  const rests = chart.rests.flatMap((r) => {
    if (!ids.has(r.track) || r.tick < first) return [r];
    const tick = r.tick + shift;
    const dur = Math.min(r.dur, end - tick);
    return dur > 0 ? [{ ...r, tick, dur, bar: barOf(chart, tick) }] : [];
  });
  return { ...moved, rests };
}

/** A made pair broken by one of the three kinds. */
export function breakTune(kind: ControlKind, chart: Chart, hand: 'RH' | 'LH', random: Random): Chart | null {
  if (kind === 'cadence') return breakCadence(chart, hand);
  if (kind === 'leap') return breakLeap(chart, hand, random);
  if (kind === 'meter') return breakMeter(chart, hand);
  return chart;
}

/** A chart as plain as a made pair: no fingers, marks, slurs, graces or ornaments, at a made pair's tempo, under a name that says nothing. */
export function plainChart(chart: Chart): Chart {
  const notes = chart.notes.map((n) => {
    const plain = { ...n };
    delete plain.finger;
    delete plain.dynamic;
    delete plain.articulations;
    delete plain.text;
    return plain;
  });
  const plain = { ...chart, id: 'pair', title: 'pair', tempoMap: [{ tick: 0, bpm: MADE_BPM }], notes };
  delete plain.slurs;
  delete plain.graces;
  delete plain.ornaments;
  return plain;
}

/** The ABC of a board tune, written the same way for every tune, its header lines that name it dropped. */
export function boardAbc(chart: Chart): string | null {
  const written = chartToAbc(plainChart(chart));
  return written.ok ? written.abc.replace(/^[TX]:.*\n/gm, '') : null;
}

/** The made pairs and the controls in one list, by ladder (in `ladders`' order) and level; ties drawn by the seed. */
export function mixControls(made: readonly BoardEntry[], controls: readonly BoardEntry[], ladders: readonly string[], seed: string): BoardEntry[] {
  const random = new Random(`${seed}#mix`);
  const tie = new Map([...made, ...controls].map((e) => [e, random.next()]));
  return [...made, ...controls].sort((a, b) => ladders.indexOf(a.ladder) - ladders.indexOf(b.ladder) || a.level - b.level || tie.get(a)! - tie.get(b)!);
}

/** The board's key: which named tune came from where and what it should be marked. Kept away from the page. */
export const BOARD_KEY_SCHEMA_VERSION = 1;
const boardKeySchema = z.object({
  schemaVersion: z.literal(BOARD_KEY_SCHEMA_VERSION),
  board: z.string(),
  pairs: z.array(z.object({ id: z.string(), from: z.string(), control: z.enum(CONTROL_KINDS).nullable() })),
});
export type BoardKey = z.infer<typeof boardKeySchema>;

export function parseBoardKey(raw: unknown): BoardKey {
  return boardKeySchema.parse(raw);
}

/** The id a board tune is shown under: its place on the board. */
export const boardId = (index: number) => `p${String(index + 1).padStart(2, '0')}`;

export function boardKey(board: string, entries: readonly BoardEntry[]): BoardKey {
  return { schemaVersion: BOARD_KEY_SCHEMA_VERSION, board, pairs: entries.map((e, i) => ({ id: boardId(i), from: e.from, control: e.control })) };
}

export type Mark = 'fine' | 'weak' | 'refuse';

/**
 * The marks in a reviewer's reply (a line naming a tune's id and FINE, WEAK or REFUSE) or in the board page's copied picks
 * (`{"picks":[{"id","pick"}]}`, sounds fine or refuse).
 */
export function parseMarks(text: string): Map<string, Mark> {
  const marks = new Map<string, Mark>();
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    const read = z.object({ picks: z.array(z.object({ id: z.string(), pick: z.string() })) }).parse(JSON.parse(trimmed));
    for (const p of read.picks) if (p.pick === 'fine' || p.pick === 'refuse') marks.set(p.id, p.pick);
    return marks;
  }
  for (const line of text.split('\n')) {
    const m = /\b(p\d{2})\b\W+(?:\S+\W+){0,3}?(FINE|WEAK|REFUSE)\b/i.exec(line);
    if (m && !marks.has(m[1]!.toLowerCase())) marks.set(m[1]!.toLowerCase(), m[2]!.toLowerCase() as Mark);
  }
  return marks;
}

export interface BoardTally {
  board: string;
  /** Controls marked as they should be, of all. */
  right: number;
  controls: number;
  /** Whether the board counts: every control marked right. */
  counts: boolean;
  wrong: { id: string; control: ControlKind; mark: Mark | 'unmarked' }[];
  /** The made pairs' marks. */
  fine: number;
  weak: number;
  refused: number;
  unmarked: number;
}

/** A found control is right when not refused (a book exercise may be dull), a broken one only when refused. */
export function tallyBoard(key: BoardKey, marks: ReadonlyMap<string, Mark>): BoardTally {
  const tally: BoardTally = { board: key.board, right: 0, controls: 0, counts: false, wrong: [], fine: 0, weak: 0, refused: 0, unmarked: 0 };
  for (const p of key.pairs) {
    const mark = marks.get(p.id);
    if (p.control === null) {
      if (mark === 'fine') tally.fine++;
      else if (mark === 'weak') tally.weak++;
      else if (mark === 'refuse') tally.refused++;
      else tally.unmarked++;
      continue;
    }
    tally.controls++;
    const right = CONTROL_EXPECTS[p.control] === 'fine' ? mark === 'fine' || mark === 'weak' : mark === 'refuse';
    if (right) tally.right++;
    else tally.wrong.push({ id: p.id, control: p.control, mark: mark ?? 'unmarked' });
  }
  // a board with fewer controls than it should hold (a tune that could not be broken) does not count
  tally.counts = tally.controls === CONTROLS_A_BOARD && tally.right === tally.controls;
  return tally;
}

/** Every board's controls, by reviewer, so the hit rate is kept across boards (`content/bank/board-controls.json`). */
export const BOARD_RECORD_SCHEMA_VERSION = 1;
const boardRecordSchema = z.object({
  schemaVersion: z.literal(BOARD_RECORD_SCHEMA_VERSION),
  boards: z.array(
    z.object({
      board: z.string(),
      reviewer: z.string(),
      right: z.int().nonnegative(),
      controls: z.int().nonnegative(),
      counts: z.boolean(),
      fine: z.int().nonnegative(),
      weak: z.int().nonnegative(),
      refused: z.int().nonnegative(),
    }),
  ),
});
export type BoardRecord = z.infer<typeof boardRecordSchema>;

export function parseBoardRecord(raw: unknown): BoardRecord {
  return boardRecordSchema.parse(raw);
}

/** The record with one board's tally added (a board marked again by the same reviewer replaces its line). */
export function recordTally(record: BoardRecord, tally: BoardTally, reviewer: string): BoardRecord {
  const line = { board: tally.board, reviewer, right: tally.right, controls: tally.controls, counts: tally.counts, fine: tally.fine, weak: tally.weak, refused: tally.refused };
  return { ...record, boards: [...record.boards.filter((b) => !(b.board === tally.board && b.reviewer === reviewer)), line] };
}

/** A reviewer's hit rate over every board it marked: controls right of all. */
export function hitRate(record: BoardRecord, reviewer: string): { right: number; controls: number; boards: number; counted: number } {
  const lines = record.boards.filter((b) => b.reviewer === reviewer);
  return {
    right: lines.reduce((s, b) => s + b.right, 0),
    controls: lines.reduce((s, b) => s + b.controls, 0),
    boards: lines.length,
    counted: lines.filter((b) => b.counts).length,
  };
}

/** The chart with only `hand`'s play track and its notes and rests. */
export function oneHand(chart: Chart, hand: 'RH' | 'LH'): Chart {
  const ids = isTrack(chart, hand);
  return { ...chart, tracks: chart.tracks.filter((t) => ids.has(t.id)), notes: chart.notes.filter((n) => ids.has(n.track)), rests: chart.rests.filter((r) => ids.has(r.track)) };
}

/** `AX-3 provisional:` what a found phrase must be to pass for a made pair: its length, meter and key are ones the generator makes. */
export const CONTROL_BARS: readonly number[] = [4, 8];
export const CONTROL_METERS: readonly string[] = ['2/4', '3/4', '4/4'];
export const CONTROL_FIFTHS = 2;
/** `AX-3 provisional:` at most this share of the phrase rests, as in a made pair's tune. */
export const CONTROL_REST_SHARE = 0.125;

/** `AX-3 provisional:` at most this many notes a bar on average: a tune, not a study in runs. */
export const CONTROL_NOTES_A_BAR = 8;
const TONICS: Readonly<Record<number, number>> = { [-2]: 10, [-1]: 5, 0: 0, 1: 7, 2: 2 };

/**
 * Whether a found tune passes what a made pair is held to (rules 10, 15, 19): it ends on the key's home note, its answer
 * is not its question again, it does not stand still or dwell on one or two notes, no note sounds four times in a row,
 * and it plays no more than `CONTROL_NOTES_A_BAR` notes a bar. So a found control is a tune a made pair could have been,
 * and the reviewer is asked to hear music, not to refuse a book's runs.
 */
export function tuneLike(chart: Chart): boolean {
  const notes = [...chart.notes].sort((a, b) => a.tick - b.tick);
  const key = chart.keyMap[0]!;
  const home = ((TONICS[key.fifths] ?? 0) + (key.mode === 'minor' ? 9 : 0)) % 12;
  const last = notes[notes.length - 1];
  if (!last || last.midi % 12 !== home) return false;
  const bars = chart.bars.map((_, b) => notes.filter((n) => n.bar === b && !notes.some((m) => m.tieNext && m.tick + m.dur === n.tick && m.midi === n.midi)).map((n) => n.midi));
  const half = bars.length / 2;
  if (bars.slice(0, half).join('|') === bars.slice(half).join('|')) return false;
  if (notes.length > CONTROL_NOTES_A_BAR * bars.length) return false;
  return !standsStill(bars.map((b) => b.length)) && dullProblem(bars, MAX_READABLE) === null && tuneProblems(bars.flat()) === null;
}
/** Every note counts as readable for a found tune: the books' range is not a level's. */
const MAX_READABLE = 99;

const rested = (chart: Chart) => {
  const length = chart.bars[chart.bars.length - 1]!.endTick - chart.bars[0]!.startTick;
  return chart.rests.reduce((s, r) => s + r.dur, 0) / Math.max(1, length);
};

/** Whether a found phrase's tune can stand among made pairs: one line, a made pair's length, meter and key, nothing a made pair never has. */
export function passesForMade(chart: Chart): boolean {
  const meter = chart.meterMap[0]!;
  const ticks = chart.notes.map((n) => n.tick);
  return (
    CONTROL_BARS.includes(chart.bars.length) &&
    chart.meterMap.length === 1 &&
    CONTROL_METERS.includes(`${meter.num}/${meter.den}`) &&
    chart.keyMap.length === 1 &&
    Math.abs(chart.keyMap[0]!.fifths) <= CONTROL_FIFTHS &&
    new Set(ticks).size === ticks.length &&
    ticks.length >= 6 &&
    !chart.tuplets?.length &&
    !chart.graces?.length &&
    !chart.ornaments?.length &&
    !chart.repeats?.length &&
    chart.swing !== true &&
    rested(chart) <= CONTROL_REST_SHARE &&
    tuneLike(chart) &&
    boardAbc(chart) !== null
  );
}

/** `count` found phrases from different numbers, drawn by the seed among those that pass for made pairs. */
export function foundControls(
  passages: readonly { piece: string; bars: [number, number]; chart: Chart; hand: 'RH' | 'LH' }[],
  label: (chart: Chart) => { ladder: string; level: number; adds: string } | null,
  seed: string,
  count = FOUND_CONTROLS,
): BoardEntry[] {
  const random = new Random(`${seed}#found`);
  const fitting = passages.map((p) => ({ ...p, chart: oneHand(p.chart, p.hand) })).filter((p) => passesForMade(p.chart));
  const picked: BoardEntry[] = [];
  const pieces = new Set<string>();
  while (picked.length < count && fitting.length > 0) {
    const p = fitting.splice(random.int(0, fitting.length - 1), 1)[0]!;
    const at = label(p.chart);
    if (pieces.has(p.piece) || !at) continue;
    pieces.add(p.piece);
    picked.push({ chart: p.chart, hand: p.hand, ...at, from: `${p.piece} bars ${p.bars[0] + 1}-${p.bars[1] + 1}`, control: 'found' });
  }
  return picked;
}

/** One made pair broken by each of `BROKEN_KINDS`, drawn by the seed from pairs that are not on the board. */
export function brokenControls(spare: readonly BoardEntry[], seed: string): BoardEntry[] {
  const random = new Random(`${seed}#broken`);
  const left = [...spare];
  return BROKEN_KINDS.flatMap((kind) => {
    const from = left.filter((e) => kind !== 'leap' || !LEAP_EXCUSED.includes(e.ladder));
    while (from.length > 0) {
      const e = from.splice(random.int(0, from.length - 1), 1)[0]!;
      left.splice(left.indexOf(e), 1);
      const broken = breakTune(kind, e.chart, e.hand, random);
      if (broken && boardAbc(broken) !== null) return [{ ...e, chart: broken, from: `${e.from} broken: ${kind}`, control: kind }];
    }
    return [];
  });
}
