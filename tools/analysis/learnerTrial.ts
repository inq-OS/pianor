import { byTheory, LEARNER_THEORIES, type DrillTrial, type LearnerTheory, type LevelTrial, type LevelTrialRow, type Verdict } from '../../src/core/autoplay';

/** The report of the learners' trials (ft_1_71): per question one table, a column a theory, and what the three say together. */
export interface TrialReport {
  readonly setup: { readonly learners: number; readonly seed: number; readonly days: number; readonly away: number; readonly back: number };
  readonly levels: readonly LevelTrial[];
  readonly drill?: DrillTrial;
}

const one = (v: number) => v.toFixed(1);
export const percent = (v: number) => `${(v * 100).toFixed(0)}%`;
export const table = (head: readonly string[], rows: readonly (readonly string[])[]) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`), ''];
export const THEORY_NAME: Readonly<Record<LearnerTheory, string>> = { fading: 'fades gradually', 'two-store': 'quick and slow store', 'known-or-not': 'known or not' };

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

/** What a change did to one measure of one ladder (or the drill): up, down or nothing by all three theories, else split. */
export interface TrialChange {
  readonly where: string;
  readonly what: string;
  readonly before: Readonly<Record<LearnerTheory, number>>;
  readonly after: Readonly<Record<LearnerTheory, number>>;
  readonly moved: 'up' | 'down' | 'split';
}

/**
 * The measures a change is read by, each with the least move that counts. The three theories meet the same phrases, so what
 * they share can be the luck of the draw: the limits stand about half again above the widest move all three made when only
 * the phrases were drawn anew (`--pool` 1 to 5, 8 learners, 40 days: 0.5 of a level read, 0.5 of a level held
 * above it, 0.8 XP a minute, 10 points of easy XP, 2 points on the first day back). AX-3 provisional: every number.
 */
const MEASURES: readonly { readonly what: string; readonly of: (row: LevelTrialRow) => number; readonly least: number; readonly shown: (v: number) => string }[] = [
  { what: 'level read', of: (r) => r.truth, least: 0.75, shown: one },
  { what: 'levels held above it', of: (r) => r.held - r.truth, least: 0.75, shown: one },
  { what: 'XP a minute served', of: (r) => r.servedXp, least: 1.2, shown: one },
  { what: 'easy XP against served', of: (r) => r.easyXp / Math.max(1e-9, r.servedXp), least: 0.15, shown: percent },
  { what: 'right on the first day back', of: (r) => r.rightBack, least: 0.05, shown: percent },
];
/** The least move of the drill's share right that counts. */
const DRILL_LEAST = 0.02;

const movedBy = (before: number, after: number, least: number) => (after - before >= least - 1e-9 ? 1 : before - after >= least - 1e-9 ? -1 : 0);

/** What changed from the trial on main to the same trial on the branch; nothing where no theory's crowd moved. */
export function compareTrials(before: TrialReport, after: TrialReport): TrialChange[] {
  const change = (where: string, what: string, least: number, of: (theory: LearnerTheory, side: 'before' | 'after') => number): TrialChange[] => {
    const was = byTheory((t) => of(t, 'before')), is = byTheory((t) => of(t, 'after'));
    const moves = LEARNER_THEORIES.map((t) => movedBy(was[t], is[t], least));
    if (moves.every((m) => m === 0)) return [];
    return [{ where, what, before: was, after: is, moved: moves.every((m) => m === 1) ? 'up' : moves.every((m) => m === -1) ? 'down' : 'split' }];
  };
  return [
    ...after.levels.flatMap((now) => {
      const old = before.levels.find((l) => l.ladder === now.ladder);
      return old ? MEASURES.flatMap((m) => change(now.ladder, m.what, m.least, (t, side) => m.of((side === 'before' ? old : now).rows[t]))) : [];
    }),
    ...(before.drill && after.drill ? change('note drill', 'notes right a month later', DRILL_LEAST, (t, side) => (side === 'before' ? before : after).drill!.rows[t].drill.later) : []),
  ];
}

const shownAs = (what: string): ((v: number) => string) => MEASURES.find((m) => m.what === what)?.shown ?? percent;

/** The comparison as a page: what all three theories say moved, then what only some do, then the answers that turned. */
export function renderComparison(before: TrialReport, after: TrialReport, base: string): string {
  const changes = compareTrials(before, after);
  const rows = (of: (c: TrialChange) => boolean) => changes.filter(of).map((c) => [c.where, c.what, ...LEARNER_THEORIES.map((t) => `${shownAs(c.what)(c.before[t])} to ${shownAs(c.what)(c.after[t])}`), c.moved]);
  const head = ['where', 'what', ...LEARNER_THEORIES.map((t) => THEORY_NAME[t]), 'moved'];
  const agreed = rows((c) => c.moved !== 'split'), split = rows((c) => c.moved === 'split');
  const questions: readonly [string, (l: LevelTrial) => Verdict][] = [['held too high', (l) => l.tooHigh], ['easy pays as well', (l) => l.easyPays], ['a holiday hurts', (l) => l.holidayHurts]];
  const turned = after.levels.flatMap((now) => {
    const old = before.levels.find((l) => l.ladder === now.ladder);
    return old ? questions.flatMap(([name, of]) => (of(old) === of(now) ? [] : [`- ${now.ladder}, ${name}: ${of(old)} to ${of(now)}`])) : [`- ${now.ladder}: new, nothing to compare with`];
  });
  return [
    `# What the change does to simulated learners (against ${base})`, '',
    `${after.setup.learners} learners a theory, the same ones on both sides. Invented learners: trust a direction all three share, not its size. A move no bigger than drawing other phrases makes is left out; with fewer learners or days than usual (8 and 40) luck is wider than that.`, '',
    ...(agreed.length > 0 ? ['## Moved for all three theories', '', ...table(head, agreed)] : ['Nothing moved for all three theories.', '']),
    ...(split.length > 0 ? ['## Moved for some only (chance, or a matter for real play)', '', ...table(head, split)] : []),
    ...(turned.length > 0 ? ['## Answers that turned (one near its line can turn by luck)', '', ...turned, ''] : []),
  ].join('\n');
}
