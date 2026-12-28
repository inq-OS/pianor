import type { Habits } from '../../src/core/autoplay/habits';
import { LEARN_GATES, LEARNER_THEORIES, PIECE_TRIAL_RULES, STAGE_ORDERS, TEMPO_MISSES, type ByTheory, type HeldStep, type LearnerTheory, type LearnGate, type OrderTrialRow, type PieceTrial, type PieceTrialRow, type StageOrder, type TempoTrialRow } from '../../src/core/autoplay';
import { percent, table, THEORY_NAME } from './learnerTrial';

export interface PieceTrialSetup {
  readonly learners: number;
  readonly seed: number;
  readonly days: number;
  readonly firstSight: number;
  /** The learner's numbers set otherwise than the file has them (`spreadMsKnown=30`). */
  readonly set: readonly string[];
  /** The learners' habits (`skipper`, `playShare=0.5`); none by default. */
  readonly habit?: string;
  readonly habits?: Habits;
  /** False: the game without the loop of a note missed again (ft_1_32 rule 24). */
  readonly noteLoop?: boolean;
}

/** What a page of each stage calls its winning and what is measured the day after. */
const STAGE = {
  notes: { title: 'Notes', won: 'the piece is learned', not: 'not learned', kept: 'The piece right at first try the day after it was learned', before: '' },
  pulse: { title: 'Pulse', won: 'the stage is won', not: 'not won', kept: 'The piece right and with no stop to think the day after it was won', before: 'the notes' },
} as const;

const GATE_NAME: Readonly<Record<LearnGate, string>> = { perfect: 'every run perfect', whole: 'last whole play by the line', long: 'the game: joins and whole by the line', every: 'every run by the line' };
/** The steps named for a gate: the ones that take the most runs. */
const HELD_SHOWN = 4;

const names = LEARNER_THEORIES.map((t) => THEORY_NAME[t]);
const each = (cell: (theory: (typeof LEARNER_THEORIES)[number]) => string) => LEARNER_THEORIES.map(cell);

const most = (h: HeldStep) => Math.max(...LEARNER_THEORIES.map((t) => h.runs[t]));
/** What stands for the days of who did not get there: all those tried were too few, or they gave up before. */
const beyond = (setup: PieceTrialSetup) => (setup.habits?.givesUpAfter ? 'never' : `over ${setup.days}`);
const daysOf = (setup: PieceTrialSetup, not: string) => (row: Pick<PieceTrialRow, 'days' | 'slowDays' | 'gaveUp'>) =>
  `${row.gaveUp >= 0.5 ? beyond(setup) : row.days} / ${row.slowDays >= setup.days && row.gaveUp >= 0.1 ? beyond(setup) : row.slowDays}${row.gaveUp > 0 ? ` (${percent(row.gaveUp)} ${not})` : ''}`;
const crowdLine = (setup: PieceTrialSetup) =>
  `${setup.learners} learners a theory of memory, ${setup.habits?.stepsADay ?? PIECE_TRIAL_RULES.stepsADay} steps of music a day, the middle learner reads ${percent(setup.firstSight)} of the piece right at first sight, at most ${setup.days} days, seed ${setup.seed}${setup.set.length > 0 ? `, with ${setup.set.join(' and ')}` : ''}${setup.habit ? `, with the habits ${setup.habit}` : ''}${setup.noteLoop === false ? ', with no loops of what will not come' : ''}.`;
/** How the learners came to a stage: what was before it is passed by the gentlest gate, or left after the same number of days. */
function comingTo(setup: PieceTrialSetup, before: string, came: readonly { readonly piece: string; readonly rows: Readonly<Record<LearnerTheory, Pick<PieceTrialRow, 'unready'>>> }[]): string {
  if (before === '') return '';
  const without = came.map(({ piece, rows }) => ({ piece, share: LEARNER_THEORIES.reduce((sum, t) => sum + rows[t].unready, 0) / LEARNER_THEORIES.length })).filter((c) => c.share > 0);
  return ` Before it they won ${before} by the line on every run, or went on without after ${setup.habits?.givesUpAfter ? 'giving up' : `${setup.days} days`}${without.length > 0 ? ` (${without.map((c) => `${percent(c.share)} on ${c.piece}`).join(', ')})` : ''}; the days are the stage's own.`;
}
const INVENTED = 'Invented learners: the days rank one gate against another, they foretell no student\'s.';
const barsOf = (h: HeldStep) => (h.firstBar === h.lastBar ? `bar ${h.firstBar + 1}` : `bars ${h.firstBar + 1} to ${h.lastBar + 1}`);

/** The page of learners taken through pieces by Learn's Notes or Pulse stage (ft_1_71): the gates beside each other, then where learners are held. */
export function renderPieces(setup: PieceTrialSetup, trials: readonly PieceTrial[], stage: keyof typeof STAGE = 'notes'): string {
  const { title, won, not, kept, before } = STAGE[stage];
  const days = daysOf(setup, not);
  const gates = (cell: (trial: PieceTrial, gate: LearnGate) => readonly string[]) => trials.flatMap((t) => LEARN_GATES.map((gate) => [t.piece, GATE_NAME[gate], ...cell(t, gate)]));
  const held = trials.flatMap((t) => LEARN_GATES.flatMap((gate) => t.gates[gate].held.filter((h) => h.holds === 'yes').sort((a, b) => most(b) - most(a)).slice(0, HELD_SHOWN)
    .map((h) => [t.piece, GATE_NAME[gate], `${h.kind}, ${barsOf(h)}`, ...each((theory) => `${h.runs[theory]} (${percent(h.share[theory])})`)])));
  return [
    `# Simulated learners through Learn's ${title} stage`, '',
    `${crowdLine(setup)}${comingTo(setup, before, trials.map((t) => ({ piece: t.piece, rows: t.gates.perfect.rows })))} The line is the silver accuracy line, and for notes off the beat one in 20 where that is more. ${INVENTED}`, '',
    `Pieces: ${trials.map((t) => `${t.piece} (${t.bars} bars, ${t.steps} steps)`).join(', ')}.`, '',
    `## Days until ${won}: the middle learner / the slowest tenth`, '',
    ...table(['piece', 'a run counts', ...names, 'do perfect runs cost days for nothing?'], gates((t, gate) => [...each((theory) => days(t.gates[gate].rows[theory])), gate === 'perfect' ? '' : t.costsForNothing[gate] ?? 'too few won it'])),
    `## ${kept} / a week after with no play`, '',
    ...table(['piece', 'a run counts', ...names], gates((t, gate) => each((theory) => `${percent(t.gates[gate].rows[theory].nextDay)} / ${percent(t.gates[gate].rows[theory].weekLater)}`))),
    ...(held.length > 0 ? [
      `## Steps that hold learners, by all three theories: runs of the middle learner (share who needed ${PIECE_TRIAL_RULES.heldRuns} or more)`, '',
      ...table(['piece', 'a run counts', 'step', ...names], held),
    ] : ['No step holds learners by all three theories.', '']),
  ].join('\n');
}

export interface OrderTrial {
  readonly piece: string;
  readonly orders: Readonly<Record<StageOrder, ByTheory<OrderTrialRow>>>;
}
const ORDER_NAME: Readonly<Record<StageOrder, string>> = { turns: 'in turn, as the game has it', 'notes-first': 'all of Notes first' };

/** The page of learners taken through Notes and Pulse in turn and one after the other: days to both prizes, and what stays. */
export function renderOrders(setup: PieceTrialSetup, trials: readonly OrderTrial[]): string {
  const rows = (cell: (row: OrderTrialRow) => string) => trials.flatMap((t) => STAGE_ORDERS.map((order) => [t.piece, ORDER_NAME[order], ...each((theory) => cell(t.orders[order][theory]))]));
  return [
    "# Simulated learners through Learn's Notes and Pulse, in turn or one after the other", '',
    `${crowdLine(setup)} Both by the game's gates. ${INVENTED}`, '',
    '## Days until both stages are won: the middle learner / the slowest tenth', '',
    ...table(['piece', 'order', ...names], rows(daysOf(setup, 'not won'))),
    '## Days until the notes are learned, the middle learner; runs of both stages, the mean', '',
    ...table(['piece', 'order', ...names], rows((r) => `${r.notesDays >= setup.days ? beyond(setup) : r.notesDays}; ${r.runs.toFixed(0)}`)),
    '## The piece right and with no stop to think the day after both were won / a week after with no play', '',
    ...table(['piece', 'order', ...names], rows((r) => `${percent(r.nextDay)} / ${percent(r.weekLater)}`)),
  ].join('\n');
}

/** The page of the Tempo stage as built: days, the climb, and why its bars failed. */
export function renderTempo(setup: PieceTrialSetup, trials: readonly { readonly piece: string; readonly rows: Readonly<Record<LearnerTheory, TempoTrialRow>> }[]): string {
  const rows = (cell: (row: TempoTrialRow) => string) => trials.map((t) => [t.piece, ...each((theory) => cell(t.rows[theory]))]);
  return [
    "# Simulated learners through Learn's Tempo stage", '',
    `${crowdLine(setup)}${comingTo(setup, 'Pulse', trials)} ${INVENTED}`, '',
    '## Days until the stage is won: the middle learner / the slowest tenth', '',
    ...table(['piece', ...names], rows(daysOf(setup, 'not won'))),
    '## The tempo the stage began at and ended at, percent of the written', '',
    ...table(['piece', ...names], rows((r) => `${r.start.toFixed(0)} to ${r.end.toFixed(0)}`)),
    '## The bars of its passes that failed, by reason', '',
    ...table(['piece', 'reason', ...names], trials.flatMap((t) => TEMPO_MISSES.map((v) => [t.piece, v, ...each((theory) => percent(t.rows[theory].missed[v]))]))),
  ].join('\n');
}
