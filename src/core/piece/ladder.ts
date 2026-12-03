/**
 * The difficulty ladder (ft_1_49): a character's level is a rung, a band of the estimator's score that no neighbouring
 * rung touches, with a new skill of its own and limits for its bars, so neither length nor one hard bar lifts a piece.
 * The rungs are content (`content/challenge/ladder.json`). Pure.
 */
import { z } from 'zod';
import { PPQ, type Chart } from '../chart';
import { lengthKind, type Difficulty } from './difficulty';

export const SKILLS = ['skips', 'eighths', 'handsTogether', 'movingHands', 'shift', 'accidental', 'independentHands', 'dotted', 'keySignature', 'wideRange'] as const;
export type Skill = (typeof SKILLS)[number];

const skill = z.enum(SKILLS);
const rungSchema = z.object({
  rung: z.int().positive(),
  min: z.number().nonnegative(),
  max: z.number().positive(),
  introduces: z.array(skill),
  needs: z.array(z.object({ of: z.array(skill).min(1), atLeast: z.int().positive() })),
});
export type Rung = z.infer<typeof rungSchema>;

const ladderSchema = z
  .object({ schemaVersion: z.literal(1), note: z.string().optional(), rungs: z.array(rungSchema).min(1) })
  .superRefine((ladder, ctx) => {
    ladder.rungs.forEach((r, i) => {
      const below = ladder.rungs[i - 1];
      const fail = (message: string) => ctx.addIssue({ code: 'custom', message: `rung ${r.rung}: ${message}` });
      if (r.rung !== i + 1) fail(`rungs are numbered 1, 2, 3 in order, expected ${i + 1}`);
      if (r.max <= r.min) fail('its band is empty');
      if (below && r.min <= below.max) fail('its band must start clearly above the rung below');
    });
  });
export type Ladder = z.infer<typeof ladderSchema>;

/** Validate the ladder file; throws naming the rung that is wrong. */
export function parseLadder(raw: unknown): Ladder {
  const parsed = ladderSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`ladder: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
  return parsed.data;
}

/** The skills the notes the student plays ask for. */
export function skillsOf(chart: Chart, difficulty: Difficulty): Set<Skill> {
  const hands = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t.hand ?? t.id]));
  const notes = chart.notes.filter((n) => hands.has(n.track));
  const found = new Set<Skill>();
  const some = (test: (f: Difficulty['bars'][number]['features']) => boolean) => difficulty.bars.some((b) => test(b.features));
  if (some((f) => f.leapPoints > 0)) found.add('skips');
  if (some((f) => f.handsTogether > 0)) found.add('handsTogether');
  if (some((f) => f.shifts > 0)) found.add('shift');
  if (some((f) => f.accidentals > 0)) found.add('accidental');
  if (difficulty.piece.keySignature > 0) found.add('keySignature');
  if (notes.some((n) => n.dur < PPQ)) found.add('eighths');
  if (notes.some((n) => n.dur < 2 * PPQ && lengthKind(n.dur) === 'dotted')) found.add('dotted');

  // When each hand starts something in each bar.
  const onsets = chart.bars.map(() => new Map<string, Set<number>>());
  for (const n of notes) {
    const bar = onsets[n.bar]!;
    const hand = hands.get(n.track)!;
    bar.set(hand, (bar.get(hand) ?? new Set<number>()).add(n.tick));
  }
  for (const [index, bar] of onsets.entries()) {
    // Hands that only take turns inside a bar are not moving together.
    if (bar.size < 2 || !((difficulty.bars[index]?.features.handsTogether ?? 0) > 0)) continue;
    const [a, b] = [...bar.values()] as [Set<number>, Set<number>];
    if (a.size < 2 || b.size < 2) continue;
    found.add('movingHands');
    if ([...a].some((t) => !b.has(t)) && [...b].some((t) => !a.has(t))) found.add('independentHands');
  }
  for (const hand of new Set(hands.values())) {
    const midis = notes.filter((n) => hands.get(n.track) === hand).map((n) => n.midi);
    if (midis.length > 0 && Math.max(...midis) - Math.min(...midis) > 12) found.add('wideRange');
  }
  return found;
}

export type Fit = { fits: true } | { fits: false; side: 'below' | 'above' | 'inside'; why: string[] };

/** Whether a scored piece or passage fits a rung; if not, where its score lies and every reason. */
export function fitsRung(chart: Chart, difficulty: Difficulty, ladder: Ladder, number: number): Fit {
  const rung = ladder.rungs.find((r) => r.rung === number);
  if (!rung) throw new Error(`ladder: there is no rung ${number}`);
  const why: string[] = [];
  const side = difficulty.score < rung.min ? 'below' : difficulty.score >= rung.max ? 'above' : 'inside';
  if (side !== 'inside') why.push(`score ${difficulty.score} is ${side} the band ${rung.min} to ${rung.max}`);
  const has = skillsOf(chart, difficulty);
  for (const need of rung.needs) {
    if (need.of.filter((s) => has.has(s)).length < need.atLeast) why.push(`new skill missing: ${need.atLeast} of ${need.of.join(', ')}`);
  }
  const higher = ladder.rungs.filter((r) => r.rung > number).flatMap((r) => r.introduces).filter((s) => has.has(s));
  if (higher.length > 0) why.push(`asks for a higher rung's skill: ${higher.join(', ')}`);
  const played = difficulty.bars.filter((b) => b.features.presses > 0);
  const over = played.filter((b) => b.score > rung.max);
  if (over.length > 0) why.push(`bar ${over.map((b) => b.printed).join(', ')} over the top of ${rung.max}`);
  const near = played.filter((b) => b.score >= rung.min / 2).length;
  if (near * 2 < played.length) why.push(`fewer than half the bars score ${rung.min / 2} or more`);
  return why.length === 0 ? { fits: true } : { fits: false, side, why };
}

/** One line for the people who check pieces: the rung a piece fits, between which two it falls, or why it fits none. */
export function placeOnLadder(chart: Chart, difficulty: Difficulty, ladder: Ladder): string {
  const fit = ladder.rungs.find((r) => fitsRung(chart, difficulty, ladder, r.rung).fits);
  if (fit) return `rung ${fit.rung}`;
  const inside = ladder.rungs.find((r) => difficulty.score >= r.min && difficulty.score < r.max);
  if (inside) {
    const result = fitsRung(chart, difficulty, ladder, inside.rung);
    return `no rung (score of rung ${inside.rung}; ${result.fits ? '' : result.why.join('; ')})`;
  }
  const above = ladder.rungs.find((r) => difficulty.score < r.min);
  return above ? `between rungs ${above.rung - 1} and ${above.rung}` : `above rung ${ladder.rungs.length}`;
}
