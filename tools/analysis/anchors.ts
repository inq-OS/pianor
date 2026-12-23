/**
 * Anchor pieces (core_08 rule 17, d359, program-difficulty section 5.4): well-known public-domain pieces with an expected
 * band in points and the sources of that band, in `content/anchors/anchors.json`, each with its own frozen score beside it.
 * In the Beginner grade a band comes from the steps of d138 read from what the piece holds; above it a band counts only
 * when two published graders agree. The check is `tests/content/anchors.test.ts`; `anchors-cli.ts` prints the report.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { difficultyOf, DIMENSIONS, type Dimension } from '../../src/core/difficulty';
import { readScore, type ReadResult } from './labelledSet';

/** The top of the Beginner grade in points (d157). */
export const BEGINNER_TOP = 20;

const range = z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]).refine(([a, b]) => a <= b, 'a range runs low to high');

const sourceSchema = z.object({
  /** A key of `scales`: who graded it. */
  grader: z.string().min(1),
  /** The grade as that grader writes it: "Level 3", "step 2". */
  grade: z.string().min(1),
  /** The grade mapped onto the points, by the grader's scale. */
  points: range,
  /** Where it was read; required for every grader but the game's own steps. */
  url: z.url().optional(),
  page: z.int().min(1).optional(),
  /** The grade is of the whole work the piece is a part of: it sets the band, and the stars leave it out (core_08 rule 26). */
  whole: z.literal(true).optional(),
  /** What the grade rests on: a list in a syllabus, what the piece holds. */
  why: z.string().min(1),
});

export const anchorsFileSchema = z.object({
  schemaVersion: z.literal(1),
  /** Each grader's scale: its name, the points one of its steps spans, and how it maps onto the points. */
  scales: z.record(z.string(), z.object({ name: z.string().min(1), step: z.number().positive(), mapping: z.string().optional() })),
  /** How many anchors above the Beginner grade must land inside their bands: raised as they land, never lowered. */
  ratchet: z.int().min(0),
  anchors: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9-]+$/),
      title: z.string().min(1),
      /** The anchor's score: a piece folder, relative to the repository. */
      piece: z.string().min(1),
      band: z.object({ min: z.number().min(1).max(100), max: z.number().min(1).max(100) }),
      /** How it is hard, so the anchors of one point differ in kind. */
      kind: z.string().min(1),
      /** Set when the piece landed outside its band: why (which dimension differs, and whether a feature is missing, the label wrong or the score misread). Such an entry is a candidate: printed, never checked, and the test keeps it outside. */
      outlier: z.string().min(1).optional(),
      sources: z.array(sourceSchema).min(1),
    }),
  ),
});
export type AnchorsFile = z.infer<typeof anchorsFileSchema>;
export type Anchor = AnchorsFile['anchors'][number];
type Source = Anchor['sources'][number];

export function readAnchorsFile(path: string): AnchorsFile {
  return anchorsFileSchema.parse(JSON.parse(readFileSync(path, 'utf-8')));
}

/** The game's own steps (d138): a band from them is only for the Beginner grade. */
const OWN = 'd138';

/** Two sources from different graders whose points lie within one step of the coarser grader. */
function agree(a: Source, b: Source, file: AnchorsFile): boolean {
  if (a.grader === b.grader) return false;
  const step = Math.max(file.scales[a.grader]?.step ?? 0, file.scales[b.grader]?.step ?? 0);
  const gap = Math.max(0, a.points[0] - b.points[1], b.points[0] - a.points[1]);
  return gap <= step;
}

/**
 * Whether an entry is an anchor yet or only a candidate, with why: in the Beginner grade it needs the steps of d138;
 * above it two published graders that agree; an entry marked `outlier` landed outside its band and waits for the scorer
 * or the label to change. A candidate is printed but never checked.
 */
export function standing(anchor: Anchor, file: AnchorsFile): { counted: boolean; why: string } {
  if (anchor.outlier) return { counted: false, why: `outlier: ${anchor.outlier}` };
  if (anchor.band.max <= BEGINNER_TOP) {
    return anchor.sources.some((s) => s.grader === OWN) ? { counted: true, why: 'Beginner, by the steps of d138' } : { counted: false, why: 'a Beginner band needs the steps of d138' };
  }
  const graders = anchor.sources.filter((s) => s.grader !== OWN);
  for (let i = 0; i < graders.length; i++) for (let j = i + 1; j < graders.length; j++) if (agree(graders[i]!, graders[j]!, file)) return { counted: true, why: `${graders[i]!.grader} and ${graders[j]!.grader} agree` };
  const names = [...new Set(graders.map((s) => s.grader))];
  return { counted: false, why: names.length < 2 ? `one grader (${names.join('') || 'none'}): a second is needed` : `the graders disagree (${names.join(', ')})` };
}

/** The band an anchor of d138 step N must have: its points and one step either side (AX-3 provisional). */
export function stepBand(step: number): { min: number; max: number } {
  return { min: Math.max(1, 2 * step - 3), max: 2 * step + 2 };
}

/**
 * Problems in the file itself: unknown graders, a source apart from its band, a grader other than ours with no address,
 * a Beginner band with no step of d138 or wider or narrower than its step allows.
 */
export function fileProblems(file: AnchorsFile): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const a of file.anchors) {
    if (ids.has(a.id)) out.push(`${a.id}: named twice`);
    ids.add(a.id);
    if (a.band.min > a.band.max) out.push(`${a.id}: the band runs high to low`);
    for (const s of a.sources) {
      if (!file.scales[s.grader]) out.push(`${a.id}: no scale for grader ${s.grader}`);
      if (s.grader !== OWN && !s.url) out.push(`${a.id}: ${s.grader} has no address it was read at`);
      if (s.points[1] < a.band.min || s.points[0] > a.band.max) out.push(`${a.id}: ${s.grader} ${s.grade} lies outside the band`);
    }
    if (a.band.max <= BEGINNER_TOP) {
      const own = a.sources.find((s) => s.grader === OWN);
      const step = own ? Number(/^step (\d+)$/.exec(own.grade)?.[1]) : Number.NaN;
      const want = stepBand(step);
      if (!own) out.push(`${a.id}: a Beginner band needs a step of d138`);
      else if (!(step >= 1 && step <= 10)) out.push(`${a.id}: d138 grade is not "step 1" to "step 10"`);
      else if (a.band.min !== want.min || a.band.max !== want.max) out.push(`${a.id}: the band of step ${step} is ${want.min} to ${want.max}`);
    }
  }
  return out;
}

/** One entry scored against its band. */
export interface AnchorResult {
  id: string;
  band: { min: number; max: number };
  counted: boolean;
  why: string;
  /** The estimator's points; null when the score cannot be read. */
  points: number | null;
  inside: boolean;
  /** The dimension that adds most to the score: what the scorer finds hard in it. */
  top: Dimension | null;
  reason?: string;
}

/** Score every entry of the file; `root` is the repository, the pieces' paths are relative to it. */
export function checkAnchors(file: AnchorsFile, root: string, read: (path: string) => ReadResult = readScore): AnchorResult[] {
  return file.anchors.map((a) => {
    const { counted, why } = standing(a, file);
    const r = read(join(root, a.piece));
    if (!r.ok) return { id: a.id, band: a.band, counted, why, points: null, inside: false, top: null, reason: r.reason };
    const d = difficultyOf(r.chart);
    const top = DIMENSIONS.reduce((best, x) => (d.parts[x] > d.parts[best] ? x : best));
    return { id: a.id, band: a.band, counted, why, points: d.points, inside: d.points >= a.band.min && d.points <= a.band.max, top };
  });
}

/** The report `anchors-cli.ts` prints. */
export function anchorReport(results: readonly AnchorResult[], ratchet: number): string[] {
  const counted = results.filter((r) => r.counted);
  const beginner = counted.filter((r) => r.band.max <= BEGINNER_TOP);
  const above = counted.filter((r) => r.band.max > BEGINNER_TOP);
  const line = (r: AnchorResult) =>
    `  ${r.inside ? 'in ' : 'OUT'} ${r.id}: ${r.points ?? 'unread'} points, band ${r.band.min} to ${r.band.max}${r.top ? `, most from ${r.top}` : ''}${r.reason ? ` (${r.reason})` : ''}; ${r.why}`;
  return [
    `Anchors in the Beginner grade: ${beginner.filter((r) => r.inside).length} of ${beginner.length} inside their bands (every one must be).`,
    ...beginner.map(line),
    `Anchors above it: ${above.filter((r) => r.inside).length} of ${above.length} inside (the ratchet holds ${ratchet}).`,
    ...above.map(line),
    `Candidates, not checked: ${results.length - counted.length}.`,
    ...results.filter((r) => !r.counted).map(line),
    '',
    'Nothing written.',
  ];
}
