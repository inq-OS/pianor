import { LEARN_GATES, LEARNER_THEORIES, PIECE_TRIAL_RULES, type HeldStep, type LearnGate, type PieceTrial, type PieceTrialRow } from '../../src/core/autoplay';
import { percent, table, THEORY_NAME } from './learnerTrial';

export interface PieceTrialSetup {
  readonly learners: number;
  readonly seed: number;
  readonly days: number;
  readonly firstSight: number;
}

const GATE_NAME: Readonly<Record<LearnGate, string>> = { perfect: 'as built', whole: 'last whole play by the line', long: 'joins and whole by the line', every: 'every run by the line' };
/** The steps named for a gate: the ones that take the most runs. */
const HELD_SHOWN = 4;

const names = LEARNER_THEORIES.map((t) => THEORY_NAME[t]);
const each = (cell: (theory: (typeof LEARNER_THEORIES)[number]) => string) => LEARNER_THEORIES.map(cell);

const most = (h: HeldStep) => Math.max(...LEARNER_THEORIES.map((t) => h.runs[t]));
const barsOf = (h: HeldStep) => (h.firstBar === h.lastBar ? `bar ${h.firstBar + 1}` : `bars ${h.firstBar + 1} to ${h.lastBar + 1}`);

/** The page of learners taken through pieces by Learn's Notes stage (ft_1_71): the gates beside each other, then where learners are held. */
export function renderPieces(setup: PieceTrialSetup, trials: readonly PieceTrial[]): string {
  const days = (row: PieceTrialRow) => `${row.gaveUp >= 0.5 ? `over ${setup.days}` : row.days} / ${row.slowDays >= setup.days && row.gaveUp >= 0.1 ? `over ${setup.days}` : row.slowDays}${row.gaveUp > 0 ? ` (${percent(row.gaveUp)} not learned)` : ''}`;
  const gates = (cell: (trial: PieceTrial, gate: LearnGate) => readonly string[]) => trials.flatMap((t) => LEARN_GATES.map((gate) => [t.piece, GATE_NAME[gate], ...cell(t, gate)]));
  const held = trials.flatMap((t) => LEARN_GATES.flatMap((gate) => t.gates[gate].held.filter((h) => h.holds === 'yes').sort((a, b) => most(b) - most(a)).slice(0, HELD_SHOWN)
    .map((h) => [t.piece, GATE_NAME[gate], `${h.kind}, ${barsOf(h)}`, ...each((theory) => `${h.runs[theory]} (${percent(h.share[theory])})`)])));
  return [
    '# Simulated learners through Learn\'s Notes stage', '',
    `${setup.learners} learners a theory of memory, ${PIECE_TRIAL_RULES.stepsADay} steps of music a day, the middle learner reads ${percent(setup.firstSight)} of the piece right at first sight, at most ${setup.days} days, seed ${setup.seed}. The line is the silver accuracy line. Invented learners: the days rank one gate against another, they foretell no student's.`, '',
    `Pieces: ${trials.map((t) => `${t.piece} (${t.bars} bars, ${t.steps} steps)`).join(', ')}.`, '',
    '## Days until the piece is learned: the middle learner / the slowest tenth', '',
    ...table(['piece', 'a run counts', ...names, 'as built costs days for nothing?'], gates((t, gate) => [...each((theory) => days(t.gates[gate].rows[theory])), gate === 'perfect' ? '' : t.costsForNothing[gate] ?? 'too few learned it'])),
    '## The piece right at first try the day after it was learned / a week after with no play', '',
    ...table(['piece', 'a run counts', ...names], gates((t, gate) => each((theory) => `${percent(t.gates[gate].rows[theory].nextDay)} / ${percent(t.gates[gate].rows[theory].weekLater)}`))),
    ...(held.length > 0 ? [
      `## Steps that hold learners, by all three theories: runs of the middle learner (share who needed ${PIECE_TRIAL_RULES.heldRuns} or more)`, '',
      ...table(['piece', 'a run counts', 'step', ...names], held),
    ] : ['No step holds learners by all three theories.', '']),
  ].join('\n');
}
