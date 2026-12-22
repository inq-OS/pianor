import { LEARNER_THEORIES, type DrillTrial, type LearnerTheory, type LevelTrial, type LevelTrialRow } from '../../src/core/autoplay';

/** The report of the learners' trials (ft_1_71): per question one table, a column a theory, and what the three say together. */
export interface TrialReport {
  readonly setup: { readonly learners: number; readonly seed: number; readonly days: number; readonly away: number; readonly back: number };
  readonly levels: readonly LevelTrial[];
  readonly drill?: DrillTrial;
}

const one = (v: number) => v.toFixed(1);
const percent = (v: number) => `${(v * 100).toFixed(0)}%`;
const table = (head: readonly string[], rows: readonly (readonly string[])[]) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`), ''];
const THEORY_NAME: Readonly<Record<LearnerTheory, string>> = { fading: 'fades gradually', 'two-store': 'quick and slow store', 'known-or-not': 'known or not' };

export function renderTrial({ setup, levels, drill }: TrialReport): string {
  const each = (trial: LevelTrial, cell: (row: LevelTrialRow) => string) => LEARNER_THEORIES.map((t) => cell(trial.rows[t]));
  const names = LEARNER_THEORIES.map((t) => THEORY_NAME[t]);
  const missing = levels.flatMap((l) => l.neverAsked.map((n) => `- ${l.ladder} level ${n.level}: ${n.items.join(', ')}`));
  return [
    '# Simulated learners', '',
    `${setup.learners} learners a theory of memory, 6 phrases a day for ${setup.days} days, ${setup.away} days away, ${setup.back} days back, seed ${setup.seed}. Invented learners: read an answer only where the three theories agree; "split" needs real play.`, '',
    `## The level the game holds / the level read, day ${setup.days} (share of learners held two or more too high)`, '',
    ...table(['ladder', ...names, 'too high?'], levels.map((l) => [l.ladder, ...each(l, (r) => `${one(r.held)} / ${one(r.truth)} (${percent(r.farOver)})`), l.tooHigh])),
    '## XP a minute: what is served / only the easiest phrases (level read after them)', '',
    ...table(['ladder', ...names, 'easy pays as well?'], levels.map((l) => [l.ladder, ...each(l, (r) => `${one(r.servedXp)} / ${one(r.easyXp)} (${one(r.truth)} against ${one(r.easyTruth)})`), l.easyPays])),
    ...(setup.away > 0 && setup.back > 0 ? [
      `## ${setup.away} days away: right at the first try the day before / the first day back (level read before, after)`, '',
      ...table(['ladder', ...names, 'hurts?'], levels.map((l) => [l.ladder, ...each(l, (r) => `${percent(r.rightBefore)} / ${percent(r.rightBack)} (${one(r.truth)}, ${one(r.truthAfterAway)})`), l.holidayHurts])),
    ] : []),
    ...(drill ? [
      '## The note drill: notes right 30 days after the last question, by the drill / the same questions note after note / all in the first days', '',
      ...table([...names, 'better than in turn?', 'better than crammed?'], [[...LEARNER_THEORIES.map((t) => `${percent(drill.rows[t].drill.later)} / ${percent(drill.rows[t].inTurn.later)} / ${percent(drill.rows[t].crammed.later)}`), drill.beatsInTurn, drill.beatsCrammed]]),
    ] : []),
    missing.length === 0 ? 'Every level asks all it adds.' : '## Added by a level, asked by none of its phrases or the next level\'s (no learner needed to see it)', '',
    ...missing,
  ].join('\n');
}
