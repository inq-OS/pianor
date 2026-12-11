/**
 * Phrases and pairs (core_18 rules 1 to 4): a piece cut where it breathes, into phrases of two or four bars, and each phrase
 * that ends away from the home note paired with the next one of its length that ends on it, as a question and its answer.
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

export type CutReason = 'part' | 'rest' | 'longNote' | 'override';
export type Confidence = 'sure' | 'unsure';

export interface Phrase {
  readonly piece: PieceId;
  readonly bars: BarSpan;
  /** Equal phrases share a letter, A the first met (rule 3). */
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
  if (last?.tieNext || notes.some((n) => n.tick === lastTick && n.tieNext)) return { cut: null, last };
  const restAfter = chart.rests
    .filter((r) => r.track === melody && r.voice === 1 && r.bar === index && r.tick > lastTick)
    .reduce((sum, r) => sum + r.dur, 0);
  const lastIsLong = last !== null && notes.filter((n) => n.tick === lastTick).every((n) => n.dur >= LONG_NOTE_PULSES * pulse);
  const offset = last ? last.tick - bar.startTick : 0;
  const pulses = Math.round(ticksPerBar(meter, chart.ppq) / pulse);
  const strong = offset === 0 || (pulses === 4 && offset === 2 * pulse);
  if (restAfter >= REST_PULSES * pulse) return { cut: { reason: 'rest', sure: true }, last };
  if (partEnds.has(index)) return { cut: { reason: 'part', sure: true }, last };
  if (lastIsLong) return { cut: { reason: 'longNote', sure: strong }, last };
  if (index === chart.bars.length - 1) return { cut: { reason: 'part', sure: true }, last };
  return { cut: null, last };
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

/** Rule 1: the phrases of a piece, in order. A stretch between cuts that cannot make two or four bars is left out. */
export function phrasesOf(chart: Chart, piece: PieceId): Phrase[] {
  const melody = melodyOf(chart);
  if (!melody) return [];
  const partEnds = new Set(chart.phrases.map((p) => p.endBar));
  const ends = chart.bars.map((_, index) => barEnd(chart, melody, index, partEnds));
  const pickup = hasPickup(chart);
  // Stretches between cuts, in full bars; a pick-up belongs to the first stretch and is not counted.
  const stretches: { from: number; to: number }[] = [];
  let from = 0;
  ends.forEach((end, index) => {
    if (!end.cut) return;
    if (pickup && index === 0) return;
    stretches.push({ from, to: index });
    from = index + 1;
  });
  const length = (s: { from: number; to: number }) => s.to - s.from + 1 - (pickup && s.from === 0 ? 1 : 0);
  const spans: BarSpan[] = [];
  for (let i = 0; i < stretches.length; i++) {
    let span = stretches[i]!;
    // A stretch of one or three bars joins the next while that keeps it at four bars or fewer (never a cut inside a two-bar phrase).
    while (length(span) < 4 && ![2, 4].includes(length(span)) && i + 1 < stretches.length && length({ from: span.from, to: stretches[i + 1]!.to }) <= 4) {
      span = { from: span.from, to: stretches[++i]!.to };
    }
    if (length(span) === 2 || length(span) === 4) spans.push(span);
  }
  const letters = new Map<string, string>();
  return spans.map((bars) => {
    const sig = `${length(bars)}|${signature(chart, bars)}`;
    if (!letters.has(sig)) letters.set(sig, LETTERS[letters.size % LETTERS.length]!);
    const end = ends[bars.to]!;
    // The phrase's last note: from the last bar of the span that has one (a phrase may end with a bar of rest).
    const last = ends.slice(bars.from, bars.to + 1).map((e) => e.last).filter((n) => n !== null).at(-1);
    return { piece, bars, letter: letters.get(sig)!, endsHome: last ? endsHome(chart, last) : false, cut: end.cut! };
  });
}

/** Rules 2 to 4: consecutive phrases of equal length, the first ending away from home and the second on it; each pair once. */
export function pairsOf(chart: Chart, piece: PieceId): Pair[] {
  const phrases = phrasesOf(chart, piece);
  const pairs: Pair[] = [];
  const seen = new Set<string>();
  const barsOf = (p: Phrase) => p.bars.to - p.bars.from;
  for (let i = 0; i + 1 < phrases.length; i++) {
    const question = phrases[i]!;
    const answer = phrases[i + 1]!;
    if (question.bars.to + 1 !== answer.bars.from) continue;
    if (question.endsHome || !answer.endsHome) continue;
    const pickupInQuestion = question.bars.from === 0 && hasPickup(chart) ? 1 : 0;
    if (barsOf(question) - pickupInQuestion !== barsOf(answer)) continue;
    i++;
    const letters = `${question.letter}${answer.letter}`;
    if (seen.has(letters)) continue;
    seen.add(letters);
    pairs.push({
      id: `${piece}@${question.bars.from}-${question.bars.to}+${answer.bars.from}-${answer.bars.to}`,
      piece,
      question,
      answer,
      confidence: question.cut.sure && answer.cut.sure ? 'sure' : 'unsure',
      because: [question.cut.reason, answer.cut.reason],
    });
  }
  return pairs;
}

/** The pairs play may use: the sure ones only (rule 4). */
export function pairsForPlay(chart: Chart, piece: PieceId): Pair[] {
  return pairsOf(chart, piece).filter((p) => p.confidence === 'sure');
}
