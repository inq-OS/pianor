/**
 * Guessed numbers held against real play (core_24): what a number of the game was meant to bring about, measured in a
 * player's own backup, with how sure that is. The register is `guessedNumbers.ts`, the command `play-report-cli.ts`.
 * It only reports: a person changes a number. Pure but for the reading of an export's text.
 */
import { median } from '../../src/core/median';
import type { Curriculum } from '../../src/core/curriculum/curriculum';
import type { Knowledge } from '../../src/core/knowledge/knowledge';
import type { PracticeLog } from '../../src/core/progression/practiceLog';
import { Random } from '../../src/core/random';
import { curriculumDocument, knowledgeDocument, practiceLogDocument, profileDocument, type ProfileCore, type SaveDocument } from '../../src/core/save/documents';

/** One player's backup, as the readers see it. */
export interface RealPlay {
  profile: ProfileCore;
  /** Without the auto-player's bars (ft_1_57). */
  log: PracticeLog;
  knowledge: Knowledge;
  curriculum: Curriculum;
  /** The backup's day, the player's own: the last day read. */
  today: string;
  /** The player's local day of an ISO time. */
  dayOf: (iso: string) => string;
  /** The entries the game could not read and left out, by document. */
  dropped: readonly string[];
  /** The auto-player's bars and rounds left out: its passes, sessions and answers carry no mark, so they are still counted. */
  autoBars: number;
  autoRounds: number;
}

/**
 * What was measured once: `value` alone, or `value` right of `of` asked. `on` is what the answer hangs together with, a day,
 * a piece or a note: answers of one group say less than as many of several, so the sureness is counted by groups.
 */
export interface Answer {
  readonly on: string;
  readonly value: number;
  readonly of?: number;
}

/** A guessed number of the game and how play (a player's backup, or the timing lab's sessions) tells whether it does what it was meant to. */
export interface GuessedNumber<Play = RealPlay> {
  readonly id: string;
  /** The feature file that holds the guess. */
  readonly doc: string;
  /** Today's value, read from the code or the content, never copied. */
  readonly today: () => string;
  /** What is measured, in plain words. */
  readonly measures: string;
  /** `share`: right of asked, all together. `middle`: the median of the values. */
  readonly by: 'share' | 'middle';
  readonly unit: '%' | 'ms' | 'times' | 'days' | '';
  /** What the number was meant to bring about, from and to. */
  readonly meant: () => readonly [number, number];
  /** What to change when the measure lies under it, and over it. */
  readonly under: string;
  readonly over: string;
  /** Fewer answers than this, or of fewer groups than `groups`, say nothing. */
  readonly least: number;
  readonly groups?: number;
  /** A share's own floor in place of `LEAST_TOGETHER`: 0 where chance alone deals the answers (a contact that bounces has no bad days). */
  readonly together?: number;
  /** The answers in one player's backup, by the part they speak for (a ladder, a trainer; '' when there is one part). */
  readonly read: (play: Play) => ReadonlyMap<string, readonly Answer[]>;
}

/** The groups (days, pieces) an answer needs by default: five days are the least that can differ. */
export const LEAST_GROUPS = 5;

export type Verdict = 'few' | 'holds' | 'under' | 'over' | 'open';

export interface Measured {
  readonly part: string;
  readonly answers: number;
  readonly groups: number;
  /** Null with too few answers. */
  readonly value: number | null;
  /** Where the true value lies, 95 times in 100. */
  readonly between: readonly [number, number] | null;
  readonly verdict: Verdict;
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

function byGroup(answers: readonly Answer[]): Answer[][] {
  const groups = new Map<string, Answer[]>();
  for (const a of answers) groups.set(a.on, [...(groups.get(a.on) ?? []), a]);
  return [...groups.values()];
}

/** Student's factor for a 95 in 100 interval from this many groups (1.96 with very many). */
const factorOf = (groups: number) => 1.96 + 2.37 / (groups - 1) + 2.8 / (groups - 1) ** 2;

/**
 * How much answers of one group hang together, at least: 0 would be not at all, 1 a group that says no more than one answer.
 * `AX-3 provisional:` a bad day is rare, so days that all went alike do not show that there are none.
 */
const LEAST_TOGETHER = 0.4;

/**
 * A share and its interval: Wilson's, with the answers counted for less by how far the groups differ (the ratio estimate's
 * variance between groups) and at least by `LEAST_TOGETHER`, and Student's factor for few groups.
 */
function shareOf(answers: readonly Answer[], together: number): { value: number; between: readonly [number, number] } {
  const groups = byGroup(answers).map((g) => ({ right: sum(g.map((a) => a.value)), asked: sum(g.map((a) => a.of ?? 1)) }));
  const asked = sum(groups.map((g) => g.asked)), p = sum(groups.map((g) => g.right)) / asked, G = groups.length;
  const between = (G / (G - 1)) * sum(groups.map((g) => (g.right - p * g.asked) ** 2)) / asked ** 2;
  const most = asked ** 2 / sum(groups.map((g) => g.asked * (1 + (g.asked - 1) * together)));
  const n = between > 0 ? Math.min(most, (p * (1 - p)) / between) : most;
  const z = factorOf(G);
  const middle = (p + z ** 2 / (2 * n)) / (1 + z ** 2 / n);
  const half = (z / (1 + z ** 2 / n)) * Math.sqrt((p * (1 - p)) / n + z ** 2 / (4 * n ** 2));
  return { value: p, between: [Math.max(0, middle - half), Math.min(1, middle + half)] };
}

/** How often the groups are drawn again for the interval of a median. */
const DRAWS = 400;

/** The median and its interval, from the medians of whole groups drawn again and again (a seeded bootstrap), widened for few groups, whose draws differ too little. */
function middleOf(answers: readonly Answer[]): { value: number; between: readonly [number, number] } {
  const groups = byGroup(answers).map((g) => g.map((a) => a.value));
  const random = new Random('real play');
  const drawn = Array.from({ length: DRAWS }, () => median(groups.flatMap(() => groups[random.int(0, groups.length - 1)]!))!).sort((a, b) => a - b);
  const value = median(answers.map((a) => a.value))!, G = groups.length;
  const wider = (factorOf(G) / 1.96) * Math.sqrt(G / (G - 1));
  const low = value - wider * (value - drawn[Math.floor(0.025 * DRAWS)]!), high = value + wider * (drawn[Math.ceil(0.975 * DRAWS) - 1]! - value);
  return { value, between: [Math.max(low, Math.min(0, ...answers.map((a) => a.value))), high] };
}

/** One part's answers against what the number was meant to bring about. */
export function measure(number: Pick<GuessedNumber, 'by' | 'meant' | 'least' | 'groups' | 'together'>, part: string, answers: readonly Answer[]): Measured {
  const counted = sum(answers.map((a) => a.of ?? 1)), groups = new Set(answers.map((a) => a.on)).size;
  if (counted < number.least || groups < Math.max(2, number.groups ?? LEAST_GROUPS)) return { part, answers: counted, groups, value: null, between: null, verdict: 'few' };
  const { value, between } = number.by === 'share' ? shareOf(answers, number.together ?? LEAST_TOGETHER) : middleOf(answers);
  const [from, to] = number.meant(), [low, high] = between;
  const verdict: Verdict = high < from ? 'under' : low > to ? 'over' : low >= from && high <= to ? 'holds' : 'open';
  return { part, answers: counted, groups, value, between, verdict };
}

/** Every part of a number over all plays (players' backups); a day of one player is no day of another. */
export function measureNumber<Play>(number: GuessedNumber<Play>, plays: readonly Play[]): Measured[] {
  const parts = new Map<string, Answer[]>();
  plays.forEach((play, player) => {
    for (const [part, answers] of number.read(play)) parts.set(part, [...(parts.get(part) ?? []), ...answers.map((a) => ({ ...a, on: `${player} ${a.on}` }))]);
  });
  return parts.size === 0 ? [measure(number, '', [])] : [...parts].map(([part, answers]) => measure(number, part, answers));
}

const shown = (value: number, unit: GuessedNumber['unit']): string => {
  if (unit === '%') return String(Math.round(100 * value));
  return Math.abs(value) >= 10 ? value.toFixed(0) : String(Number(value.toFixed(2)));
};

/** The report's lines: first what play says to change, then what holds or is still open, last what has too little play. */
export function playReport(rows: readonly { number: Omit<GuessedNumber, 'read'>; measured: readonly Measured[] }[]): string[] {
  const all = rows.flatMap(({ number, measured }) => measured.map((m) => ({ number, m })));
  const range = (unit: GuessedNumber['unit'], [from, to]: readonly [number, number]) => `${shown(from, unit)} to ${shown(to, unit)}${unit === '%' ? '%' : unit && ` ${unit}`}`;
  const line = ({ number, m }: (typeof all)[number]) => {
    const said = { holds: 'holds', open: 'not settled: play on', under: `UNDER: ${number.under}`, over: `OVER: ${number.over}`, few: '' }[m.verdict];
    return `  ${number.id}${m.part && ` (${m.part})`}: ${number.measures}: ${shown(m.value!, number.unit)} (${range(number.unit, m.between!)}), meant ${range(number.unit, number.meant())}; ${m.answers} answers in ${m.groups} groups. Today ${number.today()}. ${said}`;
  };
  const block = (title: string, verdicts: readonly Verdict[]) => {
    const found = all.filter(({ m }) => verdicts.includes(m.verdict));
    return found.length === 0 ? [] : [title, ...found.map(line), ''];
  };
  const few = all.filter(({ m }) => m.verdict === 'few');
  return [
    ...block('Play says to change (a person decides):', ['under', 'over']),
    ...block('Does what it was meant to:', ['holds']),
    ...block('Not settled yet:', ['open']),
    ...(few.length === 0 ? [] : ['Too little play to say anything:', ...few.map(({ number, m }) => `  ${number.id}${m.part && ` (${m.part})`}: ${m.answers} of ${number.least} answers, ${m.groups} of ${number.groups ?? LEAST_GROUPS} groups (days, pieces or notes)`), '']),
  ];
}

/** A player's backup read as the game reads it, older versions of its documents included; throws with the reason when it is none. */
export function realPlayOf(json: unknown, dayOf: (iso: string) => string): RealPlay {
  const wrapper = json as { format?: unknown; exportVersion?: unknown; exportedAt?: string; documents?: Record<string, unknown> } | null;
  if (wrapper?.format !== 'pianor-profile') throw new Error('not a player export of Pianor');
  if (typeof wrapper.exportVersion !== 'number' || wrapper.exportVersion < 2 || !wrapper.documents?.profile || !wrapper.exportedAt) throw new Error('an old export without its documents: export the player again from the game');
  const documents = wrapper.documents;
  const dropped: string[] = [];
  const read = <T>(doc: SaveDocument<T>): T => {
    const left: Parameters<typeof doc.parse>[1] = [];
    const value = doc.parse(documents[doc.name] === undefined ? null : JSON.stringify(documents[doc.name]), left);
    if (left.length > 0) dropped.push(`${doc.name}: ${left.length}`);
    return value;
  };
  const log = read(practiceLogDocument), { rounds, ...profile } = read(profileDocument());
  return {
    profile: rounds ? { ...profile, rounds: rounds.filter((round) => round.auto !== true) } : profile, log: { ...log, bars: log.bars.filter((bar) => bar.auto !== true) },
    knowledge: read(knowledgeDocument), curriculum: read(curriculumDocument), today: dayOf(wrapper.exportedAt), dayOf, dropped,
    autoBars: log.bars.filter((bar) => bar.auto === true).length, autoRounds: (rounds ?? []).filter((round) => round.auto === true).length,
  };
}
