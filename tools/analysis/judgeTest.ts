/**
 * The hidden test of a judge of music (core_25 rule 7). Real passages come in pairs of boards: a passage stands as written on one
 * board and spoiled on the other, so no board shows a passage twice; harmless copies are mixed in. The judge reads one board at
 * a time and marks each tune FINE, WEAK or REFUSE; the key, which says what was done to which, is kept away from it.
 */
import { z } from 'zod';
import type { Chart } from '../../src/core/chart/index.ts';
import { aboutEnd, factSheet, FACTS_LEGEND, findingLines, type FindingRates, readMusic } from '../../src/core/musicality/index.ts';
import { Random } from '../../src/core/random.ts';
import { compilePiece } from '../../src/core/piece/compile.ts';
import { boardAbc, type Mark } from './boardControls.ts';
import { harmless, HARMLESS_KINDS, spoil, SPOIL_KINDS, SPOILS, type SpoilKind } from './spoils.ts';

/** A real passage: its style (book, folk, romantic, jazz) and where it is from, which only the key says. */
export interface Passage {
  readonly style: string;
  readonly from: string;
  readonly chart: Chart;
  /** The piece goes on after the last bar shown; the board says so, for a cut end is no ending. */
  readonly cut?: boolean;
}

const entrySchema = z.object({ id: z.string(), from: z.string(), style: z.string(), done: z.enum(['real', ...HARMLESS_KINDS, ...SPOIL_KINDS]) });
const judgeKeySchema = z.object({ schemaVersion: z.literal(1), board: z.string(), tunes: z.array(entrySchema) });
export type JudgeKey = z.infer<typeof judgeKeySchema>;
export type JudgeEntry = JudgeKey['tunes'][number];

export function parseJudgeKey(raw: unknown): JudgeKey {
  return judgeKeySchema.parse(raw);
}

/** The tunes one reader marks in one go: past this a reader begins to pass everything (rule 7). */
export const READ_AT_ONCE = 14;

/** A tune as a board shows it: nothing of where it is from or what was done to it. */
export interface BoardTune {
  readonly id: string;
  readonly style: string;
  readonly cut: boolean;
  readonly abc: string;
  readonly chart: Chart;
}

/** A board in parts of `READ_AT_ONCE` tunes, each for a reader of its own. */
export interface JudgeBoard {
  readonly key: JudgeKey;
  /** The tunes as ABC, each under its id: all a reviewer without the facts reads. */
  readonly sheets: readonly string[];
  /** The same tunes, each followed by its facts and findings. */
  readonly facts: readonly string[];
  /** The same tunes for a page that plays them (`judgePage.ts`). */
  readonly parts: readonly (readonly BoardTune[])[];
}

/** Harmless copies a board holds, as a share of its passages. */
const HARMLESS_SHARE = 0.11;

/** A pair of boards from `passages`: `counts` says how many of each style, `kinds` which spoils, each used about as often. */
export function judgeBoards(passages: readonly Passage[], counts: Readonly<Record<string, number>>, kinds: readonly SpoilKind[], seed: string, rates?: FindingRates): [JudgeBoard, JudgeBoard] {
  const random = new Random(`judge#${seed}`);
  const used = new Map<SpoilKind, number>(kinds.map((k) => [k, 0]));
  const pieces = new Set<string>();
  const sides: Shown[][] = [[], []];
  let taken = 0;
  for (const [style, count] of Object.entries(counts)) {
    const extra = Math.max(1, Math.round(count * HARMLESS_SHARE)) * 2;
    let [pairs, copies] = [0, 0];
    for (const p of random.shuffle(passages.filter((o) => o.style === style))) {
      const piece = p.from.split(' ')[0]!;
      if (pieces.has(piece)) continue;
      if (copies < extra) {
        // The kinds in turn; where one cannot be made of this passage (a passing note in a tune with ties), the next.
        const made = HARMLESS_KINDS.map((_, i) => HARMLESS_KINDS[(copies + i) % HARMLESS_KINDS.length]!).flatMap((kind) => {
          const chart = harmless(kind, p.chart, random);
          return chart && boardAbc(chart) !== null ? [{ kind, chart }] : [];
        })[0];
        if (!made) continue;
        sides[copies % 2]!.push({ entry: { from: p.from, style, done: made.kind }, chart: made.chart, cut: p.cut });
        copies++;
      } else if (pairs < count) {
        const made = leastUsed(used, random).flatMap((kind) => {
          const chart = spoil(kind, p.chart, random, style);
          return chart && boardAbc(chart) !== null ? [{ kind, chart }] : [];
        })[0];
        if (!made) continue;
        used.set(made.kind, used.get(made.kind)! + 1);
        sides[taken % 2]!.push({ entry: { from: p.from, style, done: 'real' }, chart: p.chart, cut: p.cut });
        sides[1 - (taken % 2)]!.push({ entry: { from: p.from, style, done: made.kind }, chart: made.chart, cut: p.cut });
        pairs++;
        taken++;
      } else break;
      pieces.add(piece);
    }
    if (pairs < count) throw new Error(`only ${pairs} of ${count} ${style} passages can be spoiled`);
  }
  return [board(random.shuffle(sides[0]!), `${seed}-a`, rates), board(random.shuffle(sides[1]!), `${seed}-b`, rates)];
}

/** The kinds from the least used, ties in a mixed order. */
const leastUsed = (used: ReadonlyMap<SpoilKind, number>, random: Random): SpoilKind[] => random.shuffle([...used.keys()]).sort((a, b) => used.get(a)! - used.get(b)!);

interface Shown {
  readonly entry: Omit<JudgeEntry, 'id'>;
  readonly chart: Chart;
  readonly cut: boolean | undefined;
}

function board(tunes: readonly Shown[], name: string, rates?: FindingRates): JudgeBoard {
  const shown = tunes.map((t, i) => ({ ...t, id: `p${String(i + 1).padStart(2, '0')}`, abc: boardAbc(t.chart)!.trim() }));
  const text = (t: (typeof shown)[number]) => `== ${t.id} (${t.entry.style}${t.cut ? ', cut after its last bar here' : ''}) ==\n${t.chart.chords ? `Chords, bar by bar: ${t.chart.chords}\n` : ''}${t.abc}\n`;
  const parts = Array.from({ length: Math.ceil(shown.length / READ_AT_ONCE) }, (_, i) => shown.slice(i * READ_AT_ONCE, (i + 1) * READ_AT_ONCE));
  return {
    key: { schemaVersion: 1, board: name, tunes: shown.map(({ id, entry }) => ({ id, ...entry })) },
    sheets: parts.map((part) => part.map(text).join('\n')),
    parts: parts.map((part) => part.map(({ id, entry, cut, abc, chart }) => ({ id, style: entry.style, cut: cut === true, abc, chart }))),
    facts: parts.map((part) => `${FACTS_LEGEND}\n\n${part.map((t) => `${text(t)}${factsText(t.chart, rates, t.entry.style, undefined, t.cut)}\n`).join('\n')}`),
  };
}

/** Where the shares of real passages holding each finding are kept (rule 5). */
export const RATES_FILE = 'content/bank/musicality-rates.json';

/** A tune that is only ABC text, with no meta file yet: a draft, or one from a board. */
export function looseAbc(text: string): { chart: Chart | null; errors: string[] } {
  const hands = (['RH', 'LH'] as const).filter((hand) => new RegExp(`^V: *${hand}\\b`, 'm').test(text));
  const meta = { id: 'loose', title: 'Loose', level: 1, status: 'draft', hands: hands.length > 0 ? hands : ['RH'], phrases: [], source: 'unknown', license: 'unknown', generator: { kind: 'loose' } };
  const { chart, diagnostics } = compilePiece({ abc: text, meta: JSON.stringify(meta), abcFile: 'the tune' });
  return { chart, errors: diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.file}${d.line === undefined ? '' : `:${d.line}`}: ${d.message}`) };
}

/** The facts of a passage and the places to look at again, as a reviewer reads them: all of it, or `bars` (0-based) in their place in the whole. The end of a `cut` piece is not its own, so nothing is said of it. */
export function factsText(chart: Chart, rates?: FindingRates, style?: string, bars: readonly [number, number] = [0, chart.bars.length - 1], cut = false): string {
  const read = readMusic(chart, style);
  const lines = findingLines(read, read.findings.filter((f) => f.bar >= bars[0] && f.bar <= bars[1] && !(cut && aboutEnd(f.kind))), rates, style);
  return `FACTS: ${factSheet(read, ...bars)}\nLOOK AGAIN: ${lines.length === 0 ? 'nothing found' : `\n${lines.join('\n')}`}`;
}

export interface JudgeScore {
  /** Real passages and harmless copies, and how many were let through (FINE), and not refused. */
  readonly good: number;
  readonly passed: number;
  readonly kept: number;
  readonly spoiled: number;
  /** Spoiled copies not marked FINE, and those refused. */
  readonly caught: number;
  readonly refused: number;
  readonly unmarked: number;
  readonly byKind: Readonly<Record<string, { right: number; of: number }>>;
  readonly byStyle: Readonly<Record<string, { passed: number; good: number; caught: number; spoiled: number }>>;
}

export const isSpoil = (done: JudgeEntry['done']): done is SpoilKind => (SPOIL_KINDS as readonly string[]).includes(done);

/** One judge's marks over the boards it read: right is a good tune marked FINE, a spoiled one marked anything else. */
export function scoreJudge(boards: readonly { key: JudgeKey; marks: ReadonlyMap<string, Mark> }[]): JudgeScore {
  const byKind: Record<string, { right: number; of: number }> = {};
  const byStyle: Record<string, { passed: number; good: number; caught: number; spoiled: number }> = {};
  const total = { good: 0, passed: 0, kept: 0, spoiled: 0, caught: 0, refused: 0, unmarked: 0 };
  for (const { key, marks } of boards) {
    for (const t of key.tunes) {
      const mark = marks.get(t.id);
      if (mark === undefined) {
        total.unmarked++;
        continue;
      }
      const bad = isSpoil(t.done);
      const right = bad ? mark !== 'fine' : mark === 'fine';
      const kind = (byKind[t.done] ??= { right: 0, of: 0 });
      const style = (byStyle[t.style] ??= { passed: 0, good: 0, caught: 0, spoiled: 0 });
      kind.of++;
      if (right) kind.right++;
      if (bad) {
        total.spoiled++;
        style.spoiled++;
        if (right) {
          total.caught++;
          style.caught++;
        }
        if (mark === 'refuse') total.refused++;
      } else {
        total.good++;
        style.good++;
        if (right) {
          total.passed++;
          style.passed++;
        }
        if (mark !== 'refuse') total.kept++;
      }
    }
  }
  return { ...total, byKind, byStyle };
}

export function scoreText(name: string, s: JudgeScore): string {
  const share = (a: number, b: number) => `${a} of ${b} (${b === 0 ? 0 : Math.round((100 * a) / b)}%)`;
  const grade = (g: 'subtle' | 'gross') => {
    const of = SPOIL_KINDS.filter((k) => SPOILS[k].grade === g).map((k) => s.byKind[k] ?? { right: 0, of: 0 });
    return share(of.reduce((n, k) => n + k.right, 0), of.reduce((n, k) => n + k.of, 0));
  };
  return [
    `${name}: good tunes passed ${share(s.passed, s.good)}, not refused ${share(s.kept, s.good)}; spoiled caught ${share(s.caught, s.spoiled)}, refused ${share(s.refused, s.spoiled)}; subtle ${grade('subtle')}, gross ${grade('gross')}${s.unmarked ? `; ${s.unmarked} unmarked` : ''}`,
    `  by kind: ${Object.entries(s.byKind).map(([k, v]) => `${k} ${v.right}/${v.of}`).join(', ')}`,
    `  by style: ${Object.entries(s.byStyle).map(([k, v]) => `${k} passed ${v.passed}/${v.good} caught ${v.caught}/${v.spoiled}`).join(', ')}`,
  ].join('\n');
}
