/**
 * The topics of a piece's bars (core_14 rule 2): what the piece analysis (core_08's `difficultyOf`, over the notes the student
 * plays) finds in each bar, as named facts, turned into catalog topics by `content/curriculum/piece-topics.json`. A piece's
 * bar topics are found once per piece version (`PieceTopicCache`, keyed by `pieceVersionKey`) and never saved. Pure: no DOM,
 * no engine.
 */
import { z } from 'zod';
import { factBars, type NumberFact } from '../books/numberFacts';
import { asPrinted, clefsOf, isCompound, meterName, METERS, pickupTicks, staffPosition, type Chart } from '../chart';
import { difficultyOf, lengthKind } from '../difficulty';
import type { TopicId } from './topics';

/**
 * Read as the numbers of the old books are (`factBars`, ft_1_59 rule 12): what the student reads or plays as it stands. What
 * has to be named (which minor, which inversion, the chromatic scale) stays with the lessons' and recall's own questions: a
 * play does not show that the student knows it, and would put its recall card off (core_15 rule 4, AX-1).
 */
const READ_AS_NUMBERS = [
  'eighths', 'sixteenths', 'threeEight', 'thirtySeconds', 'doubleDotted', 'syncopation', 'otherTuplets', 'twoAgainstThree', 'oddMeter',
  'dominantSeventh', 'brokenChords', 'alberti', 'waltz', 'fiveFingers', 'crossing', 'scaleRun', 'longArpeggio',
] as const satisfies readonly NumberFact[];

/** What a bar can hold, as the table names it: read from the piece analysis and the chart's maps. */
export const PIECE_FACTS = [
  'notes', 'treble', 'bass', 'bothClefs', 'ledger', 'leaps', 'chords', 'twoVoices', 'accidentals', 'sharpKey', 'flatKey', 'shifts',
  'handsTogether', 'graces', 'rests', 'dotted', 'ties', 'simpleMeter', 'cutTime', 'compoundMeter', 'pickup', 'tuplets', 'clefChange',
  ...READ_AS_NUMBERS,
] as const;
export type PieceFact = (typeof PIECE_FACTS)[number];

const ids = z.array(z.string().min(1)).min(1);
export const pieceTopicsSchema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  /** Topics only a Tempo play writes: by catalog area and by id (Wait mode does not judge rhythm). */
  tempoOnly: z.object({ areas: z.array(z.string().regex(/^[A-R]$/, 'an area is a catalog letter A to R')), topics: z.array(z.string().min(1)) }).strict(),
  facts: z.partialRecord(z.enum(PIECE_FACTS), ids),
}).strict();

export type PieceTopicTable = z.infer<typeof pieceTopicsSchema>;

/** Validate the table: its shape, and every id a known topic (the unknown ones named). */
export function loadPieceTopics(json: unknown, topics: ReadonlySet<TopicId>): PieceTopicTable {
  const table = pieceTopicsSchema.parse(json);
  const all = [...Object.values(table.facts).flat(), ...table.tempoOnly.topics];
  const unknown = [...new Set(all.filter((id) => !topics.has(id)))];
  if (unknown.length > 0) throw new Error(`piece topics: unknown topics: ${unknown.join(', ')}`);
  return table;
}

/** Whether only a Tempo play writes this topic. */
export function tempoOnly(table: PieceTopicTable, topic: TopicId): boolean {
  return table.tempoOnly.topics.includes(topic) || (/^[A-R]\d/.test(topic) && table.tempoOnly.areas.includes(topic[0]!));
}

const SIMPLE = new Set(['2/4', '3/4', '4/4']);
const COMPOUND = new Set(METERS.filter(isCompound).map(meterName));

/**
 * Each bar's facts, by bar index of the chart: from `difficultyOf`'s bar features (notes pressed, skips, five-finger shifts,
 * chords, accidentals, voices, hands together, grace notes) and from the chart itself for the clefs, ledger lines, key,
 * meter, pick-up and the written lengths, and what the old books' numbers are read for. Only play tracks count; accompaniment is not read.
 */
export function barFacts(chart: Chart): ReadonlySet<PieceFact>[] {
  const analysis = difficultyOf(chart);
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const pickup = pickupTicks(chart.bars, chart.meterMap) > 0;
  const facts = chart.bars.map(() => new Set<PieceFact>());
  const clefs = chart.bars.map(() => new Set<string>());
  const atTick = <T extends { tick: number }>(map: readonly T[], tick: number) => [...map].reverse().find((m) => m.tick <= tick) ?? map[0]!;

  analysis.bars.forEach((b, i) => {
    const f = facts[i]!;
    const ft = b.features;
    if (ft.presses > 0) f.add('notes');
    if (ft.leapPoints > 0) f.add('leaps');
    if (ft.chordNotes > 0) f.add('chords');
    if (ft.extraVoices > 0) f.add('twoVoices');
    if (ft.accidentals > 0) f.add('accidentals');
    if (ft.shifts > 0) f.add('shifts');
    if (ft.handsParallel + ft.handsOverHeld + ft.handsContrary + ft.handsTwoRhythms > 0) f.add('handsTogether');
    if (ft.graces > 0) f.add('graces');
  });
  chart.bars.forEach((bar, i) => {
    const f = facts[i]!;
    const meter = atTick(chart.meterMap, bar.startTick);
    const name = `${meter.num}/${meter.den}`;
    if (SIMPLE.has(name)) f.add('simpleMeter');
    else if (meter.den === 2) f.add('cutTime');
    else if (COMPOUND.has(name)) f.add('compoundMeter');
    if (i === 0 && pickup) f.add('pickup');
    if (!f.has('notes')) return;
    const key = atTick(chart.keyMap, bar.startTick).fifths;
    if (key > 0) f.add('sharpKey');
    if (key < 0) f.add('flatKey');
  });
  const clefOf = clefsOf(chart);
  for (const n of asPrinted(chart).notes) {
    const track = play.get(n.track);
    const f = facts[n.bar];
    if (!track || !f) continue;
    const clef = clefOf(n.track, n.tick);
    f.add(clef);
    clefs[n.bar]!.add(clef);
    const position = staffPosition(n.spelling, clef);
    if (position <= -2 || position >= 10) f.add('ledger');
    if (n.tieNext) f.add('ties');
    const kind = lengthKind(n.dur);
    if (kind === 'dotted') f.add('dotted');
    if (kind === 'tuplet') f.add('tuplets');
  }
  for (const r of chart.rests) {
    const f = facts[r.bar];
    if (!play.has(r.track) || !f) continue;
    f.add('rests');
    const kind = lengthKind(r.dur);
    if (kind === 'dotted') f.add('dotted');
    if (kind === 'tuplet') f.add('tuplets');
  }
  clefs.forEach((c, i) => {
    if (c.size > 1) facts[i]!.add('bothClefs');
  });
  for (const c of chart.clefChanges ?? []) {
    const at = chart.bars.findIndex((b) => c.tick >= b.startTick && c.tick < b.endTick);
    if (play.has(c.track)) facts[at]?.add('clefChange');
  }
  const read = factBars(chart);
  for (const fact of READ_AS_NUMBERS) for (const bar of read.get(fact) ?? []) facts[bar]!.add(fact);
  return facts;
}

/** Catalog order: by area letter, then by number (`B2` before `B10`); a teacher's own topic after them, by name. */
export function byTopic(a: TopicId, b: TopicId): number {
  const pa = /^([A-R])(\d+)$/.exec(a);
  const pb = /^([A-R])(\d+)$/.exec(b);
  if (pa && pb) return pa[1]!.localeCompare(pb[1]!) || Number(pa[2]) - Number(pb[2]);
  if (pa || pb) return pa ? -1 : 1;
  return a.localeCompare(b);
}

/** Each bar's topics by the table, in catalog order, by bar index of the chart (written bars). */
export function pieceBarTopics(chart: Chart, table: PieceTopicTable): readonly (readonly TopicId[])[] {
  return barFacts(chart).map((facts) => [...new Set([...facts].flatMap((fact) => table.facts[fact] ?? []))].sort(byTopic));
}

/** FNV-1a over a string, as 8 hex digits: a short fingerprint, not a secret. */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * A piece version: its id, its content version and a fingerprint of what the analysis reads (the notes with
 * their fingers, tuplets, rests, grace notes, bars, tracks and the meter and key maps), so a piece edited without a new content version (the editor's own) is found again.
 */
export function pieceVersionKey(chart: Chart): string {
  const read = {
    notes: chart.notes.map((n) => [n.tick, n.dur, n.midi, n.spelling.step, n.spelling.alter, n.spelling.octave, n.track, n.voice, n.bar, n.tieNext === true, n.finger ?? 0]),
    rests: chart.rests.map((r) => [r.tick, r.dur, r.track, r.voice, r.bar]),
    graces: (chart.graces ?? []).map((g) => [g.tick, g.track, g.voice, g.pitch.midi]),
    bars: chart.bars.map((b) => [b.startTick, b.endTick]),
    tracks: chart.tracks.map((t) => [t.id, t.role, t.hand, t.clef]),
    tuplets: (chart.tuplets ?? []).map((t) => [t.track, t.voice, t.startTick, t.endTick, t.actual]),
    ...(chart.clefChanges ? { clefs: chart.clefChanges.map((c) => [c.track, c.tick, c.clef]) } : {}),
    meter: chart.meterMap,
    key: chart.keyMap,
    tempo: chart.tempoMap,
  };
  return `${chart.id}@${chart.contentVersion}#${fingerprint(JSON.stringify(read))}`;
}

/** A piece version's bar topics, found once and kept for the page while it runs (at most `limit` versions, the oldest go). */
export class PieceTopicCache {
  private readonly kept = new Map<string, readonly (readonly TopicId[])[]>();

  constructor(private readonly table: PieceTopicTable, private readonly limit = 32) {}

  of(chart: Chart): readonly (readonly TopicId[])[] {
    const key = pieceVersionKey(chart);
    const held = this.kept.get(key);
    if (held) return held;
    const topics = pieceBarTopics(chart, this.table);
    this.kept.set(key, topics);
    if (this.kept.size > this.limit) this.kept.delete(this.kept.keys().next().value!);
    return topics;
  }
}
