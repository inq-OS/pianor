/**
 * First sight's rules as data (content/trainer/sight.json, ft_1_49): the frame a student starts at, the limits of a frame,
 * the staircase's lines and the baseline set. Every number is AX-3 provisional (the file's note says so).
 */
import { z } from 'zod';

const share = z.number().min(0).max(1);
const line = z.object({ need: z.int().positive(), of: z.int().positive() }).refine((l) => l.need <= l.of, 'need is at most of');

export const sightRulesSchema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  start: z.object({ level: z.int().positive(), bars: z.int().positive(), bpm: z.int().positive() }),
  /** A passage is two phrases of two bars or of four, as the phrase generator writes them. */
  bars: z.object({ min: z.int().positive(), max: z.int().positive(), step: z.int().positive() }),
  /** The most bars where a focus has a longer tune, by its `focusId`: the twelve bars of a blues (ft_1_58 rule 4a). */
  longest: z.record(z.string(), z.int().positive()).optional(),
  bpm: z.object({ min: z.int().positive(), max: z.int().positive(), step: z.int().positive() }),
  /** A step up after `need` of the latest `of` counted passages at a frame reached both shares. */
  up: line.and(z.object({ rightOnTime: share, pulse: share })),
  /** A step down after `need` of the latest `of` were under this share right on time. */
  down: line.and(z.object({ rightOnTime: share })),
  /** The reading baseline (ft_1_49): this many passages, offered again after this many days. */
  baseline: z.object({ passages: z.int().positive(), againAfterDays: z.int().positive() }),
});

export type SightRules = z.infer<typeof sightRulesSchema>;

/** The rules while the student reads in this focus (`focusId`). */
export function rulesFor(rules: SightRules, focus: string): SightRules {
  const max = rules.longest?.[focus];
  return max === undefined ? rules : { ...rules, bars: { ...rules.bars, max } };
}

export function parseSightRules(raw: unknown): SightRules {
  return sightRulesSchema.parse(raw);
}
