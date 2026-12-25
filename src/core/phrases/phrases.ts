/**
 * Phrases and pairs (core_18 rules 1 to 4, the grid rule of d362): a piece counted in even steps of two or four bars, where
 * the piece supports them, and its phrases paired one with two, three with four: a question and its answer, or a phrase and
 * how it goes on.
 * The contract is program-concepts section 5. Pure and derived from the chart each time, never saved (rule 6).
 */
import type { Chart } from '../chart';

type Note = Chart['notes'][number];
import { keyAlters, keyAt, tonicStep } from '../chart/key.ts';
import { pulseTicks, ticksPerBar } from '../chart/time.ts';
import type { PieceId } from '../contracts';

/** Chart bars, inclusive; a pick-up is bar 0 (d120). */
export interface BarSpan {
  readonly from: number;
  readonly to: number;
}

export type CutReason = 'part' | 'rest' | 'longNote' | 'override' | 'grid';
/** A question and its answer (the second phrase ends home after the first ends away), or a phrase and how it goes on (d362). */
export type PairKind = 'question-answer' | 'goes-on';
export type Confidence = 'sure' | 'unsure';

export interface Phrase {
  readonly piece: PieceId;
  readonly bars: BarSpan;
  /** Equal phrases share a letter, A the first met, A2 after Z (rule 3). */
  readonly letter: string;
  readonly endsHome: boolean;
  /** The cut at the phrase's end: why it falls there, and whether it is sure on its own (rule 4). */
  readonly cut: { readonly reason: CutReason; readonly sure: boolean };
}

export interface Pair {
  readonly id: string;
  readonly piece: PieceId;
  readonly question: Phrase;
  readonly answer: Phrase;
  readonly kind: PairKind;
  readonly confidence: Confidence;
  /** The reasons of the question's cut and the answer's cut, in that order. */
  readonly because: readonly CutReason[];
}

/**
 * AX-3 provisional (core_18 rule 1, the tag is in its doc): a long note lasts at least this many pulses of the meter; a rest that
 * ends a bar counts when it lasts at least one. A strong beat is the bar's first, or its middle in a meter of four pulses.
 */
export const LONG_NOTE_PULSES = 2;
export const REST_PULSES = 1;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** The letter of the `n`th different phrase (from 0): A to Z, then A2 to Z2, so no two phrases of a long piece share one. */
const letterOf = (n: number): string => `${LETTERS[n % LETTERS.length]!}${n < LETTERS.length ? '' : Math.floor(n / LETTERS.length) + 1}`;

/** The melody: the right hand's play track, else the first play track. */
export function melodyOf(chart: Chart): string | null {
  const play = chart.tracks.filter((t) => t.role === 'play');
  return (play.find((t) => t.hand === 'RH') ?? play[0])?.id ?? null;
}

/** The melody in one bar: the melody's track, or where it rests the whole bar, the other play track that plays (core_18 rule 1). */
function melodyAt(chart: Chart, melody: string, index: number): string {
  const plays = (track: string) => chart.notes.some((n) => n.track === track && n.bar === index);
  if (plays(melody)) return melody;
  return chart.tracks.find((t) => t.role === 'play' && t.id !== melody && plays(t.id))?.id ?? melody;
}

interface BarEnd {
  readonly cut: { reason: CutReason; sure: boolean } | null;
  /** The bar's last onset is tied into the next bar. */
  readonly tie: boolean;
  /** The top note of the bar's last onset in the melody, if it has one. */
  readonly last: Note | null;
}

/** What happens at the end of chart bar `index`: whether a cut may fall after it, and its last note. */
function barEnd(chart: Chart, tune: string, index: number, partEnds: ReadonlySet<number>): BarEnd {
  const bar = chart.bars[index]!;
  const meter = chart.meterMap.filter((m) => m.tick <= bar.startTick).at(-1) ?? chart.meterMap[0]!;
  const pulse = pulseTicks(meter, chart.ppq);
  const melody = melodyAt(chart, tune, index);
  const notes = chart.notes.filter((n) => n.track === melody && n.voice === 1 && n.bar === index);
  const lastTick = Math.max(-1, ...notes.map((n) => n.tick));
  const last = notes.filter((n) => n.tick === lastTick).sort((a, b) => b.midi - a.midi)[0] ?? null;
  if (last?.tieNext || notes.some((n) => n.tick === lastTick && n.tieNext)) return { cut: null, tie: true, last };
  const restAfter = chart.rests
    .filter((r) => r.track === melody && r.voice === 1 && r.bar === index && r.tick > lastTick)
    .reduce((sum, r) => sum + r.dur, 0);
  const lastIsLong = last !== null && notes.filter((n) => n.tick === lastTick).every((n) => n.dur >= LONG_NOTE_PULSES * pulse);
  const offset = last ? last.tick - bar.startTick : 0;
  const pulses = Math.round(ticksPerBar(meter, chart.ppq) / pulse);
  const strong = offset === 0 || (pulses === 4 && offset === 2 * pulse);
  if (restAfter >= REST_PULSES * pulse) return { cut: { reason: 'rest', sure: true }, tie: false, last };
  if (partEnds.has(index)) return { cut: { reason: 'part', sure: true }, tie: false, last };
  if (lastIsLong) return { cut: { reason: 'longNote', sure: strong }, tie: false, last };
  if (index === chart.bars.length - 1) return { cut: { reason: 'part', sure: true }, tie: false, last };
  return { cut: null, tie: false, last };
}

/** A pick-up: a first bar shorter than the ones after it. */
function hasPickup(chart: Chart): boolean {
  const [first, second] = chart.bars;
  return !!first && !!second && first.endTick - first.startTick < second.endTick - second.startTick;
}

/** The notes of every play track in a span, relative to its start: equal phrases have the same. */
function signature(chart: Chart, span: BarSpan): string {
  const start = chart.bars[span.from]!.startTick;
  const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  return chart.notes
    .filter((n) => play.has(n.track) && n.bar >= span.from && n.bar <= span.to)
    .map((n) => `${n.track}:${n.tick - start}:${n.dur}:${n.midi}`)
    .sort()
    .join(',');
}

function endsHome(chart: Chart, note: Note): boolean {
  const key = keyAt(chart.keyMap, note.tick);
  const tonic = tonicStep(key.fifths, key.mode);
  return note.spelling.step === tonic && note.spelling.alter === keyAlters(key.fifths)[tonic];
}

/**
 * How a bar begins, for likeness (d362): the rhythm of the melody's onsets in the bar and the direction of each step between
 * them (up, down, same), never the pitches, so a phrase and its answer that begin alike read alike in any key.
 */
function headOf(chart: Chart, tune: string, index: number): string {
  const bar = chart.bars[index]!;
  const melody = melodyAt(chart, tune, index);
  const notes = chart.notes.filter((n) => n.track === melody && n.voice === 1 && n.bar === index);
  const ticks = [...new Set(notes.map((n) => n.tick))].sort((a, b) => a - b);
  const top = (tick: number) => notes.filter((n) => n.tick === tick).sort((a, b) => b.midi - a.midi)[0]!;
  const rhythm = ticks.map((t) => `${t - bar.startTick}:${top(t).dur}`).join(',');
  const shape = ticks.map((t, k) => (k === 0 ? '' : Math.sign(top(t).midi - top(ticks[k - 1]!).midi))).join(',');
  return `${rhythm}|${shape}`;
}

/**
 * AX-3 provisional (d362, the tag is in core_18): a step size is supported by likeness when at least this share of its pairs
 * begin alike; likeness does not count in a piece where this share of the bars begin the same way (one figure throughout,
 * as a run of broken chords), since there every bar is alike and nothing marks a phrase.
 */
export const ALIKE_SHARE = 0.5;
export const UNIFORM_SHARE = 0.6;
/** A step size is supported by breath when at least this share of its inner step ends breathe. */
export const BREATH_SHARE = 0.5;

/** The grid of one step size: its phrases, and whether the piece supports it (d362). */
interface Grid {
  readonly size: 2 | 4;
  readonly spans: readonly BarSpan[];
  readonly supported: boolean;
}

/** The steps of `size` bars from the piece's start, a pick-up joined to the first; bars left over at the end are left out. */
function gridOf(chart: Chart, size: 2 | 4, ends: readonly BarEnd[], heads: readonly string[], uniform: boolean): Grid {
  const pick = hasPickup(chart) ? 1 : 0;
  const count = Math.floor((chart.bars.length - pick) / size);
  const spans = Array.from({ length: count }, (_, k) => ({ from: k === 0 ? 0 : pick + k * size, to: pick + k * size + size - 1 }));
  if (count < 2) return { size, spans, supported: false };
  const inner = spans.slice(0, -1).map((s) => ends[s.to]!);
  // no tie crosses a step end
  if (inner.some((e) => e.tie)) return { size, spans, supported: false };
  // in a piece of one figure throughout a marked part is not a breath of the music: only a rest or a long note is
  const breathes = (e: BarEnd) => !!e.cut?.sure && !(uniform && e.cut.reason === 'part');
  const breaths = inner.filter(breathes).length / inner.length;
  let alike = 0, paired = 0;
  for (let k = 0; k + 1 < spans.length; k += 2) {
    paired++;
    if (heads[spans[k]!.from + (k === 0 ? pick : 0)] === heads[spans[k + 1]!.from]) alike++;
  }
  const supported = breaths >= BREATH_SHARE || (!uniform && paired > 0 && alike / paired >= ALIKE_SHARE);
  return { size, spans, supported };
}

/** Whether one way of beginning a bar is most of the piece's bars (`UNIFORM_SHARE`). */
function isUniform(heads: readonly string[], empty: readonly boolean[]): boolean {
  const counts = new Map<string, number>();
  heads.forEach((h, i) => {
    if (!empty[i]) counts.set(h, (counts.get(h) ?? 0) + 1);
  });
  const sounding = empty.filter((e) => !e).length;
  return sounding > 0 && Math.max(0, ...counts.values()) / sounding >= UNIFORM_SHARE;
}

interface Analysis {
  readonly grids: readonly Grid[];
  readonly phrase: (span: BarSpan) => Phrase;
  readonly sounds: (span: BarSpan) => boolean;
}

function analyse(chart: Chart, piece: PieceId): Analysis | null {
  const melody = melodyOf(chart);
  if (!melody) return null;
  const partEnds = new Set(chart.phrases.map((p) => p.endBar));
  const ends = chart.bars.map((_, index) => barEnd(chart, melody, index, partEnds));
  const heads = chart.bars.map((_, index) => headOf(chart, melody, index));
  const empty = ends.map((e) => e.last === null);
  const uniform = isUniform(heads, empty);
  const grids = ([2, 4] as const).map((size) => gridOf(chart, size, ends, heads, uniform));
  const letters = new Map<string, string>();
  const phrase = (bars: BarSpan): Phrase => {
    const sig = `${bars.to - bars.from}|${signature(chart, bars)}`;
    if (!letters.has(sig)) letters.set(sig, letterOf(letters.size));
    // the phrase's last note: from the last bar of the span that has one (a phrase may end with a bar of rest)
    const last = ends.slice(bars.from, bars.to + 1).map((e) => e.last).filter((n) => n !== null).at(-1);
    const cut = ends[bars.to]!.cut;
    return { piece, bars, letter: letters.get(sig)!, endsHome: last ? endsHome(chart, last) : false, cut: cut ?? { reason: 'grid', sure: false } };
  };
  const sounds = (span: BarSpan) => empty.slice(span.from, span.to + 1).some((e) => !e);
  return { grids, phrase, sounds };
}

/**
 * Rule 1 (d362): the phrases of a piece on its grid, in order: steps of two bars when the piece supports them, else of
 * four, else none.
 */
export function phrasesOf(chart: Chart, piece: PieceId): Phrase[] {
  const found = analyse(chart, piece);
  const grid = found?.grids.find((g) => g.supported);
  return grid ? grid.spans.map((s) => found!.phrase(s)) : [];
}

/**
 * Rules 2 to 4 (d362): pairs only on the grid, phrases one and two, three and four, never two and three. Two-bar questions
 * and answers first, then a four-bar question and answer where no pair already holds its bars, then two-bar pairs that go on
 * (else four-bar ones where two bars are not supported). A pair whose first phrase ends away from home and second on it is
 * a question and answer; any other is how it goes on. A step size the piece does not support gives its pairs as unsure, for
 * the sheet. Each pair once (rule 3).
 */
export function pairsOf(chart: Chart, piece: PieceId): Pair[] {
  const found = analyse(chart, piece);
  if (!found) return [];
  if (chart.pairs) return overridden(chart.pairs, found, piece);
  const [two, four] = found.grids as [Grid, Grid];
  const candidates = (grid: Grid): Pair[] => {
    const out: Pair[] = [];
    for (let k = 0; k + 1 < grid.spans.length; k += 2) {
      const [q, a] = [grid.spans[k]!, grid.spans[k + 1]!];
      if (!found.sounds(q) || !found.sounds(a)) continue;
      const question = found.phrase(q), answer = found.phrase(a);
      out.push({
        id: `${piece}@${q.from}-${q.to}+${a.from}-${a.to}`, piece, question, answer,
        kind: !question.endsHome && answer.endsHome ? 'question-answer' : 'goes-on',
        confidence: grid.supported ? 'sure' : 'unsure',
        because: [question.cut.reason, answer.cut.reason],
      });
    }
    return out;
  };
  const twos = candidates(two), fours = candidates(four);
  const qa = (p: Pair) => p.kind === 'question-answer';
  const order = [
    ...twos.filter((p) => p.confidence === 'sure' && qa(p)),
    ...fours.filter((p) => p.confidence === 'sure' && qa(p)),
    ...(two.supported ? twos.filter((p) => !qa(p)) : four.supported ? fours.filter((p) => !qa(p)) : []),
    // neither step supported: the two-bar questions and answers, unsure, for the sheet
    ...(!two.supported && !four.supported ? [...twos, ...fours].filter(qa) : []),
  ];
  const held = new Set<number>();
  const seen = new Set<string>();
  const pairs: Pair[] = [];
  for (const pair of order) {
    const bars = Array.from({ length: pair.answer.bars.to - pair.question.bars.from + 1 }, (_, i) => pair.question.bars.from + i);
    if (bars.some((b) => held.has(b))) continue;
    bars.forEach((b) => held.add(b));
    const letters = `${pair.question.letter}${pair.answer.letter}`;
    if (seen.has(letters)) continue;
    seen.add(letters);
    pairs.push(pair);
  }
  return pairs.sort((a, b) => a.question.bars.from - b.question.bars.from);
}

/** Rule 5: the meta file's pairs stand over the found ones, all sure; their kind is read from where each half ends. */
function overridden(spans: NonNullable<Chart['pairs']>, found: Analysis, piece: PieceId): Pair[] {
  return spans.map(({ question: q, answer: a }) => {
    const question = found.phrase({ from: q.startBar, to: q.endBar }), answer = found.phrase({ from: a.startBar, to: a.endBar });
    return {
      id: `${piece}@${q.startBar}-${q.endBar}+${a.startBar}-${a.endBar}`, piece, question, answer,
      kind: !question.endsHome && answer.endsHome ? 'question-answer' : 'goes-on',
      confidence: 'sure',
      because: ['override', 'override'],
    } satisfies Pair;
  });
}

/** The pairs play may use: the sure ones only (rule 4). */
export function pairsForPlay(chart: Chart, piece: PieceId): Pair[] {
  return pairsOf(chart, piece).filter((p) => p.confidence === 'sure');
}
