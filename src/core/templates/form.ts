/**
 * The question-and-answer form and its cadences (core_21 rule 6, program-difficulty 4.6 item 2): each pair of a piece
 * (core_18) read as a form (bars per phrase, the answer opening with the question's first bar or not) and as the cadence of
 * each phrase, its last two notes in degrees of the scale. Names are the shapes, as for cells and figures.
 */
import type { Chart } from '../chart';
import { keyAt, tonicStep } from '../chart/key.ts';
import { melodyOf, pairsOf, type Phrase } from '../phrases';
import type { Cadence, Form } from './schema.ts';

export type Opening = 'repeated' | 'new';
export type Role = 'question' | 'answer';

export function formIdOf(bars: 2 | 4, opening: Opening): string {
  return `qa-${bars}-${opening}`;
}

export function cadenceIdOf(role: Role, degrees: readonly [number, number]): string {
  return `cad-${role === 'question' ? 'q' : 'a'}-${degrees[0]}-${degrees[1]}`;
}

export interface PairShape {
  /** The question's first bar as written, 1 the first bar of the chart (as `barShapes` counts). */
  readonly question: number;
  readonly form: string;
  /** The question's cadence and the answer's, each with the phrase's last bar; null where the phrase has under two notes. */
  readonly cadences: readonly [{ id: string; bar: number } | null, { id: string; bar: number } | null];
}

const STEPS = 'CDEFGAB';

/** The last two notes of a phrase in the melody, top note of each onset, as degrees of the key at each (1 the home note). */
function cadenceOf(chart: Chart, melody: string, phrase: Phrase, role: Role): { id: string; bar: number } | null {
  const onsets = new Map<number, Chart['notes'][number]>();
  for (const n of chart.notes) {
    if (n.track !== melody || n.voice !== 1 || n.bar < phrase.bars.from || n.bar > phrase.bars.to) continue;
    const at = onsets.get(n.tick);
    if (!at || n.midi > at.midi) onsets.set(n.tick, n);
  }
  const last = [...onsets.entries()].sort((a, b) => a[0] - b[0]).slice(-2).map(([, n]) => n);
  if (last.length < 2) return null;
  const degree = (n: Chart['notes'][number]) => {
    const key = keyAt(chart.keyMap, n.tick);
    return ((STEPS.indexOf(n.spelling.step) - STEPS.indexOf(tonicStep(key.fifths, key.mode)) + 7) % 7) + 1;
  };
  return { id: cadenceIdOf(role, [degree(last[0]!), degree(last[1]!)]), bar: phrase.bars.to + 1 };
}

/** The first full bar of a phrase (a pick-up joined to the first phrase is passed over). */
const firstFull = (chart: Chart, phrase: Phrase) => {
  const [first, second] = chart.bars;
  const pickup = !!first && !!second && first.endTick - first.startTick < second.endTick - second.startTick;
  return phrase.bars.from === 0 && pickup ? 1 : phrase.bars.from;
};

/** The melody's notes of a bar, relative to its start: two bars with the same are the same bar of music. */
function barNotes(chart: Chart, melody: string, index: number): string {
  const start = chart.bars[index]!.startTick;
  return chart.notes.filter((n) => n.track === melody && n.bar === index).map((n) => `${n.tick - start}:${n.dur}:${n.midi}`).sort().join(',');
}

/** Each question-and-answer pair of a piece as its form and its two cadences. */
export function pairShapes(chart: Chart, piece: string): PairShape[] {
  const melody = melodyOf(chart);
  if (!melody) return [];
  return pairsOf(chart, piece).filter((p) => p.kind === 'question-answer').map(({ question, answer }) => {
    const opening = barNotes(chart, melody, firstFull(chart, question));
    const repeated = opening !== '' && opening === barNotes(chart, melody, answer.bars.from);
    const bars = (answer.bars.to - answer.bars.from + 1) as 2 | 4;
    return {
      question: question.bars.from + 1,
      form: formIdOf(bars, repeated ? 'repeated' : 'new'),
      cadences: [cadenceOf(chart, melody, question, 'question'), cadenceOf(chart, melody, answer, 'answer')],
    };
  });
}

export interface FormRepository {
  readonly forms: readonly Form[];
  readonly cadences: readonly Cadence[];
}

export interface PairReflection {
  readonly pairs: readonly { question: number; form: string | null; cadences: readonly [string | null, string | null] }[];
  /** How many pairs were read, the share whose form matched, and the share of their cadences that matched (0 when none). */
  readonly share: { pairs: number; forms: number; cadences: number };
}

/** Reflection of the pairs (rule 6): each pair matched to the form and the cadences of the repository that are its shape. */
export function reflectPairs(chart: Chart, piece: string, repo: FormRepository): PairReflection {
  const forms = new Set(repo.forms.map((f) => f.id));
  const cadences = new Set(repo.cadences.map((c) => c.id));
  const match = (c: { id: string } | null) => (c && cadences.has(c.id) ? c.id : null);
  const pairs = pairShapes(chart, piece).map((p) => ({
    question: p.question,
    form: forms.has(p.form) ? p.form : null,
    cadences: [match(p.cadences[0]), match(p.cadences[1])] as const,
  }));
  const n = pairs.length;
  return {
    pairs,
    share: {
      pairs: n,
      forms: n ? pairs.filter((p) => p.form).length / n : 0,
      cadences: n ? pairs.flatMap((p) => p.cadences).filter((c) => c).length / (2 * n) : 0,
    },
  };
}
