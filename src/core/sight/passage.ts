/**
 * Composing a First sight passage (ft_1_49 rules 1, 2 and 6): new music on the spot from a seed, a frame (the row of the
 * level table, bars, tempo) and a focus. The passage is written as ABC and run through the same compile and lint as a
 * piece of the book; a candidate with an error, a warning (but a missing cadence where the hand has no tonic among its
 * notes), or a run of eight notes of a hand-written piece is replaced by the next from the same seed, so the same seed,
 * frame and focus always give the same passage. A passage is an exercise: never saved as a piece, never approved. Pure.
 */
import type { Chart, LevelDefinition } from '../chart';
import { checkPiece } from '../piece/check';
import type { StyleList } from '../properties/styles';
import { Random } from '../random';
import { writeAbc } from '../generate/abcWriter';
import { positionFingers } from '../generate/fingers';
import { builders } from '../generate/generators';
import { handsInTurnThenTogether, readingLine } from '../generate/lines';
import { BadRequest, Rejected, generatorMeters, type Draft, type Hand, type Meter, type Setup } from '../generate/model';
import { melodiesOf, sharesWindow } from '../generate/similarity';
import { beatsPerBar, rhythmCells, type RhythmCell } from '../generate/theory';
import type { Frame } from './staircase';

/** What a student learns from a piece, for passages like it (the default focus while the piece is learned, d335). */
export interface PieceTraits {
  id: string;
  level: number;
  fifths: number;
  meter: Meter;
  /** The hands the piece plays, and each hand's lowest and highest note. */
  hands: { hand: Hand; low: number; high: number }[];
  /** The rhythm cells the piece's bars are made of (ids of `rhythmCells`). */
  cells: string[];
}

/** The focus of a passage (ft_1_49 rule 6). */
export type SightFocus =
  | { kind: 'any' }
  | { kind: 'piece'; piece: PieceTraits }
  | { kind: 'intervals'; widest: number }
  | { kind: 'rhythm' }
  | { kind: 'key'; fifths: number; chromatic: boolean }
  | { kind: 'staves' };

export interface PassageRequest {
  seed: string;
  frame: Frame;
  focus: SightFocus;
}

export interface PassageContext {
  levels: readonly LevelDefinition[];
  styles: StyleList;
  /** Run keys of the hand-written pieces (`referenceWindows`): a passage never repeats eight of their notes. */
  avoid?: ReadonlySet<string>;
  /** Candidates to try before giving up. Default 120. */
  maxAttempts?: number;
}

export interface Passage {
  seed: string;
  /** The level of the table the passage was written for (`passageLevel`). */
  level: number;
  abc: string;
  /** The meta file it was checked with (a draft exercise). */
  meta: string;
  chart: Chart;
}

/** No candidate passed in the attempts allowed. */
export class PassageError extends Error {
  override name = 'PassageError';
}

/** A short name of the focus for the log: `any`, `intervals-4`, `key-2s-chromatic`, `piece-<id>`. */
export function focusId(focus: SightFocus): string {
  switch (focus.kind) {
    case 'intervals': return `intervals-${focus.widest}`;
    case 'key': return `key-${Math.abs(focus.fifths)}${focus.fifths < 0 ? 'b' : 's'}${focus.chromatic ? '-chromatic' : ''}`;
    case 'piece': return `piece-${focus.piece.id}`;
    default: return focus.kind;
  }
}

/**
 * The level a passage is written for: the frame's, unless the focus needs more (both hands from the first level that has
 * them; a widest interval from the first level that allows it); a piece's own level for passages like it. Nothing is
 * locked (d305): the focus takes the passage where it can be written.
 */
export function passageLevel(focus: SightFocus, frameLevel: number, levels: readonly LevelDefinition[]): number {
  const from = (fits: (l: LevelDefinition) => boolean) => {
    const sorted = [...levels].sort((a, b) => a.level - b.level);
    return (sorted.find((l) => l.level >= frameLevel && fits(l)) ?? sorted.at(-1)!).level;
  };
  if (focus.kind === 'piece') return focus.piece.level;
  if (focus.kind === 'staves') return from((l) => l.hands.includes('RH') && l.hands.includes('LH'));
  if (focus.kind === 'intervals') return from((l) => l.maxLeapSteps >= focus.widest);
  return frameLevel;
}

/** The cells a bar is made of, read greedily from its first beat; null when a run matches no cell. */
function barCells(lengths: readonly { beats: number; rest: boolean }[], cells: readonly RhythmCell[]): string[] | null {
  const ids: string[] = [];
  const longestFirst = [...cells].sort((a, b) => b.rhythm.length - a.rhythm.length);
  let i = 0;
  while (i < lengths.length) {
    const cell = longestFirst.find((c) => c.rhythm.every((r, j) => lengths[i + j]?.beats === r.beats && lengths[i + j]?.rest === r.rest));
    if (!cell) return null;
    ids.push(cell.id);
    i += cell.rhythm.length;
  }
  return ids;
}

/** What a passage like this piece takes from it: its key, first meter, hands and their range, level and rhythm cells. */
export function pieceTraits(chart: Chart, levels: readonly LevelDefinition[]): PieceTraits {
  const meterEntry = chart.meterMap[0]!;
  const meter = { num: meterEntry.num, den: meterEntry.den };
  const play = chart.tracks.filter((t) => t.role === 'play');
  const hands = (['RH', 'LH'] as const).flatMap((hand) => {
    const ids = new Set(play.filter((t) => t.hand === hand).map((t) => t.id));
    const midis = chart.notes.filter((n) => ids.has(n.track)).map((n) => n.midi);
    return midis.length === 0 ? [] : [{ hand, low: Math.min(...midis), high: Math.max(...midis) }];
  });
  // the cells of the piece's own level row (the last row for a level the table lacks)
  const level = levels.find((l) => l.level === chart.level) ?? [...levels].sort((a, b) => a.level - b.level).at(-1)!;
  const all = rhythmCells(level, beatsPerBar(meter));
  const cells = new Set<string>();
  const firstTrack = play[0]?.id;
  for (const bar of chart.bars) {
    const notes = chart.notes.filter((n) => n.track === firstTrack && n.tick >= bar.startTick && n.tick < bar.endTick && n.voice <= 1);
    const rests = chart.rests.filter((r) => r.track === firstTrack && r.tick >= bar.startTick && r.tick < bar.endTick);
    const onsets = new Map<number, { beats: number; rest: boolean }>();
    for (const n of notes) onsets.set(n.tick, { beats: n.dur / chart.ppq, rest: false });
    for (const r of rests) if (!onsets.has(r.tick)) onsets.set(r.tick, { beats: r.dur / chart.ppq, rest: true });
    const lengths = [...onsets.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
    for (const id of barCells(lengths, all) ?? []) cells.add(id);
  }
  return { id: chart.id, level: chart.level, fifths: chart.keyMap[0]!.fifths, meter, hands, cells: [...cells] };
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';

/** The meta file the compiler and linter read: a draft exercise, made by the First sight generator. */
function metaOf(id: string, level: number, draft: Draft, seed: string): string {
  return JSON.stringify({
    id, title: 'First Sight', level, status: 'draft',
    hands: (['RH', 'LH'] as const).filter((h) => draft.voices.some((v) => v.hand === h)),
    phrases: draft.phrases, styles: ['exercise'], tags: draft.tags,
    source: `generated by the Pianor First sight generator (seed ${seed}); original`, license: 'CC0-1.0',
    generator: { kind: 'first-sight', seed },
  });
}

/** Two or three cells to build a rhythm passage from, at least one of them sounding. */
function pickCells(random: Random, cells: readonly RhythmCell[]): RhythmCell[] {
  const sounding = cells.filter((c) => c.rhythm.some((r) => !r.rest));
  if (sounding.length === 0) throw new BadRequest('no rhythm cell has a note');
  const first = random.pick(sounding);
  const others = random.shuffle(cells.filter((c) => c !== first)).slice(0, random.int(1, 2));
  return [first, ...others];
}

/** One candidate draft for the focus. */
function draftFor(focus: SightFocus, setup: Setup, random: Random): Draft {
  const beats = beatsPerBar(setup.meter);
  switch (focus.kind) {
    case 'any':
      return (setup.bars === 4 || setup.bars === 8) && random.chance(0.5) ? builders.phrase(setup, random, {}) : readingLine(setup, random, {});
    case 'intervals':
      return readingLine(setup, random, { widest: Math.min(focus.widest, setup.level.maxLeapSteps) });
    case 'rhythm':
      return readingLine(setup, random, { cells: pickCells(random, rhythmCells(setup.level, beats)) });
    case 'key':
      return readingLine(setup, random, { chromatic: focus.chromatic });
    case 'staves':
      return handsInTurnThenTogether(setup, random);
    case 'piece': {
      const known = rhythmCells(setup.level, beats).filter((c) => focus.piece.cells.includes(c.id));
      const cells = known.some((c) => c.rhythm.some((r) => !r.rest)) ? pickCells(random, known) : undefined;
      return readingLine(setup, random, cells ? { cells } : {});
    }
  }
}

/** The level row a candidate is written to: the passage's, with the range of the piece's hand when the focus is a piece. */
function rowFor(focus: SightFocus, level: LevelDefinition, hand: Hand): LevelDefinition {
  if (focus.kind !== 'piece') return level;
  const span = focus.piece.hands.find((h) => h.hand === hand);
  if (!span) return level;
  const low = Math.max(level.range.low, span.low);
  const high = Math.min(level.range.high, span.high);
  return high - low >= 4 ? { ...level, range: { low, high } } : level;
}

/** Compose the passage (see the module comment). Throws `PassageError` when no candidate passes. */
export function composePassage(request: PassageRequest, context: PassageContext): Passage {
  const { seed, frame, focus } = request;
  const levelNo = passageLevel(focus, frame.level, context.levels);
  const level = context.levels.find((l) => l.level === levelNo);
  if (!level) throw new BadRequest(`level ${levelNo} is not in the level table`);
  const id = `first-sight-${slug(seed)}`;
  const fifths = focus.kind === 'key' ? focus.fifths : focus.kind === 'piece' ? focus.piece.fifths : 0;
  const meters = generatorMeters(level);
  const pieceMeter = focus.kind === 'piece' && meters.some((m) => m.num === focus.piece.meter.num && m.den === focus.piece.meter.den) ? focus.piece.meter : null;
  const reasons = new Map<string, number>();
  const note = (reason: string) => reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  const maxAttempts = context.maxAttempts ?? 120;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const random = Random.derive(seed, 'first-sight', focusId(focus), frame.level, frame.bars, frame.bpm, attempt);
    const pieceHands = focus.kind === 'piece' ? focus.piece.hands.map((h) => h.hand).filter((h) => level.hands.includes(h)) : [];
    const hand = random.pick(pieceHands.length > 0 ? pieceHands : (level.hands as Hand[]));
    const meter = pieceMeter ?? { ...random.pick(meters) };
    const setup: Setup = { level: rowFor(focus, level, hand), hand, meter: { num: meter.num, den: meter.den }, bars: frame.bars, barsGiven: true, fifths };
    let draft: Draft;
    try {
      draft = draftFor(focus, setup, random);
    } catch (e) {
      if (e instanceof Rejected) {
        note(e.message);
        continue;
      }
      throw e;
    }
    draft.bpm = frame.bpm;
    const abc = writeAbc(draft, positionFingers(draft, level));
    const meta = metaOf(id, levelNo, draft, seed);
    const check = checkPiece({ folder: null, abc, meta, levels: context.levels, styles: context.styles });
    const problem = check.diagnostics.find((d) => d.severity === 'error' || d.rule !== 'no-cadence');
    if (problem || !check.compiled.chart) {
      note(problem?.message.replace(/^bar \d+, beat [\d.]+: /, '') ?? 'did not compile');
      continue;
    }
    if (context.avoid && melodiesOf(check.compiled.chart).some((m) => sharesWindow(m, context.avoid!))) {
      note('copies eight notes of a known piece');
      continue;
    }
    return { seed, level: levelNo, abc, meta, chart: check.compiled.chart };
  }
  const summary = [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r, n]) => `${n}x ${r}`).join('; ');
  throw new PassageError(`no passage in ${maxAttempts} attempts (${summary})`);
}
