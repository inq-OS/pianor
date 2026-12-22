/**
 * How hard a bar turned out for the people who played it, held against the score the notes give it (core_08 rule 23): the
 * outside check that needs no exam board. Each bar's first play of a day (`coldBars`, core_22 rule 22) is one answer: the
 * notes right at the first key. The chance of a right key is taken as the player's level, less the bar's difficulty, less
 * what more speed costs, plus what each earlier day on that bar gave (a many-facet Rasch model, fitted with a small pull
 * towards the middle so a bar played once cannot stand far out). The same reading serves the simulated students of the
 * auto-player and a real player's export; the two are never pooled. Pure; `play-difficulty-cli.ts` is the command.
 */
import type { DayString } from '../../src/core/contracts';
import { coldBarsOf, type ColdPlayer } from '../../src/core/progression/coldBars';
import type { ColdBar, PracticeLog } from '../../src/core/progression/practiceLog';
import { solve, spearman } from './fitting';

/** AX-3 provisional: first plays a bar needs before it is measured, measured bars before anything is concluded, and how alike the two halves of the days must rank them. */
export const PLAYED_RULES = { minPlays: 5, minBars: 30, minAlike: 0.5 } as const;

/** One bar's first play of a day by one player. */
export interface Answer {
  player: string;
  /** `<piece>#<bar>`, with the hand when one hand alone was asked: each hand of a bar is hard in its own way. */
  bar: string;
  day: DayString;
  notes: number;
  right: number;
  /** Doublings of the written tempo: 0 at full speed, -1 at half. */
  speed: number;
  /** Tempo mode, the piece not waiting for the player. */
  timed: number;
  /** ln(1 + earlier days on this bar). */
  seen: number;
}

export function barKey(cold: Pick<ColdBar, 'pieceId' | 'bar' | 'hand'>): string {
  return `${cold.pieceId}#${cold.bar}${cold.hand ? ` ${cold.hand}` : ''}`;
}

/** A player's log as answers. A first play kept before its speed was is left out and counted: at half speed it would read as an easy bar. */
export function answersOf(player: string, log: PracticeLog, dayOf: (iso: string) => DayString, whose: ColdPlayer): { answers: Answer[]; noSpeed: number } {
  const pieces = [...new Set([...log.bars, ...(log.coldBars ?? [])].map((p) => p.pieceId))].sort();
  const answers: Answer[] = [];
  let noSpeed = 0;
  for (const piece of pieces) {
    const days = new Map<string, number>();
    for (const cold of coldBarsOf(log, piece, dayOf, whose)) {
      const bar = barKey(cold);
      const before = days.get(bar) ?? 0;
      days.set(bar, before + 1);
      if (cold.tempoPercent === undefined) noSpeed++;
      else answers.push({ player, bar, day: dayOf(cold.at), notes: cold.notes, right: cold.firstTry, speed: Math.log2(cold.tempoPercent / 100), timed: cold.mode === 'tempo' ? 1 : 0, seen: Math.log1p(before) });
    }
  }
  return { answers, noSpeed };
}

/** How far from the middle a bar or a player is expected to stand (logits), the pull of the fit. */
const SPREAD = 1;
/**
 * AX-3 provisional: what a doubling of speed is taken to cost before the plays say (logits), and how far it may be from that. A
 * player slows down where a bar is hard, so few plays alone would say that slow playing makes the wrong keys.
 */
const SPEED_COST = { from: -0.5, within: 0.4 } as const;
const STEPS = 12;

export interface Played {
  /** Each bar's difficulty, 0 the middle, above it harder (logits), and its first plays of a day, all players together. */
  bars: Map<string, { hard: number; plays: number }>;
  players: Map<string, number>;
  /** What one doubling of speed, the clock and an e-fold of days on a bar add to the chance of a right key (logits). */
  speed: number;
  timed: number;
  seen: number;
}

/** The model fitted by Newton's steps on the penalised likelihood. */
export function fitPlayed(answers: readonly Answer[]): Played {
  const players = [...new Set(answers.map((a) => a.player))];
  const bars = [...new Set(answers.map((a) => a.bar))];
  const barAt = new Map(bars.map((b, i) => [b, 1 + players.length + i]));
  const playerAt = new Map(players.map((p, i) => [p, 1 + i]));
  const first = 1 + players.length + bars.length;
  const size = first + 3;
  const w = new Array<number>(size).fill(0);
  const rows = answers.map((a) => {
    // AX-3 provisional: the notes of a bar go wrong together, so a long bar counts as eight notes at most
    const weight = Math.min(8, a.notes);
    return { at: [0, playerAt.get(a.player)!, barAt.get(a.bar)!, first, first + 1, first + 2], x: [1, 1, -1, a.speed, a.timed, a.seen], weight, share: a.right / a.notes };
  });
  for (let step = 0; step < STEPS; step++) {
    const pull = (i: number) => (i === 0 ? 1e-3 : i === first ? 1 / SPEED_COST.within ** 2 : 1 / SPREAD ** 2);
    const gradient = w.map((v, i) => -(v - (i === first ? SPEED_COST.from : 0)) * pull(i));
    const curve = w.map((_, i) => w.map((__, j) => (i === j ? pull(i) : 0)));
    for (const r of rows) {
      const p = 1 / (1 + Math.exp(-r.at.reduce((s, i, k) => s + w[i]! * r.x[k]!, 0)));
      r.at.forEach((i, k) => {
        gradient[i]! += r.weight * (r.share - p) * r.x[k]!;
        r.at.forEach((j, l) => (curve[i]![j]! += r.weight * p * (1 - p) * r.x[k]! * r.x[l]!));
      });
    }
    const move = solve(curve, gradient);
    const longest = Math.max(...move.map(Math.abs));
    move.forEach((m, i) => (w[i]! += m * Math.min(1, 2 / longest)));
    if (longest < 1e-6) break;
  }
  const plays = new Map<string, number>();
  for (const a of answers) plays.set(a.bar, (plays.get(a.bar) ?? 0) + 1);
  return {
    bars: new Map(bars.map((b) => [b, { hard: w[barAt.get(b)!]!, plays: plays.get(b)! }])),
    players: new Map(players.map((p) => [p, w[playerAt.get(p)!]!])),
    speed: w[first]!, timed: w[first + 1]!, seen: w[first + 2]!,
  };
}

export interface PlayedCheck {
  /** Bars with enough plays, with their measured difficulty and each measure of theirs, by name. */
  bars: { bar: string; hard: number; plays: number; measures: Record<string, number> }[];
  /** How alike two halves of the days rank those bars, stepped up to all the days (-1 to 1): how far the plays agree with themselves. */
  alike: number;
  /** Each measure's rank correlation with the measured difficulty. */
  agrees: Record<string, number>;
  enough: boolean;
  played: Played;
}

/** The measured bars against their `measures` (the estimator's bar score, the count of notes); a bar with none is left out. */
export function checkPlayed(answers: readonly Answer[], measuresOf: (bar: string) => Record<string, number> | null, rules: { minPlays: number; minBars: number; minAlike: number } = PLAYED_RULES): PlayedCheck {
  const played = fitPlayed(answers);
  const bars = [...played.bars].flatMap(([bar, { hard, plays }]) => {
    const measures = plays >= rules.minPlays ? measuresOf(bar) : null;
    return measures ? [{ bar, hard, plays, measures }] : [];
  });
  // each bar's own answers dealt in turn to two halves, so both see every bar, early and late
  const dealt = new Map<string, number>();
  const halves: [Answer[], Answer[]] = [[], []];
  for (const a of answers) {
    const n = dealt.get(a.bar) ?? 0;
    dealt.set(a.bar, n + 1);
    halves[(n % 2) as 0 | 1].push(a);
  }
  let alike = Number.NaN;
  if (bars.length >= 2) {
    const [a, b] = halves.map(fitPlayed) as [Played, Played];
    const half = spearman(bars.map((x) => a.bars.get(x.bar)!.hard), bars.map((x) => b.bars.get(x.bar)!.hard));
    alike = half > 0 ? (2 * half) / (1 + half) : half; // halves that disagree are not stepped up: there is nothing in them to add up
  }
  const names = Object.keys(bars[0]?.measures ?? {});
  const agrees = Object.fromEntries(names.map((n) => [n, spearman(bars.map((b) => b.measures[n]!), bars.map((b) => b.hard))]));
  return { bars, alike, agrees, enough: bars.length >= rules.minBars && alike >= rules.minAlike, played };
}

/** The report; `whose` heads it, so simulated numbers are never read as a student's. */
export function playedReport(check: PlayedCheck, options: { whose: ColdPlayer; players: number; answers: number; noSpeed: number; measure: string; most?: number }): string[] {
  const { whose, measure, most = 10 } = options;
  const { bars, alike, agrees, enough, played } = check;
  const lines = [
    whose === 'auto' ? 'SIMULATED students: this checks the tool and says nothing about real difficulty.' : 'Real plays.',
    `${options.answers} first plays of a day by ${options.players} player(s); ${bars.length} bars measured on ${PLAYED_RULES.minPlays} of them or more.`,
    ...(options.noSpeed > 0 ? [`Left out, kept before the speed was: ${options.noSpeed}.`] : []),
    ...(bars.length < 2 ? [] : [`The plays agree with themselves: ${alike.toFixed(2)} (two halves of the days, 1 is perfect).`, ...Object.entries(agrees).map(([n, r]) => `Agrees with ${n}: ${r.toFixed(2)}${n === measure && alike > 0 ? ` of the ${Math.sqrt(alike).toFixed(2)} a perfect score could reach` : ''}.`)]),
    ...(options.answers === 0 ? [] : [`Half speed is worth ${(-played.speed).toFixed(2)}, a clock that does not wait ${played.timed.toFixed(2)} (logits, above 0 is easier).`]),
  ];
  if (!enough) return [...lines, `Too little to judge the score: it takes ${PLAYED_RULES.minBars} bars and an agreement of ${PLAYED_RULES.minAlike}.`];
  const place = (of: (b: (typeof bars)[number]) => number) => new Map([...bars].sort((a, b) => of(a) - of(b)).map((b, i) => [b.bar, i]));
  const hard = place((b) => b.hard), scored = place((b) => b.measures[measure]!);
  const apart = bars.map((b) => ({ ...b, by: (hard.get(b.bar)! - scored.get(b.bar)!) / bars.length })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, most);
  return [...lines, '', `Farthest from ${measure} (places among the bars, in hundredths):`, ...apart.map((b) => `  ${b.bar}: ${b.by > 0 ? 'harder' : 'easier'} to play than scored, by ${Math.round(Math.abs(b.by) * 100)}; ${b.plays} plays`)];
}
