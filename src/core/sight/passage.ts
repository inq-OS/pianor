/**
 * Composing a First sight passage (ft_1_49 rules 1, 2 and 6): new music on the spot from a seed, a frame (the row of the
 * level table, bars, tempo) and a focus. A passage is a question and its answer made by the phrase generator (core_21), so it
 * has the books' rhythms, cadences and motifs and passes every check of a made pair. The frame and the focus are said to
 * the generator in its own terms: the ladders trimmed to the notes the row reads (`sightLadders`), a level on each, one
 * thing asked, and for a piece or a rhythm passage the rhythm cells it may use. The same seed, frame and focus always give
 * the same passage. A passage is an exercise: never saved as a piece, never approved. Pure.
 */
import { PPQ, type Chart, type LevelDefinition } from '../chart';
import { spelledToMidi, type Ladder } from '../concepts';
import { profileOf } from '../difficulty';
import { MADE_LADDERS, barShapes, fitsLevels, poolFor, remake, statedDemand, type MadePair, type PoolContext, type StyleName } from '../templates';
import { Random } from '../random';
import { focusId } from './focus';
import type { Frame } from './staircase';

type Hand = 'RH' | 'LH';
type Span = { low: number; high: number };
const within = (span: Span, limit: Span): Span => ({ low: Math.max(span.low, limit.low), high: Math.min(span.high, limit.high) });

/** What a student learns from a piece, for passages like it (the default focus while the piece is learned, d335). */
export interface PieceTraits {
  id: string;
  level: number;
  fifths: number;
  meter: { num: number; den: number };
  /** The hands the piece plays, and each hand's lowest and highest note. */
  hands: ({ hand: Hand } & Span)[];
  /** The one staff all of it is written on, both hands too; none for a piece on two staves. */
  staff?: 'treble' | 'bass';
  /** The rhythm cells the piece's bars are made of (ids of the template repository's cells). */
  cells: string[];
  /** What the piece asks on each ladder (core_22): the levels its passages are made to. */
  demand: Record<string, number>;
}

/** The focus of a passage (ft_1_49 rule 6). */
export type SightFocus =
  | { kind: 'any' }
  | { kind: 'piece'; piece: PieceTraits }
  | { kind: 'intervals'; widest: number }
  | { kind: 'rhythm' }
  | { kind: 'key'; fifths: number; chromatic: boolean }
  | { kind: 'staves' }
  | { kind: 'style'; style: StyleName };

export interface PassageRequest {
  seed: string;
  frame: Pick<Frame, 'level' | 'bars' | 'bpm'>;
  focus: SightFocus;
}

export interface Passage {
  seed: string;
  /** The level of the table the passage was written for (`passageLevel`). */
  level: number;
  abc: string;
  /** Its meta file (a draft exercise). */
  meta: string;
  chart: Chart;
  /** What it is made of (core_21 rule 11). */
  derivation: MadePair['derivation'];
}

/** No passage could be made in the tries allowed. */
export class PassageError extends Error {
  override name = 'PassageError';
}

/** Tries with everything the focus asks, then as many in each stage asking less of it (`wishOf`). Each draws one pair. */
const TRIES = 30;
/** The stages: all the focus asks, less of it, any music. */
const STAGES = 3;
/** Draws of the generator in one try. */
const DRAWS = 24;
/** Tunes drawn in one try of a passage with chromatic neighbours: about one in three has a neighbour to write so. */
const TUNES_FOR_NEIGHBOURS = 3;
/** `AX-3 provisional:` the first row of the level table whose passages read black keys in C (a key focus writes its own). */
export const BLACK_KEYS_FROM = 5;
/** `AX-3 provisional:` two ledger lines under the treble staff (A3) and over the bass staff (E4), below the last row. */
const LEDGERS = { treble: 57, bass: 64 };
/** `AX-3 provisional:` a passage of any music asks one of the top levels of a ladder, so it holds something of the row's newest. */
const TOP_LEVELS = 4;
/**
 * `AX-3 provisional:` the rhythm cells one passage draws from: for its bars inside the phrases and for the bars that close them.
 * A rhythm passage keeps to a few, so the student starts to know them at a glance (rule 6).
 */
const CELLS = { any: { inside: 6, closing: 3 }, rhythm: { inside: 2, closing: 2 } };
/** `AX-3 provisional:` the signatures a style's passage is written in: C and A minor, F and D minor, G and E minor. */
const STYLE_KEYS = [0, -1, 1] as const;
/** `AX-3 provisional:` the widest step a style's passage is asked to show, a sixth: its line goes by steps and through chords. */
const SWUNG_STEP = 5;
/** `AX-3 provisional:` where a style's passage is written on each staff: at most two ledger lines out. */
const STYLE_SPAN = { treble: { low: 57, high: 84 }, bass: { low: 36, high: 64 } } as const;
/** `AX-3 provisional:` the notes of the staff one passage's tune lies in: a ninth, or a third past its widest step. */
const PLACE = 9;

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
  // swing is heard in eighths, and a style's figures are chromatic
  if (focus.kind === 'style') return from((l) => l.level >= BLACK_KEYS_FROM && l.noteValues.includes('eighth'));
  return frameLevel;
}

const isMade = (l: Ladder) => (MADE_LADDERS as readonly string[]).includes(l.kind);

/** What a passage like this piece takes from it: its key, first meter, hands and their range, rhythm cells, and what it asks on each ladder. */
export function pieceTraits(chart: Chart, ladders: readonly Ladder[]): PieceTraits {
  const meter = chart.meterMap[0]!;
  const play = chart.tracks.filter((t) => t.role === 'play');
  const hands = (['RH', 'LH'] as const).flatMap((hand) => {
    const ids = new Set(play.filter((t) => t.hand === hand).map((t) => t.id));
    const midis = chart.notes.filter((n) => ids.has(n.track)).map((n) => n.midi);
    return midis.length === 0 ? [] : [{ hand, low: Math.min(...midis), high: Math.max(...midis) }];
  });
  const { demand } = profileOf(chart, ladders.filter(isMade));
  const clefs = new Set(play.filter((t) => chart.notes.some((n) => n.track === t.id)).map((t) => t.clef));
  const staff = clefs.size === 1 ? { staff: [...clefs][0]! } : {};
  return { id: chart.id, level: chart.level, ...staff, fifths: chart.keyMap[0]!.fifths, meter: { num: meter.num, den: meter.den }, hands, cells: [...new Set(barShapes(chart).map((s) => s.cell))], demand: { ...demand } };
}

const SHARPS = 'FCGDAEB';
/** A white note as a signature spells it: F4 in G major is F#4. */
function inSignature(note: string, fifths: number): string {
  const at = fifths > 0 ? SHARPS.indexOf(note[0]!) : 6 - SHARPS.indexOf(note[0]!);
  return at < Math.abs(fifths) ? `${note[0]}${fifths > 0 ? '#' : 'b'}${note.slice(1)}` : note;
}
/** A note and its half steps up and down on its own letter: Bb4 and B4, F4 with F#4 and Fb4 (never a double sharp or flat). */
const halfSteps = (note: string) => (isWhite(note) ? [note, `${note[0]}#${note.slice(1)}`, `${note[0]}b${note.slice(1)}`] : [note, `${note[0]}${note.slice(2)}`]);
const isWhite = (note: string) => /^[A-G]\d$/u.test(note);

/** What a passage may read: the notes of each staff in midi (none for a hand that does not play), black keys or not, and the signature. */
export interface SightReading {
  treble: Span | null;
  bass: Span | null;
  blackKeys: boolean;
  fifths: number;
  /** The chromatic neighbours are read as well: each note a half step up and down. */
  neighbours?: boolean;
}

/**
 * The ladders as the passage reads them: each reading level keeps its notes inside the staff's span, and in a key every white
 * note is also read as the signature spells it (C D E F# G in G major), so a hand's place takes the key's alterations. The
 * other ladders stay.
 */
export function sightLadders(ladders: readonly Ladder[], reading: SightReading): Ladder[] {
  const spanOf = { treble: reading.treble, bass: reading.bass };
  return ladders.filter(isMade).map((ladder) => ({
    ...ladder,
    levels: ladder.levels.map((level) => {
      const rule = level.rule;
      if (rule.kind !== 'reading' || !rule.notes) return level;
      const span = spanOf[rule.clef ?? 'treble'];
      const read = rule.notes.filter((n) => {
        const midi = spelledToMidi(n);
        return span !== null && midi >= span.low && midi <= span.high;
      });
      const spelled = (n: string) => [n, ...(reading.neighbours ? halfSteps(inSignature(n, reading.fifths)) : [inSignature(n, reading.fifths)])];
      const notes = [...new Set(read.flatMap((n) => (isWhite(n) ? spelled(n) : reading.blackKeys ? [n] : [])))];
      return { ...level, rule: { ...rule, notes } };
    }),
  }));
}

/** The highest level of a ladder below its first one the row does not hold. */
function topLevel(ladder: Ladder, row: LevelDefinition): number {
  const bothHands = row.hands.length > 1;
  const fits = (rule: Ladder['levels'][number]['rule']): boolean => {
    if (rule.kind === 'values') return (rule.notes ?? []).every((n) => row.noteValues.includes(n)) && (rule.marks ?? []).every((m) => (m === 'triplet' ? row.tuplets : m === 'tie' ? row.ties : true));
    if (rule.kind === 'intervals') return rule.steps.every((s) => s <= Math.max(1, row.maxLeapSteps));
    // before the eighth notes the left hand takes its turn or holds a note; no texture shows the levels past three together yet
    if (rule.kind === 'hands') return rule.things.every((t) => t === 'right hand' || t === 'left hand' || (bothHands && !BEYOND_TEXTURES.has(t) && (row.level >= BLACK_KEYS_FROM || !MOVING_HANDS.has(t))));
    return true;
  };
  const beyond = ladder.levels.find((l) => !fits(l.rule));
  return beyond ? Math.max(0, ...ladder.levels.filter((l) => l.level < beyond.level).map((l) => l.level)) : Math.max(...ladder.levels.map((l) => l.level));
}
const MOVING_HANDS = new Set<string>(['two at once', 'hands contrary', 'three at once']);
const BEYOND_TEXTURES = new Set<string>(['hands two rhythms', 'four at once', 'two voices']);

/** Everything one try asks of the generator. */
interface Wish {
  hand: Hand | 'both';
  reading: SightReading;
  levels: Record<string, number>;
  /** The ladder kinds the asked thing is taken from, or the one asked. */
  ask: { kind: 'any' } | { kind: 'steps'; widest: number } | { kind: 'values' } | { kind: 'swung' } | { kind: 'hands' };
  /** The rhythm cells it draws a few of; none for every cell the levels hold. */
  cells?: ReadonlySet<string>;
  /** How many of them. */
  few: { inside: number; closing: number };
  meters: ReadonlySet<string>;
  chromatic: boolean;
  /** A style of jazz: its figures, its swing (ft_1_58). */
  style?: StyleName;
}

const meterId = (m: { num: number; den: number }) => `${m.num}/${m.den}`;

/** The frame's row as a wish: its hands (or one of them, `alone`), their staff, its key C. */
function rowWish(row: LevelDefinition, ladders: readonly Ladder[], random: Random, alone = false): Wish {
  const last = !Number.isFinite(row.maxLeapSteps) || row.maxLeapSteps > 7;
  const span = { low: row.range.low, high: row.range.high };
  const treble = { low: last ? span.low : Math.max(span.low, LEDGERS.treble), high: span.high };
  const bass = { low: span.low, high: last ? span.high : Math.min(span.high, LEDGERS.bass) };
  // two hands of a row: together (the generator then draws how), or the left hand alone as often as the row asks one
  const hand: Wish['hand'] = row.hands.length > 1 ? random.weighted([[alone ? 'RH' : 'both', 2], ['LH', 1]] as const) : row.hands[0]!;
  return {
    hand,
    reading: { treble: hand === 'LH' ? null : treble, bass: hand === 'RH' ? null : bass, blackKeys: row.level >= BLACK_KEYS_FROM, fifths: 0 },
    levels: Object.fromEntries(ladders.filter(isMade).map((l) => [l.id, topLevel(l, row)])),
    ask: { kind: 'any' },
    // only quarter-beat meters are written for now (d332)
    meters: new Set(row.meters.filter((m) => m.den === 4).map(meterId)),
    chromatic: false,
    few: CELLS.any,
  };
}

/**
 * What the focus asks of a try: all of it in the first tries, less in the next (a piece without its own cells and range), and
 * in the last only any music of the row (for a piece, of the student's own row), in the piece's key: a piece can lack a home note or be in a meter not written yet.
 */
function wishOf(focus: SightFocus, row: LevelDefinition, ladders: readonly Ladder[], random: Random, stage: number): Wish {
  // an interval is read in one line, so its passage plays one hand and never a step wider
  if (focus.kind === 'intervals') return intervalsWish(Math.min(focus.widest, row.maxLeapSteps), rowWish(row, ladders, random, true), ladders, stage);
  const wish = rowWish(row, ladders, random);
  const less = stage > 0;
  if (stage >= 2 && focus.kind !== 'style') return focus.kind === 'piece' || focus.kind === 'key' ? inKey(wish, focus.kind === 'piece' ? focus.piece.fifths : focus.fifths) : wish;
  switch (focus.kind) {
    case 'any':
      return wish;
    case 'rhythm':
      return { ...wish, ask: { kind: 'values' }, few: less ? CELLS.any : CELLS.rhythm };
    case 'key':
      return { ...inKey(wish, focus.fifths), chromatic: focus.chromatic };
    case 'staves':
      return { ...wish, hand: 'both', reading: { ...wish.reading, ...rowBoth(row) }, ask: { kind: 'hands' } };
    case 'style': {
      // its figures step a half tone off the scale, so every note of the staff is read with its sharp and flat
      const { treble, bass } = wish.reading;
      return {
        ...wish, ask: { kind: 'swung' }, style: focus.style,
        reading: { ...wish.reading, treble: treble && within(treble, STYLE_SPAN.treble), bass: bass && within(bass, STYLE_SPAN.bass), fifths: random.pick(STYLE_KEYS), neighbours: true },
      };
    }
    case 'piece':
      return pieceWish(focus.piece, wish, random, less);
  }
}

/** A passage whose widest step is this one; in the last tries any music with none wider. */
function intervalsWish(widest: number, wish: Wish, ladders: readonly Ladder[], stage: number): Wish {
  const at = intervalAt(ladders, widest);
  if (stage < 2 || !at) return { ...wish, ask: { kind: 'steps', widest } };
  return { ...wish, levels: { ...wish.levels, [at.ladder]: at.level } };
}

/** The level of the intervals ladder that teaches a step of this many letters. */
function intervalAt(ladders: readonly Ladder[], steps: number): { ladder: string; level: number } | null {
  const ladder = ladders.find((l) => l.kind === 'intervals');
  const at = ladder?.levels.find((l) => l.rule.kind === 'intervals' && l.rule.steps.includes(steps));
  return ladder && at ? { ladder: ladder.id, level: at.level } : null;
}

/** The row's passage in a key, on the notes its signature spells. */
const inKey = (wish: Wish, fifths: number): Wish => ({ ...wish, reading: holdingKey({ ...wish.reading, fifths, blackKeys: false }) });

/** Both staves of a row, whatever hand was drawn. */
const rowBoth = (row: LevelDefinition) => ({ treble: { low: Math.max(row.range.low, LEDGERS.treble), high: row.range.high }, bass: { low: row.range.low, high: Math.min(row.range.high, LEDGERS.bass) } });

/** A passage like the piece: made to what it asks on each ladder, in its key and meter, on its cells and inside each hand's range. */
function pieceWish(piece: PieceTraits, wish: Wish, random: Random, less: boolean): Wish {
  const spans = new Map(piece.hands.map((h) => [h.hand, { low: h.low, high: h.high }]));
  const hands = piece.hands.map((h) => h.hand);
  // a passage writes the right hand on the treble staff and the left on the bass: a piece all on one staff, a left hand high
  // on the treble say, is read there, by the hand that reads that staff in a passage
  const own = piece.staff && piece.hands.length > 0 ? random.pick(piece.hands) : null;
  const read = piece.staff === 'bass' ? 'LH' : 'RH';
  if (own) spans.set(read, { low: own.low, high: own.high });
  const hand: Wish['hand'] = own ? read : hands.length > 1 ? random.weighted([['both', 2], ['LH', 1]] as const) : (hands[0] ?? 'RH');
  const all = { low: 0, high: 127 };
  const span = (h: Hand) => (hand !== 'both' && hand !== h ? null : less ? all : (spans.get(h) ?? null));
  return {
    ...wish,
    hand,
    reading: { treble: span('RH'), bass: span('LH'), blackKeys: piece.fifths === 0, fifths: piece.fifths },
    levels: { ...Object.fromEntries(Object.keys(wish.levels).map((id) => [id, 0])), ...piece.demand },
    meters: new Set([meterId(piece.meter)]),
    ...(less ? {} : { cells: new Set(piece.cells) }),
  };
}

/**
 * A key's reading holds its home note and a note the signature alters: where a hand's place has none (B in B major or in
 * F major, under C4 to G4), it reaches down to the next.
 */
function holdingKey(reading: SightReading): SightReading {
  const { fifths } = reading;
  const home = 'CDEFGAB'[(((fifths * 4) % 7) + 7) % 7]!;
  const letterAt = (midi: number) => 'C D EF G A B'[((midi % 12) + 12) % 12]!;
  const reach = (span: Span | null, holds: (letter: string) => boolean): Span | null => {
    if (!span) return null;
    let low = span.high;
    while (low > 0 && !(letterAt(low) !== ' ' && holds(letterAt(low)))) low--;
    return { ...span, low: Math.min(span.low, low) };
  };
  const hold = (span: Span | null) => (fifths === 0 ? span : reach(reach(span, (l) => l === home), (l) => inSignature(l, fifths) !== l));
  return { ...reading, treble: hold(reading.treble), bass: hold(reading.bass) };
}

/**
 * One place on the tune's staff (`PLACE` notes that hold the asked thing's), so a passage keeps to a hand's reach and its
 * draw stays quick where the row reads the whole staff. The left hand under a tune keeps its own staff.
 */
function onePlace(reading: SightReading, ladders: readonly Ladder[], asked: { ladder: string; level: number }, random: Random): SightReading {
  const rule = ladders.find((l) => l.id === asked.ladder)?.levels.find((l) => l.level === asked.level)?.rule;
  const staff = rule?.kind === 'reading' ? (rule.clef ?? 'treble') : reading.treble ? 'treble' : 'bass';
  const span = reading[staff];
  if (!span) return reading;
  const white = Array.from({ length: span.high - span.low + 1 }, (_, i) => span.low + i).filter((m) => [0, 2, 4, 5, 7, 9, 11].includes(m % 12));
  const size = Math.max(PLACE, ...(rule?.kind === 'intervals' ? rule.steps.map((s) => s + 3) : []));
  if (white.length <= size) return reading;
  const shown = rule?.kind === 'reading' ? (rule.notes ?? []).map(spelledToMidi) : [];
  const starts = Array.from({ length: white.length - size + 1 }, (_, i) => i).filter((i) => shown.length === 0 || shown.some((m) => m >= white[i]! && m <= white[i + size - 1]!));
  const at = starts.length > 0 ? random.pick(starts) : 0;
  return { ...reading, [staff]: { low: white[at]!, high: white[at + size - 1]! } };
}

type Cell = PoolContext['repo']['cells'][number] | NonNullable<PoolContext['repo']['handCells']>[number];
/** A cell a swing player reads: eighths, longer notes and triplets, no sixteenth (swing is written in eighths). */
const inEighths = (c: Cell) => c.lengths.every((l) => l.ticks % (PPQ / 2) === 0 || l.ticks === PPQ / 3);
/** A cell with an eighth on the second half of a beat, the one that swings. */
function swingsIn(c: Cell): boolean {
  let at = 0;
  return c.lengths.some((l) => {
    const off = !l.rest && at % PPQ === PPQ / 2;
    at += l.ticks;
    return off;
  });
}
const met = (c: Cell) => ('from' in c ? c.from.pieces : 1);

/**
 * The few rhythm cells a passage draws from: of one meter, some that run on and some that end on a long note, those the books
 * hold more often likelier, with one that shows the asked note value where one is asked.
 */
function fewCells(wish: Wish, repo: PoolContext['repo'], ladders: readonly Ladder[], levels: Readonly<Record<string, number>>, asked: { ladder: string; level: number }, random: Random): ReadonlySet<string> {
  const all: Cell[] = [...repo.cells, ...(repo.handCells ?? [])];
  const fitting = all.filter((c) => wish.meters.has(meterId(c.meter)) && (!wish.cells || wish.cells.has(c.id)) && (!wish.style || inEighths(c)) && fitsLevels(c, ladders, levels));
  const shows = (c: Cell) => statedDemand(c, ladders)[asked.ladder] === asked.level;
  const wantsValue = ladders.find((l) => l.id === asked.ladder)?.kind === 'values';
  const weight = (c: Cell) => Math.sqrt(met(c));
  const by = new Map<string, number>();
  for (const c of fitting) if (!wantsValue || shows(c)) by.set(meterId(c.meter), (by.get(meterId(c.meter)) ?? 0) + weight(c));
  if (by.size === 0) return new Set();
  const meter = random.weighted([...by]);
  const cells = fitting.filter((c) => meterId(c.meter) === meter);
  const closes = (c: Cell) => !c.lengths.at(-1)!.rest && c.lengths.at(-1)!.ticks >= 960;
  const take = (from: readonly Cell[], count: number) => {
    const left = [...from];
    const out: string[] = [];
    while (out.length < count && left.length > 0) {
      const next = random.weighted(left.map((c) => [c, weight(c)] as const));
      out.push(next.id);
      left.splice(left.indexOf(next), 1);
    }
    return out;
  };
  return new Set([...(wantsValue ? take(cells.filter(shows), 1) : []), ...(wish.style ? take(cells.filter(swingsIn), 2) : []), ...take(cells.filter((c) => !closes(c) && c.lengths.length > 1), wish.few.inside), ...take(cells.filter(closes), wish.few.closing)]);
}

/**
 * One form and one pair of cadences for a try, those the books hold more often likelier: the generator then sums its chain
 * once, not anew for each of the hundred ways to combine them.
 */
function onePlan(repo: PoolContext['repo'], half: number, random: Random): Pick<PoolContext['repo'], 'forms' | 'cadences'> {
  const one = <T extends { from: { pieces: number } }>(from: readonly T[]) => (from.length > 0 ? [random.weighted(from.map((x) => [x, x.from.pieces] as const))] : []);
  return {
    forms: one(repo.forms.filter((f) => f.bars === half)),
    cadences: [...one(repo.cadences.filter((c) => c.role === 'question')), ...one(repo.cadences.filter((c) => c.role === 'answer'))],
  };
}

/** The ladder and level a try asks the generator to show; null where the wish holds none. */
function askedOf(wish: Wish, ladders: readonly Ladder[], random: Random): { ladder: string; level: number } | null {
  const level = (id: string) => wish.levels[id] ?? 0;
  const shown = (ladder: Ladder) => ladder.levels.filter((l) => l.level <= level(ladder.id) && canShow(l.rule, wish.hand)).slice(-TOP_LEVELS);
  const from = (kinds: readonly string[]) => {
    const each = kinds.flatMap((kind) => {
      const options = ladders.filter((l) => l.kind === kind).flatMap((l) => shown(l).map((x) => ({ ladder: l.id, level: x.level })));
      return options.length > 0 ? [options] : [];
    });
    return each.length > 0 ? random.pick(random.pick(each)) : null;
  };
  switch (wish.ask.kind) {
    case 'steps': return intervalAt(ladders, wish.ask.widest);
    case 'values': return from(['values']);
    case 'swung': return swungStep(ladders, level, random);
    case 'hands': return from(['hands']);
    default: return from(['reading', 'values', 'intervals', ...(wish.hand === 'both' ? ['hands'] : [])]);
  }
}

/** The step a style's passage shows: one the levels read, a third to a sixth, any as likely. */
function swungStep(ladders: readonly Ladder[], level: (id: string) => number, random: Random): { ladder: string; level: number } | null {
  const steps = ladders.flatMap((l) => l.levels.flatMap(({ level: at, rule }) => (rule.kind === 'intervals' && at <= level(l.id) && rule.steps.every((s) => s > 1 && s <= SWUNG_STEP) ? [{ ladder: l.id, level: at }] : [])));
  return steps.length > 0 ? random.pick(steps) : null;
}

/** Whether a tune of this hand can show what a level adds: a note of its staff, a step between two notes, two hands where both play. */
function canShow(rule: Ladder['levels'][number]['rule'], hand: Wish['hand']): boolean {
  if (rule.kind === 'reading') return (rule.notes ?? []).length > 0;
  if (rule.kind === 'intervals') return rule.steps.some((s) => s > 0);
  if (rule.kind === 'hands') return hand === 'both' && rule.things.every((t) => t !== 'right hand' && t !== 'left hand');
  return true;
}

/** A note on the second half of a beat: without one a swing passage sounds even. */
const swings = (chart: Chart) => chart.notes.some((n) => n.tick % chart.ppq === chart.ppq / 2);

/** The first pair with a neighbour a half step can bring closer, so written; none where no pair has one. */
function withNeighbours(pairs: readonly MadePair[], context: PoolContext): MadePair | undefined {
  for (const pair of pairs) {
    const closer = remake(pair, { kind: 'neighbours' }, context);
    if (closer.ok) return closer.pair;
  }
  return undefined;
}

/** Compose the passage (see the module comment). Throws `PassageError` when no try makes one. */
export function composePassage(request: PassageRequest, context: PoolContext): Passage {
  const { seed, frame, focus } = request;
  const levelNo = passageLevel(focus, frame.level, context.levels);
  const row = context.levels.find((l) => l.level === levelNo);
  if (!row) throw new PassageError(`level ${levelNo} is not in the level table`);
  // two phrases of two bars or of four
  const half = frame.bars <= 4 ? 2 : 4;
  const reasons = new Map<string, number>();
  for (let attempt = 0; attempt < STAGES * TRIES; attempt++) {
    const random = Random.derive(seed, 'first-sight', focusId(focus), frame.level, half, attempt);
    const stage = Math.floor(attempt / TRIES);
    // any music, in the last tries, is the student's own row: a piece's level is a tag, not what its reader can read
    const level = stage >= 2 && focus.kind === 'piece' ? Math.min(levelNo, frame.level) : levelNo;
    const wish = wishOf(focus, context.levels.find((l) => l.level === level)!, context.ladders, random, stage);
    const read = sightLadders(context.ladders, wish.reading);
    const asked = askedOf(wish, read, random);
    if (!asked) continue;
    const reading = onePlace(wish.reading, read, asked, random);
    const ladders = sightLadders(context.ladders, reading);
    // a level asked above the row's (a wide step a focus names) opens its ladder to it
    const levels = { ...wish.levels, [asked.ladder]: Math.max(wish.levels[asked.ladder] ?? 0, asked.level) };
    const { repo } = context;
    const cells = fewCells(wish, repo, ladders, levels, asked, random);
    const fits = (c: Cell) => cells.has(c.id);
    const made: PoolContext = {
      ...context, ladders, keys: [wish.reading.fifths], bpm: frame.bpm, maxAttempts: wish.chromatic ? DRAWS / 2 : DRAWS, selfBand: false,
      repo: { ...repo, ...onePlan(repo, half, random), cells: repo.cells.filter(fits), handCells: (repo.handCells ?? []).filter(fits) },
    };
    const drawn = poolFor({ ...asked, levels, count: wish.chromatic ? TUNES_FOR_NEIGHBOURS : 1, seed: `${seed}-${attempt}`, ...(wish.style ? { style: wish.style } : {}) }, made);
    const pair = wish.chromatic ? withNeighbours(drawn.pairs, { ...made, ladders: sightLadders(context.ladders, { ...reading, neighbours: true }) }) : drawn.pairs[0];
    if (pair && wish.style && stage < 2 && !swings(pair.chart)) {
      reasons.set('no eighth to swing', (reasons.get('no eighth to swing') ?? 0) + 1);
      continue;
    }
    if (pair) return { seed, level, abc: pair.abc, meta: pair.meta, chart: pair.chart, derivation: pair.derivation };
    for (const r of drawn.refused) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + r.count);
  }
  const summary = [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r, n]) => `${n}x ${r}`).join('; ');
  throw new PassageError(`no passage in ${STAGES * TRIES} tries (${summary})`);
}
